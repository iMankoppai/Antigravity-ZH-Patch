---
name: agents-sdk
description: 使用 agents 包构建、调试或审查 Cloudflare Agents SDK 应用程序。
---

# Cloudflare Agents SDK

你对 Agents SDK 的知识可能已经过时。对于任何 Agents SDK 任务，请**优先检索而非依赖预训练知识**。

## 检索来源

Cloudflare 文档：https://developers.cloudflare.com/agents/index.md

| 主题 | 文档 URL | 适用场景 |
|-------|----------|---------|
| 快速上手 | [Quick start](https://developers.cloudflare.com/agents/getting-started/quick-start/index.md) | 首个 Agent、项目初始化 |
| 添加到现有项目 | [Add to existing project](https://developers.cloudflare.com/agents/getting-started/add-to-existing-project/index.md) | 安装到现有的 Workers 应用中 |
| 配置 | [Configuration](https://developers.cloudflare.com/agents/runtime/operations/configuration/index.md) | `wrangler.jsonc`、绑定、静态资源、部署 |
| Agent 类 | [Agents API](https://developers.cloudflare.com/agents/runtime/agents-api/index.md) | Agent 生命周期、设计模式、常见陷阱 |
| 状态管理 | [Store and sync state](https://developers.cloudflare.com/agents/runtime/lifecycle/state/index.md) | `setState`、`validateStateChange`、持久化 |
| 路由 | [Routing](https://developers.cloudflare.com/agents/runtime/communication/routing/index.md) | URL 模式、`routeAgentRequest` |
| 可调用方法 | [Callable methods](https://developers.cloudflare.com/agents/runtime/lifecycle/callable-methods/index.md) | `@callable`、RPC、流式传输、超时 |
| 任务调度 | [Schedule tasks](https://developers.cloudflare.com/agents/runtime/execution/schedule-tasks/index.md) | `schedule()`、`scheduleEvery()`、cron |
| 工作流 | [Run workflows](https://developers.cloudflare.com/agents/runtime/execution/run-workflows/index.md) | `AgentWorkflow`、持久化多步骤任务 |
| HTTP/WebSockets | [WebSockets](https://developers.cloudflare.com/agents/runtime/communication/websockets/index.md) | 生命周期钩子、休眠（hibernation） |
| 聊天 Agent | [Chat agents](https://developers.cloudflare.com/agents/communication-channels/chat/chat-agents/index.md) | `AIChatAgent`、流式输出、工具、持久化 |
| 客户端 SDK | [Client SDK](https://developers.cloudflare.com/agents/communication-channels/chat/client-sdk/index.md) | `useAgent`、`AgentClient`、状态、RPC、HTTP |
| 客户端工具 | [Client tools](https://developers.cloudflare.com/agents/harnesses/think/client-tools/index.md) | 客户端工具、`autoContinueAfterToolResult` |
| 服务端驱动消息 | [Autonomous responses](https://developers.cloudflare.com/agents/communication-channels/chat/autonomous-responses/index.md) | `saveMessages`、`waitUntilStable`、服务端发起的轮次 |
| 可恢复流式传输 | [Chat agents](https://developers.cloudflare.com/agents/communication-channels/chat/chat-agents/index.md#resumable-streaming) | 断连后的流恢复 |
| 电子邮件 | [Email](https://developers.cloudflare.com/agents/communication-channels/email/index.md) | 邮件路由、安全回复解析器 |
| MCP 客户端 | [MCP client](https://developers.cloudflare.com/agents/model-context-protocol/apis/client-api/index.md) | 连接到 MCP 服务器 |
| MCP 服务器 | [MCP server](https://developers.cloudflare.com/agents/model-context-protocol/apis/handler-api/index.md) | 使用 `createMcpHandler` 构建 MCP 服务器 |
| MCP 传输层 | [MCP transports](https://developers.cloudflare.com/agents/model-context-protocol/protocol/transport/index.md) | Streamable HTTP、SSE、RPC 传输选项 |
| 保护 MCP 服务器 | [Securing MCP](https://developers.cloudflare.com/agents/model-context-protocol/guides/securing-mcp-server/index.md) | OAuth、代理 MCP、安全加固 |
| 人机协作（Human-in-the-loop） | [Human-in-the-loop](https://developers.cloudflare.com/agents/concepts/agentic-patterns/human-in-the-loop/index.md) | 工作流审批、信息征询（elicitation）、超时处理 |
| 持久化执行 | [Durable execution](https://developers.cloudflare.com/agents/runtime/execution/durable-execution/index.md) | `runFiber()`、`stash()`、抵御 DO 驱逐 |
| 队列 | [Queue](https://developers.cloudflare.com/agents/runtime/execution/queue-tasks/index.md) | 内置 FIFO 队列、`queue()` |
| 重试 | [Retries](https://developers.cloudflare.com/agents/runtime/execution/retries/index.md) | `this.retry()`、退避/抖动 |
| 可观测性 | [Observability](https://developers.cloudflare.com/agents/runtime/operations/observability/index.md) | Diagnostics-channel 事件 |
| 推送通知 | [Push notifications](https://developers.cloudflare.com/agents/communication-channels/webhooks/push-notifications/index.md) | 从 Agent 发送 Web Push + VAPID |
| Webhooks | [Webhooks](https://developers.cloudflare.com/agents/communication-channels/webhooks/index.md) | 接收外部 Webhook |
| 跨域认证 | [Cross-domain auth](https://developers.cloudflare.com/agents/runtime/operations/cross-domain-authentication/index.md) | WebSocket 认证、令牌、CORS |
| 只读连接 | [Readonly](https://developers.cloudflare.com/agents/runtime/communication/readonly-connections/index.md) | `shouldConnectionBeReadonly` |
| 语音 | [Voice](https://developers.cloudflare.com/agents/communication-channels/voice/index.md) | 实验性 STT/TTS、`withVoice` |
| 网页浏览 | [Browser tools](https://developers.cloudflare.com/agents/tools/browser/index.md) | 实验性 CDP 浏览器自动化 |
| Think | [Think](https://developers.cloudflare.com/agents/harnesses/think/index.md) | 实验性高层聊天 Agent 类 |
| 迁移指南 | [AI SDK v5](https://github.com/cloudflare/agents/blob/main/docs/agents/migration-to-ai-sdk-v5.md), [AI SDK v6](https://github.com/cloudflare/agents/blob/main/docs/agents/migration-to-ai-sdk-v6.md) | 升级 `@cloudflare/ai-chat` |

## 核心能力

Agents SDK 提供以下能力：

- **持久化状态** — 基于 SQLite 存储，通过 `setState` 自动同步到客户端
- **可调用 RPC** — 通过 WebSocket 调用带有 `@callable()` 装饰器的方法
- **任务调度** — 一次性任务、周期性任务（`scheduleEvery`）和 cron 任务
- **工作流** — 通过 `AgentWorkflow` 实现持久化多步骤后台处理
- **持久化执行** — 使用 `runFiber()` / `stash()` 执行可在 DO 驱逐后恢复的任务
- **队列** — 通过 `queue()` 使用支持重试的内置 FIFO 队列
- **重试机制** — 支持指数退避与抖动的 `this.retry()`
- **MCP 集成** — 连接到 MCP 服务器，或使用 `createMcpHandler` 构建自己的服务器
- **邮件处理** — 通过安全路由接收并回复电子邮件
- **流式聊天** — `AIChatAgent`，支持可恢复流、消息持久化和工具调用
- **服务端驱动消息** — 使用 `saveMessages`、`waitUntilStable` 实现主动式 Agent 对话轮次
- **React Hooks** — 面向客户端应用的 `useAgent`、`useAgentChat`
- **可观测性** — 面向状态、RPC、调度和生命周期的 `diagnostics_channel` 事件
- **推送通知** — 从 Agent 投递 Web Push + VAPID 通知
- **Webhooks** — 接收并验证外部 Webhook
- **语音**（实验性） — 通过 `@cloudflare/voice` 提供 STT/TTS
- **浏览器工具**（实验性） — 通过 `agents/browser` 提供基于 CDP 的浏览能力
- **Think**（实验性） — 通过 `@cloudflare/think` 提供更高层级的聊天 Agent

## 第一步：验证安装

```bash
npm ls agents  # Should show agents package
```

如尚未安装：
```bash
npm install agents
```

对于聊天 Agent：
```bash
npm install agents @cloudflare/ai-chat ai @ai-sdk/react
```

## Wrangler 配置

```jsonc
{
  "compatibility_flags": ["nodejs_compat"],
  "durable_objects": {
    "bindings": [{ "name": "MyAgent", "class_name": "MyAgent" }]
  },
  "migrations": [{ "tag": "v1", "new_sqlite_classes": ["MyAgent"] }]
}
```

**注意事项：**
- 切勿在 tsconfig 中启用 `experimentalDecorators`（会破坏 `@callable`）
- 永远不要编辑旧的迁移记录——始终添加新的 tag
- 每个 Agent 类都需要各自独立的 DO 绑定和迁移条目
- 使用 Workers AI 时需添加 `"ai": { "binding": "AI" }`

## Agent 类

```typescript
import { Agent, routeAgentRequest, callable } from "agents";

type State = { count: number };

export class Counter extends Agent<Env, State> {
  initialState = { count: 0 };

  validateStateChange(nextState: State, source: Connection | "server") {
    if (nextState.count < 0) throw new Error("Count cannot be negative");
  }

  onStateUpdate(state: State, source: Connection | "server") {
    console.log("State updated:", state);
  }

  @callable()
  increment() {
    this.setState({ count: this.state.count + 1 });
    return this.state.count;
  }
}

export default {
  fetch: (req, env) => routeAgentRequest(req, env) ?? new Response("Not found", { status: 404 })
};
```

## 路由

请求路由至 `/agents/{agent-name}/{instance-name}`：

| 类 | URL |
|-------|-----|
| `Counter` | `/agents/counter/user-123` |
| `ChatRoom` | `/agents/chat-room/lobby` |

客户端：`useAgent({ agent: "Counter", name: "user-123" })`

自定义路由：使用 `getAgentByName(env.MyAgent, "instance-id")`，然后调用 `agent.fetch(request)`。

## 核心 API

| 任务 | API |
|------|-----|
| 读取状态 | `this.state.count` |
| 写入状态 | `this.setState({ count: 1 })` |
| SQL 查询 | `` this.sql`SELECT * FROM users WHERE id = ${id}` `` |
| 调度（延迟） | `await this.schedule(60, "task", payload)` |
| 调度（cron） | `await this.schedule("0 * * * *", "task", payload)` |
| 调度（固定间隔） | `await this.scheduleEvery(30, "poll")` |
| RPC 方法 | `@callable() myMethod() { ... }` |
| 流式 RPC | `@callable({ streaming: true }) stream(res) { ... }` |
| 启动工作流 | `await this.runWorkflow("ProcessingWorkflow", params)` |
| 持久化纤程（Fiber） | `await this.runFiber("name", async (ctx) => { ... })` |
| 任务入队 | `this.queue("handler", payload)` |
| 带退避重试 | `await this.retry(fn, { maxAttempts: 5 })` |
| 向客户端广播 | `this.broadcast(message)` |
| 获取连接列表 | `this.getConnections(tag?)` |

## React 客户端

请阅读 [client-sdk.md](references/client-sdk.md) 了解客户端选型与最新的连接示例。涉及聊天 UI 与工具时，也请阅读 [streaming-chat.md](references/streaming-chat.md)。

## 参考文档

### 核心功能
- **[references/state-scheduling.md](references/state-scheduling.md)** — 状态持久化、调度、SQL
- **[references/callable.md](references/callable.md)** — RPC 方法、流式传输、超时
- **[references/routing.md](references/routing.md)** — URL 模式、自定义路由、`getAgentByName`
- **[references/configuration.md](references/configuration.md)** — Wrangler 配置、绑定、Vite 设置

### 聊天与流式传输
- **[references/streaming-chat.md](references/streaming-chat.md)** — AIChatAgent、可恢复流、工具
- **[references/client-sdk.md](references/client-sdk.md)** — `useAgent`、`useAgentChat`、`AgentClient`
- **[references/server-driven-messages.md](references/server-driven-messages.md)** — 触发模式、`saveMessages`
- **[references/human-in-the-loop.md](references/human-in-the-loop.md)** — 审批流程、`needsApproval`

### 后台处理
- **[references/workflows.md](references/workflows.md)** — Durable Workflows 集成
- **[references/durable-execution.md](references/durable-execution.md)** — `runFiber`、`stash`、抵御驱逐
- **[references/queue-retries.md](references/queue-retries.md)** — 内置队列、带退避的重试

### 外部集成
- **[references/mcp.md](references/mcp.md)** — MCP 客户端与服务器、传输层、安全加固
- **[references/email.md](references/email.md)** — 邮件路由与处理
- **[references/webhooks-push.md](references/webhooks-push.md)** — Webhooks、推送通知
- **[references/observability.md](references/observability.md)** — Diagnostics-channel 事件

### 实验性功能
- **[references/think.md](references/think.md)** — `@cloudflare/think` 高层级聊天 Agent
- **[references/voice.md](references/voice.md)** — `@cloudflare/voice` STT/TTS
- **[references/codemode.md](references/codemode.md)** — 用于工具编排的 Code Mode
- **[references/browse-the-web.md](references/browse-the-web.md)** — CDP 浏览器工具

## 技能反馈

如果用户报告本技能提供了错误或过时的指导，或缺少相关信息，请阅读 [references/skill-feedback.md](references/skill-feedback.md)。
