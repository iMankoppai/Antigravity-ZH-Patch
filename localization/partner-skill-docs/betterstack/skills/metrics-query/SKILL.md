---
name: metrics-query
description: 在编写任何 Better Stack 指标 SQL 查询之前必须加载。包含 Better Stack 预聚合指标方言（Merge 函数、模板变量、存储布局、查询悄悄混合序列的陷阱）——不了解这些规则将导致查询报错或返回错误数值。当用户询问指标查询写法时也应加载。
---

# 指标查询指南

指标表存放的是预聚合的 ClickHouse 状态列。以下内容涵盖了常规 ClickHouse 知识无法告诉你的平台专有规则；其余部分均为标准 SQL。

## 查询的运行位置

Better Stack 在两处运行 SQL，两者均接受本技能所示写法，使用模板变量 `{{source}}`、`{{time}}`、`{{start_time}}` 和 `{{end_time}}`：

- **仪表板图表与图表告警**（`add_chart_to_dashboard`、`edit_chart`、`create_chart_alert`）：由仪表板解析变量。图表查询始终读取数据源的指标集合。
- **即席查询**（`query`、`render_chart`）：传入 `source_id`、`source_type`（`logs`、`spans`、`metrics`、`web_events` 或 `exceptions`）、`start_time` 与 `end_time`（`now-3h`、`now-1d` 或 ISO 8601 时间戳），且不传 `table`；工具会为 `{{source}}` 装配数据源集合，并将 `{{time}}` 解析为适配范围的时间桶。请先携带数据源 ID 调用对应数据类型的帮助工具（日志与链路追踪用 `query_help`，指标用 `metrics_query_help`，错误用 `errors_query_help`）确认语法，并添加 `LIMIT`。指标查询不读取 S3，因此 `query` 从不对其进行大小估算或拆分。原始事件查询（`exceptions`、`logs`、`spans`、`web_events`）与示例有一处差异：时间过滤需使用 `dt >= {{start_time}} AND dt < {{end_time}}`，而非仪表板的 `{{time}} BETWEEN {{start_time}} AND {{end_time}}`（后者会丢弃范围首个不完整时间桶的行，且 `query` 无法拆分它）。满足该条件时，列出最新行的模板（`ORDER BY dt DESC LIMIT n`，无聚合、`GROUP BY`、`DISTINCT` 或子查询），或纯聚合模板（`GROUP BY` 列旁仅用 `count()`、`countIf()`、`sum()`、`sumIf()`、`min()` 或 `max()`，无 `HAVING`、`DISTINCT` 或子查询）在不超过 300,000,000 行时，无论时间范围多宽都只需一次 `query` 调用：`query` 会自行按时间窗口分段读取、合并结果并说明读取范围。执行其他任何跨度超过数小时的原始事件查询，或在超过数小时范围上调用 `render_chart` 之前，请先用相同参数调用 `query_windows`：它会告知单次调用能否装下，否则给出依次传入 `start_time` 和 `end_time` 的时间窗口。

## 查询结构

```sql
SELECT {{time}} AS time, avgMerge(value_avg) AS "Connected clients"
FROM {{source}}
WHERE {{time}} BETWEEN {{start_time}} AND {{end_time}}
  AND name = 'redis_connected_clients'
GROUP BY time
ORDER BY time
```

- `{{source}}` 是表名，绝不硬编码（仪表板可能会替换为数据源变量，如 `{{redis_source}}`）。`{{time}}` 是按时间范围自动确定粒度的时间桶：切勿将 `dt` 当作序列时间列，也不要对其套函数（`toStartOfHour({{time}})` 会报错）。即席查询的注意事项见上文。
- 指标名列为 `name`，不是 `metric` 或 `metric_name`。
- 别名会成为图表图例：应具备描述性（`AS "Memory used"`），绝不要用 `AS value`。同一张图绘制多个指标值时，输出多个命名列并在图表设置中配置 `value_columns: [...]`、`series_column: ""`。
- 表格和数值图不写 `{{time}}` 与 `GROUP BY time`。

