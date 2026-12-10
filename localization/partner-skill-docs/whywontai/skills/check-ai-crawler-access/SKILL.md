---
name: check-ai-crawler-access
description: 检查网站的 robots.txt 允许哪些搜索引擎与 AI 爬虫（GPTBot、ClaudeBot、PerplexityBot、CCBot、Google-Extended 等）访问。当有人询问为什么 AI 助手无法看到或引用某个网站时使用。
---

# 检查 AI 爬虫访问权限

使用 Why Won't AI MCP 服务器，按照 17 种搜索引擎与 AI 爬虫的方式读取网站的 robots.txt。

## 连接方式

- MCP 端点：`https://mcp.whywontai.com/`（Streamable HTTP，无状态，JSON 响应）
- 调用 `check_robots` 无需 API 密钥。未提供密钥时，每个 IP 地址每天限调 30 次。

## 步骤

1. 使用网站 URL 调用 `check_robots` 工具。附加页面路径即可仅检查单个页面而非首页。
2. 针对每个爬虫，读取是否允许访问以及决定该结果的 robots.txt 规则行。
3. 告知用户哪些爬虫被拦截，以及每条拦截各自对应的规则行。

## 不使用 MCP 的方式

用户也可以在浏览器中访问 https://whywontai.com/ai-crawler-robots-txt-checker 进行同样的检查。

## 局限性

robots.txt 允许访问并不能证明爬虫一定能读取页面。防火墙、机器人防护或纯 JavaScript 渲染的页面仍可能拦截爬虫。请运行完整扫描进行核实。
