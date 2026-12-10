---
name: n8n-agents-official
description: '当用户希望在 n8n 中构建 Agent、助手或机器人，或者正在构建、编辑、测试、发布或调试一级 n8n Agent 时使用。涵盖在 Agent、工作流与 AI Agent 节点之间做选择、Agent MCP 工具（create_agent、mutate_agent、validate_agent、call_agent、publish_agent、update_agent_integration）、Agent 配置 JSON、工具与审批、技能、子 Agent、模型路由、知识文件、向量存储、记忆与会话、Slack / Telegram / Discord / Linear / n8n Chat 渠道、定时任务、Message an Agent 节点，以及查看 Agent 会话与追踪记录。触发词包括 "build me an agent"、"assistant"、"chatbot"、"Slack bot"、"Telegram bot"、"agent skills"、"sub-agent"、"knowledge base"、"agent memory"、"session"、"Message an Agent"、"publish the agent" 或任何 Agent 工具调用。'
---

# n8n Agents

一级 n8n Agent 是一种已保存的独立资源，拥有专属的指令、模型、工具、技能、子 Agent、记忆、渠道、定时任务、版本与开销上限。它始终通过 Agent MCP 工具以 JSON 形式配置，绝不使用 Workflow SDK 代码。工作流内部的 AI Agent 节点属于另一套机制，由 `n8n-ai-nodes-official` 覆盖。

<!-- TEMPORARY: 当 UI 中移除 Agents 的 Preview 标签且 Agents 正式支持 Enterprise 时再重新评估。 -->
Agents 现已全面可用（GA）。由于迭代频繁且部分预期功能尚未补齐，UI 中仍显示 Preview 标签。它们目前尚未针对 Enterprise 就绪：Enterprise 实例可能已开启此功能，但不要默认假设它可用。如果你的工具列表中没有 `create_agent`，说明当前实例未启用 Agents。请直接告知用户并提议改用工作流，不要猜测。

## 不可妥协的原则

1. **通过 MCP 创建时务必发送 memory 块：** `"memory": { "enabled": true, "storage": "n8n" }`。UI 每次保存都会自动附加它，但 `create_agent` 会原样保存你发送的内容；缺少该字段会导致 Agent 即便在同一个会话内也会遗忘上一轮对话（已实测验证）。
2. **未经用户明确同意，绝不发布。** 构建完成的 Agent 默认为草稿。在已发布的 Agent 上配置渠道会立即上线生效，因此也必须先确认。
3. **发布 Agent 所调用的全部依赖。** 工作流工具需要带有 When Executed by Another Workflow 触发器、位于同一项目，且为已发布状态（`validate_agent` 会检查并报告）。已保存的子 Agent 也必须已发布，但目前没有任何检查会拦截未发布状态：校验和发布都会通过，但生产环境委派时会失败，父 Agent 只会悄悄自己作答。
4. **凡涉及发送、修改、删除或花钱的操作必须加审批**，且要清楚审批人能看到什么。详见 `references/APPROVALS.md`。
5. **每次变更仅调用一次 `mutate_agent`，且始终携带最新的 `configHash`。** 过期的哈希会返回 `stale_config`：调用 `get_agent` 获取最新状态后重试。

## 选择 Agent、工作流，还是 AI Agent 节点？

在调用任何构建工具前先做决策。第一个测试是“大声说出步骤”。

| 如果你可以…… | 构建方式 |
|---|---|
| 在请求到来前就说出每一步，且无需判断 | 工作流（Workflow） |
| 说出每一步，其中某一步需要判断（分类、提取、摘要、撰写） | 带 AI 步骤的工作流：Text Classifier、Information Extractor、chain 或 AI Agent 节点（`n8n-ai-nodes-official`） |
| 只有看到请求才知道步骤，且用户直接与它对话或由它自主行动 | **一级 n8n Agent** |
| 看到请求才知道步骤，但命中下方的某项限制 | 工作流中的 AI Agent 节点 |
| 看到请求才知道步骤，且一条固定流水线也需要共用同一颗“大脑” | 一级 Agent，在工作流中通过 Message an Agent 调用。由 Agent 决策，由工作流执行 |

