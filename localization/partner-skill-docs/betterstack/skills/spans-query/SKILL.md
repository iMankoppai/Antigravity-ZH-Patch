---
name: spans-query
description: 在编写任何 Better Stack Span/链路追踪 SQL 查询之前必须加载。包含 Span 查询所需的必备语法——未遵循将导致查询失败。
---

# Span 查询构建指南

## 查询的运行位置

这类查询读取原始事件，因此通过 `query` 和 `render_chart` 即席运行；仪表板图表仅读取指标集合（在仪表板展示日志量与 Span 量请见 `dashboard-builder`）。请按本技能示例使用 `{{source}}`、`{{time}}`、`{{start_time}}` 和 `{{end_time}}` 编写查询，并传入 `source_id`、`source_type`（`logs`、`spans` 或 `web_events`）、`start_time` 与 `end_time`（`now-3h`、`now-1d` 或 ISO 8601 时间戳），不传 `table`；工具会自动为 `{{source}}` 装配数据源集合，并将 `{{time}}` 解析为适配时间跨度的分桶。相比示例有一处改动：时间过滤必须使用 `dt >= {{start_time}} AND dt < {{end_time}}`，而非仪表板形式的 `{{time}} BETWEEN {{start_time}} AND {{end_time}}`——后者会漏掉范围首个不完整时间桶的行，且 `query` 无法自动拆分它。编写前先携带数据源 ID 调用 `query_help` 核对语法，并添加 `LIMIT`。符合以下两类模板之一且总行数不超过 300,000,000 行时，无论时间范围多宽都只需一次 `query` 调用（`query` 会自行按时间窗口分段读取、合并结果并告知读取进度）：一是列出最新行（`ORDER BY dt DESC LIMIT n`，无聚合、`GROUP BY`、`DISTINCT` 或子查询），二是纯聚合（`GROUP BY` 列旁仅使用 `count()`、`countIf()`、`sum()`、`sumIf()`、`min()` 或 `max()`，无 `HAVING`、`DISTINCT` 或子查询）。执行其他跨度超过数小时的查询，或在超过数小时范围上调用 `render_chart` 之前，请先用相同参数调用 `query_windows`：它会告知单次调用能否装下，否则给出依次传入 `start_time` 和 `end_time` 的时间窗口。

## 快速参考

| 需求         | 写法                                                                                                                    |
| ------------ | ----------------------------------------------------------------------------------------------------------------------- |
| 数据源       | `FROM {{source}}`                                                                                                       |
| 时间过滤     | `WHERE {{time}} BETWEEN {{start_time}} AND {{end_time}}`                                                                |
| 时间分桶     | `{{time}} AS time`                                                                                                      |
| 按服务过滤   | `<service expression> = 'service-name'`                                                                                 |
| 按服务分组   | `<service expression> AS series`                                                                                        |
| 提取字段     | `JSONExtract(raw, 'span', 'field', 'Nullable(String)')`                                                                 |
| Trace ID     | `JSONExtractString(raw, 'span', 'trace_id')`                                                                            |
| Span ID      | `JSONExtractString(raw, 'span', 'span_id')`                                                                             |
| 耗时（纳秒） | `JSONExtract(raw, 'span', 'end_time_unix_nano', 'UInt64') - JSONExtract(raw, 'span', 'start_time_unix_nano', 'UInt64')` |

## 关键规则

### 1. Span 数据存放在 `raw` 列（JSON 格式）

Span 遵循 OpenTelemetry 格式。所有 span 字段嵌套在 `raw.span` 下，资源字段嵌套在 `raw.resource` 下。

枚举值以小写短名称存储，而非 proto 常量：`kind` 为 `server` / `client` / `internal` / `producer` / `consumer`（绝不是 `SPAN_KIND_SERVER`），`status.code` 为 `ok` / `error` / `unset`。

```sql
-- Span fields (under "span" key)
JSONExtract(raw, 'span', 'trace_id', 'Nullable(String)') AS trace_id
JSONExtract(raw, 'span', 'span_id', 'Nullable(String)') AS span_id
JSONExtract(raw, 'span', 'parent_span_id', 'Nullable(String)') AS parent_span_id
JSONExtract(raw, 'span', 'name', 'Nullable(String)') AS span_name
JSONExtract(raw, 'span', 'kind', 'Nullable(String)') AS span_kind
JSONExtract(raw, 'span', 'root', 'Nullable(Boolean)') AS is_root

-- Duration (nanoseconds) - calculate from start/end
JSONExtract(raw, 'span', 'end_time_unix_nano', 'UInt64')
  - JSONExtract(raw, 'span', 'start_time_unix_nano', 'UInt64') AS duration_ns

-- Duration in milliseconds
(JSONExtract(raw, 'span', 'end_time_unix_nano', 'UInt64')
  - JSONExtract(raw, 'span', 'start_time_unix_nano', 'UInt64')) / 1000000 AS duration_ms

-- Status
JSONExtract(raw, 'span', 'status', 'code', 'Nullable(String)') AS status_code
```

