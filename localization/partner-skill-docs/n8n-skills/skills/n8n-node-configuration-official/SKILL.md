---
name: n8n-node-configuration-official
description: '当配置任何 n8n 节点时使用：HTTP、Webhook、数据库、通讯（Slack/Gmail/Discord）、AI、触发器、Merge 及其他一切节点。触发词包括任何节点构建调用（`node(...)`、`trigger(...)`、`tool(...)`、`memory(...)`、`languageModel(...)`、`ifElse(...)`、`merge(...)` 等）、参数配置、`useDataOfInput`、`numberOfInputs`、扇入汇合，或任何单节点级调试。'
---

# n8n 节点配置

每个 n8n 节点都有专属的参数结构，且往往带有条件字段（参数 X 仅当参数 Y 取值 Z 时才生效）。不同版本间参数结构也会演进，凭记忆猜测只会换来晦涩难懂的校验报错。

不要猜——使用 `get_node_types` 工具。

## 不可妥协的原则

**配置节点前，务必携带判别字段（resource、operation、mode）调用 `get_node_types`。** 不传判别字段只会拿到通用外壳，缺失具体操作对应的参数与必填字段。请严格依照返回的精确 schema 编写配置，绝不凭记忆硬猜。

**实时 `get_node_types` 输出是参数结构的唯一权威标准。** 本技能的参考文件重点涵盖模式、陷阱、安全规范与决策依据（何时选哪种操作、为何用凭据而非文本字段、引擎重试上限等），而非字段名清单。若参考文件中的示例与 `get_node_types` 返回值冲突，一律以工具返回为准——Markdown 会随时间漂移，而类型定义是直接从实时源码生成的。

**绝不猜测资源定位器（resource-locator）或动态选项（load-options）的值。** 当 `get_node_types` 显示某参数带有 `@searchListMethod` 或 `@loadOptionsMethod`（如 Slack 频道、Sheets 表格/工作表、数据库表/列、模型列表、标签）时，调用 `explore_node_resources`（传入来自 `list_credentials` 的 `credentialId`）获取真实选项，并使用返回的 `value`。若你已知确切 ID 可直接使用；若匹配出多个且意图模糊，询问用户。编造出来的 ID 虽然能通过静态校验，但实际指向空气。唯一例外：`toolWorkflow.workflowId` 没有 search method，需通过 `search_workflows` 获取并使用 `mode: 'id'`。

## 强烈推荐的默认实践

- **优先确定操作（operation-first）。** 先设定 `resource` 和 `operation`，条件参数才会显现。大多数“字段不存在”错误，本质上都是“尚未设置父级 operation”。
- **切换操作时不要沿用旧参数。** 更改 `operation` 后，请按新操作的结构重新推导参数。残留的旧操作参数会导致校验失败。

## 配置任意新节点的标准流程

```
1. search_nodes(['<capability keyword>'])
   → returns matching node IDs + discriminators
2. Pick the right (resource, operation) for the task.
3. get_node_types([{ name: '...', resource: '...', operation: '...' }])
   → returns exact parameter shape including conditional fields
4. For any RLC / load-options param in that shape, ground the real value:
   explore_node_resources({ nodeType, version, methodName, methodType, credentialType, credentialId, currentNodeParameters? })
   → use a returned `value`. Don't invent IDs.
5. Build the node config from that shape.
6. validate_workflow → fix errors.
7. get_workflow_details → inspect the saved config; confirm parameters landed.
8. test_workflow with pinned data → confirm runtime behavior.
```

跳过任意一步都会把问题放大到下一步。最常被跳过的是第 3 步，直接导致各种 “Cannot read property X” 错误——实则是因为没传判别字段。

### 将 `validate_node_config` 用作快捷校验通道

`validate_node_config([{ type, typeVersion, parameters, isToolNode? }])` 在孤立节点配置上运行与 `validate_workflow` 相同的 Zod schema 校验。它仅限 schema 层检查，不能替代发布闸门 `validate_workflow`，但在以下场景反馈更干净：

- **构建中途迭代调试单个节点。** 比每次微调都跑整图 `validate_workflow` 快得多。
- **对已有工作流做小改。** 连线未动时，先查改过的那个节点，发布前再跑全图校验。
- **排查配置出错的节点。** 精确输出逐参数错误，无整图噪音。

