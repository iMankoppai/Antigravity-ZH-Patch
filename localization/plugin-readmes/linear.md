<p align="center">
  <a href="https://linear.app" target="_blank" rel="noopener noreferrer">
    <img width="64" src="assets/logo.svg" alt="Linear logo">
  </a>
</p>
<h1 align="center">
  适用于 Antigravity 的 Linear 插件
</h1>
<h3 align="center">
  将你的 Linear 工作区引入 Antigravity
</h3>
<p align="center">
  查找议题、管理项目，让工作进展时刻同步。<br/>
  将你的代码与 Linear 中的团队协作紧密相连。
</p>

## 概览

Linear 插件将 Antigravity 连接到你的 Linear 工作区。无需离开开发工作流，即可查找议题、查看项目更新，以及创建或更新议题与文档。

本插件使用 [Linear 托管的 MCP 服务器](https://linear.app/docs/mcp)。只需使用你的 Linear 账号登录即可开始，无需 API 密钥或本地服务器。

## 快速上手

### 1. 从插件市场安装

在 Antigravity 中打开**自定义项 → 插件**，在插件市场中找到 **Linear**，然后点击**安装**。

### 2. 连接你的 Linear 账号

**安装插件只是第一步。在使用 Linear 工具之前，请先连接你的账号。**

1. 打开**智能体设置 → 自定义项**（macOS 快捷键为 `Cmd+,`）。
2. 点击插件对应 Linear MCP 服务器旁的**验证身份**。
3. 在浏览器中登录 Linear 并授权访问你的工作区。
4. 批准授权后，复制页面显示的授权码。
5. 返回 Antigravity，将授权码粘贴到设置中的身份验证输入框中，然后点击**提交**。

请将授权码粘贴到设置面板中，切勿发送到智能体对话里。验证身份完成后，Antigravity 会重新连接服务器，并在访问令牌过期时自动刷新。

### 3. 开始体验

向 Antigravity 提问：

> 列出分配给我的 Linear 议题，并按优先级分组。

一旦 Antigravity 成功从 Linear 获取你的议题，即表示连接完成。你还可以尝试：

- 总结我负责的 Linear 项目近期的最新动态。
- 查找与我正在编写的代码相关的 Linear 议题。
- 为我们刚刚发现的 Bug 创建一个 Linear 议题。
- 为我正在处理的议题添加一条进度更新。

## 故障排查

### 已安装，但无法使用 Linear 工具

请确认插件处于已启用状态，然后打开**智能体设置 → 自定义项**，为其中的 Linear MCP 服务器完成身份验证。安装插件并不会自动为你登录。

### 浏览器登录已完成，但 Antigravity 仍在等待

请从浏览器复制授权码，返回 Antigravity 设置中的身份验证输入框并点击**提交**。这种手动交接步骤是 [Antigravity OAuth 流程](https://antigravity.google/docs/mcp#oauth)的正常组成部分。

### 连接中断

在 Antigravity 中刷新或重新连接 Linear MCP 服务器；如系统提示，请重新完成身份验证。有关工作区访问权限与身份验证的更多帮助，请参阅 [Linear MCP 文档](https://linear.app/docs/mcp)。

## 开发

有关本地安装、打包详情及发布验证说明，请参阅 [RELEASING.md](RELEASING.md)。
