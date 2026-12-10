---
name: n8n-workflow-lifecycle-official
description: 当启动、设计、整理、收尾或上线 n8n 工作流时使用。涵盖视觉排版（便利贴）、阐明“为何如此设计”的描述、节点命名、校验、测试、文件夹/项目管理以及发布流程。触发词包括 create_workflow_from_code、update_workflow、validate_workflow、publish_workflow、archive_workflow、"design"、"lay out"、"organize"、"structure"、"sticky"、"describe this workflow"、"ship"、"deploy"、"publish"、"name this workflow"，或任何文件夹/项目整理请求。
---

# n8n 工作流生命周期

## 六个阶段

1. **规划（PLAN）。** 收集需求、提出澄清问题、检索是否已有现成工作流或子工作流可复用。
2. **构建（BUILD）。** 编写 SDK 代码（配合 subworkflows、node-config、expressions、code-nodes 技能以及下方“可读性”章节）。可将 `validate_node_config` 作为快捷辅助通道用于单节点迭代、调试或小幅修改，直接拿到干净的逐参数报错而无整图噪音（不能替代 VALIDATE 阶段的 `validate_workflow`）。
3. **校验（VALIDATE）。** 运行 `validate_workflow` 并用 `get_workflow_details` 核对连线，随后让用户逐节点核实凭据并补建你无法创建的资源（缺失凭据、未注册实例的文件夹等）。
4. **测试（TEST）。** 结合 `prepare_workflow_pin_data` 运行 `test_workflow`，不断迭代直至输出完全符合意图。
5. **发布（PUBLISH）。** 仅在第 3、4 阶段全部通过后才调用 `publish_workflow`。
6. **交付（HANDOFF）。** 生产交接：如何触发、返回什么、重点监控什么，以及高效运维所需的全部上下文。

跳过任一阶段都会导致工作流看似完工、上线即崩，或压根解决错了问题。最常被跳过的三步：

- **未规划先动手。** 没搞清楚用户说的 X 确切指什么、没查是否已有子工作流、没确认目标文件夹/项目就直接开写。多问一句澄清远比事后推倒重写便宜。
- **用户侧尚未配置完就急着测试。** 用户还没逐节点确认凭据就跑 `test_workflow`，不是打错环境就是吃 401。务必在 VALIDATE 阶段先完成用户侧配置。
- **不测试直接发布。** 校验通过只说明 SDK 格式合法，绝不代表工作流逻辑正确。

## 不可妥协的原则

1. **发布前必须既校验又核查。** 对 SDK 代码运行 `validate_workflow`，并在每次创建/更新后调用 `get_workflow_details` 检查 `connections` 对象。单靠校验会漏掉静默丢失的连线。`validate_node_config` 只是单节点迭代工具，不能替代本步骤。
2. **主动向用户暴露已知限制。** 如果文件夹、MCP 访问或其他平台限制阻碍了请求，明确说明并提出可行路径。切勿偷偷把工作流扔到错误位置，或在未能完全满足需求时谎报成功。
3. **当未自动固定（not-auto-pinned）的下游节点存在副作用时，测试前必须先征求用户同意。** `test_workflow` 会自动固定触发器、带凭据节点与 HTTP Request 节点；其余一切节点（Code、Edit Fields、If、Wait、Execute Command、文件操作、子工作流调用、Data Tables）都会**真实执行**。若其中任意节点会产生用户可见副作用，运行前务必先询问。详见 `references/TESTING.md`。

## 强烈推荐的默认实践

- **发布前务必用 `test_workflow` + `prepare_workflow_pin_data` 测试。** 按触发器类型模拟输入、单独固定节点及副作用边界见 `references/TESTING.md`。仅对自己盯着运行的内部一次性脚本可适当放宽。
- **调用 `create_workflow_from_code` 时始终填写 `description`。** 用 1–2 句话讲清*做什么*以及*为什么*。详见下方“可读性”。

## 仅有校验远远不够

`validate_workflow` 只做 schema 与结构检查：缺失参数、类型错误、引用了不存在的节点。它**查不出**：

