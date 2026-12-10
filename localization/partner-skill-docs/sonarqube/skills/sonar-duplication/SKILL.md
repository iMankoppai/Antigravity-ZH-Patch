---
name: sonar-duplication
description: 查找 SonarQube 项目中存在代码重复的文件并检查指定文件的重复代码块（当 MCP 集成已定义默认项目时，项目密钥可选）
argument-hint: "[project-key?] [--pr id] [--page-size n] [--page n] [--file key]"
allowed-tools: Read, Grep, Bash(docker ps:*), Bash(podman ps:*), Bash(nerdctl ps:*), Bash(sonar:*)
---

# SonarQube — 代码重复（Duplication）

列出 SonarQube 项目中包含重复代码的文件，并在需要时进一步查看特定文件的**重复代码块**。

## 用法

```
sonar-duplication                              # all duplicated files in the current project (auto-paginated)
sonar-duplication my-project                   # duplicated files in a specific project
sonar-duplication my-project --pr 42           # same, on a pull request
sonar-duplication my-project --page-size 100 --page 2   # single page of results (manual pagination)
sonar-duplication my-project --file src/auth/login.py   # duplication detail for one file
```

## 前置条件

本技能需要已配置 SonarQube MCP Server，且会话中可用工具 `mcp__sonarqube__search_duplicated_files` 和 `mcp__sonarqube__get_duplications`。

**在继续之前**，请验证这些工具是否可访问。如果不可用，在放弃前先尝试步骤 3 中的 `sonar api` CLI 回退方案——切勿臆造其他 CLI 命令（例如 `sonar mcp call` 或 `sonar duplication` 并不存在）。

**如果 CLI 回退也失败（例如 `sonar` 未安装/未认证，或无法解析项目密钥），请进一步排查原因**——检查当前代理配置中是否已启用 `sonarqube` MCP 服务器。

- **未启用 / 未注册** → 建议运行 `sonar-integrate` 技能。
- **已启用但其工具仍不可用** → 配置正确，但服务器未能启动。最常见的原因是容器运行时未运行——MCP 服务器通过 `sonar run mcp` 在 Docker/Podman/Nerdctl 容器内启动，因此如果守护进程已停止，即使配置正确也不会提供任何工具。亲自运行 `docker ps`（依次回退至 `podman ps` / `nerdctl ps`）以确认具体原因：如果报错，说明容器运行时未启动；在用户启动它之后，先确认同一命令能够成功运行，再请用户重启代理会话。

无论属于哪种情况，向用户展示以下提示：

> 无法连接到 SonarQube MCP Server，或未找到项目密钥。
>
> **可能的原因：**
> - 未注册 MCP 服务器 —— 调用 `sonar-integrate` 技能以配置 SonarQube MCP Server，然后重启代理会话
> - 容器运行时未运行 —— SonarQube MCP Server 在容器（Docker、Podman 或 Nerdctl）内运行；请启动容器运行时，然后重启代理会话
> - 未配置凭据 —— 调用 `sonar-integrate` 技能
> - 项目密钥错误或 MCP 配置中无默认项目 —— 显式传入项目密钥，或核对 `sonar-project.properties` / 为此项目重新运行 `sonar-integrate` 技能

然后向用户询问（是/否）是否立即运行 `sonar-integrate` 技能，并简短说明其作用：它会检查本机的 SonarQube 配置（安装或更新 `sonarqube-cli` 并验证身份认证），并重新配置当前代理的集成，包括 SonarQube MCP 服务器和密钥扫描钩子。如果用户确认，由你自己调用 `sonar-integrate` 技能并在本次会话中端到端执行完毕，然后提醒用户确保容器运行时（Docker、Podman 或 Nerdctl）正在运行并重启代理会话以使新的 MCP 工具生效；如果用户拒绝，则停止。

## 操作说明

### 步骤 1：解析项目密钥（仅在需要时）

在 `sonar-integrate` 技能为此工作区保存了默认项目之后，MCP 工具通常**不需要**传入 `projectKey`。仅在必须传入时（工具 Schema 要求，或用户指定了其他项目）才解析项目密钥：

- 如果用户提供了项目密钥，直接使用。
- 否则在代码仓库根目录的 `sonar-project.properties` 中查找 `sonar.projectKey`。
- 如果仍未找到，在 MCP 调用中**省略 `projectKey`**，依赖集成的默认项目。

### 步骤 2：解析用户提供的可选标志

| 标志 | 含义 |
| ----------------- | ------------------------------------------------------------------------------------------------------------ |
| `--pr <id>`       | Pull Request 上下文（映射至 `pullRequest`） |
| `--page-size <n>` | 仅用于**手动**分页的每页结果数；整数 1–500（映射至 `pageSize`） |
| `--page <n>`      | **手动**分页的页码；从 **1** 开始（映射至 `pageIndex`） |
| `--file <key>`    | 跳过重复文件列表，直接获取该文件的重复代码块（映射至 `get_duplications` 中的 `key`） |

