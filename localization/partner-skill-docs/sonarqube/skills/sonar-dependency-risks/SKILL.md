---
name: sonar-dependency-risks
description: 在 SonarQube 项目中检索软件成分分析（SCA）依赖风险（当 MCP 集成已定义默认项目时，项目密钥可选）
argument-hint: "[project-key?] [--branch name] [--pr id]"
allowed-tools: Read, Grep, Bash(docker ps:*), Bash(podman ps:*), Bash(nerdctl ps:*), Bash(sonar:*)
---

# SonarQube — 依赖风险（Dependency Risks）

在 SonarQube 项目中检索依赖风险（软件成分分析问题），并关联所分析项目、应用或项目组合中出现的依赖发布版本。

## 用法

```
sonar-dependency-risks                    # risks in the current project
sonar-dependency-risks my-project         # risks in a specific project
sonar-dependency-risks my-project --branch feature/auth
sonar-dependency-risks my-project --pr 42
```

## 前置条件

本技能需要 SonarQube Advanced Security（适用于 SonarQube Cloud Enterprise 套餐，或 SonarQube Server 2025.4 Enterprise 及更高版本），并且需要已配置 SonarQube MCP Server 且会话中可用 `mcp__sonarqube__search_dependency_risks` 工具。

**在继续之前**，请验证该工具是否可访问。如果不可用，在放弃前先尝试步骤 3 中的 CLI 回退方案——切勿臆造其他 CLI 命令（例如 `sonar mcp call` 或 `sonar dependency-risks` 并不存在）。

**如果 CLI 回退也失败或不适用，请进一步排查原因**——检查当前代理配置中是否已启用 `sonarqube` MCP 服务器。（这只能解释工具缺失，不能解释 Advanced Security 权益问题——见下方第一条原因。）

- **未启用 / 未注册** → 建议运行 `sonar-integrate` 技能。
- **已启用但其工具仍不可用** → 配置正确，但服务器未能启动。最常见的原因是容器运行时未运行——MCP 服务器通过 `sonar run mcp` 在 Docker/Podman/Nerdctl 容器内启动，因此如果守护进程已停止，即使配置正确也不会提供任何工具。亲自运行 `docker ps`（依次回退至 `podman ps` / `nerdctl ps`）以确认具体原因：如果报错，说明容器运行时未启动；在用户启动它之后，先确认同一命令能够成功运行，再请用户重启代理会话。

无论属于哪种情况，向用户展示以下提示：

> 无法获取依赖风险。
>
> **可能的原因：**
> - 此功能需要 SonarQube Advanced Security —— 仅适用于 SonarQube Cloud Enterprise 版本，或 SonarQube Server 2025.4 Enterprise 及更高版本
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

| 标志 | 对应参数 |
| ----------------- | ----------------- |
| `--branch <name>` | `branch`          |
| `--pr <id>`       | `pullRequest`     |

`--branch` 与 `--pr` 互斥——如果用户同时传入，请停止并询问他们希望使用哪一个。两者均省略则使用默认分支。

### 步骤 3：调用 `mcp__sonarqube__search_dependency_risks`

**仅当**你在步骤 1 解析到了项目密钥**且**工具要求该参数时，才包含 `projectKey`；否则省略。

```json
{
  "projectKey": "<only-if-required>",
  "branch": "<name>",       // if --branch was given
  "pageIndex": 1,
  "pageSize": 50
}
```

对于 `--pr`，将 `branch` 替换为 `pullRequest` 并传入 SonarQube Pull Request 键值。当使用集成默认项目时，从请求负载中省略 `projectKey`。`branch` 和 `pullRequest` 最多只能包含其一，且省略未使用的可选字段。

如果某页返回了 50 条结果，请递增 `pageIndex` 请求下一页。当某页返回少于 50 条结果时停止，并按返回顺序合并所有页。

**如果 `mcp__sonarqube__search_dependency_risks` 不可用，回退至 CLI。** 该方式需要显式的项目密钥——若步骤 1 未解析到，请询问用户或调用 `sonar-list-projects`，然后停止。

同一条命令同时适用于 SonarQube Server 和 SonarQube Cloud——`sonar api` 会自动将 V2 路径路由到正确的主机：

```bash
sonar api get "/api/v2/sca/issues-releases?projectKey=<project-key>[&branchKey=<name>][&pullRequestKey=<id>]&pageIndex=1&pageSize=50"
```

SCA REST 端点使用 `branchKey` 和 `pullRequestKey`；而 MCP 工具使用 `branch` 和 `pullRequest`。无论走哪条路径，都只能包含所选的一个上下文参数，切勿同时传入两者。

按与 MCP 调用相同的方式分页，利用响应中的 `page.total` 判断是否已拉取全部结果。`issuesReleases` 中的每条记录均携带风险 `key`、`status`、`severity`、`vulnerabilityId`，以及 `release` 下的包信息。

如果此方式也失败，请展示上方的标准提示信息——切勿继续猜测其他命令。

### 步骤 4：格式化输出结果

**如果发现了风险**，按严重性分组并以表格形式展示：

```markdown
## Dependency Risks — `my-project` (branch: `main`)

Found **5 dependency risk(s)**:

### Critical
| Dependency | Version | Risk                  | CVE            |
| ---------- | ------- | --------------------- | -------------- |
| log4j-core | 2.14.1  | Remote code execution | CVE-2021-44228 |

### High
| Dependency       | Version | Risk                          | CVE            |
| ---------------- | ------- | ----------------------------- | -------------- |
| jackson-databind | 2.12.3  | Deserialization vulnerability | CVE-2021-46877 |
| commons-text     | 1.9     | Remote code execution         | CVE-2022-42889 |

### Medium
| Dependency    | Version | Risk              | CVE            |
| ------------- | ------- | ----------------- | -------------- |
| spring-web    | 5.3.18  | DoS vulnerability | CVE-2022-22965 |
| netty-handler | 4.1.68  | SSL/TLS issue     | CVE-2021-43797 |
```

省略响应中不存在的列，并省略没有风险的严重性分组。

**如果未发现风险**：

```markdown
## Dependency Risks — `my-project`

✅ No dependency risks found.
```

### 步骤 5：后续步骤

- 修复存在漏洞的依赖：*"让我将 `<dependency>` 更新到安全版本。"*
- 检查质量阈：*"调用 `sonar-quality-gate` 技能（仅在不使用集成默认项目时附加项目密钥）。"*
- 检查代码级安全问题：*"携带项目密钥（或使用代码仓库中的 `sonar.projectKey`）并按需附加筛选器调用 `sonar-list-issues` 技能——`sonar list issues` 始终要求传入 `-p`。"*
