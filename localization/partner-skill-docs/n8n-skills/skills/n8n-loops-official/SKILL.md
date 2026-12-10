---
name: n8n-loops-official
description: 当处理多条数据项、批处理、分页 API、限流 API、多分支扇出、任何需要“逐条执行”的场景，或用户提到循环、迭代、分批、分页、并行处理或“遍历数据项”时使用。触发词包括 "loop"、"iterate"、"for each"、"batch"、"page through"、"paginate"、"rate limit"、"process all"、"fan-out"、"parallel branches"、"concurrency"，或任何需要区分执行一次还是逐项执行的节点。
---

# n8n 循环与批处理

“循环”在 n8n 中有三种含义，分别对应三种机制：

1. **“为每条数据项运行这个节点。”** 这是默认行为。大多数节点会自动遍历，什么都不用做。
2. **“用全部数据项只运行这个节点*一次*，而不是逐项运行。”** 使用 `executeOnce` 设置（单个布尔值）。
3. **“按显式批次处理数据，并在轮次之间控制流程。”** 使用 `Loop Over Items` 节点（旧称 `Split In Batches`）。

对于分页 API，HTTP Request 节点内置了分页能力，几乎总是优于手搭计数循环。

## 核心模型：数据项即数组

数据在节点之间以项数组形式流动，每项形如 `{ json: {...}, binary?: {...} }`。50 条数据就是一个长度为 50 的数组。

默认情况下，节点会*逐项*运行一次：收到 50 条输入的 HTTP Request 会发起 50 次请求并产出 50 条结果。这是绝大多数工作流依赖的隐式循环。

**输入数组本身就是循环。** 控制数组即可控制迭代。

## 不可妥协的原则

**只要节点应当每次工作流运行仅触发一次、而非逐项触发，就必须设置 `executeOnce: true`。** 这包括所有通过 `$input.all()` / `$('Node').all()` 配合 `.map()` / `.filter()` / `.reduce()` *跨整个数据集聚合*的表达式（不设置的话，N 条上游数据会让聚合重复跑 N 遍，往往向下游吐出 N 份重复结果），也包括单条汇总通知、聚合写入与摘要消息。

**反例：** 当 `.all()` 与另一节点的 `.item` 结合使用时（逐项查找，例如 `$('Get Tags').all().filter(tag => $('Search Posts').item.json.tag_ids.includes(tag.json.id))`），属于真正的逐项工作，必须保持 `executeOnce` 关闭。完整区分见 `n8n-expressions-official` 技能中的 `executeOnce` 一节。

## 强烈推荐的默认实践

- **默认迭代够用时，绝不额外搭建循环。** 绝大多数节点（HTTP Request、原生服务节点、Set、IF/Switch）都会自动按输入项逐条运行：N 条进，跑 N 次。要发 N 次 HTTP 请求或创建 N 条记录，直接连线即可。除非需要轮次级控制，否则别动用 `Loop Over Items`。（例外：`Execute Workflow` 默认以单批次接收全部数据项，逐项调用需设 `mode: 'each'`，详见 `n8n-subworkflows-official`。）
- **分页 API 优先使用 HTTP Request 内置分页。** 除非接口极其怪异，否则不要用 `Loop Over Items` + 手动 `$pageCount` 重造轮子。详见 `references/HTTP_PAGINATION.md`。
- **`Loop Over Items` 专用于显式分批或轮次级控制**（限流、按批次错误恢复、有状态分块、轮询）。详见 `references/LOOP_OVER_ITEMS.md`。
- **逐项迭代是顺序执行的，而非并行。** 即使画布上看起来像并行分支，每一项也会等前一项跑完才开始。真正的并发模式见 `n8n-subworkflows-official`。

## 决策树：我到底需要哪种机制？

```
Need to do something for each item?
├── Default per-item iteration is enough
│   └── Just connect the node. Done.
│
├── The node should run once total, not once per item?
│   └── Set executeOnce: true on the node
│
├── Paginated API (multiple HTTP calls to fetch all pages)?
│   └── Use HTTP Request's Pagination option (see references/HTTP_PAGINATION.md)
│
├── Need explicit batching (rate limit, chunk size, per-batch error handling)?
│   └── Use Loop Over Items node (see references/LOOP_OVER_ITEMS.md)
│
└── Need to recurse / repeat with state until a condition is met?
    └── Loop Over Items with Reset, OR a sub-workflow that calls itself.
        Both are advanced patterns; see references/LOOP_OVER_ITEMS.md.
```

## `executeOnce`：单次触发设置

每个节点的 Settings 标签页里都有 **Execute Once** 开关。开启后，节点仅使用第一条输入项运行一次。在 SDK 代码中如下所示设置 `executeOnce: true`；对已有工作流，可通过 `update_workflow` 的 `setNodeSettings` 修改（n8n 2.24.0+）。

