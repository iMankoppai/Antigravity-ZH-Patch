---
name: chart-generation
description: Better Stack 仪表板图表类型、单位及设置的完整参考。在使用查询技能构建完查询后、创建图表之前加载。
---

# 图表生成指南

本指南涵盖使用 `add_chart_to_dashboard` 和 `edit_chart` 工具创建正确配置图表所需的全部内容。`chart_building_help` 提供服务器当前的最新参考。

要让图表**可筛选**，请使用 `set_dashboard_variable` 定义模板变量，然后在查询中通过 `{{var}}`（必需）或 `[[ ... {{var}} ... ]]`（可选）引用它。详见 `dashboard-builder` 技能中的“仪表板模板变量”部分。

## 图表类型

| 类型                | 使用场景                                                   | 关键要求                                                                              |
| ------------------- | ---------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| `line_chart`        | 时间序列趋势、随时间变化的指标                             | 查询必须包含 `time` 列                                                                |
| `bar_chart`         | 对比、分布                                                 | 支持时间或分类维度                                                                    |
| `number_chart`      | 单一 KPI、当前值                                           | 显示最新值或聚合值                                                                    |
| `table_chart`       | 明细数据、日志、分组明细                                   | 任意列式数据                                                                          |
| `pie_chart`         | 分布、占比                                                 | 需要序列列和数值列                                                                    |
| `heatmap_chart`     | 相关性、随时间变化的密度                                   | 需要时间、序列、数值三列                                                              |
| `scatter_chart`     | 变量之间的相关性                                           | X/Y 数值列                                                                            |
| `gauge_chart`       | 百分比指标（0-1 范围）                                     | 单个数值，使用 `unit: "percent"`                                                      |
| `map_chart`         | 地理分布（按 IP、机场、城市或国家）                        | 数值列 + `location()` 列，按位置分组。需加载 `map-hierarchy-charts` 技能              |
| `hierarchy_chart`   | 集群总览——每个实体一个着色六边形（主机地图）               | 每个实体一行：数值列 + 标签列。需加载 `map-hierarchy-charts` 技能                     |
| `static_text_chart` | Markdown 文本、注释、文档说明                              | 通过 `query` 参数传入 Markdown                                                        |

查询语法请参见 `metrics-query` 技能。

漏斗图（`funnel_chart`、`funnel_trend_chart`）不属于仪表板图表：它们位于 Explore 中，在 Better Stack UI 中按步骤构建。

## 单位参考

### 数据大小

| 单位                         | 说明                        |
| ---------------------------- | --------------------------- |
| `B_si`                       | 字节（SI：KB, MB, GB）      |
| `B_iec`                      | 字节（IEC：KiB, MiB, GiB）  |
| `kB`, `MB`, `GB`, `TB`, `PB` | 固定单位                    |

### 数据传输速率

| 单位                         | 说明                                          |
| ---------------------------- | --------------------------------------------- |
| `B_si/s`                     | 每秒字节数（自动缩放）                        |
| `kB/s`, `MB/s`, `GB/s`       | 固定速率单位                                  |
| `bit_si/s`                   | 每秒比特数（自动缩放：bps, kbps, Mbps）       |
| `kbit/s`, `Mbit/s`, `Gbit/s` | 固定速率单位（渲染为 kbps, Mbps, Gbps）       |

### 时长

| 单位 | 说明 |
| ---- | ---- |
| `ns` | 纳秒 |
| `μs` | 微秒 |
| `ms` | 毫秒 |
| `s`  | 秒   |
| `m`  | 分钟 |
| `h`  | 小时 |
| `d`  | 天   |

### 速率与计数

| 单位        | 说明                 | 输出示例   |
| ----------- | -------------------- | ---------- |
| `shortened` | 自动缩放（K, M, B）  | 1.5K, 2.3M |
| `e/s`       | 每秒事件数           | 150 e/s    |
| `rps`       | 每秒请求数           | 1.2K rps   |
| `rpm`       | 每分钟请求数         | 72K rpm    |

### 其他

