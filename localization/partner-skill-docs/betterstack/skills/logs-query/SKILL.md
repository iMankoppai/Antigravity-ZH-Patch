---
name: logs-query
description: 在编写任何 Better Stack 日志或 Web 事件 SQL 查询之前必须加载。包含原始事件查询所需的必备语法——未遵循将导致查询失败。兼容 Explore。当用户询问原始事件查询写法时也应加载。
---

# 日志查询构建指南

## 查询的运行位置

这类查询读取原始事件，因此通过 `query` 和 `render_chart` 即席运行；仪表板图表只读取指标集合（在仪表板中展示日志量与 Span 量请见 `dashboard-builder`）。请按本技能示例使用 `{{source}}`、`{{time}}`、`{{start_time}}` 和 `{{end_time}}` 编写查询，并传入 `source_id`、`source_type`（`logs`、`spans` 或 `web_events`）、`start_time` 与 `end_time`（`now-3h`、`now-1d` 或 ISO 8601 时间戳），不传 `table`；工具会自动为 `{{source}}` 装配数据源集合，并将 `{{time}}` 解析为适配该时间跨度的分桶。相比示例有一处改动：时间过滤必须使用 `dt >= {{start_time}} AND dt < {{end_time}}`，而不要用仪表板形式的 `{{time}} BETWEEN {{start_time}} AND {{end_time}}`——后者会漏掉范围首个不完整时间桶的行，且 `query` 无法自动切分它。编写前先携带数据源 ID 调用 `query_help` 核对语法，并加上 `LIMIT`。符合以下两类模板之一且总扫描不超过 300,000,000 行时，无论时间范围多宽都只需一次 `query` 调用（`query` 会自行按时间窗口分段读取、合并结果并告知进度）：一是列出最新行（`ORDER BY dt DESC LIMIT n`，无聚合、`GROUP BY`、`DISTINCT` 或子查询），二是纯聚合（`GROUP BY` 列旁仅含 `count()`、`countIf()`、`sum()`、`sumIf()`、`min()` 或 `max()`，无 `HAVING`、`DISTINCT` 或子查询）。执行其他跨度超过数小时的查询，或在超过数小时范围上调用 `render_chart` 之前，请先用相同参数调用 `query_windows`：它会告知单次调用能否容纳，若不能则给出应依次传入 `start_time` 和 `end_time` 的时间窗口。

## 快速参考

| 需求           | 写法                                                                     |
| -------------- | ------------------------------------------------------------------------ |
| 数据源         | `FROM {{source}}`                                                        |
| 时间过滤       | `WHERE {{time}} BETWEEN {{start_time}} AND {{end_time}}`                 |
| 时间分桶       | `{{time}} AS time`                                                       |
| 按服务过滤     | `<service expression> = 'service-name'`                                  |
| 按服务分组     | `<service expression> AS series`                                         |
| 提取字段       | `JSONExtractCaseInsensitive(raw, 'field', 'Nullable(String)')`           |
| 提取嵌套字段   | `JSONExtractCaseInsensitive(raw, 'parent', 'child', 'Nullable(String)')` |
| 关键词搜索     | `positionCaseInsensitive(field, 'keyword') > 0`                          |

## 关键规则

### 1. 日志数据存放在 `raw` 列（JSON 格式）

```sql
-- Always use JSONExtractCaseInsensitive with Nullable types
JSONExtractCaseInsensitive(raw, 'level', 'Nullable(String)') AS log_level
JSONExtractCaseInsensitive(raw, 'metadata', 'user_id', 'Nullable(Int32)') AS user_id

-- Fields with dots in name: use single string (NOT separate args)
JSONExtractCaseInsensitive(raw, 'field.with.dots', 'Nullable(String)')
```

`source_fields` 返回的字段列表展示的是嵌套在 `raw` 中的字段路径——务必通过 `JSONExtractCaseInsensitive(raw, 'nginx', 'agent', 'Nullable(String)')` 访问，切勿写 `SELECT nginx.agent FROM {{source}}`。

### 2. 使用模板变量

- `{{source}}` — 表名（切勿硬编码）
- `{{time}}` — 时间分桶列（不要用 `dt`）
- `{{start_time}}`、`{{end_time}}` — 时间范围边界

### 按服务过滤与分组

`source` 会返回该数据源的**服务名表达式**（一段 `JSONExtractCaseInsensitive(...)` 或 `COALESCE(...)` 片段）——直接原样复制到 SELECT / WHERE / GROUP BY 中。如果某个服务在返回结果中单独标注了 `field:`，则改从该路径提取；绝不要凭空猜测服务字段路径。

### 3. 仅使用标准聚合函数

请使用 `COUNT`、`AVG`、`SUM`——不要使用 `avgMerge`、`countMerge`（那些仅用于预聚合指标）。

### 4. 使用描述性列别名

列别名会直接成为图表图例标签。请使用具备描述性的名称，避免泛泛的 `value`。

```sql
-- BAD: Legend shows "value"
SELECT {{time}} AS time, COUNT(*) AS value FROM ...

-- GOOD: Legend shows "Error count"
SELECT {{time}} AS time, COUNT(*) AS "Error count" FROM ...
```

