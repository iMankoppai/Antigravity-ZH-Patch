---
name: chart-alerts
description: 创建与管理 Better Stack 图表告警的指南。在需要设置告警、为图表创建告警或配置监控阈值时加载。
---

# 图表告警指南

图表告警用于监控指标和日志查询，并在满足条件时触发事件。它们附加在仪表板或探索视图中的图表上。`chart_alert_help` 提供服务器当前的最新参考。

> **双级阈值：** 每个图表告警仅保存单个 `value`。如需复现 Datadog 的 warning + critical 监控器，请在同一图表上创建**两个**告警（每个阈值一个）。

## 告警类型

| 类型           | 使用场景                                                       | 关键参数                                                   |
| -------------- | -------------------------------------------------------------- | ---------------------------------------------------------- |
| `threshold`    | 超出已知固定限制（磁盘 > 90%、错误率 > 5%）                    | `value`, `operator`                                        |
| `relative`     | 与过去相比的百分比变化（当用户要求此类告警时）                 | `value`, `operator`, `query_period`                        |
| `anomaly_rrcf` | 异常模式（基于机器学习），默认带有下限阈值（见下文）           | `shown_interval`, `anomaly_sensitivity`, `anomaly_trigger` |

## 应该对哪些内容告警

除非用户另有要求，否则每条告警应仅在“既糟糕又异常”的情况下触发：

- **关注结果，而非活动量**：已完成订单数、已完成作业数、队列中最旧作业的等待时长。一个卡死但每 2 秒重试一次的 worker 会持续发出 span 和请求，但实际上毫无产出。
- **饱和度**（内存、磁盘、连接池）：使用 `threshold`，因为它在每天的同一水平下都同样危险。
- **客户影响**（错误率、延迟、结账失败、订单骤降）：使用 `threshold`；对于骤降场景，使用 `lower_than` 并设定在最安静正常时段之下的值。异常告警或相对告警会将持续性变化学习为新的常态，从而在故障持续期间大约一小时内自动恢复。
- **其他异常情况**：使用带下限阈值的 `anomaly_rrcf`。
- **分片维度**：按端点或错误类型对错误率和延迟图表分组。系统会独立检查每个序列，使单个分片中的故障能够越过阈值，而不会被整体流量平均值掩盖。
- **低流量服务**（每秒仅几个请求或更少）：少量请求就可能导致比率大幅跳变；请改为对错误计数告警。

## 运算符

| 运算符                 | 说明                                 | 适用告警类型        |
| ---------------------- | ------------------------------------ | ------------------- |
| `higher_than`          | 值大于阈值                           | threshold, relative |
| `lower_than`           | 值小于阈值                           | threshold, relative |
| `higher_than_or_equal` | 值 >= 阈值                           | threshold, relative |
| `lower_than_or_equal`  | 值 <= 阈值                           | threshold, relative |
| `equal`                | 值等于阈值                           | threshold, relative |
| `increases_by`         | 值增加 X%                            | 仅 relative         |
| `decreases_by`         | 值减少 X%                            | 仅 relative         |
| `changes_by`           | 值变化 X%（任一方向）                | 仅 relative         |

## 图表要求

只有特定图表类型支持告警：

| 图表类型       | 要求                                             |
| -------------- | ------------------------------------------------ |
| `line_chart`   | 必须为时间序列，查询必须包含 `{{time}}`          |
| `bar_chart`    | 必须为时间序列，查询必须包含 `{{time}}`          |
| `number_chart` | 查询必须包含 `{{time}}`                          |
| `tail_chart`   | 无额外要求                                       |

**在仪表板上优先使用折线图**来配置告警——它们能最直观地展示指标趋势，便于将告警与可视化数据关联起来。

## 关键参数

### 数值（阈值/相对值）

**关键提示**：`value` 比较的是图表查询返回的原始数值，而非图表展示出来的数值。

| 图表                                       | 示例查询                                                        | 表示“85%”的告警值 |
| ------------------------------------------ | --------------------------------------------------------------- | ----------------- |
| `unit: "percent"`                          | `sumIf(logs_count, label('level') = 'error') / sum(logs_count)` | `0.85`            |
| 数据本身为 0-100，且未设置 `percent` 单位  | `avg(cpu_percent)`                                              | `85`              |

