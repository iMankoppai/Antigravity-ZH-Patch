---
name: n8n-ai-nodes-official
description: '当在 n8n 工作流内部构建或编辑 AI 功能时使用：AI Agent 节点、Text Classifier、Information Extractor、Sentiment Analysis、Summarization Chain、Basic LLM Chain、向量嵌入、向量存储、单次 LLM 调用，或通过原生 LangChain 提供商节点进行 AI 媒体生成（图像 / 音频 / 视频）。也适用于一级 n8n Agent 无法胜任的场景：将触发器数据精确映射到工具参数，或跨工作流共享记忆。触发词包括任何 `@n8n/n8n-nodes-langchain.*` 节点、"AI Agent node"、"LLM with tools"、"tool calling"、"fromAi"、"system prompt"、"memory window"、"structured output"、"outputParser"、"RAG"、"vector store"、"embeddings"、"classify with AI"、"extract fields with LLM"、"sentiment analysis"、"summarize with LLM"、"single LLM call"、带文件的聊天触发器、Slack / Discord / Teams / Telegram 机器人工作流、AI 图像/视频/音频生成，或工作流中任何多轮/单次 LLM 步骤。'
---

# n8n AI 节点

AI Agent 节点（`@n8n/n8n-nodes-langchain.agent`）是一个多轮 LLM 驱动节点，可挂载模型、记忆、工具以及可选输出解析器等子节点。它运行在工作流内部，由工作流掌控其触发器、控制流与生命周期。

## AI Agent 节点还是一级 n8n Agent？

“帮我建一个 Agent”默认指一级 n8n Agent（`n8n-agents-official`）。当控制流由工作流主导、AI 只是其中一个有界步骤，或者一级 Agent 命中下列限制时，选用 AI Agent 节点：

<!-- TEMPORARY: 当 n8n 为 Agent 工具开放运行数据访问、实现渠道与工作流会话互通，或在所有实例（含 Enterprise）普及 Agents 时，重新评估以下各项限制。 -->
| 需求 | 当前选择节点更优的原因 |
|---|---|
| 将触发器或上游节点数据精确映射到工具参数 | Agent 工具表达式只能看到模型自身传入的参数；节点工具则可使用 `$('Webhook').item.json...` |
| 聊天渠道与其他工作流共享同一段对话 | Agent 渠道会话与工作流会话彼此隔离、永不相通 |
| MCP 工具列表中没有 `create_agent` | 当前实例未启用 Agents 功能 |

## 何时使用 Agent 节点 vs 基础对话补全

决策依据：

- **需要工具调用、多轮推理或记忆？** 使用 Agent。当你不想过度纠结时它也是不错的默认项：全工作流统一采用 Agent 合理且便于后续升级扩展。
- **想要最轻量的单次纯文本输出调用？** 使用 Basic LLM Chain（`@n8n/n8n-nodes-langchain.chainLlm`）配一个对话模型子节点（`OpenRouter Chat Model`、`OpenAI Chat Model`、`Anthropic Chat Model` 等）。没有 Agent 循环，也没有工具/记忆/解析器插槽，更易调试。注意：对话模型节点是子节点，不能独立运行，必须接入链或 Agent。如果倾向统一架构，用 Agent 同样可行。
- **根据自然语言输入路由到 N 条输出分支之一（AI 的职责就是选分支）？** 使用 Text Classifier 节点（`@n8n/n8n-nodes-langchain.textClassifier`）。它提供 N 个输出端口（每个分类一个），下游路径直接接线即可。每个分类必须同时具备名称和描述（模型是依据描述而非仅靠名称分类）。开启 `options.enableAutoFixing: true` 以增强边缘输入下的稳定性，并挂载对话模型子节点（`OpenRouter Chat Model`、`OpenAI Chat Model` 等）。不要为此拼装 Agent + Switch——Text Classifier 单节点即可专职搞定。
- **需要结构化输出但无需工具？** 若考虑未来扩展，Agent 是更省心的默认项；如果追求更轻量的节点，Basic LLM Chain 同样支持接入 `outputParserStructured` 子节点且表现良好。
- **图像 / 音频 / 视频生成？** 直连提供商时使用该提供商的原生单次调用节点（OpenAI Image、Gemini Image、ElevenLabs 等）；若经由聚合平台（OpenRouter、Together 等）路由则使用 HTTP Request，因为目前没有原生聚合节点，且原生节点在媒体操作上硬编码了各自提供商的基础 URL。**切勿将媒体生成包进 Agent 中**，详见下方“二进制数据与 Agent 边界”。