| 单位      | 说明                                 | 输出示例             |
| --------- | ------------------------------------ | -------------------- |
| `percent` | 0-1 比率，显示时乘以 100             | `0.75` 渲染为 75%    |
| `auto`    | 自动检测                             | 视情况而定           |
| `none`    | 原始数值                             | 1234.56              |

### `percent` 接收 0-1 比率

`unit: "percent"` 会将查询结果乘以 100 后展示，因此查询必须返回 0-1 比率。切勿在查询中乘以 100：`* 100` 配合 `percent` 会将 75% 渲染为 7500%。如果某个指标本身上报的就是 0-100（例如 `cpu_percent`），请在查询中除以 100。

```sql
-- GOOD: system_cpu_utilization_ratio is 0-1, so 0.75 renders as 75%
avgMerge(value_avg) AS "CPU usage"

-- BAD with unit: "percent": renders 75% as 7500%
avgMerge(value_avg) * 100 AS "CPU usage"

-- GOOD: a metric that is already 0-100, divided back to 0-1
avgMerge(value_avg) / 100 AS "CPU usage"
```

在 `percent` 图表上配置的所有数值也必须是 0-1 比率：`y_axis_max: 1`、仪表盘 `max: 1`、`color_upper_threshold: 0.9`，以及表示 90% 的图表告警阈值 `value: 0.9`。

唯一的例外是柱状图上的 `stacking: "stack_to_100"`：它会自动应用 `percent` 并在绘制时将每根柱子缩放到 100%，因此其查询应返回原始数值（计数而非占比）。

## 列映射

### 核心列

| 设置            | 用途                       | 默认值      |
| --------------- | -------------------------- | ----------- |
| `time_column`   | X 轴时间列                 | `"time"`    |
| `series_column` | 将数据分组为序列的列       | `"series"`  |
| `value_columns` | 用于绘制的数值列           | `["value"]` |

这些设置均为可选——未提供时会根据查询结果自动推断。

### `value_columns`

`value_columns` 必须与 SQL 列别名**完全一致**。如果查询写的是 `AS "Operations"`，那么必须设置 `value_columns: ["Operations"]`。不匹配会导致图表找不到数据列而显示为空白——这是空图表的头号原因。当 SQL 使用了描述性别名时，切勿将 `value_columns` 保留为默认值 `["value"]`。

对于单序列图表，请使用描述性别名（不要用 `AS value`）：

```sql
SELECT {{time}} AS time, avgMerge(value_avg) AS "Memory usage" FROM ...
-- value_columns: ["Memory usage"]
```

**对于任何会渲染图例的图表，严禁使用 `AS value` 作为指标别名。** 图表引擎在没有 `series_column` 时会在图例中直接显示列别名；有 `series_column` 时，会在 Y 轴标签或悬停提示中与序列名并列显示列别名。图例或悬停提示中出现“value”属于明显的可见缺陷。请始终使用图表标题（或其精简版本）作为别名：

- 图表“Request rate” → `AS "Request rate"`，`value_columns: ["Request rate"]`
- 图表“Memory available” → `AS "Memory available"`，`value_columns: ["Memory available"]`
- 图表“Response time by app” → `AS "Response time"`，`value_columns: ["Response time"]`

该规则同时适用于单序列和多序列图表。

### `series_column` — 自动推断，请显式设置以精确控制

当省略 `series_column` 时，后端会**根据查询结果列自动推断它**。省略并不代表禁用——如需禁用，必须显式传入 `series_column: ""`。

- **设为 `"series"`**：当查询对某个标签/属性执行了 `GROUP BY` 并将其别名为 `series` 时（例如 `label('instance_name') AS series ... GROUP BY time, series`）。
- **设为 `""`（空字符串）**：对于不应进行序列分组的图表：
  - 返回单个聚合值的 `number_chart`
  - 单一聚合错误率比率（`errors / total`）
  - 输出中没有列意图作为分组标签的任意查询

如果 `series_column` 设置有误，图表引擎会把数据值误认为序列名称，导致图表显示错乱和垃圾标签。

## 坐标轴配置

### X 轴类型（`x_axis_type`）

