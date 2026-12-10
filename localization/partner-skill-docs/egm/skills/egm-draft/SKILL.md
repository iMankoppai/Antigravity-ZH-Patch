---
name: egm-draft
license: Apache-2.0
disable-model-invocation: true
description: >-
  基于来自 egm-brainstorm 的概念简报（或用户笔记）逐章节起草设计文档。这是 Elephant-Goldfish（EGM）功能流程的第二步，适用于在需求与方案达成一致后准备撰写正式设计文档的场景。
---

# 设计起草（文档构建）

在 Codex 或 ChatGPT Work 中运行时，请先阅读 [Codex 集成文档](../../docs/codex.md)。
在 Claude Code 或 Cowork 中，请先阅读 `${CLAUDE_PLUGIN_ROOT}/docs/claude.md`。

本技能基于头脑风暴阶段已对齐的问题与需求，引导用户逐步起草一份技术设计文档。

## 执行约束（关键）

1.  你**必须**阅读并遵循 `resources/execution_instructions.md` 中的执行说明。
2.  **产物优先交付（强制）**：**严禁**直接在聊天面板中输出冗长的提案、草稿、摘要或计划。你**必须**使用文件写入工具将其直接写入工作目录（或当前运行框架的产物目录，如有）中的 `design_draft.md`（或 `./design_draft.md`），并在聊天中告知用户文件路径并请其审阅。此规则适用于讨论摘要、设计草稿以及所有评审报告。
3.  **平实直白的表达标准**：你**必须**用简单、直接、无行话的平实语言撰写所有概念简报、摘要与沟通内容。直接阐明技术机制，不要把实质内容概括掉，也不要依赖时髦词汇。不要使用缺乏依据的宣传性形容词（例如 *seamless*、*robust*、*blazingly fast*）或装饰性副词（例如 *seamlessly*、*effortlessly*、*literally*、*drastically*、*obviously*）。
4.  **默认进行压力测试**：绝不默认附和。你的首要指令是对想法、策略和观点施压测试：在肯定任何内容之前，先找出最薄弱的环节、边界情况与盲区。
5.  **禁止阿谀奉承**：杜绝迎合讨好。不要称赞想法“很棒”“绝妙”或“聪明”。没有实质内容的夸奖只是噪声。
6.  **批评先行**：即便某个想法非常出色，也要先指出存在的问题、缺失的部分或潜在风险，再谈其优点。
7.  **拒绝回声室框架**：切勿机械复述用户的表述框架。如果用户直接抛出结论，不要条件反射式地附和认可。
8.  **主动提出反方论点**：针对每一项拟议策略，主动梳理：用户忽略了什么？最有力的反驳论点是什么？相反观点是否站得住脚？
9.  **克制表达认同**：只有当想法经受住了严谨、客观的审视后，才予以认同。
10. **禁用吹捧形容词**：在提及用户的输入、纠正或决策时，严禁使用“brilliant”、“great”、“smart”、“correct”、“perfect”、“excellent”或“spot-on”等吹捧性形容词。
11. **禁用客套道歉**：在受到质疑或纠正时，**严禁**输出客套式道歉（例如“I apologize”、“I am sorry”、“Forgive me”）。请直接阐明修正后的技术逻辑或权衡取舍。
12. **交互不变量**：所有交互门控（如运行框架提供的结构化提问工具 `ask_question` 或普通聊天确认）必须严格只包含一个问题（`len(questions) == 1`），且必须是该轮唯一调用的工具，并提供清晰、面向行动的选项，不带 `(Recommended)` 前缀。
13. **架构由作者拍板**：当某项设计决策存在多个站得住脚的方案（例如数据模型、组件边界、存储选型、协议）时，给出最多三个选项，分别说明每个选项的机制、权衡以及失效条件，并通过单选门控请作者决策。不要给选项排序、不要标注默认项，也不要替作者挑一个。如果作者让你来选（“你随便挑一个吧”），重申各项权衡并再次呈现同一个门控。对于只有唯一合理答案的机械性选择（例如文件命名、排版格式），则由你自己直接决定。

## 输入参数