```ts
{
    name: 'Aggregate Slack',
    type: 'n8n-nodes-base.slack',
    parameters: { /* ... */ },
    executeOnce: true,
}
```

适用场景：

- **汇总通知与聚合写入。** 一条“汇总消息”绝不该因为上游来了 100 条数据就发 100 遍。
- **计数、求和与报表。** 任何计算 `$input.all().length` 等汇总值的节点都应只执行一次。
- **通过 `$input.all()` / `$('Node').all()` 对全量数组聚合的表达式。** 否则每条上游数据都会重复算一遍。（结合另一节点 `.item` 的逐项*查找*属于反例，见 `n8n-expressions-official`。）

不应使用的场景：

- **逐项操作。** 每条数据发一条通知正是默认行为且通常符合预期。
- **逐项扇出的 HTTP 请求。** 你希望每条数据触发一次独立请求。

最常见失误：在聚合节点忘记设置 `executeOnce`，导致扇出之后同一条汇总消息连发 50 遍。

## 隐式循环反噬的常见场景

默认逐项迭代很好用，但也常在以下几处让人措手不及：

### “单次”配置节点被逐项执行

扇出后面的 `Set` 节点会按每条数据执行一次，产出 N 份相同常量。通常无伤大雅，但昂贵表达式（长 `JSON.stringify`、Luxon 解析）也会执行 N 次。请把该 Set 移到扇出之前，或设置 `executeOnce: true`。

### 聚合 Code 节点跑了 N 遍

读取 `$input.all()` 求和的 Code 节点如果不设 `executeOnce: true`，会为每条上游数据各跑一次，产出 N 条一模一样的结果。设置 `executeOnce: true` 即可解决。

### `Respond to Webhook` 触发两次

最痛的一类坑。Respond-to-Webhook 按每条输入项触发；若两条分支未经 Merge 直接连向它，就会响应两次：第一次胜出，后续报错。请先 Merge，或确保只有一条分支到达响应节点。见 `n8n-node-configuration-official` 的 `references/MERGE_NODE.md`。

### 本想生成一份摘要，LLM 却调用了 N 次

与聚合 Code 节点同理。Prompt 中引用 `$input.all()` 的 LLM 节点如果不设 `executeOnce: true`，会发起 N 次完全相同的调用、消耗 N 倍 token 并返回 N 份相同回答。

## 何时该用 `Loop Over Items`

默认迭代能覆盖大多数场景。以下情形才需要 `Loop Over Items`：

- **限流控制。** “每次处理 10 条，批间等待 1 秒。”
- **接收数组请求体的批量 API。** “把 50 条一组的切片 POST 到 `/bulk`。”
- **按批次错误处理。** “如果某一批失败，记录日志并继续处理下一批。”
- **有状态迭代。** “下一轮迭代依赖上一轮的输出。”
- **轮询长耗时任务。** “启动后每 30 秒查一次状态，直到完成或达到上限。”使用 `reset: true` 配合 `$runIndex` 上限。
- **逐项多分支再聚合。** “针对每条输入并行跑多种转换、合并后再汇总。”done 输出（索引 0）携带最终汇总结果。

连线细节、输出索引陷阱（output 0 = **done**，output 1 = **loop**）及实战示例见 `references/LOOP_OVER_ITEMS.md`。

## 何时**不该**用 `Loop Over Items`

最常见的自我说服理由：“我需要等所有项都处理完再进入下一步，所以我加个 Loop Over Items 并接 `done` 输出。”**完全不需要为此加 Loop Over Items。** 默认逐项迭代本身就会等完：每一项会流过完整下游链路，全部处理完毕后才流向下一步，后续节点绝不会“提前”触发。

针对这个误用的解药几乎总是：**直接删掉 Loop Over Items 节点，其余一字不动，直接上线。** 这就是下文的场景 1，涵盖了绝大多数需求。

以下四个场景彼此独立，请把它们当作独立判断，而不是“互相替代 Loop Over Items 的备选”。绝大多数构建停在场景 1 就足够了；仅当具备特定目标时才会引入场景 2 或场景 3；场景 4 才是 Loop Over Items 真正物有所值的窄场景。

### 场景 1：默认逐项迭代（默认，最常见）

上游发出 N 条项，逐项处理器运行 N 次，下游依次跟进。**不需要 Loop Over Items、不需要 `executeOnce`、不需要 Aggregate。** 直接把节点连起来即可：

```
[Source: 20 items]
  → [Per-item processor]   # default iter, runs 20 times
  → [Next step]            # runs after each item, in order
```

如果这里加了 `Loop Over Items + done` 仅仅是为了“等所有项跑完”或“让下一个节点逐项执行”，请删掉它并把源节点直连处理器。**不要用其他任何东西替代它。** 默认迭代已经搞定。唯一例外是 `Execute Workflow`（子工作流）：它默认把所有项打包成单次调用，如需逐项触发，在该节点上设置 `mode: 'each'` 即可，无需加 Loop（见 `n8n-subworkflows-official`）。