### 2. Span 属性（位于 `span.attributes` 下）

```sql
-- HTTP status
JSONExtract(raw, 'span', 'attributes', 'http.status_code', 'Nullable(Int64)') AS http_status
-- Or newer convention:
JSONExtract(raw, 'span', 'attributes', 'http.response.status_code', 'Nullable(Int64)') AS http_status

-- gRPC status
JSONExtract(raw, 'span', 'attributes', 'rpc.grpc.status_code', 'Nullable(Int64)') AS grpc_status

-- Database system
JSONExtractString(raw, 'span', 'attributes', 'db.system') AS db_type

-- Server address/port
JSONExtractString(raw, 'span', 'attributes', 'server.address') AS server_address
```

### 3. 资源属性（位于 `resource.attributes` 下）

```sql
-- Service name (try both)
JSONExtractString(raw, 'resource', 'attributes', '_service') AS service
JSONExtractString(raw, 'resource', 'attributes', 'service.name') AS service

-- Host
JSONExtractString(raw, 'resource', 'attributes', '_host') AS host

-- Kubernetes
JSONExtractString(raw, 'resource', 'attributes', 'k8s.namespace.name') AS namespace
JSONExtractString(raw, 'resource', 'attributes', 'k8s.pod.name') AS pod
```

**重要提示：** 按服务过滤或分组时，请原样复制 `source` 返回的**服务名表达式**；绝不要猜测服务字段路径。

### 4. 使用模板变量

- `{{source}}` — 表名（切勿硬编码）
- `{{time}}` — 时间分桶列（不要用 `dt`）
- `{{start_time}}`、`{{end_time}}` — 时间范围边界

不存在服务模板变量：请使用 `source` 返回的服务名表达式按服务过滤或分组。

### 5. 错误判定

满足以下任意一条条件即判定该 span 为错误：

```sql
JSONExtract(raw, 'span', 'status', 'code', 'Nullable(String)') = 'error'
OR JSONExtract(raw, 'span', 'attributes', 'http.status_code', 'Nullable(Int64)') >= 400
OR JSONExtract(raw, 'span', 'attributes', 'http.response.status_code', 'Nullable(Int64)') >= 400
OR JSONExtract(raw, 'span', 'attributes', 'rpc.grpc.status_code', 'Nullable(Int64)') > 0
```

### 6. 仅使用标准聚合函数

请使用 `COUNT`、`AVG`、`SUM`——不要使用 `avgMerge`、`countMerge`（那些仅用于预聚合指标）。

### 7. 使用描述性列别名

列别名会直接成为图表图例标签，请使用清晰具描述性的名称。

### 8. 精确点查：添加 `raw LIKE` 预过滤

按单个特定 ID（`trace_id`、`span_id`、session ID）过滤时，在 JSON 提取之前加上子串预过滤：

```sql
AND raw LIKE '%YOUR_TRACE_ID%'
AND JSONExtractString(raw, 'span', 'trace_id') = 'YOUR_TRACE_ID'
```

廉价的 `LIKE` 扫描可以先过滤掉不匹配的行、省去 JSON 解析开销；同时保留精确相等条件作为权威过滤。`LIKE` 区分大小写——请原样使用 ID。

## 示例

**随时间变化的 Span 计数：**

```sql
SELECT {{time}} AS time, COUNT(*) AS "Span count"
FROM {{source}}
WHERE {{time}} BETWEEN {{start_time}} AND {{end_time}}
GROUP BY time
ORDER BY time
```

**按服务统计 Span 计数** — `series` 使用 `source` 返回的服务名表达式：

```sql
SELECT {{time}} AS time, JSONExtractCaseInsensitive(raw, 'service', 'Nullable(String)') AS series, COUNT(*) AS "Span count"
FROM {{source}}
WHERE {{time}} BETWEEN {{start_time}} AND {{end_time}}
GROUP BY time, series
ORDER BY time
```

**错误率（仅根 Span）：**

```sql
SELECT
  {{time}} AS time,
  countIf(
    JSONExtract(raw, 'span', 'root', 'Nullable(Boolean)') = true AND (
      JSONExtract(raw, 'span', 'status', 'code', 'Nullable(String)') = 'error'
      OR JSONExtract(raw, 'span', 'attributes', 'http.status_code', 'Nullable(Int64)') >= 400
      OR JSONExtract(raw, 'span', 'attributes', 'http.response.status_code', 'Nullable(Int64)') >= 400
    )
  ) / countIf(JSONExtract(raw, 'span', 'root', 'Nullable(Boolean)') = true) AS "Error rate"
FROM {{source}}
WHERE {{time}} BETWEEN {{start_time}} AND {{end_time}}
GROUP BY time
ORDER BY time
```

