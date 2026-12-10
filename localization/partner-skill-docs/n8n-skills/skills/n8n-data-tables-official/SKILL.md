---
name: n8n-data-tables-official
description: 当使用 n8n 内置 Data Tables、设计表结构、执行行插入/更新/upsert、去重或查询时使用。触发词包括 "Data Table"、"data table"、`n8n-nodes-base.dataTable`、"dedup"、"idempotency"、"lookup"、"persistent state"、"store across executions"，或 n8n 内部的任何表结构设计讨论。
---

# n8n Data Tables

Data Tables 是 n8n **内置的表格化存储**：位于 n8n 实例内部的真实数据表，具备列、数据类型、数据行，并可通过 `dataTable` 节点及 Data Table MCP 工具执行 CRUD 操作。

适用于本地持久化状态：查找表、近期事件、按会话记录的清单、计数器、幂等性追踪，以及需要行级逻辑或外部可见性的去重状态（单纯的“这个值是否见过”去重请用 `Remove Duplicates` 节点）。适合中小规模数据量（数万行运行良好，百万级请使用真正的数据库）。

## 不可妥协的原则

1. **系统托管列 + 外部业务 ID。** 每张表自动自带三列：`id`（bigserial）、`createdAt`、`updatedAt`。切勿在 `create_data_table` 中声明它们（会报错或遮蔽系统列），插入时也不要写入它们。对于外部领域标识符（如 `arxivId`、`stripeCustomerId`、`requestId`），请另建独立列并以此作为去重与查找键。
2. **列仅支持基础类型，嵌套数据使用 `string` + `_object` 后缀。** Data Tables 不支持 JSON/object/array 列类型。存储嵌套数据（数组、已解析对象）时，请使用 `string` 列，写入时 `JSON.stringify(...)`，读取时 `JSON.parse(...)`。列名以 `_object` 结尾（例如 `keyInsights_object`）——该后缀即契约，提醒读取方需要反序列化。详见 `references/SCHEMA_DESIGN.md`。

## 强烈推荐的默认实践

- **不要在 Data Table 节点前加 Set 节点去改字段。** Data Table 节点每个列的表达式槽位与 Set 字段同样强大，前置 Set 节点做的全都是 Data Table 节点自己就能干的活。（即 `n8n-expressions-official` 中指出的 Set 节点反模式。）
- **列名沿用 n8n 的命名风格：camelCase。** 系统自动管理的列都是 camelCase（`createdAt`、`updatedAt`），自定义列保持一致（如 `arxivId`、`paperId`、`taxRate`）可读性更好。同一查询中混用大小写风格（`createdAt >= ... AND arxiv_id eq ...`）看起来就像拼写错误。字符串化对象列仍保留 `_object` 后缀（`keyInsights_object`），该下划线是契约标记而非命名风格问题。
<!-- TEMPORARY: 当 Data Tables 节点的 UI 显示怪癖修复后移除 -->
- **创建或更新后，通过 `get_workflow_details` 核对 `columns` 参数。** UI 在手动映射模式下存在显示怪癖（提示 “Currently no items exist”，但实际数据并未丢失）。核对工作流 JSON 可确认映射已持久化。
- **数据结构确实具备父子关系时再采用关系型设计。** 对于真正的父子数据（论文 → 摘要、客户 → 订单），通过 `id` 引用父记录、使用清晰的列名（`paperId`、`customerId`），并在工作流逻辑中维护引用完整性。对于扁平场景（去重、查找、审计）切勿强套关系模型。
- **存储格式不等于接口格式。** 从子工作流返回数据*之前*，请先解析 `_object` 字段。调用方绝不应收到还要自己 `JSON.parse` 的字符串化外壳。详见 `references/SCHEMA_DESIGN.md` 中的“Storage format ≠ interface format”。

## 默认系统列

无论你是否声明，每张 Data Table 都包含以下三列：

| 列名 | 类型 | 行为 |
|---|---|---|
| `id` | bigserial / number | 自增主键。n8n 在插入时自动分配，不可手动写入，并在插入响应中返回。 |
| `createdAt` | timestamp | 插入时自动填充。 |
| `updatedAt` | timestamp | 每次更新时自动刷新。 |

