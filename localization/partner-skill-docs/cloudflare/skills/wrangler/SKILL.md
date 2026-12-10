---
name: wrangler
description: 在包含 wrangler.jsonc、wrangler.json 或 wrangler.toml 文件的项目中运行或排查 Wrangler CLI 命令，包括本地开发、Previews、部署和资源管理。对于新项目以及没有 Wrangler 配置文件的项目，请改用 cf CLI。
---

# Wrangler CLI

仅当项目包含 `wrangler.jsonc`、`wrangler.json` 或 `wrangler.toml` 且不存在 `cloudflare.config.ts`，或用户明确要求使用 Wrangler 时，才使用本技能。对于新项目、包含 `cloudflare.config.ts` 的项目或尚未配置 Cloudflare 的项目，请改用 Cloudflare CLI（`cf`）：如已安装则加载 `cf-cli` 技能，否则遵循 [Use cf with coding agents](https://developers.cloudflare.com/cf/agents/index.md)。不要向那些项目添加 Wrangler。

请以项目当前安装的 Wrangler 版本为准，在编写命令或配置前检索相关文档。CLI 参数标志与配置字段会不断演进，切勿依赖记忆中的示例。

## 检查项目

- 识别包管理器、已安装的 Wrangler 版本、包脚本、所用框架和 Wrangler 配置文件。通过项目脚本或包管理器运行命令，确保使用的是本地版本。需要安装依赖时依据现有锁文件执行；切勿为了匹配最新文档而静默升级 Wrangler。如果项目已有 Wrangler 配置文件但依赖中缺少 Wrangler，请按照 [installation guide](https://developers.cloudflare.com/workers/wrangler/install-and-update/index.md) 将其安装为本地依赖。
- 查明构建或部署命令实际使用的配置（包括框架生成的配置），并编辑其源文件而非生成产物。
- 在运行会修改远程状态的命令前，先确认目标账户、Worker、环境和资源。对于数据操作，明确目标为本地还是远程。

## 按需检索任务文档

如可用，使用 Cloudflare MCP `docs` 工具，或直接拉取下方对应的文档页面。顺着链接查阅具体命令或产品，避免一次性加载整套参考文档。如果页面地址发生变更，可通过 [Wrangler command index](https://developers.cloudflare.com/workers/wrangler/commands/index.md) 或 Cloudflare 文档搜索重新定位。

| 任务 | 参考来源 |
| --- | --- |
| 查找命令与标志，包括资源管理、部署、回滚与诊断 | 项目本地的 `wrangler --help` 和 `wrangler <command> --help`；[command reference](https://developers.cloudflare.com/workers/wrangler/commands/index.md) |
| 编辑配置或添加绑定 | 已安装的 `wrangler/config-schema.json`（通常位于 `node_modules` 下）；[configuration reference](https://developers.cloudflare.com/workers/wrangler/configuration/index.md) |
| 部署框架应用 | [Framework guides](https://developers.cloudflare.com/workers/framework-guides/index.md)；遵循项目现有框架与适配器的指南 |
| 按要求将应用迁移至 Workers | [Pages to Workers](https://developers.cloudflare.com/workers/static-assets/migration-guides/migrate-from-pages/index.md)；[Vercel to Workers](https://developers.cloudflare.com/workers/static-assets/migration-guides/vercel-to-workers/index.md) |
| 配置预发布（staging）或生产环境 | [Environments](https://developers.cloudflare.com/workers/wrangler/environments/index.md) |
| 在本地、CI 或已部署 Worker 上设置机密 | [Secrets](https://developers.cloudflare.com/workers/configuration/secrets/index.md) |
| 生成绑定与运行时类型 | [TypeScript](https://developers.cloudflare.com/workers/languages/typescript/index.md) |
| 本地运行或选择测试方案 | [Local development](https://developers.cloudflare.com/workers/local-development/index.md)；[testing](https://developers.cloudflare.com/workers/testing/index.md) |
| 为 Wrangler 选择角色、作用域或 API 令牌权限 | [Roles and permissions](https://developers.cloudflare.com/workers/authorization/index.md)；[Workers roles and permissions](https://developers.cloudflare.com/workers/authorization/workers/index.md#wrangler) |
| 创建或管理分支/PR 预览环境 | [Previews overview](https://developers.cloudflare.com/workers/previews/index.md)；[get started](https://developers.cloudflare.com/workers/previews/get-started/index.md)；[configuration](https://developers.cloudflare.com/workers/previews/configuration/index.md) |
| 决定 Preview 资源采用隔离还是共享 | [Resources and isolation](https://developers.cloudflare.com/workers/previews/resources/index.md)（含其当前限制） |
| 配置 Preview URL、访问控制、调试或 CI | [Custom domains](https://developers.cloudflare.com/workers/previews/custom-domains/index.md)；[test and debug](https://developers.cloudflare.com/workers/previews/test-and-debug/index.md)；[examples](https://developers.cloudflare.com/workers/previews/examples/index.md) |
| 在 Previews、Version URLs 与 Wrangler 环境间抉择 | [Compare workflows](https://developers.cloudflare.com/workers/previews/compare-workflows/index.md) |
| 诊断认证或选择账户 | [General commands](https://developers.cloudflare.com/workers/wrangler/commands/general/index.md)（含 `whoami`）；[authentication profiles](https://developers.cloudflare.com/workers/wrangler/profiles/index.md) |
| 部署免认证原型 | [Claim deployments](https://developers.cloudflare.com/workers/platform/claim-deployments/index.md)（了解资格、有效期与认领 URL 处理）；生产或 CI 请使用正式永久账户 |

使用已安装版本的帮助输出和 Schema 核实文档中的特性在项目版本中是否可用。如果某必需特性需要升级，明确告知该依赖要求。如果无法在线检索，说明信息缺口并利用本地已有依据，切勿捏造语法。

## 应用变更

- 新配置优先使用 `wrangler.jsonc`。新项目的 [compatibility date](https://developers.cloudflare.com/workers/configuration/compatibility-dates/index.md) 设为当天日期；升级现有项目的日期时需审查运行时变更并充分测试。保留现有项目约定，避免顺带做无关的格式迁移。
- 添加绑定或变量前先检查环境继承规则。部分字段必须为每个环境单独声明；默认配置能跑通并不代表 staging 环境也已配置正确。
- 使用 Cloudflare Vite 插件时，在开发或构建阶段通过 `CLOUDFLARE_ENV` 选择环境并部署对应的构建产物；在部署阶段指定环境并不会重定向已扁平化的配置。参见 [Vite environments](https://developers.cloudflare.com/workers/vite-plugin/reference/cloudflare-environments/index.md)。
- 部署前先与控制台上的更改对齐：Wrangler 可能会覆盖控制台里设置的变量与路由。绑定现有资源时请核对资源标识符；遗漏标识符可能触发 [automatic provisioning](https://developers.cloudflare.com/workers/wrangler/configuration/index.md#automatic-provisioning)。
- 开发期间注意区分本地模拟与远程绑定。本地运行的 Worker 仍可能访问真实远程资源；测试写入操作前请先核查所选绑定。
- 执行远程命令前，先明确当前认证的成员或 API 令牌，并检索该精确操作所需的最新角色与作用域。优先采用满足用户意图的最小权限作用域。`wrangler login` 的 OAuth 流程不支持细粒度授权；需要细粒度权限时请使用账户级 API 令牌，且绝不可要求用户将其粘贴到聊天中。
- 严禁将机密明文写入命令行参数、源码或日志。请使用文档规定的交互式输入或受保护的文件/标准输入机制。本地机密文件必须被版本控制忽略，且不会自动上传为已部署机密。遇到本地机密缺失时，请查阅机密文档中的文件加载优先级以及 `secrets.required` 声明。
- 将 `wrangler secret put` 和 `secret delete` 视为部署操作：它们会创建新版本并立即生效。当更改需要分阶段暂存时，请使用文档中的 `wrangler versions secret` 工作流。
- 执行回滚前，请核查 [rollback limitations](https://developers.cloudflare.com/workers/versions-and-deployments/rollbacks/index.md)：已连接的资源及其数据不会随 Worker 代码一并回滚。

## 使用 Workers Previews

- Workers Previews 要求项目本地安装 Wrangler 4.135.0 或更高版本；项目命令不会使用较新的全局安装版本。请检查项目锁定的版本，如有需要则明确说明依赖升级要求。
- 使用 Previews 在同一 Worker 下管理分支与 Pull Request 环境；使用 Version URLs 搭配生产资源检查特定已上传版本；使用 Wrangler 环境管理持久且独立部署的 Worker。请遵循 [Compare workflows](https://developers.cloudflare.com/workers/previews/compare-workflows/index.md)，不要沿用旧版带别名的 Version URL 工作流。
- 先了解用户如何管理生产配置与部署。通过与生产相同的配置体系（如 Wrangler、控制台或 Terraform）配置 Preview 域名；除非用户要求其他流程，否则沿用用户现有的部署路径（如本地 CLI、Workers Builds 或外部 CI）运行 Preview 部署。对齐管理方式，但不要照搬生产资源绑定或数据。
- 部署前遵循最新的 [configuration placement table](https://developers.cloudflare.com/workers/previews/configuration/index.md#what-goes-in-the-previews-block) 和 [resource matrix and limitations](https://developers.cloudflare.com/workers/previews/resources/index.md)。切勿仅凭 Preview 名称推断资源已隔离，也不要在未经用户明确同意共享的情况下允许向生产资源写入数据。
- 告知用户：除非配置了访问控制，否则 Preview URL 默认公开可访问，由用户决定是否对其进行保护。按照所选方案遵循 [custom domain and access guidance](https://developers.cloudflare.com/workers/previews/custom-domains/index.md)。
- 确认用户计划操作的是哪个 Worker 或 Wrangler 环境。针对 Wrangler 环境操作时，必须向每条 Preview 命令传入相同的 `--env` 参数；省略该参数将作用于顶层 Worker。

## 验证

在 TypeScript 项目中修改配置或绑定后，使用项目的 `wrangler types` 命令重新生成类型，切勿手改生成文件。运行相关的现有类型检查或测试。

对于部署变更，使用项目构建流程并在支持时结合目标配置和环境运行 `wrangler deploy --dry-run`。干跑（dry run）成功仅验证了构建和打包，并不代表远程资源或运行时行为正常；请按任务需求补充本地或远程验证。

对于 Previews，返回了 URL 并不代表依赖缺失绑定（Wrangler 已报告缺失）的功能可用。请结合 Preview 专属日志和配置验证用户所需的实际行为。对生产资源的写入、破坏性测试以及删除具名 Preview 必须严格符合用户的明确意图。

汇报变更内容、目标环境、已执行的检查以及尚未解决的验证缺口。当结论依赖于当前命令或配置行为时，附上所参考的文档链接。

## 技能反馈

如果用户报告本技能提供了错误或过时的指导，或缺少相关信息，请阅读 [references/skill-feedback.md](references/skill-feedback.md)。
