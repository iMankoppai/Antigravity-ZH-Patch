---
name: n8n-extending-mcp-official
description: '当你想将 n8n 工作流暴露为编码智能体可调用的工具时使用。涵盖两类场景：(1) 封装 MCP 尚未原生暴露的 n8n API 能力：删除文件夹、创建/重命名项目、重命名/删除标签、获取实例元数据、创建凭据；(2) 将通用工作流暴露为智能体工具：调用第三方 API、运行业务逻辑或执行任何你希望智能体按需触发的任务。触发词包括 "expose as MCP tool"、"build a tool for my agent"、"I need to know X"（X 非现有 MCP 工具）、"delete folder"、"rename tag" 或任何能力缺口。'
---

<!-- TEMPORARY: 每当 n8n 新增 MCP 能力时同步更新；下文列出的多项缺失功能即将上线 -->
# 扩展 n8n MCP 能力

任何开启了 MCP 访问权限的 n8n 工作流都可以变成编码智能体按名称调用的工具。常见两类场景：

1. **封装 MCP 尚未暴露的 n8n 能力。** 当前 MCP 已覆盖工作流 CRUD、校验、执行、Data Tables、凭据列表、执行检索、文件夹创建/重命名/移动与文件夹/项目列表、标签列表与绑定/解绑。仍缺失的能力包括：删除文件夹、创建/重命名项目、重命名/删除标签、实例元数据、创建凭据。可以构建一个调用 n8n REST API 的工作流，并将其暴露为智能体工具。
2. **将通用工作流暴露为工具。** 与 n8n 自身无关的工作流（调用第三方 API、运行内部业务逻辑、查询私有系统）同样可以开启 MCP 调用，让智能体在编码会话中直接执行真实操作。

MCP 会像调用原生工具一样调用该工作流：入参进入 `Execute Workflow Trigger`，出参取自工作流的最后一个节点。

## 何时采用此方案

场景 1（封装 n8n 能力）：

- 删除文件夹与项目创建/重命名：无原生 MCP 工具。文件夹的创建/重命名/移动以及将工作流移入文件夹在已注册实例上现已有原生 MCP 工具（`create_folder`、`update_folder`、`move_workflows_to_folder`），但删除仍需调用 REST API。
- 标签重命名/删除：MCP 支持列出标签（`list_workflow_tags`）及绑定/解绑标签（`update_workflow` 的 `addTags`/`removeTags`，未知名称会自动创建），但无法重命名或删除标签实体，需调用 REST API。
- 实例元数据（限额、套餐信息、已配置集成）：无原生 MCP 工具。
- 创建凭据：已有 REST API（`POST /credentials`），但尚无 MCP 工具。
- 任何 MCP 尚未原生开放的 n8n API 操作。

场景 2（通用智能体工具）：

- 频繁重复的智能体任务，与其每次重新口述，不如固化成工作流（查询、格式化、发送）。
- 针对智能体无权直连的系统执行操作（私有 API、内部服务、第三方集成）。
- 任何希望未来会话直接按名调用、无需重新推导实现的能力。

以下情况不应使用本方案：

- 一次性提问——直接问用户即可。
- MCP 已经原生提供的功能。

## 不可妥协的原则

1. **构建前必须征得用户同意。** 这会在用户实例上创建新工作流并关联凭据，必须获得明确许可。
2. **凭据一律走凭据系统，绝不写入文本字段。** 与 n8n 其他所有地方保持相同安全红线。详见 `n8n-credentials-and-security-official`。

## 执行规范

- **先搜索是否已有现成封装。** 执行 `search_workflows({ tags: ['tool'] })` 并按能力关键词检索。如有匹配，直接复用而非重复建设。
- **针对场景 1，构建为无状态、可查询的工具。** 接收输入、调用 n8n API、返回结果，不产生额外副作用。场景 2 可以有合法副作用（发送、写入），但必须在工具描述中明确写清。
- **主动提出由你直接编辑智能体的上下文文件**（`CLAUDE.md`、`AGENTS.md`、`GEMINI.md` 等用户智能体在会话启动时读取的文件），为新工具登记条目。你手头就有 Edit/Write 工具，完全没必要让用户手动复制粘贴片段。因涉及用户配置文件，先征询许可，获批后直接修改。

## 端到端流程

