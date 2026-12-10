---
name: egm-bootstrap
license: Apache-2.0
disable-model-invocation: true
description: 为代码仓库子树中的目录批量初始化符合规范的 README.md 契约文档。
---

# EGM Peanuts 与 Hay 初始化引导（`egm-bootstrap`）

在 Codex 或 ChatGPT Work 中运行时，请先阅读 [Codex 集成文档](../../docs/codex.md)。
在 Claude Code 或 Cowork 中，请先阅读 `${CLAUDE_PLUGIN_ROOT}/docs/claude.md`。

## 概述

本技能可自动化完成整个目录树中符合 Elephant-and-Goldfish Model（EGM）规范的 `README.md` 文件的创建、修正、格式化与正确性验证，从而为人类开发者与 AI 助手建立清晰的架构契约（接口、不变量与副作用）。

*   **Peanuts（叶子级组件包）**：叶子级组件包 README，包含具体的文件级契约。
*   **Hay（父级蓝图）**：父级代码仓库蓝图，将子目录接口契约向上汇总为高层次索引。

## 委派机制

Goldfish 在没有任何对话历史的全新上下文中运行。请使用当前运行框架的子代理工具派生每个子代理（Antigravity：`invoke_subagent`；Claude Code：`Agent`；Codex：`spawn_agent`）。每个子代理均定义在 `agents/<file>.md` 中；如果当前运行框架支持注册具名子代理，其 frontmatter 中的 `name`（例如 `egm-zoom-out`）即为要请求的子代理类型；否则请派生通用子代理，并指示其首先阅读对应的人格文件。按原文原样传递提示词并等待报告返回。如果你的运行框架不支持嵌套子代理，请采用直接分派方式替代综合器，详见 `docs/harnesses.md`。如果运行框架没有子代理工具，则以内联方式直接执行侦察（scout）步骤。

## 输入参数

*   **`path`**：要执行初始化的目标根目录路径（必填）。
*   **`is_worker`**：内部参数。作为工作子编排器（Sub-Orchestrator）执行时为 `true`（可选，默认：`false`）。
*   **`sub_tree_root`**：内部参数。所分配子树分区的根路径（可选）。
*   **`target_filename`**：要生成或更新的目标契约文件名（可选，默认：`"README.md"`）。当现有由人工维护的 README 不可修改时，支持指定替代蓝图文件名（例如 `"EGM.md"`）。

## 执行约束（关键）

1.  **禁止生成代码**：你的职责严格限于文档编写，不得编写或重构任何功能性源代码。
2.  **版本控制隔离**：不得执行任何版本控制提交操作（`git commit`、`git add`）。所有文件系统变更必须通过标准文件写入工具落盘至本地；追踪与提交交由人类用户处理。
3.  **临时文件隔离**：每个 worker 将自身的状态、检查点和日志文件存放在工作区之外的专属目录（宿主 scratch 目录或 `mktemp -d`），绝不使用固定的共享路径；如果两者均不存在，则跳过这些临时文件。
4.  **工具使用规范（关键）**：使用 shell、文件读取、文件写入与文件编辑工具完成目录发现以及契约/README 生成。在生成过程中直接遵循整洁的 Markdown 格式（规范的标题、表格与围栏代码块）。如果代码仓库中显式配置了项目级 Markdown 格式化工具（例如 `npx prettier --write`），可选择性调用。
5.  **子代理委派**：并行派生子编排器 worker。
6.  **强制安全门控（关键）**：如果发现超过 15 个子目录，你**必须**立即请求用户批准（使用运行框架提供的结构化提问工具，或普通聊天），然后才能继续全树执行或无上限地派生子代理。

---

## 工作流

### 第 0 步：生态与验证命令发现

1.  检查代码仓库根目录中的包/构建清单文件：
    *   Node.js / TypeScript：`package.json` -> `npm test`（或 `pnpm test` / `yarn test`）
    *   Rust：`Cargo.toml` -> `cargo test`
    *   Go：`go.mod` -> `go test ./...`
    *   Python：`pyproject.toml` / `pytest.ini` / `setup.py` -> `pytest`
    *   C/C++ / Make：`Makefile` -> `make test`
    *   Bazel：`BUILD` / `BUILD.bazel` -> `bazel test //...`
    *   未找到：`<test-command>`
2.  将结果记录为 `VerificationCommand`，用于填充生成的 README 契约文档。

