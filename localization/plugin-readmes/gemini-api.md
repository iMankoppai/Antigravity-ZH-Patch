# Gemini API

为你的智能体配备最新的 SDK 开发模式、CLI 工作流、模型标识符以及实时文档检索能力，助力基于 [Gemini API](https://aistudio.google.com/docs) 进行开发。

## 包含内容

### 技能

| 技能 | 说明 |
| :--- | :--- |
| `gemini-api-dev` | 使用 [Interactions API](https://aistudio.google.com/docs/interactions-overview) 和 [Decisions API](https://aistudio.google.com/docs/decisions-api) 构建应用。涵盖文本生成、有状态多轮对话、流式输出、函数调用、结构化输出、校准决策（`gemini-decision-1`）、图像生成、语音合成（TTS）、Voice Design、Voice Replication、Voice Remixing、音乐生成、托管智能体、Deep Research 以及从 `generateContent` 迁移。 |
| `gemini-live-api-dev` | 使用 [Gemini Live API](https://aistudio.google.com/docs/live-api) 基于 WebSockets 构建低延迟、双向语音与视频应用。涵盖实时音视频流、后台推理（扩展思考）、异步非阻塞工具调用、实时转录、实时语音翻译及会话管理。 |
| `gemini-omni-flash-api` | 通过 Interactions API 使用 Gemini Omni Flash 生成和编辑视频，包括文生视频、首尾帧过渡、参考引导生成与视频续写。 |
| `genie-4-live-world` | 通过 `interactions.connect()`（WebRTC 与 WebSocket）使用 Genie 4（`models/genie-4`）构建实时交互式 3D/视频世界生成与仿真应用，涵盖临时鉴权令牌、`world_setup`、键盘 `user_action` 控制以及会话中提示词引导。 |
| `gemini-api-cli` | 使用 [`gemini-api` CLI](https://aistudio.google.com/docs/cli) 在 Shell 中调用 Gemini API。涵盖媒体生成（图像、TTS、音乐、视频）、本地文件与 YouTube 分析、音视频转录、Deep Research 以及沙箱化智能体。 |

### MCP 服务器

- **`gemini-api-docs`**（`https://gemini-api-docs-mcp.dev`）：提供 `gemini_search_docs` 与 `gemini_get_doc` 工具，使智能体能够直接检索并阅读官方 Gemini API 文档，无需手动抓取 URL。

## 前置条件

1. **API Key**：从 [Google AI Studio](https://aistudio.google.com/apikey) 获取密钥并设置 `GEMINI_API_KEY` 环境变量。
2. **安装 SDK**：
   - **Python**：`pip install -U google-genai`
   - **JavaScript / TypeScript**：`npm install @google/genai`
3. **安装 CLI** *（可选，用于 Shell 工作流）*：
   - `curl -fsSL https://raw.githubusercontent.com/google-gemini/gemini-api-cli/main/scripts/install.sh | bash`

## 示例提示词

- *“使用 Interactions API 和最新模型编写一个有状态的多轮对话脚本。”*
- *“使用 Gemini Live API 和非阻塞函数调用创建一个实时语音智能体。”*
- *“使用最新的 Gemini TTS 模型与 `speech_metadata` 注解生成多说话人对话音频。”*
- *“使用 `gemini-api` CLI 将 `./interview.mp4` 转录为 SRT 文件并总结待办事项。”*
- *“将 `src/` 从 `client.models.generate_content` 迁移至 `client.interactions.create`。”*

## 相关资源

- [Google AI Studio 中的 Gemini API 文档](https://aistudio.google.com/docs)
- [Interactions API 指南](https://aistudio.google.com/docs/interactions-overview)
- [GitHub 代码仓库（`google-gemini/gemini-skills`）](https://github.com/google-gemini/gemini-skills)
