---
name: gateway-workers
description: 构建、调试或审查由 Gateway HTTP 策略中的 Forward 动作调用的 Cloudflare Workers，包括 GatewayMiddleware 入口点、Gateway 类型、上下文与续传（continuation）。
---

# Gateway Workers

在实现 Worker 之前，请先阅读最新的 [Forward guide](https://developers.cloudflare.com/cloudflare-one/traffic-controls/integrate-workers/forward-traffic/index.md)。该指南定义了 Gateway 如何对放行的 HTTP 流量调用 Workers。请检索下方对应页面，切勿凭记忆向项目中复制配置、API 载荷或限额。

## 工作流

1. 检查现有 Worker，并针对所需的转换逻辑、合成响应或后台任务选择合适的 [Worker template](https://developers.cloudflare.com/cloudflare-one/traffic-controls/integrate-workers/worker-templates/index.md)。
2. 导出一个继承自 `cloudflare:workers` 中 `WorkerEntrypoint` 的具名类 `GatewayMiddleware`。实现 `handle(request, context, next)` 并返回 `Response`。Gateway 通过 RPC 调用该方法。仅导出默认 `fetch()` 处理器并不符合 Forward 契约。
3. 使用 TypeScript 时，遵循所选模板中最新的包安装与类型导入说明。
4. 通过第二个参数访问 [Gateway context](https://developers.cloudflare.com/cloudflare-one/traffic-controls/integrate-workers/available-context/index.md)。它描述的是原始请求，即使 Worker 修改了请求对象也不会随之改变。注意将其与 `this.ctx`（Workers 执行上下文）和 `this.env`（绑定）区分开来。
5. 最多调用一次 `next(request)` 以继续用户的请求，或在不调用它的情况下直接返回合成响应。`next()` 始终指向原始目标地址；对目标 URL 或 Host 的修改会被忽略，且不支持重定向、重试或扇出（fan out）。如需向其他目标发送请求，请使用 `fetch()`。它会发起独立的子请求，不会继承用户的 Gateway 策略或出站配置。

## 上下文

请参照官方发布的类型定义与上下文参考文档确认字段名称及可用性。将假值身份（`!identity`）视为匿名用户，并对可选的设备态势值做好空值保护。仅在需要时调用 `await context.identity()` 或 `await context.devicePosture()`。这两个 getter 都可能 reject。当 Worker 依赖这些信息时，应将查询失败与值缺失分开捕获，并分别决定处理策略。始终使用 Gateway 提供的身份信息，切勿信任客户端传入的身份请求头。

## Gateway 行为特征

- 只有第一条匹配的 Forward 策略会调用 Worker。Worker 被调用并不代表请求体检测已经成功。请遵循 Forward 指南中的 [inspection order](https://developers.cloudflare.com/cloudflare-one/traffic-controls/integrate-workers/forward-traffic/index.md#how-it-works)。
- Gateway 会对最终响应（包括合成响应）执行检测。修改后的请求字节在抵达源站前不会再次接受检测。
- 选择目标流量前，请查阅 Forward 指南的 [limitations](https://developers.cloudflare.com/cloudflare-one/traffic-controls/integrate-workers/forward-traffic/index.md#known-limitations)：HTTPS 需要先解密，WebSocket 会绕过 Worker，且匹配的 Workers VPC 流量会被丢弃。Worker 调用失败默认采用失效关闭（fail closed）策略。

## 验证

对照已安装的 Gateway 类型进行类型检查，并测试具名 RPC 入口点（涵盖调用零次或一次 `next()` 以及 Worker 用到的上下文值）。随后通过限定作用域的 Gateway Forward 策略测试一条放行的请求。直接向默认 `fetch()` 处理器发请求无法验证 Gateway 链路。请遵循所选模板的测试流程及 Forward 指南中的排查步骤。

检查 [response and streaming rules](https://developers.cloudflare.com/cloudflare-one/traffic-controls/integrate-workers/forward-traffic/index.md#known-limitations)：最终返回的状态码必须在 `200` 到 `599` 之间；对 HEAD 请求或状态码 `204`、`205`、`304` 不得返回响应体；对响应体应采用流式传输而非整块缓存在内存中。

## 相关技能

- [cloudflare-one](../cloudflare-one/SKILL.md)：Gateway 策略设计、流量路径、身份、TLS 与灰度推广。
- [workers-best-practices](../workers-best-practices/SKILL.md)：流式处理、绑定、生成的环境类型、后台任务、可观测性与运行时测试。
- [CLI selection](../cloudflare/SKILL.md#choose-the-cli)：为项目配置和部署选择合适的 `cf-cli` 或 `wrangler` 技能。

## 技能反馈

如果用户报告本技能提供了错误或过时的指导，或缺少相关信息，请阅读 [references/skill-feedback.md](references/skill-feedback.md)。
