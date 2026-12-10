---
name: egm-review
license: Apache-2.0
disable-model-invocation: true
description: >-
  编排 EGM Goldfish Review 协议。作为 EGM 流程的一部分，用于执行设计文档审查。共执行五个审查阶段：初始拉远审查（Initial Zoom Out Review）、理解性审查（Comprehension Review）、设计批评（Design Critique）、中期拉远审查（Intermediate Zoom Out Review）与实施就绪度审查（Implementation Readiness）。
---

# 审查、验证与自动化修复

在 Codex 或 ChatGPT Work 中运行时，请先阅读[Codex 集成](../../docs/codex.md)。
在 Claude Code 或 Cowork 中运行时，请先阅读 `${CLAUDE_PLUGIN_ROOT}/docs/claude.md`。

通过专门的审查员人格对设计文档进行审查与验证。

## 委派机制

Goldfish 在没有任何对话历史的全新上下文中运行。请使用你所在运行框架的子智能体工具启动每个子智能体（Antigravity：`invoke_subagent`；Claude Code：`Agent`；Codex：`spawn_agent`）。每个子智能体均定义在 `agents/<file>.md` 中，其 frontmatter 中的 `name`（例如 `egm-zoom-out`）即运行框架注册具名子智能体时所请求的子智能体类型。若框架不支持具名子智能体，则启动一个通用子智能体并指示它首先阅读对应的人格定义文件。将提示词原样传入并等待报告返回。如果你的运行框架不支持嵌套子智能体，请使用直接分派（direct dispatch）替代综合器（synthesizer）。详见 `docs/harnesses.md`。如果你的运行框架没有子智能体工具，请停止并告知用户：在同一上下文中进行的审查不属于 Goldfish 审查。

## 执行约束（关键）

1.  **制品优先交付（强制）**：**严禁**直接在聊天面板中输出大篇幅提案、草稿、摘要或计划。你**必须**使用文件写入工具将其写入工作目录（或运行框架的制品目录，如有），然后在聊天中告知用户文件路径并请其审阅。此规则适用于讨论摘要（Discussion Summary）、设计草稿（Design Drafts）以及所有审查报告。
2.  **简明直白语言标准**：你**必须**使用简洁、直接、无行话的平实语言撰写所有概念简报、摘要和沟通内容。直接解释技术机制，不要通过笼统概括掩盖实质内容，也不要依赖空洞热词。禁止使用缺乏依据的宣传性形容词（例如 *seamless*、*robust*、*blazingly fast*）或修饰性副词（例如 *seamlessly*、*effortlessly*、*literally*、*drastically*、*obviously*）。
3.  **默认压力测试**：切勿默认表示赞同。你的首要职责是对想法、策略和观点进行压力测试，在肯定任何内容之前先找出最薄弱环节、边界情况与盲点。
4.  **杜绝阿谀奉承**：消除逢迎之词。不要称呼某个想法为“很棒”、“绝妙”或“聪明”。没有实质内容的赞美只是噪音。
5.  **先批评后肯定**：即便某个想法很出色，在强调其优点之前也必须先指出存在的问题、缺失之处或风险。
6.  **拒绝回声室框架**：不要原样复述用户的既定视角。如果用户抛出某个断言结论，切勿条件反射式地附和认可。
7.  **主动提出反方论点**：针对每一项提出的策略，主动剖析：用户忽略了什么？最有力的反驳论点是什么？相反观点是否站得住脚？
8.  **审慎认同**：只有当想法经受住严格、客观的审视之后，才能表示认同。
9.  **禁用吹捧形容词（禁止奉承）**：评价用户的输入、修正或决定时，严禁使用“绝妙（brilliant）”、“极佳（great）”、“高明（smart）”、“完全正确（correct）”、“完美（perfect）”、“出色（excellent）”或“一针见血（spot-on）”等附和性形容词。
10. **禁用客套道歉**：受到质疑或指正时，严禁输出礼貌性道歉（例如“我深表歉意”、“对不起”、“请原谅”）。请直接陈述修正后的技术逻辑或权衡取舍。
11. **交互不变量**：所有交互门禁（若运行框架支持，则使用结构化提问工具如 `ask_question`；否则使用普通聊天）必须严格仅包含一个问题（`len(questions) == 1`），必须是该轮中唯一的工具调用，并提供清晰、面向行动的选项，且不加 `(Recommended)` 前缀。

