---
name: sonar-quality-gate
description: 显示项目的 SonarQube 质量门禁（Quality Gate）状态——通过/失败及每项条件（指标键、阈值、实际值），并附带最严重违规项的细分明细。项目键可选，可从 `sonar-project.properties` 或 MCP 集成默认值中自动解析。
argument-hint: "[project-key?] [--branch name] [--pr id]"
allowed-tools: Read, Grep, Bash(docker ps:*), Bash(podman ps:*), Bash(nerdctl ps:*), Bash(sonar:*)
---

# SonarQube — 质量门禁（Quality Gate）

**仅**报告 SonarQube 项目的质量门禁评估结果：总体状态、API 返回的每一项**条件**，以及未通过条件的最严重违规细分明细。请勿在此拉取宽泛的指标仪表盘——如需质量门禁之外的数值指标（覆盖率百分比、问题数量、作为指标的评级等），请在之后调用 **`mcp__sonarqube__get_component_measures`** 并传入你关心的 `metricKeys`。

## 用法

```
sonar-quality-gate                       # quality gate for the current project
sonar-quality-gate my-project            # quality gate for a specific project key
sonar-quality-gate my-project --branch release/2.0
sonar-quality-gate my-project --pr 42
```

## 前置条件

本技能优先使用 `sonarqube-cli` 命令 **`sonar quality-gate status`**（别名 `sonar qg status`）作为主路径——切勿编造其他命令（例如 `sonar mcp call` 并不存在）。优先于 MCP 工具使用它：CLI 会在同一次调用中直接返回每个失败条件的最严重违规细分（见步骤 5），而 MCP 工具则需要额外发起后续调用（指标、问题）才能获取这些细节。

**在继续之前**，请验证 `sonar` 在 PATH 中可用且已完成认证。如果它**未安装或未认证**，MCP 回退路径也无能为力——SonarQube MCP Server 本身是通过 `sonar run mcp` 启动的，并共享 CLI 存储的凭据（凡是通过 sonar-integrate 技能配置的均如此；若 `sonarqube` MCP 服务器是独立配置的，例如通过自带令牌的独立 Docker 容器，则不适用）——因此请直接跳转至下方提示信息并推荐使用 sonar-integrate 技能。仅当 `sonar` 正常工作但 `quality-gate status` 本身不可用（旧版 CLI 中为未知子命令，或该命令因其他原因报错）时，才在步骤 3 中回退至 MCP 工具 `mcp__sonarqube__get_project_quality_gate_status`。

**如果 MCP 回退同样失败（例如工具不可用，或无法解析项目键），请进一步定位原因**——检查当前智能体配置中是否已启用 `sonarqube` MCP 服务器。

- **未启用 / 未注册** → 建议运行 sonar-integrate 技能。
- **已启用但工具仍不可用** → 配置正确但服务器启动失败。最常见的原因是容器运行时未启动——MCP 服务器通过 `sonar run mcp` 在 Docker/Podman/Nerdctl 中运行，如果守护进程未运行，即使配置正确也不会产生任何工具。请自行运行 `docker ps`（回退使用 `podman ps` / `nerdctl ps`）确认原因：若命令报错，说明容器运行时未运行；待用户启动后，再次确认同一命令执行成功，再请用户重启智能体会话。

无论哪种情况，都向用户展示以下信息：

> 无法运行 `sonar quality-gate status`、连接 SonarQube MCP Server 或解析项目键。
>
> **可能原因：**
> - `sonarqube-cli` 未安装或未认证 — 请调用 sonar-integrate 技能
> - MCP 服务器未注册 — 请调用 sonar-integrate 技能配置 SonarQube MCP Server，然后重启智能体会话
> - 容器运行时未运行 — SonarQube MCP Server 运行在容器（Docker、Podman 或 Nerdctl）中；请启动你的容器运行时，然后重启智能体会话
> - 凭据未配置 — 请调用 sonar-integrate 技能
> - 项目键错误或 MCP 配置中无默认项目 — 请显式传入项目键，或检查 `sonar-project.properties` / 为此项目重新运行 sonar-integrate 技能

