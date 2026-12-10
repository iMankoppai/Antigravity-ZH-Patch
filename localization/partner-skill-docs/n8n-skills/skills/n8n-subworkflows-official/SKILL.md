---
name: n8n-subworkflows-official
description: 当构建任何多步骤逻辑、看起来可复用的流程、用户提到需要复用的内容，或任何超过约 10 个节点的工作流时使用。触发词包括 "reuse"、"I do this in another workflow"、"extract"、"modular"、"shared logic"、"subworkflow"、多步骤构建，或任何提及用户之前构建过的逻辑的任务。
---

# n8n 子工作流（Sub-workflows）

子工作流就是可复用的函数。`Execute Workflow Trigger` 声明输入参数，主体执行逻辑，最后一个节点返回输出；调用方像调用普通节点一样调用它。

这种函数化视角带来了封装、复用、可测试性与可替换性等核心收益。它是 n8n 中最主要的复用机制，却常常被低估和闲置。

如果不使用子工作流，相同逻辑会在多个工作流间被反复复制粘贴。修 Bug 要改好几处，漏改一处，原本“相同”的副本很快就会彼此漂移。

## 不可妥协的原则

1. **构建前先搜索。** 在动手编写解决通用问题的逻辑前，先查查是否已有现成子工作流。按标签过滤（`search_workflows({ tags: ['subworkflow'] })` 或领域标签）和/或关键词（`query: '<keyword>'`）。标签是标准发现机制（n8n 2.27.0+）。
2. **`Execute Workflow Trigger` 使用带类型字段的 “Define Below”，而非 passthrough。** Define Below 是唯一允许 Agent 工具（通过 `fromAi`）与结构化调用方安全传参的模式。仅有两处例外：(a) 子工作流明确需要接收二进制数据（此时无法直接接入 Agent 工具）；或 (b) 子工作流完全不接收任何输入（Define Below 要求至少声明一个字段）。详见下方“子工作流的输入与输出”。

## 强烈推荐的默认实践

- **凡是可复用的逻辑，一律抽成子工作流。** 只要某段逻辑区块有合理可能在其他地方用到，就抽离出来。例外：毫无逻辑的极简封装（单次 HTTP 调用）以及与当前调用方紧耦合的片段。
- **纯逻辑默认设计为无状态**（输入 → 输出，不触碰外部状态）。涉及外部状态的逻辑，应构建为*有意为之的*有状态子工作流，将状态操作封装在清晰契约之后（类似 ORM / Repository 模式）。真正要杜绝的是*意外的*副作用：例如一个名为“校验”的子工作流却偷偷往日志表写数据。
- **规范打标签以便检索**：每个子工作流都应打上 `subworkflow`、领域标签（如 `customer`）和/或 `tool`。`search_workflows({ tags })` 依赖标签筛选，工作流名称保持朴素直白即可（如 `Parse RFC2822 date`）。详见 `references/NAMING_AND_DISCOVERY.md`。
- **在 `description` 中写明关键词。** 涵盖输入/输出结构与代表性术语，确保多种搜索词都能命中它。
- **输入契约截然不同时果断拆分**（二进制 vs JSON、同步 vs 异步、迥异的鉴权方案）。不要硬塞在同一个 passthrough 触发器下靠内部分支勉强兼容。详见 `references/SUBWORKFLOW_PATTERNS.md` 的 “Splitting by input shape”。

## 决策树：这段逻辑该抽成子工作流吗？

```
About to write a chunk of logic?
├── Could this plausibly be needed in another workflow?
│   ├── Yes → extract to sub-workflow
│   └── No → keep inline
│
├── Is this chunk >5 nodes and conceptually one thing?
│   └── Extract if you want testability, isolation, or reuse; if it's only for a cleaner canvas, group it inline instead (see below).
│
├── Is this chunk dealing with a generic concern (auth, retry, parsing, formatting)?
│   └── Almost certainly extract. These are the canonical reusable sub-workflows.
│
└── Is this chunk doing one HTTP call with no logic around it?
    └── Don't extract. Extra workflow boundary for nothing.
```

