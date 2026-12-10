---
name: adspirer-analytics-setup
description: "连接并选择需要报告的广告账户、GA4 媒体资源、Search Console 站点和 Tag Manager 容器。当用户询问已连接哪些平台、该使用哪个账户或媒体资源、如何关联平台，或遇到未连接/鉴权错误时使用。"
---

# 账户与媒体资源设置

加载 adspirer-analytics-tools。让用户在浏览器中完成 OAuth 授权；绝不可在聊天中索要凭据。
调用 get_connections_status 查看已连接的广告账户和分析媒体资源。当某个平台需要解析具体标识时，使用其读取路由器的列表/发现操作（例如 list accounts、list properties、list sites）查找真实 ID。

明确用户希望报告的目标账户、市场（marketplace）、币种、时区、GA4 媒体资源、Search Console 站点或 GTM 容器。选择从哪个账户读取数据不属于写入操作，也无需激活步骤：只需将选定的 ID 传给读取工具即可。本连接器没有激活或切换账户的工具。

有关连接配置的问题，请引导用户前往 https://adspirer.ai/connections 及最新官方文档。广告平台与 Google Analytics 使用 OAuth 授权；不要将所有连接方式一概而论，可提示用户前往 Settings → Connections 为尚未关联的平台或分析媒体资源完成授权。

## 首次运行

1. 调用 get_connections_status。如果因连接器未登录而失败，告知用户登录 Adspirer Marketing Analytics（在 Antigravity 中：打开 Customizations → Installed → MCP Servers，选择 Authenticate），然后停止并等待。切勿在聊天中索要密码或令牌。
2. 列出当前已连接的内容：按平台分类的广告账户、GA4 媒体资源、Search Console 站点和 Tag Manager 容器。
3. 如果缺少用户需要的平台或账户，向其提供 https://adspirer.ai/connections 并等待其完成关联。
4. 对每个已连接的广告平台先概览最近 30 天的数据，使用对应平台的广告系列表现查询操作（参见 adspirer-analytics-platform-reports 中的 references/common-operations.md）。跳过未连接的平台，切勿为其编造数据。
5. 以简短摘要收尾：已连接项、未连接项、各平台的花费与转化，以及下一步可尝试的操作：使用 /adspirer-analytics-performance-review 查看跨渠道表现评分卡、/adspirer-analytics-wasted-spend 排查浪费支出，或 /adspirer-analytics-tracking-audit 审计转化追踪。

## 可选工作区配置

简单查询无需强制完成工作区设置。仅读取用户明确指定的品牌/产品文件，绝不递归摄取无关文件或密钥。
在获得明确许可后，可创建或更新 BRAND.md 和 STRATEGY.md，同时保留原有内容。向无关文件追加内容前必须先征询同意。将账户、媒体资源、币种、时区、目标、核心指标和归因约定记录为报告上下文，切勿将其视为修改任何配置的授权。
使用真实的只读快照，并标注缺失数据。仅在用户主动要求时创建私密决策日志，绝不记录凭据或原始个人数据。
完成后汇总连接状态、数据证据、缺口及实际保存的文件，然后继续处理用户的原始请求。
