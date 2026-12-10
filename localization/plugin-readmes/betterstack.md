# 适用于 Antigravity 的 Better Stack 插件

通过 Model Context Protocol (MCP) 将 Antigravity 连接到你的 [Better Stack](https://betterstack.com) 事件管理（Incidents）和遥测（Telemetry）数据。你的智能体可以用自然语言调查故障事件、查看当前值班人员、管理在线率监控、查询日志、指标、链路追踪、错误及真实用户监控（RUM），并构建仪表板。

## 安装

```bash
agy plugin install https://github.com/BetterStackHQ/antigravity-plugin
```

该插件会添加 Better Stack MCP 服务器（`https://mcp.betterstack.com`）及其配套技能。只需使用你的 Better Stack 账号登录一次，无需手动配置令牌：

**在 Antigravity 桌面应用中：**

1. 点击左侧边栏中的**自定义项**，切换到**已安装**并打开 **Better Stack**。此时会显示**需要配置**。
2. 点击**前往账号**（或打开**账号**选项卡），然后点击 `betterstack` 旁的**登录**。
3. 在浏览器中使用你的 Better Stack 账号登录并点击**允许访问**。
4. 复制浏览器显示的授权码，粘贴到**粘贴代码**输入框中并点击**提交**。账号状态将变为**已连接**。
5. 开启新对话以加载工具。

**在 Antigravity IDE 中：**

1. 按 Cmd + ,（Windows 和 Linux 上为 Ctrl + ,）打开设置，然后前往**自定义项**选项卡。
2. 点击 Better Stack 服务器旁的**验证身份**，并在浏览器中登录。
3. 复制浏览器显示的授权码，粘贴到设置面板中并点击**提交**。
4. 开启新对话以加载工具。

**在 `agy` CLI 中：**

1. 运行 `/mcp`，选择 `betterstack_betterstack` 并选择**验证身份**。
2. 打开显示的链接，使用你的 Better Stack 账号登录。
3. 复制浏览器显示的授权码并粘贴到提示符中。
4. 运行 `/new` 开启新对话以加载工具。

加载后的工具将以 `betterstack_betterstack/<tool>` 形式显示，例如 `betterstack_betterstack/on_calls`。

### 尚未连接？

插件内置的 **connect-betterstack** 技能会检查 Better Stack 工具是否已连接。当收到 Better Stack 相关请求但尚未连接时，智能体会告知你如何连接，而不会静默失败。你也可以直接对它说：*「配置 Better Stack。」*

## 功能示例

你可以尝试这样向智能体提问：

- *「列出当前处于宕机状态的所有监控项。」*
- *「我这个月网站的可用率是多少？」*
- *「昨天发生了哪些故障事件？」*
- *「现在谁在值班？」*
- *「确认故障事件 #1234，并添加一条关于修复方案的评论。」*
- *「构建一个探索查询，查找过去一小时内的 HTTP 500 错误。」*
- *「创建一个仪表板，展示我的 API 服务的错误率。」*

## 工具

本插件提供完整的 Better Stack MCP 工具集：

- **Incidents**（原 Uptime）：故障事件、值班排班与升级策略、在线率监控、心跳检测与状态页。
- **Telemetry**：仪表板、图表、告警、日志/指标/错误查询、数据源与应用。
- **Documentation**：在 Antigravity 内直接搜索 Better Stack 文档。

完整工具参考与示例提示词请参阅 [Better Stack MCP 集成文档](https://betterstack.com/docs/getting-started/integrations/mcp/)。

## 技能

插件内置了多项技能，教导智能体如何高效使用 Better Stack，并在任务需要时自动加载对应技能。

**故障调查**

- **investigate-incident**：端到端调查故障事件或告警。它会定位事件、查看当前值班人员，拉取事件开始时间前后的错误、日志、链路追踪、指标与发布记录，并生成一份简明态势报告。除非明确要求执行操作，否则始终保持只读。
- **health-check**：对服务器或服务进行快速健康评估（CPU、内存、磁盘、网络、日志级别、依赖项），并附带可视化图表。

**数据查询**

- **logs-query**、**spans-query**、**metrics-query**、**errors-query**：涵盖各类数据对应的 SQL 方言，以及可能导致查询失败或数值出错的常见陷阱。
- **collector-queries**：面向 Better Stack Collector 数据源、久经验证的主机、容器与服务查询模板。

**仪表板与告警**

- **dashboard-builder**、**dashboard-layout**：构建结构清晰、易于阅读的仪表板，支持模板变量与整洁的网格布局。
- **chart-generation**、**chart-styling**、**map-hierarchy-charts**：图表类型、计量单位与样式配置指南。
- **chart-alerts**：在图表上配置阈值告警、相对变化告警与异常检测告警。
- **uptime-monitors**：在线率监控类型、有效配置参数及升级策略。

**迁移**

- **grafana-import**：在 Better Stack 中重建 Grafana 仪表板。

## 身份验证

推荐使用 OAuth 流程。如果你更倾向于使用 API 令牌，请将服务器添加到你自己的 `~/.gemini/config/mcp_config.json` 中并附带 `Authorization` 请求头。详见 [API 身份验证](https://betterstack.com/docs/uptime/api/getting-started-with-uptime-api/)：

```json
{
  "mcpServers": {
    "betterstack": {
      "serverUrl": "https://mcp.betterstack.com",
      "headers": {
        "Authorization": "Bearer $TOKEN"
      }
    }
  }
}
```

## 限制可用工具

可通过以下任一请求头限制智能体可调用的工具范围：

- `X-MCP-Tools-Only`：白名单（仅开放列出的工具）
- `X-MCP-Tools-Except`：黑名单（开放除列出项以外的所有工具）

```json
{
  "mcpServers": {
    "betterstack": {
      "serverUrl": "https://mcp.betterstack.com",
      "headers": {
        "X-MCP-Tools-Only": "monitors,monitor,incidents,incident"
      }
    }
  }
}
```

适用于向智能体授予只读权限、将范围限定于特定工作流，或精简初始上下文大小。

## 相关链接

- [Better Stack](https://betterstack.com)
- [MCP 集成文档](https://betterstack.com/docs/getting-started/integrations/mcp/)

## 维护者须知

- **四个插件共用同一版本号。** Claude（[claude-plugin](https://github.com/BetterStackHQ/claude-plugin)）、Codex（[codex-plugin](https://github.com/BetterStackHQ/codex-plugin)）、Cursor（[cursor-plugin](https://github.com/BetterStackHQ/cursor-plugin)）和 Antigravity（[antigravity-plugin](https://github.com/BetterStackHQ/antigravity-plugin)）四个插件始终以相同版本号同步发布。只要变更提升了任一插件的版本号，就必须通过同时提交的 PR 将四个插件统一升级至该版本号，即便其他插件没有其他改动。版本号定义位于 `.claude-plugin/plugin.json` 与 `.claude-plugin/marketplace.json`（Claude）、`.codex-plugin/plugin.json`（Codex）、`.cursor-plugin/plugin.json`（Cursor）以及 `plugin.json`（Antigravity）。每次修改后、提交 PR 前，请在此处运行 `agy plugin validate --strict .`。
- **技能源自 AI SRE。** 除 `investigate-incident` 和 `connect-betterstack` 之外，其余所有技能均通过维护者代码仓库 `BetterStackHQ/mcp-plugins`（`sync-skills/`）中的同步工具从 aisre-proxy 中的 AI SRE 技能构建而来。请在 aisre-proxy 中修改后再执行同步。

## 许可证

MIT。详见 [LICENSE](LICENSE)。
