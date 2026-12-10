---
name: sonar-onboard
description: "通过 `sonar init` 将当前代码仓库接入 SonarQube 项目：登录账户、选择组织、关联已有项目或创建绑定至该代码仓库的新项目，并汇报分析结果。当用户要求为当前代码仓库配置 SonarQube、接入或连接 SonarQube、查找安全漏洞或检查代码质量，且该代码仓库尚未关联 SonarQube 项目时使用；亦适用于为已部分接入的 monorepo 添加其余项目根目录。若该代码仓库已有对应的 SonarQube 项目，将直接复用。如需配置代理自身集成（hooks、MCP 服务器），请改用 sonar-integrate。"
argument-hint: "[--path directory] [--monorepo]"
allowed-tools: Read, Glob, Bash(sonar:*), Bash(which:*), Bash(Get-Command:*), Bash(curl:*), Bash(irm:*), Bash(iex:*), Bash(brew:*), Bash(mise:*), Bash(find:*)
---

# SonarQube — 接入代码仓库

引导用户通过 **`sonar init`** 完成接入流程：登录账户、选择组织、关联已有 SonarQube 项目或创建绑定至该代码仓库的新项目，并将映射关系保存到 `.sonar-config.json`。`sonar init` 负责全部接入逻辑：直接运行它、转达其输出信息，并将用户的决策通过命令行标志传入。切勿使用其他命令（`sonar import`、`sonar link`、`sonar api`）自行拼凑其步骤。

`sonar init` 会保留已完成的所有配置。再次运行即可从当前已完成状态继续，因此中断或失败的接入流程始终通过重新运行来恢复。

交互规则：对于每一个有限选项的决策，务必以预定义选择器选项（视情况单选或多选）呈现，切勿要求用户输入自由文本。如果用户给出了无效回答，重新展示相同的选择器。

## 用法

```
sonar-onboard                        # onboard the current directory
sonar-onboard --path services/api    # onboard another directory of the repository
sonar-onboard --monorepo             # onboard several project roots of a monorepo
```

## 前置条件

1. 先自行运行 `sonar --version`（macOS/Linux）或 `sonar.exe --version`（Windows）。如果找不到 `sonar`，调用 `sonar-install-cli` 技能，完成后再返回此处。如果该技能报告**未安装（not installed）**，则停止流程。
2. 如果 `sonar init` 拒绝某个选项并提示为未知选项，说明 CLI 版本过旧，无法支持本技能，且它会在执行任何操作前停止。调用 `sonar-install-cli` 技能更新 CLI，然后重新运行相同命令。同理，如果 `sonar init` 拒绝执行并报错 `--bind does not apply with --monorepo`，说明 CLI 版本早于 monorepo 绑定功能：提供相同方式更新 CLI 的选项，或改为仅映射已有项目（仅使用 `--link`）。

## 安全护栏

- 始终传入 `--non-interactive`：交互式提示会等待你无法输入的终端输入。当 `sonar init` 需要决策时，它会主动停止并列出可回答该决策的标志。
- 仅存在两种接入方式：**关联（link）**已有项目（`--link`）或**绑定（bind）**，即从代码仓库导入并创建一个 SonarQube Cloud 项目（`--bind`）。切勿传入或建议任何其他方式。
- 未经用户确认同一命令的 `--dry-run` 预览结果，绝不创建或关联项目。
- 绝不自行运行 `sonar auth login`、创建组织或浏览器授权操作，也绝不要求用户将令牌粘贴到对话中。
- 如果 `sonar init` 已为该代码仓库检测到现有项目，绝不再建议 `--bind`：此时它只提供 `--link`，并会拒绝创建第二个项目。如果用户希望创建独立项目，告知他们 `sonar init` 不会为已有项目的代码仓库再创建新项目。
- 绝不为了“重新开始”而删除或重写 `.sonar-config.json`、项目或凭据。
- 除非用户在步骤 7 中明确同意，否则绝不运行 `sonar integrate` 或 `sonar-integrate` 技能。除用户未登录的情况外，无论接入成功、被取消还是失败，本技能的所有出口均终止于步骤 7。
- 绝不擅自将代码仓库视为 monorepo：仅当用户传入 `--monorepo`、明确说明包含多个项目，或在步骤 1.1 中检测到多个构建根目录或未映射根目录后由用户主动选择时，才按 monorepo 处理。

在将任何值拼接进命令之前务必校验其合法性。如果某个值未通过校验，停止执行并告知用户被拒绝的内容，切勿运行该命令。

