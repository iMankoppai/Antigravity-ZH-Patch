---
name: dashboard-layout
description: Better Stack 仪表板布局权威指南——涵盖网格系统、布局规则、行模板、规划流程、坐标计算与分节操作。在创建或修改仪表板布局时加载。
---

# 仪表板布局指南

本文档是所有布局决策的唯一权威来源，供 `dashboard-builder` 和 `grafana-import` 技能共同引用。

## 网格系统

Better Stack 仪表板采用 **12 列网格**。每张图表拥有 `(x, y, w, h)` 坐标：

- `x`：列位置（0-11）
- `y`：行位置（从 0 开始）
- `w`：列宽（每行之和必须等于 12）
- `h`：行高（统一为 6——参见下方“高度”章节）

**分节标题（Section header）**在 y 坐标空间中正好占据 1 行高度（h=1）。分节内的图表从 `section_y + 1` 开始排列。

## 高度

**所有图表统一使用 `height: 6`。** 务必显式传入 `height: 6`——默认值为 8，过高。

### 最小图表高度

| 最小高度 | 图表类型                                                                                |
| -------- | --------------------------------------------------------------------------------------- |
| 6 单位   | `line_chart`, `bar_chart`, `scatter_chart`, `heatmap_chart`, `gauge_chart`, `map_chart` |
| 4 单位   | `pie_chart`, `number_chart`, `table_chart`, `tail_chart`                                |
| 2 单位   | `static_text_chart`, `text_chart`                                                       |
| 1 单位   | 分节（sections）                                                                        |

## 布局规则（按优先级排序）

以下规则按优先级排列。当两条规则发生冲突时，优先级更高者胜出。

**规则 1（最高）：禁止垂直空隙。** 每一行都必须填满，同一分节内图表之间不允许出现空行。

**规则 2：禁止水平留白。** 每一行的宽度总和必须恰好等于 12 个列宽单位，右侧不留空缺。

**规则 3：禁止全宽图表。** 单张图表独占 `w:12` 几乎总是错误的。如果出现落单图表，应将其上提与上一行共享空间，或下移并入下一行。例外：确实需要全宽展示的表格或热力图。

**规则 4：禁止孤儿行。** 如果最后一行图表数量少于上方各行，请将其合并进上一行。每行最多排 4 张图表完全可以接受。

**规则 5：同行内等宽排布。** 同一行中的图表应尽可能等宽：

- 2 张图表 -> w:6 + w:6
- 3 张图表 -> w:4 + w:4 + w:4
- 4 张图表 -> w:3 + w:3 + w:3 + w:3

仅在为满足规则 1-4 所必需时才可放宽此条。

**规则 6：优先每行 3 张图表。** 这是最理想的密度。折线图每行 2 张也可接受；数值图/仪表图每行 4 张也可接受；每行 1 张仅作为最后手段。

## 数值图（KPI）规则

数值图应保持紧凑——绝不应与折线图或柱状图一样宽：

- **最大宽度：w:4。** 数值图应设为 `w:3`（默认）或 `w:4`，切勿更宽。
- **混合行：** 当数值图与折线图/柱状图共处一行时，保持数值图较窄，将剩余宽度分配给折线图/柱状图。

示例：

- 1 数值 + 1 折线 -> Number(w:3) + Line(w:9) = 12
- 1 数值 + 2 折线 -> Number(w:3) + Line(w:5) + Line(w:4) = 12
- 2 数值 + 1 折线 -> Number(w:3) + Number(w:3) + Line(w:6) = 12

## 行模板

请选用以下经过核准的行配置方案：

```
3 line/bar charts:        w:4 + w:4 + w:4 = 12   (best overall)
2 line/bar charts:        w:6 + w:6 = 12          (acceptable)
4 number charts:          w:3 + w:3 + w:3 + w:3 = 12
3 number charts:          w:4 + w:4 + w:4 = 12
1 number + 1 line:        w:3 + w:9 = 12          (number stays narrow)
2 numbers + 1 line:       w:3 + w:3 + w:6 = 12
3 numbers + 1 line:       w:2 + w:2 + w:2 + w:6 = 12  (line takes half)
1 number + 2 lines:       w:3 + w:5 + w:4 = 12    (or w:4 + w:4 + w:4)
4 mixed (overflow merge):  w:3 + w:3 + w:3 + w:3 = 12
```

