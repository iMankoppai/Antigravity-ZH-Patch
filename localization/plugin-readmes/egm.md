<p align="center">
  <a href="https://egm.dev"><img src="docs/assets/readme-header.svg" width="480" height="116" alt="Elephant-Goldfish Model"></a>
</p>

<p align="center">以大象之记忆设计，以金鱼之视角评审。</p>

<p align="center">
  <a href="#install">安装</a> &ensp;·&ensp;
  <a href="#try-your-first-design">快速开始</a> &ensp;·&ensp;
  <a href="docs/getting_started.md">文档</a> &ensp;·&ensp;
  <a href="https://egm.dev">官网</a>
</p>

<br>

结合上下文打磨构思，以全新视角评审文档。EGM 是一款面向 AI 助手的开源插件。

**Elephant** 掌握你的项目上下文并起草规范文档。**Goldfish** 评审者在脱离先前对话的前提下审查草稿及引用的源材料，帮助暴露隐含假设与盲区。**你**在正式实现之前负责做出架构权衡并批准规范。

内置的起草与设计评审工作流面向软件规范。对于其他类型的文档，可使用 `/egm-review-loop` 选择评审者与评审标准。初始化（Bootstrap）与漂移报告（Drift report）功能适用于软件代码库。

https://github.com/user-attachments/assets/93c799a2-10a3-4266-af02-eb79dd33a9a2

## 安装

选择你的编程智能体。请安装完整插件，以确保其技能可以读取评审者提示词与文档标准。

### ChatGPT 与 Codex 桌面端

