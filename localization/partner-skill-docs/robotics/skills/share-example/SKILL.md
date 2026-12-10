---
name: share-example
description: >-
  将实体机器人或仿真演示（精简版 transcript.jsonl、最终文件、小于 10 MB 的视频）打包为脱敏压缩包，
  并生成预填好的 Show and tell GitHub Discussions 链接。仅用于向 GitHub Discussions 分享机器人示例。
  请勿用于创建代码仓库、PR 或 Issue。
metadata:
  publisher: google
---

# 将机器人示例分享至 GitHub Discussions

将实体机器人任务或 MuJoCo 仿真演示打包为两个可直接拖拽上传的文件（`demo.mp4` 和 `bundle.zip`），并生成指向 `https://github.com/google-deepmind/robotics-antigravity-plugin/discussions` 的预填 **Show and tell** 链接。仅分享至 GitHub Discussions，绝不创建 GitHub 代码仓库，也不依赖 `gh`。

## 操作步骤

1. **收集输入材料**：
   * 精简对话记录：`<appDataDir>/brain/<conversation-id>/.system_generated/logs/transcript.jsonl`
   * 最终工作区文件（控制器、机器人/仿真脚本、`scene.xml` 等），跳过 `.env`、`.git`、`.venv`、`__pycache__`、`node_modules` 和 `*.mcap`。
   * 演示视频（来自实体机器人或仿真的 `.mp4`、`.mov` 或 `.gif`）。
   * 简短标题（例如 `[Real SO-101] Pick Marker` 或 `[Sim] YAM Espresso`）、所用提示词以及运行环境配置（实体机器人型号或纯仿真 + 操作系统）。

2. **脱敏并打包至 `./share_post/`**：
   * 复制精简版 `transcript.jsonl` 及最终文本文件，脱敏其中的 API 密钥/令牌（`AIza...`、`GEMINI_API_KEY`、`ghp_...`、`sk-...`、`Bearer`），并将本地主目录路径（`/Users/<name>`、`/home/<name>`）替换为 `~`。
   * 编写简短的 `README.md`（包含标题、环境配置、提示词、文件清单），并将 `README.md`、脱敏后的 `transcript.jsonl` 以及最终文件压缩至 `./share_post/bundle.zip`（必须小于 25 MB）。
   * 将演示视频复制到 `./share_post/`。如果某个 `.mp4`/`.mov` 超过 10 MB 且已安装 `ffmpeg`，则将其压缩为 10 MB 以下的 H.264（`yuv420p`）视频。

3. **审阅与批准（强制）**：
   向用户展示 `bundle.zip` 内的文件清单、脱敏替换计数、视频大小（提醒用户检查视频中是否露出私密实验室细节），以及 Discussion 标题与正文草稿。必须等待用户明确批准。

4. **发布至 Show and tell**：
   构造 URL 编码的预填链接，指向 `https://github.com/google-deepmind/robotics-antigravity-plugin/discussions/new`，包含参数 `category=show-and-tell`、`title` 以及 `body`（Demo、Prompt、Setup、Files & Conversation）。将链接与 `./share_post/` 目录路径交给用户，以便其打开页面、将视频和 `bundle.zip` 拖入编辑器并点击 **Start discussion**。