然后询问用户（是/否）是否立即运行 sonar-integrate 技能。简要说明它的作用：它会检查本机的 SonarQube 配置——安装或更新 `sonarqube-cli` 并验证认证状态——并为此智能体重新配置集成，包括 SonarQube MCP 服务器和密钥扫描钩子。如果用户确认，请由你自行调用 sonar-integrate 技能并在当前会话中端到端执行，随后提醒用户确保容器运行时（Docker、Podman 或 Nerdctl）已运行并重启智能体会话，使新的 MCP 工具生效；如果用户拒绝，则停止。

## 执行步骤

### 步骤 1：解析项目键（仅在需要时）

`sonar quality-gate status` **不要求**必须传 `-p`——与 `sonar list issues`（强制要求）不同，当省略 `-p` 时，它会自动从 `sonar-project.properties` 中的 `sonar.projectKey` 解析项目。仅当必须传参时（用户指定了其他项目，或在步骤 3 中回退至 MCP 工具且其模式要求传入）才解析项目键：

- 如果用户提供了项目键，直接使用它。
- 否则，在代码仓库根目录的 `sonar-project.properties` 中查找 `sonar.projectKey`。
- 如果仍未找到，在 CLI 中**省略 `-p`** 让其自动解析；在 MCP 回退路径中**省略 `projectKey`** 并依赖集成默认值。

### 步骤 2：从用户提供的参数中解析可选过滤器

| 标志 | CLI 选项 | MCP 参数（回退） |
| ----------------- | ---------------- | ------------------------- |
| `--branch <name>` | `--branch`       | `branch`                   |
| `--pr <id>`        | `--pull-request` | `pullRequest`              |

`--branch` 与 `--pr` 互斥——如果用户同时传入两者，请停止并询问他们想查看哪一个。省略未提供的标志/键。如果 MCP 工具使用不同的参数名称，请遵循你的 SonarQube MCP 服务器暴露的模式定义。

### 步骤 3：运行 `sonar quality-gate status`

在运行命令前，先校验即将插值的参数——项目键需匹配 `^[a-zA-Z0-9_\-\.:]+$`，`--branch` 需匹配 `^[a-zA-Z0-9_\-\./]+$`，`--pull-request` 仅允许数字（与 sonar-list-issues 技能规则一致）。若任意参数校验失败，请停止运行并告知用户被拒绝的内容。

```bash
sonar quality-gate status [-p <project-key>] [--branch <name> | --pull-request <id>] --format json
```

始终使用 `--format json` 并解析输出——不要将 CLI 默认的 `table` 输出原样转发给用户；请将解析结果按步骤 4 的格式进行整理。

该命令返回顶层的 **`status`**（`OK`、`ERROR` 或服务器使用的其他值）和一个 **`conditions`** 数组。每项条件通常包含：

| 字段 | 含义 |
| ---------------- | ----------------------------------------------------------------------- |
| `metricKey`      | 门禁条件对应的 SonarQube 指标标识符 |
| `status`         | 单项条件的结果（`OK`、`ERROR` 等） |
| `errorThreshold` | 门禁定义的达标边界值（某些类型可能缺失） |
| `actualValue`    | SonarQube 用于与阈值对比的实际值 |

在支持该特性的较新版 CLI 上，同一次调用还会在每个失败条件中返回 **`breakdown`**——详见步骤 5，无需单独拉取；如果缺少 `breakdown`，将其视为“不可用”，而不是错误。

**示例（全部条件 OK）** — 响应结构：

```json
{
  "status": "OK",
  "conditions": [
    {
      "metricKey": "reliability_rating",
      "status": "OK",
      "errorThreshold": "2",
      "actualValue": "1"
    },
    {
      "metricKey": "security_rating",
      "status": "OK",
      "errorThreshold": "1",
      "actualValue": "1"
    },
    {
      "metricKey": "new_duplicated_lines_density",
      "status": "OK",
      "errorThreshold": "3",
      "actualValue": "0.0"
    }
  ]
}
```

**示例（门禁未通过）** — 注意部分条件缺少 `errorThreshold` 属于正常现象：

