# n8n for Google Antigravity

借助 15 项官方技能与你的实例 MCP 服务器，构建、测试并管理 n8n 工作流。

## 前置要求

请使用当前版本的 Antigravity，以及已启用 **Settings > Instance-level MCP** 的 n8n 实例。MCP 功能需要 n8n 2.2.0 或更高版本。较新的工具取决于 n8n 版本、已启用的功能以及授予的权限作用域。

## 安装与连接

从源码构建需要 Node.js 22 或更高版本。已安装的插件本身不依赖 Node.js 运行时。

```bash
git clone https://github.com/n8n-io/skills.git
cd skills
node .antigravity-plugin/build.mjs
agy plugin validate --strict dist/antigravity
agy plugin install dist/antigravity
```

1. 在 Antigravity 中打开**自定义项 > 已安装**，启用 **n8n**。如果未显示，请重启应用。
2. 填入 n8n 设置中完整的 **n8n MCP server URL**，包括 `/mcp-server/http` 及所有实例子路径。远程实例请使用 HTTPS。
3. 为内置服务器验证身份。登录 n8n 并选择所需权限。如果 Antigravity 要求输入授权码，请从回调页面复制填入。
4. 开启对话并询问：**Find workflows on my n8n instance.**

Antigravity 直接处理 OAuth 认证。一条常驻规则会加载入口技能，该技能以参考文件方式读取原始路由文档，从而规避 Antigravity 24 KB 的技能正文长度限制。构建脚本会原样复制所有共享技能内容，并保留现有的客户端适配器不受影响。请安装构建生成的产物包，而非直接安装代码仓库根目录。

如需切换实例，请打开插件的 **MCP** 标签页并配置 `n8n-mcp`。其工具命名空间为 `n8n-skills_n8n-mcp`。保存完整端点后，前往 **Accounts** 重新登录。请禁用指向同一实例的任何重复连接。

## 故障排查

| 现象 | 排查项 |
|---|---|
| 插件始终处于禁用状态 | 启用插件前，请先填写其 MCP URL。 |
| 连接失败 | 检查完整的端点地址、证书、网络连通性以及实例级 MCP 设置。 |
| 登录失败 | 重新验证身份。在同一 URL 下更换数据库可能会残留缓存的客户端注册信息；对于临时实例请使用独立端点。重新安装插件不会重置该注册信息。 |
| 缺少工作流或工具 | 检查项目权限、工作流 MCP 访问设置、所选权限作用域及 n8n 版本。只读授权会隐藏写入和执行类工具。 |
| 技能未被调用 | 确认插件已启用。可使用 `/using-n8n-skills-official` 显式加载路由。 |

## 已测试范围

原生 OAuth 与工作流操作已在 macOS 上基于 Antigravity App 2.30.0 和自托管 n8n 2.47.3 完成测试。原生规则也能正常加载路由技能与能力技能。打包校验已在 macOS、Windows 与 Linux 上构建产物包，并将每个复制的技能文件与源文件进行了逐一比对。

Windows/Linux 桌面端、n8n Cloud、远程 HTTPS/子路径、实际应用压缩（compaction）以及撤销授权后的重新认证尚未测试。MCP Apps、elicitation、远程技能资源、完整智能体操作及长时运行恢复均需单独测试。能够发现工具并不代表支持上述可选协议。

## 更新与卸载

如需更新，请在克隆目录中运行 `git pull`，然后再次执行上方的构建、校验与安装命令。重启 Antigravity 并检查连接状态。

如需移除插件，请运行 `agy plugin uninstall n8n-skills`。随后请在 n8n 的 MCP 设置中撤销对应连接以移除 OAuth 授权。卸载插件不会自动撤销该授权。

参考来源：[Google 插件配置](https://antigravity.google/docs/plugins)、[插件规则](https://antigravity.google/docs/build-plugins/#rules)、[n8n MCP 配置](https://docs.n8n.io/build/ways-of-building-workflows/connect-to-n8n-mcp-server/)。
