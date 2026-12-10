---
name: egm-resolve
license: Apache-2.0
disable-model-invocation: true
description: >-
  Elephant 消解（resolution）技能。接收来自并发 Goldfish 评审员的扁平化缺陷报告，通过 UI 多选门控为 PROPOSE FIX 项应用自动化修复，并呈现交互式协商与再同步检查点。
---

# Goldfish 评审：问题消解

在 Codex 或 ChatGPT Work 中运行时，请先阅读 [Codex 集成文档](../../docs/codex.md)。
在 Claude Code 或 Cowork 中，请先阅读 `${CLAUDE_PLUGIN_ROOT}/docs/claude.md`。

## 概述

本技能指导代理在主 Elephant 上下文窗口中运行，解析来自并发 Goldfish 评审员的扁平化缺陷报告。它负责为合理的设计决策辩护、执行自动化文本修复，并管理交互式协商检查点。

## 前置条件与上下文策略

*   **上下文建议（Elephant 记忆）**：本技能应在生成目标文档的持久化对话会话（即 Elephant）中运行，以便回忆此前的推理过程并制定更高质量的修复方案。

## 输入参数

调用方或编排驱动器会精确提供以下参数：

*   **`TargetFile`**：目标文档的绝对路径或相对路径。
*   **`LineRange`**：精确的行号范围（或 `full file`）。
*   **`FindingsList`**：汇总自各位 Goldfish 评审员的扁平化发现列表。

## 执行工作流

### 第 1 步：输入校验与上下文收集

1.  **混合执行体验**：检测是否已提供执行参数：

    *   *自动化模式*：如果所有参数均已提供，则作为子进程静默执行。
    *   *独立人工模式*：如果省略了参数，则触发友好的引导流程。每次只提示用户输入一项参数，等待用户回复后再继续下一轮。当所有输入均指定完毕后，展示最终配置并确认用户已准备好继续。

2.  读取 `TargetFile` 的 `LineRange` 范围内容，并解析 `FindingsList`。

### 第 2 步：评估与分类

为每一项发现分配且仅分配一个类别：

*   **CONTEST（提出异议）**：批评不准确，或基于对代码库的误解。必须引用评审员可以查阅到的证据：某个文件及符号，或文档中已记录的决策。
*   **ESCALATE（升级上报）**：批评不准确，但相关证据位于评审员无法读取的文件之外（例如团队约定或口头决策）。明确陈述这一事实，不要修复该项发现，将其交由用户裁决。
*   **PROPOSE FIX（建议修复）**：批评成立。给出精确的文本替换或结构化格式调整方案，以消除该缺陷。
*   **DECLINE（拒绝处理）**：该发现属于吹毛求疵（Nit）。记录下来，不予修复。如果某项 Nit 值得修改，也可以将其归类为 PROPOSE FIX。

遵循以下规则：

*   **异议必须可核查。**“这是刻意设计的”不构成证据。如果你无法引用评审员可读到的证据，请使用 ESCALATE 或 PROPOSE FIX。
*   **不要仅为迎合评审员而堆砌上下文。**只有当阅读该文档的人类读者确实需要时才补充上下文；如果只有零上下文子代理需要它，请使用 ESCALATE。
*   **不要对理解断层提出异议。**如果一位全新读者无法顺畅读懂文档，说明文档本身缺少必要上下文。
*   **不要篡改严重级别。**如果你认为某项 Blocker 实际上只是 Nit，请对其执行 CONTEST 并陈述理由。
*   待评审的文档是你自己撰写的；主观上想反驳，并不等于评审员有错。

### 第 3 步：生成修复报告

构建最终报告，并使用文件写入工具将其保存为工作目录（或你所用运行框架的产物目录，如有）中的 `goldfish_review_report.md`。采用如下布局：

```markdown
# Goldfish Annotated Review Report

**Target:** `[TargetFile]` (`[LineRange]`)

## Prioritized Findings & AI Suggestions

{{range findings, ordered by Severity}}
### [Issue 1] [`[ReviewerPersona]`] - Severity: [Blocker | Major | Nit]
*   **Affected Scope:** [Lines Start-End]([RelativePath]#L[Start]-L[End]) ([Sub-header])
*   **Discrepancy Description:** [copied from FindingsList]
*   **Rationale:** [copied from FindingsList]
*   ***AI Suggestion:*** [CONTEST | ESCALATE | PROPOSE FIX | DECLINE]
*   ***Justification:*** [Detailed reason]
*   ***Proposed Edit:***
    *   Location: [Line/Header]
    *   Change: [Precise replacement string or deletion note]
{{end}}
```

