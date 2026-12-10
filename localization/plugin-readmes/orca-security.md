<p align="center">
  <img src="assets/logo.png" alt="Orca Security" width="96" />
</p>

<h1 align="center">适用于 Antigravity 的 Orca Security 插件</h1>

<p align="center">在你的 Antigravity 智能体中直接获取来自 Orca 的云安全上下文。</p>

<p align="center">
  <a href="LICENSE"><img alt="License: MIT" src="https://img.shields.io/badge/license-MIT-blue.svg" /></a>
  <img alt="Antigravity plugin" src="https://img.shields.io/badge/Antigravity-plugin-0080FF" />
</p>

## 功能介绍

将 Antigravity 智能体连接到 [Orca Security MCP 服务器](https://orca.security/mcp-server/)，使其能够使用你 Orca 账号中的实时数据进行告警研判、资产与攻击路径探索、云资产清单查询、合规性追踪以及云检测事件搜索。

### 你可以让智能体完成以下任务

- **告警：** 查找、筛选并研判告警。查看告警详情、时间线、攻击路径以及 AI 智能体分析结果。修改告警状态或评分、暂缓告警或添加备注。
- **资产：** 按名称或 ID 查询云资产。查看涉及该资产的告警和攻击路径，并将关键资产标记为核心资产（crown jewels）。
- **攻击路径：** 探索攻击者可能触达你最敏感资产的路径。
- **漏洞：** 检查某个 CVE 是否影响你的环境，并在 Orca 的 CVE 目录中查询其详情。
- **合规性：** 按账号或业务单元查看已启用的合规框架、未通过的控制项以及安全态势趋势。
- **云检测与响应（CDR）：** 搜索并分组统计云审计事件。
- **Orca AI 智能体：** 列出某条告警可用的智能体、运行分析并读取其输出结果。
- **文档：** 搜索 Orca 产品文档。

所有操作均使用你本人的 Orca 用户权限执行。

## 环境要求

- 拥有一个 Orca Security 账号
- 已安装 Antigravity 应用或 `agy` CLI

## 安装

**Antigravity CLI**（推荐）

```bash
agy plugin install https://github.com/orcasecurity/antigravity-plugin
```

使用 `agy plugin list` 验证安装。

**手动安装**

将代码仓库克隆到全局插件目录：

```bash
git clone https://github.com/orcasecurity/antigravity-plugin ~/.gemini/config/plugins/orca-security
```

若要仅对单个项目启用此插件，请将其克隆到对应工作区的 `.agents/plugins/` 目录中。安装后，插件会显示在**自定义项** > **已安装**下。

<details>
<summary>手动配置 MCP（不安装插件）</summary>

如果你不想安装插件，可将服务器添加到 `~/.gemini/config/mcp_config.json`：

```json
{
  "mcpServers": {
    "orca-security": {
      "serverUrl": "https://mcp.orcasecurity.io"
    }
  }
}
```

在 Antigravity IDE 中，你也可以从智能体面板打开同一个文件：**...** > **MCP 服务器** > **管理 MCP 服务器** > **查看原始配置**。

</details>

## 登录

本插件采用 OAuth 认证，无需额外配置，安装后即自动启用。首次连接其 MCP 服务器时，Antigravity 会提示你在浏览器中使用 Orca 账号登录，无需提供客户端 ID 或密钥。

如需重新登录，请前往**自定义项** > **已安装** > **MCP 服务器**，然后点击**验证身份**。

在 `agy` CLI 中，可通过 `/plugin` > **已安装** > **orca-security** > **登录** 完成登录。

<details>
<summary>改用 Orca API 令牌而非 OAuth</summary>

将以下服务器配置添加到 `~/.gemini/config/mcp_config.json`；如果你的账号不在美国区域，请替换为对应的区域 URL（例如 `https://api.eu.orcasecurity.io/mcp`）：

```json
{
  "mcpServers": {
    "orca-security-token": {
      "serverUrl": "https://api.orcasecurity.io/mcp",
      "headers": { "Authorization": "Token YOUR_ORCA_TOKEN" }
    }
  }
}
```

</details>

## 快速体验

- 展示我在 Orca 中最严重的告警
- 哪些攻击路径通向我最敏感的资产？
- 我在 CIS AWS Foundations 方面的合规状态如何？

## 代码仓库目录结构

```
.
├── plugin.json        Plugin manifest
├── mcp_config.json    Orca MCP server definition
├── assets/logo.png    Plugin logo
├── SECURITY.md        How to report vulnerabilities
└── LICENSE            MIT license
```

## 隐私政策

[Orca Security 隐私政策](https://orca.security/privacy-policy/)

## 支持

- **邮箱：** mcp@orca.security
- **文档：** https://docs.orcasecurity.io/docs/mcp-integration

## 安全

如需报告安全漏洞，请参阅 [SECURITY.md](SECURITY.md)。

## 许可证

[MIT](LICENSE)