```
1. User asks for a capability (missing MCP feature, or a workflow they want
   the agent to be able to invoke).
2. You: "I can build a workflow that exposes this as a tool the MCP can call.
   Want me to create it?"
3. User: yes.
4. You build the workflow:
   - Trigger: Execute Workflow Trigger with declared inputs.
   - Body: whatever logic the tool needs (HTTP Request to n8n's API, a
     third-party call, internal computation).
   - Output: structured response.
5. Validate, test, publish.
6. Ask the user if you can add an entry for this tool to their agent context
   file (CLAUDE.md / AGENTS.md / etc.) so future sessions know to search for
   it by name. Edit the file directly when they say yes.
7. The workflow is immediately callable: agent-created workflows have `availableInMCP: true` set by default.
```

## 常见场景 1 封装（补齐 MCP 缺口）

按实用价值列出最常见模式。场景 2（通用智能体工具）完全视项目需求而定，没有固定模板。

> **n8n REST API 参考文档：** https://docs.n8n.io/api/api-reference/。任何场景 1 封装都从这里入手：查到接口端点后，用 HTTP Request 节点搭配 `n8nApi` 凭据封装即可。自托管实例的接口基地址为 `<instance-url>/api/v1/`。

### 1. 文件夹删除与项目管理

MCP 现已原生支持创建、重命名与移动文件夹（`create_folder`、`update_folder`、`move_workflows_to_folder`），这些不再需要封装。仍缺失的是：**删除**文件夹以及创建/重命名**项目**。n8n REST API 两者均已支持（[Folders endpoint](https://docs.n8n.io/api/api-reference/#tag/folders)），做一次封装即可填补缺口：

```
Tool: delete folder
Input: { projectId: string, folderId: string }
Output: { success: boolean }
```

### 2. 实例元数据

获取版本号、已配置集成与环境信息，可用于 SessionStart 漂移检查或按实例能力动态适配工作流：

```
Tool: get instance info
Input: {}
Output: { version, edition, integrations: [...], limits: {...} }
```

## 智能体如何调用工具工作流

MCP **不会将每个开启工具标记的工作流注册为独立命名的 MCP 工具**。发现与调用分为两步：

1. **发现：** 通过 `search_workflows({ query: '<keyword>' })` 检索。已开启 MCP 访问的工作流会返回 `availableInMCP: true`，按此过滤。
2. **调用：** 通过 `execute_workflow({ workflowId, inputs })` 执行。调用前先用 `get_workflow_details` 查看入参 schema（由 `Execute Workflow Trigger` 定义的强类型字段）。

返回值即工作流最后一个节点的输出。

**MCP 访问默认行为：** 由智能体创建的工作流默认 `availableInMCP: true`；在 UI 中手动创建的工作流可能默认关闭，需用户在工作流设置中打开 MCP 访问开关后才会出现在搜索结果中。无论哪种方式，用户事后都可随时关闭开关以限制访问。

**这就是把条目写入智能体上下文文件（`CLAUDE.md` / `AGENTS.md` 等）如此重要的原因。** 后续新会话不会自动枚举所有工具工作流；上下文条目能告诉新会话该工具的名称与存在，使其直接按名检索调用，而不是白白重新推导实现。

## 反模式

| 反模式 | 会导致什么问题 | 正确做法 |
|---|---|---|
| 未经用户同意就构建 MCP 扩展工作流 | 在用户实例上擅自创建带凭据的工作流 | 务必先征得许可 |
| 不在智能体上下文文件中登记新工具 | 后续会话不会自动枚举工具工作流，没有提示就会重复造轮子 | 征得同意后直接编辑 `CLAUDE.md` / `AGENTS.md` 等上下文文件，别让用户自己粘贴 |
| 在 HTTP Request 节点硬编码 n8n API 令牌 | 导出或复制工作流时导致令牌泄露 | 使用 `n8nApi` 类型凭据或恰当的 Header Auth 凭据 |
| 有副作用的工具在名称和描述中只字未提副作用 | 智能体误以为是只读查询，结果发出真实消息或改动真实数据 | 在名称与描述中明确标明副作用（如 `Tool: send Slack message`）；场景 1 封装优先设计为只读 |
| 批量或破坏性操作封装（归档、删除）没有 dry-run 模式 | 一个 Bug 误伤大量工作流 | 每次调用要求显式确认，并提供只列目标不执行的 dry-run 模式 |
| 封装工具返回了凭据的*明文值* | 密钥通过工具输出泄露 | 仅返回 ID、名称和类型，绝不返回机密值 |
| 对封装工作流跳过校验 + 核查 + 测试闭环 | “工具”本身坏掉，表现为莫名其妙的 tool-not-found 或空响应 | 遵守与普通工作流完全一致的生命周期：见 `n8n-workflow-lifecycle-official` |