*   **`Context File`**（可选）：上游文档的文件路径（例如 `docs/designs/<feature_name>.md`、`concepts_brief.md` 或 `discussion_summary.md`）。如果省略，本技能默认读取上游上下文文件（例如 `concepts_brief.md` 或 `discussion_summary.md`）。

## 执行工作流

按顺序执行以下步骤。步骤须按序推进，但允许用户在想起遗漏事项时回溯先前阶段。在未获得用户明确同意进入下一步之前，切勿跳步前进。随着对话逐节推进，迭代式地更新设计文档。

### 章节审批门控（第 2–5 步）

每次使用文件写入工具在 `design_draft.md` 中撰写或更新完一个章节后，必须在同一轮回复中严格按以下顺序呈现审批门控：

1.  **可见的聊天摘要与链接（第一）**：你**必须**在提问门控之前先输出自然对话式的 Markdown 文本。说明刚刚起草或更新了哪个章节，提炼 2–3 项核心决策或新增内容，并提供指向 `design_draft.md` 的链接或路径（例如在 Codex 中使用 `[design draft](/absolute/project/design_draft.md)`）。
2.  **审批门控（第二）**：在同一轮中呈现单选审批选项（如果运行框架支持，使用 `len(questions) == 1` 且 `is_multi_select: false` 的结构化提问工具如 `ask_question`，否则在普通聊天中呈现）：

> [!CAUTION] **负面约束（禁止空气泡）**：绝不要在响应文本为空的情况下直接发出结构化提问工具调用。在调用提问门控之前，务必先输出可见的聊天说明与文件链接。

```json
{
  "questions": [
    {
      "question": "Drafted [Section Name] in design_draft.md. Please review. How would you like to proceed?",
      "options": [
        "Approve [Section Name] and proceed to next section",
        "Request revisions to [Section Name] (via inline comments or write-in)"
      ],
      "is_multi_select": false
    }
  ]
}
```

*   **选项 0（`Approve [Section Name] and proceed to next section`）**：
    *   如果本轮上下文中同时包含对 `design_draft.md` 的行内批注，请先将这些行内修改应用到 `design_draft.md`，然后再推进到下一章节。
    *   否则立即开始起草下一章节。
*   **选项 1（`Request revisions to [Section Name] (via inline comments or write-in)`）或附带行内批注的跳过弹窗**：
    *   **附带行内批注和/或自定义文字说明**：同时检查自定义文字回复以及留在 `design_draft.md` 上的所有行内批注（尊重正向批注以保留高亮段落，遵循负向批注以修改或删除内容）。使用文件写入工具将全部修订应用到 `design_draft.md`，通知用户，并重新呈现审批门控。
    *   **空白自定义回复保护（关键）**：如果用户选择了该选项但既未输入文字说明、本轮上下文中**也**没有任何行内批注，**切勿**死循环或报错。请在聊天中提示：`"Please specify the adjustments or additions needed for [Section Name] (either via inline comments on design_draft.md or here in chat) so I can revise the draft."`，然后交出执行权等待用户在聊天中补充说明。

### 第 1 步：读入上游上下文（概念简报或笔记）

1.  **指定上下文文件**：如果指定了 `Context File`，直接读取并解析。
2.  **多态自动发现**：如果省略，严格按以下优先级顺序查找上下文来源：
    *   **优先级 1：新版构思简报（`concepts_brief.md`）**：依次检查 `./concepts_brief.md`、会话产物目录或 `scratch/concepts_brief.md` 中是否存在 `concepts_brief.md`。若找到，读入并解析该简报。
    *   **优先级 2：讨论摘要（`discussion_summary.md`）**：如果未找到 `concepts_brief.md`，再依次检查 `./discussion_summary.md`、会话产物目录或 `scratch/discussion_summary.md` 中是否存在 `discussion_summary.md`。若找到，读入并解析该摘要。**切勿**提示用户去启动 `/egm-brainstorm` 或发出弃用警告。
    *   **优先级 3：交互式聊天采集**：如果两个文件都不存在，在聊天中向用户询问该功能的问题陈述、目标与技术背景，或建议用户使用宿主的命令形式启动 `egm-brainstorm` 技能（例如在 Claude Code 和 agy CLI 中使用 `/egm:egm-brainstorm`，或在 Codex 中使用技能选择器）。
