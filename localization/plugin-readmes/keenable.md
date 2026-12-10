# 适用于 Antigravity 与 Gemini CLI 的 Keenable 插件

通过专为 AI 智能体打造的网页搜索引擎 [Keenable](https://keenable.ai)，在 Google Antigravity 或 Gemini CLI 中搜索网页并以干净的 Markdown 格式读取页面内容。**免密钥使用：** 无需注册，无需 API 密钥。

该插件可将你的智能体连接到 Keenable 托管的 MCP 服务器，并添加一项面向日常网页检索的技能。

## 安装

**Antigravity 插件市场**

Keenable 已上架 [Antigravity 插件市场](https://antigravity.google/docs/marketplace)。在 Antigravity 应用中，打开左侧边栏中的**自定义项**，进入**插件市场**，找到 **Keenable** 并点击卡片上的 **+** 按钮。已安装的插件会显示在**自定义项 → 已安装**中，并同步至 Antigravity CLI。

**Antigravity CLI**

```bash
agy plugin install https://github.com/keenableai/keenable-antigravity
```

**Antigravity 应用与 IDE**

将代码仓库克隆到全局插件目录，或克隆到某个工作区的 `.agents/plugins/` 目录以仅对该项目启用：

```bash
git clone https://github.com/keenableai/keenable-antigravity ~/.gemini/config/plugins/keenable
```

**Gemini CLI**

```bash
gemini extensions install https://github.com/keenableai/keenable-antigravity
```

**仅连接 MCP 服务器**

若只想接入工具而不安装技能，请将以下内容添加到 `~/.gemini/config/mcp_config.json`（Antigravity）：

```json
{
  "mcpServers": {
    "keenable": {
      "serverUrl": "https://api.keenable.ai/mcp-public"
    }
  }
}
```

配置完成后，即可直接提出需要查询实时网络的问题。

## 工具

| 工具 | 功能说明 |
|---|---|
| `search_web_pages` | 返回按相关性排序的网页搜索结果及各页面摘要，必要时可按站点或发布日期筛选。 |
| `fetch_page_content` | 将任意 URL 转换为干净的 Markdown，或仅按提取提示词返回所需部分内容。 |

## 技能

| 技能 | 功能说明 |
|---|---|
| `keenable-web` | 日常网页检索指南：何时发起搜索、何时读取完整页面以及如何规范引用来源。 |

## 示例提示词

```text
Find the release notes for the libraries in this project since our pinned
versions and list the breaking changes.
```

```text
Search github.com for reports of this error from the last 30 days and tell me
whether there is a known fix.
```

```text
Research the leading agent observability tools and compare them in a table,
with a source for every claim.
```

## 更高的速率限制

本插件默认不发送任何凭据，因此运行在 Keenable 的共享公共层级（参见[速率限制](https://docs.keenable.ai/rate-limits)）。如需使用你自己的 Keenable 账号，请从[控制台](https://app.keenable.ai/console)获取 API 密钥，并在 `~/.gemini/config/mcp_config.json` 中使用该密钥添加服务器：

```json
{
  "mcpServers": {
    "keenable-account": {
      "serverUrl": "https://api.keenable.ai/mcp-public",
      "headers": {
        "X-API-Key": "keen_<your_key>"
      }
    }
  }
}
```

无论使用哪个服务器配置，内置技能均可正常工作。

## 数据与安全

本插件仅通过 HTTPS 与 `https://api.keenable.ai/mcp-public` 通信。搜索查询词与请求的 URL 会发送给 Keenable，并附带用于标识插件流量的 `X-Keenable-Title` 请求头（`antigravity` 或 `gemini-cli`）。插件不发送凭据，不运行任何本地代码或 Shell 命令，也不读取任何本地文件。详见[隐私政策](https://keenable.ai/privacy)。

## 相关资源

- [Keenable](https://keenable.ai)
- [文档](https://docs.keenable.ai/integrations/antigravity)
- [支持与联系](https://keenable.ai/contact)

## 许可证

MIT
