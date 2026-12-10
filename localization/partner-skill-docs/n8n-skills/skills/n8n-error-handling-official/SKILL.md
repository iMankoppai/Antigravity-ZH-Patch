---
name: n8n-error-handling-official
description: 当构建任何 Webhook 触发工作流、定时/生产级工作流、为单个节点连接错误输出分支，或任何静默失败会丢失用户可见工作的工作流时使用。触发词包括 "webhook"、"respond to webhook"、"API"、"production"、"error"、"failure"、"5xx"、"try/catch"、"error workflow"、"onError"、"continueErrorOutput"、"error branch"、"node error output"、"output(1)"、"main[1]"、"scheduled"，或任何无人值守运行的工作流。
---

# n8n 错误处理

n8n 节点的默认行为是：报错 → 工作流中止 → 调用方什么有用信息都拿不到。对于无人值守工作流（Webhook API、定时任务、队列消费者），这种默认行为是错的——表现为“集成莫名其妙停了”，既无日志、无消息，也无线索。

本技能旨在建立清晰的错误处理机制，让失败响亮、结构化且可恢复——在最佳情况下甚至能够自愈。

## 不可妥协的原则

对于任何 **API 形态工作流**（Webhook 触发器配 `Respond to Webhook`）：

1. **每个可能失败的节点都必须连接错误输出，且成功与失败两条路径最终都必须抵达 `Respond to Webhook`。** 绝不能留下悬空的错误分支，否则调用方只会等到超时。“可能失败”包括：HTTP、数据库、第三方 API、文件操作等任何可能抛错的节点。
2. **HTTP 状态码必须与原因匹配。** 调用方的问题 → 4xx；服务端的问题 → 5xx。错误路径若默认返回 200 会造成静默失败：调用方误以为成功并继续处理空数据。

对于任何 **无人值守工作流**（定时、cron、队列驱动、Agent 工具）：
3. **配置工作流级错误工作流（error workflow）。** 用于兜底逃逸出单节点处理的故障：超时、节点间崩溃、未接错误线的节点异常。可通过 `update_workflow` 的 `setWorkflowSettings.errorWorkflow` 设置（n8n 2.29.0+）；目标必须是已发布且包含激活状态 Error Trigger 的工作流，否则更新会被拒绝。详见 `references/ERROR_WORKFLOWS.md`。

## 强烈推荐的默认实践

- **错误响应体必须结构化。** 不要只返回 “Internal Server Error”，应采用 `{ "error": "<short identifier>", "message": "<human-readable>" }`。详见 `references/RESPONSE_SHAPES.md`。
- **所有发起网络调用的节点必须配置 `retryOnFail`。** 将瞬时 429 限流与上游抖动在进入错误路径前消化掉。见下文“瞬时故障自愈”。

## 何时可以适当放宽错误处理

仅限你是唯一使用者的内部一次性工作流——你会盯着每次运行，失败代价只是“发现后重跑一下”。此时使用默认的 `onError: 'stopWorkflow'` 完全没问题。分界线很清晰：只要除你之外的任何对象（下游系统、终端用户、值班人员）会看到输出，上述不可妥协的原则就全部适用。

## API 工作流标准形态

经典的 Webhook API 工作流结构：

```
Webhook trigger
  ├── (success path)  → Process → Respond to Webhook (200, body)
  └── (any node's error output)
                       → Respond to Webhook (5xx, structured error body)
                       → Optional: log to error tracker / logger / notify channel
```

完整指南（含如何将多个易错节点汇聚到同一个错误响应节点）见 `references/API_WORKFLOWS.md`。

## Schema 校验器（Set IIFE）

对于任何需要做入参校验的 Webhook API，直接复用基于 Set 节点的 Schema 校验模式，而不要为每个字段写一长串 IF/Switch。以下两个示例文件是权威模板：

- `references/examples/validation-subworkflow.ts`：极简骨架（Webhook → 带校验 IIFE 的 Set → 表达式驱动状态码的 Respond），适合作为最小演示。
- `references/examples/validation-subworkflow-usage.ts`：完整接口模板（Webhook → Set → If 校验通过 → 业务逻辑 → 200 成功 / 400 返回标准 `{error: "validation_error", message, details, request_schema}` 响应体）。直接复用进你的接口，并将 NoOp 占位符替换为真实业务逻辑。

**Agent 使用该模板的操作步骤：**