- `.add()` 内部误用 `.to()` 的连线陷阱（静默丢线）
- 扇出被塌缩为单条连线
- Merge 输入索引差一位（off-by-one）
- 连了错误输出却忘了设 `onError: 'continueErrorOutput'`
- 语法合法但语义错误的参数（如填错工作表 ID、填错列名）

校验是必要条件，而非充分条件。真正的上线闸门是：

1. `validate_workflow` 通过。
2. `get_workflow_details` 返回的 `connections` 对象与设计意图完全一致。
3. `test_workflow` 在代表性固定数据上产出正确结果。

全部通过后再调用 `publish_workflow`。

完整发布前检查清单见 `references/VALIDATION_CHECKLIST.md`。

## 执行模型

n8n 工作流是**按从左到右、从上到下顺序执行**的。画布上看起来并行的分支（从同一节点扇出到多个下游）实际上是逐条依次执行的，执行顺序由目标节点在画布上的 Y 坐标决定，系统不会自动并发。

实际影响：

- 扇出到三个慢 HTTP 请求会串行跑完，总延迟是三者之和，而非最大值。
- 所谓“并行”分支按执行顺序共享工作流状态，下游看到的是最后执行的那条分支留下的结果。
- 如需真正并发，请通过 `Execute Workflow` 搭配 `mode: 'each'` 与 `waitForSubWorkflow: false` 派发子工作流。详见 `n8n-loops-official` 与 `n8n-subworkflows-official`。

这是平台底层行为，而非 SDK 特性。切勿假设扇出分支会并行执行。

## 命名规范

糟糕的命名会利滚利：六个月后找不到的工作流，就会被人重新造一遍轮子。

完整规范（动宾结构、大小写、前缀）请阅读 `references/NAMING_CONVENTIONS.md`。精简版如下：

- **工作流：** 动词开头、范围明确。写 `Send weekly customer report`，不要写 `Customer report sender`。
- **节点：** 描述它在本工作流中*做什么*，而非节点类型。写 `Fetch active customers`，不要写 `Postgres1`。
- **子工作流：** 朴素直白的名称（`Parse RFC2822 date`），用标签（`subworkflow`、领域标签、`tool`）而非名称前缀承载分类，方便 `search_workflows({ tags })` 过滤。详见 `n8n-subworkflows-official` 的 `references/NAMING_AND_DISCOVERY.md`。
- **标签（Tags）：** AI 侧的核心发现机制（n8n 2.27.0+）。MCP 支持列出（`list_workflow_tags`）、过滤（`search_workflows({ tags })`）和绑定/解绑（`update_workflow` 的 `addTags`/`removeTags`，未知名称自动创建）。使用小写，每个工作流配 2–4 个标签。详见 `references/NAMING_CONVENTIONS.md`。

## 可读性：描述、节点组、便利贴与项目约定

四个抓手共同承担可读性职责：节点数达到 7 个方框起启用分组，其余三项从约 5 个节点起即可引入：

- **工作流 `description`：记录“为什么”，保留对话中产生的上下文。** 两句话写清功能与存在意义；最关键的是把对话里促成设计决策的背景写进去（驱动设计的约束条件、为何选此方案而非替代方案、用户的真实诉求），否则会话结束这些上下文就会永久消失。
- **节点组（Node groups）：唯一正规的分组手段。** 为每个逻辑步骤套上命名框（`Validate input`、`Enrich order`、`Notify`）。仅作视觉组织，成员依然内联运行（复用与隔离请用子工作流）。**在创建或编辑任何节点组之前，以及每当保存报告组异常之后，务必阅读 `references/NODE_GROUPS.md`。** 需提前牢记的三条铁律：
    - **何时分组：** 折叠所有组后若顶层仍超过 **7 个方框**，通常整理为 3–5 个组。方框计数包括触发器、每个节点组以及每个未分组节点；子节点与便利贴不计入。
    - **每个组必须是连通、不含触发器、且每个方向最多只有一个对外接口成员的区块**，且 Agent 的子节点必须全部在组内或全部在组外。成员列表使用节点**名称**，而非 ID。
    - **非法组操作会被静默跳过而非致命报错**，且不相关的编辑也可能悄悄删掉已有合法节点组，表面上保存依然显示成功。唯一例外是描述超过 145 个字符——这会导致整个 `update_workflow` 调用被拒绝。每次创建和更新后都必须检查返回的组字段，先修复再汇报完成。
