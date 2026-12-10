# 适用于 Antigravity 的 Meshy 插件

在 Antigravity 中使用 [Meshy](https://www.meshy.ai) 生成 3D 模型：支持文生 3D 或图生 3D、材质贴图、参考图生成，并可下载为 GLB、FBX、OBJ 或 USDZ 格式。

该插件连接到 Meshy 托管的 MCP 服务器（`https://mcp.meshy.ai/mcp`）并内置 `meshy` 技能，能够规划每项任务、展示积分消耗，并在任何付费步骤执行前等待你的确认。

## 环境要求

- 拥有包含积分的付费 Meshy 订阅方案。生成模型会消耗你的 Meshy 积分。
- 来自[开发者控制台](https://www.meshy.ai/developers/keys)的 Meshy API 密钥，且未设置 IP 白名单。托管服务器会拒绝受 IP 白名单限制的密钥。
- Antigravity 应用或 Antigravity CLI，无需安装 Node.js 或任何本地组件。

## 配置步骤

1. 安装本插件。在完成配置前，插件默认处于禁用状态。
2. 前往**自定义项 → 已安装 → Meshy**启用插件（在 CLI 中运行 `/plugin` 并按空格键）。Antigravity 会弹出配置对话框要求输入你的 Meshy API 密钥，并附带创建密钥的链接。
3. 提问：「我的 Meshy 积分余额是多少？」

切勿将 API 密钥粘贴到对话中。

## 快速体验

- 将这张参考图转换为带贴图的 3D 模型，并下载为 GLB 格式。
- 为我的游戏生成一个低多边形宝箱，并导出为 FBX 格式。
- 先生成一张科幻头盔的概念图，再将其转换为 3D 模型。

## 费用与审批

在执行任何付费步骤之前，该技能会列出涉及的工具、模型及所需积分，并等待你明确回复确认。读取类操作（`get_balance`、`get_task`、`list_tasks`）和上传操作均免费。`download_model` 不消耗积分，但若你的订阅方案设有月度下载上限，每次下载均会计入该上限。

该技能会引用 `get_balance` 返回的定价信息：包含各默认设置下的生成费用，以及按模型和分辨率计费的贴图费用。未在其中列出的项目会明确告知价格未列出。完整价目表：https://docs.meshy.ai/en/api/pricing

为上传本地图片或保存模型，智能体会运行 `curl`。除非你已提前放行，否则 Antigravity 会在每次执行命令前请求你的批准。

## 故障排查

- **401 / key rejected**：密钥输入有误或已被撤销。请创建新密钥，并在**自定义项 → 已安装 → Meshy**中更新。
- **403 ip_not_authorized**：该密钥设置了 IP 白名单，托管服务器不接受此类密钥。请创建一个未设置 IP 白名单的新密钥。
- **402 plan_upgrade_required**：模型生成需要付费 Meshy 订阅方案。
- **429**：托管服务器对每个密钥限制为每秒 20 次请求，请稍候重试。
- **任务仍在运行**：请让智能体继续轮询当前任务，而不要启动新任务。
- **模型返回 RESOURCE_EXHAUSTED (code 429)**：这是 Antigravity 自身的模型额度上限，与 Meshy 无关。你的 Meshy 任务仍会继续运行。额度重置后，请让智能体检查该任务状态并下载结果。
- **FBX 以 .zip 形式返回**：压缩包内包含 FBX 文件及其贴图图像，请将它们保留在一起。

## 数据与隐私

你发送的提示词、图片和模型均由 Meshy 依据其[隐私政策](https://www.meshy.ai/privacy-policy)与[使用条款](https://www.meshy.ai/terms-of-use)进行处理。本地图片仅发送至 Meshy：智能体会通过 `create_upload` 将其上传到 Meshy 自有存储，绝不会发送给其他主机。API 密钥由 Antigravity 存储，绝不会保存在本代码仓库中。

## 支持

- 文档：https://docs.meshy.ai/en/api/ai
- Discord：https://discord.gg/meshy
