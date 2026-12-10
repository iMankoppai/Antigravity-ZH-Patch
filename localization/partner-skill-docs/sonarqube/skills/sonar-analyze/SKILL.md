---
name: sonar-analyze
description: 使用 SonarQube 分析文件中的质量与安全问题
argument-hint: "[file-path]"
allowed-tools: Read, Glob, Bash(git branch:*), Bash(docker ps:*), Bash(podman ps:*), Bash(nerdctl ps:*), Bash(sonar:*)
---

# SonarQube — 代码分析

使用 SonarQube MCP Server 分析代码中的质量与安全问题。

## 用法

```
sonar-analyze                        # analyze the file currently in context
sonar-analyze src/auth/login.py      # analyze a specific file
```

## 前置条件

本技能需要已配置 SonarQube MCP Server，并且在你的会话中至少可用以下工具之一：`mcp__sonarqube__run_advanced_code_analysis`、`mcp__sonarqube__analyze_file_list` 或 `mcp__sonarqube__analyze_code_snippet`。

**在继续之前**，请验证上述工具中至少有一个可访问。如果均不可用，在放弃前先尝试步骤 3 中的 CLI 回退方案——切勿臆造其他 CLI 命令（例如 `sonar mcp call` 并不存在）。

**如果 CLI 回退也失败或不适用，请进一步排查原因**——检查当前代理配置中是否已启用 `sonarqube` MCP 服务器。

- **未启用 / 未注册** → 建议运行 `sonar-integrate` 技能。
- **已启用但其工具仍不可用** → 配置正确，但服务器未能启动。最常见的原因是容器运行时未运行——MCP 服务器通过 `sonar run mcp` 在 Docker/Podman/Nerdctl 容器内启动，因此如果守护进程已停止，即使配置正确也不会提供任何工具。亲自运行 `docker ps`（依次回退至 `podman ps` / `nerdctl ps`）以确认具体原因：如果报错，说明容器运行时未启动；在用户启动它之后，先确认同一命令能够成功运行，再请用户重启代理会话。

无论属于哪种情况，向用户展示以下提示：

> 无法连接到 SonarQube MCP Server。
>
> **可能的原因：**
> - 未注册 MCP 服务器 —— 调用 `sonar-integrate` 技能以配置 SonarQube MCP Server，然后重启代理会话
> - 容器运行时未运行 —— SonarQube MCP Server 在容器（Docker、Podman 或 Nerdctl）内运行；请启动容器运行时，然后重启代理会话
> - 未配置凭据 —— 调用 `sonar-integrate` 技能
> - 项目密钥（Project key）缺失或无效 —— 必要时显式传入项目密钥，核对 `sonar-project.properties`，或为此项目重新运行 `sonar-integrate` 技能

然后向用户询问（是/否）是否立即运行 `sonar-integrate` 技能，并简短说明其作用：它会检查本机的 SonarQube 配置（安装或更新 `sonarqube-cli` 并验证身份认证），并重新配置当前代理的集成，包括 SonarQube MCP 服务器和密钥扫描钩子（secrets-scanning hooks）。如果用户确认，由你自己调用 `sonar-integrate` 技能并在本次会话中端到端执行完毕，然后提醒用户确保容器运行时（Docker、Podman 或 Nerdctl）正在运行并重启代理会话以使新的 MCP 工具生效；如果用户拒绝，则停止。

## 操作说明

### 步骤 1：确定待分析对象

**一次分析一个文件**。确定单个文件路径：

- 如果用户提供了文件路径，直接使用。
- 如果未提供路径，从当前对话上下文中查找最近提及或编辑过的文件。
- 如果仍不明确，询问：*"请问需要我分析哪个文件？"*

不接受目录作为输入。如果用户传入了目录，请要求他们指定单个文件。

### 步骤 2：读取文件并确定作用域

1. 对于 Schema 要求 `fileContent` 的分析工具，读取文件的完整内容（见步骤 3）。
2. 确定文件作用域：`"TEST"` 或 `"MAIN"`。根据文件路径推断作用域，例如若路径包含 `test`、`spec` 或 `__tests__`，则通常属于 `"TEST"` 作用域。

### 步骤 3：调用合适的分析工具

运行 `sonar-integrate` 技能后，SonarQube MCP Server 通常已为此工作区设置了**默认项目**，因此**有时不需要 `projectKey`**——仅在工具 Schema 要求该参数，或用户明确指向其他项目时才传入。

**如果可用，优先尝试 `mcp__sonarqube__run_advanced_code_analysis`。** 在 Cloud stdio 模式下，该工具存在并不证明所选组织拥有 Vortex 权益；权益会在每次调用时校验。

