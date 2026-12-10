---
name: n8n-code-nodes-official
description: 当用户打算使用 Code 节点、提到在 n8n 中编写 JavaScript 或 Python，或工作流设计中出现任何自定义逻辑时使用。触发词包括 "Code node"、"Code"、"JavaScript"、"Python"、"custom logic"、"transform data"、"$input"、"$json transformation"、"loop in code"、"write a function"，或任何直觉上想“直接写段代码搞定”的场景。
---

# n8n Code 节点

Code 节点非常强大，却经常被用错地方。它相当于在 n8n 中绕开 ORM 直接手写裸 SQL：确实存在合理场景，但一旦用 Code 节点去干表达式就能干的活，工作流就会更难阅读、调试与维护。此外还存在显著性能差距：Code 节点运行在沙箱化的 JS 运行时中，而表达式与 Edit Fields 运行在进程内，单次调用开销可能相差数百倍（经验值约为 ~2ms 对比 ~600ms）。在热点路径或大批量数据项场景下，这种开销会被成倍放大。

## 强烈推荐的默认实践

1. **Code 节点是最后手段。** 决策顺序：表达式（`{{...}}`）→ Edit Fields 中的箭头函数 → Code 节点。前两条路径足以覆盖绝大多数“转换一下数据”的需求。Code 节点应留给多源聚合、外部库以及下文记录的少数特定场景。

2. **默认使用 JavaScript。** 除非用户明确要求使用 Python（如“这里用 Python”、“我们是 Python 技术栈”或直接贴了 Python 代码），否则一律写 JS。n8n 其余各处（表达式、Edit Fields）全部是 JS，且 JS 内置了精选的可用库白名单（`lodash`、`crypto`、`luxon`）。

## 决策树

```
Need custom logic?
├── Is it a transformation of one or two fields?
│   └── Expression: {{ $json.foo.toUpperCase() }} or {{ $json.items.map(item => item.name).join(', ') }}
│       Most "just transform this" cases land here.
│
├── Is it multi-line, but pure data shaping (map, filter, reduce, conditional)?
│   └── Edit Fields with arrow function expression. See references/ARROW_FUNCTIONS_IN_EDIT_FIELDS.md
│
├── Does it need full statements, multiple data sources, or external libs?
│   ├── Are you SURE the above two don't work?
│   │   └── Re-read the parent. The bar is high.
│   └── Yes, genuinely needs it
│       └── Code node. See references/JAVASCRIPT_PATTERNS.md
│
└── Is it actually two separate transformations stitched together?
    └── Use two nodes (Edit Fields → Edit Fields, or Edit Fields → IF). Composability beats one big Code block.
```

各分支的完整决策逻辑与示例见 `references/DECISION_TREE.md`。

## 人们常忽略的表达式能力

以下都是常见却本该用表达式替代的 Code 节点误用：

```ts
// ❌ Code node
return { name: $input.first().json.name.toUpperCase() }

// ✅ Expression in Edit Fields, "name" field
{{ $json.name.toUpperCase() }}
```

```ts
// ❌ Code node
const items = $input.first().json.items
return { tags: items.map(item => item.tag).filter(tag => tag).join(', ') }

// ✅ Expression
{{ $json.items.map(item => item.tag).filter(tag => tag).join(', ') }}
```

```ts
// ❌ Code node
const date = new Date($input.first().json.created_at)
return { formatted: date.toISOString().slice(0, 10) }

// ✅ Expression with n8n's date extension
{{ $json.created_at.toDateTime().format('yyyy-MM-dd') }}
```

关于表达式的更多能力，参阅 `n8n-expressions-official` 技能。

## Edit Fields 中的箭头函数能做什么

Edit Fields 允许用表达式为字段赋值。借助内联箭头函数，绝大多数多行逻辑无需动用 Code 节点：

```ts
// In Edit Fields, "summary" field:
{{ (() => {
    const items = $json.items
    const total = items.reduce((sum, item) => sum + item.price, 0)
    const tax = total * 0.08
    return `Total: $${(total + tax).toFixed(2)}`
})() }}
```

它正适合“比单行表达式略微复杂一点”的数据加工。模式与格式规范见 `references/ARROW_FUNCTIONS_IN_EDIT_FIELDS.md`。

## 何时 Code 节点才是正解

合理场景确实存在。门槛虽高，但绝非“永远禁用”。以下情形均属**正当用途**，放心大胆使用 Code 节点。

