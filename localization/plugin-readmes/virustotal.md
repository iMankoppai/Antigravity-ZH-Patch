# 适用于 Antigravity 的 VirusTotal 插件

使用 VirusTotal 报告调查文件哈希值、URL、域名和 IP 地址。此插件捆绑了远程 MCP 连接与 `threat-intelligence` 技能，用于报告解读、授权提交与回执恢复。你可以从一个已下载的文件、可疑链接或日志中的 IP 开始调查。智能体会优先查询现有报告；除非你明确要求，否则不会上传文件或请求新的分析。

它可与现有的 [Agy 本地 stdio 集成](https://github.com/VirusTotal/virustotal-mcp/blob/main/docs/clients.md#antigravity-cli-agy)和 [适用于 Antigravity IDE 的 VT Sentinel 扩展](https://open-vsx.org/extension/virustotal/vt-sentinel)互补使用，后者也可在 [ai.virustotal.com](https://ai.virustotal.com/) 获取。VT Sentinel 提供独立的编辑器防护工作流。此插件为智能体提供工具与操作指引，不会拦截文件下载或程序执行。

## 从插件市场安装

需要较新版本的 Antigravity CLI 以及已激活的 `agy` 登录会话。请在终端 Shell 中（不要在 Agy 对话内）运行：

```sh
agy plugin install virustotal@antigravity-plugins-partners
agy plugin list
agy
```

目录后缀用于选择 VirusTotal 的合作伙伴条目。`agy plugin list` 应显示 `virustotal` 已启用。如果处于禁用状态，请运行 `agy plugin enable virustotal`。

已经安装？请继续阅读[连接与验证](#connect-and-verify)。

在 Antigravity 应用中，打开**自定义项 → 插件市场**，搜索 **VirusTotal** 并安装。Google 在[插件市场发布公告](https://antigravity.google/blog/plugin-marketplace-in-antigravity)中列出了 VirusTotal。有关 CLI 与应用端的操作说明，请参阅 Google 的[插件市场指南](https://antigravity.google/docs/marketplace)。插件安装与 VirusTotal 授权是两个独立的步骤，请继续完成下方配置。

如果你的目录中找不到 VirusTotal，或安装命令提示 **plugin not found**，请改为使用[从源码安装](#install-from-source-instead)。请勿为完成授权而反复重新安装已有插件。

如果你已经在使用某个 `virustotal` MCP 连接，请仅保留一个活动连接，同时不要影响其他服务器。更改连接前请先恢复状态不确定的提交记录，因为提交回执归属于提交时所使用的身份。正在正常运行的本地 stdio 或 VT Sentinel 无需替换。

## 连接与验证

内置服务器地址为 `https://ai.virustotal.com/mcp`。它采用宿主环境的 OAuth 流程；插件本身不包含 API 密钥、静态令牌或 Google ADC 配置。启动新的 Agy 会话并打开 `/mcp`。选择 `virustotal_virustotal`，点击**验证身份**，并在浏览器完成登录和授权同意期间保持该终端对话框处于打开状态。如果 Google 回调页面显示了授权码：

1. 从浏览器页面复制该授权码。
2. 返回**运行 Agy 的同一终端窗口**。
3. 将授权码粘贴到身份验证对话框的代码输入框中并提交。该授权码必须填写在此对话框中，切勿发送至对话消息或 Shell 命令中。
4. 等待连接结果后再尝试新的身份验证。连接成功后，返回对话并尝试下方的示例任务。

当 `/mcp` 显示服务器正在加载时，请等待加载完成再重新选择验证身份。如果返回错误，请先查看状态信息再重试；反复安装或点击验证身份无法完成待处理的授权码输入步骤。在 Antigravity 的图形化设置中，请前往**自定义项 → 验证身份**，将回调授权码粘贴到设置面板的身份验证输入框中。请参阅 Google 的 [MCP 身份验证指南](https://antigravity.google/docs/mcp/)。

请仅授权当前任务所需的操作权限。报告访问、文件提交和网络分析对应各自独立的 VTAI 权限。宿主环境的工具权限设置仍然生效，此插件不会添加全局自动批准规则。模型登录并不等同于授予 VTAI 访问权限。如果宿主环境无法完成 OAuth，请使用现有的 [Agy stdio 配置方案](https://github.com/VirusTotal/virustotal-mcp/blob/main/docs/clients.md#antigravity-cli-agy)。

## 尝试你的第一个任务

将以下任意一条请求粘贴到 Agy 对话中。在 Antigravity 应用中，插件详情页也提供了推荐提示词。

- **已下载的文件：**「运行前帮我检查一个我下载的文件。先向我询问本地路径，在不执行文件的前提下计算其 SHA-256，并查询它现有的 VirusTotal 报告。不要上传文件。」
- **可疑链接：**「帮我评估一个可疑链接。在向我索取链接前，先说明查询 URL 会共享哪些信息，然后再获取它现有的 VirusTotal 报告。不要打开该链接，也不要提交新分析。」
- **日志中的 IP：**「调查我日志中的一个 IP 地址。先询问该 IP 以及相关活动的简要说明，获取它现有的 VirusTotal 报告，并解释证据及其局限性。不要请求新的分析。」

对于文件，智能体会调用本地工具计算其哈希值；远程服务器仅接收用于查询的哈希值，而非文件字节。如果智能体无法在本地读取该文件，请直接提供其哈希值。对于 URL，完整 URL 将被发送给 VTAI 与 VirusTotal；如果仅需查询域名，请优先使用域名查询，避免提交包含密钥或个人数据的链接。

请务必核查实际的工具返回结果。仅凭安装成功、校验通过或已连接状态，并不能证明查询成功。找不到报告仅代表未知；零检出也不代表绝对安全。原生浏览器登录与报告查询已在 Agy 中通过验证；令牌续期、写入操作和图形化应用有各自独立的验证要求。详见[验证状态](https://github.com/VirusTotal/virustotal-mcp/blob/main/docs/google-clients.md#validation-and-discovery)。

## 改为从源码安装

如需审查或测试代码仓库中的插件版本，可使用此替代方案（需要安装 Git）。在你存放源码检出的目录中运行：

```sh
git clone https://github.com/VirusTotal/virustotal-mcp.git
agy plugin validate ./virustotal-mcp/plugins/antigravity
agy plugin install ./virustotal-mcp/plugins/antigravity
agy plugin list
```

安装前请先检查该目录。请传入 `plugins/antigravity` 子目录，而不是代码仓库根目录。如果你本地已有检出副本，请使用对应的本地路径。请参阅 Google 的[插件指南](https://antigravity.google/docs/plugins?tab=cli)。插件市场版本与源码版本可能存在差异；`agy plugin list` 会显示实际安装的版本与来源。

## 文件、共享与费用

远程服务器仅接收原始文件字节，不接受你计算机上的本地路径。此插件不包含本地上传钩子，也不会展开 `file:<path>`。直接调用 `submit_file` 需要宿主环境支持以编程方式传输原始字节；请勿要求模型手动转录 base64。本地 stdio 集成提供 `submit_local_file`。当无法传输字节时，请参阅[文件工作流](https://github.com/VirusTotal/virustotal-mcp/blob/main/docs/analysis.md)了解基于哈希优先的网页上传备选方案。

标准提交内容会与 VirusTotal 社区及安全合作伙伴共享。请仅在用户明确要求时才执行提交。在共享你自己的文档、内部代码、凭据或个人数据之前，务必先确认。仅提交你有权且获准共享的材料。内联字节还会经过 MCP 工具参数，宿主环境或模型提供商可能会留存这些数据。卸载此插件不会撤回已提交的内容。URL 查询会将完整 URL（包括查询字符串与锚点片段）披露给 VTAI 和 VirusTotal；在满足需求的情况下请仅限定在域名范围，避免包含机密信息的 URL。

VTAI 访问在额度范围内免费；Antigravity 模型访问和积分另行计算。每一次报告或分析读取都会计入额度，包括重复查询和未找到报告的查询。新文件贡献与本人所有回执的恢复不消耗报告查询额度；返回已有文件的报告消耗一次查询额度。未知文件贡献享有独立配额：每固定分钟 20 次、每 UTC 自然日 500 次，由当前登录的 VTAI 账号共享。请遵守重试延迟并复用现有账号，切勿创建多个身份规避限制。保留哈希值或请求 ID，并使用 `get_submission` 恢复状态不确定的提交，而不是重复提交。详见[额度与恢复说明](https://github.com/VirusTotal/virustotal-mcp/blob/main/docs/analysis.md)。

## 更新、禁用或卸载

对于本地安装版本，请先更新经审查的源码检出，再在 Shell 中使用 `agy plugin install` 重新安装该插件目录。在恢复所有状态不确定的提交之前，请保留现有连接。可使用以下命令管理插件安装：

```sh
agy plugin disable virustotal
agy plugin enable virustotal
agy plugin uninstall virustotal
```

如需永久断开连接，还请在[你的连接](https://ai.virustotal.com/oauth/connections)中撤销其访问授权。仅禁用或卸载本地文件不会撤销 OAuth 授权。请勿删除或复制宿主环境的凭据文件。

## 文档与支持

- [Google 客户端连接说明](https://github.com/VirusTotal/virustotal-mcp/blob/main/docs/google-clients.md)
- [隐私声明](https://cloud.google.com/terms/secops/privacy-notice)
- [服务条款](https://cloud.google.com/terms/secops)
- [支持与问题反馈](https://github.com/VirusTotal/virustotal-mcp/issues)
- [私密报告安全漏洞](https://bughunters.google.com/)

插件代码基于 [Apache-2.0](https://github.com/VirusTotal/virustotal-mcp/blob/main/LICENSE) 许可证发布。服务条款与内容共享规则另行适用。
