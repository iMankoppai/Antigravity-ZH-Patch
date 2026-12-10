---
name: grafana-import
description: 从 grafana.com 模板导入 Grafana 仪表板，并将 PromQL 转换为 ClickHouse。当用户要求在 Better Stack 中导入、转换或重建 Grafana 仪表板时加载。
---

# Grafana 仪表板导入

## 快速开始

```bash
# 1. Get summary first (always start here)
node <this skill's directory>/scripts/extract-layout.js --dashboard <ID> --summary
node <this skill's directory>/scripts/extract-layout.js --file <path> --summary

# 2. Extract and build section-by-section
node <this skill's directory>/scripts/extract-layout.js --dashboard <ID> --section 1
# ... build section 1 charts ...
node <this skill's directory>/scripts/extract-layout.js --dashboard <ID> --section 2
# ... build section 2 charts ... and so on
```

## 工具准备

你需要 Better Stack 仪表板工具（`create_dashboard`、`add_chart_to_dashboard`、`set_dashboard_variable`）以及查询工具（`sources`、`source`、`metrics_schema`、`query`）。如果你的客户端按需加载工具，请在开始前先加载它们。

提取脚本位于本技能目录下的 `scripts/extract-layout.js`，使用 Node.js 18 或更高版本运行。如果无法运行脚本，请直接阅读导出的 JSON 并提取相同字段：分节、面板、查询、单位以及模板变量。

## 工作流

1. **提取摘要**：`node scripts/extract-layout.js --dashboard <ID> --summary` — 查看全部分节与面板数量
2. **核查指标**：`metrics_schema(id)` — 识别可用指标及其标签
3. **发现标签名**：`SELECT DISTINCT tags FROM {{source}} WHERE name = 'your.first.metric' LIMIT 5` — 始终使用真实数据中的精确标签名，切勿猜测
4. **创建仪表板**：`create_dashboard(source_id, name)`
5. **转换模板变量** — 针对 `templating.list` 中的每一项，使用 `set_dashboard_variable` 创建 Better Stack 变量，并在所有使用了 `$name` 的查询中通过可选 `[[ ]]` 子句引用它。绝不要直接省略。详见下方“模板变量转换”。
6. **逐节处理** — 针对每个分节：
   - 提取：`node scripts/extract-layout.js --dashboard <ID> --section <n>`
   - 使用下方转换规则编写查询（加载 `metrics-query` 技能）
   - 创建图表前先用 `query` 验证每条查询
   - 添加图表（加载 `chart-generation` + `dashboard-builder` 技能），始终传入 `height: 6` 和 `section: "Name"`
   - 完整建完当前分节后再进入下一分节

**查询转换检查清单：**

- 从提取输出中识别数据源类型（Prometheus 或 CloudWatch）
- 针对 PromQL：将 `rate()`/`irate()` 映射到正确的合并函数，处理 `sum by`/`avg by` 聚合
- 针对 CloudWatch：将 `statistics` 字段（Average/Sum/Maximum/Minimum）映射到正确的合并函数
- 检查是否存在需要 CTE 的多指标算术运算（`a / b`）

### 无数据模式（盲导入）

**仅在用户明确要求时使用**（例如“无数据导入”、“当前暂无指标”、“盲导入”）。切勿将其作为默认模式——始终优先走常规工作流。

当该服务在 Better Stack 中还没有指标数据时，无法执行查询验证。改为执行以下步骤：

1. **照常提取布局**：使用提取脚本提取结构
2. **跳过 `metrics_schema`**：无法从实时数据中发现指标或标签
3. **从 Grafana 查询推导指标名称：**
   - PromQL 指标：原样使用（Prometheus 指标在 Better Stack 中保留原名）
   - CloudWatch 指标：将 `namespace/metricName` 转换为带后缀的下划线格式（参见 `references/cloudwatch-translation.md`）
4. **从查询推导标签名称：**
   - PromQL `by (label)` → `label('label')`（Prometheus 标签保留原名）
   - CloudWatch `dimensions` → `label('snake_case')`（CloudWatch 标签使用 snake_case）