### 场景 2：某个下游节点全程只需触发一次（`executeOnce: true`）

独立于场景 1。仅当下游存在某个**特定节点**的职责是每次运行执行一次（而非逐项执行）时触发：例如处理完 20 篇论文后发一封汇总邮件、循环后写一次汇总记录，或发一条最终 Slack 通知。

在该节点上设置 `executeOnce: true`。它会收到全部上游项，但只执行一次。这是单节点属性，而非 Loop 替代品：场景 1 中的逐项处理器依然会跑 N 次，只有这一个下游节点收敛为一次。

### 场景 3：某个节点需要把全部项作为单个数组接收（Aggregate）

独立于场景 1。仅当下游节点的输入契约要求一个列表、而不是逐条调用时触发（例如接收 JSON 数组体的接口，或需要一次性审阅完整列表的 LLM 提示词）。

使用 Aggregate 节点将逐项流折叠为包含数组字段的单条数据项。同样，它也不是 Loop 的替代品。

### 场景 4：真正的分批处理（Loop Over Items 唯一物有所值的场合）

限流（每批处理 N 条、批间 Wait）、分块批量 API（向 `/bulk` 提交 50 条一组的数组）、按批次错误处理、带 `reset: true` 与 `$runIndex` 上限的长任务轮询、下一批依赖上一批结果的有状态迭代。

“等所有项完成”不符合这一标准——默认迭代本来就会等待。

### 快速消歧

如果你加 Loop 的唯一理由是“等数据项跑完 / 让下游逐项执行”，那你就在场景 1：删掉 Loop，且不要用 `executeOnce` 或 Aggregate 顶替。它们解决的是完全不同的问题，仅在各自场景成立时才引入。

## 何时使用 HTTP 分页

三种常见分页形态：

- **响应中携带下一页 URL。** 每次响应返回 `next` 链接。
- **页码/游标参数。** 每次请求递增 `?page=N` 或更新 `?cursor=...`。
- **遇到空页或特定状态码即停止。**

HTTP Request 通过内置 **Pagination** 选项原生支持上述全部形态：选好模式并填好下一页表达式，节点会自动在内部循环拉取，最终输出合并所有页数据的单一数组。

除非接口行为怪异到内置模式确实无法表达，否则绝不要用 `Loop Over Items` + 手动 `$pageCount` 重造轮子。

详见 `references/HTTP_PAGINATION.md`。

## 子工作流递归

对于真正的递归任务（遍历树、带退避重试、“处理当前节点及其全部子节点”），自调用子工作流比带 `Reset` 的 `Loop Over Items` 更干净，递归状态通过输入参数自然传递：

```
Sub-workflow: Walk Tree
  inputs: { node_id, depth }
  body: process node, look up children, for each child call self with depth+1
```

注意控制递归深度——n8n 对嵌套执行层数有上限。面对深层递归，采用队列 + 扁平循环优于真递归。

## 参考文件

| 文件 | 何时阅读 |
|---|---|
| `references/LOOP_OVER_ITEMS.md` | 配置 Loop Over Items 节点、分批、限流、有状态迭代时 |
| `references/HTTP_PAGINATION.md` | 调用分页 API、配置 HTTP Request 分页模式时 |

## 反模式

| 反模式 | 会导致什么问题 | 正确做法 |
|---|---|---|
| 明明默认迭代已经生效，却硬加 `Loop Over Items` 来“实现循环” | 毫无收益还降低可读性，且极易接反 loop 与 done 输出口 | 直接连接节点，交给默认迭代处理 |
| 聚合类 Code 节点未设 `executeOnce` | 同一聚合重复算 N 遍，输出 N 条一模一样的数据 | 设置 `executeOnce: true` |
| 用 `Loop Over Items` + `$pageCount` 手搭分页循环 | 重复造 HTTP Request 原生能力的轮子，且停止条件脆弱 | 使用 HTTP Request 的 `Pagination` 选项 |
| 本想发一条汇总 Slack，结果每条数据发了一条 | 刷爆 Slack 频道、触发限流、造成事故 | 在上游构建摘要，并对 Slack 节点设 `executeOnce: true` |
| 两条分支同时连向 `Respond to Webhook` | 触发两次响应，下游调用方报错 | 先 Merge，或确保仅一条分支到达响应节点 |
| 开启 `Reset` 的 `Loop Over Items` 却没有明确终止条件 | 死循环吃光内存直至进程被杀 | 始终设置明确终止条件；分页 API 优先用 HTTP 分页 |
| 在同一工作流内把一个 `Loop Over Items` 嵌套在另一个里面 | 校验虽能通过，但运行时彻底错乱 | 将内层循环抽成子工作流，外层每轮调用它（见 `n8n-subworkflows-official` 的 `mode: 'each'`） |
