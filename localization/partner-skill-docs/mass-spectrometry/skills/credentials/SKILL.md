---
name: credentials
description: >-
  安全处理 API 密钥与凭据的操作指南，包括验证凭据是否存在，以及在缺失时通过安全协议提示用户添加凭据。
metadata:
  publisher: google
---

# 安全凭据协议

许多技能需要 API 密钥或其他凭据才能运行，或用于获得更高的速率限制。本技能定义了标准的安全凭据协议，用于验证与提示用户提供这些凭据，同时避免将敏感密钥泄露到 Agent 上下文或对话历史中。

## 安全验证（零泄露）

一旦某个需要凭据或 API 密钥的技能看起来与用户请求相关，你**必须**立即验证该凭据是否存在于环境变量或 `.env` 文件中（通常位于用户主目录 `~/.env` 或项目根目录）——**在为该技能执行任何其他工作之前**完成验证。

**关键要求**：你必须在*不*向终端打印其值、也*不*将其读入上下文的前提下验证凭据是否存在。

### 验证方法：

先检查环境变量，再使用静默且屏蔽错误模式的 `grep`（`-sq`）检查变量是否定义在 `~/.env` 中。`-s` 标志可确保即便 `~/.env` 尚不存在，命令也能干净运行。

```bash
[ -n "${CREDENTIAL_NAME:-}" ] || grep -sq "^CREDENTIAL_NAME=" ~/.env
```

将 `CREDENTIAL_NAME` 替换为调用技能实际所需的凭据名称（例如 `ALPHAGENOME_API_KEY` 或 `USER_EMAIL`）。

- 如果命令**成功**（退出码为 0），则凭据已存在，可以继续执行。
- 如果命令**失败**（任意非零退出码——无论原因是凭据缺失还是 `.env` 文件尚不存在），则凭据缺失。你**必须立即**停止，并在尝试运行任何脚本或工具之前，按照[提示用户添加凭据](#prompting-the-user-to-add-credentials)中的说明提示用户添加。切勿仅声明密钥缺失就结束本轮回复。

> [!CRITICAL] 如果验证失败（任意非零退出码），你**绝不可**尝试执行调用技能中的任何工具或脚本，也不应仅仅报告密钥缺失便结束回合。你**必须立即**根据下方模板生成对应的终端命令，并提示用户运行。该模板命令会在 `.env` 文件尚不存在时自动创建它。

**绝不可**运行 `cat ~/.env`、`grep "VAR" ~/.env`（不带 `-q`）、`echo $VAR` 或 `printenv` 来检查凭据。

## 提示用户添加凭据 {#prompting-the-user-to-add-credentials}

如果凭据缺失，**切勿**要求用户将其粘贴到聊天框中，否则会导致敏感值泄露到 Agent 上下文与对话历史中。

相反，你**必须**替换下方模板中的占位符，生成一条专属命令供用户在自己的终端中运行。

**关键要求**：在向用户展示命令之前，你**必须**替换以下占位符：

- 将 `CREDENTIAL_NAME` 替换为实际所需的变量名（例如 `ALPHAGENOME_API_KEY`、`USER_EMAIL`）。
- 将 `ENV_FILE` 替换为解析后的 `.env` 文件字面路径（通常为 `~/.env`）。

### 模板

所有凭据均按敏感信息处理。`read -s` 标志会隐藏用户的键入内容。你**必须**告知用户其输入内容不会在屏幕上回显。

**关键要求**：请求凭据时，你**必须**同时向用户提供调用技能中给出的注册链接或获取说明，以便用户在尚未拥有该凭据时知道如何获取。

```bash
printf "Enter CREDENTIAL_NAME (typing hidden): " && read -s val && echo && echo "CREDENTIAL_NAME=$val" >> "ENV_FILE" && echo "Saved."
```

## 运行需要凭据的脚本

调用技能内部的所有辅助脚本都会使用 `dotenv` 自动从 `.env` 文件加载这些凭据。

调用需要凭据的辅助脚本时，**你不需要**手动读取密钥、将其导出到 Shell 环境变量，或作为 CLI 参数传入。只要你已通过上述安全协议验证密钥存在于 `.env` 中，直接运行脚本即可——脚本会自动加载凭据。

## Windows

在 Windows 上，`.env` 文件位于 `$HOME\.env`，上述命令需在 PowerShell 而非 Bash 中运行。

验证凭据时，运行以下命令并读取输出的 `FOUND` 或 `MISSING`（而非退出码）。绝不可运行 `Get-Content "$HOME\.env"`。

```powershell
if ($env:CREDENTIAL_NAME -or ((Test-Path "$HOME\.env") -and (Select-String -Quiet -Pattern '^CREDENTIAL_NAME=' -Path "$HOME\.env"))) { 'FOUND' } else { 'MISSING' }
```

提示用户添加凭据时，提供以下命令。它会隐藏用户输入，并在追加前写入换行符以保证已有 `.env` 文件格式有效。

```powershell
$s = Read-Host "Enter CREDENTIAL_NAME (typing hidden)" -AsSecureString; $nl = [Environment]::NewLine; [IO.File]::AppendAllText("$HOME\.env", "${nl}CREDENTIAL_NAME=$([Net.NetworkCredential]::new('', $s).Password)${nl}"); Remove-Variable s, nl; "Saved."
```
