---
name: agent-directory-listing
description: 检查产品是否可以上架到各 AI 代理目录（官方 MCP Registry、Claude Connectors Directory、ChatGPT apps、skills.sh、Manus），并为每个目录给出下一步操作指引。当有人询问如何将自己的产品、MCP 服务器、连接器、应用或技能上架到 Claude、ChatGPT 或其他代理目录时使用。
---

# 将产品上架到 AI 代理目录

AI 助手不仅通过网页搜索发现产品，还会通过各自的目录来查找。本技能会根据五大目录的规则检查产品网站，并为每个目录提供下一步操作指引。

## 连接方式

- MCP 端点：`https://mcp.whywontai.com/`（Streamable HTTP）
- 调用 `check_agent_listings` 无需 API 密钥。未提供密钥时，每个 IP 地址有每日调用次数上限。

## 步骤

1. 使用产品网站（例如 `example.com`）调用 `check_agent_listings`。如果用户提供的 MCP 服务器 URL 不位于 `mcp.<domain>`、`<domain>/mcp` 或 `<domain>/api/mcp`，请将其作为 `mcp_url` 参数传入。
2. 以表格形式展示：目录、状态、阻碍项（如有）。
3. 针对距离完成最近的目录给出操作步骤。推荐顺序为：MCP Registry、skills.sh、Claude、ChatGPT、Manus。
4. 如果所有目录均返回 `needs_mcp`，向用户说明该产品首先需要部署一个托管在公开 HTTPS URL 上的远程 MCP 服务器，并配置 OAuth（动态客户端注册或 CIMD，配合 S256 PKCE）或采用无认证模式。不过，可以先在 skills.sh 上架技能，因为它不需要服务器。
5. 如果用户提出要求，可代为编写 `server.json`、`SKILL.md`、工具注解（tool annotations）或 `llms.txt`。

## 状态说明

| 状态 | 含义 |
|---|---|
| `listed` | 已在目录中找到（目前仅 MCP Registry 支持工具自动检测）。 |
| `ready` | 通过了工具可执行的全部检查，由用户提交上架申请。 |
| `fix_first` | 存在一项或多项阻碍，请先修复再提交。 |
| `needs_mcp` | 该目录用于收录 MCP 服务器，但未检测到对应的服务器。 |
| `manual` | 该目录没有工具可执行的自动检查项，请按步骤手动操作。 |

## 规则

- 每次上架申请均需由用户本人提交并同意各目录的政策。除非工具结果明确显示已上架或用户亲自告知，否则切勿声称某项上架已生效。
- 目录规则可能会变动。请以工具返回结果为准（其中包含规则最近一次核验的日期），切勿凭记忆判断。

## 更多信息

指南：https://whywontai.com/list-your-product-in-ai-agent-directories