在桌面应用中打开[已发布的 EGM 插件](https://chatgpt.com/plugins/plugins_6aeb90f47ec88191a3c107e01d3eb357)并安装。该条目仅限桌面端使用。如需使用 Codex CLI，请运行下方命令。

### Antigravity CLI

```sh
agy plugin install https://github.com/google/elephant-goldfish-model
```

对于 **Antigravity App** 与 **Antigravity for IDEs**（Visual Studio Code 扩展），请运行 `/plugin` 或查看[安装说明](docs/harnesses.md#antigravity-app-and-antigravity-for-ides)。

### Claude Code

```sh
claude plugin marketplace add google/elephant-goldfish-model
claude plugin install egm@egm
```

### Codex CLI

```sh
codex plugin marketplace add google/elephant-goldfish-model
codex plugin add egm@egm
```

安装完成后请开启新会话。对于 **Claude Cowork** 与 **ChatGPT Work**，请参阅[配置指南](docs/harnesses.md)。

## 尝试你的首次设计

在编程智能体中打开你的项目，并挑选一个需要做出设计决策的功能。以下示例为项目添加 Webhook 投递功能：当投递失败或同一事件重复到达时，系统应如何处理？

下方命令均未加前缀。在 Antigravity（agy CLI）与 Claude Code 中，请添加 `/egm:` 前缀，例如 `/egm:egm-brainstorm`。在 agy CLI 1.4.10 中，无前缀名称会自动补全为带前缀的命令（[#220](https://github.com/google/elephant-goldfish-model/issues/220)），但 1.4.8 不会（[#196](https://github.com/google/elephant-goldfish-model/issues/196)），因此建议始终保留前缀。在 Codex 中，请从技能选择器中选取对应的 EGM 技能。头脑风暴与评审需要能够创建全新子智能体的会话环境。

<img src="skills/egm-brainstorm/assets/icon.svg" width="20" height="20" align="top" alt=""> **探索构思**

```text
/egm-brainstorm Add webhook delivery to this project.
```

与智能体讨论需求与权衡方案。全新视角的评审者会对提案提出质疑，随后智能体将达成一致的方向保存至 `concepts_brief.md`。

<img src="skills/egm-draft/assets/icon.svg" width="20" height="20" align="top" alt=""> **起草规范**

```text
/egm-draft
```

智能体将概念简报转化为 `design_draft.md`，并在每个章节完成后暂停，等待你在对话中提供反馈。

<img src="skills/egm-review/assets/icon.svg" width="20" height="20" align="top" alt=""> **评审草稿**

```text
/egm-review design_draft.md
```

请使用智能体返回的草稿路径。

全新视角的评审者会检查设计方案本身、清晰度、与现有代码的契合度以及实施计划。由你决定要处理哪些评审意见。批准设计后，即可让编程智能体着手实现。

请参阅[工作流指南](docs/getting_started.md)了解完整流程，包括如何将已批准的规范保存至 `docs/designs/`。

## 工作原理

<table>
  <thead><tr><th align="left">角色</th><th align="left">上下文</th><th align="left">职责</th></tr></thead>
  <tbody>
    <tr valign="top"><td><strong>Elephant</strong></td><td>你的项目、需求以及先前的决策</td><td>探索问题并起草规范文档。</td></tr>
    <tr valign="top"><td><strong>Goldfish</strong></td><td>文档及其引用的源材料，不含先前对话</td><td>发现缺失的假设、不明确的需求与实现风险。</td></tr>
    <tr valign="top"><td><strong>你</strong></td><td>核心目标与关键约束条件</td><td>权衡取舍、批准设计，并决定构建内容。</td></tr>
  </tbody>
</table>

Goldfish 评审需要全新的子智能体上下文。如果你的智能体无法创建独立子上下文，EGM 会中止评审。评审不能替代测试或人工判断。请参阅[支持的环境与验证限制](docs/harnesses.md#support-status--contributing-other-harnesses)。

## 选择技能

你可以按需使用各项技能，无需严格遵循完整流程顺序。

<table>
  <thead><tr><th align="left">技能</th><th align="left">用途…</th></tr></thead>
  <tbody>
    <tr valign="top"><td width="160" valign="top"><img src="skills/egm-brainstorm/assets/icon.svg" width="20" height="20" alt="" align="top">&nbsp;<a href="skills/egm-brainstorm/SKILL.md">Brainstorm</a></td><td>检验构思并撰写概念简报。</td></tr>
    <tr valign="top"><td width="160" valign="top"><img src="skills/egm-draft/assets/icon.svg" width="20" height="20" alt="" align="top">&nbsp;<a href="skills/egm-draft/SKILL.md">Draft</a></td><td>将简报或已有笔记转化为设计文档。</td></tr>
    <tr valign="top"><td width="160" valign="top"><img src="skills/egm-resolve/assets/icon.svg" width="20" height="20" alt="" align="top">&nbsp;<a href="skills/egm-resolve/SKILL.md">Resolve</a></td><td>逐项处理评审意见并就修改方案达成一致。</td></tr>
    <tr valign="top"><td width="160" valign="top"><img src="skills/egm-bootstrap/assets/icon.svg" width="20" height="20" alt="" align="top">&nbsp;<a href="skills/egm-bootstrap/SKILL.md">Bootstrap</a></td><td>为现有代码库创建或更新文档。</td></tr>
    <tr valign="top"><td width="160" valign="top"><img src="skills/egm-review/assets/icon.svg" width="20" height="20" alt="" align="top">&nbsp;<a href="skills/egm-review/SKILL.md">Review</a></td><td>通过全新智能体分五个阶段评审设计方案。</td></tr>
    <tr valign="top"><td width="160" valign="top"><img src="skills/egm-review-loop/assets/icon.svg" width="20" height="20" alt="" align="top">&nbsp;<a href="skills/egm-review-loop/SKILL.md">Review&nbsp;loop</a></td><td>针对特定评审任务运行一组已配置的评审者。</td></tr>
    <tr valign="top"><td width="160" valign="top"><img src="skills/egm-drift-report/assets/icon.svg" width="20" height="20" alt="" align="top">&nbsp;<a href="skills/egm-drift-report/SKILL.md">Drift&nbsp;report</a></td><td>将已提交的文档与当前源代码进行比对。</td></tr>
  </tbody>
</table>

## 了解更多

- [入门指南](docs/getting_started.md)：工作流与项目目录结构。
- [配置说明](docs/harnesses.md)：安装方法、智能体能力与已知限制。
- [架构设计](https://github.com/google/elephant-goldfish-model/blob/main/docs/designs/architecture.md)：技能与评审者如何协同工作。
- [测试说明](https://github.com/google/elephant-goldfish-model/blob/main/TESTING.md)：检查项、执行记录与验证限制。
- [Dave Rensin 的原始文章](https://medium.com/@drensin/elephants-goldfish-and-the-new-golden-age-of-software-engineering-c33641a48874)：EGM 背后的核心理念。

## 参与贡献

请参阅[无障碍声明](https://github.com/google/elephant-goldfish-model/blob/main/ACCESSIBILITY.md)，了解无障碍目标、已知限制及障碍反馈方式。

提交 PR 请阅读[贡献指南](https://github.com/google/elephant-goldfish-model/blob/main/CONTRIBUTING.md)，报告缺陷请前往 [Issues](https://github.com/google/elephant-goldfish-model/issues)，提问与交流请前往 [Discussions](https://github.com/google/elephant-goldfish-model/discussions)。

## 许可证

[Apache 2.0](LICENSE)。本项目并非 Google 官方支持的产品。