针对特定窄任务，还有其他 LangChain 链/实用节点：Information Extractor（从文本抽取结构化字段）、Sentiment Analysis（三路情绪分支）、Summarization Chain、Basic LLM Chain。

对于大多数 LLM 步骤，Agent 都是稳妥的默认选择。当你明确只需要不带工具、记忆或循环的轻量单次文本调用时，选用 Basic LLM Chain；当任务与 Information Extractor / Sentiment Analysis / Summarization Chain / Text Classifier 严丝合缝时，直接选用对应的专用节点。

## 不可妥协的原则

1. **工具名称与描述本身就是提示词的一部分。** 模型依据名称与描述来挑选工具。含糊的工具节点名（如 `doStuff`）或空洞的描述（如“处理数据”）会引发静默失败：模型跳过工具、选错工具或凭空捏造参数。请像设计 API 一样认真打磨两者。详见 `references/TOOLS.md`。
2. **结构化输出：解析与自动修复缺一不可。** `outputParserStructured` 开启 `autoFix: true` 并挂载具备代码能力的修复模型（例如 Claude Sonnet 4.6）是生产级标准模式。

## 强烈推荐的默认实践

- **把工具描述当作模块化提示词片段。** 所有与“如何调用这个具体工具”相关的说明都放进工具描述，不要塞进系统提示词。这样既能让系统提示词保持精炼，又能让工具在不同 Agent 间复用。详见 `references/SYSTEM_PROMPT.md`。
- **凡属多步骤逻辑，一律使用子工作流工具（`toolWorkflow`）。** 任何工作流都能封装成带有强类型 `fromAi()` 输入的工具，并自由组合分支、错误处理与子工作流。详见 `references/SUBWORKFLOW_AS_TOOL.md`。
- **为带有用户可见副作用的工具加上人工审核。** 发送消息、支付、退款、修改账号等操作，应通过 Slack / Chat / Discord / Telegram 审批节点把关，经人工确认后再执行工具。详见 `references/HUMAN_REVIEW.md`。

## 子节点模式

Agent 节点包含一个主输入（提示词或用户消息）以及多个子节点插槽：

```ts
const aiAgent = node({
    type: '@n8n/n8n-nodes-langchain.agent',
    config: {
        name: 'Customer Support Agent',
        parameters: {
            promptType: 'define',
            text: '={{ $json.userMessage }}',
            options: {
                systemMessage: '...',
                passthroughBinaryImages: true,    // for vision / multimodal
            },
        },
        subnodes: {
            model: openRouterModel,
            memory: simpleMemory,
            tools: [generateImage, editImage, searchKnowledgeBase],
            outputParser: structuredParser,    // optional
        },
    },
})
```

四个子节点插槽说明：

- **`model`**（必需）：语言模型，如 OpenAI、Anthropic、OpenRouter 等。请使用 chat-model 变体，而非 completion 变体。
- **`memory`**（可选）：对话记忆。不挂载则每次调用无状态。详见 `references/MEMORY.md`。
- **`tools`**（可选，但通常是使用 Agent 的核心价值所在）：Agent 可调用的工具集。详见 `references/TOOLS.md`。
- **`outputParser`**（可选）：强制输出结构化 JSON。详见 `references/STRUCTURED_OUTPUT.md`。

## 触发器

不同触发器带来的输入结构各不相同：

