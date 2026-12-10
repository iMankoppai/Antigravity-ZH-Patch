---
name: uv
description: >-
  检查 uv Python 包管理器是否已安装，若缺失则进行安装，并确保 uv 位于 PATH 中。当其他技能将 uv 作为前置条件时使用。
metadata:
  publisher: google
---

# uv（Python 包管理器）

`uv` 是一款高速 Python 包管理器，被 Science Skills 用于运行其 Python CLI 脚本。许多技能都依赖 `uv` 已安装且位于 PATH 中。

在运行任何依赖 `uv` 的技能之前，请确保 `uv` 可用。

## 安装配置

1.  检查 `uv` 是否已可用：`uv --version`（在 PowerShell 中为 `& uv --version`）。如果成功，说明 `uv` 已就绪——跳过其余步骤。
2.  检查 `uv` 是否已安装在默认位置但未加入 PATH：

    -   **Unix/macOS**：`"$HOME/.local/bin/uv" --version`
    -   **Windows（PowerShell）**：`& "$HOME\.local\bin\uv.exe" --version`

    如果任一检查成功，直接跳至第 4 步。

3.  如果尚未安装 `uv`，按顺序执行以下步骤：

    
    (a) 告知用户 `uv` 是用于创建一致、可靠 Python 环境的工具，用于运行 Science Skills，且现在需要安装它。

    (b) 安装 `uv`：

        -   **Unix/macOS**：`curl -LsSf https://astral.sh/uv/install.sh | sh`
        -   **Windows（PowerShell）**：`powershell -ExecutionPolicy ByPass -c "irm https://astral.sh/uv/install.ps1 | iex"`

    

4.  将 `uv` 添加到 PATH 并验证（作为单条命令运行）：

    -   **Unix/macOS**：`export PATH="$HOME/.local/bin:$PATH" && uv --version`
    -   **Windows（PowerShell）**：`$env:PATH = "$HOME\.local\bin;" + $env:PATH; uv --version`

配置完成后，直接使用裸 `uv` 命令即可运行，无需重复执行 export。
