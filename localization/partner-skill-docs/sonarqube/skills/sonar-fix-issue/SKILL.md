---
name: sonar-fix-issue
description: 根据规则键与位置修复代码中的特定 SonarQube 问题
argument-hint: "[rule-key] [file-path:line]"
allowed-tools: Read, Edit, Bash(sonar:*)
---

# SonarQube — 修复问题（Fix Issue）

修复 SonarQube 识别出的代码质量或安全问题。

## 用法

```
sonar-fix-issue java:S1481 src/main/java/MyClass.java:42
sonar-fix-issue python:S2077 src/auth/login.py
sonar-fix-issue Remove unused variable in MyClass.java
```

## 操作说明

### 步骤 1：识别问题

从用户提供的参数中解析：
- 规则键（例如 `java:S1481`、`python:S2077`）
- 文件路径与可选行号（例如 `src/auth/login.py:34`）
- 如果未给出规则键，则为自然语言描述

如果既无法确定规则键也无法确定文件路径，请询问：*"请问需要我修复哪条规则以及哪个文件？"*

### 步骤 2：查阅规则（如果给出了规则键）

在修改任何代码之前，携带规则键调用 `mcp__sonarqube__show_rule`，以获取完整的规则说明、原理及修复指导。**除非工具 Schema 要求，否则不要添加额外参数**（如 `projectKey`）——完成集成后，规则查询通常只需要规则键。

如果 MCP 工具不可用，回退至 `sonar api get "/api/rules/show?key=<rule-key>"`。如果 `sonar` 也不可用或未认证，则依赖内置的 SonarQube 规则知识。

### 步骤 3：读取文件

读取完整文件内容。如果给出了行号，重点分析该行附近的代码，但仍需通读整个文件以理解上下文。

### 步骤 4：应用修复

- 仅做能够消除该规则违规的**最小改动**
- 不要重构周边代码或顺带修复无关问题
- 保持原有行为不变——修复不得改变代码的既定功能

### 步骤 5：解释改动

编辑完成后，简要说明：
- 违规问题是什么
- 该规则为何将其标记为问题
- 做了哪些修改以及为何能解决该问题

### 步骤 6：建议后续步骤

- *"携带 `<file>` 调用 `sonar-analyze` 技能，以确认未引入新问题。"*
- *"携带项目密钥（或使用 `sonar-project.properties` 中的 `sonar.projectKey`）调用 `sonar-list-issues` 技能——CLI 始终要求使用 `-p`。"*
