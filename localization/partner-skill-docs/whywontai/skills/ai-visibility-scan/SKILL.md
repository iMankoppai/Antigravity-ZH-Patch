---
name: ai-visibility-scan
description: 对网站运行 Why Won't AI 扫描，并报告其 SEO、AEO 和 GEO 评分及问题。适用于用户询问为何 AI 助手或搜索引擎没有提及或展示其产品的场景。
---

# 运行 AI 可见性扫描

该扫描会分别以 Googlebot、Bingbot、GPTBot、ClaudeBot、PerplexityBot 和 CCBot 的身份请求每个页面，将其与渲染视图进行对比，并从六个维度进行评分。

## 连接方式

- MCP 端点：`https://mcp.whywontai.com/`（Streamable HTTP）
- 通过 `Authorization: Bearer wwai_...` 发送 API 密钥。用户可在 whywontai.com 控制台的 MCP & API 下创建密钥。免费账号即可使用。扫描受账号所属套餐的额度限制。

## 步骤

1. 使用站点 URL 调用 `scan_site`，并保存返回的扫描 ID。
2. 使用该扫描 ID 调用 `get_scan`。设置 `wait_seconds`（最高 25）并重复调用，直至状态为完成。
3. 调用 `list_issues` 获取全部问题（按严重程度从高到低排序）。如用户要求，可按严重程度或类别进行筛选。
4. 报告评分、最严重的问题以及示例 URL。域名评分（Domain Rating）须注明来源为“Domain Rating by Ahrefs”。

## 无密钥情况

无密钥时仅 `check_robots` 可用。用户无需注册账号即可在 https://whywontai.com/ 运行一次免费扫描。

## 局限说明

切勿承诺排名或 AI 提及率。高分意味着消除了已知阻碍，但并不能保证 AI 助手一定会引用该站点。