### 5. 精确点查：添加 `raw LIKE` 预过滤

当按某个特定 ID（如 session ID、trace_id、request ID、user ID）筛选时，在 JSON 提取之前添加一层子串预过滤：

```sql
AND raw LIKE '%YOUR_SESSION_ID%'
AND JSONExtractCaseInsensitive(raw, 'session_id', 'Nullable(String)') = 'YOUR_SESSION_ID'
```

廉价的 `LIKE` 扫描可以先跳过不可能匹配的行，避免不必要的 JSON 解析；同时保留精确相等条件作为最终权威过滤。注意 `LIKE` 区分大小写——请原样传入 ID。

## 示例

**单序列时间序列：**

```sql
SELECT {{time}} AS time, COUNT(*) AS "Log count"
FROM {{source}}
WHERE {{time}} BETWEEN {{start_time}} AND {{end_time}}
GROUP BY time
ORDER BY time
```

**多序列时间序列（按服务）** — `series` 使用 `source` 返回的服务名表达式：

```sql
SELECT {{time}} AS time, JSONExtractCaseInsensitive(raw, 'service', 'Nullable(String)') AS series, COUNT(*) AS "Log count"
FROM {{source}}
WHERE {{time}} BETWEEN {{start_time}} AND {{end_time}}
GROUP BY time, series
ORDER BY time
```

**多序列时间序列（按日志级别）：**

```sql
SELECT
  {{time}} AS time,
  JSONExtractCaseInsensitive(raw, 'level', 'Nullable(String)') AS series,
  COUNT(*) AS "Log count"
FROM {{source}}
WHERE {{time}} BETWEEN {{start_time}} AND {{end_time}}
GROUP BY time, series
ORDER BY time
```

**错误率：**

```sql
SELECT
  {{time}} AS time,
  countIf(JSONExtractCaseInsensitive(raw, 'level', 'Nullable(String)') = 'ERROR') / COUNT(*) AS "Error rate"
FROM {{source}}
WHERE {{time}} BETWEEN {{start_time}} AND {{end_time}}
GROUP BY time
ORDER BY time
```

**关键词搜索：**

```sql
SELECT {{time}} AS time, JSONExtractCaseInsensitive(raw, 'message', 'Nullable(String)') AS message
FROM {{source}}
WHERE {{time}} BETWEEN {{start_time}} AND {{end_time}}
  AND positionCaseInsensitive(JSONExtractCaseInsensitive(raw, 'message', 'Nullable(String)'), 'timeout') > 0
ORDER BY time DESC
LIMIT 100
```

**地图（按 IP 地理分布）— 用于 `map_chart`：** 用 `location()` 包裹数据源的 IP 字段（或任意城市/国家/机场字符串），按其分组且不包含 `time` 列——加载 `map-hierarchy-charts` 技能获取查询结构与设置。

## 常见错误

| 错误                         | 正确做法                                                  |
| ---------------------------- | --------------------------------------------------------- |
| `{{_service}}`               | 已移除——改用 `source` 返回的表达式                        |
| 猜测服务字段路径             | 原样复制 `source` 返回的服务名表达式                      |
| `WHERE dt BETWEEN`           | `WHERE dt >= {{start_time}} AND dt < {{end_time}}`        |
| `raw.level` 或直接 `level`   | `JSONExtractCaseInsensitive(raw, 'level', ...)`           |
| `'String'` 类型              | `'Nullable(String)'`                                      |
| 嵌套字段写 `'parent.child'`  | 将 `'parent', 'child'` 作为独立参数传入                   |
| 对日志使用 `avgMerge(...)`   | 使用 `AVG(...)`——日志未经预聚合                           |
| 图表查询中使用 `AS value`    | 使用描述性别名：`AS "Log count"`                          |
| ID 精确查询未加预过滤        | 在提取前加上 `raw LIKE '%<id>%'`（见规则 5）              |

## Web 事件（浏览器/RUM）

Web 事件是由 Better Stack JS 标签在 Errors 数据源（Applications）上采集的浏览器事件：页面浏览/导航、Web Vitals 以及用户/会话上下文。它们的存储和查询方式与日志完全一致——均以原始 JSON 行存放在 `raw` 列中，并使用相同的模板变量。

- 在 `query` 中使用 `source_type: web_events`（并通过 `source_fields` 探测字段——切勿猜测字段路径）。
- 事件载荷为嵌套 JSON，例如页面 URL 位于 `payload.meta.url`（路径位于 `payload.meta.path`）：`JSONExtractCaseInsensitive(raw, 'payload', 'meta', 'path', 'Nullable(String)')`。

## 数据量检查

如需在不加任何 `WHERE` 过滤的情况下检查各类型行（`log`、`span`、`web_event`、`exception`）的数据量，请始终使用指标查询而非扫描原始事件——加载 `metrics-query` 技能并使用其按行类型统计的计数列（`sum(logs_count)`、`sum(spans_count)`、`sum(web_events_count)`、`sum(exceptions_count)`）。
