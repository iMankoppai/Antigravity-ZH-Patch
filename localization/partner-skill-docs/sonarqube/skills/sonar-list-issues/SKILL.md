---
name: sonar-list-issues
description: 通过 sonarqube-cli 检索并筛选项目、分支或 Pull Request 的 SonarQube 问题（CLI 始终需要 `-p`；请从用户参数或 sonar-project.properties 解析项目密钥）
argument-hint: "[project-key?] [--severities values] [--statuses values] [--branch name | --pr id] [--file path] [--new-code]"
allowed-tools: Read, Grep, Bash(sonar:*)
---

# SonarQube — 列出问题（List Issues）

使用 `sonarqube-cli` 在 SonarQube 项目中检索问题。

与 SonarQube MCP 工具（可能使用集成保存的默认项目）不同，**`sonar list issues` 始终要求传入 `-p <project-key>`**。在运行 CLI 之前，请先从用户提供的参数或 `sonar-project.properties` 中解析项目密钥。

## 用法

```
sonar-list-issues                                          # issues in the current project
sonar-list-issues my-project                               # issues in a specific project key
sonar-list-issues my-project --severities CRITICAL,BLOCKER # filter by severities
sonar-list-issues my-project --statuses OPEN,CONFIRMED     # filter by status
sonar-list-issues my-project --branch main                 # on a specific branch
sonar-list-issues my-project --pr 42                       # on a pull request
sonar-list-issues my-project --file src/auth/login.py      # for one file
sonar-list-issues my-project --file 'src/auth/login form.py' --new-code
sonar-list-issues my-project --new-code                    # only on new code
```

## 前置条件

本技能使用 `sonarqube-cli` 命令。在继续之前，CLI 必须已安装且已完成身份验证。

**在继续之前**，请验证 `sonar` 位于 PATH 上且已通过身份验证。如果不是，切勿尝试调用其他替代命令或臆造替代方案，并向用户展示：

> 无法列出问题。
>
> **可能的原因：**
> - `sonarqube-cli` 未安装或未认证 —— 调用 `sonar-integrate` 技能
> - 项目密钥错误或缺失 —— `sonar list issues` 强制要求 `-p`；调用 `sonar-list-projects` 技能或在 `sonar-project.properties` 中设置 `sonar.projectKey`

然后向用户询问（是/否）是否立即运行 `sonar-integrate` 技能，并简短说明其作用：它会检查本机的 SonarQube 配置（安装或更新 `sonarqube-cli` 并验证身份认证），并重新配置当前代理的集成，包括 SonarQube MCP 服务器和密钥扫描钩子。如果用户确认，由你自己调用 `sonar-integrate` 技能并在本次会话中端到端执行完毕，然后重新检查并继续；如果用户拒绝，则停止。

## 操作说明

### 步骤 1：解析项目密钥

本流程使用 **`sonar list issues`**（CLI），而非 MCP。CLI **始终**需要 **`-p <project-key>`**——在没有解析出密钥之前切勿调用。

- 如果用户提供了项目密钥，直接使用。
- 否则在代码仓库根目录的 `sonar-project.properties` 中查找 `sonar.projectKey`。
- 如果仍未找到，**不要运行** `sonar list issues`。告知用户：*"请调用 `sonar-list-projects` 技能查找你的项目密钥，然后携带该密钥重新运行"*，或在 `sonar-project.properties` 中添加 `sonar.projectKey`。（MCP 集成默认值**不适用于**此 CLI 命令。）

### 步骤 2：解析用户提供的可选标志

| 标志 | 对应的 CLI 选项 |
| ------------------------ | ------------------ |
| `--severities <values>`  | `--severities`     |
| `--statuses <values>`    | `--statuses`       |
| `--branch <name>`        | `--branch`         |
| `--pr <id>`              | `--pull-request`   |
| `--file <path>`          | `--file`           |
| `--new-code`             | `--new-code`（布尔标志，不带值） |