- **Chat Trigger（`@n8n/n8n-nodes-langchain.chatTrigger`）**配 `availableInChat: true`：驱动画布内置聊天测试器，便于构建期间随时对话调试。输入结构为 `{ chatInput, sessionId, files[] }`。`sessionId` 是记忆的键值，需要维持对话连续性时务必透传。上传的文件经由 `files[]` 进入，见下方二进制章节。它不是生产入口，生产环境应改用 Slack / Discord / Teams / Telegram / webhook。
- **Webhook**：输入结构任意，默认无会话概念。通过在请求体中传递会话/对话 ID 并转发给记忆节点来维持上下文连续性。
- **外部聊天渠道（Slack、Discord、Teams、Telegram）**：任何会发送回复的聊天触发工作流都**必须过滤掉机器人自身的用户 ID**，否则会无限自触发循环，甚至拖垮 n8n。只要平台支持，优先在触发器层过滤（Slack 的 `options.userIds` 是排除列表）；否则在触发器后的第一个节点过滤。各平台语义差异见 `references/CHAT_SURFACE_PATTERNS.md`。注意一级 n8n Agent 可原生直连 Slack、Telegram、Discord 与 Linear，无需搭建工作流（见 `n8n-agents-official`）。除了防循环过滤外，简单机器人（触发器 → Agent → 回复）放在单个工作流即可；一旦需要加载态交互、子 Agent、跨平台复用或健壮错误处理，请拆分为“壳工作流 + Agent 核心子工作流”。
- **Manual / Schedule**：临时或定时触发。除非明确要延续上次运行，否则很少需要记忆。
- **Execute Workflow Trigger**（子工作流）：当该 Agent 本身作为另一个 Agent 的工具时使用。把触发器声明的输入字段视作接口契约。

## 二进制数据与 Agent 边界

通过 `passthroughBinaryImages: true`，模型可以*看到*上传的文件（视觉能力）。但**工具无法接收二进制数据**，`fromAi()` 参数仅支持 JSON；即便通过非 AI 绑定，工具也不接受 Base64。

变通方案：在 Agent 运行前先将上传文件暂存到对象存储，将存储键注入系统提示词，工具接收字符串形式的键并在内部重新拉取。完整模式见 `n8n-binary-and-data-official` 的 `references/AGENT_TOOL_BINARY.md`。

在输出侧：Agent 的输出格式化器产出的是文本（挂载 `outputParser` 时为结构化文本）。即便模型返回了二进制数据（图像、音频、视频字节流），Agent 也不会将其暴露出来；下游没有任何可提取的字段，在 Agent 后接 Code 或 Set 节点也救不回来。**单次媒体生成请直接使用提供商的原生单次调用节点，例如 `@n8n/n8n-nodes-langchain.googleGemini` 或 `@n8n/n8n-nodes-langchain.openAi`。**

唯一例外：当媒体步骤确实属于 Agent 编排的一环（例如在多个工具中按对话上下文按需选用，或编辑先前生成的图像）时，使用工具子工作流将生成结果上传至存储并返回键或 URL（模式见 `n8n-binary-and-data-official` `references/AGENT_TOOL_BINARY.md`）。切勿默认套用此方案——上传+传键+回拉会凭空增加节点和外部存储依赖，仅在确实需要 Agent 动态选工具时采用。

## 系统提示词 vs 工具描述的分工

| 适合放在**系统提示词** | 适合放在**工具描述** |
|---|---|
| 人设、角色、语气风格 | 该具体工具的功能作用 |
| 输出格式规范（“使用 Markdown 回复”） | 何时应选此工具而非其他工具 |
| 拒绝与安全策略 | 每个参数的含义与期望结构 |
| 展示协议（“使用 `![]()` Markdown 展示图片”） | 正确调用与错误调用的示例 |
| 全局上下文（当前日期、用户角色） | 该工具专属的坑点（限流、边界条件） |
| 跨工具流程（“生成完成后务必通过展示协议展示”） | 该工具专属的输入变换要求 |