5. **按已知模式构建查询** — 遵守本技能中的全部转换规则
6. **创建图表前逐条自查 SQL：**
   - 逐字重读整条 SQL
   - 检查：`{{time}}` 是否只出现在 `dt` 处于作用域内的位置？（陷阱 #1）
   - 检查：`value_columns` 是否与 SQL 别名完全一致？（不匹配 = 图表显示空白。SQL 使用了描述性别名时切勿保留默认值 `["value"]`。）
   - 检查：合并函数是否与统计方式/聚合方式匹配？
   - 检查：当查询按标签执行了 GROUP BY 时，是否设置了 `series_column`？
   - 检查：对于 `unit: "percent"`，数值是否落在 0–1？（需要时除以 100）
7. **创建仪表板与图表** — 遵守全部布局规则、`height: 6` 与分节命名规范
8. **无法交叉验证** — 当前没有可供比对的数据

**核心原则：** 在无数据模式下，查询可能暂时没有数据返回，但必须在**结构上完全正确**，确保数据一经流入即可正常出图。一条语法错误、列名错误或漏掉 GROUP BY 的坏查询，比根本不建图表更糟糕。

---

## 解读提取脚本输出

提取脚本会列出每个面板的类型、查询与布局信息：

```
- **Panel Title** | chart_type (Grafana: grafana_type) | unit | x:N y:N w:N h:N {settings}
  `PromQL expression` → "Legend format"
```

对于 CloudWatch 面板则显示为：

```
- **Panel Title** | chart_type (Grafana: grafana_type) | unit | x:N y:N w:N h:N {settings}
  CW: AWS/RDS.CPUUtilization [Average] dims: DBInstanceIdentifier=$dbinstance
```

**每个面板的决策树：**

1. **判断数据源类型** — Prometheus（包含 `expr`）还是 CloudWatch（包含 `namespace.metricName`）：
   - PromQL → 使用 PromQL 转换规则
   - CloudWatch → 使用 `references/cloudwatch-translation.md` 中的 CloudWatch 转换规则
   - 两者均使用 `label()` 访问标签/维度

2. **判断面板类型** — 决定 Better Stack 图表类型：
   - `timeseries` / `graph` → `line_chart`（默认）
   - `timeseries` 且 `drawStyle: bars` → 带时间维度的 `bar_chart`
   - `timeseries` 且 `stacking: normal` → `line_chart` 并设 `stacking: "stack"`
   - `stat` / `singlestat` → `number_chart`，单一标量值
   - `gauge` / `bargauge` → `gauge_chart` 或 `bar_chart`
   - `table` → `table_chart`
   - `piechart` → `pie_chart`
   - `barchart` → `bar_chart`（分类柱状图，无时间维度）
   - `heatmap` → `heatmap_chart`

3. **检查 PromQL 中的 `by (labels)` 或多维度 CloudWatch：**
   - 存在 → 添加基于标签的 `series` 列并加入 GROUP BY
   - 不存在 → 单序列图表

4. **区分瞬时查询（instant）与范围查询（range）：**
   - `instant: true` 或 stat/gauge 面板 → 无 `{{time}}`，标量结果
   - 范围查询或 timeseries 面板 → 需要 `{{time}} AS time` 与 `GROUP BY time`

---

## PromQL → ClickHouse 转换

### 函数映射

| PromQL                  | 折线图                      | 仪表图/数值图                          |
| ----------------------- | --------------------------- | -------------------------------------- |
| `rate(metric[5m])`      | `avgMerge(rate_avg)`        | `avgMerge(rate_avg)`                   |
| `irate(metric[5m])`     | `avgMerge(rate_avg)`        | 子查询上的 **`argMax(rate, time)`**    |
| `metric`（gauge）       | `avgMerge(value_avg)`       | 子查询上的 `argMax(value, time)`       |
| `sum(...)` / `avg(...)` | CTE + `sum()`/`avg()`       | 同左                                   |
| `count by (label)`      | `uniqExact(label('label'))` | 同左                                   |
| `clamp_min(x, 0)`       | `greatest(x, 0)`            | 同左                                   |
| `clamp_max(x, 100)`     | `least(x, 100)`             | 同左                                   |

