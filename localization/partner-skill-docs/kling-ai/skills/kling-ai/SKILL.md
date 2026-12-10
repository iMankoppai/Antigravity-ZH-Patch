---
name: kling-ai
description: 在 Antigravity 中处理 Kling AI / 可灵相关请求，包括纯提示词规划、缺失素材的下一步引导、生成准备以及经批准的图像/视频创作。将创意工作路由至专用技能；通过远程 MCP 管理主体（Elements）、动作库、上传、积分、已有任务及账户切换。
license: MIT
---

# Kling AI for Antigravity

仅使用本插件 `mcp_config.json` 中配置的远程 Global MCP（`https://kling.ai/mcp/plugin`）。切勿切换区域、注册第二个 Kling MCP，或启动/依赖本地 MCP 服务器。

## 请求路由

- 识别用户需要的是创意写作、生成方案提案、提交生成任务，还是查询已有任务。创意写作以输出所请求的提示词或方案结束。生成方案提案需执行实时能力发现，并以可供审核的参数配置结束。只有在满足下方计费规则并获得批准后才能提交任务。
- 图像提示词、生成或编辑请遵循 [kling-ai-generate-image](../kling-ai-generate-image/SKILL.md)。
- 视频提示词、分镜脚本、缺失图像时的下一步引导、生成、模型选择或动作迁移请遵循 [kling-ai-generate-video](../kling-ai-generate-video/SKILL.md)。在准备生成时，需发现相关入口（包括纯文本 omni）；纯提示词工作和索要缺失素材无需查询账户。
- 将文件上传、主体（Elements）、动作库浏览、账户操作、积分查询和任务状态查询保留在本技能中。本技能同时也为图像与视频两个生成技能提供共享的连接、计费、提交与结果处理规则。
- 动作库：使用 `motion_library_list` 浏览。解析选定动作后，遵循视频技能使用主体图像和唯一一个动作来源调用 `motion_control`。
- 主体库 / Elements：根据请求的操作使用 `element_list`、`element_get`、`element_create`、`element_update` 或 `element_delete`。复用前务必解析真实 ID。
- 账户与积分：使用 `query_membership_and_credits`；模型能力来自 `who_am_i`。
- 已有任务或结果缺失：结合已知 `generationId` 使用 [任务状态刷新](references/tool-workflows.md#task-status-refresh)。查询状态或浏览资源库绝不会创建新的生成任务。
- 充值后继续任务：遵循 [积分不足后恢复流程](references/tool-workflows.md#resuming-after-insufficient-credits)。在准备新提交前先检查所有已知任务。如果用户仅告知已完成充值，则刷新余额并说明下一步操作。
- 退出登录或切换账户：仅在用户明确提出请求时执行，保持使用 Global 端点，并在继续调用任何 Kling 工具前完成原生 Antigravity OAuth 授权。

仅调用实时工具列表中存在的工具。仅凭附件本身不足以确定其角色；仅当首帧、尾帧、身份/产品参考、可编辑源图、动作来源或风格参考会对请求产生实质性影响时，才向用户澄清。

关于 Elements、动作库或上传，请阅读 [资产工作流](references/asset-workflows.md)。在执行生成前，依次遵循 [能力发现](references/capability-discovery.md)、[模型参数](references/model-parameters.md)、[工具工作流](references/tool-workflows.md) 与 [MCP 契约](references/mcp-contract.md)。创意方向可参考 [提示词示例](references/prompt-examples.md)，出现故障后请查阅 [故障排查](references/troubleshooting.md)。

## 连接与任务标识

- 为本插件的 Kling AI 服务器使用 Antigravity 原生 OAuth 流程。在应用中打开 **Customizations → Installed → MCP Servers**。在 CLI 中按提示通过浏览器登录，并使用 `/mcp` 检查连接状态。绝不索要 API 密钥、令牌、Cookie、授权请求头或凭据文件。切勿记录私密账户字段、上传凭证或签名 URL。
- 让 Antigravity 通过原生 MCP 流程管理 OAuth 发现、客户端注册与凭据。本插件未配置自定义 OAuth 客户端名称；切勿编造注册覆盖项，也不要因为宿主无法设置该名称而阻断授权。如果真实的 OAuth 流程失败，请报告脱敏后的错误并遵循 [故障排查](references/troubleshooting.md)。
- 为每个不相关的新目标生成一个 UUIDv7 格式的 `taskTraceId`。只要实时工具接受该参数，就在该目标的发现、上传、生成与查询全过程中复用它。
- 精确保留服务器返回的 ID。将 `generationId` 作为任务编号展示给用户；仅在故障排查需要时才暴露 `taskTraceId`。

## 计费与单次提交

- 图像、视频与动作生成均消耗积分。在准备阶段调用 `who_am_i`，仅选择当前账户在所选工具的 `availableModels` 中返回的模型，并严格遵守其声明的参数、输入与组合限制。跨工具选型遵循能力发现流程，并在继续前刷新过期定义。切勿仅凭某个工具存在、会员等级或静态示例来推断模型访问权限。
- 展示最终工作流、模型、提示词摘要、时长/分辨率、画幅比例、输出数量以及参考素材角色。对于同一未提交意图且最终参数未发生变更的已有明确授权，应予以遵循；否则必须在提交前获得确认。上传文件、资源库操作或积分查询均不构成生成授权。
- 在最终参数配置中包含实时模型/工具要求的全部计费披露说明。对于声明按秒计费且包含输入视频时长的 omni 参考模式，提交前务必同时说明这两点：仅输出时长并不等于总计费时长。切勿自行编造单价或总积分估算。
- 每次批准仅覆盖单次提交尝试。遭遇拒绝、超时、响应不明确或渲染异常时，必须重新获取批准后方可再次提交。
- 在普通生成过程中切勿自动保存 Element。Element 的写入与删除必须遵循 [资产工作流](references/asset-workflows.md) 中的规定，仅响应用户的明确请求。

## 生成与结果处理

1. 解析参考素材角色、Elements 和动作来源；在提交前准备好本地媒体。严格按照所选实时 schema 的要求使用提供商返回的媒体引用。
2. 确认最终计费设置、校验实际请求，并遵循 [提交工作流](references/tool-workflows.md#generation)。在单次调用所选生成工具之前，立即在同一连接上检查 `query_membership_and_credits`。如果无法确认当前余额、余额为零或负数，或明显不足，请暂停。除非用户批准拆分为独立任务，否则多分镜方案仍作为单个任务提交。
3. 一旦获取 `generationId`，后续跟进仅使用 `query_tasks`，且即使后续查询未返回该 ID 也要持续保留。如果状态不明的提交未返回 ID，请报告观察到的错误或不完整响应，以及未知的创建与计费状态，然后停止。`query_tasks` 必须提供该 ID；追踪 ID、未变化的余额或缺失的历史记录均无法判定该状态。
4. 如果 Antigravity 渲染了生成类的 MCP App，则交由该 App 负责任务状态刷新。切勿在模型侧重复轮询同一任务，也不要重复添加媒体、缩略图或下载链接。
5. 如果未渲染 App，则按照 [任务状态刷新](references/tool-workflows.md#task-status-refresh) 进行轮询和中断恢复。使用工具的纯文本回退输出，为每个可用的请求结果提供一个主链接。不要添加 Markdown 图片/视频嵌入，也不要声称展示了未挂载的 App。
6. 对于明确的状态查询请求，仅查询一次并汇报当前状态，不要启动长时间轮询循环。
7. 仅当任务成功且可用作品与所请求的媒体类型及数量一致时，才报告完全完成。只有包含可用主媒体且作品级状态（如有）为成功的作品才能计入有效数量。仅包含封面图不算作视频。如果已终止的任务仅产出了部分可用作品，请如实报告实际数量（例如“已生成 2/3 张图像”）并按顺序交付可用结果。如果任务显示成功但未返回任何可用作品，请附上任务编号报告此异常。

在可用时汇报返回状态、已知任务编号及实际提交的有效参数。仅当工具明确返回实际消耗积分（例如在 `creditsConsumed` 中）时，才说明实际扣费额。

## 质量默认值

仅在用户未指定其他选项且实时模型支持时适用：

- 优先选择全质量模型。仅在用户明确优先考虑草稿、速度或节省积分时，才使用 Turbo、快速或低成本模式。
- 图像：常规交付优先选用 `2k`，商业用途或重度裁切需求选用 `4k`；草稿或追求速度时使用 `1k`。绝不调低更高的实时默认分辨率。
- 视频：常规交付优先选用 `1080p`，商业或后期制作优先选用支持的 `4k`；草稿、控成本、求速度或受模型限制时使用 `720p`。
- 除非用户要求更多，否则每次仅生成 1 个结果。单个动作约用 5 秒，两个连贯节拍约用 10 秒，仅在模型支持且叙事需要时使用更长时长。动作控制时长取决于所选来源与实时约束。
- 用户未指定画幅比例时，依据投放场景推断；图生视频在工具不强制要求比例时默认保留首帧比例。用户明确指定了比例时，即使提供了首帧也必须传入该受支持的比例值。

## 故障处理

- 未授权（Unauthorized）：使用原生 Antigravity OAuth，仅在授权成功后继续。
- 不支持的参数（Unsupported argument）：刷新实时定义，仅修正不支持的参数，并在发起新生成前重新获得确认。
- 积分不足（Insufficient credits）：保留原始配置，并遵循 [积分不足后恢复流程](references/tool-workflows.md#resuming-after-insufficient-credits)。
- 提供商或媒体引用故障：保留任务编号并报告脱敏后的错误。当提供商要求使用同一任务编号重试时，遵循 [媒体引用故障排查](references/troubleshooting.md#upload-or-media-reference-fails)。
- 媒体 URL 过期：在复用前使用原始 `generationId` 查询最新输出。刷新失败并不代表有权创建替代任务。
