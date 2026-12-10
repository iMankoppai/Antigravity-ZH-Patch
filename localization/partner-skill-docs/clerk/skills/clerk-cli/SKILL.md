---
name: clerk-cli
description: >-
  操作 Clerk CLI（`clerk` 二进制程序）以进行身份验证、用户/组织/会话管理、模拟用户身份、本地 Webhook 测试、部署验证、实例配置、安全审计、Application Logs、环境变量密钥、功能开关，以及任意 Clerk Backend、Platform 或 Frontend API 调用。当用户提及 Clerk 管理任务、"list clerk users"、"impersonate a user"、"test webhooks locally"、"enable orgs"、"enable billing"、"clerk security"、"harden my Clerk instance"、"clerk env pull"、"clerk doctor"、"clerk deploy"、"clerk api"、"clerk logs"、"check the logs"、"application logs"、"why did this sign-in fail"、"debug a sign-up"、"what happened to this user" 或任何临时 Clerk API 请求时使用。优先使用 CLI 而非原始 HTTP 请求：它会自动处理身份验证、密钥解析、应用/实例定位以及格式化输出。
license: MIT
---

# Clerk CLI

`clerk` 二进制程序是通往 Clerk Backend API 和 Platform API 的预认证网关，同时提供项目级工具（身份验证、项目关联、环境变量拉取、实例配置）。当用户提出任何涉及 Clerk 资源的请求时，应优先使用 `clerk`，而不是手动拼接 `curl`。

对于初始化配置或 `init` 请求，请以 [`clerk-setup`](../clerk-setup/SKILL.md) 技能为权威依据。其中关于包运行器、无账号模式（accountless）、迁移以及 `init` 优先的指导，优先于下方的常规运维前置条件。

> 本技能针对 clerk `latest` 版本编写。如果 `clerk --version` 与最新可用 CLI 不一致，请使用 `clerk update` 更新，或通过包运行器（例如 `bunx clerk@latest`）调用最新版本。二进制程序本身始终是最终权威依据，因此请运行 `clerk <command> --help` 验证本技能中的任何说明。

## 执行环境（优先使用宿主机，理解沙盒警告）

大多数 AI 编程代理默认在沙盒中运行 Shell 命令，而沙盒可能会屏蔽用户的主目录、操作系统钥匙串、浏览器启动、localhost 回调绑定或网络访问。Clerk CLI 恰恰依赖所有这些宿主机能力：

- **操作系统凭据存储**：`clerk auth login` 会将 OAuth 令牌存储在系统钥匙串中。无法访问钥匙串的沙盒即使在宿主机已认证的情况下也会报告“not logged in”。
- **主目录中的 Clerk 状态**：已保存的配置、缓存元数据和回退凭据存放在用户的 Clerk 配置/数据目录中。
- **已关联的项目元数据**：根据代码仓库的 git remote 与 Clerk 配置解析。如果沙盒剥离了代码仓库状态或阻止读取主目录，可能会误报“not linked”。
- **本地 `.env*` 文件**：由 `clerk env pull` 写入的 Publishable Key 和 Secret Key。
- **访问 Clerk 的出站网络**：每一次 Backend 和 Platform API 调用都需要网络。
- **浏览器 + localhost OAuth 回调**：`clerk auth login` 同时需要这两者。

在代理模式（agent mode）下，CLI 现在会在对宿主机敏感的库边界执行**尽力而为的单次警告检查（best-effort warn-once check）**。当检测到仅宿主机可用的 Clerk 状态或系统能力不可用时，会输出：

```text
Host-only Clerk state or system capabilities may be unavailable in agent mode. This may be a sandboxed run.
Re-run this command on the host shell before trusting auth, link, env, or API failures.
```

请将该警告视为权威提示。命令可能会继续执行，但在宿主机上重新运行同一命令之前，该次调用产生的任何身份验证、关联、环境变量、配置、API、浏览器或 OAuth 回调失败都不可信。

**请优先在用户的宿主机 Shell（而非沙盒）中运行以下命令：**

`clerk doctor`、`clerk whoami`、`clerk auth login`、`clerk link`、`clerk env pull`、`clerk apps ...`、`clerk config ...`、`clerk api ...`。

如果某条命令不小心在沙盒中运行并报告 `Not logged in`、`auth_required`、`not linked`、缺少环境变量、钥匙串/文件权限错误或网络故障，**切勿将该结果视为权威结论**。请先在宿主机上重新运行，再据此行动或向用户汇报。

## 调用 CLI

在运行任何 `clerk` 命令之前，先确定要调用哪个二进制程序，并在本次会话剩余时间里固定使用该选择：