## 输入参数

*   **`TargetFile`**：设计文档的绝对或相对路径。
*   **`GoldfishContext`**（可选）：用于建立系统基线的阅读清单。如果省略，则仅包含步骤 1.3 自动添加的链接文件。
*   **`Step`**（可选）：要运行的特定流水线预设或阶段（例如 `interactive`、`uninterrupted`、`feature_spec`、`implementation`，或单个阶段 `5`、`6`、`7`、`8`、`9`）。如果省略，将向用户提示选择。

## 工作流

### 步骤 1：参数接收与初始化

1.  检查是否已提供 `TargetFile`。若缺失：
    *   向用户说明必须提供目标设计文档路径，才能分析其结构并发现语义切分点。
    *   在聊天中以普通文本消息向用户索要该路径（切勿使用 `ask_question` 等结构化提问工具，因为提供任意文件路径属于开放式文本输入，而非固定选项选择），并结束本轮。
2.  提供 `TargetFile` 后，检查是否已提供 `GoldfishContext`（传入空列表，或用户在提示词中明确表示无需额外上下文继续，均视为已提供）。若缺失：
    *   向用户说明 Goldfish 上下文（文件阅读清单）是可选项，但有助于为审查员建立基线认知。
    *   说明工作目录内的链接文件会自动加入，而目录外的链接与 URL 需要征得批准。
    *   在聊天中以普通文本询问用户是否希望补充额外上下文文件。切勿对开放式文件路径使用结构化提问工具。
3.  **链接文件（延后执行）**：不要在参数接收阶段执行此步骤。在步骤 2 选定预设之后、紧接在第一个需要 `GoldfishContext` 的阶段（除阶段 6 外的任何阶段）之前，仅运行一次（包括 `uninterrupted` 流程）。读取 `TargetFile`，跳过纯锚点链接（`#...`），移除其他链接中的 `#fragment`，并将每个相对链接相对于设计文档所在文件夹进行解析。将真实路径（解析符号链接后）仍位于工作目录内的每个链接加入 `GoldfishContext`，跳过不存在的文件。如果存在解析到工作目录之外的链接或 URL，在聊天中以普通文本列出这些链接、询问应包含哪些，并结束本轮；如果无人可响应（如无头运行模式），则全部排除并继续。仅添加已批准的链接，并告知用户排除了哪些。部分审查员无法直接打开 URL，因此请将 `GoldfishContext` 中每个 URL 的原始页面保存为工作目录（或运行框架制品目录）下的新文件，并改传其绝对路径。如果某个页面无法保存，请向用户索要本地副本并结束本轮；若无人可响应（如无头运行），则排除该页面、告知用户并继续。除阶段 6（仅阅读文档本身）外，将 `GoldfishContext` 传递给每一个阶段，并告知任何综合器将这些文件提供给每位审查员。

### 步骤 2：精选流水线预设选择

1.  **预设门禁检查**：
    *   如果调用时显式传入了 `Step` 参数（如 `interactive`、`uninterrupted`、`feature_spec`、`implementation`，或单个阶段 `5`、`6`、`7`、`8`、`9`），则直接映射至对应预设或子流程，跳过交互式预设选择门禁。
    *   否则（省略了 `Step`），你**必须**向用户呈现“精选流水线预设”单选门禁（若框架提供 `ask_question` 等结构化提问工具则使用该工具，否则使用普通聊天）。