---

### 第 1 步：启动分支控制

1.  检查输入参数 `is_worker`。
2.  如果 `is_worker` 为 `true`，直接跳转至 **第 4 步：子编排器 Worker 流程**，处理所分配的 `sub_tree_root`。
3.  如果 `is_worker` 为 `false` 或未设置，则以根编排器（Root Orchestrator）身份进入 **第 2 步：增量范围探测与安全门控**。

---

### 第 2 步：增量范围探测与安全门控（根编排器）

1.  **增量广度优先（BFS）发现**：使用目录队列逐层（BFS）映射目标 `path` 目录树，每次仅列出单层目录。（关键要求：绝不要运行 `find` 或 `ls -R` 等递归搜索命令。）

    *   保留中间文件夹节点。
    *   忽略符号链接，防止无限递归。
    *   忽略隐藏目录与系统目录（`.git`、`.antigravity`、`node_modules`、`venv`、`dist`、`build`、`third_party`）。
    *   读取 `.gitignore` 和 `.egmignore`（若存在），忽略匹配的 glob 模式。
    *   在发现映射表中保留包与构建清单文件（`package.json`、`Cargo.toml`、`go.mod`、`pyproject.toml`、`Makefile`、`BUILD`），以便后续提取验证目标。

2.  **安全门控与无上限派生审批（关键）**：在 BFS 循环过程中，一旦累计发现的目录总数超过 **15**，立即暂停探测并请求用户批准（使用结构化提问工具，或普通聊天），向用户发出提示并征求全树执行许可：

    *   `question`："The target directory tree contains more than 15 subdirectories. This is a large execution scope. Do you want to proceed with full-tree bootstrapping?"
    *   `options`：`["Yes, proceed with full tree bootstrapping", "No, abort execution"]`
    *   （关键要求：发起审批请求后，你**必须**等待用户回复，然后才能继续或派生任何 worker。）
    *   如果用户选择中止，立即终止执行。

3.  **自底向上后置剪枝扫描**：完成目录映射（并获批）后，自底向上（从叶子到根）遍历映射树，过滤掉非代码目录和纯测试目录：

    *   *源代码文件*：匹配公认的源代码、Schema 与契约扩展名的文件：
        - 系统与编译型语言：`.c`、`.cc`、`.cpp`、`.cxx`、`.h`、`.hh`、`.hpp`、`.rs`、`.go`、`.zig`、`.lean`、`.f`、`.f90`、`.f95`、`.f03`、`.f08`、`.hs`
        - 托管与企业级语言：`.java`、`.kt`、`.scala`、`.cs`、`.fs`、`.vb`
        - 脚本与动态语言：`.py`、`.rb`、`.php`、`.lua`、`.sh`、`.bash`、`.ps1`、`.psm1`、`.psd1`、`.r`、`.R`、`.ex`、`.exs`
        - Web 与移动端：`.ts`、`.tsx`、`.js`、`.jsx`、`.mjs`、`.cjs`、`.swift`、`.m`、`.dart`
        - 数据与 Schema / IDL：`.sql`、`.proto`、`.graphql`、`.gql`、`.thrift`、`.prisma`
        - 基础设施 / 声明式代码：`.tf`、`.hcl`、`.cue`
        （排除构建清单、锁文件、测试夹具、文档以及 `.csv`、`.tsv`、`.parquet` 等通用数据转储文件。）
    *   *测试目录排除*：排除仅包含测试代码的目录（例如命名为 `tests`、`testing`、`testdata`，或仅包含匹配 `*_test.*`、`*Test.*`、`test_*.*`、`*.spec.*` 文件的目录）。
    *   *非代码过滤*：排除既不含源代码文件、也不含包含代码的子目录的任何目录。仅当空中间目录拥有包含代码的子目录时才予以保留。

4.  计算剪枝后的目录总数与最大深度，进入 **第 3 步：执行策略选择**。

---

### 第 3 步：执行策略选择（根编排器）

1.  **直接执行策略（目录数 <= 5）**：

    *   如果剪枝后的目录总数不超过 5 个，直接在当前线程中自底向上执行文档编写。
    *   跳转至 **第 4 步：子编排器 Worker 流程**（将根编排器视为整个 `path` 的 worker），随后进入 **第 5 步：根节点汇编与终止**。