除非命中限制，否则“帮我建一个 Agent”或“助手”默认指一级 Agent。Chat Trigger 加上 AI Agent 节点不能替代用户请求的 Agent。如果用户需求本质上是固定触发器加固定步骤，请先说明差异并在征得同意后再构建工作流。

### 当前指向 AI Agent 节点的限制

<!-- TEMPORARY: 当 n8n 为 Agent 工具新增自定义审批消息时再重新评估。 -->
<!-- TEMPORARY: 当渠道审批卡片（Slack、Telegram、Discord）可展示工具参数时再重新评估。 -->
<!-- TEMPORARY: 当 Agent 工具表达式能够读取运行上下文（触发器或上游节点数据）时再重新评估。 -->
<!-- TEMPORARY: 如果 n8n 允许工作流接入原生渠道会话（或反向），再重新评估。 -->

| 需求 | 当前 Agent 无法满足的原因 | 替代方案 |
|---|---|---|
| 自定义审批文案，或审批人必须在 Slack 中看到参数详情 | 审批仅为固定文案的开/关。渠道卡片仅显示工具名称 | 编写一个工作流工具，自行执行带参数值的发送并等待审批流程（可发在同一 Slack 话题中） |
| 将触发器或上游节点数据精确映射到工具参数 | 工具表达式仅能看到模型自己传入的参数（节点工具与工作流工具均已实测验证） | 使用 AI Agent 节点，或通过 Message an Agent 输出结构化数据再由下游节点完成映射 |
| 原生渠道与工作流共享同一段会话 | 渠道话题与 Message an Agent 的会话键位于彼此独立的命名空间 | 基于平台触发器搭建壳工作流，在其中通过 Message an Agent 调用该 Agent |
| 在 Message an Agent 调用内部触发审批 | 会报错 “Suspend/resume is not supported in workflow execution context” | 在调用方工作流中对操作加审批闸门 |

## MCP 构建顺序

1. 先调用一次 `get_agent_builder_reference`。其 `configSchema` 是字段名的唯一权威来源；若与本技能存在差异，以它为准。
2. 调用 `search_projects`，随后调用 `discover_agent_assets`（`models`、`integrations`、`workflows`、`subagents`、`mcpServers`）、`list_credentials`，以及 `search_nodes`（带 `usage: "agentTool"`）+ `get_node_types` 准备节点工具。
3. 调用 `create_agent` 配置模型、凭据、指令、memory 块以及常规工具。技能（skills）、定时任务（tasks）和自定义工具需随后通过 `mutate_agent` 添加，因为它们依赖服务端生成的 ID。
4. 逐项调用 `mutate_agent`，每次调用仅执行一个操作。`skill.upsert` 不会改变 `configHash`；配置补丁（config patches）会改变它。
5. 反复调用 `validate_agent`，直到 `valid: true` 且 `missing` 为空。
6. 执行一次有代表性的 `call_agent` 测试。它会通过 Preview 使用真实工具运行草稿，因此会产生实际副作用：如果存在未设审批且会发送、写入或扣费的工具，测试前请先询问用户。返回的每一项审批都需要交给人工确认，再携带对应的 `continuation` 继续运行。
7. 附上 `validate_agent` 返回的 `url` 与会话链接（见 `references/SESSIONS_AND_DEBUGGING.md`）向用户汇报草稿，并询问是否发布。
8. 仅在获得明确同意后调用 `publish_agent`。渠道集成使用 `update_agent_integration`（见 `references/CHANNELS.md`）。

每项操作、错误码及版本工具的详情见 `references/MCP_BUILD.md`。

## 深入参考资料

