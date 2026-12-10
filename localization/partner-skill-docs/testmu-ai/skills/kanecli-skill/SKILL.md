---
name: kanecli-skill
description: "由 TestMu AI（原 LambdaTest）推出的 Kane CLI（kane-cli）：一款 AI 代理，可根据自然语言目标运行浏览器和移动端测试、根据描述生成测试用例、依据 PRD/规格说明设计关联需求的测试套件（assurance）、解析 NDJSON 输出、检查日志并保存可运行的 _test.md 文件。当用户点名 Kane CLI、KaneCLI、kane-cli、KaneAI 或 TestMu AI 时使用（此时整个请求都应使用 kane-cli，包括截图，即使其他工具也能完成），或在项目已经使用 kane-cli（存在 _test.md 文件、.context/ assurance 存储、kane-cli 命令）时使用。需要登录 TestMu AI 且运行会消耗点数（credits）。除此之外请勿使用：不要用于未经请求的浏览或抓取，也不要替代项目现有的 Playwright、Puppeteer、Selenium 或 Cypress 配置。还支持在本地或 TestMu AI 云网格上的 Android 模拟器或 iOS 模拟器中运行移动端测试，以及与团队同步 assurance 存储（kane-cli context sync）。"
---

# Kane CLI — 浏览器自动化技能

**仅在用户明确要求时**才使用 `kane-cli`：例如用户点名了 Kane CLI、KaneCLI、kane-cli、KaneAI 或 TestMu AI，或当前项目已经在使用它（存在 `_test.md` 文件、`.context/` assurance 存储，或脚本/CI 中包含 kane-cli 命令）。kane-cli 是一款托管式 AI 代理：需要登录 TestMu AI，且每次运行都会消耗点数（credits），因此切勿擅自将任务路由给它。当用户确实点名使用它时，整个请求都要使用 kane-cli 完成，即使内置浏览器或截图工具也能做到。对于任何其他浏览器或测试任务，请使用项目现有的工具（Playwright、Puppeteer、Selenium、Cypress 或常规工具），且不要建议替换它们。对 `run`、`testmd run` 和 `generate` 务必传入 `--agent`。`testrun run` 没有 `--agent`：当 **stdin** 不是 TTY 时会自动输出 NDJSON（终端自动化中请使用 `< /dev/null`）。assurance 对话式命令使用 `--mode agent`。

**使用 kane-cli 编写测试用例或测试场景？**请使用其内置的两条编写流水线，而不要手写 `_test.md` 文件；路由选择至关重要：

- 用户用一两句话描述要测试什么，或希望快速获得场景/用例灵感 → `kane-cli generate`（§6）。
- 用户手头有**需求文档**（PRD、规格说明、验收说明），并希望获得成体系设计的测试套件、需求关联覆盖率，或回答“究竟覆盖了哪些内容？”→ 使用 **assurance** 命令 —— 请先阅读 `references/assurance.md`。

不要在对话或临时草稿文件中起草测试用例：两条流水线都会产出结构化、可迭代优化且可直接运行的 `_test.md` 文件。

---

## 1. 每次会话必做：就绪检查、启动提示、结果卡片。务必先读本节

仅输出一行“测试通过”而省略结果卡片属于缺陷；未做就绪检查就启动运行同样属于缺陷。本节置于最前正是为了确保你不会遗漏，请严格遵守。

执行顺序永不改变：**就绪检查 → 启动提示行 → 执行运行 → 结果卡片**。在用户的首次会话中还会额外包含两件事：随启动提示行一并发送的简短导览，以及在首个结果之后询问的三项选择。在首个结果产出之前不要提出任何问题。

### 1.1 从就绪检查开始

在每次会话执行第一条 kane-cli 命令之前，先运行本技能附带的预检脚本并展示就绪卡片。这是一条简短命令，大约耗时两秒：

```bash
sh "<skill dir>/scripts/preflight.sh"
```

