---
name: sonar-integrate
description: "如果尚未安装 sonarqube-cli 则进行安装、完成身份验证，并将 SonarQube 集成到当前代理（安装分析钩子与 SonarQube MCP Server）。当用户希望配置 SonarQube 集成或要求设置 SonarQube 时使用。"
allowed-tools: Bash(sonar:*), Bash(docker ps:*), Bash(podman ps:*), Bash(nerdctl ps:*)
---

# 集成 SonarQube

引导用户按需安装 **sonarqube-cli**（已安装时**更新至最新版本**）、完成身份验证，并完成针对当前代理的集成配置。假设 SonarQube 服务端本身已就绪；本技能仅负责将助手接入其中。

## 操作说明

交互规则：对于每一项有限选项的决策，始终提供预定义的选择项（按需采用单选或多选），而不要让用户输入自由文本。如果用户给出无效回复，重新展示同一选择器。

### 步骤 1 — 安装或更新 sonarqube-cli

调用 `sonar-install-cli` 技能。它会在 CLI 缺失时进行安装，或将其更新至最新版本，并返回 **installed**、**up to date**、**not updated** 或 **not installed**。如果返回 **not installed**，停止流程：用户需要先安装 `sonarqube-cli` 并重新调用本技能。否则继续进入步骤 2。

---

### 步骤 2 — 登录

调用 `sonar-login` 技能。它会检查 `sonar auth status`，并在 CLI 未登录时为用户生成 `sonar auth login` 命令并验证登录状态。一旦它报告登录成功（包括已连接的服务器，以及 SonarQube Cloud 对应的组织），继续进入步骤 3。如果用户在未登录的情况下中止，也在此停止。

---

### 步骤 3 — 代理专属集成

> **容器运行时要求：** SonarQube MCP Server 在容器内运行，通过 `sonar run mcp` 启动（自动检测 Docker、Podman 或 Nerdctl）。必须**安装并运行**容器运行时，MCP 工具才能加载——否则集成虽然能成功完成，但会话中不会出现任何 `mcp__sonarqube__*` 工具。**请亲自验证：** 运行 `docker ps`（依次回退至 `podman ps` / `nerdctl ps`）。如果其中一个成功，说明运行时正常——继续执行。如果全部失败，告知用户其容器运行时未启动并请其启动，同时说明之后必须重启代理会话才能加载工具（启动守护进程与重启会话是唯二无法代劳的步骤）。

针对当前代理，由你自己通过 Shell 命令运行：

```bash
sonar integrate <agent> --non-interactive
```

使用当前代理的名称：`claude`、`copilot`、`codex`、`cursor`、`antigravity`、`devin`、`pi` 或 `opencode`。

例外情况：

- **Cursor：** 命令完成后，告知用户打开 **Settings → MCP** 并启用 `sonarqube` 条目。
- **Factory Droid：** 跳过该命令；插件自带的 `mcp.json` 已通过 `sonar run mcp` 配置了 SonarQube MCP Server。

集成完成后，提醒用户确保 Docker、Podman 或 Nerdctl 正在运行，然后重启当前代理会话以加载配置。

---

### 汇总信息

所有步骤完成后，打印汇总信息：

```
✅ SonarQube integration is ready.

  sonarqube-cli:     up to date
  Authentication:    token stored in system keychain
  Integration:       configured

Ensure Docker, Podman, or Nerdctl is running, then restart the current agent session to load the configuration.

You can verify at any time with:  sonar auth status
To refresh CLI + wiring later:    invoke the sonar-integrate skill again
```

对于 **Cursor**，在容器运行时和重启提示之前插入此消息：

```
Enable the sonarqube entry in Cursor Settings → MCP before restarting.
```

如果 `sonar-install-cli` 在步骤 1 中报告为 **installed**，将汇总中的 `sonarqube-cli` 行替换为 `sonarqube-cli: installed`。

如果步骤 1 报告为 **not updated**，请相应调整汇总：省略 `sonarqube-cli` 行，或说明 CLI 未更新，并给出 `sonar-install-cli` 针对其安装途径返回的手动升级命令。

如果其他任何步骤失败，请清楚注明并给出修正建议。