2.  **无上限并行子代理集群策略（目录数 > 5）**：

    *   （关键要求：若目录数 > 15，你**必须**核实已获得用户明确批准才能继续；若尚未获批，立即请求批准并等待用户回复后再派生 worker。）
    *   使用**自适应深度分区算法**将发现映射表划分为多个独立的子树分支：
        1.  设 `depth = 1`。
        2.  从发现映射表中提取位于当前 `depth` 的目录节点。
        3.  如果该 `depth` 的节点数在 3 到 5 之间：选中这些节点作为子树分区根。
        4.  如果该 `depth` 的节点数 < 3：递增 `depth`（最大至 3）并重复步骤 2。
        5.  如果该 `depth` 的节点数 > 5：按嵌套子目录总数将最大的分支划分为 3–4 个独立分区，把其余小分支合并为一个兜底分区子树，并选中这些作为分区根。
        6.  兜底策略：如果 `depth` 已达 3 且节点数仍 < 3，则选中根目录的直接子节点（或回退为顺序执行）。
    *   **派生无上限子编排器**：针对每个分区子树根，使用运行框架的子代理工具并行派生 worker：
        *   子代理：`egm-bootstrap-orchestrator`（`agents/bootstrap_orchestrator.md`）（或通用子代理）
        *   `Prompt`："Run egm-bootstrap with path=`[path]`, is_worker=true, sub_tree_root=`[partition_root]`, target_filename=`[target_filename]`."
    *   **无上限并发执行**：并行派生所有子编排器，不施加人为并发上限（已在安全门控阶段获用户授权）。
    *   进入空闲等待状态，直至所有 worker 子代理返回各自的 JSON 子树索引载荷，然后跳转至 **第 5 步：根节点汇编与终止**。

---

### 第 4 步：子编排器 Worker 流程

1.  **注册侦察员（Scout）**：使用只读的 `goldfish-explorer` 侦察员。如果运行框架支持在运行时动态定义子代理，按以下配置注册：

    *   `name`：`goldfish-explorer`
    *   `description`：`Read-only codebase explorer scout.`
    *   `system_prompt`：>- You are a read-only codebase explorer. Your task is to analyze the source files in the target directory and return a concise, factual summary. Do not write or modify any files. Return a JSON object containing the directory's public symbols (interface), invariants, and side effects matching schema: {"interface": [], "invariants": [], "side_effects": []}. Never infer RPC methods, routes, status enums, or invariants from file or directory names alone; cite the exact `[file:symbol_or_flag]` for every entry, and output `["None"]` if no explicit invariants or side effects exist in code.
    *   `enable_write_tools`：`false`
    *   `enable_subagent_tools`：`false`