## 两种存储布局（`metrics_query_help` 会说明所属布局，直接复制其表达式）

- **行式布局（Row-based）**（摄入的 Prometheus/OTel 指标、大多数提取指标）：所有指标共用状态列 `value_avg`、`value_min`、`value_max`、`rate_avg`、`bucket_*`、`events_count`（没有 `value_sum`，也没有 `value_last`），通过 `WHERE name = '...'` 筛选。不存在按指标命名的列：`memory_total_bytes_max` 不存在，正确写法是 `maxMergeIf(value_max, name = 'memory_total_bytes')`。标签存放在 `tags` 映射中，用 `label('key')` 读取。
- **列式布局（Column-based）**（错误、RUM、数据仓库、历史迁移指标）：每个指标拥有各自独立的 `<name>_<agg>` 列（`anyLast` 对应 `<name>_last`：`anyLastMerge(replay_city_last)`），从不出现在 `name` 中（过滤 `name` 会返回 0 行），且标签为裸列（写 `city`，不要写 `label('city')`，后者在此布局下返回 NULL）。

## 合并函数（Merge functions）

- 状态列只能使用与之匹配的组合器读取：`avgMerge(value_avg)`、`minMerge(value_min)`、`maxMerge(value_max)`、`avgMerge(rate_avg)`、`sumMerge(bucket_sum)`、`countMerge(events_count)`；`anyLastMerge` 仅存在于列式布局数据源（`<name>_last`）。`AVG(value_avg)`、`avgMerge(value)`、`sumMerge(rate_avg)` 与 `sumMerge(value_max)` 都会因 `ILLEGAL_TYPE_OF_ARGUMENT` 失败。跨序列求总和必须在两层查询的外层对每序列合并结果做 `sum`（见下文），绝不能用 `sumMerge`。
- **使用按行类型拆分的计数列统计事件**，它们是普通的 `UInt64` 列，用 `sum()` 和 `sumIf(col, cond)` 读取：`sum(logs_count)`、`sum(spans_count)`、`sum(exceptions_count)`、`sum(web_events_count)`、`sum(replays_count)`、`sum(metrics_count)`（摄入的指标数据点数）。它们在其他行类型上均为 0，因此无需 `_row_type` 过滤。绝不要用带标签过滤的 `countMerge(events_count)` 统计事件：每个从事件提取的聚合指标（如 Collector 的 span `duration`、logs-to-metrics 的成本或 token 计数）都会为携带该指标的每条事件多写入一行相同标签的记录，导致重复计数（例如实际 7,797 条日志会被算成 13,561，span 数量放大 7 倍）。`countMerge(events_count)` 仅在确实想统计所有类型行时适用：在 `WHERE name = '<metric>'` 下统计单个指标的数据点数、统计数据仓库数据源的事件数（行类型为 `event`，无独立类型列），以及存在性检查如 `HAVING countMerge(events_count) > 0`。
- **计数器还是仪表值（Counter or gauge）。** 累加型计数器（`_total`；在 Azure、GCP 与 OTel 中也包括含 `requests`、`bytes`、`count`、`seconds` 且不带后缀的名称）应按每秒速率读取：`avgMerge(rate_avg)`。仪表值读取 `avgMerge(value_avg)` 或 `maxMerge(value_max)`。切勿对计数器做 `value_avg / 60`。不确定时，按小时探测过去 24 小时的 `avgMerge(value_avg)`：单调递增并周期性归零的就是计数器。搞混的典型症状是曲线连续攀升数小时后突然归零。
- **百分位数。** 直方图指标（目录中聚合类型为 `histogram`）：使用 `histogramQuantile(0.95)`，可在同一 SELECT 中求多个分位，但 `WHERE name =` 必须严格限定单个指标（不支持 `-If` 形式；每条查询仅限一个直方图指标）。`*_quantiles` 列：使用 `quantilesMerge(0.5, 0.9, 0.95, 0.99)(duration_quantiles)[3]`，下标从 1 开始。分布指标（GCP 的 `_latencies`、`_durations`、`_rtt`）：`value_avg` 为 NULL；均值需写 `sumMerge(bucket_sum) / sumMerge(bucket_count)`，百分位用 `histogramQuantile`；GCP 数值单位为微秒。

