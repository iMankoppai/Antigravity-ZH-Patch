# 适用于 JetBrains IDEs 的 Atlassian Teamwork Graph CLI

借助 Teamwork Graph CLI，将你的 Atlassian 工作上下文引入 JetBrains IDEs。它让你能够直接从终端和编程智能体中访问 Jira 问题单、Confluence 页面、Bitbucket 拉取请求以及其他关联的工作数据。

全新安装后，如果尚未检测到 Teamwork Graph CLI，插件会显示一条一次性的设置通知。

## 配置 Teamwork Graph

1. 打开 **查找操作（Find Action）**（macOS 上为 `Cmd+Shift+A`，Windows 和 Linux 上为 `Ctrl+Shift+A`），或打开 **Tools** 菜单。
2. 选择 **TWG: Set Up**。
3. 查看确认信息，然后选择 **继续（Continue）**。
4. 在 **TWG Setup** 终端中完成安装和登录步骤。

## Teamwork Graph CLI 的功能

Teamwork Graph CLI 是 Atlassian 推出的智能体优先接口，可贯通你的全部工作上下文。你可以在终端或编程智能体中使用它来：

- 搜索 Jira、Confluence、JSM、Assets、Bitbucket、目标、项目及其他关联数据。
- 梳理责任归属、领域专家、依赖关系与关联工作项。
- 总结进度状态、分流评审任务并准备交接材料。
- 在不丢失背景上下文的情况下创建和更新工作内容。

例如，你可以问编程智能体：“有哪些 PR 正在等我处理，哪些评审已经停滞很久了？”

## 本插件的工作方式

- 打开一个可见的交互式终端，并发送官方 Teamwork Graph CLI 安装命令。
- 在 Windows 上显式调用 PowerShell，在 macOS 和 Linux 上使用常规终端 Shell。
- 将安装、OAuth 登录、凭据存储、技能以及健康检查完全交由 Teamwork Graph CLI 自身处理。

本插件绝不会收集凭据，也不会在后台静默运行安装程序。

## 系统要求

- 基于 IntelliJ Platform 2024.1 或更高版本的 JetBrains IDE，且已启用内置的 Terminal 插件。
- 用于下载并对 Teamwork Graph CLI 进行身份验证的互联网连接。

该操作使用 IDE 后端终端，因此在远程主机上安装此插件时，也同样支持远程开发。

进一步了解 [Teamwork Graph CLI](https://developer.atlassian.com/cloud/twg-cli/)。

## 开发指南

构建并测试插件：

```shell
./gradlew test verifyPlugin buildPlugin
```

启动一个已安装此插件的 IntelliJ 开发实例：

```shell
./gradlew runIde
```

可安装的 ZIP 包将输出至 `build/distributions/` 目录。

## 发布签名

发布签名使用通过安全环境变量提供的 Atlassian 自有证书和私钥。切勿将签名凭据提交到代码仓库中。

将以下环境变量设置为 PEM 内容或其单行 Base64 编码：

- `CERTIFICATE_CHAIN`：X.509 证书链。
- `PRIVATE_KEY`：PEM 格式的私钥。
- `PRIVATE_KEY_PASSWORD`：用于解密私钥的密码。

构建、签名并验证发布归档包：

```shell
./gradlew clean test verifyPlugin signPlugin verifyPluginSignature
```

已签名的 ZIP 包将以 `-signed` 后缀输出至 `build/distributions/` 目录。当签名凭据和插件市场发布配置均已就绪时，`publishPlugin` 任务会自动选用该签名归档包。

首次手动提交至插件市场时：

- 选择 Atlassian 组织的 Vendor 资料。
- 上传已签名的 ZIP 包，不要上传未签名的开发归档包。
- 选择经 Atlassian 批准的专有开发者 EULA。切勿选择开源许可证或提供公开源代码 URL。
- 在插件市场列表中使用 `support@atlassian.com` 作为供应商/支持邮箱。
- 选择合适的插件市场标签与发布渠道。

有关证书创建、CI 编码及签名验证的详细信息，请参阅 [JetBrains 插件签名文档](https://plugins.jetbrains.com/docs/intellij/plugin-signing.html)。