- **便利贴（Sticky notes）：用于注释，绝不用于分组。** 分组交给节点组（见上）。便利贴用来写节点组名称放不下的内容：醒目提醒、TODO、风险警告。**放置任何便利贴前请先阅读 `references/STICKY_NOTES.md`。**
    - **创建时务必锚定节点。** `sticky(content, [nodes], { color })` 会在自动布局后依据所包节点推导方框位置。手填坐标是在瞎猜尚未存在的画布；两者皆省更糟——兜底逻辑会把便利贴放在整图正下方且只避让其他便利贴、不避让节点。如果连注释针对哪些节点都说不出，这张便利贴就不该出现在画布上。
    - **三种角色决定锚定集合。** **阶段区（stage zone）**锚定该阶段的全部节点；**警示卡（callout）**锚定其所提醒的单个节点；灰色**标题条（title band）**锚定整条流程，仅用于刻意不分组的画布，极少使用。
    - **规模阈值：** 约 5 个节点以下不放便利贴；5 至 7 个方框时每阶段一个区域；超过 7 个时改用节点组通过其描述完成分区与文档化，且绝不要把便利贴锚定到已分组节点上——已分组节点的坐标是折叠态芯片位置，便利贴在展开时会盖住组、折叠时又对不上号。
    - **阶段区需要推导框未预留的额外空间。** 单行区显式声明 `height: 272`，分支扇出声明 `464`（含 Message an Agent v2+ 时加 32）；切勿声明 width。待**画布定稿后**，用一次批量 `update_workflow` 统一加宽所有区域：`x = min(node.x) - 56`，`width = span + 112`。该值直接由节点坐标算出，重复执行无害，但应作为收尾步骤而非每次编辑都跑。
    - **`update_workflow` 没有专属 sticky 操作。** 在其中需使用 `addNode` 添加 `n8n-nodes-base.stickyNote`，在 `parameters` 中填 `content`、`width`、`height`、`color`；省略 `position` 会默认落到 `[0, 0]`。
    - **内容与配色：** `### Title` 点明主旨外加一句简短说明。仅顶部 64px 不会与节点重叠，切勿为了塞更多文字而拉高便利贴；长段说明应放入节点 `notes` 或工作流 `description`。`color` 1–7 代表语义：绿表示创建或涉及人工、红表示破坏性或不可逆操作、蓝表示路由与转换、灰表示文档说明；用户偏好与同项目临近工作流的风格优先级更高。
- **节点 `notes` 用于说明非显而易见的配置。** 解释*为何*存在某项变通方案，或某个 Code 节点在做什么。显而易见的节点无需废话。

另有两条补充要点：

- **先对齐现有项目惯例，再引入自己的风格。** 用 `search_workflows` + `get_workflow_details` 快速浏览同项目临近工作流，沿用其便利贴配色、命名与描述风格。
- **自动布局只在创建时运行，更新时从不运行。** `create_workflow_from_code` 会为所有未显式提供 `position` 的节点自动排布，因此请全部省略坐标交给引擎排版；只给部分节点设坐标是大忌——引擎会保留你设的坐标并把其余节点排在周围，极易造成节点重叠。`update_workflow` 完全不执行布局，新加节点会精确停在你指定的坐标处。

## 文件夹管理

在已注册实例上，MCP 支持完整的文件夹创建与整理：`create_folder`、`update_folder`（重命名/移动）、`move_workflows_to_folder`，以及 `create_workflow_from_code` 的 `folderId` 创建即归档参数；`search_folders` 可将文件夹名解析为 ID。

如果用户指定了尚不存在的文件夹，直接创建它，切勿建在根目录然后谎称完成。如果工具列表里没有文件夹相关工具，说明实例尚未注册——此时 UI 里也同样被禁用，请指引用户在 Settings 中免费注册，而非尝试手动建文件夹。目前尚无删除文件夹的 MCP 工具，项目本身也是只读的。