使用 `percent` 单位的图表保存 0-1 的比率并在展示时乘以 100，因此 0.85 会显示为 85%，而其告警 `value` 仍应设为 `0.85`。唯一的例外是 `stack_to_100` 柱状图：它会自动设置 `percent` 单位，但其查询返回的是原始值，因此阈值也应使用原始值。相对告警的 `value` 在任何情况下都表示百分比变化（50 表示 50%）。

**创建告警前**，请务必通过 `chart` 工具检查图表的 `unit` 与实际数值。

### 确认周期

告警触发前条件必须持续满足的时长。固定可选桶值（单位：秒）：`0, 30, 60, 120, 300, 600, 1800, 3600, 7200, 14400`。

### 恢复周期

事件关闭前条件必须持续恢复正常的时长。与确认周期使用相同的固定桶值，或设为 `null` 表示不自动恢复。

- 设置为大于或等于 `confirmation_period`
- 防止告警频繁抖动

### 缺失数据

`on_missing_data` 定义阈值或相对告警在图表无数据返回时的行为：`dont_fire`（默认）、`treat_as_zero`、`treat_as_previous` 或 `start_incident`。对吞吐量与业务结果类图表（如请求量、已完成订单）应使用 `start_incident`：当数据中断时说明服务已宕机，而 `dont_fire` 会自动关闭未决事件并保持静默。对于稀疏图表（例如每小时只有几笔订单），安静时段的空桶也会触发事件：此时应加宽 `aggregation_interval` 或保留 `dont_fire`。异常告警会继承图表的处理方式，且不接受该参数。

### 查询周期（相对告警）

向前回溯用于对比的时间跨度。固定可选桶值（单位：秒）：`30, 60, 120, 300, 600, 1800, 3600`——**上限为 1 小时**；不支持“与 1 天/1 周前对比”。

### 异常检测设置

| 参数                  | 范围                     | 说明                                                                                                           |
| --------------------- | ------------------------ | -------------------------------------------------------------------------------------------------------------- |
| `anomaly_sensitivity` | 1-10                     | 与名称直觉相反：值越高 = 告警越少，值越低 = 越敏感（默认：5）。在侧边栏中显示为 **Significance**               |
| `anomaly_trigger`     | `any`, `higher`, `lower` | 对哪类异常触发告警                                                                                             |
| `shown_interval`      | 秒                       | 聚合时间间隔；训练窗口约为该值的 10 倍（默认：10800 = 3 小时）                                                 |

切勿凭空猜测显著性或阈值：请先查询图表过去几天的数据（先调用 `chart`，再调用 `query`），并向用户说明该条件在历史中会被触发多少次。

## 附加条件：异常且糟糕

`additional_conditions` 可在告警自身条件之上通过 AND 逻辑附加最多 4 个额外条件：仅当所有条件在同一时间桶内同时违背时才触发告警（违背可发生在各自覆盖的任意序列上，不必是同一序列）。在分组图表中，未限定范围的下限阈值只要被任意序列越过即满足。每条附加条件格式为 `{alert_type, operator, value, series_names, series_names_except}`，仅支持 `threshold` 或 `relative`（异常检测只能作为告警自身类型，不能作为附加条件），且每条均可独立限定其监控的序列范围。

**默认应为每条异常告警设置下限阈值。** 单独的异常告警会对任何不寻常的变化触发，包括无害变动：例如节点替换后 CPU 升至 21% 或 p95 升至 76 ms，虽然不寻常但完全正常。增加诸如“且 CPU > 80”或“且 p95 > 500 ms”的阈值条件，可以确保告警只针对既异常又糟糕的情况。请参考图表真实数值（`chart`）来确定该下限阈值，方法与设置阈值告警的 `value` 相同。

调用 `edit_chart_alert` 时，该列表会整体替换告警的附加条件：省略该字段表示保留原配置，传入 `[]` 表示移除所有附加条件。`chart_alert` 会将其列为 **Additional Conditions**。

请像校验阈值一样校验下限阈值：查询图表过去几天的数据（先 `chart` 再 `query`），统计指标越过该下限阈值的频次。告警最多只会在指标既异常又越过该下限阈值时触发。

## 元数据

