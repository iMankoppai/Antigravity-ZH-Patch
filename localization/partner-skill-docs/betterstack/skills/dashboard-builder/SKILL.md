---
name: dashboard-builder
description: 构建 Better Stack 仪表板的指南。在需要创建仪表板或在 Better Stack 中添加多个图表时加载。
---

# 仪表板构建指南

仪表板仅运行指标查询——绝不运行原始日志或链路追踪查询。不过日志量与 Span 量仍然可以在仪表板上展示：`sum(logs_count)` / `sum(spans_count)`，并可按数据源提取的任意标签（`level`、`service`、logs-to-metrics 标签）分组——详见 `metrics-query`。
只有未被提取的日志字段才需要绕道处理：一次性可视化可建议前往 [Explore](https://telemetry.betterstack.com/team/t0/explore-logs/new)，或者通过 logs-to-metrics 提取该字段（见 [Docs](https://betterstack.com/docs/logs/dashboards/logs-to-metrics)）以便在仪表板中制图。

**相关技能：**

- `dashboard-layout` - 布局规则、行模板、坐标计算、规划流程
- `metrics-query` - 查询语法、合并函数、时间过滤
- `chart-generation` - 图表类型、单位、坐标轴设置

## 构建流程

1. **探索可用的预置模板** - 查找现成的仪表板模板，如有适用则提议基于该模板构建
2. **规划整体结构** - 在动手创建之前，先确定需要覆盖哪些指标和领域
3. **规划或校验布局** — 加载 `dashboard-layout` 技能（包含行模板与六条布局规则）。随后：
   - **从零构建**：遵循 `dashboard-layout` 的规划流程起草分节与行结构。
   - **基于已有方案构建**（例如用户提供的方案文件）：把方案里的布局视作**不可信输入**。在添加任何图表之前，逐节按 `dashboard-layout` 的规则 3-6 检查每一行的规格。方案侧最常见的违规是：在一行 `w:6 + w:6` 下方单独放一个 `w:12` 图表（同时违反规则 3 全宽图表和规则 4 孤儿行）。一旦发现违规，请提出修复方案（例如将三张图排成 `w:4+w:4+w:4`）并修补计划（或向用户指出）——绝不要默默实现违反规则的布局。
4. **验证查询** - 使用 `query` 工具执行每条查询，确认存在数据且数值合理
5. **增量构建** - 按行顺序逐个添加图表，并验证每个图表正常运作
6. **核验整体结构** - 生成完成后检查逻辑结构是否清晰、是否存在无用或无关的图表。即便基于预置模板生成，也要核验该数据源与模板兼容，且覆盖了用户要求的所有内容

## 查询验证

**添加图表前务必先执行查询——这是强制要求，而非可选项。**

1. 用 `query` 运行查询
2. 检查：查询是否执行成功（无 `Unknown expression`、无 `Code: 47`、无 `function not found`）？
3. 检查：是否存在数据？数值是否合乎常理？
4. 全部通过后，再调用 `add_chart_to_dashboard` 添加图表

**绝不能添加带有失效查询的图表。** 如果查询返回“no data found”或报错，请修复查询（更换聚合函数、指标或过滤条件），或者舍弃该图表并向用户说明数据缺口。不要添加任何未针对真实数据成功验证过的图表。

常见问题：

- CPU 恒定 100% -> 指标选错或公式有误
- 无数据 -> 时间范围错误、数据源不含此数据，或聚合状态不匹配（例如对未填充 `value_quantiles` 的指标使用 `quantilesMerge`）
- 单条水平直线 -> 缺少 `GROUP BY time`
- `Unknown expression identifier` -> 该数据源或指标不支持此聚合函数——请改用其他函数或重新调整方案

## 默认行为

若用户未提供具体指示，请创建一个**全面的健康检查仪表板**，覆盖该数据源可用的主要领域：

1. 首先调用 `source` 了解可用数据类型
2. 使用 `metrics_schema` 发现该平台可用的指标
3. 覆盖关键维度：资源使用率、性能、错误/日志（视数据源情况而定）
4. 以总览数值图开篇，再添加详细趋势图

---

## 仪表板模板变量

在添加仪表板变量或筛选器之前，请先阅读 `references/template-variables.md`（位于本技能目录下）：其中介绍了变量类型、如何使用 `set_dashboard_variable` 定义变量、每种类型对应的 SQL 运算符，以及完整的主机筛选示例。

## 命名规范

**所有标题一律采用句首大写（sentence case）**——包括仪表板名称、分节名称和图表名称。绝不要使用每个单词首字母大写的 Title Case。仅首词以及专有名词/缩写（AWS、RDS、CPU、I/O、MySQL）大写。

- 正确：`"CPU utilization by instance"`、`"Query performance"`、`"Disk I/O"`
- 错误：`"CPU Utilization By Instance"`、`"Query Performance"`

**标题中严禁缩写普通单词。这是最常被违反的规则——即便你是从方案文档、指标名称或上游仪表板复制过来的，也必须展开缩写。** 仪表板是给人看的，不是给终端看的。

- 正确：`"Average query latency"`、`"Maximum connections"`、`"Configuration reloads"`、`"Average response time"`
- 错误：`"Avg query latency"`、`"Max connections"`、`"Config reloads"`、`"Avg response time"`

如果方案 Markdown 或指标名称中包含 `Avg` / `Max` / `Min` / `Util` / `Config` / `Mem` / `Conn` / `Resp` / `Req`，**必须在创建图表时展开**——切勿原样照搬。

需避免的常见缩写：avg->average, max->maximum, min->minimum, config->configuration, conn->connections, mem->memory, util->utilization, info->information, stats->statistics, perf->performance, req->requests, resp->response, err->errors, msg->messages, num->number, alloc->allocations, exec->execution, init->initialization, auth->authentication, calc->calculation, temp->temperature, env->environment, proc->process, addr->address, params->parameters, docs->documents, desc->description, dup->duplicate, recv->received, xmit->transmitted

**例外：** 广为人知、比全称更具辨识度的缩写可以使用：CPU, GPU, RAM, IOPS, I/O, HTTP, DNS, TCP, UDP, TLS, SSL, JVM, GC, OS, PID, TTL, URL, API, SQL, SSD, HDD, NFS, EBS, RDS, EC2, S3。

**以上缩写规则同样适用于提示说明（tooltip）。** 首次阅读者可能不认识的边缘缩写（NIC、SDK、SLO、ADLS 等）应在行内展开：写 `"network interfaces"` 而非 `"NICs"`，写 `"client library"` 而非 `"SDK"`。判断标准：如果你在新人入职文档中会犹豫要不要用某个缩写，就展开它。

**领域专属缩写**（例如 `RU` request units、`PTU` provisioned throughput units、`DLQ` dead-letter queue、`DTU` database transaction units、`XTP` extreme transaction processing、`SNAT` source NAT、`RBAC`）介于两者之间：尚未接触过对应 Azure 服务的客户可能不认识它们。有两种可接受的处理方式，按图表择一使用：

1. **在标题中拼写全称** — `"RU consumption"` → `"Request units consumption"`。当全称适合布局且读起来自然时使用。
2. **保留缩写并在提示中给出定义** — 标题保持 `"RU consumption"`；提示以一句定义开头（`"Request units (RU) — Cosmos's normalized cost unit. 1 RU ≈ a 1 KB document read."`）。具体规则见 `chart-generation` 技能的“解释说明”章节。

绝不要在标题中裸留领域专属缩写却既不展开也不解释——初次查看仪表板的客户不应该需要去 Google 搜索术语。

**标题中严禁使用括号**——无论仪表板、分节还是图表标题，出于任何理由（限定词、序列数量等）均不允许。图表的图例和序列标签会承担这些说明职责。

- 错误：`"Response time (avg + max)"`、`"RU consumption (number_chart)"`、`"Per-partition RU allocation (line)"`
- 正确：`"Response time"`、`"RU consumption"`、`"Per-partition RU allocation"`

**标题中严禁包含单位**——无论带括号还是不带括号。图表的 `unit` 设置会在渲染时自动附加后缀。

- 错误：`"Memory available %"`、`"Latency ms"`、`"Throughput rps"`、`"CPU utilization (%)"`、`"Network throughput (bytes/s)"`
- 正确：`"Memory available"`、`"Latency"`、`"Throughput"`、`"CPU utilization"`、`"Network throughput"`

**图表与仪表板标题中优先使用 "and" 而非 "&"。** 仅在简短的双词分节标题中保留 `&`。

- 分节标题（双词连接）：`"CPU & memory"`、`"Errors & throttling"`、`"Disk & I/O"` — 可以使用 `&`
- 图表标题：`"Provisioned vs consumed RU"`、`"Capacity and compute units"`、`"Avg and max response time"` — 使用 `and`
- 仪表板标题：`"Azure Service Bus and Event Hubs"` — 使用 `and`

**绝不要以 "Per X" 作为标题开头——请改用 "X by Y" 句式。** “Per-partition RU allocation” → “Request units allocation by partition”；“Per-host throughput” → “Throughput by host”；“Per-app latency” → “Latency by app”。“Per X” 读起来像开发者速记，“X by Y” 才符合自然语言表达习惯。

**避免在标题和提示中使用带连字符的复合词。** 像 “in-memory”、“high-water”、“tail-latency”、“per-partition”、“AppLevelReconnectStorm” 这样的词显得过于技术黑话。请改用直白表达，或去掉术语直接从功能角度描述。

- 错误：`"In-memory OLTP storage utilization"`、`"high-water reserved file size"`、`"per-partition RU"`
- 正确：`"OLTP storage utilization"`、`"the space reserved on disk"`、`"RU by partition"`

## 序列与标签

显示“null”标签或“value”图例的图表属于坏图——`value_columns` 与 `series_column` 设置必须与 SQL 输出保持一致。这两项设置的完整参考（包括 `series_column` 自动推断机制）位于 `chart-generation` 技能中；以下为 `dashboard-builder` 场景下的操作细则。

### 当查询按标签执行了 `GROUP BY`

在 SQL 中将分组列别名为 `series`，以便图表引擎识别：

```sql
SELECT {{time}} AS time, avgMerge(value_avg) AS "CPU utilization",
       label('db_instance_identifier') AS series
FROM {{source}} WHERE ... GROUP BY time, series
```

随后设置 `series_column: "series"` 和 `legend: "shown_below"`。若未设置 `series_column`，柱状图会显示“null”标签，折线图图例则会显示“value”。

### 使用 `avgMergeIf` 的错误率比率图表

计算错误率比率时，请用 `coalesce(..., 0)` 包裹分子，以便在没有错误时图表显示 0% 而非空白/null：

```sql
coalesce(avgMergeIf(rate_avg, condition), 0) / nullIf(avgMerge(rate_avg), 0)
```

这类查询属于无分组列的单聚合比率——请设置 `series_column: ""`（参见 `chart-generation`）。

### 复合序列标签

当图表同时合并多个指标（如 in/out、read/write）并且按实例标签分组时，应将两者拼接进序列标签，确保每条曲线含义明确：

```sql
-- Good: "broker-1:7071 in", "broker-1:7071 out", "broker-2:7071 in", ...
concat(label('instance'), ' ', multiIf(name = 'metric_in', 'in', 'out')) AS series

-- Bad: just "in", "out" — which instance?
multiIf(name = 'metric_in', 'in', 'out') AS series
```

任何“按实例 + 按方向”的图表都应采用此模式。即使当前数据里只有一个实例，也要面向多实例部署设计——仪表板本质上是模板。

### 图例可见性

**规则：凡是设置了 `series_column` 的图表，必须使用 `legend: "shown_below"`。** 图表包含多条序列（按标签执行了 GROUP BY）时，用户需要图例才能分辨它们。

仅当**同时满足**以下所有条件时才可隐藏图例：

1. 图表未设置 `series_column`（仅限单序列）
2. 查询仅输出一条序列
3. `value_columns` 别名与图表标题一致或直接复述了标题

**例外 — 分类柱状图：** 带 `series_column` 的分类柱状图（排行榜）应使用 `legend: "hidden"`，因为分类标签已经直接显示在坐标轴上。

## 柱状图配置

参见 `chart-generation` 技能中的“柱状图配置”——不含 `{{time}}` 的分类柱状图必须配置 `x_axis_type: "category"` + `time_column: "series"`。

## 分节组织

图表必须放置在语义正确的分节中。需避免的常见归类错误：

- CPU 指标 -> 放入 "System" 或 "CPU & memory"，绝不放入 "Disk" 或 "Storage"
- 内存指标 -> 放入 "Memory" 或 "CPU & memory"，绝不放入 "Disk" 或 "I/O"
- Swap -> 放入 "Memory"，不要放入 "Storage & I/O"
- 任务/进程 -> 放入 "System" 或 "Process"，不要放入 "Disk"

将源仪表板分组转换为分节时，逐一核实每张图的归属。如果源仪表板本身放错了分组，请顺手纠正，不要原样照搬错误。

## 饼图/环形图

**绝不对单分类数据使用饼图。** 只剩一整块 100% 扇区的环形图毫无意义：

- 如果只有一个实例或集群 -> 改用数值图或柱状图
- 饼图需要 2 个及以上比例各异的有效分类
- 如果数据有可能退化为单分类，默认使用柱状图——它能优雅降级

## 堆叠规则

**折线图默认使用 `stack`。** 填充面积效果比细长的重叠折线更易读，且更具视觉分量。例外场景非常有限。

- **单序列折线图 → `stack`。** 在折线下呈现填充区域，观感更精致。**包括异常计数器**（Nodes not ready、Pods pending、Throttle events、Deadlocks、Failed jobs）：堆叠能让非零值以醒目的实心尖峰凸显出来——这正是你希望吸引视线的地方——而全零序列则会干净地呈现为空白，表示一切健康。为 0 时一片空白完全没问题；非零时跃出的填充尖峰才是重点。
  - **例外：单序列比率/百分比折线 → `dont_stack` + `connected`**（缓存命中率、单一错误率 %、单一利用率 %）。稳定在 ~90% 左右的比率下方铺满大块色块反而不好看，而且 `connected` 能平滑桥接轮询间隙，避免堆叠模式下 `previous` 造成的锯齿。
- **多序列可累加指标（整体的各个组成部分）→ `stack`。** 读+写 IOPS、发送+接收字节数、按状态码分类（2xx/3xx/4xx/5xx）、按阶段分类（Running/Pending/Failed）、按条件分类（Ready/MemoryPressure/DiskPressure）、各核 CPU 之和构成总 CPU。堆叠后的总量本身有明确物理意义。
- **多序列独立指标 → `dont_stack`。** 各服务延迟、各端点错误率、各虚拟机 CPU%、各应用内存%——每条线都是独立实体的度量，不是整体的切片。强行堆叠会凭空制造出毫无意义的“总延迟”或“总 CPU%”。
- **启发式判断**：如果堆叠总面积对应一个说得通的“总计（Total）”，就堆叠；如果“12 台虚拟机的总 CPU% = 943%”纯属无稽之谈，就不要堆叠。

## `treat_missing_values` 规则

完整规则见 `chart-generation` 技能的“缺失值处理”表格。简言之：非堆叠 -> `connected`（默认）；堆叠 -> 始终用 `previous`（`connected` 会把堆叠破坏成锯齿）；仅当缺失时间桶确实意味着零事件（稀疏错误、限流）时才用 `zero`——绝不要把它作为云拉取指标的默认值（Azure / GCP / AWS / CloudWatch 按计划轮询，漏采 ≠ 零事件）。

## 单位与可读性

- **切勿留空单位。** 每张图表都必须显式设置单位。
- **使用人类易读的单位。** 数值绝不应显示为 `0.00` 某单位。如果指标在亚秒级，请在查询中换算为毫秒（`* 1000`）并使用 `unit: "ms"`。
- **延迟：** 先核对源指标的原生单位。有些单位是秒（-> `* 1000`，`unit: "ms"`），有些本身已经是毫秒（-> 不要乘，直接 `unit: "ms"`）。乘 `* 1000` 前务必先用 `query` 验证。
- **GCP 分布指标（latencies、durations、rtt）：** 对这类指标调用 `avgMerge(value_avg)` 会返回 NULL——请参见 `metrics-query` 技能的分布章节了解 `bucket_*` 用法与单位换算。
- **IOPS：** 使用 `unit: "e/s"`（每秒事件数），不要用 `unit: "shortened"`。
- **计数**（连接数、死锁数、条目数）：使用 `decimal_places: 0`——它们是整数。使用 `unit: "shortened"` 实现自动缩放。
- **小数位数：** 大多数数值使用 `decimal_places: 1`，计数使用 `0`，绝不使用 `4`。
- **命名一致：** 同一指标在所有图表及所有仪表板中应保持相同名称。
- **优先选用预定义单位而非自定义单位。** 只要存在预定义单位就绝不使用 `custom_unit`（例如用 `B_si` 而非 `custom_unit: "bytes"`，用 `e/s` 而非 `custom_unit: "/s"`）。自定义单位无法自动缩放。完整单位列表见 `chart-generation` 技能。

## 常见陷阱

### 嵌套查询中的宏

`{{time}}`、`label()` 和 `{{source}}` 是会展开为原始列引用（`dt`、`tags`、表名）的宏。它们仅在存在这些列的作用域内有效——也就是直接查询 `{{source}}` 时。一旦包裹了子查询，外层查询**只能**引用内层子查询 `SELECT` 出来的列。

**经验法则：** 在子查询闭合括号 `)` 之后，只能使用内层 `SELECT` 的列别名。切勿在外面继续使用引用源表列的宏。

```sql
-- WRONG: outer query uses {{time}} but dt doesn't exist there
SELECT {{time}} AS time, SUM(val) AS total
FROM (SELECT {{time}} AS time, label('x') AS x, maxMerge(value_max) AS val
      FROM {{source}} WHERE ... GROUP BY time, x)
GROUP BY time

-- CORRECT: outer query references 'time' column from subquery
SELECT time, SUM(val) AS total
FROM (SELECT {{time}} AS time, label('x') AS x, maxMerge(value_max) AS val
      FROM {{source}} WHERE ... GROUP BY time, x)
GROUP BY time
```

CTE 同理——`WITH cte AS (SELECT ... FROM {{source}})` 产出的是命名列。最终 `SELECT` 必须引用这些列名，不能重复使用宏。

### 原生已是 0-100 范围的百分比指标

Better Stack 中的 `unit: "percent"` 期望输入 0-1 并在展示时乘以 100。许多 AWS 指标上报时就已经是 0-100。**搭配 `unit: "percent"` 时，务必在查询中除以 100：**

```sql
-- WRONG: shows 4000% instead of 40%
avgMerge(value_avg) AS "CPU %"  -- with unit: "percent"
-- CORRECT: shows 40%
avgMerge(value_avg) / 100 AS "CPU %"  -- with unit: "percent"
```

如果你计算的是比率（a/b），使用 `unit: "percent"` 时请不要再乘以 100，单位会自动完成换算。

---

## 检查清单

添加每张图表之前：

- [ ] 已执行查询并验证数据（并非全为 null）
- [ ] 数值合理（并非全为 0，也并非恒为 100%）
- [ ] 为数据选用了恰当的图表类型
- [ ] `value_columns` 与 SQL 别名完全匹配
- [ ] 若按标签执行了 GROUP BY -> 已设置 `series_column` 且 `legend: "shown_below"`
- [ ] 若为单序列 -> 查询别名具备描述性（不是 "value"）
- [ ] 若为不含 `{{time}}` 的柱状图 -> 已设 `x_axis_type: "category"` 与 `time_column: "series"`
- [ ] 若使用 `unit: "percent"` -> 数值处于 0-1 范围
- [ ] 若为计数指标 -> 已设 `unit: "shortened"`、`decimal_places: 0`
- [ ] 已显式设置单位（切勿留空）且使用预定义单位（而非 `custom_unit`）
- [ ] 已显式传入 `height: 6`
- [ ] 若为数值图 -> 查询包含 `{{time}}` 分桶 + `GROUP BY time` 以渲染背景趋势线（例外：状态/版本等当前值 KPI 使用 `argMax` 且不做时间分桶）
- [ ] 若为表格图 -> 已为各列设置 `column_units`，并为 0-1 比率列配置 `percentage_highlight_columns`

仪表板生成成功后，提供简洁的概览以及工具结果中返回的仪表板链接。
