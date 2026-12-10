---
name: sonar-list-projects
description: 列出当前用户可访问的 SonarQube 项目
argument-hint: "[search-query]"
allowed-tools: Bash(sonar:*)
---

# SonarQube — 列出项目（List Projects）

列出已认证用户可访问的 SonarQube 项目。非常适合在运行其他技能前查找项目密钥。

## 用法

```
sonar-list-projects                      # list all accessible projects
sonar-list-projects my-project              # search by name or key
```

## 前置条件

本技能使用 `sonarqube-cli` 命令。在继续之前，CLI 必须已安装且已完成身份验证。

**在继续之前**，请验证 `sonar` 位于 PATH 上且已通过身份验证。如果不是，切勿尝试调用其他替代命令或臆造替代方案，并向用户展示：

> 无法列出项目。
>
> **可能的原因：**
> - `sonarqube-cli` 未安装或未认证 —— 调用 `sonar-integrate` 技能

然后向用户询问（是/否）是否立即运行 `sonar-integrate` 技能，并简短说明其作用：它会检查本机的 SonarQube 配置（安装或更新 `sonarqube-cli` 并验证身份认证），并重新配置当前代理的集成，包括 SonarQube MCP 服务器和密钥扫描钩子。如果用户确认，由你自己调用 `sonar-integrate` 技能并在本次会话中端到端执行完毕，然后重新检查并继续；如果用户拒绝，则停止。

## 操作说明

### 步骤 1：从用户参数中解析可选检索词

- 如果用户提供了检索词（非标志参数），将其作为 `--query` 传入。

### 步骤 2：校验参数

如果提供了 `--query` 检索词，校验其匹配 `^[a-zA-Z0-9_\-\. ]+$`。如果不匹配，请停止并告知用户被拒绝的原因——切勿运行命令。

### 步骤 3：运行 `sonar list projects`

通过 Shell 命令构建并运行：

```bash
sonar list projects [--query <search-term>]
```

仅当提供了检索词时才包含 `--query`。

### 步骤 4：格式化输出结果

**如果找到项目**：

```markdown
## SonarQube Projects

Found **8 project(s)**:

| Project key       | Name            |
| ----------------- | --------------- |
| my-org_backend    | Backend Service |
| my-org_frontend   | Frontend App    |
| my-org_shared-lib | Shared Library  |
```

**如果未找到项目**：

```markdown
## SonarQube Projects

No projects found. If you expected results, check your authentication with `sonar auth status`.
```

**如果结果发生了分页**（返回了 500 个项目），注明：*"仅显示前 500 个项目。请使用检索词缩小范围。"*

### 步骤 5：后续步骤

- 列出问题：*"携带项目密钥调用 `sonar-list-issues` 技能，或确保 `sonar-project.properties` 中已配置 `sonar.projectKey`——CLI 始终要求 `-p`。"*
- 检查质量阈：*"调用 `sonar-quality-gate` 技能——仅在不使用 MCP 集成默认项目时附加项目密钥。"*