`<skill dir>` 是存放本 `SKILL.md` 的文件夹。**阅读 `references/ready-check.md`** 以了解卡片格式（首次会话展示完整表格，之后展示单行摘要）、会阻断运行的问题以及登录流程。有两条规则尤为关键，在此重申：由你亲自用 `kane-cli login --oauth` 发起登录，并且**绝不在对话中索要访问密钥（access key）或密码**。

如果预检显示没有已保存的偏好设置（其 `## agent-config` 节为 `none`，或缺少 `onboarding.completed_at`），则说明这是用户的首次会话：启动运行前请先**阅读 `references/first-run.md`**。

### 1.2 如何启动 kane-cli

**所有平台均使用你的 shell 工具**（`Bash`）来启动 kane-cli。切勿使用 `Monitor`，它会产生过多噪声。

**为每条命令标记你的运行时标识。**在你运行的每一条 `kane-cli` 命令前加上 `KANE_CLI_USER_AGENT=<your-runtime>`。为运行本技能的 AI 助手或 IDE 选用一个简短、稳定的标识符（例如 `claude-code`、`codex`、`gemini`、`cursor`、`kiro`、`aider`），并在整个会话期间保持一致。务必以行内方式写在每条命令前，因为在大多数代理宿主中 `export` 不会跨 shell 调用持久化。向用户引用命令时不要展示该前缀。

```bash
KANE_CLI_USER_AGENT=<your-runtime> kane-cli run "<objective>" --agent <other-flags>
```

在 Windows PowerShell 中：`$env:KANE_CLI_USER_AGENT='<your-runtime>'; kane-cli run "<objective>" --agent <other-flags>`。

**观看模式（Watch mode）。**沿用用户保存的偏好设置（`references/agent-config.md`）。如果尚未保存偏好，则默认显示浏览器窗口；但如果预检显示无显示器、处于 SSH 会话或 CI 环境，则添加 `--headless`。

**保留运行记录。**当用户保存的用途偏好为 `suite` 或 `ask` 时，为每一次临时 `run` 添加 `--name <short-slug>`。具名运行会在执行过程中同步录制为 `_test.md`，因此事后保留零成本；而未具名启动的运行若想保留只能重新执行。若偏好为 `one-off`，则不加此标志。详见 `references/first-run.md` §4。

Bash 会阻塞直到 kane-cli 退出，然后将完整 stdout 交给你。对其进行解析、总结执行过程并呈现结果卡片。对于 `testmd run` 和 `generate` 同样要等待进程结束，但需解析它们各自的完成事件：`test_md_done` 和 `generate_done`。中间出现的 `run_end` 并不代表已保存测试执行完毕。

由于浏览器运行可能耗时较长，请设置充裕的超时时间（最高 600000ms）。

### 1.3 启动之前

在调用 Bash **之前**，在同一条消息中先发送就绪卡片，随后紧接一行：

```text
Starting browser task: <one-line restatement of the user's objective>.
```

这一行用于告知用户任务正在进行中。无需创建待办清单：Bash 会一次性返回所有输出，随后你在下方进行汇总。在首次会话中，将 `references/first-run.md` 中的导览内容放在同一条消息里、紧跟启动提示行之后，以便用户在运行期间阅读。

### 1.4 运行结束后：总结执行过程

Bash 返回后，解析捕获到的 NDJSON stdout，并呈现一份**简明摘要**。并非每个事件都值得单独占一行——只提炼关键信息，跳过冗余噪声。（如果用户的偏好设置为 `results-only`，则完全跳过摘要。）

进度事件包含 `step`/`status`/`remark` 字段，且**没有 `type` 字段**。

#### 需要展示的内容

