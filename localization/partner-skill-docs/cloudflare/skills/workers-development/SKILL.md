---
name: workers-development
description: 在本地开发期间使用 cf dev、wrangler dev 或 Cloudflare Vite 插件运行、检查和调试 Cloudflare Workers，借助 Local Explorer 读取和初始化绑定数据并查询本地追踪与日志；同时将生产环境调试引导至 Workers 可观测性。无论项目是否使用 Wrangler，均适用于请求调试。
---

# Workers 开发与调试

沿用项目现有的工具链、脚本和配置。已安装工具的帮助文档、Local Explorer API Schema 以及最新官方文档描述了受支持的操作；请直接查阅它们，不要猜测端点或参数标志。

| 需求 | 工具与发现方式 |
| --- | --- |
| 本地运行 | 使用项目现有的开发命令：在 `cf` 项目中为 `cf dev`，否则使用 Wrangler 或 Cloudflare Vite 开发脚本。参见 [local development](https://developers.cloudflare.com/workers/local-development/index.md)。 |
| 检查或填充本地绑定数据 | [Local Explorer](https://developers.cloudflare.com/workers/local-development/local-explorer/index.md) 是面向本地 KV、R2、D1、SQLite 后端 Durable Objects 和 Workflows 的 UI 与 API，还可触发 Cron 处理器。在开发服务器源站打开 `/cdn-cgi/local/explorer`。 |
| 调试本地请求 | Local Explorer 无需改动代码即可捕获每次本地调用的追踪记录与日志（包含绑定操作）。在添加日志打印代码之前先查看追踪。 |
| 调试已部署的 Worker | 通过 [Workers observability](https://developers.cloudflare.com/workers/observability/index.md) 选择日志、追踪或指标，或在已安装时查阅 `cloudflare` 技能的可观测性参考文档。如果已连接 Cloudflare MCP 服务器（随本插件捆绑提供），先用 `search` 查找 [Workers Observability API](https://developers.cloudflare.com/api/resources/workers/subresources/observability/index.md) 操作，再用 `execute` 调用它们，并限定目标账户、Worker 和时间窗口。 |

## 使用 Local Explorer API

当开发服务器检测到 AI Agent 时（包括在 `cf dev` 下运行），它会输出包含 API URL 及相关端点的提示。从开发服务器源站的 `/cdn-cgi/local/explorer/api` 获取 OpenAPI 规范，然后仅提取当前任务所需的操作。如果没有看到提示，直接请求该 URL。如果 API 或某个操作缺失，请将已安装的 Wrangler 或 Vite 插件版本与 Local Explorer 文档中的版本要求进行比对。

绑定默认在本地模拟运行，但配置了 `remote: true` 的绑定即使在 Worker 本地运行时也会直连真实已部署的资源，追踪记录同样会捕获这些远程调用。在填充或写入数据前，务必确认哪些绑定指向远程资源。

## 技能反馈

如果用户报告本技能提供了错误或过时的指导，或缺少相关信息，请阅读 [references/skill-feedback.md](references/skill-feedback.md)。
