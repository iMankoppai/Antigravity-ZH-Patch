---
name: errors-query
description: 在使用 SQL 查询 Better Stack 异常或错误模式数据（异常计数、趋势、首次/最近出现时间、受影响用户、原始堆栈跟踪）之前加载。包含查询错误/异常的完整说明。
---

# 查询异常（Errors 数据源）

## 查询的运行位置

Better Stack 在两处运行 SQL，两者均接受本技能所示写法，使用模板变量 `{{source}}`、`{{time}}`、`{{start_time}}` 和 `{{end_time}}`：

- **仪表板图表与图表告警**（`add_chart_to_dashboard`、`edit_chart`、`create_chart_alert`）：由仪表板负责解析变量。图表查询始终读取数据源的指标集合（metrics collection）。
- **即席查询**（`query`、`render_chart`）：传入 `source_id`、`source_type`（`logs`、`spans`、`metrics`、`web_events` 或 `exceptions`）、`start_time` 与 `end_time`（`now-3h`、`now-1d` 或 ISO 8601 时间戳），且不传 `table`；工具会为 `{{source}}` 构建数据源集合，并将 `{{time}}` 解析为适配该范围的时间桶。请先携带数据源 ID 调用对应数据类型的帮助工具（日志和链路追踪用 `query_help`，指标用 `metrics_query_help`，错误用 `errors_query_help`）确认语法，并添加 `LIMIT`。指标查询不读取 S3，因此 `query` 从不对其进行大小估算或切分。针对原始事件（`exceptions`、`logs`、`spans`、`web_events`）的查询与示例有一处不同：时间过滤必须使用 `dt >= {{start_time}} AND dt < {{end_time}}`，而非仪表板所用的 `{{time}} BETWEEN {{start_time}} AND {{end_time}}`——后者会丢弃范围首个不完整时间桶内的行，且 `query` 无法拆分它。在此前提下，列出最新行的模板（`ORDER BY dt DESC LIMIT n`，不含聚合、`GROUP BY`、`DISTINCT` 或子查询），或仅做聚合的模板（在 `GROUP BY` 列旁仅使用 `count()`、`countIf()`、`sum()`、`sumIf()`、`min()` 或 `max()`，不含 `HAVING`、`DISTINCT` 或子查询）且扫描行数不超过 300,000,000 行时，无论时间范围多宽都只需一次 `query` 调用：`query` 会自行按时间窗口分段读取、合并结果并说明读取进度。若执行其他任何跨度超过数小时的原始事件查询，或在超过数小时范围上调用 `render_chart`，请先用相同参数调用 `query_windows`：它会告知单次调用是否放得下，放不下时给出应分别传入 `start_time` 和 `end_time` 的时间窗口列表。

错误追踪分为两个数据平面：

- **发生记录（Occurrences）**（本技能覆盖）：ClickHouse——预聚合异常指标与原始异常事件
- **状态（State）**：分诊状态（已解决/未解决、修改人、修改时间）**仅**由 `errors` / `error` 返回，并仅通过 `update_error_state` 修改。绝不要从 SQL 推断状态。
- **问题单（Issues）**：关联到错误的 Linear/Jira 问题单由 `error` 列出；通过 `link_error_issue` / `create_error_issue` 关联或创建（经由团队的 Better Stack 集成，状态变更会自动在问题单上发表评论），通过 `unlink_error_issue` 解除关联。

## 异常指标（计数、趋势、首次/最近出现）

查询数据源的指标表（`source_type: 'metrics'`）。其 schema **对所有 Errors 数据源完全固定**——可直接查询，无需调用 `source_fields` 探测：

- **使用 `sum(exceptions_count)` 统计异常数。** `exceptions_count` 是普通的逐行 `UInt64` 列，表示该行中的异常数量。请用 `sum(...)` 聚合，**绝不要**用 `countMerge(...)`（它不是聚合状态列）。它自带作用域限定——在非异常行上为 `0`——因此**无需**加 `_row_type` 过滤条件来隔离异常。
- **绝不要用 `countMerge(events_count)` 统计异常。** `events_count` 会把*所有*行类型（span、日志、web 事件、异常）全部计入，还会重复计算 span 事件行与时长行，导致异常计数偏高。仅在明确希望同时统计全部行类型时才使用它。
- `pattern` — 保存错误分组哈希值的普通列，与 `errors` 返回以及 `error` 接受的哈希值一致。对其筛选即可将任意查询限定到单个错误分组
- `environment` — 普通列（`production`、`staging` 等）
- 聚合状态列（需使用对应 Merge 函数）：`uniqMerge(user_uniq)` 受影响用户数、`minMerge(seen_at_min)` / `maxMerge(seen_at_max)` 精确首次/最近出现时间、`anyLastMerge(type_last)` / `anyLastMerge(message_last)` / `anyLastMerge(call_site_file_last)` / `anyLastMerge(call_site_function_last)` 分组元数据

随时间变化的异常趋势：

```sql
SELECT {{time}} AS time,
  sum(exceptions_count) AS "Exceptions"
FROM {{source}}
WHERE {{time}} BETWEEN {{start_time}} AND {{end_time}}
GROUP BY time
ORDER BY time
```

带可读标签的按模式趋势（“按模式统计错误”）：表中没有普通 `message` 列——请按 `pattern`（稳定标识）分组，并用消息合并列标注序列，无需手动做哈希到消息的映射：

```sql
SELECT {{time}} AS time,
  anyLastMerge(message_last) AS series,
  sum(exceptions_count) AS "Errors"
FROM {{source}}
WHERE {{time}} BETWEEN {{start_time}} AND {{end_time}}
GROUP BY time, pattern
ORDER BY time
```

`series` 会在每个 `(time, pattern)` 分组上解析，从而使每个模式呈现为一条以其消息命名的曲线。如需附加异常类型前缀，可写：`concat(anyLastMerge(type_last), ': ', anyLastMerge(message_last)) AS series`。

单个错误模式的分组元数据与首次/最近出现时间——请传入覆盖数据源保留期的 `start_time`（例如 `now-30d`），否则 `first_seen` 会被截断在查询窗口内：

```sql
SELECT
  anyLastMerge(type_last) AS type,
  anyLastMerge(message_last) AS message,
  minMerge(seen_at_min) AS first_seen,
  maxMerge(seen_at_max) AS last_seen,
  sum(exceptions_count) AS occurrences,
  uniqMerge(user_uniq) AS users,
  groupUniqArray(environment) AS environments
FROM {{source}}
WHERE {{time}} BETWEEN {{start_time}} AND {{end_time}}
  AND pattern = '<hash>'
GROUP BY pattern
```

添加 `{{time}} AS time, ... GROUP BY time` 分桶即可按错误模式绘制上述任意指标的趋势。

## 原始异常事件（堆栈跟踪、载荷）

使用 `source_type: 'exceptions'` 调用 `query`。采用与日志相同的原始 JSON 方言：事件载荷位于 `raw` 列，通过 `JSONExtractCaseInsensitive(raw, ...)` 读取，过滤使用相同的 `pattern` 列，时间戳为 `dt`。请围绕已知发生时间（例如指标查询得出的 `maxMerge(seen_at_max)`）设置较窄的时间窗口——对原始异常执行全范围扫描非常缓慢。

异常趋势图表应基于指标集合（上述查询）构建。原始异常仅用于 `query` 下钻分析：查看堆栈跟踪、检查请求载荷、抽样事件。

## 相关技能

- `metrics-query` — 合并函数、模板变量以及通用指标方言；当编写超出上述标准查询之外的指标查询时加载
- `logs-query` — 原始异常事件所采用的原始 JSON 提取方言
