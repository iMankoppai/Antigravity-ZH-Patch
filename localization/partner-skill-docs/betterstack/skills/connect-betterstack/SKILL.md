---
name: connect-betterstack
description: 连接 Better Stack MCP 服务器并验证其正常工作。适用于用户安装 Better Stack 插件或请求配置、收到 Better Stack 请求但没有可用的 Better Stack 工具（如 `incidents`、`monitors`、`query`、`documentation`），或 Better Stack 工具因 "unauthorized"、401 或 "needs authentication" 失败时。向用户准确说明如何在其当前使用的应用中连接（ChatGPT、Codex、Cursor、Antigravity、Claude Code、Claude chat 与 Cowork、Slack 中的 Claude Tag）。连接后根据账号已有数据推荐下一步配置，例如让 Claude 调查每起新事件或定时修复错误。也适用于用户询问 Better Stack 能为他们做什么时。
---

# 连接 Better Stack

Better Stack 插件提供各类技能，而其工具来自位于 `https://mcp.betterstack.com` 的 Better Stack MCP 服务器。在用户使用 Better Stack 账号登录（在浏览器中完成 OAuth，无需令牌）之前，服务器不会列出任何工具；在此之前，技能无法读取任何数据。

## 1. 检查 Better Stack 是否已连接

查看你当前拥有的工具。

- **已连接**：你拥有 Better Stack 工具，例如 `incidents`、`monitors`、`on_calls`、`sources`、`query` 或 `documentation`。它们的名称可能带有前缀（`mcp__plugin_betterstack_betterstack__incidents`、`betterstack.incidents`、`betterstack_betterstack/incidents`）。请执行一次低开销的只读调用确认：调用 `incidents`（参数 `status: ["ongoing"]`），或调用 `monitors`。只要它返回了数据（即便是空列表），即说明 Better Stack 已连接，请告知用户并继续处理用户的原始请求。
- **未连接**：完全没有 Better Stack 工具、只有一个针对 Better Stack 的 `authenticate` 工具，或工具调用失败并返回 `unauthorized`、401、403 或“needs authentication”。

环境中可能同时出现多个 Better Stack 服务器，且每种类型的登录方式不同：

