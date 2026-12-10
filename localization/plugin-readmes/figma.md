# skills-figquery

这是面向 FigQuery 的技能变体目录。目前仅 Cursor 会读取此目录：[`.cursor-plugin/plugin.json`](../.cursor-plugin/plugin.json) 将其 `skills` 字段指向此处，从而覆盖了 Cursor 默认的 `skills/` 目录发现机制。

其他所有客户端仍继续读取 [`skills/`](../skills)：

- Claude Code，通过 `.claude-plugin/plugin.json`（未设置 `skills` 字段，因此默认读取 `skills/`）
- GitHub Copilot，通过 `github/awesome-copilot` 中的 `.github/plugin` 条目
- Gemini CLI，通过 `gemini-extension.json`（完全不声明任何技能）

本目录包含 18 项 FigQuery 技能。其中的可用技能及指导说明可能与默认的 `skills/` 目录树有所不同。

本目录内容由 `figma/figma` 中的 `mcp-sync-skills` 技能自动生成。`skills/` 来自 `figma-plugin` 插件；本目录来自 `figma-plugin-fig-query`，且受限于该插件的 `sync_allowlist.json`。本目录中的所有技能均直接源自该 FigQuery 插件。请勿手动编辑这两个目录树中的任何文件。
