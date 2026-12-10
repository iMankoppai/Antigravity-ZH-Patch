---
name: sonar-install-cli
description: "在缺少 sonarqube-cli 时进行安装，或通过其原始安装途径（安装脚本、Homebrew 或 mise）更新至最新版本。当用户要求安装或更新 SonarQube CLI、找不到 `sonar`、`sonar` 版本过旧无法满足需求，或其他技能需要该 CLI 时使用。"
allowed-tools: Bash(which:*), Bash(Get-Command:*), Bash(sonar:*), Bash(curl:*), Bash(irm:*), Bash(iex:*), Bash(brew:*), Bash(mise:*)
---

# SonarQube — 安装或更新 CLI

确保 **sonarqube-cli** 已安装且为最新版本，并报告最终状态：**installed**（已安装）、**up to date**（已是最新或已升级）、**not updated**（更新失败但 `sonar` 仍可用；同时返回对应安装途径的手动升级命令）或 **not installed**（用户拒绝，或安装失败）。

交互规则：对于每一项有限选项的决策，始终提供预定义的选择项（按需采用单选或多选），而不要让用户输入自由文本。如果用户给出无效回复，重新展示同一选择器。

当本技能由其他技能调用时，将结果返回给调用方。只有 **not installed** 才应中止调用方流程。

## 操作说明

### 步骤 1 — 查找 CLI

由你自己运行 `sonar --version`（macOS/Linux）或 `sonar.exe --version`（Windows）；退出码为 0（打印出版本号）即表示已找到。如果找到，继续运行 `which sonar`（macOS/Linux）或 `(Get-Command sonar.exe).Source`（Windows）确认安装路径，然后进入步骤 2。如果未找到，进入步骤 3。

### 步骤 2 — 更新 CLI

先判断其安装方式，因为不同安装方式的升级路径不同：

- **由包管理器或版本管理器托管**（例如通过 Homebrew 或 mise 安装——二进制文件位于管理器前缀目录下，而非 `~/.local/share/sonarqube-cli/bin`）：**切勿**运行 `sonar update`，它会与管理器冲突。请改由你自己运行管理器的升级命令（Homebrew：`brew upgrade --cask sonarqube-cli`；mise：`mise upgrade aqua:SonarSource/sonarqube-cli`）。
- **通过 Shell/PowerShell 脚本安装，或不确定：** 由你自己运行 **`sonar update`** 并等待完成。

**如果成功：** 简短告知用户 CLI 已是最新（或已升级）。结果为 **up to date**。

**如果失败：** 展示相关输出并建议用户在终端中手动升级（例如存在离线或网络问题），同时给出与其安装途径对应的命令：脚本安装用 `sonar update`，Homebrew 用 `brew upgrade --cask sonarqube-cli`，mise 用 `mise upgrade aqua:SonarSource/sonarqube-cli`。切勿对 Homebrew 或 mise 安装建议 `sonar update`：它会拒绝更新它们。只要 `sonar` 仍然可用，结果为 **not updated**。

无论成功与否，由你自己重新运行 `sonar --version`（或 `sonar.exe --version`）。如果此时失败，说明升级导致 CLI 丢失或损坏：展示输出并转到步骤 3 重新安装。

### 步骤 3 — 安装 CLI

从下表中选择合适的安装命令，向用户展示并在**运行前征得明确确认**。在用户确认之前，**切勿**执行该命令。

Shell/PowerShell 脚本为默认方案且适用于所有平台。如果用户已经使用 **Homebrew** 或 **mise** 管理 CLI 工具，优先推荐该途径以便后续升级继续由对应工具托管——届时步骤 2 也会交由该管理器处理。

| 平台 / 方式 | 安装命令 |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------ |
| macOS / Linux（脚本） | `curl -o- https://raw.githubusercontent.com/SonarSource/sonarqube-cli/refs/heads/master/user-scripts/install.sh \| bash` |
| macOS / Linux（Homebrew） | `brew install --cask sonarqube-cli`                                                                                      |
| 任意操作系统（mise） | `mise use -g aqua:SonarSource/sonarqube-cli`                                                                             |
| Windows（PowerShell） | `irm https://raw.githubusercontent.com/SonarSource/sonarqube-cli/refs/heads/master/user-scripts/install.ps1 \| iex`      |

**如果用户确认：** 由你自己运行该命令。完成后，亲自重新运行版本检查（`sonar --version` 或 `sonar.exe --version`）。若成功，结果为 **installed**；若失败，展示输出，结果为 **not installed**。

**如果用户拒绝：** 请他们手动安装 `sonarqube-cli`，然后再重新调用最初发起的技能。结果为 **not installed**。