`--branch` 与 `--pr` 互斥——如果同时提供，请停止并询问应使用哪个上下文。`--file` 接受相对于项目的路径或唯一文件名；传入目录路径仅选择该目录自身的文件，不包含子目录中的文件。`--new-code` 将结果限定在新代码周期内，不接受参数值。

> `sonar list issues` **不支持**按问题类型、规则或标签筛选，也不存在 `--component` 或 `--resolved` 标志。仅有上述选项（外加 `--format`、`--page` 和 `--page-size`）。如需更多筛选条件，请检查 `mcp__sonarqube__search_sonar_issues_in_projects` 暴露的 Schema，并仅使用其支持的参数。

### 步骤 3：校验参数

在构建命令之前，按以下规则校验每个用户提供的值。如果任何值校验失败，请停止并告知用户哪个值被拒绝及原因——切勿运行命令。在运行 CLI 之前，同时校验已解析的项目密钥（来自参数或 `sonar-project.properties`）是否符合项目密钥模式。

| 参数 | 允许的模式 |
| -------------- | ------------------------------------------------------------------------------------- |
| project key    | `^[a-zA-Z0-9_\-\.:]+$`                                                                |
| `--severities` | 以下项的逗号分隔子集：`INFO`、`MINOR`、`MAJOR`、`CRITICAL`、`BLOCKER`、`HIGH`、`MEDIUM`、`LOW` |
| `--statuses`   | 以下项的逗号分隔子集：`OPEN`、`CONFIRMED`、`FALSE_POSITIVE`、`ACCEPTED`、`FIXED` |
| `--branch`     | `^[a-zA-Z0-9_\-\./]+$`                                                                |
| `--pr`         | 仅数字 |
| `--file`       | 匹配 `^[a-zA-Z0-9_.][a-zA-Z0-9_\-./ ]*$` 的非空项目相对路径或唯一文件名（允许空格） |
| `--new-code`   | 仅作为布尔标志；拒绝任何附加值 |

拒绝未知标志与缺少值的选项。对于 `--file`，这一保守模式会拦截 Shell 元字符、引号与替换表达式；对于被拒绝的路径请向用户说明原因，切勿擅自改写。原样保留通过校验的路径（包括空格）。

### 步骤 4：运行 `sonar list issues`

通过 Shell 命令构建并运行。**始终**携带步骤 1 解析出的密钥传入 **`-p`**。使用单引号包裹通过校验的 `--file` 值，以确保空格保留在同一个参数内；切勿插值未经校验的路径。

```bash
sonar list issues -p <project-key> --format toon [--severities <values>] [--statuses <values>] [--branch <name> | --pull-request <id>] [--file '<path>'] [--new-code]
```

仅包含用户实际提供的可选标志。单独输出 `--new-code`，不带任何值。

### 步骤 5：格式化输出结果

**如果发现了问题**，先展示一行汇总，再按严重性、行号排序以表格展示：

```markdown
## SonarQube Issues — `my-project` (branch: `main`)

Found **12 issue(s)**:

| File                 | Line | Severity  | Rule         | Message                       |
| -------------------- | ---- | --------- | ------------ | ----------------------------- |
| src/auth/login.py    | 12   | 🔴 Blocker | python:S2077 | SQL injection risk            |
| src/utils/helpers.py | 34   | 🟠 High    | python:S2259 | Null dereference              |
| src/api/routes.py    | 67   | 🟡 Medium  | python:S3776 | Cognitive complexity too high |
```

严重性图标（具体标签取决于服务器版本）：
- 🔴 Blocker
- 🟠 Critical / High
- 🟡 Major / Medium
- 🔵 Minor / Low
- ⚪ Info

**如果未发现问题**：

```markdown
## SonarQube Issues — `my-project`

✅ No issues found.
```

### 步骤 6：后续步骤

- 修复特定问题：*"让我修复 `<file>:<line>` 处的 `<rule>`。"*
- 检查质量阈：*"调用 `sonar-quality-gate` 技能。"*
