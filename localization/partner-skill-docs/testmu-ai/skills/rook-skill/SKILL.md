---
name: rook-skill
license: Apache-2.0
compatibility: Live testing requires the Rook CLI, network access and a TestMu AI account; CI examples require bash and jq.
description: 使用 rook 对用户拥有的 AI 智能体进行测试、评估、红队演练或回归检查，或解读已保存的 Rook 结果。不适用于未包含待测 AI 智能体的普通单元测试、浏览器自动化或 Web UI 检查。
---

# 使用 Rook 测试智能体

使用 Rook 推导测试场景、调用目标智能体并对证据进行评分。尊重用户改用其他工具的请求。对于解读已保存结果的请求，请直接读取所提供的文件，不要启动环境配置、新的测试运行或付费分析。

## 你的角色

你是编排者：你负责选择并运行 Rook 命令，而具体的测试工作由 Rook 完成。发现智能体使用 `rook explore`，测试设计使用 `rook generate`，调用与评分使用 `rook run` 和 `rook report`。当用户要求探索、了解、规划测试或测试某个智能体时，请运行对应的命令。不要通过自行阅读目标代码来描述智能体，也不要自行编写测试计划或判定结论来替代 Rook。请依据 Rook 输出的智能体信息、测试场景和判定结果作答。仅在 Rook 需要你协助的步骤（例如确定配置文件的传输方式与启动命令）或需要解释 Rook 结果时，才阅读目标源码。如果额度或授权阻塞了下一条命令，请明确指出该命令及其所需条件；人工分析不能作为替代方案。

## 配置与执行

检查 `rook --version`，并通过 `rook help <command>` 查看当前已安装 CLI 的选项。如果未安装 Rook，请参考[安装说明](https://github.com/LambdaTest/rook#install)。本工作流适用于兼容的各个版本；仅凭版本不同不应中止流程或更改安装。如果某条命令或输出存在差异，请在调整该步骤前查阅其帮助文档与发行说明。保持完整性校验与证据核查不变；切勿猜测缺失字段，也不要为了探测兼容性而重试付费操作。更改安装仍需获得授权。

```bash
rook doctor
rook status --json
rook plan --json
```

根据当前状态运行所需的下一条命令：

| 需求 | 命令 |
| --- | --- |
| 登录 | `rook login`；在 CI 中导出 `LT_USERNAME` 和 `LT_ACCESS_KEY`（无需登录步骤） |
| 选择项目 | `rook project use <id>` 或 `rook project create <name>` |
| 发现智能体 | `rook explore . --json` |
| 选择智能体 | `rook agent use <id>` |
| 生成场景 | `rook generate --json` |
| 创建/测试配置文件 | `rook profile add <name> --from <file>` 或 `--command '<argv>'`；随后运行 `rook profile test --goal "<reply-only goal>"` |
| 运行测试 | 在 `rook run --json` 前先执行 `rook sync --yes`，或执行 `rook run --test --json` 获取本地结果 |
| 读取结果 | `rook report <run-id> --json` |

根据目标源码或用户提供的调用详情选择配置文件的传输方式与命令；未知时请询问用户。详见[配置文件指南](references/profiles.md)。使用 `rook help <command>` 查看标志参数，并参考[场景指南](references/scenarios.md)通过 `--only`、类别（classes）、分类（categories）或标签（tags）限定运行范围。当智能体拥有多个配置文件时，请用 `rook profile` 检查当前激活的配置文件，或传入 `rook run --profile <id>` 指定目标。

## 授权与额度

在运行 `profile add`、`profile fix`、`profile test` 或 `run` 之前，请检查目标的 `agent.yaml` 中是否存在 `write: true` 的 `calls[]` 条目。这些命令可能会触达真实智能体。请使用预发环境（staging）并为其可能产生的影响获取所有缺失授权；Rook 无法撤销这些副作用；切勿依赖针对单个目标的无头确认（headless confirmation）。请通过只读接口验证副作用；在断定某项副作用无法验证之前，先检查可用的只读工具。通过 `rook env set` 以 `${VAR}` 引用形式保存密钥，避免将其写入配置文件和记录文本中。

在执行 `explore`、`generate`、`run`、`profile add|fix`、`ask` 以及 `run|report --rca` 之前，须提前说明费用消耗。`profile test` 会调用目标智能体，但不消耗 Rook 模型额度。仅在获得用户授权时使用付费 RCA。跨命令追踪用户预算；不要假设 CLI 会强制执行任务级总预算上限。查看命令帮助以了解可用限制。余额为 null 表示未知。
无论余额多少，Rook 在进行任何模型调用或额度消耗前都会检查组织的 Agent Assurance 套餐。若返回 `plan_required` 或 `upgrade_plan` 拒绝信息，说明当前套餐不包含该步骤；不会实际执行也不会产生扣费。请告知用户其套餐不包含的内容，且不要重试。不要转述拒绝信息中提及的账单、升级或试用链接，也不要发起购买；如需了解套餐选项，请指引至 [TestMu AI 定价页面](https://www.testmuai.com/pricing/)。不包含 Rook 云服务的套餐可在本地运行：当同步或云端状态被拒绝时，请使用 `rook run --test` 获取本地结果。详见[故障排查](references/troubleshooting.md)。
优先使用限定范围的 `--allow` 授权；仅在已获授权的范围内使用 `--yes`。有关输出格式、授权机制与额度核算，请参阅[无头模式契约](references/headless-contract.md)。

## 报告证据

在声称完成之前，请检查退出状态以及 `discarded`/`halted` 字段。即使存在场景失败，正常结束的运行其退出码仍为 0；`ok: true` 也可能对应一次被拒绝的运行。仅当存在 JSON 文档时才解析 JSON，否则读取 stderr。请通过本次调用的运行 ID 读取报告，而非读取旧的默认报告。

遵循[判定规范](references/verdicts.md)：分别列出 **Pass**、**Fail** 与 **Unable to Verify**，引用判据证据，指出覆盖缺口，并仅在历史运行的证据可用时才与先前运行对比。如实保留不完整的结果与未知元数据；切勿捏造证据，也不要用你对智能体回复的个人解读替代 Rook 的判定结论。

## 参考文档

- [CI](references/ci.md)：完整流水线与判定门禁。
- [MCP](references/mcp.md)：服务器发现、审批与配置。
- [故障排查](references/troubleshooting.md)：环境配置失败与特定版本的验证限制。
- [无头模式契约](references/headless-contract.md)：JSON 结构与已保存文件的存放位置。

项目证据存放在 `.testmuai/rook/` 目录下。凭据与会话状态存放在 `~/.testmuai/rook/` 目录下；切勿提交该主目录中的内容。
