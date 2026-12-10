---
name: frameworks-on-cloudflare
description: 在 Cloudflare Workers 上构建、迁移和部署 Web 框架应用。适用于 Astro、SvelteKit、React Router、TanStack Start、Nuxt、Hono 或 React/Vue SPA 等框架项目以 Cloudflare 为目标，或框架代码仓库包含 Workers 部署配置的场景。
---

# 在 Cloudflare 上使用 Web 框架构建

将框架作为主要开发界面，并将 Cloudflare Workers 作为部署目标。静态站点与 SPA 构建产物请使用 [Workers Static Assets](https://developers.cloudflare.com/workers/static-assets/index.md) 提供服务。对于新应用，切勿选择 Pages 模板、Pages 部署命令或 Pages 专用预设；在执行不相关的维护任务时，请保留现有的 Pages 部署。

## 确定项目路径

1. 修改前先检查代码仓库。识别所用框架、已安装版本、包管理器、渲染模式、现有适配器以及 Cloudflare 配置（`cloudflare.config.ts`，或 `wrangler.jsonc`、`wrangler.json`、`wrangler.toml`）。
2. 尊重并保留用户的框架选型。判断任务是新建项目、适配现有项目，还是仅修改应用代码。
3. 仅阅读下方对应的那一行、其 Workers 框架指南以及该框架官方的 Agent 指南。
4. 根据项目当前状态完成初始化配置：
   - **新建项目：** 按照对应框架的 Workers 指南创建项目。这些指南目前使用 C3 创建项目并为其配置 Wrangler；这是 `cloudflare` 技能中“新项目默认使用 `cf`”规则的一项例外，因为 `cf` 文档尚未涵盖框架项目创建。创建完成后项目即带有 Wrangler 配置，随后适用下一条规则。
   - **已有 Wrangler 配置的现有项目：** 保持使用 Wrangler 并加载 `wrangler` 技能。按照框架指南完成适配器与配置更改。切勿在其中运行 `cf init .`、`cf dev`、`cf build` 或 `cf deploy`。
   - **尚无 Cloudflare 配置的现有项目：** 使用 `cf`，它会自动检测受支持的框架并完成配置；参见 [Start from an existing project](https://developers.cloudflare.com/cf/get-started/first-worker/index.md#start-from-an-existing-project) 和 `cf-cli` 技能。检测成功并不代表项目一定能通过构建。如果构建失败或框架不受支持，请按照对应框架指南进行手动配置。
5. 仅更改集成所需的适配器、运行时、构建与部署配置。检查生成的包脚本，运行框架自带的检查和构建，并在部署前于本地验证 Worker。

| 框架 | Workers 配置方式 | 官方上游 Agent 指南 |
| --- | --- | --- |
| Next.js | 加载 `nextjs-on-cloudflare` 技能。 | 详见该技能内说明。 |
| TanStack Start | 遵循 [Workers guide](https://developers.cloudflare.com/workers/framework-guides/web-apps/tanstack-start/index.md)，其使用 Cloudflare Vite 插件。注意区分 Start 与独立的 TanStack Router。 | 使用 [TanStack Intent](https://tanstack.com/intent/latest/docs/getting-started/quick-start-consumers) 发现并加载已安装的包技能，包括 [Start's deployment guidance](https://github.com/TanStack/router/blob/main/packages/start-client-core/skills/start-core/deployment/SKILL.md)。 |
| React Router | 识别 Framework、Data 或 Declarative 模式。全栈配置请遵循 [Workers guide](https://developers.cloudflare.com/workers/framework-guides/web-apps/react-router/index.md)。Cloudflare Vite 插件不支持 SPA 模式，且预渲染存在版本要求；选用前请查阅指南。 | 加载官方 [React Router skill](https://github.com/remix-run/react-router/blob/main/.agents/skills/react-router/SKILL.md)、其对应的模式参考以及已安装包的本地文档（如可用）。 |
| SvelteKit | 遵循 [Workers guide](https://developers.cloudflare.com/workers/framework-guides/web-apps/sveltekit/index.md)，其使用 `@sveltejs/adapter-cloudflare`。 | 使用 [Svelte's official skills](https://svelte.dev/docs/ai/skills) 与 [AI setup guidance](https://svelte.dev/docs/ai/instructions)。 |
| Hono | 选择纯 API Worker 或前端加 API。 [Cloudflare guide](https://developers.cloudflare.com/workers/framework-guides/web-apps/more-web-frameworks/hono/index.md) 涵盖 Hono 搭配 React SPA；纯 API 应用请使用 [Hono's Workers guide](https://hono.dev/docs/getting-started/cloudflare-workers)。 | 从 [honojs/skills](https://github.com/honojs/skills) 加载应用技能。 |
| Astro | 区分完全预渲染输出与按需渲染：静态站点作为静态资源部署，按需渲染则使用 `@astrojs/cloudflare`。遵循 [Workers guide](https://developers.cloudflare.com/workers/framework-guides/web-apps/astro/index.md)。 | 使用 Astro 的 [official AI guidance and docs MCP](https://docs.astro.build/en/guides/build-with-ai/)。 |
| Nuxt | 遵循 [Workers guide](https://developers.cloudflare.com/workers/framework-guides/web-apps/more-web-frameworks/nuxt/index.md) 以配置最新的 Nitro 集成与绑定。 | 使用 [Nuxt docs MCP](https://nuxt.com/docs/4.x/guide/ai/mcp)；仅在使用 Nuxt UI 时加载 [Nuxt UI skill](https://ui.nuxt.com/getting-started/ai/mcp)。 |
| React 或 Vue SPA | 遵循 [React + Vite](https://developers.cloudflare.com/workers/framework-guides/web-apps/react/index.md) 或 [Vue](https://developers.cloudflare.com/workers/framework-guides/web-apps/vue/index.md) Workers 指南。注意区分纯客户端 SPA 与全栈框架。 | 使用所选框架的官方指南进行应用开发。 |

对于其他框架，请从 [framework guides index](https://developers.cloudflare.com/workers/framework-guides/index.md) 入手。

## 技能反馈

如果用户报告本技能提供了错误或过时的指导，或缺少相关信息，请阅读 [references/skill-feedback.md](references/skill-feedback.md)。
