---
name: adspirer-analytics-platform-reports
description: "深入报告单个广告平台——Google、Meta、TikTok、LinkedIn、Amazon、Microsoft (Bing)、ChatGPT 或 Walmart Ads——涵盖广告系列、广告组、广告、关键词、搜索词、受众或商品层级。当用户点名单个平台，或请求查看其广告系列、搜索词、素材、版位或 ACoS 时使用。"
---

# 单平台广告分析

加载 adspirer-analytics-tools。每个平台对应一个读取路由器；路由器名称本身即代表平台，因此无需传递平台参数。常用报告操作请从 references/common-operations.md 入手；当需要其他操作或缺少操作名称时，依次调用 {"action":"list_tools"}、get_tool_schema，最后调用 {"action":"execute",...}。

| 平台 | 读取路由器 | 覆盖范围 |
| --- | --- | --- |
| Google Ads | google_ads_analytics | 广告系列/广告组/关键词/素材资产表现、搜索词与浪费支出分析、指标查询，以及列出账户/广告系列/广告/关键词/受众 |
| Meta Ads | meta_ads_analytics | Facebook 与 Instagram 广告系列/广告组/广告表现、受众与素材疲劳度分析、像素与目录洞察 |
| LinkedIn Ads | linkedin_ads_analytics | 广告系列表现与结构、受众洞察与规模/预测估算、素材分析、B2B 定向 |
| TikTok Ads | tiktok_ads_analytics | 广告系列/广告组/广告表现、地域与素材疲劳度分析、受众洞察 |
| Amazon Ads | amazon_ads_analytics | Sponsored Products/Brands/Display 表现、搜索词/版位/定向分析、出价与关键词建议、报告 |
| Microsoft (Bing) Ads | bing_ads_analytics | 广告系列/广告组/广告/受众表现、搜索词、质量得分、展示份额与声量份额分析 |
| ChatGPT Ads | chatgpt_ads_analytics | 广告系列与广告表现、转化与受众洞察 |
| Walmart Ads | walmart_ads_analytics | Walmart Connect Sponsored Products/Display 在广告系列/广告组/商品/SKU 层级的表现、目录洞察 |

请以字符串形式传入平台的真实账户 ID（如 Google customer_id、Meta act_ id、Amazon profile_id、Walmart advertiser_id 等）。务必确认币种、时区、日期范围与归因窗口，不要自行假定。如果存在多个账户且用户未指定，请将工具返回的列表转告用户并由其选择。

基于可比总量计算 ACoS/ROAS/CPA；零转化时比率为未定义，而非零。数据仓库或准实时报告可能存在延迟——请如实说明数据缺失情况与时效性，不要反复轮询。切勿假定各平台报告字段完全对等，也不要将广告归因销售额等同于总收入。此处所有操作均为只读；如需修改广告系列，请指引用户使用另一个独立的 Adspirer 连接器。
