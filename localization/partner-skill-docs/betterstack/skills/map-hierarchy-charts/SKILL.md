---
name: map-hierarchy-charts
description: Better Stack map_chart（地理地图）与 hierarchy_chart（主机六边形地图）的查询结构与设置参考。在仪表板或 Explore 中创建这两类图表前必须加载。
---

# 地图与层级图

这两种图表**都不是**时间序列：查询为每个位置或实体返回一行——**不含 `time` 列、不含 `GROUP BY time`、不含 series**。两者均可以使用 `AS value`，因为它们都不渲染图例，数值别名不会被显示出来。请先加载对应数据类型的查询技能（`metrics-query` / `logs-query`）。

## 地图图表（`map_chart`）

在世界地图的地理坐标点上绘制数值。查询需精确选择两列——一个数值列和一个位置列——并按位置分组。

**指标：**

```sql
SELECT
  avgMerge(rate_avg) AS value,
  location(label('colo')) AS location
FROM {{source}}
WHERE {{time}} BETWEEN {{start_time}} AND {{end_time}}
  AND name = 'cloudflare_zone_colocation_requests_total'
GROUP BY location
```

**原始事件（日志 / Web 事件，例如在 Explore 中）：**

```sql
SELECT
  COUNT(*) AS value,
  location(JSONExtractCaseInsensitive(raw, 'remote_ip', 'Nullable(String)')) AS location
FROM {{source}}
WHERE {{time}} BETWEEN {{start_time}} AND {{end_time}}
GROUP BY location
```

- **`location(...)`** 将字符串解析为地理坐标：支持 **IP**（`'1.1.1.1'`）、**机场代码**（`'JFK'`）、**城市**（`'San Francisco, CA'`）或**国家/地区**（`'US'`、`'UK'`）——通常来自指标标签（`location(label('colo'))`）或原始事件字段。也支持显式坐标：`tuple(lat, lng, 'custom_label')`。
- 位置表达式必须别名为 `AS location`，数值列别名为 `AS value`（或在设置中将 `location_column` / `value_columns` 配置为与你的别名一致）。

### 设置

| 设置              | 用途                                                                                                                    | 默认值        |
| ----------------- | ----------------------------------------------------------------------------------------------------------------------- | ------------- |
| `location_column` | 保存 `location()` 元组的结果列                                                                                          | `"location"`  |
| `value_columns`   | 包含数值列的单元素数组                                                                                                  | `["value"]`   |
| `location_label`  | `"automatic"` 在悬停提示中显示最近的城市/国家；`"original_value"` 显示原始输入值（IP、机场代码等）                      | `"automatic"` |
| `unit`            | 数值格式化单位                                                                                                          | `"auto"`      |

当读者更关心原始值本身时（例如查看实际 IP 地址而非最近城市），请使用 `location_label: "original_value"`。

## 层级图（`hierarchy_chart`）

主机地图：每个实体（主机、服务、Pod）对应一个着色六边形，依据单一数值在 min→max 色阶上着色。选择数值列与标识标签列，每个实体一行：

```sql
SELECT
  label('_host') AS host,
  avgMerge(value_avg) AS value
FROM {{source}}
WHERE {{time}} BETWEEN {{start_time}} AND {{end_time}}
  AND name = 'system_cpu_utilization_ratio'
GROUP BY host
-- Settings: value_columns: ["value"], label_column: "host"
```

- 标签列用于标识每个六边形（显示在六边形内部或提示中）；`value_columns` 中的单个数值列决定其颜色。
- 如需将六边形嵌套分组（例如按环境或区域），可额外选择最多两个标签列，加入 `GROUP BY`，并在 `group_by_columns` 中列出（第一个为外层分组，第二个为子集群）。

### 设置

| 设置                      | 用途                                                                                                                     | 默认值                           |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------ | -------------------------------- |
| `value_columns`           | 包含用于为六边形着色的数值列的单元素数组                                                                                 | `["value"]`                      |
| `label_column`            | 标识每个六边形的结果列                                                                                                   | 自动检测（首个非数值列）         |
| `group_by_columns`        | 最多两列，用于嵌套分组六边形（首列为外层分组，次列为子集群）                                                             | `[]`                             |
| `palette`                 | `"green_to_red"`（低=绿，适合高值为坏的指标如 CPU）或 `"red_to_green"`（高值为好）                                       | `"green_to_red"`                 |
| `min_value` / `max_value` | 色阶上下界；搭配 `unit: "percent"` 的 0-1 比率应设为 `0`/`1`                                                             | 数据最小值 / 最大值              |
| `link_template`           | 点击六边形时打开的 URL；`{{column}}` 占位符从对应行取值填充（例如 `https://example.com/hosts/{{host}}`）               | 无                               |
| `unit`                    | 数值格式化单位                                                                                                           | `"auto"`                         |
