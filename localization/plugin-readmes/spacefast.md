# 适用于 Claude Code 的 Spacefast 插件

![Spacefast](assets/logo.png)

无需离开 Claude Code，即可发布本地文件并管理 Spacefast 空间。本插件包含 12 项任务技能、1 项配置技能以及 1 个托管 HTTP MCP 连接。

## 安装

```bash
claude plugin marketplace add spacefast/plugins
claude plugin install spacefast@spacefast
```

安装完成后，请运行 `/reload-plugins` 或开启新的 Claude Code 会话。

## 使用方法

只需告诉 Claude：**使用 Spacefast 发布此项目。** 对应的技能会自动处理构建、发布、编辑、分享、域名配置或部署恢复。

匿名发布通过 CLI 完成：`sf publish` 无需账号即可运行，并返回一个在线访问 URL（Live URL）与认领链接。托管 MCP 连接在调用任何工具前都需要先完成浏览器 OAuth 认证。

## 内置功能

- 发布文件与文件夹，并持续更新同一空间
- 无需本地检出，直接通过 MCP 编辑 Space 源文件
- 查看部署记录、域名与访问分析数据
- 安全处理匿名认领操作与账号令牌
- 根据任务智能选择直接发布或托管 MCP
- 位于 `https://mcp.spacefast.com` 的托管 HTTP MCP，支持浏览器 OAuth

## 发布到你的团队

当 Claude 提示你授权时，完成浏览器 OAuth 流程即可。

## 关联项目与设计验证

在处理已关联项目时，技能会读取 `.spacefast/space.json` 并保留其现有的 Space 关联。请将 `.spacefast/state.json` 视为凭据材料：切勿打印、提交到代码仓库或归档该文件。

发布类技能要求在通过 MCP 或 CLI 部署变更内容（包括构建与上线推广）之前先执行 `verify-design-system`。请继续遵循用户既有的任务与审批要求。

此 Claude 插件不包含生命周期钩子，上述检查完全依赖技能指令完成。

## 数据处理

Spacefast 由 Automattic Inc. 开发。托管 MCP 连接会通过 HTTPS 将执行你所请求任务所需的内容和账号数据发送至 `https://mcp.spacefast.com`。Spacefast 会读取并存储你选择发布或管理的文件、源代码及其他内容，这些内容可能包含个人数据。账号与团队功能还会使用姓名、电子邮箱等个人资料信息。OAuth 凭据由 Claude 负责管理，插件本身不捆绑任何凭据。

如果你选择使用可选的 CLI，它会向 `https://api.spacefast.com` 发送 API 请求，并将你选定的文件上传到该 API 返回的目标地址。CLI 传输发生在已声明的 MCP 连接之外。已发布的内容将根据该 Space 的访问权限设置对外提供服务。

内容与账号数据的保留时间可能超过 30 天。删除一个 Space 会立即使其下线，但其内容会保留至 Spacefast 执行彻底清除为止。CLI 的安装与配置遥测数据会发送至 `https://api.spacefast.com/v1/events`，并适用下文所述的独立保留期限与退出机制。

请参阅[隐私政策](https://automattic.com/privacy/)、[服务条款](https://automattic.com/tos/)及[支持页面](https://automattic.com/contact/)。

## 遥测

CLI 仅记录安装与配置结果：智能体类型、安装方式、执行结果、原因代码、CLI 版本、操作系统及时间戳。绝不发送设备、用户、团队、路径、文件内容或凭据标识符。如需在发送任何事件前禁用数据披露与上报，请设置环境变量 `SPACEFAST_TELEMETRY_DISABLED=1` 或 `DO_NOT_TRACK=1`。

原始事件数据保留 30 天，汇总计数保留 90 天。详见[隐私政策](https://automattic.com/privacy/)。

## 使用指南

- [Spacefast 智能体指南](https://spacefast.com/docs/agents)
- [Claude Code 插件安装指南](https://code.claude.com/docs/en/discover-plugins)
- [Spacefast CLI 参考](https://spacefast.com/docs/cli)