2.  **后序遍历**：按后序（最深层叶子优先）遍历所分配的 `sub_tree_root`（或 `path`）。针对每个目录 `D`：

    *   **修正与修改策略**：检查 `D` 中是否已存在 `target_filename`（默认：`README.md`）。

        *   如果 `target_filename` 已存在，**切勿完全覆写**，而应先读取其现有内容。
        *   *侦察员扫描要求*：无论 `target_filename` 是否存在，**始终**使用 `goldfish-explorer` 侦察员扫描 `D` 的源代码，以提取真实的代码符号边界。
        *   *历史文档提取与修正*：如果 `target_filename` 已存在，使用如下提示词调用推理 LLM：> "Analyze the following unstructured documentation content. Extract all public symbol names, classes, interfaces, invariants, and side effects. Format your response strictly as a JSON object matching the following schema: { \"interface\": string[], \"invariants\": string[], \"side_effects\": string[] }." 将提取出的符号与侦察员扫描得到的代码符号合并。使用文件编辑工具（或文件写入工具）修正并更新现有契约文件，使其符合 EGM 规范，同时保留开发者原有的注释与说明。

    *   **侦察员派生与约束**：为目录 `D` 派生 `goldfish-explorer`。

        *   *侦察约束*：不设单目录或单文件字节上限；`D` 中的每个非测试文件都要完整通读。改为将每次侦察调用的源码量控制在约 **1,500 行**：先用搜索工具列出顶层定义（class/func/def/route/flag 所在行），按这些边界将目录内文件切分为多个分块（绝不在函数体/类体中间截断；小文件可共用一个分块），为每个分块并行派生一个 `goldfish-explorer`，最后合并其 JSON 输出。向每个分块提供所在文件的 imports 与顶层定义列表，以便判断符号可见性。在将某个 RPC 服务、Schema 或消息类型归属于本地文件之前，务必核查构建清单依赖以及 `import` / `#include` 语句。按以下顺序阅读非测试文件：
            1.  契约、Schema 与构建清单（`.h`、`.hh`、`.hpp`、`.proto`、`.graphql`、`.gql`、`.thrift`、`.prisma`、`.sql` DDL、接口类）；提取精确的 DDL 表名及导出的构建目标。
            2.  模块入口文件（`main.*`、`index.*`、`lib.*`、`mod.*`、`__init__.py` 或与目录同名的文件），随后按字母顺序阅读生产源码/查询文件。
            3.  模板与配置文件：每个文件最多读 200 行（纯配置目录最多 800 行）；排除 `.css`/`.scss`。
            4.  测试文件（`*_test.*`、`*Test.*`、`test_*.*`、`*.spec.*`）：全部忽略，包括混合目录中的测试文件。
        *   *子节点容错*：如果侦察员失败或超时，记录一条警告，使用占位值 `["(Details pending/documentation failed)"]`，并继续执行。

    *   **父级上下文传播**：处理父目录 `P` 时，获取其直接子目录汇总好的接口摘要。

        *   *传播启发规则*：
            1.  如果子目录是在本次运行中新编写的，直接从内存执行缓存中读取其公共接口。
            2.  如果子目录经过了修正/修改（遵循修正策略），则使用合并后的历史提取符号。
        *   调用 `P` 的侦察员时，将这些子目录符号块作为提示上下文一并传入。

    *   **验证命令目标查找**：使用已发现的 `VerificationCommand` 填充 Verification 章节。
        *   如果项目使用 Bazel/BUILD 文件：检查 `D` 或最近祖先目录中是否存在 `BUILD` 文件，并采用合法的目标模式引用 `bazel test` / `bazel build`（`//[package_path]/...` 或 `//[package_path]:all`，绝不要写成 `//[package_path]...` 或 `//[package_path]:...`）。交互式运行目标使用 `bazel run`。
        *   如果项目使用其他清单文件（`package.json`、`Cargo.toml`、`go.mod`、`pyproject.toml`、`Makefile`），填入对应的测试运行命令。
        *   如果未识别出验证命令，则省略或使用占位符。

    *   **目录分类与模板生成**：根据 `D` 的分类，使用文件写入工具或文件编辑工具生成或修正 `target_filename`。

        *   **组件包（Component Package / Peanut）**：`D` 包含直接源代码文件。使用 **Component Package README Template**。（如果它还包含子目录，请在 Interface 章节中加入指向子目录契约的相对链接。）
        *   **代码仓库蓝图（Repository Blueprint / Hay）**：`D` 不含直接源代码文件，但包含拥有代码契约的子目录。使用 **Intermediate Blueprint README Template**。
        *   **链接格式策略（关键）**：包契约文件必须采用混合链接格式策略，兼顾可移植性与清晰度：
            1.  **仅指向现有文件的相对链接**：对于同一代码库子系统内的子目录契约与同级文件引用，使用相对路径（例如 `./child/${target_filename}` 或 `../sibling/${target_filename}`）。（关键要求：仅当子目录存在于剪枝后的 `subtree_index` 中且实际包含 `${target_filename}` 时，才生成 `[Child](./child/${target_filename})` 链接。若子目录仅含 `SKILL.md` 或其他非契约资产，则直接链接到 `./child/SKILL.md` 或以无链接列表项呈现。绝不要输出指向不存在契约文件的猜测性链接。）
            2.  **绝对链接**：引用包所属子系统之外的文件（例如跨包依赖）时，使用标准 URL 或代码仓库路径。

    *   **Markdown 格式化**：在目录 `D` 中写入或修正 `target_filename` 后，立即确保 Markdown 格式规范整洁（合法的标题、表格与代码块围栏）。如果代码仓库配置了项目级 Markdown 格式化工具（例如 `npx prettier --write`），可对 `target_filename` 运行该工具。

3.  **Worker 汇报**：完成所分配子树的全部遍历后，汇总 `subtree_index` 数组，为每个已处理目录包含 `path`、`summary`、`interface`、`invariants` 和 `side_effects`。