如果唯一动机只是让画布更整洁（而非复用、隔离、独立测试或作为 Agent 工具），**画布节点组（canvas node group）**才是专职提升可读性的工具：速度更快（无子执行开销）、结构更简单（无输入输出契约），逻辑保持内联。只要该区域连通、不含触发器且每个方向最多只有一个对外接口成员，即可成组（见 `n8n-workflow-lifecycle-official` `references/NODE_GROUPS.md`）；若分支过多，应拆为更小的合规切片成组，而非放弃分组（便利贴仅用于注释，不能替代分组）。仅当确实需要复用、隔离、独立测试或封装为 Agent 工具时才抽为子工作流。详见 `n8n-workflow-lifecycle-official` 的“可读性”章节。

## 无状态 vs 有状态子工作流

两者都是一等公民，区别在于设计意图与封装边界。

### 无状态（Stateless）

接收输入、返回输出，除了输入输出之外不做任何 I/O。纯逻辑的默认形态。

示例：

- `Parse RFC2822 date`（标签 `subworkflow`）。输入：日期字符串。输出：ISO 日期或错误。
- `Compute MRR from subscription`（标签 `subworkflow`）。输入：订阅对象。输出：MRR 数值。
- `Format invoice as HTML`（标签 `subworkflow`）。输入：发票数据。输出：HTML 字符串。

日后再次需要该逻辑时，放心调用，无需担心暗藏副作用。

### 有状态（有意为之）

在清晰的输入/输出契约背后读写外部状态。类似仓储（Repository）模式：子工作流将底层存储细节抽象掉，调用方只需用领域语言思考，无需关心具体实现。

示例：

- `Get customer by id`（标签 `customer`）。输入：id。输出：客户对象或 `{ ok: false, error: 'not_found' }`。读数据库。
- `Write customer billing record`（标签 `customer`、`billing`）。输入：记录。输出：`{ ok: true, id }`。写数据库。
- `Append audit event`（标签 `audit`）。输入：事件。输出：`{ ok: true, eventId }`。写日志存储。
- `Send to on-call`（标签 `notification`）。输入：频道、消息。输出：`{ ok: true, messageId }`。调用 Slack/SMTP。

把它们建成子工作流的价值：

- 调用方用领域概念思考（`get customer by id`），而非底层存储语法（`SELECT * FROM customers ...`）。
- 更换底层存储或 API（Postgres → Supabase、原生节点 → HTTP）时完全不惊动调用方。
- 幂等性、重试与校验集中由子工作流统一负责。

必须杜绝的是*意外的*状态变更：名字和描述看似纯函数，背地里却写日志表。这会坑害理所当然认为“可以安全重试或组合”的调用方。要么把副作用纳入契约（重命名、写进文档、返回写入结果），要么将其移出。

## 何时应该抽离

两个核心信号：

### 1. 概念内聚性

当一组节点共同完成一件完整的逻辑事项时，即便暂时未被多处复用，也值得为了以下两点抽离：

- **可测试性。** 可独立使用固定数据单独运行测试。
- **可替换性。** 内部实现替换不会波及调用方。

单凭“为了画布好看”并不足以成为抽离理由：节点组用更低成本就能把五个节点折叠成一个带名称的方框（无子执行、无契约负担）。只有当你同时看重可测试性、可替换性或复用性时再抽离。

### 1.5 即发即忘（Fire-and-forget）审计日志模式

> 此处以审计日志作为“即发即忘型有状态子工作流”的具体范例。**除非用户明确要求，否则不要擅自为工作流添加审计日志。** 该模式本身（异步触发子工作流、不阻塞主流程）可推广至任何旁路观测：指标上报、通知等。

通过将 `Execute Workflow` 设为 `waitForSubWorkflow: false` 调用有状态审计日志子工作流，避免写入操作拖慢主流程：

```
Caller ──→ [Execute Workflow: DB audit log]
              { title: 'Email Confirmation Received',
                description: <serialized data> }
              waitForSubWorkflow: false
              ↓ (caller continues immediately)
        ──→ [Continue with next step]
```