| 值 | 允许的模式 |
| --- | --- |
| project key（`--link`、`--root`） | `^[a-zA-Z0-9_\-\.:]+$`，且至少包含一个非数字字符 |
| `--path`、`--root` 路径 | 匹配 `^[a-zA-Z0-9_.][a-zA-Z0-9_\-./]*$` 的相对路径，且不含 `..` |
| organization key（`sonar auth org`） | `^[a-zA-Z0-9_\-]+$` |

## 操作指引

### 步骤 1 — 检查当前状态

1. 检测构建根目录：在代码仓库根目录上按照 [references/detect-monorepo-projects.md](references/detect-monorepo-projects.md) 执行检测（仅读取文件）。仅当用户通过 `--path` 指定了单个目录时跳过检测。当代码仓库根目录下的 `.sonar-config.json` 映射了某个根目录时，该根目录记为已映射；若无该文件，则所有根目录均未映射。随后分情况处理：
   - **`.sonar-config.json` 已映射一个或多个根目录，且部分检测到的构建根目录尚未映射：**列出已映射与未映射的根目录（路径、构建系统、名称），并通过选择器询问：**接入其余根目录**（推荐）/ **保持现有配置不变**。选择接入其余根目录将进入步骤 4 的 monorepo 路径，仅处理未映射的根目录，并推荐以 `--bind` 创建对应项目；已映射的根目录保持不变。如果某个已映射的根目录是代码仓库根目录本身，且未映射的根目录位于其内部，请提示用户根项目可能已经在分析这些子目录的文件。选择保持现有配置不变则继续步骤 1.2。
   - **`.sonar-config.json` 已映射所有检测到的构建根目录：**直接继续步骤 1.2，无需提及检测过程。
   - **用户要求按 monorepo 接入：**保留检测到的根目录进入步骤 4 → Monorepo。如果检测到的根目录少于两个，如实说明并展示检查范围，然后提供选择器：**作为单个项目接入** / **由我自行指定根目录**。
   - **用户未要求、尚未映射任何项目，且检测到两个及以上根目录：**列出这些根目录（路径、构建系统、名称），并以选择器询问：**作为单个项目接入** / **作为 monorepo 接入，每个根目录对应一个项目**，严格按此顺序呈现，且不要将任一项标为推荐。选择 monorepo 将保留这些根目录进入步骤 4 → Monorepo。
   - **其他情况：**直接按单个项目继续，无需提及检测过程。
2. 自行运行 `sonar auth status`，记录已连接的服务器与组织。如果尚未认证，前往步骤 2。
3. 自行运行 `sonar init --non-interactive --dry-run`；若用户指定了其他目录则加上 `--path <directory>`，若为 monorepo 则加上 `--monorepo`（以及步骤 4 中已商定的所有 `--root`）。dry-run 不会写入任何更改。根据其输出采取行动：
   - **无需进一步配置：**进入步骤 6，使用已映射的项目。
   - **需要做出决策**（输出列出了可用于回答的标志）：进入步骤 4。
   - **未登录：**进入步骤 2。
   - **账户没有所属组织：**进入步骤 3。
   - **其他任何情况：**原样转达输出的错误消息和提示。若提示中提及 `sonar auth org`，将提示中指明的组织（或 `sonar list orgs` 的结果）以选择器呈现给用户；确认后自行运行 `sonar auth org <key>`，然后重试本步骤。其他修复（例如重新关联 `.sonar-config.json`）交由用户自行处理。

### 步骤 2 — 登录

调用 `sonar-login` 技能。它会选择连接类型、构造供用户运行的 `sonar auth login` 命令并验证登录状态。待其报告登录成功（包括已连接的服务器以及 SonarQube Cloud 对应的组织）后，重复步骤 1.3。如果用户未完成登录便中止，告知他们尚未进行任何配置、再次运行本技能即可从登录步骤继续，然后直接结束流程：此时不要提议运行 `sonar integrate`，因为该命令同样需要先登录。

### 步骤 3 — 无所属组织

只有交互式运行的 `sonar init` 才能创建首个组织。请用户在自己的终端中运行 `sonar init`，并在组织创建完成后停止（他们也可以选择直接在终端里完成后续流程，步骤 1 会自动承接其已完成的部分）。待用户确认后，重复步骤 1。如果 `sonar init` 报告无法创建组织，转达其提示（需由管理员将其添加至某个组织），随后进入步骤 7。如果用户拒绝创建组织，同样进入步骤 7。

### 步骤 4 — 商定项目方案

