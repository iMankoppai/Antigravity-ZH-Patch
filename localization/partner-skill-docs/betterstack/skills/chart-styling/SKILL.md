---
name: chart-styling
description: Better Stack 图表样式与高级设置参考——涵盖序列颜色与顺序、数值图着色阈值、热力图颜色分类、仪表边界、Y 轴调优、自定义单位，以及逐键设置表与跨设置陷阱。当需要超出默认值的图表外观配置，或不确定某个设置键适用于哪种图表类型时加载。
---

# 图表样式与高级设置

本指南详细说明图表工具所支持的各类 `settings` 键（补充 `chart-generation` 技能中未覆盖的高级部分）。工具 schema 中的描述有意保持精简——本文档是关于语义、默认值及各图表类型适用性的权威参考。

## 逐键参考

| 键                                   | 适用图表类型                        | 取值 / 默认值                                                                   | 说明                                                                                                                                                       |
| ------------------------------------ | ----------------------------------- | ------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `unit` + `custom_unit`               | 除表格外所有类型                    | 任意支持的单位 / `auto`                                                         | `custom_unit: true` 将 `unit` 原样渲染为字面量后缀，不做自动缩放                                                                                           |
| `decimal_places`                     | 所有类型                            | 数值，默认 `2`                                                                  |                                                                                                                                                            |
| `time_column`                        | line, bar, number, scatter, heatmap | 默认 `"time"`                                                                   | 尽管名为 time，实为 X 轴列；分类柱状图应将其指向分组列                                                                                                     |
| `x_axis_type`                        | line, bar, scatter, heatmap         | `time`（默认）, `value`, `category`                                             | line：time/value；bar 与 heatmap：time/category；scatter：三者均可                                                                                         |
| `y_axis_type`                        | 仅 scatter                          | `value`（默认）, `category`                                                     |                                                                                                                                                            |
| `point_size_column`                  | 仅 scatter                          | 默认 `"size"`                                                                   | 用于控制各数据点大小的列                                                                                                                                   |
| `y_axis_min` / `y_axis_max`          | line, bar                           | 数值                                                                            | 配合百分比单位的 0-1 比率数据时，`y_axis_max: 1`                                                                                                           |
| `y_axis_auto_range`                  | 仅 line                             | `include_zero`（默认）, `fit_data`                                              | 数值远离零时使用 `fit_data`；当 `y_axis_scale` 为 `log` 时隐藏                                                                                             |
| `y_axis_scale`                       | line, bar, scatter                  | `linear`（默认）, `log`                                                         |                                                                                                                                                            |
| `min` / `max`                        | 仅 gauge                            | 默认 `0` / `1`                                                                  | `max` 为目标值；未设置 `max` 时会回退到数据最大值                                                                                                          |
| `treat_missing_values`               | line, number                        | `connected`, `disconnected`, `zero`, `previous`                                 | 限制条件见“跨设置陷阱”                                                                                                                                     |
| `stacking`                           | line, bar                           | `dont_stack`, `stack`, `stack_to_100`                                           | line 不支持 `stack_to_100`                                                                                                                                 |
| `orientation`                        | 仅 bar                              | `vertical`（默认）, `horizontal`                                                | 水平方向适合分类排行榜                                                                                                                                     |
| `legend`                             | line, bar, pie, scatter             | `hidden`, `shown_below`（默认）, `shown_below_with_statistics`, `shown_right`   | `shown_below_with_statistics` 会为每个序列附带 min/mean/max（line/bar/scatter）                                                                            |
| `series_colors`                      | line, bar, scatter, pie             | 序列名 → hex 颜色的映射                                                         |                                                                                                                                                            |
| `series_order`                       | line, bar, scatter, pie             | 序列名数组                                                                      | 显式指定展示顺序                                                                                                                                           |
| `show_previous_period`               | 仅 line                             | 布尔值                                                                          | 叠加前一周期作为对比序列                                                                                                                                   |
| `column_units`                       | table                               | 列名 → `{ unit, custom_unit }` 映射                                             | 表格会忽略图表级 `unit`；详见 `chart-generation` 的“表格图表设置”                                                                                          |
| `percentage_highlight_columns`       | 仅 table                            | 列名数组                                                                        | 为 0-1 比率列渲染单元格内进度条                                                                                                                            |
| `series_unit` + `series_custom_unit` | 仅 heatmap                          | 与 `unit` 取值相同                                                              | 格式化 Y 轴标签                                                                                                                                            |
| `heatmap_color_mode`                 | 仅 heatmap                          | `gradient`（默认）, `categorized`                                               |                                                                                                                                                            |
| `value_categories`                   | 仅 heatmap                          | 单元格值 → `{ label, color }` 映射                                              | 仅在 `categorized` 模式下生效                                                                                                                              |
| 地图与层级图专用键                   | map, hierarchy                      |                                                                                 | `location_column`, `location_label`, `label_column`, `group_by_columns`, `palette`, `min_value`/`max_value`, `link_template` — 加载 `map-hierarchy-charts` |