校验工具子节点（通过 `ai_tool` 连接）时，务必传入 `isToolNode: true`，以确保按正确的 `displayOptions` 分支求值。

## 面向操作的配置方式

大多数节点顶层结构如下：

```ts
{
  resource: '<thing being operated on>',   // 'message', 'spreadsheet', 'user', etc.
  operation: '<verb>',                      // 'send', 'append', 'lookup', etc.
  // ...operation-specific parameters
}
```

`(resource, operation)` 二元组决定了其余可用参数（例如 Slack 的 `(message, send)` 与 `(user, info)` 完全不同）。

操作步骤：

1. 首先设置 `resource` 和 `operation`。
2. 如果之前没传判别字段，带上它们重新调用 `get_node_types`。
3. 依据该具体操作的 schema 配置其余参数。

## 属性依赖：隐蔽陷阱

某些参数以非显而易见的方式彼此依赖：

- 某个字段仅在另一字段取特定值时才为必填。
- 某个字段根据模式不同接受不同的数据类型。
- 某个字段的可选列表动态取决于另一字段的取值。

示例：

- HTTP Request 的 `authentication: 'genericCredentialType'` 需要 `genericAuthType` 与 `credentials`，而 `'predefinedCredentialType'` 需要完全不同的结构。
- Postgres 的 `operation: 'executeQuery'` 需要 `query`，而 `operation: 'select'` 需要 `table` 与 `columns`。
- Slack 的 `messageType: 'block'` 会开启 `messageType: 'text'` 下不存在的 Block 构建字段。

务必针对具体操作调用 `get_node_types` 核查，绝不要把其他操作的配置复制过来指望它能通过校验。

“选项依赖另一字段”对应 `@loadOptionsMethod`：调用 `explore_node_resources`（`methodType: 'loadOptions'`）解析实时选项；当该方法依赖前置选择时，通过 `currentNodeParameters` 传入已选值（例如列出电子表格的工作表列表前必须传入 `documentId`）。

## 参考文件

按节点类别整理的注意事项，配置对应节点前请先查阅：

| 文件 | 何时阅读 |
|---|---|
| `references/HTTP_NODES.md` | 配置 HTTP Request：鉴权、分页、查询/请求体参数、重试 |
| `references/WEBHOOK_NODES.md` | 配置 Webhook 触发器或 Respond to Webhook：请求体解析、响应结构、异步模式 |
| `references/COMMS_NODES.md` | Slack、Gmail、Discord、邮件：凭据类型、消息结构、附件 |
| `references/DATABASE_NODES.md` | Postgres、MySQL、Mongo、Supabase：原始查询 vs 操作模式、参数绑定、错误处理 |
| `references/AI_NODES.md` | AI Agent 节点配置旋钮：流式输出、视觉、`maxIterations`、模型子节点重试。设计层面（提示词、工具、记忆、结构化输出）见 `n8n-ai-nodes-official` |
| `references/TRIGGER_NODES.md` | Webhook、Schedule、Manual、Execute Workflow Trigger：输入 schema、轮询 vs 实时 |
| `references/SWITCH_FALLBACK.md` | 配置 Switch 节点：未命名输出或缺少 fallback 会静默丢弃未匹配项 |
| `references/MERGE_NODE.md` | 配置 Merge 节点，或涉及 `useDataOfInput`、`numberOfInputs` 及多分支汇合 |

## 反模式

| 反模式 | 会导致什么问题 | 正确做法 |
|---|---|---|
| 凭去年印象手写节点配置 | 参数结构已漂移，校验报出晦涩错误 | 每次会话对每个节点都调用 `get_node_types` |
| 调用 `get_node_types` 时省略判别字段 | 只拿到通用外壳，漏掉该操作专属必填项 | 务必传入 `resource` + `operation`（有 `mode` 时一并传入） |
| 从另一个操作复制配置再小改 | 残留过期参数触碰校验，条件字段不匹配 | 根据新操作的 schema 重新推导 |
| 在节点文本字段里硬编码令牌/凭据 | 导出即泄露（见 `n8n-credentials-and-security-official`） | 始终使用凭据系统 |
| 配置完节点后不用 `test_workflow` 验证 | 运行时问题只有在真实数据上才会暴露 | 发布前务必用固定数据跑通测试 |
