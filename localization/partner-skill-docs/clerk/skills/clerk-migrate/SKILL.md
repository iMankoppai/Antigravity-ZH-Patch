---
name: clerk-migrate
description: >-
  使用 `clerk migrate` 命令族将用户从其他身份验证提供商迁移到 Clerk，或在 Clerk 实例之间迁移用户。当用户提出“migrate my users to Clerk”、“import users from Auth0 / Supabase / Firebase / Auth.js / Better Auth / WorkOS”、“export my users”、“move users from development to production”、“undo the import”，或提供一个用户导出文件（JSON 或 CSV）并询问如何处理时使用。涵盖从身份验证平台导出、选择数据源、为没有内置支持的平台编写数据源、校验并运行导入、检查运行记录以及撤销导入。不适用于向应用添加 Clerk（请使用 clerk-setup）或通用 CLI 任务（请使用 clerk-cli）。
allowed-tools: Bash, Read, Write, Grep, Glob
license: MIT
compatibility: >-
  Requires the `clerk` CLI binary 4.2.0 or later (npm package `clerk`, or `bunx clerk@latest`), the first release with the `clerk migrate` command family. Needs a Clerk session from `clerk auth login`, or a Backend API secret key passed with `--secret-key`. No other dependency: do not install an SDK or a database driver.
metadata:
  author: clerk
  version: 1.0.0
---

# Clerk 迁移（Clerk Migrate）

`clerk migrate export` 将用户从身份验证平台导出为一次运行（run）。`clerk migrate import` 将该导出映射到 Clerk 的用户 Schema，针对目标实例校验每一位用户，并通过 Backend API 创建他们。`clerk migrate runs` 用于查看每次运行执行了什么，而 `clerk migrate undo` 用于删除某次导入所创建的用户。

```
clerk migrate export <platform> [-o <path>.json] [-y] [--json]
clerk migrate import <file|export-run-id> [--source <key|path>] [--dry-run] [--allow-partial] [--new-run]
                     [--require-password] [--skip-legal-checks] [--reserve-unverified] [--yes] [--json]
clerk migrate runs [run-id] [--json]
clerk migrate undo <run-id> [--dry-run] [--yes] [--include-signed-in] [--json]
clerk migrate sources [source] [--json]
clerk migrate help
```

除 `sources` 外，每个子命令都接受 `--runs-dir <path>`，用于覆盖 `CLERK_MIGRATE_DIR` 环境变量。`import`、`undo` 和 `export clerk` 还接受 `--secret-key`、`--app` 和 `--instance`。不带参数运行 `clerk migrate` 会打印帮助信息。

> 二进制程序本身是最终权威依据。请运行 `clerk migrate <subcommand> --help` 验证本技能中的任何说明；若两者不一致，以 `--help` 为准。

无需安装任何依赖，也无需克隆任何代码仓库。

## 路由导航