## 序列颜色与顺序

适用于折线图/柱状图/散点图/饼图：

- `series_colors` — 按序列覆写颜色，格式为“序列名 → CSS 十六进制颜色”的映射：`{ "api": "#22c55e", "worker": "#ef4444" }`。应克制使用，默认调色板通常已经合适。合理用法包括：语义配色（错误用红色、成功用绿色）或让同一实体在多张图表中保持固定颜色。
- `series_order` — 显式指定显示顺序，值为序列名数组。

## 数值图着色

`color_mode` 用于为渲染后的数值着色：

| `color_mode`     | 效果                         | 配套设置                                                                                                       |
| ---------------- | ---------------------------- | -------------------------------------------------------------------------------------------------------------- |
| `auto`           | 默认中性色                   | —                                                                                                              |
| `high_green`     | 高值为绿色，低值为红色       | `color_upper_threshold`（高于此值变绿），`color_lower_threshold`（介于两者间变黄，低于此值变红）               |
| `high_red`       | 高值为红色，低值为绿色       | 相同阈值，颜色反转                                                                                             |
| `specific_words` | 按字符串值匹配着色           | `color_green_words`, `color_yellow_words`, `color_red_words` — 逗号分隔值；未匹配到的内容渲染为蓝色            |

示例——错误率升高时变红的 KPI：`{ "color_mode": "high_red", "color_upper_threshold": 5, "color_lower_threshold": 1 }`。

## 热力图颜色

- `heatmap_color_mode: "gradient"`（默认）— 单元格颜色随数值渐变。
- `heatmap_color_mode: "categorized"` — 通过 `value_categories` 为每个精确单元格值分配固定颜色，格式为“单元格值 → `{ label, color }`”映射。例如 HTTP 状态码：`{ "200": { "label": "OK", "color": "#22c55e" }, "500": { "label": "Server error", "color": "#ef4444" } }`。

使用 `series_unit` 格式化 Y 轴标签（取值与 `unit` 相同；如需字面量后缀可搭配 `series_custom_unit: true`）。

## 仪表边界

`min`（默认 0）与 `max`（默认 1）——两者均需显式设置。`max` 是仪表填充指向的目标值；若未设置，渲染器会回退到数据最大值，导致仪表看起来总是满格。对于 0-1 百分比值，请使用 `unit: "percent"` 并设置 `max: 1`。

## 跨设置陷阱

以下是图表编辑器会自动改写或会破坏其他功能的组合——请首次配置时就设置正确：

- 折线图上的 `stacking: "stack"` 会强制 `treat_missing_values` 为 `zero`/`previous`（`connected` 会破坏堆叠并被自动改写为 `zero`）。
- 柱状图上的 `stacking: "stack_to_100"` 会将 `unit` 覆写为 `percent`。
- **`x_axis_type` 不是 `time` 的折线图/柱状图无法配置图表告警**——如需告警，请保持为 `time`。
- `number_chart` 永远不会渲染 `disconnected` 断档。
- 使用 `unit: "percent"` 的层级图在未设置边界时会自动填充 `min_value: 0` / `max_value: 1`。
- 更改热力图的数值列会清空其 `value_categories`。
