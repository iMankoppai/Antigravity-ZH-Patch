# Wix

在 Antigravity 中构建 Wix 应用与无头（Headless）网站，并管理你的 Wix 业务。本插件通过官方 Wix MCP 服务器将智能体连接至你的 Wix 账号，同时附带面向 Wix CLI、Wix Headless 以及 Wix 业务 API 的全套技能。

> 这些技能面向全新的 [Wix CLI](https://dev.wix.com/docs/wix-cli/guides/about-the-wix-cli)，不会生成旧版 Velo 或 Corvid 代码。

## 你可以做什么

- **构建 Wix 应用扩展：**仪表盘页面与弹窗、站点微件与插件、后端 API 与事件、服务插件（物流、税费、折扣）、嵌入式脚本以及数据集合。
- **构建无头网站：**基于官方发布且经过验证的 Wix 代码构建商店、预约、博客、活动、餐厅、作品集、会员专区等站点，可发布到 Wix 托管环境，也可接入你已有的前端项目。
- **管理 Wix 业务：**通过 Wix REST API 在你的站点上配置商品、服务、CMS 集合、定价方案等内容。
- **随时查阅文档：**检索 Wix API 与 SDK 文档，以及 Wix Design System 的组件和属性说明。

## 包含内容

- **Wix MCP 服务器**（`https://mcp.wix.com/mcp`）：列出你的站点、对站点调用 Wix API，并搜索 Wix 文档。首次使用 Wix 工具时，你需要在浏览器中登录你的 Wix 账号；该服务器在 **/mcp** 中显示为 `wix_mcp`。
- **技能**
  - `wix-app`：构建并审查 Wix CLI 应用扩展，为上架 Wix App Market 做好准备。
  - `wix-design-system`：Wix Design System 组件参考。
  - `wix-manage`：用于配置 Wix 业务解决方案（商店、预约、支付、CMS 等）的 REST 操作配方。
  - `wix-headless-kit`：基于官方按业务方案提供的代码快速构建并发布无头网站。首次构建站点时，该工具包会自动拉取相关代码（`wix-headless-templates`）。
  - `wix-docs`：编写代码前精确查阅 Wix 端点、字段或数据模式。
  - `wix-studio-two`：创建新的 Wix Studio Two 站点或打开现有站点，在远程机器上进行构建或修改，并在你要求时保存至 Wix。
  - `wix-readme`：本插件的索引目录，列出所有技能与 Wix MCP 工具及其用途。

## 前置要求

- 一个 [Wix 账号](https://www.wix.com)。
- [Node.js](https://nodejs.org)，用于运行 Wix CLI 及各项技能的辅助脚本。

## 了解更多

- [关于 Wix 技能](https://dev.wix.com/docs/api-reference/articles/ai-tools/about-wix-skills)
- [Wix MCP](https://dev.wix.com/docs/sdk/articles/use-the-wix-mcp/about-the-wix-mcp)
- [源码与问题反馈](https://github.com/wix/skills)
