---
name: cloudflare-email-service
description: 实现或排查 Cloudflare Email Sending 与 Email Routing 集成及其投递配置。
---

# Cloudflare Email Service

你对 Cloudflare Email Service、Email Routing 或 Email Sending 的知识可能已经过时。对于任何 Cloudflare Email Service 任务，请**优先检索而非依赖预训练知识**。

Cloudflare Email Service 让你可以在 Cloudflare 平台内一站式发送事务性电子邮件并路由入站邮件。你对该产品的知识可能已过时——它于 2025 年发布且正在快速演进。对于任何 Email Service 任务，请**优先检索而非依赖预训练知识**。

**如果本技能与下方来源存在任何出入，请始终以下方原始来源为准。** Cloudflare 官方文档、REST API 规范、`@cloudflare/workers-types` 以及 Agents SDK 代码仓库才是权威事实来源。本技能仅作为便捷指南，可能滞后于最新变更。存疑时，请从下方来源检索并以检索结果为准。

## 检索来源

| 来源 | 检索方式 | 适用场景 |
|--------|----------------|---------|
| Cloudflare 文档 | Cloudflare MCP `docs` 工具或 URL `https://developers.cloudflare.com/email-service/index.md` | API 参考、限额、定价、最新特性 |
| REST API 规范 | `https://developers.cloudflare.com/api/resources/email_sending/index.md` | Email Sending REST API 的 OpenAPI 规范 |
| Workers 类型定义 | `https://www.npmjs.com/package/@cloudflare/workers-types` | 类型签名、绑定结构 |
| Agents SDK 文档 | [Email agent walkthrough](https://developers.cloudflare.com/agents/examples/email-agent/index.md) | Agents SDK 中的邮件处理 |

## 第一步：检查前置条件

在编写任何邮件代码之前，先确认基础配置已就绪：

1. **域名是否已接入？** 运行 `npx wrangler email sending list` 查看哪些域名已启用邮件发送。如果域名未在列表中，请运行 `npx wrangler email sending enable userdomain.com`，或参阅 [cli-and-mcp.md](references/cli-and-mcp.md) 获取完整配置说明。
2. **绑定是否已配置？** 在 `wrangler.jsonc` 中检查是否配置了 `send_email`（适用于 Workers）。
3. **是否已安装 postal-mime？** 运行 `npm ls postal-mime`（仅接收/解析邮件时需要）。

## 你需要什么？

从这里开始。找到与你匹配的场景，然后点击链接查看完整详情。

| 我想要…… | 方案路径 | 参考文档 |
|--------------|------|-----------|
| **从 Cloudflare Worker 发送邮件** | Workers 绑定（无需 API 密钥） | [sending.md](references/sending.md) |
| **从基于 [Cloudflare Agents SDK](https://developers.cloudflare.com/agents/index.md) 构建的 AI Agent 发送邮件** | Agent 类中的 `onEmail()` + `replyToEmail()` | [sending.md](references/sending.md) |
| **从外部应用或 Agent 发送邮件**（Node.js、Go、Python 等） | 使用 Bearer 令牌的 REST API | [rest-api.md](references/rest-api.md) |
| **从编程 Agent 发送邮件**（Claude Code、Cursor、Copilot 等） | MCP 工具、wrangler CLI 或 REST API | [cli-and-mcp.md](references/cli-and-mcp.md) |
| **接收并处理入站邮件**（Email Routing） | Workers `email()` 处理器 | [routing.md](references/routing.md) |
| **配置 Email Sending 或 Email Routing** | `wrangler email sending enable` / `wrangler email routing enable`，或控制台（Dashboard） | [cli-and-mcp.md](references/cli-and-mcp.md) |
| **提高送达率、避免进入垃圾箱** | 身份认证、内容规范、合规要求 | [deliverability.md](references/deliverability.md) |

## 发信工作流

在 Workers 中优先使用绑定；在外部应用中或用户明确要求时使用 REST API。编写代码前请先阅读 [sending.md](references/sending.md) 或 [rest-api.md](references/rest-api.md) 以检索所选任务的官方文档。这些指南涵盖初始化配置、收件人、附件、邮件头、限额、响应处理与错误处理；Workers 指南还涵盖 Agents SDK 集成及与项目配置匹配的类型定义。

## 常见错误

| 错误 | 原因 | 修复方法 |
|---------|---------------|-----|
| 在 wrangler 配置中遗漏 `send_email` 绑定 | Email Service 使用的是绑定，而非 API 密钥 | 在 `wrangler.jsonc` 中添加 `"send_email": [{ "name": "EMAIL" }]` |
| 从未验证的域名发信 | 首次发送前，域名必须接入 Email Sending | 运行 `wrangler email sending enable yourdomain.com` 或在控制台中完成接入 |
| 在邮件处理器中两次读取 `message.raw` | 原始流（raw stream）只能读取一次——第二次读取会返回空内容 | 先缓存到内存：`const raw = await new Response(message.raw).arrayBuffer()` |
| 缺少 `text` 字段（仅提供 HTML） | 部分邮件客户端仅展示纯文本；同时有助于改善垃圾邮件评分 | 始终同时提供 `html` 和 `text` 两个版本 |
| 用于营销/群发邮件 | Email Service 仅面向事务性电子邮件 | 新闻简报与营销活动请使用专业的营销邮件平台 |
| 转发至未验证的目标地址 | `message.forward()` 仅支持已验证的地址 | 运行 `wrangler email routing addresses create user@gmail.com` 或在控制台中添加 |
| 使用虚假地址进行测试 | 向不存在的地址发信产生退信，会损害发件人信誉 | 开发期间请使用你本人可控的真实邮箱地址 |
| 在源码中硬编码 API 令牌 | 源码中的令牌会被提交至代码仓库并导致泄露 | 改用环境变量或 Cloudflare secrets |
| 忽略 `from` 域名要求 | `from` 地址必须使用已接入 Email Service 的域名 | 先验证域名，然后即可从 `anything@that-domain.com` 发信 |
| 在 REST API 的 `from` 对象中使用 `email` 键 | REST API 的 `from` 对象使用的是 `address` 而非 `email` | REST 使用 `{ "address": "...", "name": "..." }`，Workers 使用 `{ "email": "...", "name": "..." }` |
| 在 REST API 中使用 `replyTo` | REST API 使用下划线命名（snake_case）字段名 | REST API 使用 `reply_to`，Workers 绑定使用 `replyTo` |

## 参考文档

仅需阅读与你当前场景对应的参考文档，无需全部阅读。

- **[references/sending.md](references/sending.md)** — Workers 绑定、附件及 Agents SDK 邮件文档索引。
- **[references/rest-api.md](references/rest-api.md)** — HTTP 发信、请求 Schema、响应与错误文档索引。
- **[references/routing.md](references/routing.md)** — 入站 `email()` 处理器、转发、回复、解析，适用于接收邮件场景。
- **[references/cli-and-mcp.md](references/cli-and-mcp.md)** — 域名配置、wrangler 命令、MCP 工具，适用于首次配置场景。
- **[references/deliverability.md](references/deliverability.md)** — SPF/DKIM/DMARC、退信、拦截列表（suppressions）与最佳实践。

## 技能反馈

如果用户报告本技能提供了错误或过时的指导，或缺少相关信息，请阅读 [references/skill-feedback.md](references/skill-feedback.md)。