收益：工具可高度复用。描述精良的工具放进任何 Agent 都能即插即用，同时系统提示词也保持聚焦于角色与全局规则。

更多深度指导和实战范例，请参阅 `references/SYSTEM_PROMPT.md` 和 `references/TOOLS.md`。

## 工具选型：四种类型

选择能满足需求的最轻量方案：

- **存在原生 n8n 工具节点？**（例如 `slackTool`、`gmailTool`、`calculatorTool`）直接使用它，配置开销最低。
    - **原生节点缺少某个操作或需要自定义参数**（例如 Notion 节点未暴露的接口、非标准请求头、特殊分页结构）？使用带对应服务 “Predefined Credential Type” 的 HTTP Request Tool：复用现有 OAuth/API-key 凭据，获得完整 API 能力，无需手写鉴权逻辑。
- **多步骤逻辑，或复用项目内已有子工作流？** 使用子工作流工具（`toolWorkflow`）。任何能用工作流实现的逻辑都能包装成带强类型 `fromAi()` 输入的工具。这是 n8n 中最强大的选项，拿不准时默认选它。详见 `references/SUBWORKFLOW_AS_TOOL.md`。
- **需要 Agent 直接编排外部 HTTP API 调用？** 使用 HTTP Request Tool。也适合通过长轮询回调处理耗时异步任务。
- **工具已作为发布且开放 MCP 访问的工作流存在？** 使用 MCP 工具，适合跨工作流复用 Agent 能力。详见 `n8n-extending-mcp-official`。

各选项的深入指南及 `fromAi()` 参数接线方法见 `references/TOOLS.md`。

## 人工审核（Human review）

在决定为某个工具开启还是跳过人工审核之前，先与用户确认。是否需要人工签批属于产品与合规策略判断（影响半径、审计要求、对模型的信任程度），用户比你更有决定权。主动提出这个问题，结合以下标准给出建议，让用户拍板。

当工具执行会产生需要人工审批的效果（发送消息、支付、退款、修改账号、面向客户的操作）时，使用审核工具节点将其包裹：`slackHitlTool`、`discordHitlTool`、`telegramHitlTool`、`gmailHitlTool` 等。（n8n 节点名称中用 `Hitl` 表示 human-in-the-loop 模式，UI 中称为 “human review”。）审核节点串联在被包裹工具与 Agent 之间的 `ai_tool` 连线上：被包裹工具的 `ai_tool` 输出接入审核节点，审核节点的 `ai_tool` 输出接入 Agent。Agent 发起调用时，审核节点暂停等待审批，批准后才会真正执行被包裹工具。

以下场景默认推荐开启人工审核：

- 工具会发送信息、付款、退款或以其他方式改动用户可见状态。
- 审批人与发起对话者不是同一人（如经理审批客户操作、客服团队审批客户发起的退款）。
- 触发器是非交互式的（订单、表单、定时任务），但工具副作用需要人工拍板。

审批消息必须展示**被包裹工具实际将收到的参数值**，而不是模型转述的文案。直接使用 `$tool.parameters.<name>`，或遍历 `$tool.parameters` 列出所有参数。切勿用 `fromAi()` 填充审批文本——那样审批的是模型的转述，而不是真实调用。按钮文案也应带入实际值，例如 `Approve {{ $tool.parameters.amount }} refund`。

完整配置模式、各平台设置及多渠道审批人模式见 `references/HUMAN_REVIEW.md`。

## 输出解析：何时用、怎么配

当下游需要结构化数据而非自由文本时，挂载 `outputParser` 子节点：

```ts
const parser = outputParser({
    type: '@n8n/n8n-nodes-langchain.outputParserStructured',
    config: {
        parameters: {
            schemaType: 'manual',
            inputSchema: JSON.stringify({
                type: 'object',
                properties: {
                    score: { type: 'integer', minimum: 1, maximum: 5 },
                    category: { type: 'string', enum: ['bug', 'feature', 'question'] },
                    reason: { type: 'string' },
                    tags: { type: 'array', items: { type: 'string' } },
                },
                required: ['score', 'category', 'reason'],
            }),
            autoFix: true,
            customizeRetryPrompt: true,
            prompt: '...retry instructions...', // generally leave as default
        },
        subnodes: {
            languageModel: fixerModel,    // coding-capable model, e.g. Claude Sonnet 4.6
        },
    },
})
```

