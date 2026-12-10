# Granola

让会议内容无缝融入你的工作流。

Granola 让你的智能体能够访问团队在会议中的讨论内容、达成的决策与作出的承诺。你无需切换上下文去翻找笔记，也不必让同事复述，就能在当前工作环境中直接获得答案。

## 配置

在 Google Antigravity 中，打开**自定义项 → 插件**并安装 Granola。首次使用 Granola 工具时，系统会提示你在浏览器中登录。你需要拥有包含会议数据的 [Granola](https://granola.ai) 账号。

## Granola MCP

本插件连接到位于 `https://mcp.granola.ai/mcp` 的 Granola MCP 服务器。插件仅负责安装此连接：工具及其使用说明均由服务器动态提供，因此即便服务器端更新，插件也不会过时。

## 发布

插件发布后，每当你修改清单、`mcp_config.json` 或 `assets/` 时，都应递增 `.antigravity-plugin/plugin.json` 中的 `version`。已安装的客户端仅在版本号变更时才会更新。

## 许可证

Apache-2.0。详见 [LICENSE](LICENSE)。

## 反馈

欢迎发送邮件至 hey@granola.so 与我们联系。