子工作流接收标题和描述，写入日志表（或 Slack，或两者皆写）后返回。调用方无需等待——审计日志是旁路观测，不是关键路径。

当用户明确要求审计日志时，可在每个关键状态跃迁点触发一次（“收到确认邮件”、“用户已核验”、“处理开始”、“资格判定完成”），以便出问题时从日志完整重建时间线。

其核心优势：

- **免费的可观测性。** 故障时拥有逐次执行的清晰时间线。
- **零耦合。** 后端介质（数据库、Slack 或两者）可随时切换而不改动调用方。
- **默认异步。** `waitForSubWorkflow: false` 确保审计不拖累主链路延迟。

审计日志正是恰当的有状态子工作流典范——副作用本身就是它的核心职责。

### 1.7 中间件模式

当 Webhook 工作流呈 API 形态时，就按 API 架构来设计它。子工作流充当中间件：运行在主处理逻辑之前的小型无状态函数，要么放行，要么直接返回 4xx 短路：

```
Webhook
  → [Verify JWT]    # decode + validate; 401 on failure
  → [Rate limit]    # check + bump counter; 429 on failure
  → IF (all middleware ok)
    → Main handler logic
    → Respond 200
  → ELSE → Respond with the 4xx the middleware returned
```

经典案例：在 n8n 内自建 JWT 鉴权。`Verify JWT`（标签 `subworkflow`）接收原始 `Authorization` 请求头，解码并校验签名与有效期，返回 `{ ok: true, user_id }` 或 `{ ok: false, status: 401, message }`。调用方用 IF 判断 `ok`，失败立即响应，成功继续往下走。

为何抽成子工作流而不内联：所有需要鉴权的 Webhook 共享同一份实现。更换库、轮换签名密钥或增加刷新令牌逻辑只需改一处；复用目标明确、契约精简，且所有 API 接口的失败响应格式高度一致。

可与 `n8n-error-handling-official`（4xx/5xx 响应体规范）及 `n8n-credentials-and-security-official`（底层密钥管理）配合使用。

### 2. 重复模式

当你正要编写一段以前写过的逻辑时，立刻停手并先搜索：

```
search_workflows({ query: 'date' })
search_workflows({ tags: ['customer'] })
search_workflows({ tags: ['subworkflow'] })
```

搜到匹配项就直接复用；没搜到就建成子工作流并规范打标，好让*下一次*搜索能找到它。标签规范（`subworkflow`、领域标签、`tool`）正是这套机制运转的基石。

## 主体靠子工作流编排时，较长的线性工作流完全没问题

如果工作流大部分是子工作流调用与分支决策的线性编排，即便超过 20 个节点依然非常清晰易读（下例仅因审计日志生动展示了“步骤间的旁路观测”而写入，实际仅当用户要求审计日志时才加入）：

```
Webhook
  → Audit log (sub-workflow)
  → Validate
  → Audit log (sub-workflow)
  → IF auth ok
    → Look up user (or sub-workflow)
    → Audit log (sub-workflow)
    → Process step 1 (sub-workflow)
    → Audit log (sub-workflow)
    → Process step 2 (sub-workflow)
    → Audit log (sub-workflow)
    → Decide eligibility (sub-workflow)
    → Audit log (sub-workflow)
    → Send notification (sub-workflow)
    → Respond
```

每个“逻辑步骤”都是一次子工作流调用。主工作流是一段修长但笔直的叙事，从头到尾一目了然，具体实现则封装在各子工作流内部。

这与“塞满 20 个内联转换节点的 20 节点工作流”截然不同——后者难以阅读，而上述编排形态之所以优秀，是因为：

- 每个节点职责单一（调用特定子工作流）。
- 用节点组划分阶段，用便利贴补充说明（参见 `n8n-workflow-lifecycle-official` 的“可读性”）。
- 查看细节只需点开对应的子工作流——这就是封装。
- 顶层编排逻辑清晰可见，不被底层实现细节淹没。

