---
name: n8n-expressions-official
description: 当编写或审查 n8n 表达式（`{{...}}` 语法）、`$json` / `$node` 引用、Luxon 日期代码或排查表达式错误时使用。触发词包括 `{{}}`、`$json`、`$node`、`$input`、`DateTime`、`Luxon`、"expression error"、"evaluating"、"format date"、"transform field"，或任何节点参数赋值场景。
---

# n8n 表达式

n8n 的表达式语言是嵌入在 `{{...}}` 块中的 JavaScript。它以同步方式逐条运行在单个数据项（`$json`）上，同时支持访问上游节点（`$('Name')`）、使用 Luxon 处理日期以及调用绝大多数原生 JS 能力。

## 不可妥协的原则

**始终按节点名称引用数据，而不是 `$json`。** 请使用 `$('Node Name').item.json.field`（或 `.first().json.field`）。`$json` 虽然能跑，但一旦中间有节点清空项上下文（Aggregate、“Run for All” 模式的 Code、分支 Merge）或重构时插入了中间节点，它就会静默失效——下游不报错却拿到了错误数据。按节点名称引用则是稳固可靠的。

## 强烈推荐的默认实践

- **不要建只为喂给单个下游字段而存在的 Set 节点。** 直接在消费节点内联表达式。只有当 2 个及以上消费者读取同一派生值、派生逻辑较复杂，或 Set 充当子工作流最终返回值整形器时，Set 节点才物有所值。见下文“Set 节点反模式”。
- **日期处理用 Luxon，不要用 DateTime 节点。** 日期加减、格式化、解析全部可以在表达式中一行搞定：`{{ DateTime.now().minus({ days: 7 }).toISO() }}`。DateTime 节点对画布初学者更直观，但除非用户明确要求，否则不要使用它。
- **总体上优先用表达式而非额外节点。** 直接在 Email 节点的 body 字段构建邮件正文，直接在 HTTP Request 的 URL 字段拼接地址。只有当转换会被多处复用或本身就是该区块的*核心职责*时，才增加独立节点。
- **多行表达式必须规范缩进并写注释。** 表达式跨多行时，像正式代码一样排版。大多数 n8n 用户并非程序员，简洁的行内注释能极大提升可读性。

## 为何优先按节点名引用（`$('Name').item.json.x`）而非 `$json.x`

`$json` 的含义是“当前流入本节点的数据项”。仅当本节点紧跟单一上游且中间没有任何节点清空上下文（Aggregate、“Run for All” 的 Code、分支 Merge 都会清空）时它才安全。

它会在以下场景中失效：

- 在数据源与消费者之间插入了新节点（原本读取 3 步之前的 `$json.x`，现在 `$json` 指向了新插进来的节点）。
- 某个中间节点清空了上下文（Aggregate、某些 Merge、未保留原结构的 Code 节点）。
- 多条分支通过 Merge 汇合。此时 `$json` 是最后触发的那条分支，结果具有不确定性。

`$('Get User').item.json.id` 则毫无歧义：无论中间隔了多少节点，它始终指向该命名节点的对应项 JSON。

**印证规则的经典例外：**

当多条分支汇合且下游需要一个稳定引用锚点时，在汇合处**插入一个 NoOp 节点**并赋予清晰名称（例如 `Combine Inputs`），下游统一按名称引用它：

```
Branch A ──┐
           ├─→ [NoOp: Combine Inputs] ──→ Downstream nodes use $('Combine Inputs').item.json.x
Branch B ──┘
```

NoOp 在重构中极其稳健：即便日后在 Combine Inputs 与消费者之间插入新的转换节点，`$ ('Combine Inputs')` 引用依然有效。

当下游节点需要引用某个上下文会被中间操作清空的节点数据时，此模式是**必选项**。

**如果各分支产出的数据结构不同，请用 Set 节点替代 NoOp。** NoOp 只会原样透传到达的数据结构，下游仍得分辨是哪条分支触发的；而 Set 节点可将多条分支归一化为统一结构，下游只需读取一套固定字段：

```ts
// Set node: "Normalize Inputs"
name: `={{ $('Lookup by Email').item.json.name || $('Lookup by ID').item.json.full_name }}`
email: `={{ $('Lookup by Email').item.json.email || $('Lookup by ID').item.json.contact_email }}`
```

无论哪条分支生效，下游节点统一读取 `$('Normalize Inputs').item.json.name` 即可。

## Set 节点反模式

AI 智能体最常产出的冗余写法：

