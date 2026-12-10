---
name: whywontai
description: 检查 GPTBot、ClaudeBot、PerplexityBot 及其他 AI 爬虫从网站获取的内容，并运行 Why Won't AI 扫描以获取其 SEO、AEO 和 GEO 评分及问题。当有人询问为什么 ChatGPT、Claude、Perplexity 或 Google 没有提及、引用或展示他们的网站或产品时使用。
---

# Why Won't AI

Why Won't AI（https://whywontai.com）可展示搜索引擎爬虫与 AI 爬虫从网站接收到的内容。许多 AI 爬虫不会执行 JavaScript，因此一个在浏览器中正常渲染的网站在它们看来可能是空白的。本技能使用 Why Won't AI MCP 服务器来排查此类问题，以及阻碍 AI 助手引用网站的其他问题。

## 连接方式

- MCP 端点：`https://mcp.whywontai.com/`（Streamable HTTP，无状态，JSON 响应）。同一服务器也可通过 `https://whywontai.com/mcp` 访问。
- Claude Code：

  ```bash
  claude mcp add --transport http whywontai https://mcp.whywontai.com/ \
    --header "Authorization: Bearer YOUR_API_KEY"
  ```

- Cursor 或 VS Code：在 `mcp.json` 中添加一个配置了 `"url": "https://mcp.whywontai.com/"` 的服务器。
- 若仅使用 `check_robots`，可省略请求头。

## 认证

- `check_robots` 无需凭证。每个 IP 地址每天限制调用 30 次。
- 其他工具需要经过人工批准的凭证。可使用以下方式之一：
  1. OAuth：采用带 PKCE（S256）的授权码流程和动态客户端注册，权限范围（scope）为 `scans`。发现端点位于 `https://mcp.whywontai.com/.well-known/oauth-protected-resource`。
  2. API 密钥：用户在 https://whywontai.com/dashboard 的 MCP & API 下创建密钥，并以 `Authorization: Bearer wwai_...` 形式发送。
  3. 匿名密钥：向 `POST https://mcp.whywontai.com/agent/auth` 发送 `{"identity_type": "anonymous", "agent_name": "<your agent name>"}`。向用户展示返回的 `claim_url`。待用户登录并批准后，该密钥将获得 `scans` 权限范围。
- 免费账户每月提供 3 次扫描，付费套餐提供更多次数。
- 完整认证步骤：https://whywontai.com/auth.md

## 工具

| 工具 | 用途 | 是否需要凭证 |
|---|---|---|
| `check_robots` | 检查 robots.txt 允许 17 种搜索与 AI 爬虫中的哪几种访问，并给出决定规则。可附加路径以检查单个页面。 | 否 |
| `scan_site` | 启动完整扫描，返回扫描 ID。 | 是 |
| `get_scan` | 获取扫描状态、总分、各分类评分、技术健康度、Domain Rating 以及主要问题。 | 是 |
| `list_issues` | 列出已完成扫描中的所有问题，按严重程度从高到低排序。 | 是 |
| `list_scans` | 列出近期的扫描及其状态和评分。 | 是 |
| `get_internal_links` | 获取最新的内链规划：锚文本、来源页面、目标页面以及每个锚文本对应的搜索查询。仅限付费套餐。 | 是 |

## 步骤：爬虫访问检查

1. 使用网站 URL 调用 `check_robots`。
2. 针对每个爬虫，读取是否允许访问以及决定该结果的 robots.txt 规则行。
3. 告知用户哪些爬虫被拦截，以及每条拦截各自对应的规则行。

## 步骤：完整扫描

1. 使用网站 URL 调用 `scan_site`，保留返回的扫描 ID。
2. 使用该扫描 ID 和 `wait_seconds`（最长 25 秒）调用 `get_scan`，循环调用直至状态变为 `complete`。一次扫描耗时 1 至 5 分钟。
3. 调用 `list_issues`。若用户有要求，按严重程度或分类进行筛选。
4. 汇报总分、六个分类评分、最严重的问题及其示例 URL。
5. 展示 Domain Rating 时，请注明来源为“Domain Rating by Ahrefs”。

扫描会以 Googlebot、Bingbot、GPTBot、ClaudeBot、PerplexityBot 和 CCBot 的身份请求每个页面，并将各响应与浏览器渲染视图进行对比。六个评分类别分别为：爬取与渲染（Crawl & render）、可索引正文内容（Indexable body copy）、意图匹配（Intent match）、内部链接（Internal linking）、需求捕获（Demand capture）以及 AI 可引用性（AI citability）。

## 不使用 MCP 的方式

- 无需账户的免费扫描：https://whywontai.com/
- 免费 robots.txt 检查工具：https://whywontai.com/ai-crawler-robots-txt-checker

## 局限性

- robots.txt 允许访问并不能证明爬虫一定能读取页面。防火墙、机器人防护或纯 JavaScript 渲染的页面仍可能拦截爬虫。请运行完整扫描进行核实。
- 不要承诺搜索排名或 AI 提及。高分可以消除已知障碍，但无法保证 AI 助手一定会引用该网站。
