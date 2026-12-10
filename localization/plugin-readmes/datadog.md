# Datadog Antigravity 插件

直接从 Antigravity 使用自然语言查询你的 Datadog 数据。可随时询问日志、指标、链路追踪、仪表板、监控器等信息。

## 准备工作

- 一个 [Datadog](https://www.datadoghq.com/) 账户
- 支持插件功能的 [Antigravity](https://antigravity.google/)（桌面端应用、IDE 或 CLI）

## 快速开始

1. 使用 CLI 或应用从 Antigravity 插件市场安装 Datadog 插件。

   **CLI：**

   ```
   agy plugin install datadog
   ```

   如果系统提示选择插件市场，可直接指定 `agy plugin install datadog@antigravity-plugins-partners`。运行 `agy plugin list` 确认插件已安装并启用。通过 CLI 安装的插件同样可在 Antigravity 应用和 IDE 中使用。

   **应用或 IDE：**
   1. 在左侧边栏中，选择 **Skills & Customizations**（或前往 **设置 → 自定义项**）。
   2. 打开 **市场** 标签页并搜索 **Datadog**。
   3. 点击 **安装**，如系统提示请重启 Antigravity，以加载插件的 MCP 服务器和技能。

   你也可以在对话输入框中输入 `/plugin` 打开插件管理界面。

2. 在 Antigravity 中运行 `/ddsetup`，将插件连接到你的 Datadog 账户。智能体会引导你选择正确的 Datadog MCP 域名。你可随时重新运行此命令。
3. 按照智能体的指示刷新 MCP 服务器，并在浏览器中登录 Datadog。

### 注意事项

如果你已经单独注册了 Datadog MCP 服务器（例如在你自己的 `mcp_config.json` 中存在 `datadog` 条目），请禁用或移除该条目以避免冲突。

## 使用插件

连接完成后，直接向智能体询问任何关于你 Datadog 数据的问题即可：

```
Show me error logs for the "checkout" service from the last hour
```

```
What monitors are currently alerting?
```

```
Find traces for service "api-gateway" with latency > 500ms
```

```
List my dashboards
```

## 无法连接？

**从未成功连接过？** 在 Antigravity 中运行 `/ddsetup` 命令，它将协助你提供正确的 Datadog MCP 域名并配置 MCP 服务器。

**之前正常但突然失效？** 在 Antigravity 中运行 `/ddconfig` 命令，它会检查你的站点、身份验证状态和网络访问情况，帮助你诊断问题。

**更新插件后无法使用？** 更新插件会重置其配置。请重新运行 `/ddsetup` 以恢复连接。

## 更改设置

本插件提供以下命令，可在智能体中运行以管理配置：

- `/ddconfig` — 更改你的 Datadog 站点或切换组织
- `/ddtoolsets` — 启用或禁用工具分组

进行任何配置更改后，需刷新 MCP 服务器才能使新设置生效——智能体会告知你具体操作步骤。

## 须知事项

- 身份验证在你的浏览器中通过 OAuth 完成。
- 不会向 AI 模型提供商发送任何 Datadog 凭据。

## 技术支持

- [Datadog MCP 服务器文档](https://docs.datadoghq.com/mcp_server/)

## 法律声明

请参阅本插件附带的 [LICENSE](LICENSE) 和 [NOTICE](NOTICE) 文件。

有关 Datadog 如何处理你的数据，请参阅 [Datadog 隐私政策](https://www.datadoghq.com/legal/privacy)。