```
Webhook → Set: { customer_id: $json.body.customer_id, amount: $json.body.amount }
       → Postgres: WHERE id = {{ $json.customer_id }}
       → Email: Total is {{ $json.amount }}
```

这里的 Set 节点毫无价值。每个下游节点完全可以直接读取 Webhook：

```
Webhook → Postgres: WHERE id = {{ $('Webhook').item.json.body.customer_id }}
       → Email: Total is {{ $('Webhook').item.json.body.amount }}
```

Set 节点仅在以下场景才值得存在：

- 同一个派生值会被**多个下游消费者**使用（且派生过程并非平凡取值）。
- 派生逻辑较重，赋予明确命名有助于可读性。
- 多条分支需要统一数据结构，共用一个上游归一化节点更整洁。
- **作为子工作流的最后一个节点，用来整形返回契约。** 这是明确例外：它的“单一消费者”其实是所有外部调用方，因此 Set 充当了 API 边界。对子工作流而言可选但强烈推荐，当前序节点夹带大量噪音字段时甚至必需。详见 `n8n-subworkflows-official`。
- **需要通过 `Include Other Fields: false` 剔除多余字段。** Set 是白名单筛选输出结构最干净的手段——上述子工作流返回值整形的底层机制正是它（防止内部临时字段泄露给调用方），任何需要干净输出结构的场合同样适用。
- **需要重命名字段。** Set 能把重命名集中在一处直观展示，而不是分散在每个消费者的表达式里。

对于“从请求体取一个字段并用一次”，**不要**建 Set 节点，直接把表达式写进消费字段。

对于“提取一次供下游多处复用”，Set 节点是*正当*的。若只有一个消费者（除上述返回值整形例外），这个 Set 就是技术债。

### 快速判断是否需要 Set 节点

数一数每个字段被几个下游节点引用：

- **0 或 1 个** → 删除 Set，将表达式内联。
- **2 个及以上** → 值得保留，尤其当计算过程较复杂时。

连续摆放多个 Set 节点几乎可以肯定属于过度拆分，请合并精简。

## 表达式的能力清单

### 单字段转换

```ts
{{ $json.name.toUpperCase() }}
{{ $json.email.toLowerCase().trim() }}
{{ $json.items.length }}
{{ $json.user.first_name + ' ' + $json.user.last_name }}
{{ `(${$json.user.phone.slice(0, 3)}) ${$json.user.phone.slice(3, 6)}-${$json.user.phone.slice(6, 10)}` }}
```

### 链式数组方法：`.map()`、`.filter()`、`.find()`、`.reduce()`

数组方法是表达式中最趁手的利器，往往能省掉十几个节点：

```ts
{{ $json.tags.filter(tag => tag.active).map(tag => tag.name).join(', ') }}
{{ Object.values($json.scores).reduce((sum, score) => sum + score, 0) }}

// Find one matching item from another node's output
{{ $('Get Models').all().find(model => model.json.id === $json.modelId).json.modelName }}

// Filter array, then check shape
{{
  $('Get User\'s Entries').all()
    .map(item => item.json)
    .filter(entry => entry.prize_eligible === 'eligible')
    .length > 0
}}
```

#### 多步链式调用务必换行缩进并加注释

当链式调用超过 2 步或包含非显而易见的过滤逻辑时，请跨行排版并加上注释。未来的阅读者未必是原作者，注释也能让非技术背景的协作者看懂意图：

```ts
{{
  // Find all entries that are still processing AFTER 1 hour
  // (used to allow re-submission since something likely went wrong)
  $('Get User\'s Entries').all()
    .map(item => item.json)
    .filter(entry =>
      entry.prize_eligible === 'processing' &&
      $now.diffTo(entry.created_at, 'minutes') > 60
    )
    .length > 0
}}
```

这类逻辑常见于路由节点（Switch、IF）。不加注释对大多数用户来说宛如天书。

#### 使用 `.all().map()` 时务必考虑 “execute once”

当你使用 `$('Source Node').all().map(...)`（或 `.filter()`、`.reduce()`）处理整个数据集时，**表达式本身已经完成了遍历**。如果该节点仍处于默认的逐项执行模式，它会针对每条输入项运行一次，而每次又重复聚合全量 `.all()`——既白做功，又可能产出错误结果。

**满足以下条件时，将节点设为仅执行一次：**

- 表达式使用了 `.all().map()` / `.all().filter()` / `.all().reduce()`。
- 期望输出单个聚合结果，而非逐项输出。

对应节点配置为 `executeOnce: true`，绝大多数节点均支持：