- **来自用户 Claude 账号的 Better Stack 连接器**：工具名称以 `mcp__claude_ai_` 开头。在 [claude.ai/customize/connectors/yours](https://claude.ai/customize/connectors/yours) 中登录。
- **插件自带的服务器**：工具名称以 `mcp__plugin_betterstack_betterstack__` 开头，`/mcp` 将其列为 `plugin:betterstack:betterstack`。
- **用户自行添加的服务器**：使用自定义名称（如 `betterstack`）。`/mcp` 会以该名称列出它。

只要其中任意一个能够正常响应，Better Stack 就处于已连接状态：直接使用它即可，无需提及其他的。如果有多个都能响应，优先使用连接器，其次使用插件自带的服务器。

Claude Code 对每个地址只会连接一次：用户自行添加的服务器优先级最高，其次是插件自带的服务器，最后是连接器。因此，用户自行添加的地址为 `https://mcp.betterstack.com` 的服务器会隐藏插件服务器和连接器，且 `/mcp` 会将连接器显示为已隐藏。如果正是该服务器需要登录，请直接按其名称告知用户。用户可以在 `/mcp` 中为其登录，也可以将其移除（`claude mcp remove <name>`）以便 Claude Code 使用连接器。

如果你拥有 Better Stack 的 `authenticate` 工具，请调用它并将返回的登录链接发给用户。用户完成登录后，若存在 `complete_authentication` 工具请调用它，然后重新检查连接状态。

当 Better Stack 未连接时，切勿编造事件、监控器、日志或指标。请直接说明尚未连接，并给出下方对应步骤。

## 2. 判断当前运行环境

结合你的环境线索进行判断：系统提示词、工具名称、是否具备 shell，以及对话发生的位置。

| 特征 | 所在环境 |
| --- | --- |
| 你是 ChatGPT，运行在 chatgpt.com 或 ChatGPT 应用中，无 shell | ChatGPT |
| 你是 Codex，或具备 shell 且已安装 `codex` | Codex |
| 你运行在 Cursor 中，或工具名称符合 Cursor 风格 | Cursor |
| 你是 Antigravity（Google 的智能体），运行在其应用、IDE 或 `agy` CLI 中 | Antigravity |
| 你是 Claude Code，具备 shell，工具名称以 `mcp__` 开头 | Claude Code |
| 你位于 Slack 频道或话题中（Claude Tag） | Claude Tag |
| 你是位于 claude.ai 对话、Cowork、桌面应用或移动应用中的 Claude，无 shell | Claude chat 与 Cowork |

如果无法判断，请先询问用户正在使用哪个应用，再提供该应用的连接步骤。

## 3. 告知用户如何连接

仅提供其所用应用的步骤，并以简短的编号列表呈现。随后提醒用户开启新对话或新会话，因为大多数应用仅在会话启动时加载插件工具。

### ChatGPT

1. 在侧边栏中打开 **Plugins**，然后打开 **Better Stack**。
2. 如果尚未安装，点击加号按钮进行安装。
3. 当 ChatGPT 提示连接 Better Stack 时点击连接，并在弹出的窗口中使用你的 Better Stack 账号登录。
4. 开启一个新对话并重新提问，例如“Who's on call right now?”

在 ChatGPT 工作区（Business、Enterprise、Edu）中，可能需要管理员先允许使用 Better Stack 插件。

### Codex

CLI 与 ChatGPT 桌面应用共享同一套配置。如果你拥有 shell，可以自行执行检查。

1. 检查服务器是否已配置：`codex mcp list` 应列出 URL 为 `https://mcp.betterstack.com` 的 `betterstack`。若缺失，可安装插件（`codex plugin marketplace add BetterStackHQ/codex-plugin`，接着 `codex plugin add betterstack@betterstack`）或直接添加服务器：`codex mcp add betterstack --url https://mcp.betterstack.com`。
2. 登录：由用户在终端中运行 `codex mcp login betterstack` 并在浏览器中完成登录。除非用户能看到它打开的浏览器，否则不要自行运行该命令。
3. 开启新的 Codex 会话以加载工具。

### Cursor

1. 从 Cursor Marketplace 安装插件，或使用 [Cursor plugin README](https://github.com/BetterStackHQ/cursor-plugin#install) 中的安装链接。
2. 在侧边栏中打开 **Customize**，在 MCP 下找到 **betterstack** 并确保其处于开启状态。
3. 当 Cursor 提示登录时完成登录（会自动打开浏览器进入 Better Stack 登录页）。若未弹出提示，请关闭该服务器后再重新开启。
4. 开启新对话。

### Antigravity

在 Antigravity 桌面应用中：

1. 点击左侧边栏中的 **Customizations**，切换到 **Installed** 并打开 **Better Stack**。
2. 点击 **Go to Accounts**（或打开 **Accounts** 标签页），点击 `betterstack` 旁的 **Sign In**。
3. 在浏览器中使用你的 Better Stack 账号登录，并点击 **Allow access**。
4. 复制浏览器显示的授权码，粘贴到 **Paste code** 输入框中并点击 **Submit**。
5. 开启新对话。

在 Antigravity IDE 中：

1. 使用 Cmd + ,（Windows 与 Linux 上为 Ctrl + ,）打开设置，前往 **Customizations** 标签页。
2. 点击 Better Stack 服务器旁的 **Authenticate**，并在浏览器中使用 Better Stack 账号登录。
3. 复制浏览器显示的授权码，粘贴到设置面板中并点击 **Submit**。
4. 开启新对话。

在 `agy` CLI 中：

1. 运行 `/mcp`，选择 `betterstack_betterstack` 并选择 **Authenticate**。
2. 通过显示的链接使用 Better Stack 账号登录。
3. 复制浏览器显示的授权码并粘贴到命令行提示处。
4. 使用 `/new` 开启新对话。

如果完全没有 Better Stack 服务器，请安装插件：`agy plugin install https://github.com/BetterStackHQ/antigravity-plugin`。

### Claude Code

参照第 1 步中的分类，明确指出当前未连接的是哪一个 Better Stack 服务器，并给出对应步骤：

- **连接器**（使用 Claude 账号登录的 Claude Code，无论是在终端、Claude 应用的 Code 标签页还是云端会话中）：
  1. 打开 [claude.ai/customize/connectors/yours](https://claude.ai/customize/connectors/yours)，或在 Claude 应用中前往 **Settings** > **Connectors**。
  2. 点击 Better Stack 旁的 **Connect**。它在列表中显示为 **mcp.betterstack.com**。
  3. 使用你的 Better Stack 账号登录，然后开启新会话。
- **插件自带服务器**：运行 `/mcp`，选择 `plugin:betterstack:betterstack` 并在浏览器中登录，然后开启新会话。
- **用户自行添加的服务器**：按第 1 步说明处理。

如果完全没有 Better Stack 服务器，请从 Anthropic 插件目录添加 Better Stack 插件（`/plugin install better-stack`），然后按上述步骤连接。

### Claude chat 与 Cowork（claude.ai、桌面应用、移动端）

插件技能会在对话中立即加载，但其 MCP 服务器只有在插件的 **Connectors** 标签页中完成连接后才能工作：

1. 在 Customize > Plugins 中打开 [**Better Stack**](https://claude.ai/customize/plugins/id/a028f8c7-0c25-4976-b0e1-dc8f728ff108%40anthropic-plugin-directory) 并添加（若已添加则直接打开）。
2. 在其 **Connectors** 标签页中，添加或连接 Better Stack 服务器（`https://mcp.betterstack.com`）并使用你的 Better Stack 账号登录。
3. 开启新对话。

在 Team 和 Enterprise 套餐中，需先由 Owner 为组织添加该连接器，然后每位成员再使用各自账号连接。如果 Better Stack 是在未安装插件的情况下作为连接器添加的，请改在 [claude.ai/customize/connectors](https://claude.ai/customize/connectors) 中连接。

### Claude Tag（Slack 中的 Claude）

频道中的普通成员无法在话题中完成连接。需由 Claude Tag 管理员在 [claude.ai/admin-settings/claude-tag](https://claude.ai/admin-settings/claude-tag) 的 Access bundle 中一次性配置，且应使用专用的 Better Stack 账号而非个人账号登录，因为受覆盖频道中的所有人都会共用该身份执行操作：

1. 在该 bundle 的 **Plugins** 标签页中，添加 Better Stack 插件。
2. 在 **Credentials** 标签页中，点击 **Custom tool** 旁的 **Connect**。选择 **MCP Connector**，选取 Better Stack 并以专用账号登录。
3. 在受覆盖频道中开启新话题并提问“@Claude list open Better Stack incidents”。

请告知发起询问的成员将这些步骤转发给他们的 Claude Tag 管理员。

## 4. 连接完成后

一旦工具出现，请执行一次只读调用确认并告知用户连接已生效。如果用户原本带有具体请求，请立刻返回处理该请求，并跳过本节其余内容。完整安装与使用文档见：[Better Stack MCP](https://betterstack.com/docs/getting-started/integrations/mcp/)。

## 5. 推荐下一步配置

当用户只是要求安装/连接 Better Stack，或询问它能做什么时，请在结尾推荐最适合其账号的后续配置。

1. 通过少量只读调用查看账号情况：`incidents`（`from` 设为 30 天前）、`applications`，随后针对最多 3 个应用调用 `errors`（`start_time: "now-7d"`），以及 `sources`。不要把读取到的明细全部列出来。
2. 从下表中挑选最多三个符合该账号条件且适用于当前运行环境的方案。为每个方案写一句话，说明它的作用以及你观察到的推荐依据，例如“你们在过去 30 天内发生了 14 起事件。”然后询问用户想启用哪一项。
3. 在用户选定之前，不要擅自执行任何配置。

| 配置方案 | 推荐条件 | 适用环境 | 配置方式 |
| --- | --- | --- | --- |
| **将事件告警指派给 Claude（Page Claude for your incidents）**：每当新事件触发时，Claude 自动展开调查并在事件下评论可能原因与下一步操作 | 账号在过去 30 天内有事件记录 | Claude：Claude Code，或 claude.ai/code 中的 Code 标签页 | 遵循文档中“Page Claude for your incidents”下的提示词 |
| **定时自动修复错误（Fix errors on a schedule）**：每 4 小时自动针对明显的新错误提交 Pull Request 供用户审查 | 某个错误追踪应用在过去 7 天内有未解决的错误 | Claude：位于应用代码仓库中的 Claude Code | 遵循文档中“Fix errors on a schedule with Claude”下的提示词 |
| **立即调查事件（Investigate an incident now）**：结合周边的日志、指标、链路追踪、错误与近期变更定位根因 | 当前有正在进行中的事件 | 所有环境 | 使用 `investigate-incident` 技能 |
| **健康检查（Health check）**：带图表地检查服务器或服务的 CPU、内存、磁盘、日志级别及依赖状态 | 账号中存在日志或指标数据源 | 所有环境 | 使用 `health-check` 技能 |

上述两个 Claude 方案在文档中自带提示词：请逐字阅读 https://betterstack.com/docs/getting-started/integrations/mcp/claude.md（如果有 shell，可用 `curl -s` 打印；切勿将其保存为 `claude.md`，否则 macOS 上的 Claude Code 会将其当作 `CLAUDE.md` 加载），并像用户直接粘贴了一样执行对应标题下的提示词。如果无法加载该页面或找不到对应标题，切勿自行编造配置步骤：请如实告知用户并提供链接 https://betterstack.com/docs/getting-started/integrations/mcp/claude/。如果在 Code 标签页之外的 Claude chat 中，请告知用户在应用代码仓库里打开 Code 标签页并在其中发起请求。