```json
{
  "status": "ERROR",
  "conditions": [
    {
      "metricKey": "new_coverage",
      "status": "ERROR",
      "errorThreshold": "85",
      "actualValue": "82.50562381034781"
    },
    {
      "metricKey": "new_blocker_violations",
      "status": "ERROR",
      "errorThreshold": "0",
      "actualValue": "14"
    },
    {
      "metricKey": "new_sqale_debt_ratio",
      "status": "OK",
      "errorThreshold": "5",
      "actualValue": "0.6562109862671661"
    },
    {
      "metricKey": "reopened_issues",
      "status": "OK",
      "actualValue": "0"
    },
    {
      "metricKey": "open_issues",
      "status": "ERROR",
      "actualValue": "17"
    }
  ]
}
```

**如果 `sonar quality-gate status` 本身不可用（旧版 CLI 中为未知子命令，或命令因非 CLI 缺失/未认证之外的原因失败），请回退至 `mcp__sonarqube__get_project_quality_gate_status`。** 如果 `sonar` 未安装或未认证，不要尝试 MCP 工具——MCP 服务器通过 `sonar run mcp` 运行并共享 CLI 凭据，因此同样不可用——除非 `sonarqube` MCP 服务器是独立配置的（例如自带令牌的独立 Docker 容器），此时 MCP 工具仍可能可用，可以尝试；否则请展示“前置条件”中的提示并推荐使用 sonar-integrate。仅当你在步骤 1 中解析出了 **`projectKey`** **且**该工具要求提供时，才在参数中包含它；否则省略并依赖集成默认值。请求负载示例：

```json
{
  "projectKey": "<only-if-required>",
  "branch": "<name, if --branch was given>"
}
```

对于 `--pr`，请将 `branch` 替换为 `pullRequest`，并将其值设为 SonarQube 的拉取请求键。仅包含选定的上下文——切勿同时包含两者（见步骤 2）。当适用集成默认值时省略 `projectKey`。省略未使用的键。

该工具返回与上述相同的 `status`/`conditions` 结构，但**不含 `breakdown`**——见步骤 5。

### 步骤 4：格式化输出结果

呈现一份简洁的报告：

1. **总览标题** — 将顶层 `status` 映射为易懂语言（如 `OK` → 通过，`ERROR` → 未通过）。若已知项目键与分支/PR 上下文，一并列出。
2. **条件表格** — `conditions` 中每个元素占一行，至少包含以下列：
   - **指标（Metric）** — `metricKey`（如果知道对应的易读名称可适当加注；否则保留原键名）。
   - **条件状态（Condition status）** — `status`。
   - **阈值（Threshold）** — 存在 `errorThreshold` 时显示；缺失时用 `—`。
   - **实际值（Actual）** — 存在 `actualValue` 时显示；缺失时用 `—`。

排序时将失败条件（按服务器规则为 `ERROR` 或非 OK）排在通过条件**之前**。

3. **评级说明** — 对于 `reliability_rating` / `security_rating` 等指标键，SonarQube API 通常将评级编码为数字等级（例如 1 = A，5 = E）。在有助于用户理解时说明该映射含义。
4. **不拉取额外指标** — 除非用户在同一轮明确要求查看更深入的指标，否则不要在本技能内调用 `get_component_measures`。当用户需要更多细节时，告知其下一步操作（见步骤 6）。
5. **细分明细（仅限 CLI 路径）** — 当某项条件包含 `breakdown`（步骤 3 的主 CLI 路径且 CLI 版本足够新）时，在该条件行下方以简短缩进列表的形式呈现与其类别相关的字段（各类别结构见步骤 5）。当缺少 `breakdown` 或处于 MCP 回退路径时，完全跳过此项。

如果质量门禁负载缺失或尚未运行分析，请明确告知用户，切勿编造数值。

### 步骤 5：按类别处理失败条件

未通过的质量门禁很少只是扁平列表——请根据各项失败条件所属的指标类型分别处理。在**主 CLI 路径**下，这几乎零成本：`sonar quality-gate status` 已将每个失败条件的最严重违规项归类到 `breakdown` 中（若旧版 CLI 尚未支持此增强，则完全没有 `breakdown` 字段——将其视为“不可用”，而非错误）。在 **MCP 回退路径**下，工具仅返回 `conditions` 且没有细分明细——请按下述指标键分类，再转交对应技能获取详情。