如果你的工作流顶层节点远远超过 7 个方框，且其中并非以 Execute Workflow 调用和分支为主，请把值得复用或独立测试的部分抽成子工作流，其余部分用节点组就地分组。

## 何时**不该**抽离

- **不带逻辑的单次 HTTP 调用。** 一个只有 `Execute Workflow → HTTP Request → return` 的子工作流纯属平添边界，直接内联即可。
- **与当前调用方数据结构深度耦合。** 如果这段逻辑依赖只有当前调用方才有的深层嵌套结构，强行抽离只是把耦合搬了个家。请先理顺数据结构。
- **性能敏感的热点路径。** 每次子工作流调用都会带来少量但真实存在的调度延迟。对高吞吐工作流，增加边界前请先做性能评估。

## 构建前搜索规程

当用户描述多步骤或听起来偏通用的需求时：

```
1. search_workflows with relevant tags and/or query (e.g. `tags: ['subworkflow']`, a domain tag, the operation keyword)
2. If candidates appear, fetch get_workflow_details on the top 1-3
3. Confirm fit by reading the inputs/outputs and (briefly) the body
4. If a fit exists → use it. Tell the user "I found `<name>`. Using that."
5. If no fit exists → build new and tag it (`subworkflow`, domain, `tool`) so the next search finds it
```

“告知用户”这一步很重要——让用户知道现有库里已经有哪些资产对他们大有裨益。

如果某个你预期能搜到的工作流没有出现，最常见原因是该工作流尚未开启 MCP 访问权限。详见 `n8n-workflow-lifecycle-official` 的 `references/MCP_ACCESS_PER_WORKFLOW.md`。

## 子工作流的输入与输出

子工作流由 `Execute Workflow Trigger` 节点触发，该触发器负责声明输入 schema。调用方通过 `Execute Workflow` 传入数据，子工作流则将最后一个节点的输出作为返回值。

### 始终使用带显式字段的 “Define Below”

`Execute Workflow Trigger` 提供两种输入模式。**默认使用 “Define Below”（强类型字段）。** 这是唯一能让 Agent 工具（经由 `fromAi()`）以及各类结构化调用方清晰传参的模式。没有声明字段，Agent 就没有可填充的 schema，子工作流也无法干净地接入 `toolWorkflow`。

配置形态：

```ts
const subTrigger = trigger({
    type: 'n8n-nodes-base.executeWorkflowTrigger',
    config: {
        parameters: {
            workflowInputs: {
                values: [
                    { name: 'list_of_ids', type: 'array' },
                    { name: 'include_transcript', type: 'boolean' },
                    { name: 'session_id', type: 'string' },
                ],
            },
        },
    },
})
```

每个声明的输入都会成为调用方可填写的强类型参数。在子工作流内部，可直接通过 `$json.list_of_ids` 访问，或在任意下游节点通过 `$('When Executed by Another Workflow').first().json.<field>` 引用。

请认真选择字段类型（`string`、`number`、`boolean`、`array`、`object`）：模型填写 Agent 工具参数时会把它们当作必填类型约束，人工接线调用方同样依赖这些类型定义。

### 例外 1：需要接收二进制时使用 passthrough 模式

如果子工作流需要接收二进制数据（图片、文件、PDF），由于强类型字段仅支持 JSON，`Define Below` 无法胜任，此时切换为 passthrough：

```ts
const subTrigger = trigger({
    type: 'n8n-nodes-base.executeWorkflowTrigger',
    config: {
        parameters: {
            inputSource: 'passthrough',
        },
    },
})
```

在 passthrough 模式下，子工作流会原样接收调用方的数据项（包含 `binary` 槽位）。代价是没有强类型输入 schema，Agent 工具无法通过 `fromAi()` 传参。该模式适用于由其他工作流（而非 Agent）调用且需透传二进制数据的子工作流。

如果子工作流既需要二进制又要供 Agent 调用，请参阅 `n8n-binary-and-data-official` 的 `references/AGENT_TOOL_BINARY.md`（Agent 工具无法直接传递二进制）。