实践要点：

- **不要在 `create_data_table` 中声明它们**，它们已内置存在。
- **直接在查询中复用它们**，无需另建时间戳列。“今日创建”：`createdAt >= '<today ISO>'`。“上次同步后更新”：`updatedAt >= $('Last Sync').item.json.timestamp`。
- **不要将其当作跨系统标识符。** 自增 `id` 是内部键，重建表或迁移实例时会重置。跨系统领域标识请使用自定义列。

## 必要时的关系型设计

Data Tables 不会强制执行外键约束，但当数据天然呈父子结构时，依然可以跨表建模。代价是：引用完整性需由你自己而非 n8n 保障。

- **通过 `id` 引用父行。** 子表在独立列中保存父行的 `id`。
- **在列名中清晰体现引用关系。** `paperId`、`customerId`、`eventId` 一目了然。
- **在工作流逻辑中维护完整性。** 插入子行前先查询父行是否存在；删除父行前决定如何处理子行（删除、留作孤儿或归档），n8n 不会自动级联删除。
- **警惕悬空引用。** 指向已删父行的子记录是隐蔽 Bug，可采用软删除或定期清理工作流。

如果涉及复杂关系结构（3 张以上表关联查询、事务性写入），请改用真正的 SQL 数据库。

## 操作选型：何时用哪个

| 操作 | 适用场景 |
|---|---|
| `insert` | 始终新增。写入新行并由 n8n 分配 `id`。 |
| `upsert` | “不存在则新增，存在则更新”。需要指定 `matchType` 与过滤条件判断是否存在。 |
| `update` | “修改匹配过滤条件的行”。无匹配时不执行插入。 |
| `get` | 拉取匹配过滤条件的行（返回 0 条或多条）。支持 `orderBy`、`limit`、`returnAll`。 |
| `deleteRows` | 删除匹配过滤条件的行。 |
| `rowExists` / `rowNotExists` | 针对输入数据项执行布尔式存在检查，常用于去重分支。 |

完整操作说明（过滤语法、matchType、排序模式）见 `references/OPERATIONS.md`。

<!-- TEMPORARY: 当 Data Tables 节点的 UI 显示怪癖修复后移除 -->
## “Currently no items exist” UI 显示怪癖

当 SDK 保存手动映射模式的列配置（`mappingMode: 'defineBelow'`）时，n8n UI 的 “Values to insert” 面板可能会显示为空（“Currently no items exist”），尽管运行时持久化完全正常。如果用户反馈 Insert 节点“看起来坏了”或“没有字段”，请告知他们：这只是 UI 渲染问题，点击 columns 参数旁的刷新（reload）按钮即可重新加载表结构并显示所有映射。不会丢失任何数据，随时操作都安全。

<!-- TEMPORARY: SDK 保存的 defineBelow 列映射在 n8n UI 中可能渲染为 "Currently no items exist"，直至用户点击 columns 参数上的 reload 按钮。运行时持久化不受影响。待 n8n 在加载工作流时自动刷新 schema 后移除本节。 -->

## 常见模式

### 按外部 ID 去重

对于单纯的“这个值以前是否见过”去重，默认使用 `Remove Duplicates` 节点（“items seen in previous executions” 模式）：单节点自带内部存储，无需维护表结构。只有当去重状态确实需要存放在真实数据表中时，才选用 Data Tables：

- **需要查询或审计去重状态。** 看板展示、审计追踪、“过去一周我们处理了什么？”
- **命中后需执行行级逻辑。** 按类别设 TTL（“类别 A 30 天过期、类别 B 7 天过期”）、基于已存状态决定是否重处理、按状态列走分支。
- **需要按租户或按用户隔离命名空间**，超出 `Remove Duplicates` 历史存储的表达能力。

满足上述条件时的典型流程：

```
[Source: { arxivId, ... }]
   ↓
[Data Table Get: filter arxivId eq $json.arxivId, limit 1]
   ↓
[IF: result has items?]
   ├── Yes → [Skip, or apply row-level logic from the stored row]
   └── No  → [Process] → [Data Table Insert: { arxivId, ...rest }]
```

