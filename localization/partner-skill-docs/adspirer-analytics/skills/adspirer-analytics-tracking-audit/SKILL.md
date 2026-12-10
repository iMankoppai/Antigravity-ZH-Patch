---
name: adspirer-analytics-tracking-audit
description: "对广告平台、GA4、Tag Manager 和 Meta Pixel 的转化追踪进行只读审计与评分，并列出待修复的缺口。当用户询问转化是否正确追踪或转化数字为何看起来异常时使用。"
---

# 转化追踪审计

加载 adspirer-analytics-tools 和 adspirer-analytics-conversion-tracking。

1. 确认需要检查哪些渠道，以及（如相关）需要检查哪个 GA4 媒体资源和 Tag Manager 容器。
2. 运行 audit_conversion_tracking。如果用户看不到其渲染的卡片，请用纯文本汇总结果。
3. 结合读取工具进行交叉印证：各平台的转化操作与近期转化数、GA4 关键事件、Tag Manager 代码以及 Meta Pixel 统计数据。
4. 按渠道汇报：当前已追踪的内容、评分、疑似缺失或配置错误的项目、数据证据，以及用户在自有工具中应采取的修复措施。

区分“零转化”与“未配置追踪”。本技能不会修改任何代码、像素或转化操作，且在后续重新读取验证前无法确认问题已修复。