| 值         | 使用场景                 |
| ---------- | ------------------------ |
| `time`     | 时间序列数据（默认）     |
| `category` | 离散分类                 |
| `value`    | 连续数值轴               |

各图表类型允许的值：`line_chart` 支持 time/value；`bar_chart` 和 `heatmap_chart` 支持 time/category；`scatter_chart` 支持全部三种。**`x_axis_type` 不是 `time` 的折线图/柱状图无法配置图表告警。**

### Y 轴类型（`y_axis_type`）— 仅限散点图

`scatter_chart` 还支持 `y_axis_type`：`value`（数值 Y 轴，默认）或 `category`（等距行）。其他图表类型会忽略此项。

### Y 轴刻度（`y_axis_scale`）

| 值       | 使用场景                       |
| -------- | ------------------------------ |
| `linear` | 大多数数据（默认）             |
| `log`    | 跨越多个数量级的数据           |

### Y 轴边界

| 设置         | 用途       | 示例                                                           |
| ------------ | ---------- | -------------------------------------------------------------- |
| `y_axis_min` | 强制最小值 | 百分比场景下设为 `0`                                           |
| `y_axis_max` | 强制最大值 | 搭配 `unit: "percent"`（0-1 数据）设为 `1`，0-100 数据设为 `100` |

**重要提示**：对于以比率（0-1）计算的百分比数据，请将 `y_axis_max` 设为 `1`，而不是 `100`。

## 缺失值处理（`treat_missing_values`）

**默认值：非堆叠图表用 `connected`，堆叠图表用 `previous`。** 仅当指标语义确实需要时才更改。

| 值             | 适用场景                                                                                                                               |
| -------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| `connected`    | **非堆叠默认项。** 桥接轮询间隙——适用于速率、仪表、百分比、延迟。漏采一次轮询 ≠ 零值。                                                |
| `previous`     | **堆叠默认项。** `connected` 会破坏堆叠效果（锯齿塌陷）。在样本间以阶梯状延续。                                                        |
| `zero`         | 稀疏事件图表，缺失时间桶确实表示“零事件”（罕见错误、限流次数、死锁），或数据源本身已 `.fill(0)`。                                      |
| `disconnected` | 用于检测中断——空白间隙本身就是关键信号。                                                                                               |

**云拉取指标（Azure / GCP / AWS / CloudWatch / Prometheus-pull）的关键提示**：数据缺失 ≠ 零事件。这些 API 按计划轮询，偶尔会漏掉一个时间桶。使用 `zero` 会造成看似宕机的虚假骤降。请默认使用 `connected`，仅在数据源确实填充零值时切换为 `zero`。

**堆叠限制**：当 `stacking` 为 `"stack"` 或 `"stack_to_100"` 时，仅支持 `"previous"` 和 `"zero"`。堆叠图表不支持 `"connected"` 和 `"disconnected"`。

## 堆叠（`stacking`）— 折线图/柱状图

| 值             | 行为                                                                                                                                      |
| -------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| `dont_stack`   | 重叠序列（折线图默认）                                                                                                                    |
| `stack`        | 堆叠序列（柱状图默认）                                                                                                                    |
| `stack_to_100` | 百分比堆叠：自动应用 `percent` 并在绘制时将每根柱子缩放到 100%，因此查询应返回原始数值（计数而非占比）                                    |

**规则**：仅对**互不重叠且共同构成整体的部分**进行堆叠（例如内存的 `Used + Cache + Free`——同时排除 `Total` 序列本身，否则会重复计算）。完整的堆叠决策规则（包括折线图默认堆叠的风格规范）位于 `dashboard-builder` 技能的“堆叠规则”中——当两个技能同时加载时，遵循其中的规则。

## 图例位置

优先使用 `"shown_below"`。可选项：`hidden`、`shown_below`、`shown_below_with_statistics`（折线图/柱状图/散点图：在每个序列名旁显示 min/mean/max）、`shown_right`。

## 各类图表专属设置

