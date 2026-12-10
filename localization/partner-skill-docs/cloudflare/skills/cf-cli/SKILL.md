---
name: cf-cli
description: Cloudflare 官方 cf CLI（测试版），用于操作 Cloudflare 公共 API 和 Workers 项目。适用于在终端查找并运行 Cloudflare 命令——登录与配置文件、cf cli search、cf schema、cf deploy/dev/build、面向 DNS/区域/D1/KV/R2 的资源命令——以及在项目中选择使用 cf 还是 Wrangler。
---

# Cloudflare CLI (`cf`)

`cf` 是 Cloudflare 面向公共 Cloudflare API（2,900+ 条命令，大多数由 API Schema 自动生成）以及 Workers 项目的命令行工具。目前处于测试版（beta）：在稳定版发布前，命令、配置和 Build Output 均可能发生变化。

**优先检索而非依赖预训练知识。** 请先向 `cf cli search` 描述任务，使用 `cf schema` 或 `--help` 检查匹配结果，并在运行未验证的命令前使用 `--dry-run` 进行预览。

文档索引：https://developers.cloudflare.com/cf/llms.txt

## 文档列表

| 主题 | 页面 |
|-------|------|
| 安装、登录、凭据与账户选择 | https://developers.cloudflare.com/cf/get-started/index.md |
| 使用 `cf init`、`cf dev`、`cf deploy` 创建首个 Worker | https://developers.cloudflare.com/cf/get-started/first-worker/index.md |
| 在终端查找、创建和删除资源 | https://developers.cloudflare.com/cf/get-started/resources/index.md |
| 面向 Wrangler 用户的 `cf` 指南 | https://developers.cloudflare.com/cf/wrangler/index.md |
| 使用 `cf migrate` 迁移 Wrangler 项目 | https://developers.cloudflare.com/cf/wrangler/migrate/index.md |
| Wrangler 到 `cf` 命令与配置对照参考 | https://developers.cloudflare.com/cf/wrangler/reference/index.md |
| 开发、构建与部署；模式与预览 | https://developers.cloudflare.com/cf/projects/index.md |
| 带类型定义的 `cloudflare.config.ts` | https://developers.cloudflare.com/cf/projects/cloudflare-config/index.md |
| 将 `cf` 与编程 Agent 搭配使用（安全规则） | https://developers.cloudflare.com/cf/agents/index.md |
| CI、API 令牌、无人值守认证 | https://developers.cloudflare.com/cf/ci/index.md |
| 环境变量 | https://developers.cloudflare.com/cf/environment-variables/index.md |
| 使用 `cf sql query` 查找缓慢或高开销的 D1 数据库与查询 | https://developers.cloudflare.com/d1/observability/find-expensive-queries/index.md |

## 第一步：检查安装与登录状态

```bash
npm install --global cf   # installs two equivalent commands: `cf` and `cloudflare`
cf --version
cf auth whoami
```

- 需要 Node.js 22.18 或更高版本。不支持 Bun。
- 如果 `PATH` 中已存在另一个名为 `cf` 的工具，请改用 `cloudflare`——该安装包同时提供这两条命令。
- `cf auth login` 会输出一个链接和一次性验证码，然后打开浏览器。在远程机器、SSH 会话或容器中，请添加 `--no-browser`，使 `cf` 仅打印链接，以便你在另一台设备上完成批准。添加 `--force` 可重新登录。
- `cf` 独立维护自己的凭据，不会复用 Wrangler 的登录状态。
- 无人值守的 Agent 和 CI 无法完成 `cf auth login`——请改设 `CLOUDFLARE_API_TOKEN`（参见 https://developers.cloudflare.com/cf/ci/index.md）。

若希望 Agent 优先使用 `cf`，请将以下内容添加到用户级 `AGENTS.md`、`CLAUDE.md` 或等效文件中：

```md
When interacting with Cloudflare, use the `cf` CLI unless the project has a
Wrangler configuration file.
```

## 查找命令

```bash
cf cli search "create a DNS record"   # local, no credentials; quote the whole task; up to 5 JSON matches
cf schema d1 create                   # API request shape: method, path, params, body fields
cf <command> --help                   # arguments and options (e.g. cf deploy --help)
```