1. **直接复用 usage 示例结构到新接口中。** Webhook → Set (Validate Schema) → If Params Valid → 你的业务逻辑 → 成功/400 Respond，切勿重复造轮子。
2. **按你的 Schema 编辑 IIFE。** 在 Set 节点表达式中更新 `REQUIRED_SCHEMA` 和逐字段校验逻辑以匹配接口入参。Schema 常量下方的代码结构是机械化的：存在性检查、类型检查、约束检查、推入 `errors[]`。
3. **不要改动输出字段结构。** `valid`、`validationError`、`details`、`requiredSchema` 是 Respond 节点依赖的契约，重命名会破坏错误响应体。

完整流程、支持的约束模式、Schema 设计规范以及 `={{ ... }}` 包裹注意事项见 `references/API_WORKFLOWS.md` 中的 “Schema validator (Set IIFE)”。

## 单节点错误配置（要点回顾）

每个可能失败的节点都需要两处改动（详见 `references/NODE_ERROR_OUTPUTS.md`）：

1. **在节点配置中设置 `onError: 'continueErrorOutput'`。**
2. **将 `output(1)` 连接到你的错误处理分支。**

两者缺一不可——只设其一会导致静默失败。

## 瞬时故障自愈

在连接错误路径之前，先为所有发起网络请求的节点（HTTP Request、Gmail/Slack/Discord 等通讯节点、数据库、AI、第三方 API 节点）配置节点级重试。瞬时 429 和短暂上游抖动会被自动吸收，确保错误输出只在真正故障时触发，告警和 5xx 响应反映的是真实问题而非噪音。

```ts
{
    retryOnFail: true,
    maxTries: 3,
    waitBetweenTries: 5000,    // ms; 5000 is the max and should be your default
}
```

该配置适用于任何访问网络服务的节点，不仅限于 HTTP Request。引擎会在*任何*错误时触发重试（不按状态码过滤），且引擎将 `maxTries` 上限限制为 5、`waitBetweenTries` 上限限制为 5000ms（见 `packages/core/src/execution-engine/workflow-execute.ts`）。特定节点的注意事项见 `n8n-node-configuration-official` 的 `HTTP_NODES.md` 和 `AI_NODES.md`。

## 响应体设计：将失败原因映射到状态码

返回 `text/plain "Internal Server Error"` 的 5xx 虽然技术上是 5xx，但毫无诊断价值；而且并非所有错误都该是 5xx。务必让状态码精准反映*为何*失败。

**常见错误：** 把所有错误路径统统连到同一个返回 500 `"internal_error"` 的 `Respond to Webhook`。即使调用方传了非法参数，收到的也是 500——这会直接破坏监控，让你分不清是自家服务宕机还是调用方传参错误。

**按原因的默认映射表：**

| 原因 | 状态码 | 错误码 | 路由路径 |
|---|---|---|---|
| 必填字段缺失或类型错误 | 400 | `validation_error` | 前置使用基于 Set 的 Schema 校验器（极简模式见 `references/examples/validation-subworkflow.ts`，接口模板见 `validation-subworkflow-usage.ts`），或在极简场景用内联 IF/Switch + 专用 400 Respond。不要走错误输出。理想情况下在响应中回显 Schema 便于调用方自纠。 |
| 鉴权缺失或无效 | 401 | `unauthorized` | 同上。前置检查，直接返回 401。 |
| 已认证但无权限 | 403 | `forbidden` | 同上。 |
| 请求中的资源 ID 在数据中不存在 | 404 | `not_found` | 基于查询结果走分支，不要走查询报错输出。 |
| 操作与当前状态冲突（重复提交、竞态） | 409 | `conflict` | 通过业务逻辑检测，不要走错误输出。 |
| 调用方超出频率限制 | 429 | `rate_limit_exceeded` | 设置 `Retry-After` 响应头。 |
| 节点抛出未知异常 | 500 | `internal_error` | 走节点错误输出路径。 |
| 第三方 API 报错 | 502 | `upstream_error` | HTTP Request 节点的错误输出。 |
| 工作流当前无法处理（下游宕机、上游限流） | 503 | `service_unavailable` | 通过特定错误识别并返回提示。 |
| 第三方 API 超时 | 504 | `upstream_timeout` | 按错误消息筛选的错误输出。 |

**两条截然不同的流程：**

