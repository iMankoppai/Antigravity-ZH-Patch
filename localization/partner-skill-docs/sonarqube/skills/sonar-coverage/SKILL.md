---
name: sonar-coverage
description: 查找 SonarQube 项目中测试覆盖率较低的文件并检查未覆盖的代码行（当 MCP 集成已定义默认项目时，项目密钥可选）
argument-hint: "[project-key?] [--max n] [--file key] [--pr id]"
allowed-tools: Read, Grep, Bash(docker ps:*), Bash(podman ps:*), Bash(nerdctl ps:*), Bash(sonar:*)
---

# SonarQube — 覆盖率（Coverage）

识别测试覆盖率不足的文件，并精确定位需要补充测试的代码行。

## 用法

```
sonar-coverage                              # worst-covered files in the current project
sonar-coverage my-project                   # worst-covered files in a specific project
sonar-coverage my-project --max 50          # only files with coverage <= 50%
sonar-coverage my-project --file src/auth/login.py  # line-by-line detail for one file
```

## 前置条件

本技能需要已配置 SonarQube MCP Server，且会话中可用工具 `mcp__sonarqube__search_files_by_coverage` 和 `mcp__sonarqube__get_file_coverage_details`。

**在继续之前**，请验证这些工具是否可访问。如果不可用，在放弃前先尝试步骤 3 中的 `sonar api` CLI 回退方案——切勿臆造其他 CLI 命令（例如 `sonar mcp call` 或 `sonar coverage` 并不存在）。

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
| -------------- | --------------------------------------------------------------------------- |
| `--max <n>`    | 仅返回覆盖率 ≤ n% 的文件（映射至 `maxCoverage`） |
| `--pr <id>`    | 分析指定的 Pull Request 而非主分支 |
| `--file <key>` | 跳过文件列表，直接查看该文件键的逐行覆盖率详情 |

### 步骤 3：执行对应流程

#### 流程 A —— 文件列表（默认，未传入 `--file`）

调用 `mcp__sonarqube__search_files_by_coverage`。**仅当**你在步骤 1 解析到了项目密钥**且**工具要求该参数时，才包含 `projectKey`；否则省略。

```json
{
  "projectKey": "<only-if-required>",
  "maxCoverage": <n>,       // if --max was given
  "pullRequest": "<id>",    // if --pr was given
  "pageSize": 20
}
```

当使用集成的默认项目时，从请求负载中完全省略 `projectKey`，并省略所有未使用的可选字段。

按覆盖率升序以表格形式展示结果：

```markdown
## Coverage — `my-project`

Files with lowest coverage (worst first):

| File                | Coverage |
| ------------------- | -------- |
| src/auth/login.py   | 12.5%    |
| src/utils/crypto.py | 23.0%    |
| src/api/routes.py   | 41.8%    |
```

如果没有返回任何文件（所有文件均满足覆盖率阈值），提示：*"所有文件均满足覆盖率阈值。"*

然后主动提供深入检查选项：
*"你可以让我检查以上任意文件的未覆盖代码行，或使用 `--file <file-key>` 调用 `sonar-coverage` 技能（仅在需要时附加项目密钥）。"*

**如果 `mcp__sonarqube__search_files_by_coverage` 不可用，回退至 `sonar api`。** 该方式需要显式的项目密钥（无 MCP 默认值）——若步骤 1 未解析到，请询问用户或调用 `sonar-list-projects`，然后停止。

```bash
sonar api get "/api/measures/component_tree?component=<project-key>&metricKeys=coverage,line_coverage,branch_coverage&qualifiers=FIL&strategy=leaves&s=metric&metricSort=coverage&asc=true[&pullRequest=<id>]"
```

请使用 `metricKeys`。如果调用意外返回 400，加上 `-v` 查看服务端真实报错。从每个组件的 `measures` 数组中读取 `coverage`，并按上方相同表格格式展示。

#### 流程 B —— 逐行详情（传入了 `--file <key>`，或用户要求检查特定文件）

调用 `mcp__sonarqube__get_file_coverage_details`：

```json
{
  "key": "<file-key>",
  "pullRequest": "<id>"   // if --pr was given
}
```

文件键格式为 `<projectKey>:<path>`，例如 `my-project:src/auth/login.py`。
如果用户仅提供了路径，且你已解析到项目密钥，请将其作为前缀拼上；如果集成提供了默认项目，详情工具可能直接接受 MCP Schema 所定义的路径或键格式——遵循工具 Schema 即可。

展示未覆盖代码行及部分覆盖的分支：

```markdown
## Coverage Detail — `src/auth/login.py`

Overall coverage: **12.5%**

### Uncovered lines
Lines with no test coverage: 14, 15, 23, 45–52, 67

### Partially covered branches
| Line | Covered branches | Total branches |
| ---- | ---------------- | -------------- |
| 30   | 1                | 2              |
| 61   | 0                | 2              |
```

如果文件已完全覆盖，提示：*"该文件中的所有代码行均已覆盖。"*

**如果 `mcp__sonarqube__get_file_coverage_details` 不可用，回退至 `sonar api`：**

```bash
sonar api get "/api/sources/lines?key=<file-key>[&pullRequest=<id>]"
```

返回的每一行都包含覆盖率字段（是否覆盖、分支命中数）——据此推导出未覆盖代码行列表和部分覆盖分支表。

如果此方式也失败，请展示上方的标准提示信息——切勿继续猜测其他命令。

### 步骤 4：后续步骤

- 为未覆盖代码行编写测试：*"让我为上述未覆盖的代码行补充测试。"*
- 检查同一文件中的质量问题：*"调用 `sonar-list-issues <resolved-project-key> --file <project-relative-file-path>`。"* 必要时先解析项目密钥。请传入文件路径（例如 `src/auth/login.py`），而非 SonarQube 组件键（`my-project:src/auth/login.py`）；含空格的路径请加引号。
- 检查质量阈（Quality Gate）：*"调用 `sonar-quality-gate` 技能（仅在不使用集成默认项目时附加项目密钥）。"*