仅将 `sonar init` 列出的选项以单选选择器形式用通俗语言呈现给用户。只要选项中包含 `--bind`，务必将其排在首位并标注 **（推荐）**；绝不要把 `--link <key>` 标注为比它更推荐的选项。

- **`--bind`** — 从代码仓库所属的 DevOps 平台导入并创建一个新的 SonarQube Cloud 项目，由服务器自动执行分析。
- **`--link`** — 复用为该代码仓库检测到的已有项目。**`--link <key>`** 复用用户指定的项目。如果用户不清楚项目 key，在存在 `sonar-project.properties` 文件时优先建议其中的 `sonar.projectKey`，或调用 `sonar-list-projects` 技能查询。

当 `sonar init` 仅列出 `--link <key>`（未连接 SonarQube Cloud、无 git remote，或 remote 不是 GitHub 或 Azure DevOps）时，唯一可行路径是关联已有项目。如果用户没有已有项目，告知他们 `sonar init` 无法为该目录创建新项目，随后进入步骤 7。

#### Monorepo

仅适用于用户主动要求或在步骤 1.1 中选择按 monorepo 处理的场景（参见安全护栏）。非交互式的 `sonar init --monorepo` 无法展示目录树，且在不传 `--root` 时仅报告已映射的根目录，因此需先商定根目录列表：

1. 从步骤 1.1 检测到的构建根目录出发，排除 `.sonar-config.json` 中已映射的根目录。如果此前跳过了检测，现在按步骤 1.1 的方式执行检测。
2. 以多选选择器展示这些根目录（默认全选），并标注各自的路径、构建系统和名称。用户也可以补充指定其他路径（例如检测机制未扫描的构建系统）。
3. 无需询问直接复用已有项目。对于 `sonar-project.properties` 中已声明 `sonar.projectKey` 的根目录，传入 `--root <path>=<key>`；其他根目录传入 `--root <path>`。对照前文表格校验每一个路径和 key。随后带上这些根目录运行 `sonar init --non-interactive --dry-run --monorepo`，若支持绑定（SonarQube Cloud 且使用 GitHub 或 Azure DevOps remote）则附加 `--bind`，否则附加不带参数的 `--link`。对于输出中报告 `Project '<key>' already exists, and nothing says whether <path> belongs to it` 的每一个根目录，说明生成的 key 对应已有项目：直接使用 `--root <path>=<key>` 将该根目录映射到它。上述处理无需提前询问用户；步骤 5 的预览会完整展示每一项映射，且用户可通过其中的 **修改方案** 改用其他 key。
4. 仅当仍有部分选定根目录尚无对应项目时，通过单选选择器询问如何创建这些项目：
   - **绑定至代码仓库**（`--bind`）**（推荐）** — 仅在支持绑定时提供。所有新根目录将通过 DevOps 平台一次性导入创建。接入本身不会自动启动它们的分析。
   - **仅映射已有项目**（不带参数的 `--link`）— 绝不创建新项目；没有对应项目的根目录将被跳过。

   当不支持绑定时无需询问：直接使用不带参数的 `--link`，并向用户说明哪些根目录因没有已有项目而无法接入。当每个选定根目录都已有对应项目时也无需询问：直接使用不带参数的 `--link`。
5. 传入 `--monorepo`、所选标志，以及每个选定根目录对应的一个 `--root`。务必传入所选标志：缺少该标志时，非交互式运行会让所有尚无项目的根目录直接失败。`--link <key>` 不适用于 `--monorepo`，应改用 `--root <path>=<key>` 为各根目录分别指定 key。`.sonar-config.json` 中已映射的根目录保持不变。

### 步骤 5 — 预览、确认并执行