### 跨整个数据集的多源聚合

当某个节点需要：

- **同时读取多个上游节点**（例如 `$('Source A').all()`、`$('Source B').all()`、`$('Source C').first().json`）。
- **跨全部数据项一次性计算统计或变换**（而非逐条处理）。
- 使用中间数据结构（查找表、累加器、比率）执行多步计算。

这是最常见的正当场景。例如：

- 分析汇总：分组均值、百分位评分、跨类别归一化。
- 从一个数据源构建查找表，再与另一数据源的行做关联。
- 先基于两组参考数据集计算偏移量/比率，再应用到第三组数据上。

```ts
// Real-world shape: aggregate test results from one source,
// model metadata from another, category mapping from a third,
// and produce per-model-per-category averages.

const testResults = $('Get Test Results').all().map(item => item.json)
const models = $('Get Models').all().map(item => item.json)
const categoryMap = $('Get Category Map').first().json.testCategoryMap

const categoryByTestId = Object.fromEntries(
    categoryMap.map(mapping => [mapping.testId, mapping.category])
)

const result = models.map(model => {
    const modelTests = testResults.filter(test => test.modelId === model.id)
    const stats = modelTests.reduce((acc, test) => {
        const cat = categoryByTestId[test.testId]
        if (!cat) return acc
        acc[cat] ??= { scored: 0, available: 0, count: 0 }
        acc[cat].scored += test.pointsScored ?? 0
        acc[cat].available += test.pointsAvailable ?? 0
        acc[cat].count += 1
        return acc
    }, {})

    const averages = Object.fromEntries(
        Object.entries(stats).map(([category, stat]) => [
            category,
            { avg: stat.available > 0 ? stat.scored / stat.available : 0, n: stat.count }
        ])
    )

    return { modelId: model.id, modelName: model.modelName, ...averages }
})

return result.map(json => ({ json }))
```

从技术上讲，表达式也能通过 `$('Node Name').all()` 跨项访问并内联 reduce，但遇到这种程度的关联、分组和嵌套聚合，硬塞进表达式只会变成一条难以阅读、无法调试的巨无霸单行式。此时应果断使用 Code 节点。

### 外部库

JS Code 节点可以从精选白名单中 `require` 外部库（如 lodash 等），而表达式不能。

**务必先排查是否存在原生节点。** n8n 内置的原生节点远比人们想象的丰富。用 Code 节点重复造原生节点的轮子是高频失误。下面两小节列出最典型的两个坑。

### 密码学操作：使用 Crypto 节点，而非 Code

HMAC、签名、哈希、加解密：**n8n 拥有原生 Crypto 节点（`n8n-nodes-base.crypto`）。** 直接使用它。它支持 SHA256、MD5、HMAC、加解密以及随机数生成，全程无需写一行 JavaScript。

```ts
// WRONG (recurring AI slip):
const crypto = require('crypto')
const hash = crypto.createHash('sha256').update(buf).digest('hex').slice(0, 12)

// RIGHT: configure the Crypto node with operation: 'hash', type: 'SHA256'
//   then read $('Hash').item.json.<output> downstream.
```

在 Code 里写 `require('crypto')` 是“误以为需要 Code 节点”最常见的假阳性案例之一。根本不需要，Crypto 节点已经覆盖。

#### 对二进制而非字符串做哈希

不要因为要对*二进制*（PDF、图像、文件缓冲区）算哈希就去用 Code 节点。Crypto 节点提供 `binaryPropertyName` 参数：指向二进制槽位键即可直接对缓冲区计算哈希，完全不需要在用户代码里调用 `this.helpers.getBinaryDataBuffer(...)`。

```ts
// WRONG (recurring AI slip with binary):
const crypto = require('crypto')
const buf = await this.helpers.getBinaryDataBuffer($itemIndex, 'data')
const hash = crypto.createHash('sha256').update(buf).digest('hex')

// RIGHT: Crypto node configured to hash binaryPropertyName='data', SHA256.
//   Then $('Crypto').item.json.<output> has the hash; chain a Set node for any field shaping.
```

唯一仍然需要用 Code 处理密码学的场景：Crypto 节点未暴露的非标准签名方案（如自定义 AWS 风格签名），且 `httpCustomAuth` 凭据也无法胜任。此类情况极少，务必明确给出理由。