### 例外 2：零输入子工作流使用 passthrough

Define Below 强制要求至少声明一个字段。如果子工作流确实完全不接收任何输入（如“列出活跃凭据”、“查询当前计数”等零参操作），无法填写空 schema，因此只能使用 passthrough。

专门针对零输入场景采用 passthrough 时，必须做好以下两件事：

- **在主体最开头放置一个不定义任何字段的 “Keep Only Set” 模式 `Set`（Edit Fields）节点。** 这会清空调用方无意带入的 JSON，防止下游节点误读调用方凑巧传过来的杂散字段。
- **在触发器旁放一张便利贴，注明该子工作流设计上不接收任何输入。** 方便未来维护者（以及重新将其接入工具的 Agent）明白这里用 passthrough 并非为了接收二进制，而是因为本就是零输入。

零输入场景同样可以无缝接入 Agent 工具：`toolWorkflow` 接受输入映射为空的子工作流，Agent 只需决策是否调用它即可。直接套用 `n8n-ai-nodes-official` `references/TOOLS.md` 中的 “zero `fromAi` parameters” 模式。

### 其他规范

- **在工作流 `description` 中写明输入与输出。** 列出字段名、类型与用途——调用方（人类和 Agent）正是通过描述了解接口契约。
- **返回一致的结构。** 对于可预期的业务失败（如解析错误），返回 `{ success: false, error: '...' }` 而非直接抛错，让调用方无需接错误输出即可按条件分支。
- **一旦有了调用方，就把输入 schema 当作正式契约来维护。** 新增可选字段是安全的；重命名或删除字段必须极其谨慎：先找出全部调用方（用 `search_workflows` 检索子工作流名并人工排查），在同一次变更中同步迁移全部调用方，并在发布前用 `validate_workflow` + `get_workflow_details` 核验。此类静默破坏极难察觉，因为 n8n 不会对未识别的输入字段报错——子工作流只会默默拿到 `undefined`，而调用方毫不知情。
- **使用末尾的 Set / Edit Fields 节点整形返回值。** 虽然可选（当前序计算节点带有一堆噪音字段时则是必需），但对子工作流而言始终是极佳实践：它让返回契约在边界处一目了然，阅读者只需看最后一个节点就能掌握整个 API。这正是 `n8n-expressions-official` 中“Set 节点反模式”的合法例外——子工作流末尾节点的隐含消费者是*全部调用方*，它充当了显式 API 边界。建议命名为 `Return` 或 `Return <thing>`。
- **返回自然数据结构，而非底层存储结构。** 负责读写 Data Table、S3 文件或其他存储层的子工作流应对调用方屏蔽存储细节：数组就是数组、对象就是对象、日期是 ISO 字符串，无论底层是以 JSON 字符串还是其他内部格式保存。返回契约是*接口*，存储格式只是*实现细节*。

  常见失误：子工作流有“实时计算”分支（自然数据结构）与“缓存命中”分支（从 `_object` 列读出、仍是字符串）。错误直觉是把实时分支 stringify “向缓存对齐”；正确做法是把缓存分支 parse 还原，让两条分支统一输出自然形态，调用方无需关心数据来自哪条路径。

关于专门作为 Agent 工具使用的子工作流，详见 `n8n-ai-nodes-official` `references/SUBWORKFLOW_AS_TOOL.md`（AI Agent 节点）或 `n8n-agents-official` `references/TOOLS.md`（一级 n8n Agent）。一级 Agent 的工作流工具还必须与该 Agent 位于同一项目且已发布，且其 `fixed` / `expression` 输入无法读取调用方的触发器数据。

## 调用子工作流：`Execute Workflow` 模式

在调用方 `Execute Workflow` 节点上，除了输入映射与 `workflowId` 外，还有两项关键设置：