`cf cli search` 将整个任务作为单个参数接收——如果不加引号，第一个词之后的单词会被解析为未知命令。`cf schema` 涵盖自动生成的 API 命令；若要查看命令参数和选项，请使用 `--help`。

## 读取输出

- 执行结果以 JSON 格式输出至标准输出（stdout）；状态消息和错误输出至标准错误（stderr），因此通过管道传给 `jq` 或重定向时无需额外参数。
- 列表命令会打印单页 JSON 数组；不同命令的分页选项各异，请通过 `--help` 查看。
- 失败的命令会以非零退出码退出，并将错误信息输出到标准错误。

## 安全运行命令

- **先预览。** `--dry-run` 会将请求以 JSON 形式打印出来而不实际发送，且不需要凭据。
- **被中止的删除操作仍返回退出码 0。** 在非交互式会话中，不带 `--force` 执行破坏性命令会向标准错误输出 `Aborted.` 并以 `0` 退出——退出码为零并不代表资源已被删除。
- **允许 `--force` 前务必仔细审查。** 在某些命令中，`--force` 同时也是一个 API 参数（例如，`cf workers delete --force` 还会删除被其他 Worker 引用的 Worker）。
- **`--local` 支持有限。** 它仅适用于 KV 键、D1 数据库（`cf d1 raw`、`cf d1 migrations list|apply`）和 R2 对象；其他命令（包括 `cf d1 query`）会直接报错而不会调用 API。

## 为项目选择 CLI

- 存在 `cloudflare.config.ts`：使用 `cf`。
- 存在 `wrangler.jsonc`、`wrangler.json` 或 `wrangler.toml`，且不存在 `cloudflare.config.ts`：继续使用 Wrangler 执行 `dev`、`build` 和 `deploy`。不要在此类项目中运行 `cf dev`、`cf build` 或 `cf deploy`——它们可能会生成忽略 Wrangler 文件的新配置，或者直接失败。但 `cf` 的资源命令（DNS、区域、存储）可以与其并行使用。仅在用户要求时才运行 `cf migrate`，并遵循 [Migrate a Wrangler project](https://developers.cloudflare.com/cf/wrangler/migrate/index.md)：先用 `cf migrate --dry-run` 预览，再运行 `cf migrate`，然后解决生成的 `cloudflare.config.ts` 中的 `TODO(@cloudflare)` 注释。
- 两者皆不存在：按照 [Use cf with coding agents](https://developers.cloudflare.com/cf/agents/index.md) 的建议，使用 `cf`。不要安装 Wrangler 或创建 Wrangler 配置文件。

产品文档通常只展示 Wrangler 命令和 `wrangler.jsonc` 配置。在 `cf` 项目中，应将其视为需要转换的任务而非直接运行的命令，也不要添加 Wrangler 配置文件。每个项目只使用一种 CLI，唯一例外是 [Commands `cf` does not support yet](#commands-cf-does-not-support-yet) 中列出的命令。如需查找对应的 `cf` 命令，请参阅 [Wrangler to cf reference](https://developers.cloudflare.com/cf/wrangler/reference/index.md) 或使用 `cf cli search`。不要凭记忆转换 Wrangler 命令。完整对比请参阅 [`cf` for Wrangler users](https://developers.cloudflare.com/cf/wrangler/index.md)。

## `cf` 尚未支持的命令 {#commands-cf-does-not-support-yet}

`cf` 尚未支持全部 Wrangler 命令。对于这些命令，请使用 `npx wrangler` 运行，而不要将 Wrangler 添加到项目依赖中。由于 Wrangler 不会读取 `cloudflare.config.ts`，因此需要传入 Worker 名称：

- 实时日志：`npx wrangler tail <WORKER_NAME>`。
- 单个机密（secret）：`npx wrangler secret put <SECRET_NAME> --name <WORKER_NAME>`。或者在部署新 Worker 版本时，向 `cf deploy` 或 `cf workers versions create` 传入 `--secrets-file <PATH>` 以一并上传机密。

最新清单请参阅 [Wrangler to cf reference](https://developers.cloudflare.com/cf/wrangler/reference/index.md) 中的“Commands not yet supported”部分。

## 技能反馈

如果用户报告本技能提供了错误或过时的指导，或缺少相关信息，请阅读 [references/skill-feedback.md](references/skill-feedback.md)。