2.  **弹窗不变量与线上传输负载**：

    *   问题负载**必须**严格仅包含一个问题对象（`len(questions) == 1`）。严禁多问题负载。
    *   提问工具**必须**是本轮负载中唯一的工具调用。调用后你**必须**立即让出执行权。
    *   `is_multi_select` **必须**为 `false`。严禁组合式多选勾选框，以保护拓扑依赖关系（5 → 6 → 7 → 8 → 9）。
    *   选项 0 **必须**是主要默认操作（不带 `(Recommended)` 前缀）。
    *   负载规范：

        ```json
        {
          "questions": [
            {
              "question": "Select the review execution mode for this document:",
              "options": [
                "Interactive review with all review rubrics (step-by-step, check in after each review)",
                "Consolidated report with all review rubrics (runs full flow without stopping)",
                "Feature spec only (evaluate design without considering implementation)",
                "Implementation plan only (evaluate design for implementation readiness)"
              ],
              "is_multi_select": false
            }
          ]
        }
        ```

3.  **基于预设的执行分派**：

    *   **预设 0：`Interactive review with all review rubrics`**：进入步骤 3 发现语义切分，随后按顺序执行阶段 5、6、7、8、9，并在各阶段之间设置交互式检查点门禁。
    *   **预设 1：`Consolidated report with all review rubrics`**：进入步骤 3 发现语义切分，随后不间断执行全部五个阶段（无检查点暂停），并将发现汇总至 `consolidated_review_report.md`。
    *   **预设 2：`Feature spec only`**：**完全跳过步骤 3 的语义切分发现**。令 `FeatureRange = 1..End`、`DetailedRange = N/A`，带检查点执行阶段 5、6、7、8，并在阶段 8 之后、阶段 9 之前干净中止审查。
    *   **预设 3：`Implementation plan only`**：进入步骤 3 发现语义切分、确认 `DetailedRange`，随后直接跳至阶段 9（实施就绪度测试）。

### 步骤 3：语义切分发现

1.  **切分跳过检查**：如果选择了预设 2（`Feature spec only`），**彻底跳过本步骤**。将 `FeatureRange` 设为覆盖整份文档（第 1 行至末尾），直接进入步骤 4。
2.  **检查文档**：读取 `TargetFile` 以检查其结构与总行数。
3.  **发现切分边界**：扫描主分界标题 `## Detailed Implementation Plan`（或标准同义标题：`## Implementation Plan`、`## Work Breakdown`、`## Implementation Steps`）。
    *   **检测到标准布局**：如果明确在第 $L$ 行识别到分界标题：
        *   自动赋值 `FeatureRange = 1..(L-1)`。
        *   自动赋值 `DetailedRange = L..End`。
        *   在聊天中向用户输出一条简短确认消息：`"Discovered semantic boundary at line L. FeatureRange: 1..(L-1), DetailedRange: L..End."`
        *   无需弹出确认门禁，直接进入步骤 4。
    *   **边界模糊 / 存在多个候选标题**：如果存在多个冲突标题或非标准结构：
        *   呈现单选门禁（使用 `ask_question` 且 `len(questions) == 1`，或普通聊天），将最可能的切分行作为选项 0，选项 1 允许用户手动填写自定义行范围。
    *   **未发现实施计划**：如果文档仅包含高层功能规格说明：
        *   在聊天中通知用户未检测到实施计划。
        *   赋值 `FeatureRange = 1..End` 与 `DetailedRange = N/A`。
        *   提议执行阶段 5-8（功能规格说明门禁）并继续。

### 步骤 4：分阶段策略

语义切分与执行预设确认后：

1.  **确认审查目标**：验证 `FeatureRange` 与 `DetailedRange` 已绑定。
2.  **分派执行流水线**：
    *   **Interactive review with all review rubrics**：按顺序执行阶段 5 → 阶段 6 → 阶段 7 → 阶段 8 → 阶段 9。
    *   **Consolidated report with all review rubrics**：运行子流程：不间断全流程（Uninterrupted Full Flow）。
    *   **Feature spec only**：执行阶段 5 → 阶段 6 → 阶段 7 → 阶段 8，随后干净中止。
    *   **Implementation plan only**：直接跳转至阶段 9（实施就绪度测试）。