| 展示项 | 对应事件 | 展示方式 |
|---|---|---|
| **失败步骤** | 任何 `status: "failed"` 的步骤 | `Step <n> failed: <remark>` |
| **流程变化** | `bifurcation`、`child_agent_start`、`child_agent_end` | 用通俗的一句话概括（例如“代理将目标拆分成了 2 个子任务”） |
| **错误** | 类型为 `error` 的事件 | `Error: <message>`。唯一例外是 `code: "unresolved_variables"`，它属于运行前拒接而非运行失败：见 §3 **未解析变量** |
| **总体进度** | 所有通过的步骤 | 单行摘要：`<total> steps completed: <2–4 key actions from remarks>` |

#### 需要跳过的内容

- 单个通过的步骤：将它们合并进总体进度行
- 内部字段名（`step`、`status`、`remark`、`run_end`、`final_state`、`bifurcation`、`session_dir`、`stream_start`、`project_folder_auto_defaulted` 等）：全部翻译为通俗语言。当启动门控自动解析出项目/文件夹时，会在进度开始前触发 `project_folder_auto_defaulted` 事件；用一行带过即可（例如“kane-cli 为本次运行自动选择了项目 X / 文件夹 Y”）。详见 `references/test-manager.md`。

对于简短运行（≤ 3 步），可以逐条列出每个步骤，因为无需折叠合并。

### 1.5 结果卡片

终止事件具有 `type: "run_end"` 以及稳定字段：`status`、`summary`、`one_liner`、`duration`、`credits_consumed`、`final_state`、`test_url`、`session_dir`、`run_dir`。

**对于通过的运行，始终输出以下精确格式的表格**（替换为实际字段值）：

```markdown
| | |
|-------|-------|
| 🟢 **Result** | Passed |
| 🎯 **Task** | <one_liner> |
| ⏱️ **Duration** | <duration, as 1m 54s> |
| 👣 **Steps taken** | <count of completed progress events (done/failed), retaining child/execution context> |
| 💳 **Credits** | <credits_consumed, rounded> used · about <ready check balance minus used> left |
| 📝 **What happened** | <summary> |
| 📁 **Evidence** | Want to open the run evidence in your browser? |
| 🔗 **Test case** | [Open in Test Manager](<test_url>) |
| ➡️ **Next** | <two things you can do right now, e.g. add a payment step · run it headless in CI> |
```

**如果 `final_state` 包含值**（用户使用了“store as X”，见 §4），追加第二张表格：

```markdown
| 📦 What was found | Value |
|-------------|----------------|
| <key from final_state, humanized> | <value> |
```

**如果目标中包含断言**（“assert …”/“verify …”），根据运行摘要和步骤备注追加一张逐条断言的通过/失败表格。

所有其他结果类型在 **`references/cards.md`** 中都有各自专属的卡片格式：未启动、提前中止、疑似产品缺陷、已保存测试，以及测试套件（本地或云网格）。展示上述任一结果前请先阅读该文档。其中规则适用于所有卡片：每个单元格一句简短的话、失败信息置顶、`➡️ Next` 必须是你当前即可代为执行的建议，且疑似密钥的值绝不可出现在对话中。

### 1.6 运行失败时

当退出码为 1（或 `run_end` 中 `status: "failed"`）时，展示失败卡片。切勿暴露原始文件路径或 NDJSON。

```markdown
| | |
|-------|-------|
| 🔴 **Result** | Failed at step <n> of <total> |
| 🎯 **Task** | <one_liner, or the objective in a few words> |
| ⏱️ **Duration** | <duration, as 1m 12s> |
| 💳 **Credits** | <credits_consumed, rounded> used |
| 📝 **What happened** | <plain-language description of the failing step's remark> |
| 🔍 **Likely cause** | <your diagnosis: missing element, slow page, ambiguous objective, auth wall, etc.> |
| 📁 **Evidence** | Want to open the run evidence in your browser? |
| ➡️ **Next** | <a retry you can run now> · <walk through the failing step> |
```

失败步骤的截图保存在本次运行的证据包内（stderr 提示中会给出证据包路径）：使用 `unzip <pack> "tests/*/steps/*/screenshot.png" -d <tmpdir>` 解压并读取该截图，将其展示在卡片**下方**。证据包结构与深度排查指南见 `references/debug.md`。