## 在单条查询中处理多个指标或序列

- 使用 `-If` 在一次扫描中完成：`avgMergeIf(value_avg, name = 'used') / avgMergeIf(value_avg, name = 'total')`，并在 WHERE 中写 `name IN (...)`。这是组合多个指标的唯一方法：绝不要把 `{{source}}` 自连接或在 `{{time}}` 上与 CTE 连接，该后端无法解析。每个 `-If` 只接受一个条件，多条件用 `AND` 连接；算术运算留在合并函数之外（写 `avgMergeIf(value_avg, c) / 1024`，不要写 `avgMergeIf(value_avg / 1024, c)`）。
- **静默混合（Silent blending）。** 如果裸合并函数的 WHERE 匹配了多个指标（写了 `name IN (a, b)` 却未用 `-If`），或匹配了既未过滤也未分组的多值标签，它会不报错地把它们平均成一个毫无意义的数值。例如未区分 `state` 标签直接对 `system.cpu.utilization` 做 `avgMerge(value_avg)` 会算出毫无意义的 22%；跨服务直接 `maxMerge` 得到的是某一个服务的最大值，而非总和。务必为每个指标写独立的 `-If`，并对每一个变化的标签执行过滤或 GROUP BY。可通过 `SELECT DISTINCT label('k') FROM {{source}} WHERE ... AND name = '...' LIMIT 20` 或指标目录发现标签。
- **隐藏标签下的计数器速率**直接合并会输出“每个标签组合的均值”，比真实值缩小 N 倍（例如按 `status_code` 和 `operation_type` 拆分的 Azure `total_requests` 真实值是 1.18 rps，直接合并只显示 0.17 rps）。请先在 CTE 中按 `(time, 每个标签)` 聚合，再在外层 `sum()`。对于仪表值和平均值，可接受不加权均值。
- **两层查询。** `{{source}}`、`{{time}}`、`name`、`label()` 以及状态列只存在于直接读取 `{{source}}` 的最内层 SELECT 中。请在内层完成所有 Merge 并赋予别名；外层只引用这些别名并搭配普通 `sum`、`avg`、`max`。否则：外层写 `label('x')` 报 UNKNOWN_IDENTIFIER `tags`，外层写 `{{time}}` 报 UNKNOWN_IDENTIFIER `dt`，外层写 `sum(rate_avg)` 报 ILLEGAL_TYPE_OF_ARGUMENT，任何位置写 `sum(avgMerge(...))` 报 ILLEGAL_AGGREGATION。不存在跨标签合并的组合器，也不存在 `avgMergeIgnoringLabels`。

```sql
-- per-label rates summed to a true total, plus the Top N shape (a CTE joins a CTE on a plain column)
WITH per_series AS (
  SELECT {{time}} AS time, label('_host') AS series, label('device') AS device,
         avgMerge(rate_avg) AS rate
  FROM {{source}}
  WHERE {{time}} BETWEEN {{start_time}} AND {{end_time}} AND name = 'node_disk_io_time_seconds_total'
  GROUP BY time, series, device
),
top AS (SELECT series FROM per_series GROUP BY series ORDER BY sum(rate) DESC LIMIT 5)
SELECT p.time, p.series, sum(p.rate) AS "IO busy"
FROM per_series p JOIN top t ON p.series = t.series
GROUP BY p.time, p.series
ORDER BY p.time
```

## 标签