完整去重模式（upsert、rowNotExists、Get+IF、幂等键）见 `references/DEDUP_PATTERNS.md`。

### 查找表

稳定的参考数据（国家 → 税率、套餐 → 功能开关）。通过 n8n UI 维护，工作流在运行时按需查询：

```
[Data Table Get: filter country eq $json.country, limit 1]
   ↓
[Use the looked-up row's taxRate, etc.]
```

### 近期事件 / 审计日志

只追加写入，事后查询：

```
[Workflow event] → [Data Table Insert: { userId, eventType, payloadSummary }]
```

借助内置 `createdAt`，查询“过去一小时内的近期事件”无需自定义时间戳列。

## 参考文件

| 文件 | 何时阅读 |
|---|---|
| `references/SCHEMA_DESIGN.md` | 设计列与类型、无外键关系模式、映射模式（`defineBelow` vs `autoMapInputData`）、何时不该使用 Data Tables |
| `references/OPERATIONS.md` | 操作接口（insert/upsert/update/get/delete/rowExists）、过滤语法、matchType、orderBy |
| `references/DEDUP_PATTERNS.md` | 幂等键、RemoveDuplicates 节点 vs Data Table 去重、先查后插 vs upsert |

关于表达式规范（`$json` vs `$('Node Name').item.json`、Set 节点反模式），参阅 `n8n-expressions-official`。关于 Merge 汇合与同形分支，参阅 `n8n-node-configuration-official` 的 `references/MERGE_NODE.md`。

## 反模式

| 反模式 | 会导致什么问题 | 正确做法 |
|---|---|---|
| 在 Insert 前放一个 Set 节点“整理输入结构” | 纯粹多余的节点（典型 Set 反模式），新增列时字段结构还容易漂移 | 直接在 Insert 节点的各列槽位写表达式映射，或重命名上游字段启用自动映射 |
| 在 `create_data_table` 中声明 `id`、`createdAt`、`updatedAt` | 报错，或用不会自动更新的用户列遮蔽系统列 | 不要声明它们，系统已自动提供 |
| 把应用核心关键数据存进 Data Tables | 一旦 n8n 故障，你将失去数据访问 | 不可丢失的数据务必使用真正的数据库 |
| 把跨应用权威数据源（system-of-record）建在 Data Tables | 难以供 n8n 外部消费者共享，查询能力受限 | 使用真正的数据库 |
| 将自增 `id` 当作跨实例稳定标识符 | 重建表即重置，无法迁移 | 使用独立领域 ID 列（`arxivId`、`requestId`）做跨系统引用 |
| 假设存在外键级联删除 | n8n 不会级联，删除父行会留下大量孤儿子行 | 采用软删除，或运行清理工作流维护引用完整性 |
| 中间节点已清空 json 却继续引用紧邻前序节点 | Insert 会悄悄把“本应存在”的字段写成 NULL | 按节点名引用稳定的上游节点，或使用 NoOp/Merge 汇合锚点（见 `n8n-expressions-official` 与 `n8n-node-configuration-official` `references/MERGE_NODE.md`） |
| 遇到 “Currently no items exist” 时在手动映射前加 Set 节点试图修复 | 毫无用处，那只是 UI 显示怪癖，反而白加了一个无用 Set 节点 | 用 `get_workflow_details` 确认 `columns.value` 里映射齐全（运行时没问题），并告知用户点击 columns 参数上的 reload 按钮刷新 UI |

## 发布前核验

创建或更新使用 Data Tables 的工作流后：

1. `validate_workflow` 校验通过。
2. 调用 `get_workflow_details` 检查每个 Data Table 节点的 `columns`，确认 `value` 以及（手动模式下）`schema` 均已填充。
3. 使用固定测试数据（pinned data）运行 `test_workflow`，确认插入响应中包含 `id`、`createdAt`、`updatedAt`。
4. 通过 UI 或紧接的 Get 查询核对 Data Table 实际写入内容，确保没有任何列被静默写成了 NULL。

首次接线新的 Insert 节点时，第 4 步尤为关键——上下文被中间节点清空 + 手动映射 + UI 显示怪癖叠加时，极易悄悄写入 NULL 列。