## 布局规划流程（强制执行）

图表在分节内会自动按从左到右、从上到下的顺序排布，因此**创建顺序 = 显示顺序**。请先规划、再优化，最后创建。

**第 1 步 — 起草。** 列出该分节的全部图表及默认宽度，将它们分配到总宽为 12 的各行中。

**第 2 步 — 优化。** 审查草案并修复违规项，按以下顺序逐条核查：

- 是否有某一行只有单张 `w:12` 图表？-> 与其他行合并（规则 3）
- 是否存在图表数少于上方行的孤儿末行？-> 并入上一行（规则 4）
- 是否有数值图宽于 `w:4`？-> 缩小它，把空间让给相邻的折线图/柱状图
- 同行内宽度是否不均（如 `w:4 + w:8`）？-> 尝试调整为 `w:6 + w:6` 或 `w:4 + w:4 + w:4`
- 是否有两行 2 图可以重排为一行 3 图 + 一行 1 图？-> 重新分配

**第 3 步 — 记录规划。** 创建图表前输出最终布局方案——使用如下紧凑的行列表，而非面向用户的长篇说明：

```
Section: "CPU & memory"
  Row 1: Avg CPU utilization (number, w:3) + Avg freeable memory (number, w:3) + Avg connections (number, w:3) + Avg disk queue depth (number, w:3) = 12
  Row 2: CPU utilization over time (line, w:4) + Freeable memory over time (line, w:4) + Disk queue depth over time (line, w:4) = 12
  Row 3: CPU by instance (bar, w:4) + Freeable memory by instance (bar, w:4) + Disk queue depth by instance (bar, w:4) = 12
```

**第 4 步 — 严格按行序创建图表。** 第 1 行从左到右，再第 2 行从左到右，以此类推。所有图表统一 `height: 6`。

### 优化示例

**全宽图表（规则 3）：**

```
DRAFT (bad):
  Row 1: Line(w:6) + Line(w:6) = 12
  Row 2: Line(w:6) + Line(w:6) = 12
  Row 3: Bar(w:12) = 12              <- Rule 3: full-width

OPTIMIZED:
  Row 1: Line(w:4) + Line(w:4) + Line(w:4) = 12
  Row 2: Line(w:4) + Line(w:4) + Bar(w:4) = 12
```

**孤儿末行（规则 4）：**

```
DRAFT (bad):
  Row 1: Line(w:4) + Line(w:4) + Line(w:4) = 12
  Row 2: Line(w:4) + Line(w:4) + Line(w:4) = 12
  Row 3: Bar(w:12) = 12              <- Rule 3 + Rule 4: orphan

OPTIMIZED:
  Row 1: Line(w:4) + Line(w:4) + Line(w:4) = 12
  Row 2: Line(w:3) + Line(w:3) + Line(w:3) + Bar(w:3) = 12
```

**数值图过宽：**

```
DRAFT (bad):
  Row 1: Number(w:6) + Line(w:6) = 12   <- number chart way too wide

OPTIMIZED:
  Row 1: Number(w:3) + Line(w:9) = 12   <- number stays compact
```

---

## 坐标计算

### 分节位置计算

每个分节的 y 坐标由上一分节的内容决定：

```
section_y = previous_section_y + 1 (header) + (num_chart_rows * row_height)
```

以 `h=6` 图表为例：

- 分节 A 位于 `y=0`：含 1 行图表 -> 下一分节位于 `0 + 1 + 6 = 7`
- 分节 B 位于 `y=7`：含 2 行图表 -> 下一分节位于 `7 + 1 + 12 = 20`
- 分节 C 位于 `y=20`：含 1 行图表 -> 下一分节位于 `20 + 1 + 6 = 27`

### 图表位置计算

分节内的图表从 `section_y + 1` 开始：