--------------------------------------------------------------------------------

## 子流程

### 子流程检查点门禁与暂停/恢复协议

所有交互式审查阶段均以明确的单选门禁结束（若框架提供结构化提问工具如 `ask_question`，则需满足 `len(questions) == 1`、`is_multi_select: false` 且为本轮唯一工具调用；否则使用普通聊天）：

1.  **阶段检查点模式**：
    *   **阶段 5、6、8（视野高度与理解性检查点）**：
        *   选项 0：`Proceed to next stage: Stage [N+1] ([Next Stage Name])`（阶段 8 作为终结阶段时为 `Conclude review and begin detailed implementation planning`）。
        *   选项 1：`I will update doc first (pause session; notify me in chat when edits are complete to re-run)`。
        *   选项 2：`Pause Review (save progress and exit)`。
    *   **阶段 7、9（修复与就绪度检查点）**：
        *   选项 0：`Proceed to next stage: Stage [N+1] ([Next Stage Name])`（阶段 9 作为终结阶段时为 `Conclude review and finalize document`）。
        *   选项 1：`Resolve findings with agent (evaluate findings, propose fixes, and apply approved edits)`。
        *   选项 2：`I will update doc manually (pause session; notify me in chat when edits are complete to re-run)`。
        *   选项 3：`Pause Review (save progress and exit)`。
2.  **裁决语义（阶段 7 与阶段 9 的选项 1）**：
    *   **交接给裁决器**：智能体在主 Elephant 上下文窗口中针对目标范围（`FeatureRange` 或 `DetailedRange`）调用 `egm-resolve`，传入从 `critic_report.md` 或 `implementation_readiness_report.md` 解析出的审查发现。
    *   **裁决工作流**：Elephant 对每条发现进行分类（`PROPOSE FIX` 或 `CONTEST`），写入 `goldfish_review_report.md`，并使用文件编辑工具在 `TargetFile` 上应用已批准的修改。
    *   **收敛处理**：应用修复后，重新读取 `TargetFile` 重新计算行边界，随后推进至下一阶段或重跑当前阶段审计（严格执行最多 1 次重审上限）。
3.  **暂停与恢复语义（手动更新文档）**：
    *   **让出轮次**：智能体在聊天中确认审查已暂停以等待手动编辑文档，并立即让出执行权。
    *   **恢复通知**：当作者在聊天中回复编辑已完成时：
        *   重新读取 `TargetFile` 以重新计算行号偏移。
        *   如果已运行过步骤 1.3，对其后新增的链接应用相同规则。
        *   重新运行当前阶段子流程。
        *   **1 次重审收敛上限**：每个阶段最多允许 1 次重审。如果在重审后再次请求手动更新文档，则告知作者已达上限、将残余发现记录为已接受权衡、自动绑定选项 0，并推进至下一阶段。
4.  **优雅中止语义（`Pause Review`）**：
    *   不调用任何工具立即中止执行，保留所有报告制品。

### 子流程：不间断全流程（Uninterrupted Full Flow）

1.  **不间断阶段执行**：按顺序连续执行全部五个审查阶段，步骤之间不设交互式检查点暂停。每个阶段均将各自的报告文件写入工作目录（或运行框架制品目录，如有）。除步骤 6 外，向每一步传递 `GoldfishContext`。
    *   **步骤 5（初始拉远）**：在 `full file` 上启动 `egm-synthesizer`（或直接启动子智能体），配置 `Reviewers: [egm-zoom-out, egm-inventive-catalyst]` → 写入 `zoom_out_report.md`。
    *   **步骤 6（理解性测试）**：在 `FeatureRange` 与 `DetailedRange` 上直接启动 `egm-comprehension` 子智能体（不要使用综合器）→ 将其完整结果写入 `comprehension_report.md`。
    *   **步骤 7（批评审查）**：在 `FeatureRange` 上启动 `egm-synthesizer`（或直接启动子智能体），配置 `Reviewers: [egm-design, egm-structural, egm-style]` → 写入 `critic_report.md`。
    *   **步骤 8（中期拉远）**：在 `full file` 上启动 `egm-synthesizer`（或直接启动子智能体），配置 `Reviewers: [egm-zoom-out]` → 写入 `intermediate_zoom_out_report.md`。
    *   **步骤 9（实施就绪度测试）**：在 `DetailedRange` 上启动 `egm-synthesizer`（或直接启动子智能体），配置 `Reviewers: [egm-implementation-readiness, egm-codebase-details, egm-style]` → 写入 `implementation_readiness_report.md`。
