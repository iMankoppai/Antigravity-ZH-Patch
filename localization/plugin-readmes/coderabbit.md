# CodeRabbit

在 Antigravity 中审查本地代码、处理 Pull Request 评审意见并配置 CodeRabbit。连接你的账号即可使用远程工具，涵盖连接状态检查、用量查询以及可访问的 Pull Request 工作流。

## 建立连接

你可以直接询问 **“Set up CodeRabbit”** 以调用内置的 `coderabbit-setup` 技能，或按以下步骤操作。

从**自定义项 > 应用市场**安装 CodeRabbit，或在终端中运行 `agy plugin install coderabbit`。应用市场的更新遵循已发布版本，GitHub 上的源码可能更新。

打开已安装的 **CodeRabbit > Accounts** 标签页并登录，或前往**自定义项 > 已安装 > MCP 服务器**进行操作。在浏览器中完成授权同意并选择你的组织。如果 Antigravity 要求输入授权码，请务必在 Antigravity 的身份验证对话框中输入，切勿粘贴到对话聊天框中。在 CLI 中，可使用 `/mcp` 检查连接状态。

如果提交授权码时提示“Invalid authorization code”，请选择 **Restart sign-in** 并完成新一轮登录流程，仅使用新生成的授权码；若再次失败，请保留错误信息以联系支持团队。请在授权页面仔细核对所列权限：Antigravity 发现的授权范围可能同时包含读写权限。

连接后可询问 **“Check my CodeRabbit connection and selected organization.”** 只有当工具返回成功响应时，才说明账号连接就绪；仅看到浏览器授权成功页面并不足以确认工具可用。具体可用工具取决于你的订阅方案、组织设置、权限与已授予的作用域。

## 审查本地代码

安装官方 [CodeRabbit CLI](https://docs.coderabbit.ai/cli)，随后在你自己的终端中运行 `coderabbit auth login`。如使用欧盟托管账号，请运行 `coderabbit auth login --region eu`。MCP 登录与 CLI 登录相互独立。

在 Antigravity 中打开你的 Git 代码仓库，并尝试提问：

- **“Review my uncommitted changes. Review only; do not edit.”**
- **“Show unresolved CodeRabbit feedback on my pull request and propose fixes.”**
- **“Validate my CodeRabbit repository configuration.”**

本地审查需要终端执行权限与网络访问权限。请遵循 Antigravity 的命令审批提示；如果无法执行已安装的 CLI，请让智能体使用审查技能中的 Antigravity 沙箱恢复说明。在不支持本地执行的会话中，远程工具依然可以正常使用。GitHub 兜底方案与 PR 写入操作依赖单独完成身份验证的 GitHub CLI。配置校验需要支持 config protocol v2 的 CLI，且无需登录即可执行。

## 内置工作流

对于 CodeRabbit Secure，你可以询问 **“Which findings from the latest Deep Scan of owner/repo should I fix first?”**，随后继续追问 “Draft a ticket for the first one” 或 “How much would a new full scan cost?”

内置五项技能：`coderabbit-setup`、`code-review`、`autofix`、`coderabbit-config` 与 `coderabbit-secure`，以及两个智能体：`code-reviewer` 与 `autofix`。`autofix` 智能体负责制定修复计划，`autofix` 技能则在经你批准后应用经过独立检查的修复。本地审查完成后，智能体会在对话中展示审查发现。你也可以询问 **“Set up inline CodeRabbit review cards”** 来注册兼容的本地 CLI。当会话确认该本地连接支持 Apps 时，智能体仅向其发送卡片 ID；若无可用 ID，智能体仅在对话中展示发现结果，不会向 MCP 发送任何数据。

## 数据与支持

本地审查会通过 CLI 将选定的代码及所需的代码仓库上下文发送至 CodeRabbit。远程工具则通过 MCP 交换所请求的账号与代码仓库数据。Antigravity 负责管理 MCP OAuth，CLI 则自行管理凭据。仅建立连接并不会上传代码或触发审查。

[配置与故障排查](https://docs.coderabbit.ai/cli/antigravity) ·
[技术支持](https://www.coderabbit.ai/contact-us/support) ·
[隐私政策](https://www.coderabbit.ai/privacy-policy) ·
[服务条款](https://www.coderabbit.ai/terms-of-service) ·
[源码](https://github.com/coderabbitai/skills)