```
chart_y = section_y + 1 + (row_within_section * row_height)
```

当存在多个分节时，每张图表的绝对 y 坐标需计入其上方所有分节标题的高度：

```
chart_y = (row_index * row_height) + number_of_section_headers_above
```

### 完整计算示例（5 个分节、8 行图表、h=6）

| 行号 | 上方分节数   | 图表 y 坐标   |
| ---- | ------------ | ------------- |
| 0    | 1 (Overview) | 0\*6 + 1 = 1  |
| 1    | 1            | 1\*6 + 1 = 7  |
| 2    | 2 (+Errors)  | 2\*6 + 2 = 14 |
| 3    | 3 (+Cache)   | 3\*6 + 3 = 21 |
| 4    | 3            | 4\*6 + 3 = 27 |
| 5    | 4 (+Traffic) | 5\*6 + 4 = 34 |
| 6    | 4            | 6\*6 + 4 = 40 |
| 7    | 5 (+Edge)    | 7\*6 + 5 = 47 |

分节标题分别位于：y=0、y=13（0+1+12）、y=20（13+1+6）、y=33（20+1+12）、y=46（33+1+12）。

---

## 分节操作

### 向新仪表板添加分节

构建新仪表板时，直接使用 `add_chart_to_dashboard` 的 `section` 参数即可。分节会自动创建，图表也会在其下自动定位，无需手动计算坐标。

### 对已有仪表板重排分节

目前没有直接移动或重排分节的工具。可靠的操作模式为：

1. 调用 `dashboard` — 记录当前所有图表和分节的位置
2. 对每个分节调用 `remove_dashboard_section` — 清除全部分节标题
3. 调用 `move_charts`（原子操作）— 将全部图表移动到新的 y 坐标
4. 调用 `add_dashboard_section` — 从上到下（y 值从小到大）依次添加新分节标题。每添加一个分节都会自动将位于其 y 坐标及下方的全部内容下移 1 行。
5. 调用 `dashboard` — 校验最终状态；如有误则从第 2 步重做

### 注意事项

**`move_charts` 会拒绝同一 y 坐标下的名称重叠。** 如果图表名称和分节名称处于同一 y 坐标，`move_charts` 会拒绝移动。移动图表前请先移除冲突的分节标题。

**删除图表会触发自动重排。** 删除某张图表后，该行剩余图表可能会被打散。请立即通过 `move_charts` 以原子方式重新定位受影响行中的所有剩余图表。

**`add_dashboard_section` 始终会将下方内容下移。** 该行为无法关闭。在已有定位图表的仪表板上添加分节时，务必从上到下依次添加，使每次位移都能正确级联。

---

## 布局校验清单

审计仪表板时，请核对以下 8 项：

1. **分节对齐**：每个分节的第一张图表位于 `section_y + 1`
2. **行完整性**：每一行宽度总和恰好为 `w=12`
3. **无垂直空隙**：同一分节内各行紧邻（`prev_y + h = next_y`）
4. **无重叠**：不存在两张图表共用同一网格单元
5. **分节间距**：`next_section_y = current_section_y + 1 + (rows * h)`
6. **图表分节归属**：`chart_y >= section_y + 1` 且 `chart_y < next_section_y`
7. **高度**：除 `static_text` 可更矮外，所有图表均为 `h=6`
8. **数值图**：没有任何数值图宽度超过 `w:4`

## 常见布局错误

| 错误                       | 修复方式                                     |
| -------------------------- | -------------------------------------------- |
| 图表与分节标题位于同一 y   | 图表必须位于 `section_y + 1`                 |
| 行宽之和不等于 12          | 调整各图宽度以填满整行                       |
| 单张 `w:12` 图表           | 与相邻行合并或拆分                           |
| 孤儿末行                   | 合并进上一行                                 |
| 数值图宽度为 `w:6` 或更宽  | 缩小为 `w:3` 或 `w:4`                        |
| 重排时忽略了分节标题高度   | 每个图表行上方每有一个分节标题就加 `+1` 偏移 |
| 删除图表后未重新排列该行   | 删除后立即使用 `move_charts` 重排            |
