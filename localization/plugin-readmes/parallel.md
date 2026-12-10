# Parallel for Antigravity

使用 Parallel 在 Antigravity 中搜索网络并读取网页。本插件通过托管的 Parallel Search MCP 服务器提供 `web_search` 与 `web_fetch` 能力。无需 Parallel 账号、API Key 或 Parallel CLI。

## 安装

确保已安装 [Antigravity CLI](https://antigravity.google/docs/cli/install)，然后运行：

```bash
agy plugin install https://github.com/parallel-web/parallel-antigravity-plugin
agy plugin list --json
```

本插件直接连接到 Parallel 托管的 Search MCP 服务器，无需配置 Parallel 登录信息或 API Key。Antigravity 可能会提示你批准工具调用。

### 从本地检出目录安装

```bash
git clone https://github.com/parallel-web/parallel-antigravity-plugin.git parallel
cd parallel
agy plugin validate . --strict
agy plugin install .
agy plugin list --json
```

本插件名称为 `parallel`，仅包含一个 MCP 服务器，不包含技能、智能体或钩子。如果你已经单独配置了其他 Parallel MCP 连接，请仅保留一个处于启用状态，以避免工具重复。

## 快速上手

打开**自定义项 → 已安装 → Parallel**，然后选择一个起始提示词。发送前请先选定你的项目。如果是询问功能或报错问题，请附上功能描述或完整的错误信息，以便 Antigravity 获取所需上下文。

你可以让 Antigravity 查找最新文档、排查报错或读取网页。工具活动记录中应显示 Parallel 的 `web_search` 或 `web_fetch`。Antigravity 可能会提示你批准工具调用。

## 隐私与支持

工具调用会将搜索查询、查询目标、请求的 URL 以及可选的会话元数据发送至 Parallel。本插件不配置任何身份验证请求头或本地命令。匿名访问受免费层速率限制约束。

请参阅 [Search MCP 文档](https://docs.parallel.ai/search/search-mcp)、[隐私政策](https://parallel.ai/privacy-policy)及[客户条款](https://parallel.ai/customer-terms)。如需帮助，请发送邮件至 [support@parallel.ai](mailto:support@parallel.ai)。

如需卸载：

```bash
agy plugin uninstall parallel
```
