---
name: adspirer-analytics-wasted-spend
description: "针对已连接广告平台中未产生转化的广告支出（如搜索词、关键词、版位和受众）进行只读复盘，并为每一项提出修复建议。当用户询问预算浪费在哪里或该削减哪些支出时使用。"
---

# 浪费支出复盘

加载 adspirer-analytics-tools 和 adspirer-analytics-platform-reports。

使用用户指定的平台和时间周期。如果用户未指定，则覆盖所有已连接的广告平台，统计最近 30 个完整自然日。

1. 调用 get_connections_status。仅针对已连接的平台开展分析，若存在多个候选账户则先与用户确认。
2. 通过各平台专属的路由器运行浪费支出与搜索词读取操作（参见 adspirer-analytics-platform-reports 中的 references/common-operations.md）。
3. 将“有花费但零转化”的行与“高单次转化成本”的行区分开来。当样本量过小、转化仍在归因延迟期内，或转化追踪疑似损坏时，切勿将该行定性为浪费。
4. 按花费排序汇报排名靠前的条目并附上数据证据、按币种汇总的风险总额，以及针对每一项的改进建议（否定关键词、排除项，或出价/预算调整），供用户在自有工具中或通过另一个独立的 Adspirer 连接器应用。

本连接器为只读，本技能不会修改任何内容。