```ts
const aggregateNode = node({
    type: 'n8n-nodes-base.set',
    config: {
        executeOnce: true,            // important when using .all() in expressions
        parameters: {
            assignments: {
                assignments: [
                    {
                        name: 'totalEligible',
                        value: `={{
                            $('Get Entries').all()
                                .map(item => item.json)
                                .filter(entry => entry.eligible)
                                .length
                        }}`,
                        type: 'number',
                    },
                ],
            },
        },
    },
})
```

忘记设 `executeOnce` 往往不会直接报错，但面对 N 条数据会做 N 倍重复计算；更糟的是如果下游期待 1 条结果，你会吐出 N 条。

**反例：用 `.all()` 做逐项查找，而非全量聚合。** 当 `.all()` 读取的是*另一个*节点，并按当前项的标识做筛选时，你需要逐项执行——每次迭代都会产出不同结果，并非冗余计算：

```ts
// Workflow: Get Tags (200 items) → Search Posts (10 items) → this Set Fields node.
// Each post carries a `tag_ids` array. Set Fields runs per-item (10 times)
// and resolves each post's tag_ids into the full tag objects.
tags: ={{
  $('Get Tags').all()
    .filter(tag => $('Search Posts').item.json.tag_ids.includes(tag.json.id))
}}
```

若此处开启 `executeOnce: true`，10 篇文章的输出会被错误压缩成 1 条。

两者的区分特征非常清晰：

- 单独使用 `$source.all()`（跨数据集聚合）→ `executeOnce: true`。
- `$source.all().filter(... 匹配 $other.item.json.x)`（按当前项做查找关联）→ 保持 `executeOnce` 关闭。

**快速判断：** 表达式里使用 `.all()` 时是否*没有*结合其他节点的 `.item`？如果是，该节点多半应该开启 `executeOnce: true`。

关于迭代与显式循环的更全面介绍，参阅 `n8n-loops-official` 技能。

### 条件表达式

```ts
{{ $json.status === 'active' ? 'Active' : 'Inactive' }}
{{ $json.amount >= 100 ? 'Large' : ($json.amount >= 10 ? 'Medium' : 'Small') }}
```

### 日期计算（Luxon）

```ts
{{ DateTime.now().toISO() }}
{{ DateTime.fromISO($json.created_at).toFormat('yyyy-MM-dd') }}
{{ DateTime.now().minus({ days: 7 }).startOf('day').toISO() }}
{{ DateTime.fromISO($json.due).diffNow('days').days }}    // days from now (negative if past)
```

### 跨节点引用（优于 `$json`）

```ts
{{ $('Webhook Trigger').item.json.body.customer_id }}
{{ $('Lookup customer').item.json.email }}
{{ $('Combine Inputs').item.json.coupon_code }}    // NoOp convergence point
```

对于单条输出节点，`.item` 与 `.first()` 基本等价，选其一保持一致即可：`.first()` 语义更显式，`.item` 更简短。

### 用 IIFE 箭头函数编写多行逻辑

当单条项的处理逻辑写在一行里太绕、但仍属于单条转换时，用立即执行箭头函数（IIFE）包裹：

```ts
{{ (() => {
    // Compute total including tax
    const items = $json.line_items
    const subtotal = items.reduce((sum, item) => sum + item.price * item.qty, 0)
    const tax = subtotal * 0.08
    return (subtotal + tax).toFixed(2)
})() }}
```

函数体内拥有完整的表达式作用域（`$json`、`$ ('Node Name')`、`$now`、Luxon），同时可使用常规函数内的全部 JS 语法：`const`/`let`、`if`/`switch`、`try`/`catch`、正则表达式。

**不支持传参。** 表达式没有调用方为其传参，因此 `(text) => text.replace(...)` 无人调用。请直接从外层作用域引用变量，并保留 IIFE 外壳 `(...)()` 以触发执行：

```ts
{{ (() => $json.text.replace(/\b(?:foo|bar)\b/gi, 'baz'))() }}
```

外层括号 `(` 与尾部 `)()` 缺一不可：前者界定函数表达式，后者立即执行它。漏掉任意一个都会导致 n8n 报错并拒绝运行工作流。

**为何优于 Code 节点？** Code 节点运行在沙箱 VM 中，最坏耗时约 500–1000ms；表达式 IIFE 运行在同进程表达式上下文中，稳定在 1–10ms。对于纯单条数据整形，性能差距达百倍而功能毫无差别。这是资深用户的常用技法。