Cloud stdio 在启动时会固定选择一条分析路径，因此启用高级分析的会话可能没有本地回退路径。设置 `SONARQUBE_FORCE_LOCAL_ANALYSIS=true` 会直接选择 `analyze_code_snippet`，绕过 IDE 桥接；此时必须启用 `analysis` 工具集。

高级分析请使用 `vortex` 工具集；配置本地代码片段恢复路径时保持启用 `analysis`。

调用之前，使用 `git branch --show-current` 检测当前分支名。如果 git 不可用，回退使用 `main`。

按照工具公布的 Schema 传入以下参数进行调用：

- `organization` — 当 Cloud 工具暴露该参数时，如果已选定组织则传入该组织；否则使用服务端默认值
- `projectKey` — **除非工具要求，否则省略**（初始 MCP 配置通常会提供默认项目）；如需传入，优先使用用户参数中的值，否则读取代码仓库根目录 `sonar-project.properties` 中的 `sonar.projectKey`
- `branch` — 检测到的分支名
- `filePath` — 相对于项目的路径（例如 `src/auth/login.py`）
- `fileContent` — 完整文件内容；**仅在工具要求时传入**（当 MCP 服务器挂载了工作区时，它会直接读取文件，无需该参数）
- `fileScope` — 字符串 `"TEST"` 或 `"MAIN"`

**如果该工具不可用或返回包含 `Vortex is not enabled` 的错误，请继续执行下方的本地分析回退方案。** 将该错误视为所选组织未开通 Vortex。若遇到其他错误（包括身份认证错误或无法解析组织错误），请直接报告错误并停止，切勿静默回退。

**如果可用，优先使用 `mcp__sonarqube__analyze_file_list`**（需要正在运行且已桥接到当前会话的 SonarQube for IDE 实例）：

- `file_absolute_paths` — 包含文件绝对路径的数组（例如 `["/home/user/project/src/auth/login.py"]`）；基于步骤 1 找到的文件路径解析得到

该工具使用 IDE 的项目绑定，不含 `organization` 参数。

**否则，如果可用，使用 `mcp__sonarqube__analyze_code_snippet`：**

- `organization` — 若 Schema 暴露该参数，保留高级分析调用时选定的组织
- `projectKey` — 仅当 Schema 暴露且当前项目需要时传入
- `filePath` — 当 Schema 要求时传入相对于项目的路径（已挂载工作区）
- `fileContent` — 当 Schema 要求时传入完整文件内容（未挂载工作区）
- `language` — 文件的编程语言，使用 Schema 中允许的值
- `scope` — 字符串 `"TEST"` 或 `"MAIN"`

`codeSnippet` 仅用于过滤被分析文件内的问题，不能替代必需的文件内容。

**如果所有 MCP 分析工具均不可用，回退到 CLI 的 Vortex 分析：**

```bash
sonar analyze agentic --file <file-path> [--file <other-file-path> ...] --format json [--branch <branch-name>] [-p <project-key>]
```

该命令使用与 `run_advanced_code_analysis` 相同的 Vortex 后端，并要求组织拥有相应权益。如果此前已遇到 `Vortex is not enabled` 错误，跳过此 CLI 回退。如果两个本地 MCP 工具也都不可用，请向用户说明所选组织未开通 Vortex；如需本地分析，请携带 `SONARQUBE_FORCE_LOCAL_ANALYSIS=true` 并启用 `analysis` 工具集后重启 MCP 服务器，重试时保留所选组织。

如果 CLI 回退失败或 `sonar` 未安装/未认证，请展示“前置条件”中的标准提示信息——切勿继续猜测其他命令。

### 步骤 4：格式化输出结果

**如果发现了问题**，按行号升序以表格形式展示：

```markdown
## SonarQube Analysis — `src/auth/login.py`

Found **3 issue(s)**:

| Line | Severity  | Rule         | Message                                               |
| ---- | --------- | ------------ | ----------------------------------------------------- |
| 12   | 🔴 Blocker | python:S2077 | Make sure that executing this SQL query is safe here. |
| 34   | 🟠 Major   | python:S1481 | Remove the unused local variable "token".             |
| 67   | 🟡 Minor   | python:S1135 | Complete the task associated to this "TODO" comment.  |
```

严重性图标（具体标签取决于服务器版本）：
- 🔴 Blocker
- 🟠 Critical / High
- 🟡 Major / Medium
- 🔵 Minor / Low
- ⚪ Info

**如果未发现问题**：

```markdown
## SonarQube Analysis — `src/auth/login.py`

✅ No issues found.
```

### 步骤 5：后续步骤

展示结果后，始终补充：

- 如果发现了问题：*"可传入 `<rule> <file>:<line>` 调用 `sonar-fix-issue` 技能来修复特定问题，或直接让我全部修复。"*
- 如果用户希望分析另一个文件：提醒他们携带文件路径调用 `sonar-analyze` 技能。
