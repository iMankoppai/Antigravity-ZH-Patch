---
name: uv
description: >-
  检查 uv Python 包管理器是否已安装，若未安装则执行安装，并确保 uv 位于 PATH 中。当其他技能将 uv 作为前置依赖时使用。
metadata:
  publisher: google
---

# uv（Python 包管理器）

`uv` 是一款高速 Python 包管理器，Science Skills 使用它来运行各类 Python CLI 脚本。许多技能都依赖已安装且位于 PATH 中的 `uv`。

在运行任何依赖 `uv` 的技能之前，请先确保 `uv` 可用。

## 环境配置

1.  检查 `uv` 是否已经可用：`uv --version`（在 PowerShell 中为 `& uv --version`）。如果执行成功，说明 `uv` 已就绪——跳过其余步骤。
2.  检查 `uv` 是否已安装在默认位置但尚未加入 PATH：

    -   **Unix/macOS**：`"$HOME/.local/bin/uv" --version`
    -   **Windows (PowerShell)**：`& "$HOME\.local\bin\uv.exe" --version`

    如果任一命令成功，请跳至第 4 步。

3.  如果尚未安装 `uv`，请按顺序执行以下步骤：

    
    (a) 告知用户：`uv` 是一款用于创建一致且可靠的 Python 环境的工具，运行 Science Skills 需要依赖它，现在需要为其安装。

    (b) 安装 `uv`：

        -   **Unix/macOS**：`curl -LsSf https://astral.sh/uv/install.sh | sh`
        -   **Windows (PowerShell)**：`powershell -ExecutionPolicy ByPass -c
            "irm https://astral.sh/uv/install.ps1 | iex"`

    

4.  将 `uv` 加入 PATH 并验证（作为单条命令运行）：

    -   **Unix/macOS**：`export PATH="$HOME/.local/bin:$PATH" && uv --version`
    -   **Windows (PowerShell)**：`$env:PATH = "$HOME\.local\bin;" + $env:PATH;
        uv --version`

完成配置后，后续直接运行 `uv` 命令即可生效，无需重复执行环境变量导出。
