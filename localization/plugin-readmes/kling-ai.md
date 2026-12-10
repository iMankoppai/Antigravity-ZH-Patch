# Kling AI for Google Antigravity

使用你的 Kling AI Global 账号，直接在 Antigravity 对话中创作图像与视频。本插件内置与 Kling 远程 MCP 服务器的连接，并提供三项技能，涵盖图像生成、视频生成以及主体与任务管理。

## 快速开始

如需让 Antigravity 自动安装并连接该插件，可将以下提示词粘贴至对话中。

```text
Help me install the Kling AI plugin for Google Antigravity. Run:

agy plugin install https://github.com/klingai-dev/antigravity-plugin

Confirm that the plugin is enabled and that its `kling-ai` MCP server uses https://kling.ai/mcp/plugin. Then guide me through signing in to my Kling AI Global account in the browser.

After I authorize access, verify the connection with a read-only check of my available models and credit balance. Once the check succeeds, let me know I’m ready to create with Kling AI.
```

### 1. 安装插件

如果你已安装 Antigravity CLI（`agy`），请在终端中运行以下命令。

```bash
agy plugin install https://github.com/klingai-dev/antigravity-plugin
```

如需检查本地检出的代码，请在代码仓库根目录运行 `agy plugin install .`，然后运行 `agy plugin list` 确认 Kling AI 已启用。

如需手动安装，请下载或克隆该代码仓库，并将插件文件夹放置到以下任意位置。插件的 `plugin.json` 应位于该文件夹的顶层目录。

- **单个工作区** — 工作区根目录下的 `.agents/plugins/kling-ai/`。
- **所有工作区** — `~/.gemini/config/plugins/kling-ai/`。

手动安装后请重新加载 Antigravity。参阅 [Antigravity 插件安装指南](https://antigravity.google/docs/plugins/)。

如果你已在使用 [Claude Code 插件](https://github.com/klingai-tech/claude-plugin#antigravity-cli)，可通过 `agy plugin import claude` 从该配置档导入插件。只需保留一个 Kling AI 安装实例并在 Antigravity 中完成授权即可。

### 2. 登录 Kling AI

- **Antigravity 应用** — 打开**自定义项 → 已安装 → MCP 服务器**，找到 Kling AI 服务器，按提示点击**验证身份**。
- **Antigravity CLI** — 使用 `agy` 启动交互式会话，服务器连接时按照浏览器登录提示操作，并可通过 `/mcp` 检查连接状态。

在浏览器中登录你的 Kling AI Global 账号并批准访问权限。如果 Antigravity 要求输入授权码，请在其授权对话框中输入。[Kling AI Global](https://kling.ai/)

本插件已在 [`mcp_config.json`](mcp_config.json) 中预设了 `https://kling.ai/mcp/plugin`。登录通过 OAuth 完成，无需 API Key。如果你之前曾手动连接过 Kling，请仅保留一个处于激活状态的 Kling 连接。[Kling MCP 与 CLI 指南](https://kling.ai/app/mcp/guide) · [Antigravity MCP 身份验证](https://antigravity.google/docs/mcp/#authenticate-a-server)

### 3. 验证连接并开始创作

在 Antigravity 中开启对话，先尝试以下只读检查。

> 使用 Kling AI 查看我可用的模型和积分余额，不要生成任何内容。

待 Antigravity 返回你的模型列表与余额后，即可尝试一条生成提示词。

> 使用 Kling 4.0 准备一段 5 秒的视频：日出时分海浪拍打礁石海岸。先向我展示参数设置，等待我批准后再生成。

生成内容会消耗你的 Kling 积分。请在批准前仔细核对模型、时长、分辨率以及积分预估。Kling 会返回一个生成 ID，便于你稍后查询进度。任务完成后，可在 Antigravity 中直接打开结果，或通过返回的媒体链接查看。

如果未找到 Kling，请前往**自定义项 → 已安装**确认插件已启用，或在终端运行 `agy plugin list`。如果 Kling 已列出但处于断开状态，请重新打开身份验证流程，并确认登录的是 Global 账号。

## 技能

- [Kling AI](skills/kling-ai/SKILL.md)：路由分发、主体、动作库、文件上传、积分、任务以及账号切换。
- [图像生成](skills/kling-ai-generate-image/SKILL.md)：提示词编写、图像创作与参考图编辑（在可用时支持 Kling Image 4.0 Series Mode）。
- [视频生成](skills/kling-ai-generate-video/SKILL.md)：提示词与分镜脚本、Kling 4.0 与 Kling 4.0 Flash 模型选择、HDR、多模态参考以及运动控制。

## 更多示例提示词

- **图像** — “准备一张使用 Kling Image 4.0 生成的产品摄影图：柔和晨光下木桌上的陶瓷马克杯。生成前先向我展示参数设置。”
- **参考图视频** — “使用 Kling AI，将我附上的照片作为 5 秒视频的首帧。镜头缓缓拉近并保持主体在画面中，生成前请征求我的批准。”
- **HDR 视频** — “使用 Kling 4.0 准备一段 5 秒的 1080p HDR 视频：镜头缓缓向前推进，霓虹灯招牌倒映在被雨水打湿的街道上。生成前先向我展示参数设置。”
- **可复用主体** — “列出我的 Kling Elements，并展示我选定那一项的详细信息。”
- **任务状态** — “查询 Kling 生成 ID `<generation-id>` 的状态，就绪后向我展示结果。”

可用模型、参考媒体与参数设置取决于你的账号及所选模型。如果希望优先提升速度或节省积分，可在任务支持时请求使用 Kling 4.0 Flash。

## 数据处理

提示词、生成参数、参考媒体及所选 Element ID 会发送至 Kling。本地文件仅在需要时通过 Kling 的上传流程上传。生成过程与主体存储均在远程服务上运行。内容可能包含个人信息。Kling 的[隐私政策](https://kling.ai/docs/privacy-policy)说明了基于服务、业务及法律需求的数据处理与留存规则，并不承诺在 30 天内删除所有数据。另请参阅[服务条款](https://kling.ai/docs/user-policy)。技术支持：support@kling.ai。

## 验证与审核测试

```bash
npm test
agy plugin validate --strict .
```

`npm test` 用于校验 Antigravity 清单与起始提示词、版本一致性、内嵌 PNG 徽标、`serverUrl` 连接配置、三项技能标识、打包链接，以及确认不含仅限 Claude 的命令。`agy plugin validate --strict .` 用于检查 Antigravity CLI 是否能正确识别清单、技能与 MCP 配置。

在 Antigravity 中安装该插件、完成身份验证、检查三项技能与 Kling 工具，并执行只读的模型、积分与 Element 查询。随后请求生成一段 5 秒的 Kling 4.0 视频，检查确认信息，在积分充足的情况下予以批准，并验证任务最终成功且产出可播放的视频。如果线上模型支持 HDR，请验证确认信息中包含 HDR 及兼容分辨率。最后重复执行任务状态查询，确认其仅检索原始任务。

## 来源与格式

所含技能同步自 [Kling AI for Claude Code（提交 `ed12ef8`）](https://github.com/klingai-tech/claude-plugin/tree/ed12ef8524580c07d53aabde8eb8fd11dccf65ff/skills)。1.4.0 版本采用 [Antigravity 插件格式](https://antigravity.google/docs/build-plugins/)与[原生 MCP 配置](https://antigravity.google/docs/mcp/)。采用 MIT 许可证。