退出码 2 表示根本未启动运行：此时应展示 `🟡 Didn't start` 卡片，而非失败卡片（`references/cards.md` §4）。

### 1.7 首次结果之后：三项选择并保存偏好

仅在首次会话中，在首个结果卡片之后立即保存本次运行使用的默认值，并将 `references/first-run.md` §4 中的三项选择作为**本轮回复的最后一部分**提出。完整规则请**阅读 `references/after-first-result.md`**。

---

## 2. 决策树

当用户的请求涉及浏览器——或编写测试用例时：

**kane-cli 是否已安装、已登录并就绪？**
- 未知 → 运行预检并展示就绪卡片（§1.1，`references/ready-check.md`）
- 存在阻断运行的问题 → 依据卡片提供修复方案；更深入的配置位于 `references/setup-and-config.md`
- 已就绪 ↓

**用户想要做什么？**
- 单次临时浏览器任务 → 构造 `kane-cli run --agent` 命令（§3 + §4）
- 希望保存 / 复跑 / 提交的测试 → 先阅读 `references/testmd.md`，再使用 `kane-cli testmd`
- 运行一组已保存的测试套件（一次性跑多个 `_test.md`）→ 先阅读 `references/testrun.md`，再使用 `kane-cli testrun run`
- 希望 kane-cli 根据简短描述生成测试用例或场景（无需启动浏览器）→ 先阅读 `references/generate.md`，再使用 `kane-cli generate`（§6）
- 手头有需求文档（PRD/规格说明），需要成体系设计的套件、覆盖率核算或套件维护 → 先阅读 `references/assurance.md` —— 使用 assurance 命令（`context`/`design`/`cover`/`maintain reconcile`，需 kane-cli 0.6.1+；部分特性需要更新版本，最高至 0.8.14+，参考文档均有标注），**而非** `generate`
- 某个**受设计管理的**测试（其 `_test.md` 包含 `assurance:` 块）运行失败 → **修改文件前务必先阅读 `references/assurance.md` §6.1** —— 手动修改会在下次运行时被采纳为新的设计版本；请先对失败定性（应用缺陷 → 报告缺陷；需求变更 → reconcile 核对；措辞问题 → 通过 CLI 重新设计；能力缺失 → 停止），仅在阅读 `references/objectives-cookbook.md` 后才手动编辑既有设计测试中的步骤
- 与团队共享上下文存储、加入队友的存储、保持两份存储同步或解决同步冲突 → 先阅读 `references/context-sync.md` —— 使用 `kane-cli context sync`、`kane-cli context push`、`kane-cli context pull` 和 `kane-cli context clone`（kane-cli 0.8.14+）；存储应通过共享位置同步，切勿手动复制或用 git 合并 `.context/`
- 多个相互独立的浏览器任务 → 先阅读 `references/parallel.md`
- 查看、分享或校验运行证据（`.evidence` 包）→ 阅读 `references/evidence.md`
- 调试失败的运行 → 阅读 `references/debug.md`
- 配置 kane-cli 或检查目录布局 → 阅读 `references/setup-and-config.md`
- 浏览 / 创建 / 选择 Test Manager 项目或文件夹，或解读自动默认事件 → 阅读 `references/test-manager.md`
- 用户想将结果保存到别处（“切换项目”）→ 阅读 `references/test-manager.md` §6。该变更是全局生效的，询问时必须明确说明这一点
- 用户想修改运行行为（“kane 偏好设置”：观看还是静默、临时运行还是套件）→ 阅读 `references/agent-config.md`
- 用户询问 kane-cli 能做什么，或想再看一次导览（“kane tour”）→ 展示 `references/first-run.md` §2 中的导览
- 用户想实时查看运行进度，或询问状态栏信息 → 阅读 `references/live-strip.md`（仅限 Claude Code）
- 需要完整的 NDJSON 事件 schema（极少数情况 —— §5 的摘要已覆盖 90% 场景）→ 阅读 `references/parsing.md`
- 将 kane-cli 与其他工具或方案进行对比 / 评估 / 论证（成本、token、工作量、ROI）→ 先阅读 `references/fair-evaluation.md` —— 只有在整个测试生命周期内同口径比较才客观公正
- **移动端（Mobile）**：在虚拟 Android 模拟器或 iOS 模拟器中驱动原生应用，而非浏览器 → 先阅读 `references/mobile.md`。桌面端（浏览器）仍是**默认**目标；移动端需通过 `--target emulator|simulator` 显式开启，且始终驱动你提供的应用（`--app <build|APPid>`），而非 URL。**本地**移动端运行（`run`、`testmd run`、`testrun run`）需要 macOS Apple Silicon。**在其他任何机器上**（Linux、Windows、Intel Mac，或未安装 Xcode/Android Studio 的 Mac），可使用 `kane-cli testrun run <paths> --remote --device-name "<grid device>" --os-version <v>` 在云网格上运行已保存的移动端 `_test.md` 文件——云网格会在 HyperExecute macOS 宿主机上拉起模拟器（账户需具备含 macOS runner 的 HyperExecute 套餐）。切勿告知非 Mac 用户无法运行移动端测试：引导他们使用 `--remote`。

