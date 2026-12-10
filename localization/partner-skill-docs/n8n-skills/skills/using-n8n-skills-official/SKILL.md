---
name: using-n8n-skills-official
description: 当操作 n8n 工作流或 Agents 时使用。加载官方 n8n 路由协议以及任务所需的各项能力技能。
---

在执行任何 n8n 操作之前，请先完整阅读参考文件 [PROTOCOL.md](PROTOCOL.md)。其中包含共享路由规则与 MCP 工具参考。

当协议指示调用 Skill 工具时，使用可用的文件读取工具阅读已安装对应技能的 `SKILL.md`。如果该读取器支持，请设置 `IsSkillFile: true`。在满足触发条件时继续阅读所链接的参考文件。上下文压缩后，请重新加载协议以及下一步操作所需的技能。