| 图表类型          | 关键设置                                                                                                                                                                                                                                  |
| ----------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `line_chart`      | `stacking` 参见上文堆叠章节（`dashboard-builder` 中折线图默认 `stack`）；`treat_missing_values`：非堆叠用 `"connected"` / 堆叠用 `"previous"`；`show_previous_period` 叠加前一周期用于对比                                              |
| `bar_chart`       | `stacking: "stack"`，`orientation: "vertical"` 或 `"horizontal"`                                                                                                                                                                          |
| `number_chart`    | 通过 `color_mode` 着色（加载 `chart-styling` 技能）。**从不显示序列标签**——图表标题是唯一可见标签，请让标题具备描述性。**包含 `{{time}}`**——数值图会在背景中渲染折线图。                                                                 |
| `table_chart`     | 参见下方**表格图表设置**                                                                                                                                                                                                                  |
| `pie_chart`       | 需要 `series_column` 和 `value_columns`                                                                                                                                                                                                   |
| `gauge_chart`     | `min`（默认 0）与 `max`（目标值，默认 1）——两者均需显式设置。对于 0-1 百分比值，使用 `unit: "percent"` 并设 `max: 1`                                                                                                                      |
| `heatmap_chart`   | `time_column`（X 轴）+ `x_axis_type`、`series_column`（Y 轴）+ `series_unit`（Y 轴标签单位）、单个 `value_columns` 项（单元格颜色）、`heatmap_color_mode`（见 `chart-styling` 技能）                                                      |
| `scatter_chart`   | `time_column`（X 轴）+ `x_axis_type`、`value_columns`（Y 轴）+ `y_axis_type`、`series_column` 分组数据点、`point_size_column` 控制点大小（默认 `"size"`）                                                                                 |
| `map_chart`       | 加载 `map-hierarchy-charts` 技能                                                                                                                                                                                                          |
| `hierarchy_chart` | 加载 `map-hierarchy-charts` 技能                                                                                                                                                                                                          |

所有图表都支持：`unit`（配合 `custom_unit: true` 可在支持列表之外使用字面量后缀）、`decimal_places: 2`、`legend`。例外：`table_chart` 会忽略图表级 `unit`——请改用 `column_units`。

## 样式与高级设置

关于序列颜色与顺序、数值图着色阈值、热力图颜色分类（`heatmap_color_mode` + `value_categories`）、仪表边界、Y 轴调优（`y_axis_auto_range`、对数刻度）、`show_previous_period`，以及完整的逐键设置参考与跨设置陷阱，请加载 `chart-styling` 技能。

## 柱状图配置

**两类柱状图——分别采用不同配置：**

1. **分类柱状图**（排行榜、Top 列表）——无时间维度：
   - `x_axis_type: "category"`（不要用 "time"——没有时间列）
   - `time_column: "series"`（指向分类/分组列，不要用 "time"）
   - `orientation: "horizontal"`（分类标签通常是名称）
   - 查询中不包含 `{{time}}`，仅按标签分组

2. **时间序列柱状图**（随时间变化的数值）——包含时间维度：
   - `x_axis_type: "time"`（默认）
   - `orientation: "vertical"`
   - 查询中包含 `{{time}} AS time` 与 `GROUP BY time, series`

**常见错误：**

- 在分类柱状图上使用 `x_axis_type: "time"`——会破坏渲染（不存在时间列）
- 在分类柱状图上使用 `time_column: "time"`——必须设为 `"series"`（分组列）
- 务必检查：查询中是否有 `{{time}}`？没有 -> `x_axis_type: "category"` + `time_column: "series"`

## 表格图表设置

表格图表会**独立格式化每一列**——它会忽略图表级的 `unit` 设置。请通过 settings 对象配置逐列单位和进度条高亮。

### `column_units`

为单个列设置单位。每个键为查询中的列别名，值为包含 `unit` 和 `custom_unit` 的对象：

```json
{
  "column_units": {
    "CPU usage": { "unit": "percent", "custom_unit": false },
    "Memory usage": { "unit": "percent", "custom_unit": false },
    "Uptime": { "unit": "s", "custom_unit": false },
    "Disk used": { "unit": "B_si", "custom_unit": false }
  }
}
```