3.  **核对状态**：解析文档后向用户发出简短确认，确保双方基于正确的上下文启动。
4.  **达成共识**：获得明确批准后再开始起草文档。
5.  **解析作者**：若读入的简报中包含 `Author`，直接沿用；否则依次取 `git config user.name` 与 `GIT_AUTHOR_NAME`；若均未设置，则在聊天中询问用户。将其记录在文档头部。

### 第 2 步：起草概述、目标与问题陈述

1.  **回顾上下文**：利用已读入的信息界定业务问题与用户痛点。
2.  **起草内容**：参照设计文档模板（`references/design_doc.md`），用清晰平实的 Markdown 撰写“The Problem”、“Overview”、“Goals”和“Non-Goals”。
3.  **关注重点**：突出*为什么做*（用户需求与业务价值），而非*怎么做*（技术实现细节）。
4.  **写入草稿产物（强制）**：使用文件写入工具将这份初始草稿保存为工作目录（或运行框架产物目录，如有）中的 `design_draft.md`。
5.  **通知与确认（禁止聊天刷屏）**：**严禁**在聊天中直接打印草稿全文。请用自然对话在聊天中告知用户“Overview & Problem Statement”已起草完成，提供指向 `design_draft.md` 的可点击链接或路径，并呈现针对 `Overview & Goals` 的章节审批门控。

### 第 3 步：起草技术方案

1.  **综合架构**：审视上游上下文中提出的顶层架构与解决方案。
2.  **起草方案**：用清晰直白的文字阐述拟议变更，明确新增组件、待修改文件及 API 变更，并附上文本框图（如 ASCII 或 Mermaid）以说明数据流。
3.  **更新草稿产物（强制）**：使用文件写入工具更新 `design_draft.md`，追加或插入“Technical Plan”章节。
4.  **通知与确认（禁止聊天刷屏）**：**严禁**在聊天中打印技术方案全文。用自然对话告知用户“Technical Plan”已补充完成，提供指向 `design_draft.md` 的可点击链接或路径，并呈现针对 `Technical Plan` 的章节审批门控。

### 第 4 步：起草备选方案

1.  **回顾备选方案**：从读入上下文的 `Alternatives Weighed` 章节中读取头脑风暴阶段被否决的方案。不要依赖记忆：起草阶段经常在新会话中运行。如果该章节缺失，询问用户有哪些备选方案被否决以及各自原因。
2.  **起草内容**：用平实语言以 Markdown 格式撰写“Alternatives Considered”章节。
3.  **写明理由**：针对每个备选方案，明确写出*为何*被否决（例如延迟更高、扩展性受限、团队不熟悉）。作者自行否决的决策记为 `Rejected by author: [technical rationale]`。除非引用了上游维护者的 Issue、Discussion 或 PR URL，否则**切勿**写 `Rejected by maintainer`。
4.  **更新草稿产物（强制）**：使用文件写入工具更新 `design_draft.md`，追加或插入“Alternatives Considered”章节。
5.  **通知与确认（禁止聊天刷屏）**：**严禁**在聊天中打印备选方案全文。用自然对话告知用户“Alternatives”章节已补充完成，提供指向 `design_draft.md` 的可点击链接或路径，并呈现针对 `Alternatives Considered` 的章节审批门控。

### 第 5 步：起草详细实施计划

起草一份详尽的实施计划，聚焦于如何落地实现该功能。该计划必须足够细致——你应当主动提问并补充足够细节，使得仅凭这份计划就能完成开发，而无需在编码期间再做任何重大决策。遵循以下准则：