失败覆盖率条件上的 `breakdown` 示例（CLI 路径）：

```json
{
  "metricKey": "new_coverage",
  "status": "ERROR",
  "errorThreshold": "85",
  "actualValue": "82.5",
  "breakdown": [
    { "file": "src/auth/login.py", "coverage": "42.0" },
    { "file": "src/utils/helpers.py", "coverage": "58.3" }
  ]
}
```

按指标键分组处理：

- **覆盖率（Coverage）**（`coverage`、`new_coverage`、`branch_coverage`、`line_coverage` 等）— 细分明细按覆盖率百分比列出最差的文件。告知用户哪些文件最需要补充测试。如需特定文件的逐行覆盖详情，请转交 **sonar-coverage**。
- **重复代码（Duplications）**（`duplicated_lines_density`、`new_duplicated_lines_density`、`duplicated_blocks` 等）— 细分明细列出最差的文件，每个文件均包含重复代码块数量以及与之重复的对等文件。建议抽取共享辅助函数。如需查看完整的重复代码块，请转交 **sonar-duplication**。
- **问题与安全（Issues & Security）**（`violations`、`bugs`、`code_smells`、`reliability_rating`、`sqale_rating`/`new_maintainability_rating`，以及在足够新的 CLI 上包含 `vulnerabilities`/`security_rating`）— 细分明细本身即具体的失败问题列表（文件、行号、键、规则、消息），通常足以直接着手修复。如需更广泛的筛选（严重级别、状态、其他文件），请转交 **sonar-list-issues**。
- **依赖风险（Dependency risks）**（以 `sca_` 开头的指标键，如 `sca_count_*`、`sca_rating_*`、`sca_severity_*`）— 细分明细是扁平的包名/版本/严重级别/类型列表，**不包含文件位置**：SCA 风险属于项目级别，不绑定至特定文件或行号，反映的是服务器已知的未解决风险。如需对依赖清单重新扫描或查看 CVE 级详情，请转交 **sonar-dependency-risks**。

如果你处于**主 CLI 路径**且只需聚焦单一类别（例如用户明确问“为什么覆盖率没过？”），可重新运行 `sonar quality-gate status` 并加上 `--category <coverage|duplications|issues|dependency-risks>`（取值与上述指标分组一致；是否支持取决于你的 CLI 版本）；`--top <n>` 用于控制每个细分明细返回的条目数。像步骤 3 那样不带 `--category` 时，已经一次性返回了所有类别的细分明细——仅在用户要求时再缩小范围。在 **MCP 回退路径**下没有可重新运行的 CLI 调用：请直接转交上述对应技能。

### 步骤 6：更深入的指标（`get_component_measures`）

如需排查质量门禁**之外**的指标（例如整体覆盖率、行覆盖率、Bug 数量、详细评级），请使用相同的分支/PR 上下文（如适用）调用 **`mcp__sonarqube__get_component_measures`**，并传入所需的 `metricKeys`。仅当工具要求且你已解析出项目键时才传入 **`projectKey`**；否则依赖集成默认值（可从失败的 `metricKey` 出发，或查阅 [SonarQube 指标键](https://docs.sonarsource.com/)文档）。

**如果该工具不可用，回退至 `sonar api`**（此命令*确实*需要已解析的项目键——不同于步骤 3 中会自动从 `sonar-project.properties` 解析的 `sonar quality-gate status`——若步骤 1 未解析出项目键，请询问用户或调用 sonar-list-projects 后停止）：

```bash
sonar api get "/api/measures/component?component=<project-key>&metricKeys=<comma-separated-keys>[&branch=<name>][&pullRequest=<id>]"
```

如果此命令也失败，请展示前文的标准提示——不要继续猜测其他命令。

### 步骤 7：相关技能

仅在需要超出步骤 5 细分明细范围的更深细节时使用：

- **sonar-list-issues** — 按严重级别、状态筛选问题/安全发现，或查看超出已展示前几条之外的更多问题。
- **sonar-coverage** — 查看特定文件的逐行覆盖率详情。
- **sonar-duplication** — 查看特定文件的完整重复代码块。
- **sonar-dependency-risks** — 执行全新的依赖风险扫描或获取更深入的 CVE 详情。
