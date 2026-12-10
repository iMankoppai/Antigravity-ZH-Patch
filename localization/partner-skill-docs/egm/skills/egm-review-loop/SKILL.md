---
name: egm-review-loop
license: Apache-2.0
disable-model-invocation: true
description: >-
  通过自动化多智能体审查循环执行 Elephant-Goldfish Model (EGM) 的对抗式审查流程，依据定性标准和结构化模板审计文档，并自动应用已批准的修复。适用于审查设计文档、README、功能规格说明、实施计划，或验证文档完整性与语气风格。
---

# Goldfish Review：循环（编排驱动器）

在 Codex 或 ChatGPT Work 中运行时，请先阅读[Codex 集成](../../docs/codex.md)。
在 Claude Code 或 Cowork 中运行时，请先阅读 `${CLAUDE_PLUGIN_ROOT}/docs/claude.md`。

## 概述

本技能作为中央编排引擎，负责驱动多智能体审查循环。它协调两种截然不同的智能体记忆模型：

*   **Goldfish（对抗式审计员）**：在隔离、全新的上下文窗口中启动的子智能体，用于在不受历史偏见影响的前提下捕捉隐含假设。
*   **Elephant（持久化裁决者）**：持有机构背景知识的主智能体上下文，负责评估审查发现并应用已批准的修复。

驱动器负责接收参数、解析审查员与标准路径、在每一轮迭代前无条件重新解析目标行范围、根据配置并发启动专门的 Goldfish 审计员，并与 Elephant 上下文协作解决审查发现。

## 委派机制

Goldfish 在没有任何对话历史的全新上下文中运行。请使用你所在运行框架的子智能体工具启动每个子智能体（Antigravity：`invoke_subagent`；Claude Code：`Agent`；Codex：`spawn_agent`）。每个子智能体均定义在 `agents/<file>.md` 中，其 frontmatter 中的 `name`（例如 `egm-zoom-out`）即运行框架注册具名子智能体时所请求的子智能体类型。若框架不支持具名子智能体，则启动一个通用子智能体并指示它首先阅读对应的人格定义文件。将提示词原样传入并等待报告返回。如果你的运行框架不支持嵌套子智能体，请使用直接分派（direct dispatch）替代综合器（synthesizer）。详见 `docs/harnesses.md`。如果你的运行框架没有子智能体工具，请停止并告知用户：在同一上下文中进行的审查不属于 Goldfish 审查。

## 输入参数

调用方或用户只需提供以下精确参数：

*   **`TargetFile`**：目标文档的绝对或相对路径。
*   **`SemanticTarget`**：描述性定位字符串（例如 *"Target the H4 block with SS-ID 'S1.12'"*），或 `full file`。
*   **`Reviewers`**：审查员名称列表（简称或路径）。
*   **`Standards`**：审查员名称到标准名称（简称或路径）的映射。
*   **`GoldfishContext`**：提供给审查员以建立基线的阅读清单（源文件、目录或文档 URL）。调用方传入空列表即视为已提供，切勿再次询问。部分审查员无法直接打开 URL，因此在第一轮开始前，请将每个 URL 的原始页面保存为工作目录（或运行框架的制品目录）下的新文件，并改传其绝对路径。如果某个页面无法保存，请向用户索要本地副本并结束本轮；如果无人可响应（例如无头运行模式），则省略该页面、告知用户并继续执行。

## 路径与标准解析逻辑

解析 `Reviewers` 和 `Standards` 中的名称时：

*   **审查员简称**：将审查员简称（例如 `design_critic`、`structural`、`style`、`implementation_readiness`、`codebase_details`、`comprehension`、`zoom_out`）映射为 `agents/{name}.md`。该人格文件定义了审查员的核心职责、审计维度和输出格式。
*   **标准简称**：将标准简称（例如 `feature-spec-standard`、`implementation-readiness-standard`、`zoom-out-standard`、`heilmeier-standard`、`re-implementation-standard`）映射为 `resources/document_standards/{name}.md`。
*   **自定义路径**：如果名称包含斜杠（`/`），将其视为绝对路径或工作区相对路径并直接读取。

## 执行工作流

### 步骤 1：参数接收与配置交互

评估已提供的输入（`TargetFile`、`SemanticTarget`、`Reviewers`、`Standards`、`GoldfishContext`）。

1.  **识别缺失输入**：确定哪些必填参数缺失。
2.  **交互式引导**：
    *   如果**全部**输入均已齐备，直接进入步骤 2。
    *   如果**部分或全部**输入缺失，通过聊天消息**仅针对缺失项**逐个向用户提问。
3.  **审查员推荐**：
    *   *功能规格说明（Feature Specs）*：推荐 `design_critic`（映射至 `resources/document_standards/feature-spec-standard.md`）与 `structural`（映射至 `resources/document_standards/feature-spec-standard.md`）。
    *   *实施计划（Implementation Plans）*：推荐 `implementation_readiness`（映射至 `resources/document_standards/implementation-readiness-standard.md`）与 `codebase_details`。