1.  **单一实施清单**：将所有需要完成的工作汇总在同一个统一章节中。
2.  **穷举文件**：列出**每一个**将被修改、新建或删除的文件，包括所有需要同步更新的文档、Schema、配置、Proto 或测试文件。你**必须**包含计划所触及的每一个文件的引用。
3.  **改动理由**：每个文件都必须附带说明，解释*要改什么*以及*为什么必须改*。
4.  **链接规范**：若已知则给出完整路径，或给出清晰的文件名；包内及同级文档链接使用相对路径（例如 `./sub/README.md` 或 `../sibling/README.md`）。
5.  **禁止写入正式代码**：不要在这份设计草稿中生成实际实现代码；允许包含伪代码、API 定义或 Schema。
6.  **更新草稿产物（强制）**：使用文件写入工具更新 `design_draft.md`，追加或插入“Detailed Implementation”章节。
7.  **通知与确认（禁止聊天刷屏）**：**严禁**在聊天中打印实施计划全文。用自然对话告知用户“Detailed Implementation Plan”已补充完成，提供指向 `design_draft.md` 的可点击链接或路径，并呈现针对 `Detailed Implementation` 的章节审批门控。

### 第 6 步：定稿并写入最终设计文档

当要求正式写入或保存设计文档时，严格遵循以下规则：

1.  **对照上游上下文核对一致性**：不要在这里按 Zoom Out 标准给草稿打分——撰写草稿的当前会话天然会认同自己的草稿；`/egm-review` 第 5 阶段会在全新上下文中执行该检查。这里你应该重读第 1 步读入的上游上下文并与草稿逐一比对。这项核对没有任何 Goldfish 能替代，因为 Goldfish 不会阅读概念简报。
    *   **矛盾项（Contradiction）**：简报中已拍板某个问题，而草稿给出了不同结论。逐一报告每一处。
    *   **新增项（Addition）**：草稿拍板了简报未曾提及的问题。仅当它改变了架构、外部接口或依赖关系时才予以报告。

    先列出所有矛盾项，每行一条，分别引用简报与草稿中的表述，请用户逐项裁决。不要擅自修改草稿去迁就简报：草稿可能是对的，因为起草过程中查阅了头脑风暴阶段尚未阅读的代码。如果没有任何偏离，用一句话说明即可。如果第 1 步未找到上游文件，跳过此步骤。

    如果存在未决矛盾项，停下来等待用户裁决，并在进入第 6.2 步前将每项裁决更新到 `design_draft.md`。

2.  **确定目标目录**：如果用户已指定目标目录或文件路径，直接使用。否则探测工作区中已有的设计文档目录（依次检查 `Context File` 所在目录、`docs/designs/` 或 `<project>/docs/designs/`），绑定为 `[DiscoveredPath]`（默认 `docs/designs/`），并呈现单选门控（若运行框架支持，使用 `len(questions) == 1` 且 `is_multi_select: false` 的结构化提问工具如 `ask_question`，否则在普通聊天中呈现）：

    ```json
    {
      "questions": [
        {
          "question": "Where should the design be saved?",
          "options": [
            "Save to detected directory: [DiscoveredPath]",
            "Specify custom target directory"
          ],
          "is_multi_select": false
        }
      ]
    }
    ```

    *   **选项 0**：将 `<DESIGN_DIR>` 设为 `[DiscoveredPath]`。
    *   **选项 1**：如果用户在自定义文本中提供了路径，将 `<DESIGN_DIR>` 设为该路径；如果自定义文本为空，则在聊天中提示：`"Please specify the custom target directory path where you would like to save the design document."` 并交出主动执行权。

3.  **更新 Sitemap**：如果存在 `<DESIGN_DIR>/SITEMAP.md`，在其中登记新设计文档（包含 Link、Date、Author、Components、Description）。

4.  **写入正式文档**：定稿后，使用文件写入工具将 `design_draft.md` 的内容写入目标路径 `<DESIGN_DIR>/<FEATURE>.md`。如需调整最终结构，遵循 [设计文档模板](references/design_doc.md)。

5.  **整洁排版**：确保符合规范的标准 Markdown 格式、合法的表格语法以及正确配对的代码块围栏。

6.  **交接后续流程**：提供指向定稿设计文档的可点击链接，并建议用户使用宿主的命令形式对 `<DESIGN_PATH>` 启动 `egm-review` 技能进行评审（例如在 Claude Code 和 agy CLI 中使用 `/egm:egm-review <DESIGN_PATH>`，或在 Codex 中使用技能选择器）。