完整规程请阅读 `references/FOLDER_LIMITATIONS.md`。

## 单工作流 MCP 访问权限

每个工作流都有 `availableInMCP` 开关，默认值取决于创建方式：

- **通过 MCP 创建的工作流**（`create_workflow_from_code`）默认**开启 MCP 访问**，无需手动切换，立即能被 `search_workflows` 检索并操作。
- **在 n8n UI 中手动创建的工作流**可能默认关闭。在用户打开该开关前，它对你完全不可见。

最常见的踩坑场景：**用户在 UI 里手工建了一个工作流，现在让你检查或修改，但你根本搜不到它。** 在怀疑它不存在或查错项目之前，先请用户确认该工作流的 MCP 访问开关已开启。

关于通过 MCP 调用子工作流：调用方可以将其作为代码级子工作流正常引用，无需开启开关；但要作为 MCP 暴露的*工具*调用时必须开启该开关（MCP 创建的子工作流默认开启）。

分场景指南与面向用户的提示文案见 `references/MCP_ACCESS_PER_WORKFLOW.md`。

## 用户侧配置（第 3 阶段组成部分）

有些操作你无权代劳、必须由用户在测试前完成，否则测试会连错凭据、找不到文件夹或吃 401。在 VALIDATE 阶段结束、进入 TEST 之前，向用户列出精简待办：

- **逐节点核对凭据。** `newCredential('Label')` 只是表象标签；n8n 会自动绑定同类型最近编辑的凭据，当用户拥有多个同类凭据（如生产与测试 Gmail、两把 API 密钥）时会静默选错。请明确告知用户：“请打开每个使用凭据的节点，确认选中的是正确的凭据。”详见 `n8n-credentials-and-security-official` 不可妥协原则 #2。
- **创建缺失凭据。** 若用户在对话里粘贴了密钥，或工作流需要尚未配置的账号，请指明精确凭据*类型*，由用户在 UI 中创建。
- **注册以启用文件夹（仅当缺少文件夹工具时）。** 文件夹工具依赖已注册实例；若工具缺失，需先由用户在 Settings 免费注册，否则由你直接处理文件夹。详见 `references/FOLDER_LIMITATIONS.md`。
- **为用户 UI 创建的工作流打开 MCP 访问开关。** 你经由 MCP 创建的工作流默认已开启；只有当测试依赖某个 UI 手建工作流被 MCP 调用时才需要用户手动开启。详见 `references/MCP_ACCESS_PER_WORKFLOW.md`。

在这些事项确认完成前，不要进入 TEST 阶段。

## 生产交付（第 6 阶段）

`publish_workflow` 且测试干净通过后，工作流在技术上已经上线，但用户仍需要足够清晰的运维说明才能在生产中真正*用起来*。像顾问向客户正式交接一样，提供简短、结构化且面向实际运维的交付清单：

应包含以下要点：

- **触发方式。** Webhook URL（发布后现已生效）、定时周期与时区、手动触发按钮、子工作流调用方式等。若是 Webhook，直接把 URL 交给用户。
- **返回内容 / 数据去向。** 一句话说清，例如“将新行写入 `customers` 表”、“向调用方返回 JSON”、“推送至值班 Slack 频道”。
- **真实调用示例。** 例如“使用 `curl -X POST <url> -d '{...}'` 调用 Webhook”、“在 UI 点击手动触发”或“将于每日 09:00 UTC 首次定时运行”。
- **关注与监控项。** 会触发告警或报错的失败模式、上游服务的频率上限，以及出故障时第一时间该看哪里（Executions 标签页、错误工作流、审计日志等）。
- **MCP 访问状态。** 若由你通过 MCP 创建，说明当前已开启 MCP 访问，如需收紧可在 Settings 中关闭；若由用户手工在 UI 搭建，提醒如需供其他 Agent 调用须手动开启。
- **用户侧遗留待办。** 对话中曾粘贴过的令牌轮换、无法代劳的后续配置、便利贴中记录的已知 TODO。