列名必须与 SQL 别名完全一致。`unit` 的取值与图表级单位相同（参见上文“单位参考”）。

### `percentage_highlight_columns`

为百分比列（0-1 范围的数值）添加彩色进度条背景。传入列名数组：

```json
{
  "percentage_highlight_columns": ["CPU usage", "Memory usage"]
}
```

这会在每个单元格数值后渲染一条彩色水平条，方便一眼识别高低值。仅用于以百分比展示的 0-1 比率列。

## 地图与层级图

`map_chart` 和 `hierarchy_chart` 不属于时间序列图表，拥有独立的查询结构和设置——在创建这两类图表前，请先加载 `map-hierarchy-charts` 技能。

## 图表标题规范

- 始终使用句首大写风格（“CPU utilization by service”，而非“CPU Utilization By Service”）。标题中绝不出现单位——无论是裸露还是带括号——`unit` 设置会自动渲染后缀；标题说明的是“是什么”，而不是“是多少”（“CPU utilization”，而非“CPU utilization (%)”）。
- 切勿缩写普通单词（“Average query latency”，而非“Avg query latency”）。通用缩写（CPU、HTTP、DNS 等）可以使用；较窄领域的缩写（NIC、SDK、SLO、ADLS）不可使用——如果你在新人入职文档中会犹豫要不要用它，请写全称。此规则同时适用于标题和提示说明（tooltip）。
- 完整命名规范（缩写列表、领域缩写、禁止括号、“X by Y”句式、“&”与“and”的取舍）见 `dashboard-builder` 技能——请在每个仪表板、分节和图表标题中严格遵守。

## 解释说明（Tooltip）

以提示气泡的形式显示在图表标题旁。应极少使用——图表本身必须不依赖提示也能看懂。只有当提示能传授图表本身无法呈现的信息时才值得保留：例如非显而易见的阈值（“DiskPressure 在使用率达 85% 时触发——一旦触发，kubelet 会持续驱逐 Pod 直到使用率回落”）、不变量（“Capture backlog > 0 表示流水线处理落后”）、排障线索，或用一句话解释标题中的生僻术语（PTU、DLQ 等）。如果达不到这一标准，**请将该字段留空**——没有废话的图表更清爽。

**禁止出现的内容**（这些信息应通过图表视觉呈现，而非文字描述）：

- 指标的计算方式——聚合方式、比率公式、按标签展开等属于图表属性，不应写在提示中
- 该数值反映的是所选时间窗口（每个图表都是如此）
- 对图表标题的同义复述（“Availability — 显示资源的可用性”毫无价值，直接删掉）
- 单位解释或换算（交给 `unit` 设置处理）
- 图例中已经展示的内容
- 未经解释的缩写或内部黑话（如“tail latency events”、“poison-message queue”、“AppLevelReconnectStorm”）——请使用初次阅读该仪表板的客户也能看懂的通俗表达
- 任何指向仪表板外部的内容——其他工具、仪表板的来源、构建/评审流程、“之前这里是 X”。客户看到的只有仪表板本身，它必须自成体系。此规则同样适用于标题、分节标题和描述。

**标点规范**：单句提示 → 末尾不加句号；两句及以上 → 每句末尾都加句号。不要使用括号。不要使用代码风格符号（`=`、`→`、`&`、ASCII 图）——请改用自然语言表达（写“上限为 100”，不要写“caps = 100”）；真实数字（“高于 85%”）和惯用缩写（`vs.`、`e.g.`）可以使用。`vs.` 在提示和标题中始终要带句点。

## 常见错误

在创建或编辑图表之前，请阅读 `references/common-mistakes.md`（位于本技能目录下）：其中列出了会破坏图表的设置和查询错误（单位、百分比比率、图例、序列名、坐标轴边界）以及对应的正确做法。

## 仪表板布局

关于布局规范、行模板、坐标计算以及强制规划流程，请参阅 `dashboard-layout` 技能。

## 关键检查清单

创建每个图表之前：

- [ ] 已执行查询并验证返回数据并非全为 null
