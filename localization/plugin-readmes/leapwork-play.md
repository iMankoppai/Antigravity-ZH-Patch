<picture>
  <source media="(prefers-color-scheme: dark)" srcset="play-logo-light-v-c.svg">
  <img src="play-logo-dark-v-c.svg" alt="Leapwork Play" width="200">
</picture>

# Leapwork Play for Google Antigravity

无需离开 Antigravity，即可在 [Leapwork Play](https://leapwork.ai/) 中构建、运行并修复基于 [Playwright](https://playwright.dev/) 的测试。你的智能体可以创建和录制测试、运行单个测试或整个运行列表、调试失败原因、构建智能体，并将更复杂的任务交给 Play 的 AI 工作流处理。本插件直接关联你自己的 Leapwork Play 账号。

<!-- TODO: add a screenshot or short GIF: sign-in, then a prompt, then the resulting test -->

## 你可以做什么

| 领域 | 示例 |
| --- | --- |
| **创建** | 创建测试用例，或根据你上传到知识库的规范文档自动生成测试用例 |
| **录制** | 用自然语言描述操作流程，Play 会在云端浏览器中将其录制为 Playwright 步骤 |
| **运行** | 立即或按计划运行单个测试用例或整个运行列表，并查看执行结果 |
| **调试与修复** | 定位运行失败的原因，修复失败步骤，并仅重跑失败的步骤 |
| **构建智能体** | 创建可按计划、事件或 API 调用触发运行的 Leapwork 智能体 |

## Leapwork Play MCP 服务器

本插件将 Antigravity 连接到位于 `https://mcp.leapwork.ai/mcp` 的 Leapwork Play MCP 服务器。智能体首次使用时，你需要登录自己的 Leapwork Play 账号，此后每次调用都会以你的权限执行。该服务器为智能体提供以下工具：

| 工具 | 功能说明 |
| --- | --- |
| `play_get_skill` | 获取特定任务的分步指导，例如创建、运行或调试测试 |
| `play_list_capabilities` | 列出 Leapwork Play 可直接执行的全部能力 |
| `play_call_capability` | 调用一项或多项能力，例如创建测试用例或启动一次运行 |
| `play_call_workflow` | 将更复杂的任务交给 Leapwork Play 的 AI 处理，例如在浏览器中录制步骤或修复 Playwright 代码 |
| `play_get_pending` | 查看仍在运行中或等待回复的请求状态 |
| `play_respond` | 提交你对 Leapwork Play 提问或审批请求的回复 |
| `play_cancel_workflow` | 中止仍在运行中的请求 |
| `play_get_artifacts` | 获取测试运行生成的截图与视频产物 |

## 前置要求

- 一个 [Leapwork Play](https://leapwork.ai/) 账号。<!-- TODO: add sign-up link and note any free tier/trial -->
- 已配备 `agy` CLI 的 Google Antigravity <!-- TODO: minimum version -->。


## 试一试

- “在 Leapwork 中为这个 Bug 创建一个测试用例。”
- “前往 example.com，搜索 pencil，并将其录制为一个 Leapwork 测试。”
- “运行 TC-28 并告诉我它为什么失败。”
- “运行冒烟测试套件并汇总失败项。”
- “更新 TC-28 以适配新的登录页面。”

---

Playwright 是 Microsoft Corporation 的商标。本项目与 Microsoft 没有任何隶属关系，也未获其背书。