保持精炼：半打要点即可，不要写长篇大论，让用户无需再追问“好了，接下来怎么用？”

## 参考文件

| 文件 | 何时阅读 |
|---|---|
| `references/NAMING_CONVENTIONS.md` | 为新工作流、子工作流或节点命名时 |
| `references/NODE_GROUPS.md` | **创建或编辑任何节点组之前**，或保存后报告组被跳过/移除时 |
| `references/STICKY_NOTES.md` | 准备通过任一工具添加、移动或调整便利贴大小时 |
| `references/FOLDER_LIMITATIONS.md` | 用户提到文件夹、项目结构或希望归类工作流时 |
| `references/MCP_ACCESS_PER_WORKFLOW.md` | 构建将由你或其他智能体通过 MCP 调用的工作流时 |
| `references/VALIDATION_CHECKLIST.md` | 刚完成工作流、即将调用 `publish_workflow` 时 |
| `references/REVIEW_CHECKLIST.md` | 审查或审计任意已有工作流时（按严重级别分层，区别于发布前校验清单） |
| `references/TESTING.md` | 准备运行 `test_workflow` 或 `execute_workflow`、模拟触发输入与副作用规程时 |

## 反模式

| 反模式 | 会导致什么问题 | 正确做法 |
|---|---|---|
| 不做校验直接调用 `publish_workflow` | 坏掉的工作流直接进入生产 | 先校验、核对连线，再测试 |
| 目标文件夹不存在就直接把工作流建在根目录 | 工作流散落难找，用户还得手动拖拽 | 构建*之前*先说明限制或先建文件夹 |
| 保留泛泛节点名（`HTTP Request1`、`Set2`） | 一个月后没人看得懂工作流 | 重命名为准确描述该步动作的名称 |
| 调用 `create_workflow_from_code` 时不写 `description` | 搜索不可见，后续维护者缺失上下文 | 始终写 1–2 句有信息量的描述 |
| 对自己经由 MCP 创建的工作流还让用户去打开 MCP 开关 | 浪费用户时间，MCP 创建的工作流默认已开启 | 仅针对 UI 手建工作流或用户想*撤销*权限时提及该开关 |
| 未经询问就在存在真实副作用的未固定下游上运行 `test_workflow` | 真实写入 Data Table、触发真实子工作流副作用、真实执行 Execute Command（系统只自动固定触发器、带凭据节点与 HTTP） | 运行前先询问，详见 `references/TESTING.md` |
| 顶层超过 7 个方框的画布不建节点组 | 阅读者不得不逐个点开节点找逻辑 | 按逻辑步骤建节点组，详见 `references/NODE_GROUPS.md` |
| 不检查组字段（创建时的 `skippedGroups`；更新时的 `skippedOperations` / `removedGroups`）就宣称保存完成 | 组操作被静默跳过，或无关编辑删掉了已有组，表面却看似保存成功 | 每次调用后必查并修复，详见 `references/NODE_GROUPS.md` |
| 用便利贴假装分组，或花花绿绿贴满各种颜色 | 分组应由节点组承担，乱用颜色沦为视觉噪音 | 用节点组分组；便利贴专用于注释，同类同色 |
| 在 `create_workflow_from_code` 中手写便利贴坐标 | 坐标在自动布局前就写死了，最终漂移到远离目标节点的位置 | 传入节点数组 `sticky(content, [nodes])` 由引擎推导，详见 `references/STICKY_NOTES.md` |
| `description: "Sends Slack."` | 纯废话，看一眼触发器和 Slack 节点就知道 | 写清*为什么*及对话上下文：“每周向创始人发送汇总，替代之前经常被遗漏的手工周报。” |
| 按“会并发执行”的假设设计扇出分支 | n8n 按 Y 坐标从上到下顺序执行扇出分支，总耗时是各分支之和而非最大值 | 需要真并发时，用 `Execute Workflow` 配 `mode: 'each'` + `waitForSubWorkflow: false`（见 `n8n-subworkflows-official` 的 “Fire-and-forget parallelization”） |
