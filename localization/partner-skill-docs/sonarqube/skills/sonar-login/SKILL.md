---
name: sonar-login
description: "将 sonarqube-cli 登录到 SonarQube Cloud 或 SonarQube Server：检查当前登录状态、询问连接类型，并为用户生成 `sonar auth login` 命令。当用户要求登录、重新认证 SonarQube、`sonar` 命令报告未登录，或其他技能需要登录时使用。"
allowed-tools: Bash(sonar:*)
---

# SonarQube — 登录（Login）

确保 **sonarqube-cli** 已登录，并报告已连接的服务器，以及 SonarQube Cloud 对应的组织（SonarQube Server 登录无组织）。登录流程会打开浏览器，因此必须由用户本人执行：绝不要由你自己运行 `sonar auth login`，也绝不要要求用户将令牌粘贴到聊天中。

交互规则：对于每一项有限选项的决策，始终提供预定义的选择项（按需采用单选或多选），而不要让用户输入自由文本。如果用户给出无效回复，重新展示同一选择器。

当本技能由其他技能调用时，在用户完成登录或主动中止后返回给调用方。

## 操作说明

### 步骤 1 — 检查当前登录状态

由你自己运行 `sonar auth status`。如果找不到 `sonar`，先调用 `sonar-install-cli` 技能，然后再次运行 `sonar auth status`。如果它报告 **not installed**，停止。

- **已登录：** 记录已连接的服务器（以及 SonarQube Cloud 的组织），告知用户并结束。仅当用户明确要求重新认证或切换到其他服务器/组织时，才进入步骤 2 重新登录。
- **未登录：** 进入步骤 2。

### 步骤 2 — 构建登录命令

使用单选选择器询问连接类型：

1. SonarQube Cloud - EU（默认）
2. SonarQube Cloud - US
3. 自托管 SonarQube Server（Self-hosted SonarQube Server）

收集所选场景所需的信息，并在拼接进命令前完成校验。如果值未通过校验，告知用户为何被拒绝并重新询问。

| 场景 | 所需信息 | 允许的模式 |
| ------------------------------ | ------------------------------------------------------------- | ------------------------------------------------------- |
| SonarQube Cloud — EU（默认） | 组织键（organization key，例如 `my-org`） | `^[a-zA-Z0-9_\-]+$`                                     |
| SonarQube Cloud — US           | 组织键 + 确认美国区域（`https://sonarqube.us`） | `^[a-zA-Z0-9_\-]+$`                                     |
| SonarQube Server               | 服务器 URL（例如 `https://sonarqube.yourcompany.com`） | `http://` 或 `https://` URL，不含空格、引号或 `;&|` |

构建登录命令并展示给用户：

| 场景 | 命令 |
| -------------------- | ------------------------------------------------------- |
| SonarQube Cloud — EU | `sonar auth login -o <org-key>`                         |
| SonarQube Cloud — US | `sonar auth login -o <org-key> -s https://sonarqube.us` |
| SonarQube Server     | `sonar auth login -s <server-url>`                      |

告知用户：

> “请运行下方命令——它将打开你的浏览器完成登录。令牌会安全地存储在你的系统钥匙串中，绝不会出现在此聊天记录里。”

### 步骤 3 — 验证

等待用户确认已完成登录，然后由你自己运行 `sonar auth status`。如果报告已登录，记录已连接的服务器（及 SonarQube Cloud 的组织）并结束。如果仍未登录，展示其输出并返回步骤 2。
