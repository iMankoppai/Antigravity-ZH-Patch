# Docusign 开发者技能

在 Antigravity 中构建、测试和调试 Docusign 应用集成。本插件提供三项可复用的技能。进行本地代码规划、检查和模拟测试时，无需 Docusign 账户、MCP 连接或 CLI 即可使用。

## 包含的技能

| 技能 | 用途 |
| --- | --- |
| `/docusign-build` | 检查应用程序，并依据最新官方文档实现签署或信封状态功能。 |
| `/docusign-test` | 运行相关检查，并区分本地测试、模拟测试与真实开发者账户的运行结果。 |
| `/docusign-debug` | 排查实际故障，实施精准修复并验证结果。 |

对于 Agreement Manager 与解决方案包相关任务，本插件会指向现有的 Docusign CLI 技能，不会将其打包内置或自动安装。经过审核的 CLI 版本与环境要求列于 `skills/docusign-build/references/cli-skills.md`。

## 安装

将代码仓库克隆到名为 `docusign` 的文件夹中，然后从其上级目录运行安装命令：

```sh
git clone https://github.com/docusign/docusign-antigravity-plugin.git docusign
```

或者，将插件发行包解压到名为 `docusign` 的文件夹中。

```sh
agy plugin validate --strict ./docusign
agy plugin install ./docusign
agy plugin list
```

请使用支持 `--strict` 选项的最新版 Antigravity CLI。本候选版本已通过 CLI 1.5.2 验证；CLI 1.3.1 不支持该参数。安装或更新后，请在 Antigravity 中打开你的应用项目并开启一个新对话。

试试看：

```text
/docusign-build Inspect this project and plan a template-based signing feature. Explain the authentication choice and information still needed. Use official sources. Do not edit files or make account calls yet.
```

之后可以使用 `/docusign-test` 验证实现效果，或结合脱敏后的错误信息使用 `/docusign-debug` 进行排查。在运行真实工作流之前，请务必审查生成的代码和配置。

## 系统要求与账户访问

这些技能本质上是 Markdown 指令文档。可选的诊断/探测脚本需要 Node.js 20 或更高版本。你应用所使用的 SDK/框架可能有各自的环境要求。检索最新文档以及（如已配置）连接 Docusign 时需要网络访问权限。Docusign CLI 的相关要求仅在你选择使用其工作流时适用。

安装插件不会授予任何 Docusign 账户访问权限。如需发起真实 API 调用，请根据你应用的 API 执行主体与客户端类型配置身份验证。请将密钥保存在服务端，切勿写入对话内容、源代码控制或浏览器代码中。发送之前，请使用开发者账户、经过验证的模板角色/字段、指定的测试收件人并获得明确授权后再进行测试。

## 可选 MCP 配置

默认插件包未启用任何 MCP 定义。技能与 MCP 可以独立使用。如果你的环境中已有 Docusign MCP 连接，请直接使用现有连接，不要重复创建。

如需配置可选的开发者令牌方案，请先在安装前使用此插件包的可写解压副本执行操作：

```sh
node docusign/scripts/enable-sandbox.mjs
agy plugin validate --strict ./docusign
agy plugin install ./docusign
```

在 Antigravity 的插件配置中，按提示在本地输入你自己的 `DOCUSIGN_ACCESS_TOKEN`。该辅助脚本会将 `config/mcp_config.sandbox.json` 复制到插件包根目录，且若目标文件已存在则会拒绝覆盖。已安装的插件目录可能是只读的，请勿编辑它们，也不要在插件包中存放密钥。

该示例仅连接到 `https://mcp-d.docusign.com/mcp`。令牌会过期，且此基于令牌的示例不会自动刷新令牌。原生浏览器 OAuth 属于单独的客户端配置；本插件不附带共享的 OAuth 应用注册信息或作者的测试凭据。使用工具前，请先确认已完成认证的工具发现。某个客户端中的连接可用，并不代表所有工具或所有身份验证流程都可用。

若仅需探测初始化与工具发现，请通过本地密钥机制提供开发者令牌并运行 `node docusign/scripts/check-sandbox.mjs`。缺少凭据时脚本会报告为已阻塞（blocked）。该探测脚本绝不会调用业务工具或发送协议。如果仅执行技能相关任务，则无需运行此探测脚本。

## 数据与执行

本插件不包含安装钩子、后台智能体、遥测收集器或内置凭据。项目诊断功能仅读取包元数据并检查本地运行时/CLI 可用性。可选的 MCP 探测脚本仅在提供令牌运行时才会联系开发者 MCP 服务。Antigravity 及任何已配置的服务将依据各自的设置和条款处理你选择共享的数据。

## 验证与局限性

请参阅 `VALIDATION.md`。本地测试、沙盒签署及应用/IDE 读取均已演练通过，但生成的建议仍需人工审查。本插件包不提供生产环境应用托管服务，也不会将独立示例中的模拟界面转换为生产级实时签署应用。

文档：https://developers.docusign.com
身份验证：https://developers.docusign.com/platform/auth/
CLI 技能：https://developers.docusign.com/docusign-cli/ai-tools/

公开开发者指南：https://docs.google.com/document/d/e/2PACX-1vSc9_kaDDnKY2AVdw2iGexbgVnMdZEI9AuuDoM-HKZ13Dmx92tE5dsvEay1yXUyx0JYFqiwZKZYo3xr/pub