- 行式布局标签：`label('_host')`、`label('_service')`、`label('_container')`、`label('device')`、`label('mode')`。所有值均为字符串（包括布尔值），具体取值取决于标签表达式产出形式：Collector 的 `root` 取 `'true'`/`'false'`，而 `error` 取 `'1'`、`'0'` 或缺失，绝不会是 `'true'`。过滤前先执行 `SELECT DISTINCT label('k')` 确认；切勿写 `= TRUE` 或裸写 `error`。
- Logs-to-metrics 标签（分组字段，用户常按功能名俗称为“metrics”）存在于其事件生成的每一行的 `tags` 中。事件行本身（logs、spans、exceptions、web events）的 `name` 为 NULL：这是正常现象，并非提取失败；只有摄入指标和聚合指标才有 `name`。因此绝不要写 `WHERE name = '<label>'`：请用对应的按行类型计数列按该标签分组统计，例如对日志用 `sum(logs_count)` 按 `label('<label>')` 分组，对 span 标签用 `sum(spans_count)`。
- Collector 数据源：基础设施指标（`node_*`、`container_*`）携带 `_host`、`_service`、`_container`；基于 span 派生的 `duration` 指标携带 `service`、`kind`、`root`、`error`、`http_status`、`span_name`。加载 `collector-queries` 获取已验证查询集。
- 列式布局数据源：直接使用裸列（`error`、`root`、`kind`、`city`）。
- 仅限仪表板查询：`[[ AND label('_host') = {{host}} ]]` 在变量已设置时生效；多选变量需用 `match(label('_host'), {{host}})`，详见 `dashboard-builder`。

## 示例

按标签值统计计数器速率（每个设备一条曲线）：

```sql
SELECT {{time}} AS time, label('device') AS series, avgMerge(rate_avg) AS "Received bytes/s"
FROM {{source}}
WHERE {{time}} BETWEEN {{start_time}} AND {{end_time}} AND name = 'node_network_receive_bytes_total'
GROUP BY time, series ORDER BY time
```

单次扫描计算两个指标的比率（0–1，图表设 `unit: "percent"`）：

```sql
SELECT {{time}} AS time,
  avgMergeIf(value_avg, name = 'node_memory_MemAvailable_bytes')
    / avgMergeIf(value_avg, name = 'node_memory_MemTotal_bytes') AS "Memory available"
FROM {{source}}
WHERE {{time}} BETWEEN {{start_time}} AND {{end_time}}
  AND name IN ('node_memory_MemAvailable_bytes', 'node_memory_MemTotal_bytes')
GROUP BY time ORDER BY time
```

单个直方图指标的百分位数（图表设 `value_columns: ["p50", "p95", "p99"]`、`series_column: ""`）：

```sql
SELECT {{time}} AS time,
  histogramQuantile(0.50) AS p50, histogramQuantile(0.95) AS p95, histogramQuantile(0.99) AS p99
FROM {{source}}
WHERE {{time}} BETWEEN {{start_time}} AND {{end_time}} AND name = 'duration' AND label('kind') = 'server'
GROUP BY time ORDER BY time
```

在指标平面统计服务端 span 的错误率：

```sql
SELECT {{time}} AS time,
  sumIf(spans_count, label('error') = '1') / sum(spans_count) AS "Error rate"
FROM {{source}}
WHERE {{time}} BETWEEN {{start_time}} AND {{end_time}}
  AND label('kind') = 'server' AND label('root') = 'true'
GROUP BY time ORDER BY time
```

在列式布局数据源上，直接以裸列写作 `error = TRUE`、`root` 与 `kind = 'server'`。

无需触碰原始日志即可按级别统计日志量。指标表中没有 `raw` 列；日志字段仅作为提取标签存在于其中（OTel 数据源为 `severity_text`，其他数据源为 `level`，以 `metrics_schema` 为准）：

```sql
SELECT {{time}} AS time, lower(label('severity_text')) AS series, sum(logs_count) AS "Logs"
FROM {{source}}
WHERE {{time}} BETWEEN {{start_time}} AND {{end_time}} AND label('severity_text') != ''
GROUP BY time, series ORDER BY time
```

排行榜表格（无时间列）：

```sql
SELECT label('_container') AS "Container", avgMerge(value_avg) AS "RSS", maxMerge(value_max) AS "Peak RSS"
FROM {{source}}
WHERE {{time}} BETWEEN {{start_time}} AND {{end_time}} AND name = 'container_resources_memory_rss_bytes'
GROUP BY "Container" ORDER BY "RSS" DESC LIMIT 15
```