### 为何仪表图中的 `irate()` 需要 `argMax`

| 函数                            | 计算含义                     |
| ------------------------------- | ---------------------------- |
| Prometheus `irate()`            | 基于最后 2 个样本的瞬时速率  |
| ClickHouse `avgMerge(rate_avg)` | 整个时间窗口内的平均速率     |

使用 `argMax(rate, time)` 获取最近一个时间桶的速率（与 Prometheus 吻合度可达 90–99%）。

### 随时间聚合

| PromQL                      | ClickHouse            |
| --------------------------- | --------------------- |
| `avg_over_time(metric[5m])` | `avgMerge(value_avg)` |
| `max_over_time(metric[5m])` | `maxMerge(value_max)` |
| `min_over_time(metric[5m])` | `minMerge(value_min)` |

### 算术运算

| PromQL                | ClickHouse                                              |
| --------------------- | ------------------------------------------------------- |
| `metric_a / metric_b` | CTE + `sumIf(value, name='a') / sumIf(value, name='b')` |
| `metric * 100`        | `avgMerge(value_avg) * 100`                             |
| `1 - metric`          | `1 - avgMerge(value_avg)`                               |

### 标签访问

所有指标类型（Prometheus、CloudWatch、Collector）统一使用 `label('tag_name')` 访问标签：

```sql
-- Access a tag
label('device') AS series

-- Filter by tag
WHERE label('mode') = 'idle'

-- Group by tag
GROUP BY label('device')
```

**Prometheus 标签保留原名** — `instance`、`job`、`device`、`mode`、`cpu` 等，务必通过测试查询验证。

**CloudWatch 维度采用 snake_case** — `DBInstanceIdentifier` → `db_instance_identifier`。完整映射见 `references/cloudwatch-translation.md`。

### PromQL 变量转换

| Grafana 标记       | ClickHouse 处理方式                                           |
| ------------------ | ------------------------------------------------------------- |
| `$__rate_interval` | 忽略 — `{{time}}` 自动处理分桶                                |
| `$__interval`      | 忽略                                                          |
| `{label="$var"}`   | `[[ AND label('label') = {{var}} ]]`（单值变量）              |
| `{label=~"$var"}`  | `[[ AND match(label('label'), {{var}}) ]]`（多值变量）        |
| `{job="$job"}`     | `[[ AND label('job') = {{job}} ]]`                            |

切勿直接省略 `$var` 标签过滤条件——请将每个变量重建为仪表板变量，并用可选的 `[[ ]]` 子句引用。详见下方“模板变量转换”。

### 模板变量转换

Grafana 的 `templating.list` 变量（顶部的 `$var` 下拉选择器）必须重建为 **Better Stack 仪表板变量**——变量只有在被查询引用时才会显示，因此以下两步缺一不可。

针对 `templating.list` 中的每一项（跳过 `type: interval` → `{{time}}` 已处理；跳过 `datasource`/`adhoc`）：

1. **使用 `set_dashboard_variable` 创建变量**（类型参考见 `dashboard-builder` 技能 → “仪表板模板变量”）：
   - `type: query`（如 `label_values(node_cpu_seconds_total, instance)`）→ `multi_select_with_sql`（若 `multi: false` 则用 `select_with_sql`），`sql_definition: "label('<label>')"`，其中 `<label>` 为变量查询的标签（Prometheus 标签保留原名；CloudWatch 维度转为 snake_case）。
   - `type: custom`（固定选项）→ `select_value`，`default_values: [选项值数组]`。
   - `type: constant` / `textbox` → `string`，`default_values: [值]`。
2. **在所有用过 `$name`（或 `${name}` / `[[name]]`）的查询中以可选 `[[ ]]` 子句引用它**，确保未选中任何项时图表仍可正常渲染（对应 Grafana 的“All”默认行为）：
   - 多选：`[[ AND match(label('<label>'), {{name}}) ]]`
   - 单选：`[[ AND label('<label>') = {{name}} ]]`

