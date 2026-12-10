# Adspirer Marketing Analytics for Antigravity

向智能体询问你的营销表现，直接获取来自真实账号的数据洞察。Adspirer Marketing Analytics 为只读插件：支持按渠道及跨渠道汇总报告花费、点击量、转化数、CPA 与 ROAS，诊断漏斗与归因，审计转化跟踪，并读取 Google Analytics 4、Search Console 与 Tag Manager 数据。它无法创建、修改、暂停或删除任何内容。

## 适用场景

- **跨渠道报告：**按任意指定时间段查看各渠道及混合汇总的花费、转化数、CPA 与 ROAS。
- **归因与漏斗分析：**定位从广告点击到站内转化过程中的漏斗流失环节。
- **网站分析：**Google Analytics 4 流量与转化数据、Search Console 查询词与页面表现，以及 Tag Manager 配置。
- **跟踪审计：**评估各广告平台、GA4、Tag Manager 及 Meta Pixel 的转化跟踪质量。
- **无效花费排查：**找出持续消耗预算却无转化的搜索词、关键词、展示位置与受众群体。
- **竞品调研：**查看竞争对手当前正在投放的公开广告。

## 安装

**Antigravity 应用：**打开**自定义项**，在应用市场中找到 **Adspirer Marketing Analytics** 并安装。

**Antigravity CLI：**

```text
agy plugin install https://github.com/Adspirer/adspirer-analytics-antigravity-plugin
```

**手动安装：**将本代码仓库克隆至你的插件目录。

```text
git clone https://github.com/Adspirer/adspirer-analytics-antigravity-plugin ~/.gemini/config/plugins/adspirer-analytics
```

然后完成登录：打开**自定义项** → **已安装** → **MCP 服务器**，在 Adspirer 服务器旁选择**验证身份**。在浏览器中登录 Adspirer，随后前往 [adspirer.ai/connections](https://adspirer.ai/connections) 关联需要生成报告的账号。无需 API Key 或客户端密钥。使用本插件需要 Adspirer 账号，并受套餐用量限制约束。

## 快速上手

你可以直接提问：

```text
Show spend, conversions, CPA and ROAS by channel for the last complete 30 days, with a blended total.
Which Search Console queries and pages lost the most clicks this month?
Walk my conversion funnel and tell me where it breaks.
Audit my GA4 and Meta Pixel tracking.
```

也可以按名称调用特定技能：

| 技能 | 功能说明 |
| --- | --- |
| `/adspirer-analytics-setup` | 连接账号并获取初步数据概览 |
| `/adspirer-analytics-status` | 查看已连接账号及剩余套餐用量 |
| `/adspirer-analytics-performance-review` | 与上一周期对比的成效评分卡及主要变化 |
| `/adspirer-analytics-wasted-spend` | 排查未产生转化的花费，并为每项提供修复建议 |
| `/adspirer-analytics-tracking-audit` | 为转化跟踪评分并列出缺失项 |

你还可以按需附加平台与时间范围，例如 `/adspirer-analytics-performance-review last 7 days`。

## 覆盖范围

| 领域 | 支持能力 |
| --- | --- |
| 广告平台 | Google、Meta、TikTok、LinkedIn、Amazon、Microsoft、ChatGPT 与 Walmart Ads 投放成效 |
| 网站分析 | Google Analytics 4、Search Console 与 Tag Manager |
| 诊断分析 | 漏斗诊断、转化跟踪审计与无效花费分析 |
| 竞品调研 | 公开竞品广告查询 |

本插件在设计上严格保持只读。任何创建、暂停、调整预算、提交 URL 编入索引或编辑代码标签的请求都会被拒绝。

## 包含内容

- **技能**（`skills/`）：包含上述五个入口技能，以及 `adspirer-analytics-attribution`、`adspirer-analytics-competitor-research`、`adspirer-analytics-conversion-tracking`、`adspirer-analytics-cross-channel`、`adspirer-analytics-platform-reports`、`adspirer-analytics-product-help`、`adspirer-analytics-strategy`、`adspirer-analytics-tools` 和 `adspirer-analytics-web-analytics`，智能体会在请求需要时按需加载。
- **规则**（`rules/adspirer-analytics.md`）：仅在营销分析请求时加载，确保智能体始终保持只读操作。
- **Adspirer Marketing Analytics MCP 服务器**连接配置（`mcp_config.json`）。

托管服务器是工具名称与数据模式的唯一权威来源。各项技能会引导智能体动态发现当前工具及其参数，而非硬编码每一项操作。

## 安全性

- **无写操作。**本插件无法创建、修改、暂停、恢复或删除任何对象。
- **无购买操作。**智能体绝不会购买、升级或续订任何套餐或付费功能。达到套餐上限时，它会停止操作并说明限制原因。
- **高额度操作前先确认。**在执行消耗大量额度的任务（例如拉取全部账号或媒体资源的报告）之前，会先征求你的确认。
- **数据客观严谨。**始终注明币种、日期范围、归因窗口与数据新鲜度；比率均基于汇总值计算；绝不将缺失数据报告为零；不将平台归因收入等同于增量利润；竞品调研仅涵盖公开广告。

## MCP 与身份验证

```json
{
  "mcpServers": {
    "analytics": {
      "url": "https://mcp.adspirer.com/analytics"
    }
  }
}
```

该服务器使用 Streamable HTTP 协议。身份验证采用基于 PKCE 与动态客户端注册的 OAuth 2.1，因此由 Antigravity 负责浏览器登录流程，插件本身不包含任何 API Key、令牌、客户端密钥或配置变量。广告平台凭据始终保存在 Adspirer 服务端，且权限严格限定为你所连接的账号范围。

## 网络与执行边界

本插件唯一的 MCP 服务器是 `https://mcp.adspirer.com/analytics`。插件不包含任何钩子（hooks）、脚本、遥测、本地可执行文件或内置服务器代码。技能与规则均为 Markdown 格式的指导文档。除 Adspirer 服务器外，技能可能会引导智能体查阅 `adspirer.com/docs` 上的公开文档，以解答有关套餐与配置的问题。

## 隐私、支持与源码

- 隐私政策：[adspirer.com/privacy](https://www.adspirer.com/privacy)
- 服务条款：[adspirer.com/terms](https://www.adspirer.com/terms)
- 文档：[adspirer.com/docs](https://www.adspirer.com/docs)
- 技术支持：[support@adspirer.com](mailto:support@adspirer.com)
- 问题反馈：[github.com/Adspirer/adspirer-analytics-antigravity-plugin/issues](https://github.com/Adspirer/adspirer-analytics-antigravity-plugin/issues)

## 许可证

MIT。详见 [LICENSE](LICENSE)。
