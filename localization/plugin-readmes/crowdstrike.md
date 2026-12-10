# 适用于 Antigravity 的 CrowdStrike Falcon

通过官方 CrowdStrike MCP 服务器将 Google Antigravity 连接到 CrowdStrike Falcon 平台。你的智能体可以在你的 Falcon 租户中分流研判检测告警、调研威胁情报、检索 Next-Gen SIEM，并处理主机、漏洞、云安全及身份数据。

## 主要功能

CrowdStrike MCP 服务器提供覆盖众多 Falcon 模块的工具。有关最新的模块、工具列表及示例提示词，请参阅[模块文档](https://developer.crowdstrike.com/falcon-mcp/modules/overview/)。

## 配置步骤

1. 从 Antigravity 插件市场安装本插件。
2. 启用插件。Antigravity 会要求输入 **Falcon MCP 服务器 URL（Falcon MCP server URL）**。请根据你的 Falcon 云区域填写对应的 URL：

   | Falcon 云区域 | MCP 服务器 URL |
   | --- | --- |
   | US-1 | `https://mcp.crowdstrike.com/v1` |
   | US-2 | `https://mcp.us-2.crowdstrike.com/v1` |
   | EU-1 | `https://mcp.eu-1.crowdstrike.com/v1` |

3. 打开插件并选择 **MCP** 标签页。在登录前，服务器会显示 **需要配置（Setup required）**。点击 **验证身份**。
4. 在浏览器中登录 Falcon 并批准访问权限。
5. 开启一个新对话，并尝试其中一条建议提示词。

## 故障排查

| 现象 | 解决方法 |
| --- | --- |
| 登录前服务器显示 `Unauthorized` | 这是正常现象。请点击 **验证身份**。 |
| 无法登录 Falcon | 请确认填写的服务器 URL 与你的 Falcon 控制台属于同一个 Falcon 云区域。 |

## 技术支持

请联系 <cloud-integrations-alliances@crowdstrike.com>。

## 许可协议

MIT。请参阅 [LICENSE](LICENSE)。