变量名称沿用 Grafana 变量的 `name`。

示例：`templating.list: [{ name: "instance", type: "query", query: "label_values(node_cpu_seconds_total, instance)", multi: true }]`，PromQL 为 `rate(node_cpu_seconds_total{instance=~"$instance"}[5m])`：

1. `set_dashboard_variable(dashboard_id, name: "instance", variable_type: "multi_select_with_sql", sql_definition: "label('instance')")`
2. `SELECT {{time}} AS time, label('instance') AS series, avgMerge(rate_avg) AS "CPU" FROM {{source}} WHERE name = 'node_cpu_seconds_total' [[ AND match(label('instance'), {{instance}}) ]] GROUP BY time, series`

---

## CloudWatch → ClickHouse 转换

对于 CloudWatch 面板，请阅读 `references/cloudwatch-translation.md`（位于本技能目录下）：包含指标名转换、统计量映射、`Sum` 统计量与隐藏维度、维度映射与过滤，以及指标算术运算。

## 面板类型映射

| Grafana 面板                    | Better Stack 图表 | 说明                                                                                           |
| ------------------------------- | ----------------- | ---------------------------------------------------------------------------------------------- |
| `timeseries`                    | `line_chart`      | 默认；带 `{{time}}` 的时间序列                                                                 |
| `timeseries` (drawStyle: bars)  | `bar_chart`       | 时间序列柱状图 — 需要 `{{time}}`                                                               |
| `timeseries` (stacking: normal) | `line_chart`      | `stacking: "stack"`                                                                            |
| `graph`（旧版）                 | `line_chart`      | 与 timeseries 相同                                                                             |
| `stat`                          | `number_chart`    | 单一数值，无时间轴                                                                             |
| `singlestat`（旧版）            | `number_chart`    | 与 stat 相同                                                                                   |
| `gauge`                         | `gauge_chart`     |                                                                                                |
| `bargauge`                      | `gauge_chart`     |                                                                                                |
| `table` / `table-old`           | `table_chart`     | 逐列设置 `column_units`，比率列设置 `percentage_highlight_columns`（见 `chart-generation` 技能） |
| `barchart`                      | `bar_chart`       | 分类柱状图，无时间维度                                                                         |
| `piechart`                      | `pie_chart`       |                                                                                                |
| `heatmap`                       | `heatmap_chart`   |                                                                                                |

**跳过：** `text`、`row`、`news`、`dashlist`、`alertlist`、`annolist`、`logs`、`nodeGraph`、`traces`、`flamegraph`、`canvas`、`geomap`

### 柱状图配置

Grafana 的 **`barchart`** → 分类柱状图（无 `{{time}}`）；**`timeseries` 且 drawStyle 为 bars** → 时间序列柱状图。请按 `chart-generation` 技能中的“柱状图配置”进行设置（分类柱状图需设 `x_axis_type: "category"` + `time_column: "series"`）。

---

## 单位映射（Grafana → Better Stack）

| Grafana 单位        | Better Stack 单位 | 说明                                                                                         |
| ------------------- | ----------------- | -------------------------------------------------------------------------------------------- |
| `bytes`, `decbytes` | `B_si`            |                                                                                              |
| `bits`, `decbits`   | `bps`             | 仅当为速率时；否则使用 `B_si`                                                                |
| `Bps` (bytes/sec)   | `B_si`            |                                                                                              |
| `bps` (bits/sec)    | `bps`             | PromQL 需 `* 8` 将字节转为比特                                                               |
| `s`                 | `s`               |                                                                                              |
| `ms`                | `ms`              |                                                                                              |
| `us`, `µs`          | `μs`              |                                                                                              |
| `ns`                | `ns`              |                                                                                              |
| `percent`           | `percent`         | **Grafana `percent` 输入为 0–100；Better Stack `percent` 输入为 0–1。必须除以 100**          |
| `percentunit`       | `percent`         | Grafana `percentunit` 输入为 0–1 — 直接映射，无需换算                                        |
| `short`             | `shortened`       |                                                                                              |
| `none`              | `shortened`       |                                                                                              |
| `ops`, `iops`       | `e/s`             |                                                                                              |
| `reqps`             | `rps`             |                                                                                              |
| `locale`            | `shortened`       |                                                                                              |
| `celsius`           | （自定义）        | 仅作最后手段 — 使用 `unit: "none"` 并在标题中注明 "°C"                                       |
| `hertz`             | `e/s`             |                                                                                              |