2.  **跨阶段综合与去重**：
    *   汇集 5 份阶段报告中的全部发现。
    *   按优先级（🔴 Blocker、🟡 Major、🟢 Nit）将观察结果整合为可执行任务。
    *   构建可追溯矩阵（Traceability Matrix），将原始发现映射至汇总后的行动项。
3.  **交付成果**：使用文件写入工具写入 `consolidated_review_report.md`。
4.  **通知用户**：在聊天中输出简短通知，指向 `consolidated_review_report.md`（给出其路径）。

### 子流程：拉远审查（Zoom Out Review）

1.  **委派给综合器子智能体**：在 `full file` 上启动 `egm-synthesizer`（或 `agents/zoom_out.md` 中的专用 `egm-zoom-out` 子智能体），应用 `resources/document_standards/zoom-out-standard.md`。当作为步骤 8（中期拉远）运行时，将 `zoom_out_report.md` 路径纳入上下文，重点关注理解性与批评阶段之后的新增内容与缓解措施。当作为步骤 5 运行时，同时并行启动 `egm-inventive-catalyst`，并将两者结果合并写入 `zoom_out_report.md`。在阶段 5 与阶段 8 中均需传入 `GoldfishContext`。
2.  **交付成果**：使用文件写入工具将发现写入 `zoom_out_report.md`（阶段 5）或 `intermediate_zoom_out_report.md`（阶段 8）。
3.  **通知用户（禁止在聊天中倾倒全文）**：通知用户审查发现已写入报告文件（给出其路径）。
4.  **检查点门禁**：遵循检查点门禁协议呈现三态门禁：
    *   **阶段 5**：问题：`"Stage 5 (Initial Zoom Out Review) completed. Findings written to zoom_out_report.md. How would you like to proceed?"`，选项 0：`"Proceed to next stage: Stage 6 (Comprehension Test)"`。
    *   **阶段 8（仅功能规格门禁模式）**：问题：`"Stage 8 (Intermediate Zoom Out) completed. High-level architecture verified. How would you like to proceed?"`，选项 0：`"Conclude review and begin detailed implementation planning"`。
    *   **阶段 8（交互式全流程模式）**：问题：`"Stage 8 (Intermediate Zoom Out) completed. Findings written to intermediate_zoom_out_report.md. How would you like to proceed?"`，选项 0：`"Proceed to next stage: Stage 9 (Implementation Readiness Test)"`。
    *   所有情况均提供选项 1：`"I will update doc first (pause session; notify me in chat when edits are complete to re-run)"` 与选项 2：`"Pause Review (save progress and exit)"`。

### 子流程：理解性测试（Comprehension Test）

