---
name: n8n-credentials-and-security-official
description: 当在 n8n 工作流中处理任何鉴权、API 密钥、令牌、OAuth、Bearer 令牌、Basic Auth 或机密值时使用。触发词包括 "API key"、"token"、"bearer"、"OAuth"、"secret"、"auth"、"credentials"、"Authorization header"、"x-api-key"，或任何涉及第三方服务的节点配置。
---

# n8n 凭据与安全

## 不可妥协的原则

1. **机密信息一律走凭据系统，绝不写入文本字段或 SDK 代码。** API 密钥、Bearer 令牌、OAuth 密钥、密码等必须全部通过 `newCredential()` 或节点的 `credentials` 参数管理。在 Set 节点里硬编码令牌再用 `{{$json.token}}` 读取，本质上只是绕了一圈的明文文本字段。
2. **先列出凭据，再按 ID 绑定。** 在配置任何需要鉴权的节点前，先调用 `list_credentials({type})`。若匹配到唯一项：创建时用双参数 `newCredential('Label', 'credId')` 绑定，或在 `update_workflow` 中使用 `setNodeCredential` 操作。若匹配到多项：询问用户选择哪一个。单参数 `newCredential('Label')` 只是占位符；n8n 会自动挑选该类型最近编辑的凭据，当用户拥有多个同类凭据时会静默选错。
3. **创建凭据是用户的职责，不是你的。** n8n MCP 并未开放凭据创建接口。请明确告知用户在 UI 中应创建的精确凭据*类型*，随后在节点配置中按标签引用。切勿尝试以编程方式创建凭据，也不要在对话里接收密钥“以便稍后设置”。

## 强烈推荐的默认实践

- **优先使用原生凭据。** 每个原生节点（Slack、Gmail、Postgres、OpenAI 等）都有专属凭据类型。只要原生选项存在，就不要退而求其次使用通用凭据类型。
- **针对多请求头或“请求头 + 查询参数”鉴权模式**，使用 `httpCustomAuth` 凭据类型。详见 `references/CUSTOM_CREDENTIALS.md`。

## 凭据系统机制

在 n8n 中，凭据是一级对象：

- 静态加密存储在 n8n 数据库中。
- 需要鉴权的节点通过 ID 引用它们。
- 按项目隔离（Cloud 与 Enterprise）或全局共享（部分自托管部署）。
- 通过类型标识（slug）区分（如 `googleSheetsOAuth2Api`、`slackApi`、`httpHeaderAuth`）。节点引用该标识，它也决定了凭据表单采集哪些鉴权字段。

需要鉴权的节点通过 `credentials` 参数指向凭据 ID 与类型。机密值永远不会出现在工作流 JSON 中；导出工作流时暴露的只是*引用*，而非密钥本身。

完整模型（SDK 解析、密钥轮换、项目作用域）见 `references/CREDENTIAL_SYSTEM.md`。

## 决策树：如何为该服务配置鉴权

```
Need to call an external service?
├── Native credential exists (Slack, Gmail, OpenAI, Postgres, ...)?
│   └── Use the native node + its credential type. Done.
│
├── Service is "standard-shaped" (REST + Bearer/Basic/OAuth)?
│   ├── Configure HTTP Request with one of the built-in auth types:
│   │   - Generic OAuth2
│   │   - Header Auth
│   |   - Bearer Auth (same as header auth but with only field being for actual token)
│   │   - Basic Auth
│   │   - Custom Auth
│   └── See references/HTTP_REQUEST_WITH_AUTH.md
│
└── Service needs multiple static headers, or headers plus query params?
    └── Use the httpCustomAuth credential type.
        See references/CUSTOM_CREDENTIALS.md
```

## 当用户在对话中直接粘贴了机密信息

这种情况时有发生，例如用户输入：

> “帮我建一个工作流，用 bearer `sk-abc123def456` 调用 Acme API”

正确处理流程：

1. **哪怕是临时的，也绝不把令牌放进文本字段。** 在 Set 节点硬编码再经 `{{$json.token}}` 引用本质上仍是明文文本字段。
2. **尽可能绑定已有凭据。** 先调用 `list_credentials({type})`；若有匹配项，用 `setNodeCredential` 绑定并告知用户你绑定了哪一个。若没有，指引用户在 UI 中新建（Bearer 令牌用 Bearer Auth，自定义请求头用 Header Auth 等）。创建凭据依然只能在 UI 完成。
3. **将粘贴出来的机密视作已泄露，并明确告知用户立刻轮换它。** 不要轻描淡写。该令牌已发送至 LLM 提供商，并可能留存在聊天记录、日志与缓存层中。明确告知用户：“新凭据配置好后请立即轮换此令牌，务必将其视作已泄露。”

## 当不存在原生节点时

常见情形：用户想对接一个 n8n 没有内置节点的服务。此时使用配合恰当鉴权的 HTTP Request 节点。

- `references/FINDING_API_DOCS.md`：查找鉴权方案、基础 URL 与常见接口形态。
- `references/HTTP_REQUEST_WITH_AUTH.md`：将 HTTP Request 接入凭据。
- `references/CUSTOM_CREDENTIALS.md`：内置鉴权类型无法满足时的应对方案。

## 参考文件

| 文件 | 何时阅读 |
|---|---|
| `references/CREDENTIAL_SYSTEM.md` | 需要了解凭据的存储、引用、作用域或轮换机制时 |
| `references/CUSTOM_CREDENTIALS.md` | 单凭据内配置多请求头/请求头+查询参数，或逐请求签名模式（HMAC、JWT、Webhook 验签） |
| `references/HTTP_REQUEST_WITH_AUTH.md` | 为 HTTP Request 配置鉴权：Bearer、Basic、OAuth、Header Auth |
| `references/FINDING_API_DOCS.md` | 用户提到你尚不具备节点级知识的第三方服务时 |

## 反模式

| 反模式 | 会导致什么问题 | 正确做法 |
|---|---|---|
| 把 `sk-...` 直接粘贴进 HTTP Request 的 `Authorization` 请求头值中 | 令牌以明文存在于工作流 JSON 中，导出、复制、截图即泄露 | 使用凭据：Bearer 令牌用 `Bearer Auth`，其他自定义方案用 `Header Auth` |
| 把令牌放进 Set 节点再通过表达式引用 | 同样的问题，值仍明文留在工作流 JSON 里 | 同样改为使用凭据，而非 Set 节点 |
| 把机密存入 `$vars.X` 并当作鉴权值读取 | 未静态加密、导出即泄露、不支持轮换 | 使用正确的凭据类型（`httpBearerAuth`、`httpHeaderAuth`、`httpCustomAuth` 或原生凭据）。入站 Webhook 鉴权应使用触发器的 `authentication` 字段，而不是用 IF 判断 `$vars.token` |
| 在自定义鉴权配置中试图通过 `$env.X` 读取机密 | 无法生效，运行时报错 | 使用恰当类型的凭据 |
| 已有原生节点却改用 HTTP Request | 失去 OAuth 自动刷新、失去原生错误处理，且配置更繁琐 | 直接使用原生节点 |
| 在 SDK 代码中硬编码凭据（`new HttpRequest({ headers: { Authorization: 'Bearer xxx' } })`） | 相同的泄露面 | 在 SDK 代码中使用 `newCredential()` |
| 让用户创建凭据却未指明凭据*类型* | 用户选错类型，导致鉴权莫名失败 | 务必明确说明：“请创建一个类型为 `<exact type name>` 的凭据” |
