# 适用于 Antigravity 与 Gemini CLI 的 Keenable SELECT 插件

向实时网络提问，直接获取结构化数据表。[Keenable SELECT](https://docs.keenable.ai/select) 通过单条 SQL 查询遍历实时搜索结果：服务器自动执行搜索、阅读网页、提取问题所需字段，并返回附带来源链接的数据行。你只需用自然语言提问，由智能体代为编写查询。

该插件可将你的智能体连接至托管的 SELECT MCP 服务器，并添加一项技能，指导智能体判断何时值得调用 SELECT 以及如何处理查询结果。使用前需要一个 Keenable 账号：在浏览器中登录一次即可，每次查询的费用将计入该账号。

## 安装

**Antigravity CLI**

```bash
agy plugin install https://github.com/keenableai/keenable-select-antigravity
```

**Antigravity 应用与 IDE**

将代码仓库克隆到全局插件目录，或克隆到某个工作区的 `.agents/plugins/` 目录以仅对该项目启用：

```bash
git clone https://github.com/keenableai/keenable-select-antigravity ~/.gemini/config/plugins/keenable-select
```

**Gemini CLI**

```bash
gemini extensions install https://github.com/keenableai/keenable-select-antigravity
```

首次使用时，请为 `keenable-select` 服务器验证身份：浏览器会打开你的 Keenable 账号登录页面；批准授权后，工具即会显示。还没有账号？前往 [app.keenable.ai/signup](https://app.keenable.ai/signup) 注册。

**仅连接 MCP 服务器**

若只想接入工具而不安装技能，请将以下内容添加到 `~/.gemini/config/mcp_config.json`（Antigravity）：

```json
{
  "mcpServers": {
    "keenable-select": {
      "serverUrl": "https://select.keenable.ai/mcp"
    }
  }
}
```

## 工具

| 工具 | 功能说明 |
|---|---|
| `select` | 针对实时网页搜索结果执行一条只读 SQL 查询，返回结果表和结果集 ID。后续追问可直接读取该 ID，无需重复搜索。 |
| `generate_html_report` | 将基于命名结果集生成的报告发布为网页并返回其访问链接。 |
| `revoke_html_report` | 下线已发布的网页报告。 |

## 技能

| 技能 | 功能说明 |
|---|---|
| `keenable-select` | 指导智能体何时选用 SELECT 而非单次搜索、如何界定返回列范围、向用户说明耗时与成本，以及何时发布报告。 |

## 示例提示词

```text
Which open-source vector databases come up most in 2026 comparisons? Give me a
table with license, latest version and a source for each.
```

```text
List AI agent startups that announced a seed round in the last 30 days, with
amount, lead investor and source.
```

```text
Compare the pricing of the main LLM observability tools in one table: free
tier, paid entry price, what is metered.
```

## 使用预期

- 每次查询耗时从数秒到数分钟不等，因为服务器会执行搜索、读取网页并对每个页面运行 LLM 进行提取。
- 大型数据表会先以预览形式返回；完整表格保留在结果集中，保存期限为 30 天。
- 提取功能仅忠实呈现网页所载内容，不对其进行事实核查。

## 改用 API 密钥替代登录

如需使用来自[控制台](https://app.keenable.ai/console)的 API 密钥替代浏览器登录：

```json
{
  "mcpServers": {
    "keenable-select": {
      "serverUrl": "https://select.keenable.ai/mcp",
      "headers": {
        "X-API-Key": "keen_<your_key>"
      }
    }
  }
}
```

## 数据与安全

本插件仅通过 HTTPS 与 `https://select.keenable.ai/mcp` 通信。查询内容以及所搜索和读取的网页均由 Keenable 处理并计入已登录账号的账单，同时附带用于标识插件流量的 `X-Keenable-Title` 请求头（`antigravity-select` 或 `gemini-cli-select`）。报告仅在你主动要求时发布；在被撤销前，任何持有链接的人均可打开该报告。本插件不执行任何本地代码或 Shell 命令，也不读取任何本地文件。详见[隐私政策](https://keenable.ai/privacy)。

## 相关资源

- [Keenable SELECT 文档](https://docs.keenable.ai/select)
- [Keenable](https://keenable.ai)
- [支持与联系](https://keenable.ai/contact)

## 许可证

MIT