1. **使用 `schemaType: 'manual'` 配合真实的 JSON Schema，而非 `jsonSchemaExample`。** 示例 JSON 无法表达可选字段、枚举值、数值范围或数组约束，一旦结构稍微复杂就会捉襟见肘。真正的 Schema 能明确区分必填与可选、定义枚举、限制数值与字符串格式，为模型提供清晰约束。仅在确信结构永远不会增加约束的一次性场景下，才考虑使用带示例的 `schemaType: 'fromJson'`。
2. **`autoFix: true` 在解析失败时自动重试修复。** 为修复子节点挂载具备强代码能力的模型（例如 Claude Sonnet 4.6 或同级模型）。对照 Schema 修正畸形 JSON 属于典型的结构化输出/代码任务，弱模型或通用小模型往往在重试时再次产出畸形 JSON，失去修复意义。

含自定义重试提示词的完整模式见 `references/STRUCTURED_OUTPUT.md`。

## 记忆：简明心智模型

- **无记忆：** 无状态，适合单次任务（分类、摘要）。
- **`memoryBufferWindow`：** 按记忆键保留最近 N 条消息，并通过 n8n 内部存储跨执行持久化。记忆键即绑定在 `sessionKey` 上的任意表达式——Chat Trigger 会自动填充 `sessionId`，你也可以按任意值设键（Slack 的 `thread_ts`、Webhook 的对话 ID、多租户组合键）。这是聊天记忆的默认首选。“window”指的是留在上下文里的消息条数滑动上限，而不是持久化范围。
- **`memoryPostgres` / `memoryRedis` 等：** 仅当你需要在 Agent **外部**查询或读取对话记录时使用（例如在自有前端展示历史记录、分析过往对话，或与其他系统共享记忆）。否则 `memoryBufferWindow` 完全够用。

务必将稳定的会话键从触发器一致地传递到记忆节点，否则不同用户的对话会串线。详见 `references/MEMORY.md`。

## RAG（检索增强生成）

n8n 内置全套 LangChain RAG 基础组件：文档加载器、文本切分器、嵌入模型、向量存储、检索器与重排器。各组件本身都能正常工作，但端到端的具体配方（选哪个向量库、怎么分块、何时重排）高度依赖数据结构和规模。

本技能有意保持对 RAG 方案的克制。更多 RAG 细节见 `references/RAG.md`。

## 参考文件

| 文件 | 何时阅读 |
|---|---|
| `references/TOOLS.md` | 为 Agent 添加工具、在四种工具类型间选型、撰写工具名称与描述 |
| `references/SUBWORKFLOW_AS_TOOL.md` | 通过 `toolWorkflow` 将子工作流接入 Agent 工具、映射 `fromAi` 覆盖项 |
| `references/SYSTEM_PROMPT.md` | 编写或重构系统提示词，划分系统提示词与工具描述职责 |
| `references/STRUCTURED_OUTPUT.md` | 强制 JSON 输出、配置 autoFix 重试、下游校验 |
| `references/MEMORY.md` | 选择记忆类型、持久化与 `sessionId` 处理 |
| `references/RAG.md` | 构建检索增强型 Agent（有意保留为简要存根） |
| `references/HUMAN_REVIEW.md` | 为工具添加人工审批、配置审批消息、多渠道审批人模式 |
| `references/CHAT_SURFACE_PATTERNS.md` | 在 Slack、Discord、Teams、Telegram 或自定义聊天平台上构建机器人工作流：壳 + 核心 + 子 Agent，含通过 Message an Agent 以一级 Agent 为核心的模式 |

## 反模式