### XML / SOAP / RSS 解析：使用 XML 节点，而非 Code

**n8n 拥有原生 XML 节点（`n8n-nodes-base.xml`）**，支持 parse 与 stringify 操作，可直接把 XML 转为 JSON。转完之后就是普通 JSON，后续字段提取、数组归一化（`Array.isArray(...) ? ... : ...`）和查找链接（`.find()`）全部可以交给带箭头函数表达式的 Edit Fields 完成。

```ts
// WRONG (recurring AI slip):
// XML node already parsed → another Code node to extract a few fields:
const entry = $('Parse XML').item.json.feed.entry
const firstEntry = Array.isArray(entry) ? entry[0] : entry
return { json: { title: firstEntry.title, url: firstEntry.link.find(link => link.type === 'pdf').href } }

// RIGHT: Edit Fields with arrow function expressions:
//   title:  ={{ (() => { const entry = $('Parse XML').item.json.feed.entry; return Array.isArray(entry) ? entry[0].title : entry.title; })() }}
//   pdfUrl: ={{ $('Parse XML').item.json.feed.entry.link.find(link => link.type === 'pdf')?.href }}
```

即便字段提取逻辑复杂到普通单行表达式写不下，下一站也是带单个多行箭头函数的 Edit Fields，而不是 Code 节点。详见 `references/ARROW_FUNCTIONS_IN_EDIT_FIELDS.md`。

### 这些正当场景的共性

正当用例关注的是**作用域**：全数据集、多数据源，或单条项工具鞭长莫及的有状态结构。不正当用例则是：用 Code 去做表达式就能做、或原生节点已经做好的事情。

快速自检问题：

- **“我能不能把这个 Code 节点的工作描述成‘拿到这一条 item 然后……’？”** 如果可以，说明选错了工具。
- **“有没有原生节点能做这件事？”** 先用 `search_nodes` 查一查。Crypto、XML、JSON 解析、日期运算（Luxon）、HTTP 调用、文件 I/O、正则匹配全部都有原生节点或表达式级支持。

## JavaScript Code 节点要点

两种运行模式：

- **Run Once for All Items（默认，推荐使用）：** 仅运行一次，通过 `$input.all()` 获取全部数据项。若需逐条处理，在内部写 `for (const item of $input.all())` 即可。这是标准写法，几乎总是你的最佳选择。
- **Run Once for Each Item：** 每条数据项运行一次，通过 `$input.first()`（或 `$input.item`）获取当前项。

常见写法：

```ts
// Run Once for All Items
const items = $input.all()
const totals = items.map(item => ({
  ...item.json,
  total: item.json.qty * item.json.price,
}))
return totals.map(json => ({ json }))
```

返回值必须是 `{ json: ... }`（或 `{ json: ..., binary: ... }`）对象的数组，而不能是裸 JSON。

关于二进制处理、错误模式以及 Code 节点特有的 Bug，参见 `references/JAVASCRIPT_PATTERNS.md`。

## 参考文件

| 文件 | 何时阅读 |
|---|---|
| `references/DECISION_TREE.md` | 当你手痒想上 Code 节点、想确认更简路径是否真的行不通时 |
| `references/ARROW_FUNCTIONS_IN_EDIT_FIELDS.md` | 转换逻辑需要多行但仍属于纯数据整形时 |
| `references/JAVASCRIPT_PATTERNS.md` | 确实需要 Code 节点且使用 JS 编写时 |

## 反模式

| 反模式 | 会导致什么问题 | 正确做法 |
|---|---|---|
| 用 Code 节点只为写 `return { x: $input.first().json.x.toUpperCase() }` | 为一条表达式耗费整个沙箱节点 | 改用 Edit Fields 表达式 |
| 用 Code 节点拼接邮件正文 HTML 字符串 | Email 节点的 body 字段本身就支持表达式 | 直接将表达式内联到 Email 节点 |
| 在 Code 节点里用 `new Date()` 格式化日期 | 远不如 Luxon 清晰可靠 | 在表达式中使用 Luxon，见 `n8n-expressions-official` |
| Set 节点 + Code 节点连用（Set 拼输入，Code 做转换） | 两个节点干了一个 Edit Fields 就能干完的活 | 合并为单个带箭头函数的 Edit Fields |
| 把凭据/令牌粘贴到 Code 节点代码里 | 与明文文本字段同等的泄露风险 | 使用凭据系统，而非 Code 节点 |