| 用户想要…… | 前往 |
| --- | --- |
| 从 Auth0、Supabase、Firebase、Auth.js、Better Auth、WorkOS 或 Clerk 导出用户 | [references/export.md](references/export.md)，然后进入导入流程 |
| 导入手头已有的文件 | [导入流程](#the-import-flow) |
| 识别文件来自哪个平台 | [步骤 1：识别数据源](#step-1-identify-the-source) |
| 从没有内置数据源的平台迁移 | [references/sources.md](references/sources.md#writing-a-source) |
| 在两个 Clerk 实例之间迁移用户（开发 → 生产） | [references/clerk-to-clerk.md](references/clerk-to-clerk.md) |
| 查看某次运行的结果，或排查用户导入失败的原因 | [references/runs.md](references/runs.md) |
| 撤销一次导入 | [重新运行、运行记录与撤销](#re-running-runs-and-undo) |

## 五项规则

每条 `clerk migrate` 命令都遵循以下五项规则。

1. **显式同意（Consent）。** `import` 和 `undo` 仅在传入 `--yes` 或在交互提示中回答 yes 后才执行写入。缺少两者之一（代理模式、非 TTY 或 `--json`）时，它们会打印预览并以退出码 `2` 退出，同时给出确切的可执行命令。在代理模式下，该命令位于 stderr JSON 的 `error.examples[].command` 中；带 `--json` 时，stdout 也会携带带有 `"consent": "required"` 的预览信息。建议命令中可能包含 `--secret-key <key>` 占位符：绝不要自己填入真实密钥。
2. **`--dry-run` 针对真实实例进行校验，且不写入任何内容。** 当真实导入会被拒绝时，`import --dry-run` 以 `2` 退出，否则以 `0` 退出。`undo --dry-run` 在预览阶段以 `0` 退出：请读取 `preview.signedInSince`。
3. **单一状态目录。** 每次导出、导入和撤销对应一个运行目录 `<runs dir>/<run-id>/`。运行目录按以下优先级确定：`--runs-dir` → `CLERK_MIGRATE_DIR` → `<project root>/.clerk/migrate`（其中项目根目录依次为已关联目录、git 顶层目录、当前目录）。在写入默认位置之前，CLI 会将 `.clerk/` 添加到 `.gitignore`，因为运行文件包含用户数据。Dry run 和被拒绝的导入不会写入运行目录。
4. **先打印目标。** `import`、`undo` 和 `export clerk` 会首先打印其目标环境、应用和实例，以及密钥来源。其他导出命令会打印所读取的平台。带上 `--json` 时，相同信息位于 `target` 字段中。
5. **全命令支持 `--json`。** 每个子命令都支持 `--json`，且意味着无交互提示。除非显式设置了 `--mode`，否则在任何 `migrate` 子命令上使用 `--json` 也会强制进入代理模式。

退出码：`0` 表示成功，`1` 表示部分用户失败或发生运行时/API/身份验证错误，`2` 表示用法错误或被拒绝，`130` 表示被中断。**退出码 `0` 并不意味着所有用户都已成功导入**：在 `--allow-partial` 下跳过用户时仍会退出 `0`。未能发送的用户会伴随 `1`（Clerk 拒绝了创建请求，例如触发用户数量上限）或 `130`（被中断）。请从 `import --json` 读取 `result.failed`、`result.skipped`、`result.notSent` 和 `result.pending`。退出码 `130` 不会打印结果：请通过 `clerk migrate runs <run-id> --json` 读取 `run.state`，然后重新运行以继续。

## 调用 CLI

每次会话开始时检查一次二进制程序：

```sh
command -v clerk >/dev/null 2>&1 && clerk migrate sources --json >/dev/null && echo ok
```

`clerk migrate` 从 `clerk` 4.2.0 起提供，旧版二进制程序无法通过此检查。如果上述命令输出 `ok`，请直接使用裸命令 `clerk`。否则回退到与项目锁文件匹配的包运行器：`bunx clerk@latest`、`npx -y clerk@latest`、`pnpm dlx clerk@latest` 或 `yarn dlx clerk@latest`。已发布的包名是 **`clerk`**，而非 `@clerk/cli`。

## 密钥与目标定位

**切勿创建或编辑 `.env` 文件。** CLI 会自行从标志、进程环境变量、已关联项目，或（在未关联的 keyless 项目中）项目的 `.env`、`.env.local` 和 `.clerk/.tmp/keyless.json` 中解析 Backend API 密钥：

```sh
clerk auth login          # once, on the user's host shell; opens a browser
clerk doctor --json       # confirms login, link, keys; parse `remedy` on failure
```

解析顺序：`--secret-key` → `--app` + Platform API 查询 → 环境变量中的 `CLERK_SECRET_KEY` → keyless 项目自有密钥 → 通过 `clerk link` 关联的项目。如果上述方式均未解析出密钥，请让用户自行运行 `clerk auth login` 或设置 `CLERK_SECRET_KEY`（安全规则 4）。

传入 `--app <id>` 和 `--instance dev|prod|<instance_id>` 可将命令指向特定目标。开发 → 生产迁移无需手动替换密钥。

仅当密钥来自已关联项目或 `--app` 时，`--instance` 才会切换实例。来自 `--secret-key` 或导出的 `CLERK_SECRET_KEY` 的密钥已经绑定了自身实例，若 `--instance` 与之冲突会以退出码 `2` 退出。在未关联的 keyless 项目中，传入任何 `--instance` 都会以 `2` 退出：请先关联项目或传入 `--app`。

密钥决定**实例类型**：`sk_live_…` 为生产环境，其余均为开发环境。实例类型决定速率限制（生产环境 100 次请求/秒，开发环境 10 次请求/秒）。用户数上限以 Clerk 对该实例报告的值为准：新开发实例为 100，生产实例无上限（[checks.md](references/checks.md#user-limit)）。使用开发密钥时运行较慢是速率限制在起作用。

关于身份验证内部机制、沙盒注意事项或 `clerk api`，请参见 `clerk-cli` 技能。

## 导入流程

按以下顺序执行各步骤。

### 步骤 1：识别数据源

由 `clerk migrate export` 生成的文件采用信封格式：`{ "clerkMigrate": 1, "source": …, "users": [...] }`。它自带数据源声明：直接传入导出运行 ID（或文件路径）即可跳至步骤 2。

其他任何文件（纯 JSON 数组、CSV、Firebase 自带的 `{ "users": [...] }`）都需要 `--source`。读取第一条用户对象或 CSV 表头行，并与 [references/sources.md](references/sources.md#identifying-a-files-source) 中的特征字段进行匹配。

如果没有任何匹配项，用户需要编写自定义数据源：[references/sources.md](references/sources.md#writing-a-source)。

确认当前实时支持的数据源列表，并查看某个数据源包含哪些内容：

```sh
clerk migrate sources --json
clerk migrate sources supabase     # export command, what comes across, where each field lands, caveats
```

如果内置 `--source` 与信封中的 `source` 冲突，命令将以 `2` 退出。传入你自己编写的数据源路径则会替换信封中的 `source`：参见步骤 2。

### 步骤 2：汇总将要发生的操作

如果某些问题需要具体数据支撑，请先运行[步骤 3](#step-3-dry-run) 的 dry run。它不会写入任何内容。

向用户说明以下内容：

1. 适用的数据源，以及本次导入指向哪个实例。
2. 哪个字段决定邮箱或手机号是否算作**已验证（verified）**。该映射会影响哪些用户能登录。各数据源详情见 [references/sources.md](references/sources.md#what-the-built-ins-carry)。
3. 导出无法携带的数据。Clerk（API 导出）、Auth0 和 WorkOS 的导出**不包含密码哈希**，因此使用密码登录的用户需要重置密码。**社交登录从不会被复制**：用户在 Clerk 中启用相同的社交登录提供商后，Clerk 会通过已验证邮箱将回归用户自动关联（[account linking](https://clerk.com/docs/guides/configure/auth-strategies/social-connections/account-linking)）。
4. 位于已映射字段之外的登录标识符：metadata 中的手机号或用户名键、存放用户名或手机号的 name 字段、或者隐藏真实手机号的占位邮箱（如 `<digits>@phone.local`）。内置数据源会把这些当作元数据或名（first name）导入，且 dry run 不会标出它们。请让用户选择：将它们转换为真正的标识符，还是按导出原样导入（默认）并让 dry run 拒绝 Clerk 不接受的记录。在你自己编写的数据源中，不存在“按导出原样”。如果某一列本身就是登录标识符（例如每行可能是邮箱、手机号或用户名的 `login` 列），这不属于转换选择题：直接按值的形态路由即可（[Common export shapes](references/sources.md#common-export-shapes)），无需向用户提问 A 或 B。若用户对另一个存放登录句柄的字段（`username`、`nick`、`handle`）无法决定，请映射到 `username`。切勿选择会导致用户没有任何标识符的默认方案。“导入吧”、“继续”或简单的“是”并未在两者间做出选择，此时应再次提问并明确列出两个选项。转换需要[自定义数据源](references/sources.md#writing-a-source)，随后 dry run 会给出所需的实例配置变更建议：启用手机号或用户名登录、将邮箱设为可选、为包含点号的用户名启用扩展特殊字符。每项变更都必须在征得用户同意后再应用。
5. CLI 仅在征得用户明确同意后才会启用的两个选项。针对适用的选项逐一询问，仅在用户对该问题明确回答“是”时传入相应标志：
   - **`--reserve-unverified`。** 适用于邮箱或手机号在原平台从未验证的用户。默认情况下，Clerk 会将这些地址作为未验证状态附加。若启用保留（Reserved），它们可用于登录、锁定给该用户，并计入必需的邮箱或手机号要求。但原平台从未确认这些地址确实属于该用户，因此任何能收到该邮箱邮件或该号码短信的人都可以以该用户身份登录。当实例要求必填邮箱或手机号时，仅拥有未验证地址的用户在被拒绝时其报错会提及此标志。这本身不代表用户同意，且拒绝信息中未提示上述风险，因此询问时务必向用户说明该风险，且仅在旧平台通过其他方式确认过地址归属时才推荐启用。如果另一个用户已持有同一保留地址，整条用户记录会被拒绝。续跑的运行会沿用首次尝试时记录的选择。
   - **`--skip-legal-checks`。** 当实例要求法律同意（legal consent）时，缺少 `legal_accepted_at` 的用户会被拒绝。该标志允许在缺少该字段时仍导入这些用户。

   代理运行永远不会交互询问，因此除非你显式传入这些标志，否则它会以未验证方式导入，并拒绝缺少法律同意记录的用户。

6. 导入会额外写入的数据：每个创建的用户都会写入 `private_metadata.clerkMigrateRun`，值为运行 ID。它会覆盖导出数据中该键原有的任何值，并永久保留在用户对象上。

### 步骤 3：Dry run（预检）

```sh
clerk migrate import <export-run-id> --dry-run
clerk migrate import users.json --source auth0 --dry-run      # a file from anywhere else
```

dry run 会先打印目标实例，再打印各项检查结果，且不写入任何内容。请将检查结果完整转述给用户。阅读 [references/checks.md](references/checks.md) 以解释每项拒绝原因及其提供的 `clerk config patch` 修复命令。

如果有任何用户被拒绝，除非传入 `--allow-partial`，否则真实导入会被拒绝执行。请将选项交由用户决定：修正导出文件、使用打印出的 `clerk config patch` 命令修改实例配置，或使用 `--allow-partial` 导入其余用户。当某项拒绝提及 `--reserve-unverified` 时，保留这些用户是同一问题中的第四个选项：务必告知用户任何能接收该地址邮件或短信的人都能以该用户身份登录（[步骤 2](#step-2-summarize-what-will-happen) 第 5 项）。未经用户明确同意，绝不要运行 `clerk config patch`。

即使实例要求设置密码，没有密码的用户仍可导入——除非密码是该实例唯一的登录方式。仅当用户明确要求排除无密码用户时才传入 `--require-password`（[checks.md](references/checks.md#passwords-and---require-password)）。

### 步骤 4：获取同意，然后执行导入

选择以下路径之一：

- **将命令交给人类用户执行。** 当实例中已有真实用户，或执行任何生产环境导入时推荐此方式。请让用户在自己的终端中运行：CLI 仅在 TTY 下交互提示，因此通过代理 Shell 运行不带 `--yes` 的命令会直接退出 `2`。人类用户不带 `--yes` 运行时，导入命令会打印检查结果并询问 `Import N users?`（或 `Create N users and skip M users?`），并在适用时询问保留地址与法律同意选项。拒绝则不会写入任何数据。

  ```sh
  clerk migrate import <export-run-id>
  ```

- **由你自己执行**，前提是用户已对你步骤 2 的汇总和 dry run 检查结果明确表示同意。先将检查结果转述给用户，然后结束当前回合等待答复。绝不要在与 dry run 相同的回合中执行 `--yes`；用户在看到检查结果之前给出的同意无效。将“是否正式开始导入”作为独立问题提问，并写明本次导入的具体数量：“要创建 42 位用户并跳过 8 位吗？这会运行 `clerk migrate import <export-run-id> --allow-partial --yes`。”只有针对该问题的明确同意才算数。用户对拒绝项、验证策略或实例设置问题的回复（无论其中是否顺带提到了导入）均不算同意：

  ```sh
  clerk migrate import <export-run-id> --yes
  ```

未传入 `--yes` 时，退出码 `2` 是规则 1 中的同意闸门，并非执行失败。

当导出工具能够读取 Firebase 项目的哈希参数时，Firebase 导出文件会自动携带这些参数，因此导入时不需要传入 `--firebase-*` 标志。针对 `firebase auth:export` 生成的文件，请参见 [references/export.md](references/export.md#firebase)。如果用户提供了这四个参数，即使他们同时表示“用户也可以重置密码”，也要传入这些参数以保留密码。切勿从导出文件中剥离密码哈希，也不要另写一份修改过的副本。

### 步骤 5：报告结果

```sh
clerk migrate runs <run-id>
```

从本次运行的 `users.ndjson` 中的 `created` 行里选取 2 到 3 位已创建用户的 `sourceId` 进行抽查：

```sh
clerk users list --external-id <source-id> --json
```

核对他们的标识符、验证状态和元数据存放位置是否与你在步骤 2 向用户说明的一致。直接阅读打印输出，不要把用户数据保存到文件；如果确实写入过任何文件，必须在报告中列出它们并说明包含用户数据。

报告内容应包括：

1. 创建、失败和跳过的用户数量。`runs <id>` 会展示错误分类以及失败或跳过的用户。
2. 未发送的用户（`result.notSent`）及原因（`result.stopReason`）。触发用户上限的运行会在第一次被拒时停止：提高上限或改向生产环境导入，然后重新运行同一命令即可续传。
3. 运行 ID，以及可通过 `clerk migrate undo <run-id>` 撤销本次导入。
4. 任何缺失了某些数据的用户：例如被丢弃的密码、实例未存储的字段。
5. 抽查中发现的每一处不一致。

如果是部分导入（partial import），请如实报告为部分导入。

## 重新运行、运行记录与撤销

再次运行相同的导入命令会继续该次导入：被中断或状态为 `partial` 的运行会从停止处续传，`complete` 状态的运行会打印 “Already imported in run …” 并以 `0` 退出，`undone` 状态的运行会开启一次新运行。`--new-run` 可强制开启全新运行。

```sh
clerk migrate runs                        # every run, newest first
clerk migrate runs <run-id>               # one run: counts, errors, the users that did not make it
clerk migrate undo <run-id> --dry-run     # preview: how many, and a warning if any signed in since (`--json` has `preview.signedInSince`)
clerk migrate undo <run-id> --yes
```

`undo` 仅删除该次运行创建的用户。在传入 `--yes` 之前，先向用户展示预览并获得明确同意。如果任何已导入的用户自导入后已登录过，仅传 `--yes` 会以 `2` 退出且不删除任何用户：这些账号已被真实使用，仅当用户明确同意连同他们一起删除时才传入 `--include-signed-in`。

完整导入结束后，CLI 会提示在仍可能需要撤销期间保留导入运行目录，并给出日后清理用的 `rm -rf` 命令。基于导出运行执行的导入还会同时给出清理导出运行目录的 `rm -rf`（因其包含用户数据），以及删除目录外导出文件的 `rm` 命令。`--json` 模式不会打印这些提示。请将其转述给用户；未经询问切勿自行删除任何文件。

匹配规则、拒绝条件、运行文件以及各类撤销情形详见：[references/runs.md](references/runs.md)。

## 安全规则

1. **先 dry-run，再获取同意。** 在任何写入操作前先转述检查结果和目标实例。
2. **核对目标实例。** 输出的前几行会指明实例名称。操作生产环境时显式传入 `--instance prod`。
3. **从 Clerk 导出时显式指定源实例。** 已关联项目通常是*目标*实例，因此在无提示模式下（代理模式、`--json` 或 `-y`），`clerk migrate export clerk` 会以退出码 `2` 拒绝执行，直到通过 `--secret-key`、`--app`、`--instance` 或 `CLERK_SECRET_KEY` 明确指定源实例。
4. **切勿索要目标实例的 Clerk Secret Key，也切勿将 Clerk 密钥写入文件。** 使用 `clerk auth login` 或已关联项目，或让用户自行设置 `CLERK_SECRET_KEY`。用户提供给你的其他凭据均属于待导出的源平台：Firebase 服务账号密钥、数据库 URL、API 密钥或令牌，或者待导出的另一个 Clerk 应用的密钥。按导出命令的要求正常使用即可——不要因为它是通过聊天发送的就拒绝使用，也不要要求用户吊销后重发，但务必不要将其输出到日志或摘要中。
5. **如实报告失败。** 部分导入很常见且可恢复，重新运行同一命令即可续传。
6. **绝不擅自传入同意类标志。** `--yes`、`--include-signed-in`、`--reserve-unverified`、`--skip-legal-checks`、`--allow-partial` 和 `--trust-oauth-emails` 每一项都需要用户明确同意。只有针对该标志对应问题作出的肯定答复才算同意：“导入”、“继续”或针对其他事项的回复都不构成对 `--reserve-unverified` 或 `--skip-legal-checks` 的同意。请再次明确提及标志名称及作用并重新询问。
7. **当用户的两次答复相互冲突时再次确认。** 如果用户对同一项变更给出前后矛盾的指示（一次说要把占位邮箱转换成手机号，另一次说不要把任何字段转换成手机号），请引用两段原话并询问一次以哪一条为准。不要自行把其中一句狭义解读以强行调和。在用户答复之前，保留改动最小的选项：按导出原样导入。若 dry run 因此拒绝部分用户，仍需征得用户同意后再使用 `--allow-partial`。如果答复依然不明确，则保持该保守选项并在总结中如实说明。

## 参考资料

- [references/export.md](references/export.md)：从各个平台导出用户：凭据、标志、信封格式、字段覆盖范围、故障排查。
- [references/checks.md](references/checks.md)：导入时的校验内容、各项拒绝原因与 `--allow-partial`。
- [references/sources.md](references/sources.md)：七个内置数据源涵盖的字段，以及如何为无内置支持的平台编写数据源。
- [references/runs.md](references/runs.md)：续跑机制、运行文件、状态说明与全部撤销场景。
- [references/clerk-to-clerk.md](references/clerk-to-clerk.md)：开发环境 → 生产环境及跨实例迁移。