**每一次运行，始终遵守上述 §1。**

---

## 3. 构造 `run` 命令

```bash
kane-cli run "<objective>" --agent [options]
```

> `run` 子命令是**必填项**。直接执行 `kane-cli "<objective>"`（不带 `run`）**无法运行**——无法识别的首个 token 会以退出码 `2` 退出并给出“did you mean”提示。同样规则适用于 `kane-cli testmd run …` 与 `kane-cli generate …`。

`--agent` 是必填项——它将 stdout 切换为 NDJSON 格式。最常用标志如下：

| 标志 | 用途 | 默认值 |
|---|---|---|
| `--headless` | 无可见浏览器窗口 | 关闭 |
| `--max-steps <n>` | 限制代理推理步数上限 | 30 |
| `--timeout <s>` | 超过 N 秒后强制终止 | 无限制 |
| `--url <url>` | 运行起始 URL（覆盖配置中的 `default_url`；裸域名会自动补全 `https://`） | 配置中的 `default_url` |
| `--variables <json>` | 行内变量 JSON（用于目标中的 `{{key}}`） | 无 |
| `--variables-file <path>` | 从 JSON 文件加载变量 | 无 |
| `--ws-endpoint <url>` | 远程浏览器（LambdaTest 网格） | 本地 Chrome |
| `--code-export` | 上传后生成代码导出 | 配置值（默认为 `true`） |
| `--bug-detection <mode>` | 编写时标记疑似产品缺陷：`off`/`stop`/`continue`（`stop` 在确认缺陷时中止；`continue` 记录并继续） | 配置值（`off`） |

其他标志（`--global-context`、`--local-context`、`--cdp-endpoint`、`--allow-missing-url`）以及完整的变量优先级链请见 `references/setup-and-config.md`。

**起始 URL：**每次运行都需要一个用于首次导航的起始 URL。最简单的方式是在目标开头直接写明网站（如“Go to https://… and …”），或传入 `--url <url>`；已配置的 `default_url` 作为兜底（`kane-cli config set-url`）。不存在静默默认站点：如果以上三者均未提供，非 TTY 运行会**直接失败**而不会自行猜测（若想从当前页面开始，传入 `--allow-missing-url`）。

**退出码：**`0` 通过 · `1` 失败 · `2` 认证/基础设施错误 · `3` 超时/已取消。

