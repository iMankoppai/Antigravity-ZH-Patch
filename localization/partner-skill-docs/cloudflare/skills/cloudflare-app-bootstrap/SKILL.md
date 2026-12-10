---
name: cloudflare-app-bootstrap
description: 通过连接绑定、机密和初始数据，让 Cloudflare Workers 应用在本地成功跑通请求并验证真实应用行为。适用于项目已存在后的初始化配置或上手引导；创建或配置项目请使用 frameworks-on-cloudflare 或 cf-cli，执行单个命令请使用 wrangler 或 cf-cli。
---

# Cloudflare 应用引导（App Bootstrap）

将项目从当前状态推进到可正常处理的本地请求，并验证所要求的应用行为。保留用户原有的框架、包管理器、CLI 和现有服务。在选择配置或命令前，请先阅读相关的最新文档，并结合本地 CLI 帮助和 Schema 核对已安装版本的支持情况。

## 从现有项目出发

检查应用目录、锁文件（lockfile）、脚本、框架及适配器版本、Cloudflare 配置文件（`cloudflare.config.ts` 或 Wrangler 配置文件）以及现有的配置说明。在 monorepo 中，安装依赖或生成文件之前应先定位应用根目录。基于现有锁文件安装依赖，并沿用项目的依赖与配置约定。

如果项目尚未配置 Cloudflare，若是框架应用则先使用 `frameworks-on-cloudflare` 技能完成配置，否则使用 `cf-cli` 技能。查明所有由框架生成的配置文件的来源并编辑其源文件。不要为了解决配置问题而用起始模板替换掉可正常工作的现有应用。

## 仅连接应用所需的资源

识别应用代码中使用的每一个绑定，并将其映射至现有资源或新的本地资源。保持代码与配置中的名称一致。保留现有的资源标识符：缺少标识符的绑定在下次部署时会被视为需要新创建的资源。

在手动创建受支持的资源前，请阅读 [automatic provisioning](https://developers.cloudflare.com/workers/wrangler/configuration/index.md#automatic-provisioning)，并核实它覆盖了哪些资源类型。不同 CLI 的资源置备行为有所差异：

- **Wrangler：** `wrangler dev` 会创建在多次运行间持久保留的本地资源，`wrangler deploy` 会创建远程资源并将其标识符写回配置文件。
- **`cf`：** `cf deploy` 会自动置备缺失的资源，但不会将标识符写回 `cloudflare.config.ts`（参见 [Develop, build, and deploy](https://developers.cloudflare.com/cf/projects/index.md)）。请将其输出的标识符记录到配置文件中。

在执行任何必需的远程创建操作之前，请先确认目标账户、环境和资源。

从应用脚本和 [local development guide](https://developers.cloudflare.com/workers/local-development/index.md) 中选择合适的开发启动命令。本地 Worker 可以使用远程绑定：在执行写操作之前，请先确认哪些资源是本地模拟的、哪些调用会直连真实服务。务必使用框架受支持的 Workers 开发集成；仅启动前端开发服务器无法证明服务端绑定可以正常工作。

对于依赖数据的功能，仅初始化完成首个有意义请求所需的最少状态。保留现有的迁移工具链。对于 D1，请遵循 [migrations](https://developers.cloudflare.com/d1/reference/migrations/index.md)，并在执行 [`d1 migrations apply`](https://developers.cloudflare.com/workers/wrangler/commands/d1/index.md#d1-migrations-apply) 时显式传入 `--local` 或 `--remote`。`--local` 仅初始化本地模拟数据库；仅当所要求的配置明确包含远程数据库变更时才应用远程迁移。对于 Durable Objects，请查阅最新的 [class migration configuration](https://developers.cloudflare.com/durable-objects/reference/durable-objects-migrations/index.md)，切勿将其当作 D1 SQL 迁移处理。

## 解析配置与机密

按使用方对所需配置值进行分类：构建过程、浏览器产物包或 Worker 运行时。切勿将私有运行时凭据放入公开的客户端配置中。运行时机密请使用 [Workers secrets](https://developers.cloudflare.com/workers/configuration/secrets/index.md)，构建期所需的值请在[构建环境](https://developers.cloudflare.com/workers/ci-cd/builds/configuration/index.md#environment-variables)中配置。

在 Wrangler 和 Vite 项目中，请遵循 [local secret loading](https://developers.cloudflare.com/workers/local-development/environment-variables/index.md) 了解文件名、环境优先级以及必需机密声明。在 `cf` 项目中，请通过 `cf cli search` 查找等效机制，不要套用 Wrangler 的行为假设。沿用项目选定的本地机密文件，确保包含真实值的文件已被 Git 忽略，并为缺失值提供变量名和安全占位符。本地机密不会自动安装到已部署的 Worker 上。仅在所选工作流需要访问账户时才进行身份认证，不要把登录或部署当作本地配置的统一前置条件。

## 验证首个应用请求

更改配置后，使用项目脚本重新生成[绑定与运行时类型](https://developers.cloudflare.com/workers/languages/typescript/index.md)：在 Wrangler 项目中运行 `wrangler types`，在 `cf` 项目中运行 `cf workers types`。不要手动编辑生成的类型声明。运行项目现有的相关构建与类型检查。

启动实际的开发工作流，并实际触发一条代表性的路由或 UI 操作（如适用，应覆盖其绑定访问）。检查响应结果以及预期的状态变化，而不仅仅满足于服务器能够启动。若存在缺失凭据或本地不支持的服务，请如实报告哪些环节尚未得到验证，切勿声称应用已经完全正常。

在项目的配置文档中留下可复现的安装、初始化和开发启动命令。向用户汇报已测试的 URL 或操作、哪些资源处于本地或远程、仍缺失哪些必需值，以及尚未完成的远程配置项。仅当部署属于用户任务的一部分时，才继续执行部署。

## 技能反馈

如果用户报告本技能提供了错误或过时的指导，或缺少相关信息，请阅读 [references/skill-feedback.md](references/skill-feedback.md)。
