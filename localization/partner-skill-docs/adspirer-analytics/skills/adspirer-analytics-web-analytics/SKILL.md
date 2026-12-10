---
name: adspirer-analytics-web-analytics
description: "读取 Google Analytics 4、Google Search Console 和 Google Tag Manager 数据——包括流量、关键事件、自然搜索查询与页面、URL 检查和代码配置。当用户询问会话数、GA4 转化、自然搜索、排名、索引状态或已安装的代码时使用。"
---

# 网站分析（GA4、Search Console、Tag Manager）

加载 adspirer-analytics-tools。这三个工具均采用路由器调用结构——先调用 {"action":"list_tools"}，再调用 {"action":"execute","tool_name":...}——并且仅暴露只读操作。任何写入操作（提交 URL 索引、提交或删除站点地图、创建或更新 GTM 代码或变量、创建 GA4 媒体资源或关键事件）在此处都会被拒绝。如果用户尚未连接其中某项服务，工具会返回一条友好提示，引导其在 Settings → Connections 中授权；请将该提示转达给用户。

- **google_analytics** —— GA4 报告与元数据：会话数、用户数、页面浏览量、互动度、跳出率；转化与关键事件；受众人口统计、地域与设备；流量来源（自然搜索、付费广告、引荐、社交、直接访问）。可用于将广告支出与网站实际业务结果进行对比。
- **google_search_console** —— 自然搜索表现：点击数、展示数、CTR 和平均排名；哪些搜索词带来了流量以及哪些页面获得排名；按查询词、页面、国家/地区、设备或日期拆分；将付费搜索与自然搜索进行对比。
- **google_tag_manager** —— 读取用户容器中的代码（tags）、触发器（triggers）和变量（variables）：查看安装了哪些转化像素和分析代码及其配置方式。可通过检查代码配置来诊断转化像素未触发的原因。

选择目标资源不属于写入操作，且切勿凭空猜测。一个已连接账号通常包含多个 GA4 媒体资源、已验证的 Search Console 站点或 GTM 账号/容器/工作区。如果在未传入 ID 且存在多个选项的情况下调用操作，工具会返回该缺失层级的带标签列表并询问使用哪一个——请将其转述给用户，逐层级由用户选定。绝不可编造 property id、siteUrl、accountId、containerId 或 workspaceId。

如实汇报工具返回的真实指标、日期范围以及抽样情况或数据时效性；切勿为缺失数据编造零值。将 GA4/Search Console 报告与广告平台报告视为各自拥有独立归因体系的独立度量系统——不要在后台静默合并二者的数据。