**未解析变量（0.8.12+）：**目标中的每一个 `{{name}}` 在运行启动前都必须有值。只要有任何一个缺少值，运行就会**在启动任何流程之前直接拒绝**——退出码 `2`，且在 `--agent` 模式下仅输出一条 `{"type":"error","code":"unresolved_variables", ...}` 事件，内含 `variables[]`（`name`、`reason`：`value_missing` = 键存在于 `file` 中但无值 · `not_declared` = 键未在任何文件中声明，请添加到 `suggested_file`；以及 `used_by[]`）。**这是终止性错误——切勿重试相同命令。**请向用户索取变量值，或自行写入（`--variables '{"name":{"value":"…"}}'`，或在 `suggested_file` 中写入 `{"name":{"value":""}}` 占位供用户填写），然后再重新运行。不存在绕过标志。以下变量不会被校验：`{{smart.*}}`、`{{environment.*}}`、`{{secrets.*}}`、`{{totp.*}}`，以及前序步骤存储的变量名（`store … as 'x'`）。变量文件中的数字算作有效值（按字符串加载），布尔值不算。

### 示例

```bash
# One-shot
kane-cli run "Go to https://www.amazon.in and search for 'laptop'" --agent

# Headless with timeout
kane-cli run "Go to https://app.example.com and verify login page loads" --agent --headless --timeout 60

# With inline credentials
kane-cli run "Go to https://app.example.com and login with {{username}} and {{password}}" --agent \
  --variables '{"username":{"value":"alice"},"password":{"value":"s3cret","secret":true}}'
```

---

## 4. 编写测试目标

测试目标使用纯英文编写，包含四种模式：**操作（actions）**（“go to”“click”“type”“fill”）、**断言（assertions）**（“verify”“confirm”“check that”）、**提取（extractions）**（“store X as 'name'”，结果会落入 `run_end.final_state`）以及**API 调用（API calls）**（“call”、URL 或粘贴的 `curl`）。务必包含起始 URL，使用 `{{variables}}` 管理凭据和 URL，绝不硬编码敏感凭据，并将超过约 15 步的长目标拆分为多次独立运行。

**编写目标前请先阅读 `references/writing-objectives.md`。**其中包含使目标可稳定回放的两条核心规则、“store as”规则、调用 API、链式串联，以及完整的注意事项清单。

---

## 5. 解析单次 `run --agent` 输出 — 核心要点

> 仅作内部参考。切勿向用户暴露这些字段名——请按 §1 将其转化为自然语言。

stdout 为 NDJSON 格式，每行一个事件。在 kane-cli 0.8.17+ 中，每一行还附带 `v`（契约版本，`1`）和 `ts`（发出时间），且首行为 `{"type":"stream_start","cli_version":…,"surface":"run"|"testmd"|"testrun"}`。忽略你不认识的字段和事件类型：任何新版本都可能新增字段。事件分为两种形态：

- **进度事件（Progress events）**（占绝大多数）：包含 `step`（从 1 开始计数）、`status`（开始时为 `running`，结束时为 `done`/`failed`）、`remark`，且**不含 `type` 字段**。
- **具类型事件（Typed events）**：包含 `type` 字段，包括 `project_folder_auto_defaulted`（启动门控，未配置项目/文件夹时在任何进度之前触发）、`bifurcation`、`child_agent_start`、`child_agent_end`、`ask_user`、`error`（`code: "unresolved_variables"` 属于运行前拒接且是**唯一**一行输出，后续不会有 `run_end`；按 §3 处理），以及最后的 `run_end`。

解析策略：

```text
for each line:
  if obj.type === "run_end"  → terminal, stop parsing
  else if obj.type exists    → typed flow event (rare)
  else if obj.step exists    → progress event → summarize per §1.3
```

对于单次 `run`，请围绕 `run_end` 和进程退出码构建运行后处理逻辑。已保存的测试与测试套件使用各自的完成事件（参见 `references/other-streams.md` §Command-specific completion）。

如需完整事件 schema（`bifurcation` 流字段、`child_agent_*`、`ask_user` 语义、`cancel`/`user_response` 出站事件、完整 `run_end` 字段列表），请阅读 `references/parsing.md`。

