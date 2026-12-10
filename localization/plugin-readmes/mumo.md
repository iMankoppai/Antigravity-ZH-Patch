# mumo — Google Antigravity 插件

**面向 Google Antigravity 的多模型评议面板。** 当你的智能体即将做出值得跨模型实验室复核的架构选择、设计权衡或安全敏感变更时，mumo 会并行召集前沿模型评审团——包括 Claude、GPT、Grok、DeepSeek、Kimi 等——返回每个模型的完整回复，以及带类型的跨模型回应：每个模型赞同保留、提出质疑或希望进一步探讨其他模型观点中的哪些内容。

## 系统要求

- Google Antigravity（桌面端应用或 `agy` CLI）。
- 一个 Google 账户。首次登录将创建你的 mumo 账户，并附带每月免费额度。
- mumo 仅面向美国和加拿大地区（魁北克省除外）提供服务。

## 你的数据

通过此插件运行的会话仅用于回答你的请求，不会用于平台改进（Platform Improvement）或数据集贡献（Dataset Contribution）。请参阅[隐私政策](https://mumo.chat/legal/privacy)以及[各模型的服务提供商列表](https://mumo.chat/legal/providers)。

## 安装

### 在 Antigravity 桌面端应用中

1. 从插件市场安装 **mumo**：在应用中进入 **自定义项 → 市场**，或点击 [插件市场页面](https://antigravity.google/docs/marketplace/?q=mumo&source=partner#browse-marketplace-plugins) 上的 **在 Antigravity 中打开**。
2. 浏览器将打开 **Connect Google Antigravity to mumo** 页面。使用 Google 账户登录，点击 **继续**，再点击 **允许访问**。
3. 在 Antigravity 确认页面上，点击 **复制到剪贴板**。将授权码粘贴到插件 **账户** 标签页的 **粘贴代码** 输入框中，然后点击 **提交**。

无需 API 密钥，也无需使用终端。若之后需要重新登录，请打开 mumo 插件页面，前往 **账户** 标签页；若显示已连接，先选择 **退出登录**，再选择 **登录**。

### 使用 Antigravity CLI

```bash
agy plugin install mumo@antigravity-plugins-partners
```

然后启动一个 `agy` 会话，使用 `/plugin` 打开插件管理器，在 **已安装** 列表下展开 `mumo`，并选择 **登录**。在浏览器中完成登录，从确认页面复制授权码，再粘贴回 `agy`。

如需直接从此代码仓库安装，请运行：`agy plugin install https://github.com/mumo-chat/mumo-antigravity`。

### 断开连接

在插件的 **账户** 标签页中选择 **退出登录**，然后前往 [mumo.chat/settings/api-keys](https://mumo.chat/settings/api-keys) 的 **Settings → API Keys → Connected apps** 下移除 **Google Antigravity**。

### 使用免费调用进行验证

在发起完整的评议之前，可以先用一次只读调用做冒烟测试（不消耗额度）。向 Antigravity 提问：

> Ask mumo to list available models.

该请求会通过你已登录的连接调用 `list_models`。成功返回你当前套餐的模型列表，即表明 OAuth 授权已生效，且 mumo 工具集（`create_deliberation`、`ask_a_model`、`wait_for_round`、`append_round`、`get_session`、`share_session`、`list_sessions`、`list_models`、`get_credit`）均可正常访问。

接下来可以尝试一个快速的单模型问题，这是体验 mumo 工作方式的最快途径：

> Ask mumo what GPT thinks of this plan.

该请求会通过 `ask_a_model` 询问另一家实验室的单个模型，并返回其完整回答。

## 更新与移除

在桌面端应用中，可在 **自定义项 → 市场** 中更新或重新安装 mumo。若使用 CLI，请先卸载再重新安装：

```bash
agy plugin uninstall mumo
agy plugin install mumo@antigravity-plugins-partners
```

你的登录状态将被保留。如需移除插件，请在桌面端应用中卸载，或运行 `agy plugin uninstall mumo`；如需同时撤销其对你 mumo 账户的访问权限，请按上文所述在 Connected apps 中移除 **Google Antigravity**。

## 使用评议面板

首次使用时请明确提及 `mumo`，以便 Antigravity 将请求路由至评议面板，而不是直接作答：

> Ask mumo to compare Postgres and MongoDB for our event store given 50k events/day, a Postgres-experienced team, and a 3-month runway. What would we regret 6 months in?

如果你未指定模型列表，mumo 会默认配置来自其他实验室的模型评审团，让你在 Gemini 之外获得独立视角。免费账户的默认评审团包含两个模型；点名其他模型（如 Kimi 或 Grok）即可将其加入。Antigravity 会先调用 `create_deliberation`，再调用 `wait_for_round`，优先读取分组后的跨模型回应，总结本轮结果并附上 `mumo.chat` 上的会话链接，且仅在你同意后才会追加下一轮评议。

## 何时值得承担 mumo 的延迟开销

- 存在非显而易见权衡的架构决策
- 正式投入实施前的方案或设计评审
- 上线前的压力测试
- 多次尝试失败后陷入僵局的调试问题
- 针对高风险变更（认证、支付、数据迁移）的提交前对抗性审查
- 存在多种合理视角的战略性问题
- 用户明确提出的要求

对于常规重构、代码格式化、语法帮助，或任何写一个测试就能更低成本解决的问题，请跳过 mumo。

## 包含内容

- **`plugin.json`** — Antigravity 插件清单（名称、版本、展示元数据、建议提示词）。
- **`mcp_config.json`** — mumo MCP 服务器配置（面向 `https://mumo.chat/api/mcp/oauth` 的 Streamable HTTP，支持浏览器 OAuth 登录；立即加载四个核心评议工具，按需延迟加载辅助工具）。
- **`skills/mumo/SKILL.md`** — 规范技能文档，指导 Antigravity 如何使用 mumo：何时调用、评议循环（创建 → 等待 → 读取 → 总结 → 追加/停止）、如何阅读跨模型回应、如何撰写自己的回应，以及何时验证会话创建。
- **`skills/mumo/playbooks/`** — 按需加载的认知形态剧本：`contested-decision`、`design-review`、`uncertainty-expansion`、`red-team`。
- **`skills/mumo/references/`** — 参考文档：`reading-reactions`、`writing-reactions`、`model-selection`、`synthesis`、`takeaway`、`operating-notes`。
- **`assets/logo.png`** — mumo 插件图标。

## 相关链接

- 产品主页 — https://mumo.chat
- 安装指南 — https://mumo.chat/install/antigravity
- MCP 参考文档 — https://mumo.chat/docs/mcp
- REST API 文档 — https://mumo.chat/docs/api
- 隐私政策 — https://mumo.chat/legal/privacy
- 服务条款 — https://mumo.chat/legal/terms
- 技术支持 — support@mumo.chat
- 问题反馈 — https://github.com/mumo-chat/mumo-antigravity/issues

## 许可协议

MIT