4.  如果 `is_worker` 为 `true`，阅读相对于本技能目录的 [Worker Return Interface Schema](references/worker-return.schema.json)，向根编排器返回符合该 schema 的 JSON 载荷后终止。如果 `is_worker` 为 `false`（顺序模式），直接进入 **第 5 步：根节点汇编与终止**。

---

### 第 5 步：根节点汇编与终止（根编排器）

1.  **接收 Worker 载荷**：收集所有并行子编排器返回的 JSON `subtree_index` 载荷。

    *   **根节点容错**：如果某个并行 worker 失败或超时，记录一条警告，在根蓝图的子目录索引中插入占位警告项（`[Subtree Root] (Documentation failed / Subagent execution timeout)`），并完成其余汇编工作。（worker 失败遗留的部分文件会被视为增量进度，修正策略支持在后续运行中无缝续跑。）

2.  **中间目录文档编写**：找出位于根目录 `path` 与各分区子树根之间的所有中间目录。

    *   自底向上按顺序处理这些中间目录。
    *   利用各 worker 返回的汇总摘要生成中间蓝图契约文件。
    *   确保每份中间蓝图契约文件格式整洁、相对链接有效。

3.  **根目录文档编写**：本次执行的目标根目录 `path` *始终*归类为 **代码仓库根（Repository Root / Blueprint / Hay）**。

    *   检查 `path` 中是否已存在 `target_filename`。若已存在，应用**修正与修改策略**读取并保留根契约文件顶部的现有标题、元数据与架构概述。
    *   检查 `path` 本身是否包含直接源代码文件。若包含，为 `path` 派生一个 `goldfish-explorer` 侦察员提取本地符号与不变量，并将其追加至可选的 `## Local Interface & Invariants` 章节下。
    *   使用 **Repository Root Blueprint Template** 汇编最终的根 `target_filename`，汇总所有顶层子目录边界。确保所有根架构图或时序图均严格匹配子级 `subtree_index` 载荷中的同步/异步边界、操作名称与存储后端，切勿凭空编造未核实的节点。
    *   使用文件写入工具写入根 `target_filename`。

4.  **最终正确性核验（关键）**：在结束任务之前，你**必须**对 `subtree_index` 中所有新建与修改的契约文件（包括 `pkg1/${target_filename}`、`pkg2/${target_filename}` 等所有子包契约）执行一次最终核验扫描。你**必须**显式逐一读取每一个新建或修改的契约文件以核实内容，不得跳过任何子契约文件。核验要点如下：

    *   **EGM 合规性与代码据实性**：确保存在 `Interface`、`Invariants` 和 `Side Effects` 章节，所引用的均来自侦察员提取的真实代码符号/标志/数据表，且不含任何猜测性或未经核实的论断。
    *   **Markdown 语法**：确保标题规范、表格有效且代码块围栏配对正确。
    *   **有效且可解析的链接（关键）**：确保所有子目录与同级链接均使用有效的相对路径（`./subdir/${target_filename}` 或 `./subdir/SKILL.md`），并逐一验证每个被引用目标文件在文件系统上真实存在；删除或修正任何失效的相对引用。
    *   **有效验证目标**：确认验证目标与项目测试配置一致且语法合法（对于 Bazel，应为 `/...` 或 `:all`，绝不能是 `:...`）。

5.  **可选偏移评审（关键）**：核验完成后，询问用户（使用结构化提问工具，或普通聊天）是否需要对刚生成的文档更新运行偏移报告：

    *   `question`："Do you want to run the EGM Drift Report on the generated contract updates to check for consistency with the codebase?"
    *   `options`：`["(Recommended) Yes, run drift report on modified contracts", "No, skip drift review"]`
    *   如果用户选择“Yes”，针对已修改的契约文件运行 `egm-drift-report` 技能，双向核查代码覆盖缺口与文档到代码的幻觉（逐一对照本地源码验证文档中记录的每个方法、路由、枚举、数据表与不变量，并将差异记入偏移报告供人工分诊）。（注：虽然 `egm-drift-report` 常用于设计文档，但同样适用于符合 EGM 规范的契约文档。）

6.  成功终止执行。

---

## 模板参考

在编写任何契约文件之前，请先阅读相对于本技能目录的 [README 模板](references/templates.md)。该文件定义了上文引用的 **Component Package (Peanuts)**、**Repository Root (Blueprint / Hay)** 以及 **Intermediate Blueprint** 三类 README 模板。