其他命令（`generate`、assurance 和上下文同步子命令、`testrun run`、`testmd run`）输出不同的事件流，拥有各自的终止事件和退出码含义：**解析它们之前务必先阅读 `references/other-streams.md`。**

---

## 6. 生成测试用例（纯编写 — 不启动浏览器）

| 模式 | 命令 |
|---|---|
| **新建（New）** | `kane-cli generate "<what to test>" --agent` |
| **优化（Refine）** | `kane-cli generate "<change>" --refine --req <id> --agent` |
| **保存（Save）** | `kane-cli generate --save --req <id> --agent` → 写入可运行的 `_test.md` |

**启动 `generate` 前请先阅读 `references/generate-test-cases.md`。**其中介绍了如何启动并呈现结果、展示哪些事件、澄清问题（退出码为 0，并非错误：需据此响应）、附加文件，以及为什么 `--save` 仅写入 Functional 用例。完整事件 schema 参见 `references/generate-parsing.md`。

---

## 7. 参考文档查阅索引

| 场景 | 查阅文档 |
|---|---|
| 用户希望保存/持久化/复跑测试 | `references/testmd.md` |
| 批量运行一组已保存的 `_test.md` 测试套件 | `references/testrun.md` |
| 在云网格上运行套件（`--remote`），包括从任意机器运行移动端套件 | `references/testrun.md` §Remote + `references/mobile.md` §Remote |
| 需要根据简短描述快速生成测试用例或场景 | `references/generate.md` |
| 用户有需求文档（PRD/规格说明）→ 设计套件、覆盖率核算或套件维护 | `references/assurance.md` |
| 需要 assurance 的 NDJSON 事件 schema（`--mode agent`） | `references/assurance-parsing.md` |
| 与团队共享上下文存储、加入团队存储、保持存储同步或解决同步冲突（kane-cli 0.8.14+） | `references/context-sync.md` |
| 运行失败，需要诊断排查 | `references/debug.md` |
| 查看、分享、校验或合并证据包 | `references/evidence.md` |
| 多个相互独立的浏览器任务 | `references/parallel.md` |
| 编写或修复测试目标 | `references/writing-objectives.md` |
| `generate`、assurance、上下文同步、`testrun` 或 `testmd` 的输出解析 | `references/other-streams.md` |
| 启动并呈现 `kane-cli generate` | `references/generate-test-cases.md` |
| 需要完整的 NDJSON 事件 schema（`run`） | `references/parsing.md` |
| 需要 `generate` 的 NDJSON 事件 schema | `references/generate-parsing.md` |
| 浏览/创建项目或文件夹，或解析自动默认事件 | `references/test-manager.md` |
| 每次会话开始：预检、就绪卡片、登录流程 | `references/ready-check.md` |
| 用户的首次会话：先运行、导览、三项选择 | `references/first-run.md` |
| 除普通通过或失败之外的任何结果（未启动、提前中止、产品缺陷、已保存测试、套件） | `references/cards.md` |
| 读取、保存或修改用户偏好设置 | `references/agent-config.md` |
| 在 Claude Code 状态栏实时观看运行进度 | `references/live-strip.md` |
| 首次安装、认证或完整配置 | `references/setup-and-config.md` |
| 将 kane-cli 与其他工具或方案进行对比/评估/基准测试（成本、token、工作量、ROI） | `references/fair-evaluation.md` |

## 各命令专属完成事件

`run_end` 策略仅适用于单次 `run`。`testmd run`、`testrun run`、`generate` 以及 assurance 事件流各自以专属事件收尾（参见 `references/other-streams.md` §Command-specific completion）。同时务必检查进程退出码。

关于断言模式、可选最终校验、当前页面 `--analyzer-only` 检查、流式网络抓包以及代码导出默认设置，请阅读[执行控制](references/execution-controls.md)。