**始终优先选用预定义单位。** 上表已涵盖几乎所有 Grafana 单位。只要存在对应的 Better Stack 预定义单位就绝不要使用 `custom_unit`（例如用 `B_si` 而非 `custom_unit: "bytes"`，用 `e/s` 而非 `custom_unit: "/s"`，用 `B_si/s` 而非 `custom_unit: "bytes/sec"`）。自定义单位缺乏自动缩放且格式较差，仅适用于 °C 这类确实无预定义单位的特殊情形。

**关键提示：Grafana `percent` 与 `percentunit` 的区别：**

- Grafana `percent` → 数值范围为 0–100；Better Stack `percent` 期望 0–1。**务必在查询中除以 100**，否则 40% 会显示成 4000%。
- Grafana `percentunit` → 数值范围为 0–1，直接映射到 Better Stack `percent`，无需换算。

**计数的默认单位：** 连接数、查询数、事务数等整数指标应使用 `unit: "shortened"` 实现自动缩放（1.5K、2.3M）。切勿让计数指标的单位留空。

---

## 命名规范

遵循 `dashboard-builder` 技能的命名规则（句首大写、禁止缩写、标题不含单位或括号）。Grafana 模板经常使用 "Avg"/"Max"/"Config" 和带括号的单位（如 "Output events bytes rate (bytes/sec)"）——务必在创建图表时展开缩写并剔除单位。

---

## 折线图查询模式

在编写面板查询前，请阅读 `references/chart-patterns.md`（位于本技能目录下）：其中包含完整的 PromQL 与 CloudWatch → ClickHouse 转换示例，涵盖折线图（计数器速率、按标签求和、算术运算、复合序列、字节转比特）以及仪表图/数值图（irate、瞬时值、运行时间、静态数值、Grafana Stat 的 `reduceOptions`）。

## 布局转换

- **Grafana 网格：** 24 列 → 将 x 和 w 除以 2 映射到 Better Stack 的 12 列网格
- **高度：** 一律使用 `height: 6`（忽略 Grafana 原高度）
- **行分组（Rows）：** `type: "row"` 面板 → 转为 `section: "Row Title"`

随后套用 `dashboard-layout` 技能的规则与规划流程（每行宽和为 12、优先每行 3 图、禁止全宽图、禁止孤儿行、数值图宽度 ≤ w:4）。

---

## 补充规则

关于 `series_column`、`value_columns`、`legend`、分节归类、饼图、堆叠以及 `treat_missing_values`，请参阅 `dashboard-builder` 技能。

**导入专属提示：** 延迟指标——在执行任何单位换算前，务必先用 `query` 核实源指标的原生单位。有些指标以秒计（→ `* 1000`，`unit: "ms"`），有些则本身就是毫秒。切勿主观臆断。

---

## 常见陷阱

1. **嵌套查询中的宏** — `{{time}}`、`label()`、`{{source}}` 只能直接作用于 `{{source}}`，不可用于外层查询。详见 `dashboard-builder` 技能。

2. **禁止嵌套聚合** → 对于 `sum by (label)(rate(...))` 模式请使用 CTE。

3. **运行时间/时间戳** → 使用 `maxMerge(value_max)` 而非 `avgMerge(value_avg)`。

4. **仪表图/数值图需要序列标签** → 始终包含 `'Label' AS series`。数值图仅显示图表标题，因此标题务必具有描述性。

5. **务必先验证查询** — 创建图表前必须先运行 `query`。事后排查坏图比事前验证耗时得多。