| 反模式 | 会导致什么问题 | 正确做法 |
|---|---|---|
| 泛泛的工具名（`doStuff`、`runQuery`） | 模型无法判断该选哪个工具，直接跳过或臆造参数 | 使用动词开头的明确名称：`Search customer database`、`Generate image with Veo` |
| 留空或仅有一句话的工具描述 | 模型不知何时调用，选型频频出错 | 撰写完整描述：功能、适用时机、各参数含义 |
| 把所有内容都塞进系统提示词 | 提示词臃肿、无法复用、单工具说明被淹没 | 将单工具指令移入各自工具描述，系统提示词只保留人设与全局规则 |
| 能用子工作流却写 Code 节点工具 | 无法复用、无法独立测试、无法与分支编排组合 | 使用 `toolWorkflow` 封装规范的子工作流 |
| 直接向工具传递二进制数据 | 无法工作，二进制无法跨越工具边界 | 先暂存到外部存储，用 `fromAi` 传键，工具内部回拉。见 `n8n-binary-and-data-official` |
| 使用 `outputParserStructured` 却不开启 `autoFix` | 模型偶发一次格式偏差就会导致整个工作流失败 | 开启 `autoFix: true` 并配一个经济的修复模型 |
| 硬编码 `sessionId` 或完全不传 `sessionId` | 不同会话互相串线，或记忆永远无法命中 | 将触发器的 `sessionId` 一致传递给记忆节点和工具 |
| 建两个几乎一模一样的工具而不合并分支 | 模型困惑，工具选择变得不稳定 | 合并为单个工具，按参数在内部做分支处理 |
| 将跨工作流复用或频繁调优的系统提示词硬编码在节点里 | 每次微调都要重新发布、无法跨工作流共享、调优改动污染节点 JSON | 存入 Data Table，运行时动态加载 |
| 将图像/音频/视频生成包进 Agent | 二进制既过不了工具边界也出不了输出格式化器，白增节点毫无收益 | 直连提供商的原生单次调用节点（OpenAI Image、Gemini Image、ElevenLabs）；仅在走聚合器时用 HTTP Request |
| 用 Agent + Switch 做自然语言输入路由 | 用两个节点加一堆提示词样板，去做 Text Classifier 单节点内置 N 分支就能完成的事 | 使用 Text Classifier（`@n8n/n8n-nodes-langchain.textClassifier`），每个分类自带输出端口，直连下游 |
| 会改动用户可见状态（发送、付款、退款）的工具未设人工审核 | 模型一次误判就会触发不可逆操作 | 按渠道包裹对应审核工具节点（Slack/Chat/Discord/Telegram），并用 `$tool.parameters` 展示真实参数 |
| 用 `fromAi()` 填充审批确认消息 | 模型会二次转述，审批人审的是转述文案而非真实参数 | 直接使用 `$tool.parameters.<name>` 呈现字面调用参数 |
| 会回复消息的聊天触发 Agent 工作流未过滤机器人自身用户 ID | 机器人发出的消息会重新触发自己，死循环狂烧执行次数和 token 直到撞限流或并发上限 | 优先在触发器层过滤（Slack Trigger 的 `options.userIds` 是排除列表，填入机器人 ID）；否则在触发器后首节点过滤 `$json.user !== '<BOT_USER_ID>'`（或对应平台字段）。适用于任何会发送回复的聊天触发工作流（Slack、Discord、Teams、Telegram），不论复杂程度。各平台语义见 `references/CHAT_SURFACE_PATTERNS.md` |
| Agent 返回 Block Kit 时把裸 blocks 数组直接传给 Slack 节点的 `blocksUi` | Slack 节点静默接受输入但发出的消息丢失所有富文本内容；无报错、无警告 | 包装为 `{ "blocks": [...] }` 且值为真实数组而非字符串化 JSON。表达式：`={{ { "blocks": $('Agent').item.json.output.blocks } }}`。详见 `n8n-node-configuration-official` 的 `references/COMMS_NODES.md` 中“Block Kit messages”一节 |