- **校验失败（4xx）** 应在核心处理*上游*通过 IF/Switch 分支拦截，而不走错误输出。按场景配专用 Respond（400 缺字段、401 未鉴权等）。
- **执行失败（5xx）** 来自节点错误输出（“我们尝试执行了，但出了故障”）。所有 5xx 共用一个错误响应节点即可，需要时通过检查失败节点来区分响应体里的 `error` 标识。

**单 Respond + 表达式驱动状态码。** 当错误分支仅在状态码和提示文本上有差异（响应体结构相同、无需切换响应头或 Content-Type）时，切勿用 Switch 扇出 N 个 Respond 节点。`Respond to Webhook` 的 `Response Code` 和响应体字段均支持表达式——直接内联计算状态码，一个 Respond 节点即可承接整条错误路径。

```ts
// Response Code on a single Respond to Webhook node:
{{ (() => {
    const msg = $json.error?.message || $json.message || ''
    if (msg.includes('INVALID_ID')) return 400
    if (/429|too many/i.test(msg)) return 429
    if (/openrouter|anthropic|llm/i.test(msg)) return 502
    return 500
})() }}
```

仅当不同错误响应在*结构上*出现分歧（不同的响应头、不同的响应体结构、重定向、不同的 Content-Type）时，才值得使用 Switch + 多个 Respond。结构相同仅状态码不同，一律用单个表达式驱动的 Respond。

完整规范（含关联 ID、可重试/致命标记、校验明细与限流响应体）见 `references/RESPONSE_SHAPES.md`。

## 工作流级错误工作流

对于无人值守工作流，请将实例级错误工作流（或单工作流覆写项）指向一个专用的错误处理工作流，负责：

1. 捕获失败上下文（工作流名、执行 ID、报错信息、堆栈）。
2. 通知相关人员（Slack、邮件、值班渠道）。
3. 可选：按退避策略将其重新入队重试。

它能兜住单节点错误处理鞭长莫及的场景：整体超时、节点间崩溃、未接线的节点异常。

详见 `references/ERROR_WORKFLOWS.md`。

## 参考文件

| 文件 | 何时阅读 |
|---|---|
| `references/API_WORKFLOWS.md` | 构建或审查 Webhook 触发 / Respond to Webhook 工作流时 |
| `references/ERROR_WORKFLOWS.md` | 为生产工作流配置工作流级错误捕获时 |
| `references/RESPONSE_SHAPES.md` | 定义 API 错误响应体规范时 |
| `references/NODE_ERROR_OUTPUTS.md` | 为单个易错节点连接错误输出分支时 |

## 反模式

| 反模式 | 会导致什么问题 | 正确做法 |
|---|---|---|
| Webhook → 处理 → Respond，没有任何错误分支 | 调用方遇到超时或空 500 | 将每个易错节点的 `output(1)` 连接到 Respond to Webhook |
| 成功与失败共用同一个 Respond to Webhook | 响应体结构无法向调用方清晰表达发生了什么 | 两条路径分别配 Respond 节点，明确状态码与响应体 |
| 错误路径返回 200 并带 `{ "error": ... }` | 调用方 HTTP 客户端视作成功，错误处理根本不触发 | 错误路径一律返回 4xx/5xx |
| 在 Code 节点里 try/catch 吞掉异常并当普通数据返回 | 下游收到错误结构的数据并继续错误地往下执行 | 让其正常抛出，配置 `onError: 'continueErrorOutput'` 并连接错误路径 |
| 生产工作流未配置工作流级错误工作流 | 真正故障无人知晓 | 配置错误工作流，见 `ERROR_WORKFLOWS.md` |
| 所有错误一律返回笼统的 “Internal Server Error” | 无法区分调用方错、上游错还是限流 | 使用结构化错误码，见 `RESPONSE_SHAPES.md` |
| 生产节点调用不稳定或有限流的 API 却未设 `retryOnFail` | 每次瞬时 429 或上游抖动都冒成 5xx，告警被噪音淹没 | 在节点上设置 `retryOnFail: true, maxTries: 3, waitBetweenTries: 5000`（见“瞬时故障自愈”） |
| 非 200 一律返回 500 | 调用方分不清自己传参错误与你的服务宕机，导致监控误报 | 将原因映射到正确状态码，调用方问题返回 4xx |
| 用 Switch 拆错误消息再接 N 个仅状态码不同的 Respond 节点 | 用 5 个节点干了一个表达式驱动 `Response Code` 的 Respond 就能干完的活 | 在单个 Respond 内联计算状态码（见上文“单 Respond + 表达式驱动状态码”） |