```sh
# 1. Prefer a globally installed binary when it matches the skill's target version.
command -v clerk >/dev/null 2>&1 && clerk --version
```

如果该命令输出 `latest` 或你信任的版本，在本次会话余下时间直接使用裸命令 `clerk`。

否则，按以下顺序回退到包运行器（与 CLI 自身的 `preferredRunner` 逻辑一致，优先使用匹配项目锁文件的运行器）：

| 项目包管理器 | 调用方式 |
| ------------------------- | ----------------------- |
| bun（`bun.lock*`） | `bunx clerk@latest`     |
| npm（`package-lock.json`） | `npx -y clerk@latest`   |
| pnpm（`pnpm-lock.yaml`） | `pnpm dlx clerk@latest` |
| yarn >= 2（`yarn.lock`） | `yarn dlx clerk@latest` |

Yarn Classic（v1）没有 `dlx`；请将这类项目视为“无首选运行器”，并回退到 PATH 中第一个可用的上述运行器。

已发布的 npm 包名是 **`clerk`**，而不是 `@clerk/cli`。切勿将 `npm install -g clerk` 作为首要推荐方式。如果全局 CLI 过旧或行为与本技能不符，请升级全局安装，或回退到上方的 `latest` 运行器调用形式。

## 前置条件（非初始化操作在会话开始时运行）

除非正在遵循 `clerk-setup`，否则在会话中运行其他 Clerk 命令前，先验证 CLI 已完成认证、项目已关联且状态健康：

```sh
clerk --version               # confirm the binary is on PATH
clerk doctor --json           # structured health check; exit 1 if anything failed
```

**始终先运行 `clerk doctor --json`。** 它能提前发现常见配置故障（未登录、项目未关联、缺少密钥、CLI 版本过旧），避免后续命令抛出令人困惑的错误。在代理模式下，它还包含一项 `Host execution` 检查：当 Clerk 宿主机侧的配置/凭据目录不可写时会发出警告，这是判断当前调用可能处于沙盒中的标准信号。

每项检查结果包含 `name`、`status`（`pass`/`warn`/`fail`）、`message`，以及可选的 `detail`、`remedy`（修复方式）和 `fix`（可自动修复项的标签）。请解析这些字段并采取行动，或反馈给用户。如果 `Host execution` 发出警告，请先在宿主机上重新运行命令，再采信同一沙盒运行中的任何身份验证/关联/环境变量/API 失败。一旦后续命令出现异常行为，随时重新运行 `clerk doctor --json`。

如果 `clerk --version` 报告的 CLI 版本高于本技能所涵盖的版本，请优先以 `clerk <command> --help` 为准，并从源头刷新本技能包。反之亦然：`--accountless` 以及 `accountless` JSON 键是在 CLI 3.3+ 中发布的——在更旧的 CLI 上，请使用 `--keyless` 别名或升级。

## 无账号配置（Accountless setup）

`clerk init` **不需要** `clerk auth login`：在支持无账号模式的框架上，未认证的引导过程若未指定 `--app`，或未认证的代理运行在未指定 `--app` 且无现有项目关联时，会自动创建一个未认领的无账号应用并签发临时开发密钥——无需账号、无需浏览器、无需额外参数。（已登出的人类用户在*现有*项目中重新运行时则会进入登录流程——`--accountless` 可强制走临时密钥路径。）此后大多数实例命令都可仅凭该密钥运行。

使用前需要了解两点：无账号路径会跟随本地已有的任意 `sk_` 密钥——包括 `sk_live_`，无论是否已认领——因此当你要操作真实应用时，务必传入 `--app <id>`；此外，`clerk open` 会返回一个等同于凭据的认领 URL，绝对不能粘贴到日志或 PR 中。

