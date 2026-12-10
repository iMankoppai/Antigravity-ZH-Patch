---
name: adspirer-analytics-cross-channel
description: "构建跨平台综合广告报告——涵盖 Google、Meta、TikTok、LinkedIn、Amazon、Microsoft、ChatGPT 和 Walmart Ads 各渠道的花费、点击、转化、CPA、ROAS 及趋势。当用户要求对比渠道、获取综合总计或需要周报/月报时使用。"
---

# 跨渠道报告

加载 adspirer-analytics-tools。在拉取任何数据前，先确认涉及的平台、日期窗口、时区、币种与归因窗口。此处所有操作均为只读。

通过各自专属的读取路由器拉取各平台数据（google_ads_analytics、meta_ads_analytics、linkedin_ads_analytics、tiktok_ads_analytics、amazon_ads_analytics、bing_ads_analytics、chatgpt_ads_analytics、walmart_ads_analytics）。get_campaign_performance 会渲染一张交互式 Google 卡片，get_meta_campaign_performance 会渲染一张 Meta 卡片；其他平台则通过各自的路由器输出报告。各平台常用的成效查询操作列在 adspirer-analytics-platform-reports 中（见该目录下的 references/common-operations.md）。

合并数据前务必先做归一化处理：对齐日期范围，并在各平台口径不同时说明归因窗口差异。在未换算汇率并注明汇率及来源的情况下，切勿将不同币种的花费或收入直接相加；若无法换算，则按币种分别给出小计，不要生成失真的综合总计。务必基于可比的总量（总花费、总转化、总收入）计算综合 CPA 和 ROAS，绝不可对各平台的比率直接求平均值。

报告开头先呈现分渠道汇总表（花费、展示、点击、CTR、CPC、转化、CPA 及可用的 ROAS），接着展示综合视图，最后说明趋势和少数最关键的差异点。对存在缺失、不完整或过期数据的平台加以标注；缺失数据不等于零表现。将广告归因销售额与增量收入或总收入区分开来。如涉及归因问题，请转交 adspirer-analytics-attribution。本技能不会修改任何内容。