Code 节点仍保留用于多条聚合（`$input.all()`）、外部库或异步操作。决策树见 `n8n-code-nodes-official`，更长示例与排版规范见 `n8n-code-nodes-official` 的 `ARROW_FUNCTIONS_IN_EDIT_FIELDS.md`。

### 可用的原生 JS 对象

`String`、`Array`、`Number`、`Object`、`Map`、`Set`、`JSON.parse`、`JSON.stringify`、`Math`、正则表达式、`Date`（但日期请一律用 Luxon）。

## 常用惯用法

### 字段可能缺失时提供默认值

```ts
{{ $json.id || "fallback-id-here" }}
```

或搭配可选链：

```ts
{{ $json.user?.profile?.id ?? "anonymous" }}
```

在为查询过滤条件赋值时尤其有用：传入一个不会匹配任何行的安全兜底值，避免因 `undefined` 导致查询直接报错。

### 在文本字段中嵌入 JSON：选用哪种序列化方式

两种序列化器，对应两种场景：

- **`.toJsonString()`**：生成紧凑 JSON，适用于不在乎排版的场合。典型场景：**AI 提示词**——体积更小、更省 token、在提示词模板中更易扫读。
  ```ts
  {{ $('Get Data').item.json.toJsonString() }}
  ```
- **`JSON.stringify(value, null, 2)`**：生成格式化缩进 JSON，适用于给人阅读的场合。典型场景：**邮件正文、Slack 消息、调试输出**。
  ```ts
  {{ JSON.stringify($('Source Node').item.json, null, 2) }}
  ```

务必有意识地选型：在 LLM 提示词里做缩进格式化既浪费 token 又弄乱上下文；在邮件里贴一整行压缩 JSON 则根本没法看。

### `JSON.stringify` 与 `JSON.parse` 的职责边界

两者在表达式中都很常见，也都完全合规。核心纪律是：**序列化与反序列化属于存储层操作，而非接口层操作。**

- **写入不支持原生复合类型的存储列时执行 `stringify`。** 典型场景：Data Tables 中以 `_object` 结尾的字符串列用于存放数组或对象（见 `n8n-data-tables-official`）。
- **从该存储列读回数据时立即 `parse`**，且在拥有该存储的工作流内部完成。
- **绝不要把字符串化后的结构跨边界透传出去。** 子工作流返回值、Webhook 响应、Agent 工具返回值以及下游消费者收到的都应该是自然形态（数组就是数组，对象就是对象），而不该让调用方自己记得去 `JSON.parse`。

经典失误：某个子工作流有一条“实时生成”分支（刚由 LLM 产出，已是数组）和一条“缓存命中”分支（刚从 `_object` 列读出，还是字符串）。错误直觉是把实时分支也 `stringify`“凑成一样”；正确做法是把缓存分支 `parse` 还原，让两条分支统一输出自然数据结构。

存储表示只应停留在负责存储的工作流内部；跨出边界后一律使用自然结构。子工作流侧的规范见 `n8n-subworkflows-official` 的 “Return natural shapes, not storage shapes”，存储侧见 `n8n-data-tables-official`。

### 返回正确的数据类型：何时需要用 `={{ ... }}` 包裹

部分节点字段默认将输入当作纯字符串字面量，除非显式声明以表达式求值。用 `={{ ... }}` 包裹（开头的 `=` 会把字段切换为表达式模式）即可返回内部代码产出的真实类型：

```ts
// String literal (default behavior)
foo: 'plain string'

// Number
foo: '={{ 100 }}'

// Boolean
foo: '={{ true }}'

// Object (the `={{ ... }}` is what makes the receiver see an object, not a string)
foo: '={{ { "valid": true, "items": [] } }}'

// Array
foo: '={{ ["a", "b", "c"] }}'

// Reference to another node's value (preserves whatever type that value already is)
foo: '={{ $("Source Node").item.json.payload }}'
```

类型敏感的典型位置包括：Set / Edit Fields 中列类型为 Object 或 Array 的字段、HTTP Request 的 JSON Body 参数、子工作流带类型声明的 `workflowInputs.values[type]`、Agent 工具参数，以及任何接收端会做类型校验的槽位。漏掉 `={{ ... }}` 会导致传入字符串，进而被接收端强制转换或直接报错。

遵循上方不可妥协原则 #1，**请按节点名引用而非 `$json`**：

```ts
// WRONG
foo: '={{ $json.payload }}'

// RIGHT
foo: '={{ $("Source Node").item.json.payload }}'
```