| 文件 | 何时阅读 |
|---|---|
| `references/MCP_BUILD.md` | 任何 `mutate_agent` 操作、错误码、版本管理、回滚、删除、`availableInMCP` |
| `references/CONFIG.md` | 编写或审查 Agent JSON：每个字段、限制、默认值以及哪些字段纳入版本控制 |
| `references/TOOLS.md` | 节点工具、工作流工具、自定义工具、MCP 服务器与内置工具、输入模式、表达式可见范围 |
| `references/APPROVALS.md` | 添加审批、各终端展示内容、无法触发审批的场景、通过工作流工具实现自定义审批 |
| `references/SKILLS.md` | 添加 Agent 技能：加载机制、如何撰写描述、引用参考文件 |
| `references/SUB_AGENTS.md` | 任务委派、已保存与内联子 Agent、按难度路由模型 |
| `references/KNOWLEDGE.md` | 上传知识文件与外部向量存储的对比 |
| `references/MEMORY.md` | 记忆类型、会话作用域、会话键 |
| `references/CHANNELS.md` | Slack、Telegram、Discord、Linear、n8n Chat，或“原生渠道 vs 壳工作流？” |
| `references/TASKS.md` | 定时任务 |
| `references/MESSAGE_AN_AGENT.md` | 从工作流中调用 Agent |
| `references/SESSIONS_AND_DEBUGGING.md` | 出现异常，或用户询问在哪查看 Agent 的执行记录 |

如需以壳工作流模式构建聊天机器人（针对无原生渠道的平台、斜杠命令或自定义路由），相关模式见 `n8n-ai-nodes-official` 的 `references/CHAT_SURFACE_PATTERNS.md` 中“Core as Message an Agent”一节。其中有一条不可推迟的铁律：在会推送机器人自身消息的平台上（Slack、Discord），负责回复的壳工作流必须在触发器之后立刻过滤掉机器人自己的用户 ID，否则会陷入无限自触发死循环。

## 编写指令（Instructions）

Instructions 即系统提示词。拆分原则与 AI Agent 节点相同：人设、规则、输出格式及跨工具协作流程写在 instructions 里；如何调用某个具体工具则写在该工具的描述中。Agent 偶尔才会用到的长流程应放进 skill，这样仅在加载时消耗 token。务必明确结果投递位置（例如“将摘要发送到 #ops”），因为定时任务运行时没有对话对象可供回复。

## 反模式

| 反模式 | 会导致什么问题 | 正确做法 |
|---|---|---|
| `create_agent` 未传 `memory` | Agent 即使在单次会话中也会忘记上一轮对话 | 传入 `{ "enabled": true, "storage": "n8n" }` |
| 用户要求建 Agent 却搭了 Chat Trigger + AI Agent 节点 | 丧失原生渠道、会话、审批、版本、定时任务与预算控制 | 除非命中限制，否则构建一级 Agent |
| 校验通过就直接发布 | 用户尚未批准上线，且已配渠道会随发布直接生效 | 先汇报草稿并征求确认 |
| 已保存的子 Agent 未发布 | 生产委派静默失败，父 Agent 绕过它自行作答 | 在父 Agent 上线前先发布所有子 Agent |
| 在工具输入表达式中读取 `$('Webhook')` 或 `$json.<trigger field>` | 工具表达式只能看到模型传入的参数，导致值为空或错乱 | 通过消息传入，或在工作流中完成字段映射 |
| 为 Message an Agent 或定时任务调用的工具开启审批 | 运行直接失败，或无人响应而永久挂起 | 在调用方工作流中设审批闸门；定时任务仅配安全工具 |
| 项目内两个 Agent 共用相同的 Message an Agent 会话键（例如都直接用裸 Telegram ID） | 会话键是项目级而非单 Agent 级：第二个 Agent 会因 “Failed to create the agent execution record” 失败 | 按 Agent 加前缀：`support-<telegramId>` |
| 技能正文含糊地写“阅读 references/x.md” | 模型经常跳过不读 | 明确指示：“回答前先用 `load_skill`（传入 filePath）加载 `references/x.md`” |
| 通过 `config.patch` 配置渠道集成 | 请求被拒绝 | 使用 `update_agent_integration` |
| 用为 Slack Trigger 建的凭据连接 Slack 渠道 | 所有校验都能通过，但永远收不到消息 | 使用托管配置，或使用 Request URL 指向当前 Agent 的应用 |