**分页规则：** 默认情况下，调用 `search_duplicated_files` 时**不要传入** `pageSize` 或 `pageIndex`，以便 MCP 服务器自动拉取所有页的重复文件（最多 **10,000** 个文件）。仅当用户请求特定页或希望限制每页大小时才使用 `pageSize` 和 `pageIndex`。如果用户传入了 `--page-size` 但未传入 `--page`，则将 `pageIndex` 设为 **1**。

### 步骤 3：执行对应流程

#### 流程 A —— 重复文件列表（默认，未传入 `--file`）

调用 `mcp__sonarqube__search_duplicated_files`。

**默认模式（自动拉取所有页）：**

**仅当**你在步骤 1 解析到了项目密钥**且**工具要求该参数时，才包含 `projectKey`；否则省略。

```json
{
  "projectKey": "<only-if-required>",
  "pullRequest": "<id>"
}
```

未传入 `--pr` 时省略 `pullRequest`。完全省略 `pageSize` 和 `pageIndex` 以自动获取所有重复文件。当使用集成默认项目时，从负载中省略 `projectKey`。

**手动分页（单页）：**

```json
{
  "projectKey": "<only-if-required>",
  "pullRequest": "<id>",
  "pageSize": <n>,
  "pageIndex": <n>
}
```

该工具**仅返回包含重复代码的文件**。以表格形式展示结果，包含响应中提供的列（例如路径、重复行数或重复密度）；如果存在多项指标，按最强的重复信号降序排序（例如重复行密度最高或重复行数最多者排在最前）。

```markdown
## Duplication — `my-project`

Files with duplications:

| File                 | Duplicated lines (example) |
| -------------------- | -------------------------- |
| src/auth/login.py    | 42                         |
| src/utils/helpers.py | 18                         |
```

如果列表为空，提示：*"该项目/分支/PR 未返回任何重复文件。"*

然后主动提供深入检查选项：

*"你可以让我查看任意文件的重复详情，或使用 `--file <file-key>` 调用 `sonar-duplication` 技能（仅在需要时附加项目密钥）。"*

**如果 `mcp__sonarqube__search_duplicated_files` 不可用，回退至 `sonar api`。** 该方式需要显式的项目密钥（无 MCP 默认值）——若步骤 1 未解析到，请询问用户或调用 `sonar-list-projects`，然后停止。

```bash
sonar api get "/api/measures/component_tree?component=<project-key>&metricKeys=duplicated_lines,duplicated_blocks,duplicated_lines_density&qualifiers=FIL&strategy=leaves[&pullRequest=<id>]"
```

请使用 `metricKeys`；如果调用意外返回 400，加上 `-v` 查看真实报错。手动分页映射为 `&p=<page>&ps=<page-size>`；该接口没有自动拉取全部页模式，必要时请自行翻页，上限为 10,000 个文件。过滤掉所有重复指标均为零的组件，然后按上方相同表格展示。

#### 流程 B —— 重复详情（传入了 `--file <key>`，或用户要求检查特定文件）

调用 `mcp__sonarqube__get_duplications`：

```json
{
  "key": "<file-key>",
  "pullRequest": "<id>"
}
```

文件键格式为 `<projectKey>:<path>`，例如 `my-project:src/auth/login.py`。如果用户仅提供了路径且你已解析到项目密钥，请拼上该前缀；否则遵循默认项目对应的 MCP 工具 Schema。未传入 `--pr` 时省略 `pullRequest`。

> **权限要求：** 此调用需要对文件所属项目拥有 **Browse** 权限。如果工具返回权限或授权错误，请告知用户他们需要该项目的 **Browse** 角色，并且可能需要具备代码查看权限的角色。

展示响应中的重复**代码块（blocks）**：针对每个块显示行号范围、重复副本位置或 API 返回的其他字段，让用户清楚看到代码在何处发生重复。

```markdown
## Duplication detail — `src/auth/login.py`

### Block 1
- Lines 10–24 (example) duplicated in `src/other/helper.py` lines 30–44
...
```

如果响应显示该文件没有重复代码，提示：*"未报告该文件存在代码重复。"*

**如果 `mcp__sonarqube__get_duplications` 不可用，回退至 `sonar api`：**

```bash
sonar api get "/api/duplications/show?key=<file-key>[&pullRequest=<id>]"
```

未传入 `--pr` 时省略 `pullRequest`。同样适用 **Browse** 权限要求。按上方相同格式展示返回的重复块。

如果此方式也失败，请展示上方的标准提示信息——切勿继续猜测其他命令。

### 步骤 4：后续步骤

- 进行重构：*"让我提取共享辅助函数或合并重复区域。"*
- 扫描同一文件中的问题：*"携带 `<file>` 调用 `sonar-analyze` 技能。"*
- 检查质量阈（例如 `new_duplicated_lines_density`）：*"调用 `sonar-quality-gate` 技能（仅在不使用集成默认项目时附加项目密钥）。"*