唯一例外：当字段位于紧接单一上游且无任何中间转换或汇合的逐项节点上时，`$json` 虽也可行，但命名引用依然更耐重构。

### 带解释性注释的多行表达式

```ts
{{
  // Default to avoid query errors when user_id is missing.
  // The fallback UUID is a known-empty row.
  $json.id || "305f7106-6988-4651-b26a-18979641b7b5"
}}
```

当逻辑非显而易见时**强烈鼓励**加上注释，方便下一位维护者理解。

## 表达式做不到的事

- 调用外部库（不支持 `require`）。
- 异步操作（不支持 `async` / `await`）。

虽然 `$json` 仅代表当前数据项，但表达式*可以*通过 `$input.all()`、`$input.all()[3]`、`$ ('Source Node').all()` 等跨项访问（见上文“链式数组方法”）。

若需要外部库或异步逻辑，参阅 `n8n-code-nodes-official`。

## 选型决策：表达式、Edit Fields 还是 Code 节点？

遵循 `n8n-code-nodes-official` 的决策树：

```
1. Single-field transform → expression in the field
2. Multi-step pure logic on one item → arrow function in Edit Fields
3. Multi-source aggregation, libraries, or stateful → Code node
```

表达式是默认选项，仅当输入范围或能力需求确实超出时才升级。

## “多余节点”坏味道

以下都是常见但理应留在表达式中的多余节点：

| 打算添加的节点 | 更优做法 |
|---|---|
| 用 DateTime 节点格式化日期 | 直接在消费者表达式中写 `DateTime.fromISO(...).toFormat(...)` |
| 用 Set 节点拼接邮件正文 | 直接将表达式内联到 Email 节点的 body 字段 |
| 用 Set 节点计算只用一次的派生字段 | 直接在消费者处内联 |
| 用 Set + IF 两个节点先算再判 | 合并为单个 IF，将计算写进条件表达式 |
| 用 Code 节点只为调 `.toUpperCase()` | 直接写表达式 |

为了简单转换而堆积节点会增加画布噪音、拖慢执行速度并降低可读性。

只有满足以下条件时才适合拆出独立节点：

- 该转换会被多个下游消费者*复用*。
- 转换逻辑非常重（属于 Code 节点范畴）。
- 该转换本身就是当前工作流区块的*核心目的*（清晰独立的“计算 X”步骤）。

## 反模式

| 反模式 | 会导致什么问题 | 正确做法 |
|---|---|---|
| 建一个 Set 节点只为从 Webhook body 里抽一个字段给单个下游用 | 多余节点、且重构脆弱 | 删除该 Set 节点，在消费者中直接引用 `$('Webhook').item.json.body.x` |
| 连续摆放多个各自只定义一个字段的 Set 节点 | 无意义注水 | 合并精简；多数可直接删去，确有必要的合并进一个 Set 节点 |
| 在多分支、多中间转换的复杂工作流深处使用 `$json.x` | 一旦插入中间节点或上下文被清空即失效 | 使用 `$('Source Node').item.json.x`；分支汇合处加 NoOp 锚点 |
| 加一个 DateTime 节点只为格式化时间戳 | 用一整个节点干一行 Luxon 表达式就能干完的活 | `{{ DateTime.fromISO($('Source').item.json.x).toFormat('yyyy-MM-dd') }}` |
| 先用 Set 拼邮件 HTML 再在 Email 节点读取 | 两个节点干一个表达式的活 | 直接在 Email 节点的 body 字段构建 HTML |
| 用 `new Date($json.created_at)` 代替 Luxon | 丢失强大的格式化与时区运算能力 | `DateTime.fromISO($('Source').item.json.created_at)` |
| 写一条长达 200 字符的单行表达式 | 根本没法读 | 改用带缩进和注释的多行箭头函数 |
| 不检查 `$json.foo` 是否存在就直接写 `$json.foo.bar.baz` | 中间层级缺失时直接崩溃 | 使用可选链 `?.`：`$ ('Source').item.json.foo?.bar?.baz` |
| 在表达式里硬编码理应作为配置的值 | 魔法字符串难以维护 | 使用 `$vars.X`（n8n Variables，付费版）或 Data Table |
| 分支汇合后下游继续使用 `$json` | 哪条分支后执行就赢，结果不确定 | 在汇合处插入 NoOp（如 “Combine Inputs”）并按名称引用 |
| 在任意表达式中使用 `$env.X` | 无法工作，运行时报错 | 配置项用 `$vars.X`（付费版）或 Data Table；机密一律走凭据系统 |
