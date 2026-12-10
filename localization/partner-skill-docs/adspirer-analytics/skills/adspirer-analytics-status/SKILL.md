---
name: adspirer-analytics-status
description: "查看已连接到 Adspirer Marketing Analytics 的广告账户、GA4 媒体资源、Search Console 站点和 Tag Manager 容器，以及剩余的套餐使用量。当用户询问已连接哪些内容、连接是否健康或剩余使用量时使用。"
---

# 连接与使用状态

加载 adspirer-analytics-tools。

1. 调用 get_connections_status。以表格展示：平台或分析数据源 | 账户、媒体资源、站点或容器名称及 ID | 连接健康状态。
2. 调用 get_usage_status。展示已使用的工具调用次数、上限、套餐名称以及重置日期。
3. 指出需要关注的事项：已过期或失败的连接、尚未连接的平台，或接近上限的使用量。

如果连接器尚未登录，告知用户连接 Adspirer Marketing Analytics（在 Antigravity 中：打开 Customizations → Installed → MCP Servers，选择 Authenticate）并停止。

本技能仅为只读。如需连接平台，请引导用户前往 https://adspirer.ai/connections。绝不可代为购买、升级或续订套餐：如果使用量已耗尽，请如实告知，附上链接 https://www.adspirer.com/pricing 并等待用户操作。
