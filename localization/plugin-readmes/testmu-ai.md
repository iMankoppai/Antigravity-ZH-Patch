# TestMu AI

在 Antigravity 中使用自然语言，在 TestMu AI（原 LambdaTest）云端运行、调试并排查分类测试。

本插件内置以下组件：

- **TestMu AI MCP 服务器**，托管于 `https://mcp.lambdatest.com/mcp`。无需本地安装，只需在浏览器中使用你的 TestMu AI 账户登录即可。
- **Kane CLI 技能**，用于浏览器和移动端测试自动化以及 AI 测试编写。
- **Rook CLI 技能**，用于在上线发布前测试 AI 智能体的实际表现。

## 主要功能

| 工具 | 功能说明 |
|---|---|
| **HyperExecute** | 生成 HyperExecute YAML 配置与测试运行命令，触发任务并汇报运行状态。 |
| **Automation** | 将执行详情、命令日志、网络日志与控制台错误汇总到一处，高效排查失败测试。 |
| **SmartUI** | 用自然语言解释视觉回归问题：包括像素、布局、DOM 及感知差异。 |
| **Accessibility** | 对托管 URL 或本地 React 应用运行 WCAG 无障碍审计，并返回违规项与修复建议。 |
| **Test Manager** | 覆盖完整测试管理生命周期，从 AI 测试用例生成到批量记录测试结果。 |

| 技能 | 功能说明 |
|---|---|
| **`/kanecli-skill`** | 使用 Kane CLI 驱动真实浏览器：用自然语言执行测试目标、根据描述生成测试用例、依据规范设计关联需求的测试套件，并在模拟器、仿真器或 TestMu AI 云端运行移动应用测试。 |
| **`/rook-skill`** | 使用 Rook CLI 测试 AI 智能体：支持场景编排、配置文件、判定结果以及 CI 运行。 |

## 系统要求

- 一个 [TestMu AI 账户](https://www.testmuai.com/)。
- 使用 Kane CLI 技能需要：Node.js 18+ 与 Kane CLI（`npm install -g @testmuai/kane-cli`）。该技能会自动检测并提供安装提示。
- 使用 Rook CLI 技能需要：Rook CLI（[安装指南](https://github.com/LambdaTest/rook#install)）。

## 登录

MCP 服务器采用 OAuth 认证。Antigravity 首次连接时，会提示你在浏览器中登录 TestMu AI。配置文件中不会存储任何 API 密钥。

如果服务器显示为未授权，请打开 **自定义项 > MCP 服务器**，点击 `testmu-ai` 旁的 **验证身份**，并在浏览器中完成登录。

Kane CLI 与 Rook CLI 各自拥有独立的登录命令（`kane-cli login`、`rook login`）。在需要时，对应技能会逐步引导你完成登录。

## 示例提示词

```
My last automation build failed. Pull the console and network logs and tell me why.
```

```
Generate a HyperExecute YAML for my Playwright TypeScript tests and run it.
```

```
Summarize the SmartUI visual differences in my latest build.
```

```
Run an accessibility audit on https://staging.example.com and list WCAG violations by severity.
```

```
Use Kane CLI to open my app's login page, sign in and confirm the dashboard loads.
```

```
Use Rook to test the refund agent in this repository against its refund policy.
```

## 故障排查

**MCP 服务器显示“Unauthorized（未授权）”。** 请在 **自定义项 > MCP 服务器** 中为 `testmu-ai` 选择 **验证身份**，并完成浏览器登录。如需切换账户，请先选择 **退出登录**。

**找不到 `kane-cli` 或 `rook`。** 请先安装对应 CLI（参见“系统要求”），并确保其位于 Antigravity 所使用的 `PATH` 中。

## 相关链接

- [TestMu AI MCP 服务器文档](https://www.testmuai.com/support/docs/testmu-mcp-server/)
- [产品概览](https://www.testmuai.com/mcp/)
- [Kane CLI](https://github.com/LambdaTest/kane-cli)
- [技术支持](https://www.testmuai.com/support/)
- [隐私政策](https://www.testmuai.com/legal/privacy/)