哪些命令需要账号以及完整规则见：[auth.md](references/auth.md#accountless-operating-without-an-account)。

## 核心心智模型

| 层级 | 作用 | 命令 |
| --- | --- | --- |
| **会话 / 项目** | 身份验证、将代码仓库关联到 Clerk 应用、拉取环境变量密钥 | `auth login`、`link`、`unlink`、`whoami`、`env pull`、`doctor` |
| **实例配置** | 管理特定实例的配置（社交登录提供商、会话有效期等） | `config pull`、`config schema`、`config patch`、`config put` |
| **Backend API（默认）** | 运行时数据：用户、组织、会话、邀请、JWT 模板、Webhook | `clerk api <path>` |
| **Platform API（`--platform`）** | 账号级别：应用、实例、计费 | `clerk api --platform <path>` |
| **Frontend API（`--fapi`）** | 实例面向客户端的公开 API（即 clerk-js 调用的接口） | `clerk api --fapi <path>` |
| **Application Logs** | 实例上发生过的事件：登录、注册、用户和会话变更 | `logs`、`logs get`、`logs schema` |

项目通过 `clerk link` 与某个应用“关联”。关联后，大多数命令会自动从代码仓库的 git remote 解析目标应用和开发实例。若要指向其他目标，请传入 `--app <id>` 和/或 `--instance dev|prod|<instance_id>`。完整的解析顺序见 [references/auth.md](references/auth.md)。

## 动态发现端点——不要死记硬背

CLI 内置了 Clerk OpenAPI 目录。始终动态查询端点，而不要猜测路径：

```sh
clerk api ls                  # list every Backend API endpoint
clerk api ls users            # filter by keyword (matches path, summary, tag, operationId)
clerk api ls --platform apps  # list Platform API endpoints
```

在执行 `clerk api <path>` 之前先运行此命令。如果看不到你预期的端点，它很可能并未开放。

## `clerk api` 命令（核心主力工具）

`clerk api` 负责发起经过身份验证的 HTTP 调用。它会自动解析密钥、根据是否存在请求体自动推断 HTTP 方法、支持 stdin，并可通过 `--dry-run` 预览变更。

```sh
# GET requests
clerk api /users                                  # list users
clerk api /users/user_abc123                      # fetch one
clerk api /users?limit=5&order_by=-created_at     # query params work inline

# Mutating requests
clerk api /users -d '{"email_address":["a@b.co"]}'          # POST (auto-detected from body)
clerk api /users/user_abc123 -X PATCH -d '{"first_name":"A"}'
clerk api /users/user_abc123 -X DELETE

# Body from file or stdin
clerk api /users --file payload.json
cat payload.json | clerk api /users

# Always preview mutations first
clerk api /users/user_abc123 -X DELETE --dry-run
clerk api /users/user_abc123 -X DELETE --yes      # skip confirmation once you've verified

# Target a specific app/instance
clerk api /users --app app_abc123 --instance prod

# Include response headers when debugging
clerk api /users --include

# Platform API (account-level, not tenant data)
clerk api /v1/platform/applications --platform

# Frontend API (the instance's public client-facing API — what clerk-js calls.
# Unauthenticated; --fapi and --platform cannot be combined, --secret-key is ignored)
clerk api --fapi /environment
```

在人类模式下，不带参数运行 `clerk api` 会打开交互式请求构建器；在代理模式下，它会打印使用说明并以 `0` 退出——因此在脚本中务必显式传入端点（或 `ls`）。

对于实例配置，优先使用专用的 `clerk config ...` 命令，而不是直接调用原始 Platform API `/config` 路径。它们能更优雅地处理 dry-run、差异对比和确认流程。

**执行真实变更前始终先用 `--dry-run` 预览。** 验证无误后再去掉 `--dry-run` 重新执行（如果确定，可加上 `--yes`）。在代理模式下，交互式确认会被绕过，因此 `--dry-run` 是防止破坏性调用的唯一安全网。

**JSON 请求体必须是合法的 JSON。** CLI 会校验并拒绝格式错误的负载。

**端点路径可以带或不带 `/v1/` 前缀**——对 Backend API 调用两者都有效，CLI 会自动规范化。

具体实用模式（列出/筛选用户、创建组织、模拟会话等）见 [references/recipes.md](references/recipes.md)。

## 检查大型输出（避免撑爆上下文）

`users list`、`apps list`、`config pull` 以及大多数 `clerk api` GET 请求返回的负载可能达到数千字节甚至数兆字节。生产环境租户通常拥有数千名用户，实例配置也可能包含数百个深层字段。将这些完整响应直接读入对话只会白白消耗上下文窗口。请先将响应保存到文件，再使用 `jq` 只查询所需字段：

```sh
# 1. Persist the response. Use --limit 250 to maximize page size for users list.
clerk users list --json --limit 250 > /tmp/users.json
clerk apps list --json                > /tmp/apps.json
clerk api /users/user_abc123          > /tmp/user.json

# 2. Inspect only what you need.
jq '.data | length'                       /tmp/users.json   # current page size
jq '.hasMore'                             /tmp/users.json   # are more pages available?
jq '.data[0] | keys'                      /tmp/users.json   # discover the user shape once
jq '.data[] | {id, email_addresses}'      /tmp/users.json   # project to a few fields
jq '[.data[] | select(.banned)] | length' /tmp/users.json   # aggregate without reading rows
```

**如果 `jq` 不可用**，回退到 Python 或 Node——两者都可以流式或选择性读取文件而无需全量打印：

```sh
python3 -c 'import json; d=json.load(open("/tmp/users.json")); print(len(d["data"]), d["hasMore"])'
node -e 'const d=require("/tmp/users.json"); console.log(d.data.length, d.hasMore)'
```

仅在一次性调试确实需要查看原始结构时才对文件使用 `cat` / `head`。翻页遍历时，请将每一页写入独立文件（例如 `page-${offset}.json`），以便单独检查每一页。

## 命令

选择子命令或标志时，请查阅[命令目录](references/commands.md)。遇到不熟悉的语法时，通过 `clerk <command> --help` 确认。

要排查登录或注册失败的原因，或了解某位用户身上发生了什么，请先阅读实例日志，再对照代码猜测：参见 [Application Logs](references/recipes.md#application-logs)。

## 代理模式行为（重要）

当 stdout 不是 TTY，或者设置了 `--mode agent` / `CLERK_MODE=agent` 时，CLI 会自动检测并进入代理模式。在代理模式下：

- **交互式提示被禁用。** 原本会弹出选择器的命令（不带 `--app` 的 `link`、不带 `--yes` 的 `unlink`、不带子命令的 `users`）要么自动解析，要么报用法错误退出。不带参数的 `clerk api` 会打印使用说明并退出 0；请显式传入端点（或 `ls`）。在脚本化调用中务必传入显式标志：`--yes`，以及当用户指明了账号中已有的某个应用时传入 `--app`。
- **宿主机敏感操作每次调用只会发出一次沙盒警告。** 主目录 Clerk 状态、钥匙串访问、联网的 Clerk 调用、浏览器启动和 localhost OAuth 回调设置都可能触发上方所示警告。一旦出现，请先在宿主机上重新运行同一命令再采信结果。
- **如果你的运行框架未能明确表现为代理模式，请强制开启。** 当你希望确定性地启用 CLI 的非交互行为和沙盒警告机制时，请使用 `--mode agent` 或 `CLERK_MODE=agent`。
- **`link` 支持确定性的代理流程。** 在代理模式下，`clerk link --app <id>` 会直接关联。不带 `--app` 时，已登录账号的新版 CLI 会先认领 `clerk init` 在当前目录中创建的应用；否则 CLI 会尝试基于密钥静默自动关联，如果无法无歧义地确定应用，则会报用法错误退出。
- **如果 Clerk CLI 命令返回错误码 `not_linked`，请遵循 [When the folder isn't linked](references/auth.md#when-the-folder-isnt-linked)。** 其中涵盖了沙盒检查、未认领应用、冲突的认领文件以及旧版 CLI。不要直接假定下一步就是 `clerk link`。
- **对于 `init`，请遵循 `clerk-setup`。** 它统一负责框架支持、无账号模式、应用关联、迁移和登录顺序指导，以确保配置说明只有一个权威来源。
- **`--fresh` 具有破坏性。** 它会在无提示的情况下替换临时应用并覆盖环境变量密钥与 `.clerk/keyless.json` 记录，使之前的应用及其用户成为孤立资源。切勿仅仅为了重新运行 `init` 而传入该参数。
- **少数命令在代理模式下必须传入 `--yes`。** `unlink`、`security fix`（除非指定了 `--dry-run`），以及在组织计费开启状态下的 `disable orgs`，若缺少 `--yes` 将报用法错误退出。`migrate import` 和 `migrate undo` 会打印预览并以退出码 `2` 返回精确的可执行命令。不带 `--yes` 的 `update` 会打印提示并以 `0` 退出，不会执行更新。
- **其余所有确认在代理模式下均会被跳过。** `config patch` / `put`、`api` 变更、`users create` 以及 `enable` / `disable` 会直接执行，无提示且不报错。传入 `--yes` 无害但不会改变任何行为。请勿把 `--yes` 当作安全闸门——`--dry-run` 才是真正的安全闸门。
- **在执行 `security fix` 之前，告知用户将产生哪些变更。** 多项修复会增加 CAPTCHA、验证步骤、第二验证因子或 Passkey 步骤，或强制重置密码；带有 `customFlows` 说明的发现项会破坏自定义登录流程，直到对应代码更新完成。`mfa` 和 `passwordless-auth` 属于产品决策：请询问用户选择哪些 `--factors` / `--strategy`，而不是替其决定。参见 [Audit and harden security](references/agent-mode.md#audit-and-harden-security)。
- **`impersonate` 在代理模式下必须提供 `[user]` 位置参数。** 如果搜索词匹配到多个用户，它会以退出码 `2` 返回候选用户 ID 列表——请改用具体的 `user_...` ID 重试。输出是一个 JSON 对象（`{url, id, userId, actor, ...}`）；将 `url` 提供给用户并记录 `id`——这是记录撤销句柄的唯一机会。
- **`webhooks listen` 是常驻运行命令。** 请在后台运行它。在代理模式下（或带 `--json`）它会输出 NDJSON：先输出一行 `ready`（`{type:"ready", relay_url, forward_to}`），随后每次投递输出一行 `event`——每一行 event 都可以回传给 `clerk webhooks verify --delivery`。
- **`doctor --fix` 会被忽略。** 请自行解析 `doctor --json` 输出中的 `remedy` 字段并采取相应操作。
- **`apps list` 和 `apps create` 在管道输出时默认返回 JSON。**
- **`users` 在管道输出时与 `apps` 一样默认返回 JSON。** `clerk users list` 和 `clerk users create` 在代理模式下输出 JSON。裸调用 `clerk users`（不带子命令）在代理模式下属于用法错误——必须显式传入 `list`、`create` 或 `open`。`clerk users open` 在代理模式下必须传入 `user-id` 位置参数，且会打印 JSON 描述符而非打开浏览器。
- **`deploy --domain` 需要用户实际拥有的域名，且 `deploy status` 是验证闸门。** 运行 `clerk deploy --domain <domain>` 前先向用户询问域名。需要使用向导时（例如 Apple 私钥，或用户偏好向导），请让用户在项目目录中另开一个终端运行 `clerk deploy`，切勿通过你的会话或 Claude Code 的 `!` Shell 转义执行。使用 `clerk deploy status --mode agent` 进行验证。`deploy` 没有 `--app` 标志：如需部署特定应用，请先通过 `clerk link --app <id>` 关联目录。参见 [Deploy to production](references/agent-mode.md#deploy-to-production)。
- **`--input-json <json|@file|->`** 可在任意命令上将 JSON 展开为标志（例如 `clerk init --input-json '{"framework":"next","yes":true}'`）。从 stdin 读取时需要显式的 `-` 标记（`echo '{"yes":true}' | clerk init --input-json -`）；裸管道 stdin **不会**被自动检测，从而确保 Shell 循环和自读输入的命令（`cat body.json | clerk api …`）不受影响。请将 `--input-json` 放在叶子子命令之后。完整规则见 [references/agent-mode.md](references/agent-mode.md#passing-options-as-json---input-json)。

完整矩阵和沙盒细节见 [references/agent-mode.md](references/agent-mode.md)。

## 输出格式与错误

- **JSON 输出：** 在 `apps list` 和 `doctor` 上使用 `--json`。对于 `clerk api`，响应体本身就是原始 API JSON，可直接通过管道传给 `jq`。
- **退出码：** `0` 表示成功，`1` 表示运行时错误，`2` 表示用法/校验错误。如果有任何检查失败，`doctor` 返回 `1`。
- **错误格式：** 面向用户的错误会在 stderr 打印单行信息并设置非零退出码。调试时使用 `--verbose` 查看堆栈跟踪。

## 自主运行安全规则

1. **先发现再操作：** 在执行 `clerk api <path>` 之前，先执行 `clerk api ls <keyword>`。
2. **预览所有变更：** 对每一次 `config patch`、`config put`、`security fix`、`api -X POST/PATCH/PUT/DELETE` 先执行 `--dry-run`。
3. **生产环境显式指定目标：** 显式传入 `--instance prod` 而不要依赖默认值，并且在任何生产变更前征得用户确认。
4. **切勿提交密钥：** `env pull` 会写入 `.env.local`（应加入 `.gitignore`）。不要把 Secret Key 粘贴到代码或聊天中。
5. **先诊断再下结论：** 在怀疑 CLI 损坏前，先用 `doctor --json` 排查。
6. **生产环境模拟用户身份前务必确认：** `clerk impersonate` 会绕过用户的 MFA，并可能消耗模拟额度（impersonation quota）。

## 参考资料

- [references/auth.md](references/auth.md) - 身份验证流程、密钥解析顺序、宿主机与沙盒行为差异、`--app`/`--instance` 目标指定、Backend 与 Platform API 对比。
- [references/recipes.md](references/recipes.md) - 常见 Clerk 任务的可直接复制配方。
- [references/agent-mode.md](references/agent-mode.md) - 代理模式行为矩阵、沙盒警告语义、退出码、错误格式。
- [references/commands.md](references/commands.md) - 命令目录，包含每个命令的用途及关键标志。