## 单位与图表

- 比率保持 0–1 并配 `unit: "percent"`，切勿 `* 100`。字节与秒保持原始值并配 `B_iec`、`B_si`、`s`、`ms`：通过图表单位而非 SQL 做换算（对字节 `/ 1024 / 1024` 再配 `B_si` 会把 573 MiB 渲染成 573 B）。
- 地图与主机地图没有 `time` 列，请加载 `map-hierarchy-charts`。

## 工作流

1. 携带数据源 ID 调用 `metrics_schema`：大型目录会按名称前缀分组返回；传入 `name_filter`（如 `redis*`、`*_total`）列出对应指标及其标签。
2. 按上述规则编写查询，使用 `now-3h` 风格的时间边界。
3. 使用 `query` 执行，并在采信或制图前检查时间窗口、行数和实际数值。返回 0 行通常依次对应三个原因：时间窗口有误、指标名有误，或标签过滤条件有误。

## 实战常见错误

- `histogram(...)`、`histogramMerge(...)`、`p95Merge`：唯一有效的百分位函数是 `histogramQuantile(q)` 与 `quantilesMerge(...)(col)`。
- 在行式布局数据源上使用 `anyLastMerge(value_last)` 或 `sumMerge(value_sum)`：不存在这些列。`_info` 指标是值恒为 1、载荷全在标签里的仪表值：`SELECT DISTINCT label('version') ... WHERE name = 'redis_instance_info'`。
- 在两层查询的外层 SELECT 重复写 `{{time}}`：报 UNKNOWN_IDENTIFIER `dt`；外层应直接选择别名：`SELECT time, sum(rate) ... GROUP BY time`。
- `avgMerge(value_avg, cond)`：带条件必须用 `-If` 形式 `avgMergeIf(value_avg, cond)`。`countMerge(events_count, cond)` 应改用按行类型计数列：`sumIf(logs_count, cond)`。
- 因为用户把 logs-to-metrics 标签叫作“metrics”就写 `WHERE name IN ('provider', 'event_type')`：返回 0 行。它们是标签：应查 `sum(logs_count)` 并按 `label('provider')` 分组。
- 当部分事件缺少 `event_type` 时写 `concat(label('provider'), ' / ', label('event_type')) AS series`：缺失键的 `label()` 返回 NULL，与 NULL 拼接结果为 NULL，导致这些事件掉进 “null” 序列。请包裹可选标签：`ifNull(label('event_type'), 'none')`。
- 在 `query` 中写 `{{level}}`、`{{service}}` 或其他自定义变量：`query` 仅支持 `{{source}}`、`{{time}}`、`{{start_time}}`、`{{end_time}}`；自定义 `{{var}}` 与 `[[ ... ]]` 块仅限仪表板使用。
- 配合 `source_type: "metrics"` 使用 `JSONExtract(raw, ...)`：指标表不含 `raw` 列；请查询已提取标签，或切换为 `source_type: "logs"`。
- `WHERE metric_name = ...` 或 `metric = ...`：列名是 `name`。
- 图表查询中写 `AS value`：图例会直接显示 "value"。
- 用 `avgMerge(value_avg)` 求百分位：那是均值，应改用 `histogramQuantile`。
- `histogramQuantile` 搭配 `name IN (a, b)`：会混杂多个直方图；每条查询仅限单个指标。
- 延迟或时长指标返回 NULL：它属于分布指标，请改用 `bucket_*`。
- 在错误或 RUM 数据源上写 `label('city')`：返回 NULL，那里是裸列。
- 外层对合并后的别名执行 `sumIf` 或 `avgIf` 在无匹配行时返回 NULL 而非 0（因为别名是 Nullable）：希望无数据时显示 0 的速率需用 `coalesce(..., 0)` 包裹。
- 在仪表板图表中写 `toStartOfHour(dt)` 与 `dt >= now() - INTERVAL 24 HOUR`：虽能运行，但会完全忽略仪表板的时间选择器；请改用 `{{time}}` 与 `{{start_time}}`/`{{end_time}}`。