- **`mode`** 默认为 `'all'`：子工作流仅运行**一次**，一次性接收全部 N 条数据项（内部节点仍照常逐项流动）。设为 `mode: 'each'` 则会分别启动 N 次子工作流执行，每次仅传入一条数据项。若子工作流主体只是普通逐项处理，两者效果一致；但一旦子工作流主体假设自己每次只看到单条数据（如单次运行的聚合、“这就是要操作的唯一客户”逻辑，或每条输入只应触发一次的最终写入），就必须用 `mode: 'each'`，用 `'all'` 会直接破坏语义。确实需要逐项独立执行时，优先用 `mode: 'each'`，而不要在子工作流内部放 `Loop Over Items`。
- **`waitForSubWorkflow`** 默认为 `true`。将 `options.waitForSubWorkflow` 设为 `false` 会触发子工作流后立刻继续往下走，子工作流在后台异步执行，调用方下游收不到返回数据。

`mode: 'each'` + `waitForSubWorkflow: false` 是 **n8n 提供的唯一真正并发机制**：无需等待即并行派发 N 个子工作流同时执行（仍受实例并发上限及单次调用开销约束）。适合“并发启动 N 个独立长任务，稍后轮询/汇总”的场景——例如为每条数据异步派发长任务，在 Data Table 中追踪各自状态，再循环轮询直到全部完成或超时。

即发即忘后的轮询汇总模式详见 `references/SUBWORKFLOW_PATTERNS.md` 的 “Fire-and-forget parallelization”。

## 参考文件

| 文件 | 何时阅读 |
|---|---|
| `references/SUBWORKFLOW_PATTERNS.md` | `mode: 'all'` vs `'each'` 默认差异、按输入结构拆分（binary/passthrough vs Define Below）、结合 Data Table 轮询的即发即忘并发 |
| `references/NAMING_AND_DISCOVERY.md` | 为新子工作流命名与打标、检索已有子工作流、标签规范 |

## 反模式

| 反模式 | 会导致什么问题 | 正确做法 |
|---|---|---|
| 在三个工作流里复制粘贴同一套日期解析节点 | 修 Bug 时改了两处漏掉第三处 | 抽成单个 `Parse <format> date` 子工作流（标签 `subworkflow`）复用 |
| 不搜索就直接新建子工作流 | 资产库不断长出重复副本，未来搜索一搜出来俩 | 务必先调用 `search_workflows` |
| 名字和描述写成纯函数，背地里却偷偷写日志表 | 调用方无法判断是否可安全重试或幂等，被隐藏副作用偷袭 | 要么把副作用写入契约（改名、写文档、返回结果），要么剥离出去 |
| 子工作流不填 `description` | 未来搜不到，也没人知道它干什么 | 填写 `description`，写清输入/输出结构与用途 |
| 把子工作流命名为 `Helper 3` | 从名字完全看不出功能 | 使用动词开头的描述性名称（`Parse RFC2822 date`），见 `n8n-workflow-lifecycle-official` 的 `NAMING_CONVENTIONS.md` |
| 子工作流不打标签 | 任何 `tags` 过滤都搜不到它，以后找不到 | 创建后立刻用 `update_workflow` 的 `addTags` 打标（`subworkflow`、领域、`tool`） |
| 既不处理二进制又非零输入，却把 `Execute Workflow Trigger` 设为 `passthrough` | 没有强类型 schema，Agent 工具无法通过 `fromAi` 传参，结构化调用方也没法规范接线 | 使用 “Define Below” 并声明 `workflowInputs.values`（每字段含 name + type）；仅二进制接收与零输入子工作流可例外（见“例外 2”） |
| 零输入子工作流用 passthrough 却没放清空 Set 节点也没加说明便利贴 | 主体会静默读到调用方随手带过来的杂散字段；后来者还误以为是为了接二进制 | 在主体开头放一个不设字段的 “Keep Only Set” Set 节点，并在触发器上贴便利贴说明零输入 |
| 把期望接收二进制的子工作流直接当 Agent 工具调用 | Agent 工具无法直接传递二进制 | 按 `n8n-binary-and-data-official` 的 `AGENT_TOOL_BINARY.md` 模式改造 |
| 30 个节点的工作流不做任何抽离 | 难读、难测、难替换 | 将独立逻辑区块抽成子工作流 |