1. 自行附加 `--non-interactive --dry-run` 运行所选命令，并向用户展示其中的 `Would ...` 行：项目 key 和名称、所属组织，以及所需的任何浏览器授权。对于 monorepo，按类别分组展示各根目录（`Would be created and bound to the repository`、`Would be mapped to the existing project`）。如果预览提示组织尚未关联至 DevOps 平台，告知用户正式执行前需要先完成浏览器授权（见第 4 项）。
2. 通过选择器征询确认：**应用（Apply）** / **修改方案（Change the plan）** / **取消（Cancel）**。选择修改方案则返回步骤 4；选择取消则说明未创建任何内容并进入步骤 7。
3. 自行去掉 `--dry-run` 运行相同命令。
4. 如果命令因组织尚未关联至 DevOps 平台而停止（单项目或 `--monorepo --bind`），将命令打印的授权链接提供给用户，等待其确认完成授权后再重新运行相同命令。如果用户拒绝授权，切勿重试：提供选择器 **关联已有项目**（`--link <key>`，或 monorepo 的 `--root <path>=<key>`；返回步骤 4 再到步骤 5）/ **取消**（进入步骤 7）。
5. 对于 monorepo，逐一处理汇总中 `Failed` 下列出的根目录，然后用调整后的根目录列表重新运行命令（已映射的根目录会自动跳过）：
   - `Project '<key>' already exists, and nothing says whether <path> belongs to it` — 生成的 key 属于某个已有项目。无需询问直接将其映射至该项目（`--root <path>=<key>`），并回到步骤 5.1 重新预览调整后的命令。
   - `--bind is unavailable` 或 `Repository '<slug>' cannot be bound` — 转达原因，随后提供选项：**映射至已有项目**（校验 key 后使用 `--root <path>=<key>`）/ **跳过此根目录** / **取消**（进入步骤 7）。
   - `No project was linked or created` 或 `Project '<key>' already exists and was not linked` — 该根目录没有可映射的项目。提供选项：**映射至已有项目**（校验 key 后使用 `--root <path>=<key>`）/ **跳过此根目录**；若支持绑定且此前未选择 `--bind`，额外提供 **绑定至代码仓库**（`--bind`）。

### 步骤 6 — 汇报结果

清晰区分以下三种状态，并明确指出当前适用哪一种：

- **配置完成（Setup complete）** — `.sonar-config.json` 已将该目录映射至某个项目。无论是否已有分析结果，这都标志着接入成功。
- **分析已启动（Analysis started）** — 新导入项目的服务器端分析仍在运行中。结果尚不可知：不要汇报任何数值。
- **分析已完成（Analysis completed）** — `sonar init` 打印了 `Analysis completed.` 以及质量阈（quality gate）状态和问题统计。

缺失分析结果绝不等于“零问题”：`not available`、`No analysis results` 或待执行（pending）的分析意味着结果未知，绝不代表代码洁净。质量阈未通过评估的是代码本身，而非接入配置：此时接入依然成功，质量阈失败项属于后续需要处理的代码问题。对于原本已存在的项目（新关联或此前已接入），分析结果来自服务器上的最近一次分析：请明确告知用户该结果未覆盖其本地尚未提交的改动。

输出如下格式的摘要：

```
✅ This repository is set up in SonarQube.

  Project:       <project-key> — <dashboard link printed by sonar init>
  Setup:         <linked to an existing project | created and bound to <repository>>
  Analysis:      <completed | started, results not known yet | pending on the server | not run | last server analysis, not your local changes>
  Quality gate:  <passed | passed with warnings | failed | not available>
```

如果没有已完成的分析，省略 `Quality gate` 一行。对于 monorepo，用 `sonar init` 摘要中每个根目录对应的一行替代单项目的 `Project` 行；对于新建并绑定至代码仓库的根目录，接入操作不会启动分析，因此绝不可将其称为 pending 或 started，而应说明“尚无分析结果，这并不代表项目没有问题”。

如需查看质量阈的具体条件或问题列表，请携带项目 key 调用 `sonar-quality-gate` 或 `sonar-list-issues` 技能。

### 当某个步骤失败时

原样转达输出的错误和提示。接着告知用户当前哪些部分已就位（已登录、组织、项目、`.sonar-config.json` 映射、分析），哪些部分尚未完成，以及恢复接入所需的确切命令——通常是在按提示修复问题后运行相同的 `sonar init` 命令。切勿循环重试失败的步骤。完成后进入步骤 7。

### 步骤 7 — 下一步操作

本技能的所有出口（配置完成、方案被取消或拒绝、无所属组织、或步骤失败）均在此收尾。向用户推荐 `sonar-integrate` 技能，该技能可将当前代理与 SonarQube 对接：配置分析 hooks、敏感凭据扫描以及 SonarQube MCP 服务器。如果本次接入未能完成，说明即使尚无 SonarQube 项目或组织，`sonar-integrate` 仍可正常工作，并再次附上用于恢复接入的命令。询问用户（是/否）是否立即运行 `sonar-integrate`。仅在用户同意时调用，否则结束流程。

如果未安装 `sonar` CLI 或用户未登录（`sonar auth status` 未报告已登录，例如某次失败导致登录状态丢失），跳过此推荐，因为 `sonar integrate` 同时依赖这两项条件。此时直接停止并再次给出恢复接入命令。
