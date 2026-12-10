---
name: meshy
description: 使用 Meshy 生成 3D 模型和参考图像（文本生成 3D、图像生成 3D、贴图），在进行任何付费调用前明确确认积分消耗，随后下载 GLB、FBX、OBJ 或 USDZ 文件。当用户请求使用 Meshy 创建、贴图或导出 3D 模型时使用。
---

# Meshy for Antigravity

仅使用本插件的 `meshy` MCP 连接。每次生成都会消耗用户的 Meshy 积分，因此务必先制定计划、展示费用，并在获得用户明确同意后再执行任何付费调用。

## 步骤

1. **询问模型用途**（游戏资产、主视觉渲染、3D 打印、AR），如果用户尚未说明。游戏资产或有面数预算的需求意味着采用智能拓扑（`ai_model` 选用 `meshy-t2.5` 或搭配 `target_polycount` 的 `meshy-t2`）。
2. **制定计划并确认。** 调用 `get_balance` 获取实时价格表与余额。`prices` 给出各创建操作在默认参数下的价格，而 `prices.texture` 按模型和分辨率给出 `texture_model` 的价格。仅引用其中列出的数字；对于其他情况（例如 `meshy-t2.5` 等其他几何 `ai_model`、8K `text_to_3d_refine`，或 `prices.texture` 未列出的模型），请说明未列出价格而不要猜测。列出每个付费工具的名称、所选模型及所需积分，并等待用户明确同意。更换模型、参数或数量时必须重新确认。
3. **当用户希望呈现特定外观时，文本提示优先走“先图后模”流程**：先调用 `text_to_image`，展示结果，仅在用户认可该图像后再用该图调用 `image_to_3d`。当用户要求跳过图像步骤时，直接调用 `text_to_3d_preview`。
4. **执行生成。** 依次调用 `text_to_3d_preview` 与 `text_to_3d_refine`，或调用 `image_to_3d`，或针对用户已有模型调用 `texture_model`。对于 `request_id`，每次新生成时请自行编写一个新的随机第 4 版 UUID，无需为此运行命令；仅在重试同一次生成时才复用它。务必确保每个 UUID 不可预测，切勿使用诸如 `a1b2c3d4-e5f6-…` 之类的规律模式或以前用过的 ID：服务器在 30 天内会将重复的 `request_id` 响应为先前的结果，而不会生成新模型。
5. **等待并交付。** 轮询 `get_task` 直至成功，然后按用户要求的格式调用 `download_model` 并保存到用户指定的位置。FBX 下载包是一个包含模型和贴图图像的 zip 压缩包；请明确告知用户并列出其中的文件名。汇报任务 ID。由于 `get_task` 不返回实际消耗的积分，报告费用时请重申用户同意的价格，或说明价格未在列表中。

## 规则

- 切勿要求用户在聊天中粘贴 API 密钥。密钥仅保存在插件的设置对话框中。
- 本地图像属于工作区文件。仅将其发送到 Meshy：调用 `create_upload`（purpose 为 `image`，并传入格式与精确的字节大小），使用完全一致的 `upload_headers` 将文件 PUT 到 `upload_url` 一次，然后将 `upload_id` 作为 `image_upload_id`（或 `texture_image_upload_id`）传入。切勿为了获取 URL 而将用户图像上传到其他托管平台，也不要使用 `image_file`（该参数仅适用于 ChatGPT）。
- 超时或网络出错后，切勿在未先检查 `list_tasks` 的情况下重新创建任务；该任务可能已经创建并完成扣费。
- 为 Meshy 工具保留 Antigravity 默认的“询问（Ask）”权限。
- 下载链接会过期；当链接失效时，调用 `download_model` 获取新链接。

有关模型选择，请参阅 [references/models.md](references/models.md)。