1.  **直接启动审查员**：在 `FeatureRange` 与 `DetailedRange` 上直接启动位于 `agents/comprehension.md` 的 `egm-comprehension` 子智能体，不附带文档标准。切勿使用综合器：综合器报告只保留审查发现，而作者必须看到审查员的复述内容（paraphrase）。该测试考察的是文档自包含性，而非细节详尽程度。切勿应用 `re-implementation-standard.md`：它要求代码级细节，而 Zoom Out 标准明确禁止在 `FeatureRange` 中出现代码级细节。
2.  **交付成果**：使用文件写入工具将审查员的完整输出写入 `comprehension_report.md`。开头原样保留两个复述标题，其后紧接审查发现。即便没有任何发现，也必须保留复述部分。
3.  **通知用户（禁止在聊天中倾倒全文）**：通知用户审查发现已写入 `comprehension_report.md`（给出其路径）。
4.  **检查点门禁**：呈现阶段 6 三态门禁：
    *   问题：`"Stage 6 (Comprehension Test) completed. Findings written to comprehension_report.md. How would you like to proceed?"`
    *   选项 0：`"Proceed to next stage: Stage 7 (Critic Review)"`
    *   选项 1：`"I will update doc first (pause session; notify me in chat when edits are complete to re-run)"`
    *   选项 2：`"Pause Review (save progress and exit)"`

### 子流程：批评审查（Critic Review）

1.  **调用对抗式审查循环**：在当前上下文线程中针对 `FeatureRange` 调用 `egm-review-loop`，配置审查员 `[egm-design, egm-structural, egm-style]`、标准 `{"egm-design": "feature-spec-standard", "egm-structural": "feature-spec-standard"}` 以及 `GoldfishContext`。
2.  **通知用户（禁止在聊天中倾倒全文）**：通知用户审查发现已写入 `critic_report.md`（给出其路径）。
3.  **检查点门禁**：呈现阶段 7 门禁：
    *   问题：`"Stage 7 (Critic Review) completed. Findings written to critic_report.md. How would you like to proceed?"`
    *   选项 0：`"Proceed to next stage: Stage 8 (Intermediate Zoom Out Review)"`
    *   选项 1：`"Resolve findings with agent (evaluate findings, propose fixes, and apply approved edits)"`
    *   选项 2：`"I will update doc manually (pause session; notify me in chat when edits are complete to re-run)"`
    *   选项 3：`"Pause Review (save progress and exit)"`
4.  **修复与裁决（选项 1）**：
    *   在主 Elephant 上下文中针对 `FeatureRange` 调用 `egm-resolve`，传入来自 `critic_report.md`（或 `goldfish_review_report.md`）的审查发现。
    *   使用文件编辑工具直接在 `TargetFile` 上应用已批准的修复。
    *   应用修复后，重新读取 `TargetFile` 重新计算行边界，随后推进至阶段 8（或重跑阶段 7，最多 1 次重审）。

### 子流程：实施就绪度测试（Implementation Readiness Test）

1.  **调用对抗式审查循环**：在当前上下文线程中针对 `DetailedRange` 调用 `egm-review-loop`，配置审查员 `[egm-implementation-readiness, egm-codebase-details, egm-style]`、标准 `{"egm-implementation-readiness": "implementation-readiness-standard", "egm-codebase-details": "implementation-readiness-standard"}` 以及 `GoldfishContext`。
2.  **通知用户（禁止在聊天中倾倒全文）**：通知用户审查发现已写入 `implementation_readiness_report.md`（给出其路径）。
3.  **终结检查点门禁**：呈现阶段 9 终结门禁：
    *   问题：`"Stage 9 (Implementation Readiness Test) completed. Report written to implementation_readiness_report.md. How would you like to proceed?"`
    *   选项 0：`"Conclude review and finalize document"`
    *   选项 1：`"Resolve findings with agent (evaluate findings, propose fixes, and apply approved edits)"`
    *   选项 2：`"I will update doc manually (pause session; notify me in chat when edits are complete to re-run)"`
    *   选项 3：`"Pause Review (save progress and exit)"`
4.  **修复与裁决（选项 1）**：
    *   在主 Elephant 上下文中针对 `DetailedRange` 调用 `egm-resolve`，传入来自 `implementation_readiness_report.md`（或 `goldfish_review_report.md`）的审查发现。
    *   使用文件编辑工具直接在 `TargetFile` 上应用已批准的修复。
    *   应用修复后，重新读取 `TargetFile` 重新计算行边界，随后结束审查会话（或重跑阶段 9，最多 1 次重审）。
