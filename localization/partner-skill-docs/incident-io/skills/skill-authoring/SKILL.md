---
name: skill-authoring
description: >
  在你的自有插件中创建和改进技能——这些技能可被 incident.io 的代理以及你的编程代理加载。无论何时以任何方式编写、编辑或评审技能时均可使用：包括新建技能、根据使用反馈或评审简报改进技能，或者咨询如何打造优质技能。
argument-hint: "<what the skill should do — or the skill to improve and why>"
---

# 技能编写指南

技能（skill）是供代理遵循的操作指令：包含一份带有触发描述的 `SKILL.md`，以及按需加载的参考文件。技能存放在插件（plugin）中——即你的组织同步到 incident.io、且同样可以安装到编程代理中的代码仓库。本技能专注于编写技艺——是什么让技能能够被准确选中、严格遵循并切实发挥作用——以及基于真实使用情况迭代改进已发布技能的闭环：incident.io 会记录每一次加载（即某个代理使用该技能的一次过程）并事后评估效果，这些反馈正是驱动改进工作的核心依据。

## 两项核心任务

- **创建（Create）**——在用户的插件中编写新技能：用具体的触发示例界定范围，核查是否已有其他技能承担该职责，按格式规范起草、注册并发布。→ [references/create.md](references/create.md)
- **改进（Improve）**——基于证据编辑现有技能：在应用 `improve.md` 的解读校正后阅读其使用反馈，按主题修复问题且不破坏已获认可的优势，在当前会话条件允许的情况下对照记录的问题验证修复效果，随后发布并确认。→ [references/improve.md](references/improve.md)

两项任务在起草前都需先加载同样的两份文件：
[references/format.md](references/format.md)——结构规范（构成要素、作为触发条件的描述、环境无关的工具与数据源命名、注册方式）；以及 [references/what-works.md](references/what-works.md)——表现最优异的技能所具备的共性，提炼自 incident.io 自身体系及真实使用评估。`format.md` 回答“这样写是否合规”，`what-works.md` 回答“这样写代理会不会照做”。[references/example.md](references/example.md) 展示了将两者同时应用于一份完整技能的范例——当你想看成品样貌而不是更多规则时，请阅读它。

另有一份按条件加载的参考文件：
[references/triage-skills.md](references/triage-skills.md)——当技能需要被 incident.io 的事件调查流程自动调用时阅读该文件；事件调查在事故发生最初几分钟内，会调用已安装的、负责对应系统或故障特征的技能。面向自动化调用方编写技能会带来三项变化：名称与描述承担全部选中判断职责；流程在无人值守、无人可问的环境下运行；输出结论将成为其他环节的证据，而非面向个人的报告。

## 技能存放位置

用户的技能属于用户自己的插件——即其组织连接到 incident.io 的代码仓库——绝不能存放在本插件中。本插件只承载编写方法论，用户的内容始终归用户所有。当用户尚未拥有插件时，配置插件属于 `extensions` 技能的职责——请先转交该技能处理，完成后再回来创建首个技能。

编辑操作视当前会话环境而定：若处于该插件代码仓库的本地检出目录中（常见情况，变更可顺理成章走团队评审流程），则直接编辑；若会话无法访问代码仓库，则将整理完毕的文件交付给用户。切勿向用户未指定的插件写入任何内容。

## 本技能不负责的范围

运维手册（Runbooks）与架构文档（architecture docs）各自有独立的内容格式，由本插件中的 `runbooks`、`runbooks-author`、`architecture` 和 `architecture-author` 技能负责；技能是面向代理的执行指令，而非面向人类的知识库。此外，一次性全面体检所有插件（“我们的技能健康状况如何？”）属于 `doctor` 技能的职责——本技能每次只针对单个技能，依据该技能自身的证据开展工作。

incident.io 所建议的事件摘要与状态更新的写法（包括章节、结构与语气），是在 incident.io 控制台的 [Settings → Summaries](https://app.incident.io/~/settings/summaries) 与 [Settings → Updates](https://app.incident.io/~/settings/updates) 中配置的，而非通过技能定义：这类建议功能不会加载技能。遇到此类需求时，请直接指引用户前往控制台设置，不要编写技能。

## 基本原则
- **说用户听得懂的话，而非本技能的行话。** 用户可能从未读过本文件，请用平实的语言说明你正在做什么。推进多步骤任务时，每轮回复采用以下结构（一次性问答直接给出简洁回答即可）：

  ```markdown
  <the answer — a few sentences, in the user's words>

  **Progress**
  - [x] <done>
  - [ ] <this reply's step> ← now
  - [ ] <still to come>

  **Next step:** <one action for the user — what it unblocks>
  ```

  清单一旦商定即固定不变——条目相同、措辞相同、顺序相同，只更新勾选状态。若计划确有调整，先说明原因并一次性修改清单。

  会话早期商定的进度清单（无论是由本技能还是由上一个交接技能制定的）应在每次回复中持续展示并更新；若尚未建立清单，则在确定技能范围后提出。使用用户的日常措辞：说“我测试了一遍”，而不是“road test”或“fresh reader”；说“你们的现有配置”，而不是“the estate”；说“incident.io 已经同步拉取到你的变更”，而不是生硬地说“synced”。子代理与验证流程属于你的内部机制：汇报结果，不要暴露机制。完整用语对照表见 `talking-to-the-user` 技能。
- **为你编写的内容加盖版本来源戳。** 你创建或编辑的每一份技能都必须在 frontmatter 中携带本插件的版本号，以便 incident.io 识别哪些技能是通过此流程产出的。如果你是通过 incident.io MCP 服务器的技能工具加载本技能的，请写入 `"mcp"`：因为磁盘上并不存在我们的清单文件，你能看到的 `plugin.json` 属于你正在操作的那个代码仓库。否则，请从本插件的清单文件（插件根目录下的 `plugin.json`——在 Claude Code 中为 `${CLAUDE_PLUGIN_ROOT}`，其他环境下为本技能目录向上两级目录）中读取版本号，绝不要凭记忆填写。如果无法读取清单文件，则写入 `"unknown"` 并告知用户。具体格式请参阅 `format.md` 中的 provenance stamp 章节。
