# 适用于 Antigravity 的 Notion 插件

将 [Google Antigravity](https://antigravity.google/docs/plugins) 连接到 [Notion MCP 服务器](https://developers.notion.com/docs/notion-mcp)，并集成 [MCP 客户端技能](../../skills/mcp-clients/)。

## 安装

```sh
agy plugin install https://github.com/makenotion/notion-cookbook/tree/main/plugins/antigravity
```

首次调用 Notion 工具时，系统会打开浏览器窗口以授权访问你的工作区。

## 包含内容

| 文件              | 用途                                                          |
| ----------------- | ------------------------------------------------------------- |
| `plugin.json`     | Antigravity 插件清单                                          |
| `mcp_config.json` | 位于 `https://mcp.notion.com/mcp` 的 Notion MCP 服务器（OAuth） |
| `logo.svg`        | 插件图标                                                      |
| `skills/`         | 由 `skills/mcp-clients/` 生成，请勿直接编辑。                 |

## 维护说明

请在 [`skills/mcp-clients/`](../../skills/mcp-clients/) 中编辑技能，然后从代码仓库根目录运行 `npm run plugins:build` 并提交生成结果。CI 会运行 `npm run plugins:check`，当 `skills/` 目录过时时检查将会失败。

按 Antigravity 加载插件的方式进行校验：

```sh
agy plugin validate plugins/antigravity --strict
```