4.  **确认配置**：展示汇总后的审查计划（目标、审查员及映射的标准），待用户确认后再继续。

### 步骤 2：打磨循环（迭代周期）

在持续循环中按以下顺序执行：

#### 2.1 无条件目标解析

在每一轮迭代开始前，无条件重新读取并扫描 `TargetFile`，利用稳定的 `SemanticTarget` 字符串（例如定位目标标题）动态确定更新后的绝对起始与结束行号。这能确保即使文件在先前轮次中被编辑过，范围依然绝对准确。（若指定了 `full file` 模式，则确认全文件行号边界。）

#### 2.2 审查集群执行

1.  **启动子智能体集群**：
    启动子智能体执行审查：
    *   **分层分派（综合器 Synthesizer）**：启动中间层综合器子智能体（`agents/synthesizer.md` / `egm-synthesizer`）。综合器并行启动 Goldfish 审查集群、对发现项去重、写入报告制品，并仅返回一条汇总消息以避免污染根对话的上下文。向其传入下方的“失败审查员”规则以及 `GoldfishContext`，并要求它将这些文件提供给每一位审查员。其汇总必须为每一位被请求的审查员给出明确状态：`completed` 或 `not run`。
    *   **直接分派（扁平集群）**：或者直接启动 `Reviewers` 中指定的每一位审查员子智能体。指示每个子智能体先读取 `agents/{name}.md` 中的人格定义，再在已解析的行范围内对照 `resources/document_standards/` 下指定的标准审计 `TargetFile`，同时提供 `GoldfishContext`。
    *   每位审查员都会产出带有严重级别（🔴 Blocker、🟡 Major、🟢 Nit）、行号、偏差描述及理由的审查发现。
2.  **汇总审查发现**：将所有审查员的发现归集到一个扁平的 `FindingsList` 中。为每条发现分配稳定 ID（`<reviewer>-<round>-<n>`），并记录其所属审查员、严重级别及受影响范围。
3.  **失败审查员处理**：超时、报错或未返回报告的审查员视为未完成审查。对其重试一次。若再次失败，在报告中将其标记为 **not run**。切勿将其统计为“零发现的审查员”。如果综合器汇总中缺少某位被请求审查员的状态，同样将其记录为 not run。

#### 2.3 聚合裁决交接

1.  将 `TargetFile`、当前有效行范围以及聚合后的 `FindingsList` 传递给 **`egm-resolve`** 工作流。
2.  在主 Elephant 上下文中执行裁决工作流：
    *   将各条发现归类为 `CONTEST`（提出异议）或 `PROPOSE FIX`（建议修复）。
    *   使用文件写入工具保存 `goldfish_review_report.md`。
    *   呈现交互式决策门禁（自动接受、继续、逐项交互拆解）。
    *   使用文件编辑工具将已批准的文本修复应用到 `TargetFile`。

#### 2.4 迭代检查与轮次边界

全新审查员每轮采样角度不同，因此即使文档质量不断提升，出现零发现的轮次也十分罕见。请改用以下规则判定收敛：

*   **已了结发现（Settled findings）**：被提出异议或记录为不修复（已接受风险）的发现即视为已了结。跨轮次保留已了结清单。如果新审查员再次提出已了结的发现（相同的受影响范围、相同的问题），不要重新开启它。
*   **已修复发现（Fixed findings）**：应用过修复并不等同于了结。如果后续审查员在同一范围再次提出同一问题，说明修复失败或后续编辑重新引入了该问题，必须重新开启该发现。
*   **干净轮次（Clean round）**：当没有任何审查员提出未了结的 Blocker 或 Major 发现时，该轮即为干净轮次。Nit 不构成阻塞。只要有任意审查员被记为 not run，该轮即不视为干净轮次。干净与否应基于该轮的审查结果、在应用本轮修复之前判定。
*   **已收敛（Converged）**：连续两个干净轮次。仅有一个干净轮次还不够，因为下一位全新审查员可能在同一段文本中发现其他缺口。
*   **上限（Cap）**：5 轮。
*   **震荡（Churn）**：新发现恰好位于某次已应用修复的范围内，且回滚该修复即可消除该发现。

达到收敛时，进入步骤 3。触发上限或震荡时，按严重级别列出简短的未决发现清单，然后仅向用户提出一个问题：接受现状并继续、突破上限继续审查，还是将文档退回起草阶段。

**关键轮次交接要求**：每轮裁决阶段结束后，循环驱动器**必须严格遵守 `egm-resolve` 中的轮次检查点**。驱动器在等待人工回复期间必须保持空闲，仅在用户明确确认希望运行下一轮审查时，才循环回到步骤 2.1。

### 步骤 3：输出边界与最终检查点

完成时（已收敛、用户接受上限或震荡，或手动中止）：

*   **程序化调用方**：若作为 `egm-review` 的子流程运行，请干净退出，将执行权交回父工作流。
*   **手动调用**：在聊天中输出完成摘要：*"审查循环已在 [N] 轮后完成（[converged | accepted at cap | halted]）。未决发现已记录在报告中。您希望进入下一阶段，还是有其他最终问题？"*