**按 Span 名称统计平均耗时（最慢 Top 10）：**

```sql
SELECT
  JSONExtract(raw, 'span', 'name', 'Nullable(String)') AS span_name,
  AVG(
    (JSONExtract(raw, 'span', 'end_time_unix_nano', 'UInt64')
     - JSONExtract(raw, 'span', 'start_time_unix_nano', 'UInt64')) / 1000000
  ) AS "Avg duration (ms)",
  COUNT(*) AS "Count"
FROM {{source}}
WHERE {{time}} BETWEEN {{start_time}} AND {{end_time}}
GROUP BY span_name
ORDER BY "Avg duration (ms)" DESC
LIMIT 10
```

**随时间变化的 P95 延迟（根 Span）：**

```sql
SELECT
  {{time}} AS time,
  quantile(0.95)(
    (JSONExtract(raw, 'span', 'end_time_unix_nano', 'UInt64')
     - JSONExtract(raw, 'span', 'start_time_unix_nano', 'UInt64')) / 1000000
  ) AS "P95 latency (ms)"
FROM {{source}}
WHERE {{time}} BETWEEN {{start_time}} AND {{end_time}}
  AND JSONExtract(raw, 'span', 'root', 'Nullable(Boolean)') = true
GROUP BY time
ORDER BY time
```

**查找某条 Trace 的全部 Span：**

```sql
SELECT
  JSONExtract(raw, 'span', 'name', 'Nullable(String)') AS span_name,
  JSONExtract(raw, 'span', 'span_id', 'Nullable(String)') AS span_id,
  JSONExtract(raw, 'span', 'parent_span_id', 'Nullable(String)') AS parent_span_id,
  (JSONExtract(raw, 'span', 'end_time_unix_nano', 'UInt64')
   - JSONExtract(raw, 'span', 'start_time_unix_nano', 'UInt64')) / 1000000 AS duration_ms,
  JSONExtract(raw, 'span', 'status', 'code', 'Nullable(String)') AS status
FROM {{source}}
WHERE {{time}} BETWEEN {{start_time}} AND {{end_time}}
  AND raw LIKE '%YOUR_TRACE_ID%'
  AND JSONExtractString(raw, 'span', 'trace_id') = 'YOUR_TRACE_ID'
ORDER BY dt, _insert_index
```

**慢数据库查询：**

```sql
SELECT
  JSONExtract(raw, 'span', 'name', 'Nullable(String)') AS operation,
  JSONExtractString(raw, 'span', 'attributes', 'db.system') AS db_type,
  (JSONExtract(raw, 'span', 'end_time_unix_nano', 'UInt64')
   - JSONExtract(raw, 'span', 'start_time_unix_nano', 'UInt64')) / 1000000 AS duration_ms
FROM {{source}}
WHERE {{time}} BETWEEN {{start_time}} AND {{end_time}}
  AND JSONExtractString(raw, 'span', 'attributes', 'db.system') != ''
ORDER BY duration_ms DESC
LIMIT 20
```

## 常见错误

| 错误                                    | 正确做法                                                          |
| --------------------------------------- | ----------------------------------------------------------------- |
| `JSONExtract(raw, 'trace_id', ...)`     | `JSONExtract(raw, 'span', 'trace_id', ...)`                       |
| `JSONExtract(raw, 'service.name', ...)` | `JSONExtract(raw, 'resource', 'attributes', 'service.name', ...)` |
| `{{_service}}` 或猜测字段名             | 使用 `source` 返回的服务名表达式                                  |
| `duration` 列                           | 自行计算：`end_time_unix_nano - start_time_unix_nano`             |
| `WHERE dt BETWEEN`                      | `WHERE dt >= {{start_time}} AND dt < {{end_time}}`                |
| `'String'` 类型                         | `'Nullable(String)'`——防止字段缺失时报错                          |
| ID 精确过滤未加预过滤                   | 在提取前加 `raw LIKE '%<id>%'`（见规则 8）                        |
| 对 span 使用 `avgMerge(...)`            | 使用 `AVG(...)`——span 未经预聚合                                  |
| 对原始 span 数据写 `SELECT *`           | 明确选择列：`dt, _insert_index, raw`                              |
| `kind = 'SPAN_KIND_SERVER'`             | 使用小写短名称：`kind = 'server'`、`status.code = 'error'`        |