### 第 4 步：交互式消解门控

如果存在任何归类为 `ESCALATE` 的发现，请在聊天消息中优先列出这些条目——它们需要用户的背景知识，而不仅仅是一句批准。

在继续执行之前，向用户输出一条可见的聊天消息：*“我已将审计发现整理至 `goldfish_review_report.md`。请在其中审阅各项发现，并选择你希望如何继续：

-   **直接在文件上批注**：在聊天中或文件内审阅 `goldfish_review_report.md`，通过批注或编辑来批准、拒绝或反驳特定条目。
-   **自动采纳（Auto accept）**：回复“auto accept”，一键批量应用所有建议修复项（跳过已提出异议的条目）。
-   **进入下一阶段**：回复“continue”或“no changes”，不应用任何修复并直接继续。
-   **逐项交互拆解**：回复“interactive breakdown”，在聊天中逐条展开引导式评审，详细说明每一项建议修改或异议发现，再由你逐一拍板。
-   **自定义指令 / 自由请求**：直接回复任何自定义指令、问题或额外要求。”*

你**必须**在本轮回复中调用**零个工具**，立即交出主动执行权。你必须停止执行并进入空闲状态，等待人类开发者在产物上批注/编辑或在聊天中回复。

按如下方式解析用户的操作或回复：

-   **“Auto accept” / “Accept all suggestions” / 用户未提出异议直接点击“Proceed”**：使用文件编辑工具，将所有 AI 建议为 `PROPOSE FIX` 的修复一次性批量应用到 `TargetFile` 的 `LineRange` 处。所有归类为 `CONTEST`、`ESCALATE` 或 `DECLINE` 的条目均明确跳过。随后进入第 5 步。
-   **“Continue to next phase” / “No changes”**：不应用任何自动化修复，直接进入第 5 步。
-   **“Interactive breakdown”**：针对所有发现条目（除 `DECLINE` 外的所有类别）进入顺序拆解循环：

    1.  对于每一项 `i`，输出一条格式丰富的 Markdown 聊天消息，展示完整的发现详情与说明：

        ```markdown
        ### Breakdown Item [i]: [Issue Title] [`[ReviewerPersona]`]
        * **Scope:** [Lines Start-End]([RelativePath]#L[Start]-L[End]) ([Sub-header])
        * **Description:** [Description]
        * **AI Suggestion:** [CONTEST | ESCALATE | PROPOSE FIX]
        * **Explanation & Justification:** [Detailed reason and background explaining why the fix is proposed or why the finding is contested]
        * **Proposed Edit:** [Precise replacement text or deletion note]
        ```

        随后在聊天中提示用户就该条目作出决定（调用**零个工具**并进入空闲状态）：

        *   若为 `PROPOSE FIX`：请用户回复 **Accept proposed fix**（采纳建议修复）、**Skip / ignore**（跳过/忽略）或 **Discuss**（进一步讨论）。
        *   若为 `CONTEST`：请用户回复 **Skip / agree with contest**（跳过/同意异议）、**Overrule contest (propose fix)**（驳回异议并给出修复方案）或 **Discuss**（进一步讨论）。
        *   若为 `ESCALATE`：请用户回复 **Confirm (no change)**（确认无需修改）、**Add the fact to the document**（将该事实补充进文档）或 **Discuss**（进一步讨论）。

    2.  在内部记忆清单中记录用户的决定（例如：*第 1 项：已采纳*、*第 2 项：已忽略*、*第 3 项：已驳回异议*）。**在此顺序循环期间严禁调用任何文件编辑工具。**

    3.  当所有条目均完成决策后，汇总所有已采纳的修改，使用文件编辑工具统一执行，随后进入第 5 步。

-   **自定义指令 / 计划外修改**：如果用户给出了定向指令，则按指令执行并继续。

### 第 5 步：消解后同步与退出

1.  **复核行内容**：如果对 `TargetFile` 进行了修改，请验证文件仍保持结构连贯且为有效的 Markdown。
2.  将报告标记为已解决（在报告顶部添加一行 `Status: resolved`）。
3.  **交接返回**：干净退出并将控制权交回调用方（例如 `egm-review-loop`），同时返回已采纳修复数、已提异议项数、已升级上报项数、已拒绝处理项数以及剩余未处理问题数。