`metadata` 用于为告警打标签，例如 `{severity: "critical", owner: ["payments"]}`：每个值可以是字符串或字符串列表。告警触发的事件会携带这些元数据。在 `edit_chart_alert` 中传入时会整体替换告警的元数据；传入 `{}` 将清空元数据。

## 序列名称

监控特定序列或全部序列：

- 空数组 `[]` = 监控全部序列
- `["production", "staging"]` = 仅监控指定序列
- 当你只想对特定主机或服务告警时使用

## 升级目标

| 值                         | 说明                                                        |
| -------------------------- | ----------------------------------------------------------- |
| `current_team`             | 当前团队的默认值班策略                                      |
| `gid://uptime/Policy/<id>` | 指定的升级策略（来自 `escalation_policies`）                |
| `gid://uptime/Team/<id>`   | 指定团队的默认值班策略                                      |

如需匹配 Datadog 监控器的通知路由，请先调用 `escalation_policies` 并传入最接近的策略 gid。

## 通知渠道

| 渠道    | 默认值  | 使用场景     |
| ------- | ------- | ------------ |
| `email` | `true`  | 始终开启     |
| `push`  | `false` | 移动端通知   |
| `sms`   | `false` | 紧急问题     |
| `call`  | `false` | 严重故障     |

除非用户另有要求，否则电话、短信以及 `critical` 严重级别应仅用于直接影响客户的故障。如果图表历史显示告警每天同一时间都会触发（批处理任务、备份、部署），说明这是已知例行事件：请将阈值或下限提高至该峰值之上。

## 操作流程

查找或创建图表（`dashboard` / `add_chart_to_dashboard`）；错误与延迟图表应按端点或错误类型分组，低流量服务则统计错误计数 → 验证图表支持告警并检查其数值范围（先调用 `chart`，再用 `query` 查询过去几天的数据）→ 选择告警类型 → 调用 `create_chart_alert` → 告知用户每条告警的条件在过去一周内满足了多少次（通过 `query` 得出）。

## 示例

### 磁盘空间即将耗尽告警

```
chart_id: 123
name: "Disk almost full"
alert_type: "threshold"
operator: "higher_than"
value: 0.90  # On a `percent` chart (0-1 data shown as 90%); 90 only if the query returns 0-100
confirmation_period: 60
```

### 订单中断告警

```
chart_id: 123
name: "Orders stopped"
alert_type: "threshold"
operator: "lower_than"
value: 5  # Orders per minute, under the quietest normal hour
confirmation_period: 600
```

### 带下限阈值的异常检测告警

```
chart_id: 123
name: "CPU unusually high"
alert_type: "anomaly_rrcf"
operator: "higher_than"
anomaly_sensitivity: 5
shown_interval: 10800
anomaly_trigger: "higher"
additional_conditions: [{ alert_type: "threshold", operator: "higher_than", value: 0.8 }]  # 80 only if the query returns 0-100
metadata: { severity: "warning" }
```

对于异常告警，检测方向由 `anomaly_trigger`（`any` = 双向）决定，而不是由 `operator`/`value`（阈值参数）决定。

## 常见错误

| 错误                                         | 正确做法                                                           |
| -------------------------------------------- | ------------------------------------------------------------------ |
| 在阈值告警中使用相对运算符                   | `increases_by` 仅适用于 `relative` 类型                            |
| 在 `percent` 图表上用 `value: 85` 表示 85%   | 其底层数据为 0-1：应设为 `0.85`（图表和告警都会显示为 85%）        |
| 凭感觉猜测显著性或阈值                       | 先查询图表历史数据，再给出该条件在历史中的触发频次                 |
| 对波动较大的指标未设置确认周期               | 增加 60-300 秒确认周期以防止告警抖动                               |
| 只关心部分序列却对全部序列告警               | 显式指定 `series_names` 数组                                       |
| 异常告警未设置下限阈值                       | 在 `additional_conditions` 中添加一条阈值条件                      |

## 管理告警

| 操作         | 工具                  |
| ------------ | --------------------- |
| 列出所有告警 | `chart_alerts`        |
| 获取告警详情 | `chart_alert`         |
| 创建         | `create_chart_alert`  |
| 编辑配置     | `edit_chart_alert`    |
| 暂停         | `pause_chart_alert`   |
| 恢复         | `unpause_chart_alert` |
| 删除         | `delete_chart_alert`  |
