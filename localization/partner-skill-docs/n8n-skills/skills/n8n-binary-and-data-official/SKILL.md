---
name: n8n-binary-and-data-official
description: 当在 n8n 中处理文件、图像、附件或二进制数据，或者 AI Agent 需要接收用户上传的文件作为工具输入或返回生成的文件时使用。关于 Data Tables（schema、去重、持久化状态），请参阅独立的 n8n-data-tables-official 技能。触发词包括 "file"、"image"、"PDF"、"attachment"、"binary"、"upload"、"download"、带文件的聊天触发器、需要文件的 Agent 工具、视觉/多模态，或任何非 JSON 文件数据处理。
---

# n8n 二进制与数据处理

n8n 同时处理两类数据：JSON（位于 `$json`）与二进制（位于 `$binary`），两者并行向下游流动。二进制数据在 Agent 工具、外部存储以及展示场景（聊天平台、消息渲染）附近存在不少尖锐限制。

关于表格化持久化存储（Data Tables），请参见 **`n8n-data-tables-official`** 技能。

## 不可妥协的原则

1. **二进制存放在 `$binary`，而不是 `$json`。** 不要试图从 `$json` 中读取文件内容。
2. **二进制在任一方向上都无法跨越 Agent 工具边界。** 工具参数仅支持 JSON（通过 `fromAi()`），工具返回值也仅支持 JSON。必须先将二进制暂存到外部存储，再通过 JSON 传递键或 URL。Agent 的 `passthroughBinaryImages: true` 仅让 LLM 在视觉上*看到*上传的图片，**并不能**让工具接收到图片。详见 `references/AGENT_TOOL_BINARY.md`。

## 强烈推荐的默认实践

- **使用 Merge 节点保留二进制上下文。** 当旁路 JSON 运算剥离了二进制数据时，通过 Merge 将其重新合并回来，而不是重新下载拉取。详见 `references/MERGE_FOR_CONTEXT.md`。

## 二进制基础

在 n8n 中，每条数据项（item）拥有两个槽位：

```ts
{
    json: { ... },           // your data
    binary: {                // your files
        data: {              // 'data' is the typical key; can be any name
            data: '<base64>',
            mimeType: 'application/pdf',
            fileName: 'invoice.pdf',
            fileExtension: 'pdf',
        },
    },
}
```

`$binary.<key>` 用于读取指定名称的属性。大多数文件处理节点都提供 `binaryPropertyName` 参数，用来指定 `$binary` 中的键名。

### 写入二进制

产出文件的节点（响应设为二进制的 HTTP Request、Read Files 等）会自动填充 `$binary`。在 Code 节点中产出二进制的写法如下：

```ts
return [{
    json: { ... },
    binary: {
        data: {
            data: Buffer.from(content).toString('base64'),
            mimeType: 'text/plain',
            fileName: 'output.txt',
        },
    },
}]
```

### 读取二进制

```ts
// In a Code node
const buffer = await this.helpers.getBinaryDataBuffer(0, 'data')
const text = buffer.toString('utf-8')
```

大多数工作流根本不需要手动读取二进制内容，直接将其透传给下游消费节点（邮件附件、文件上传等）即可。

更多内容见 `references/BINARY_BASICS.md`。

## Agent 工具二进制流转技巧

Agent 工具（接入 AI Agent 节点或一级 n8n Agent 的子工作流，或暴露为 MCP 工具的工作流）有一条硬约束：参数和返回结果只能是 JSON，不能是二进制。这同时影响入站和出站两个方向。

**入站（用户上传 → 工具消费）：** Chat Trigger 会提供 `files[]`。虽然 Agent 可以开启 `passthroughBinaryImages: true` 获得视觉能力，但 `fromAi()` 无法把二进制传给工具。因此：

1. 预暂存上传文件：生成哈希键，上传到私有存储。
2. 将存储键注入 Agent 的系统提示词：“传入的文件：[{originalFileName, fileName}]。调用工具时务必原样使用 `fileName` 字段。”
3. 工具的 `fromAi('imageName', '...', 'string')` 接收该键，子工作流再从存储中下载文件。

**出站（工具产出 → Agent 返回）：** 工具生成了一个文件，但不能直接返回原始二进制。

1. 在工具内部生成二进制文件。
2. 上传到存储，获得 URL 或键。
3. 返回 JSON：`{ ok: true, file_id: '...', url: '...' }`。
4. Agent 在回复中嵌入该 URL，或由另一个工具按键拉取。

完整模式（含针对长耗时工具的 Webhook 异步变体）见 `references/AGENT_TOOL_BINARY.md`。

## 使用 Merge 保留二进制上下文

纯 JSON 操作节点（Edit Fields、Code、IF）常常会丢弃 item 上携带的二进制数据。保留方法如下：

```
[Source with binary] ─┬─→ [Edit Fields: transform JSON] ─┐
                      │                                    ├─→ [Merge: by position] ─→ [Email with attachment]
                      └─────────────────────────────────────┘
```

Merge 会合并两条数据流，从而完整保留二进制数据。详见 `references/MERGE_FOR_CONTEXT.md`。

## 聊天平台的 CDN 要求

当工作流生成一张图片且用户希望将其嵌入聊天消息（Slack、Discord、Teams、Telegram、嵌入式 Webhook 聊天等）时：

- **仅靠 item 上的二进制远远不够。** 聊天平台不会读取 `$binary`；它们渲染的是通过 URL 引用图片的消息（或需要调用平台专属的文件上传 API）。
- **图片必须存放在可通过 URL 访问的位置。** 先上传至 CDN 或对象存储。
- **该存储由用户自行配置。** n8n 不内置对象存储。

常见选择涵盖对象存储（S3、R2、GCS、Azure Blob、Vercel Blob、Supabase Storage）与网盘类服务（Dropbox、Google Drive、OneDrive、Box）。请先询问用户正在使用哪家，而不是默认假设 S3。

详见 `references/CDN_REQUIREMENT.md`。

## Data Tables

关于 Data Tables，请查阅 **`n8n-data-tables-official`** 技能。它是独立功能模块，拥有自己的注意事项（默认列、无外键、无 JSON 列类型、手动映射 UI 怪癖）。

## 参考文件

| 文件 | 何时阅读 |
|---|---|
| `references/BINARY_BASICS.md` | 首次处理二进制数据，或需要读写 `$binary` 槽位时 |
| `references/AGENT_TOOL_BINARY.md` | Agent 工具需要接收用户上传文件或产出文件（任一方向跨越边界）时 |
| `references/MERGE_FOR_CONTEXT.md` | 二进制在 JSON 转换后丢失、需要重新挂载时 |
| `references/CDN_REQUIREMENT.md` | 需要在聊天平台或其他依赖图片 URL 的场景中展示图片时 |

## 反模式

| 反模式 | 会导致什么问题 | 正确做法 |
|---|---|---|
| 尝试从 `$json` 读取文件内容 | 二进制并不在 `$json` 中 | 使用 `$binary` |
| 让 Agent 工具直接返回二进制 | 工具输出仅支持 JSON，二进制无法透传出来 | 上传至存储，在 JSON 中返回键/URL（见 `AGENT_TOOL_BINARY.md`） |
| 试图通过 `fromAi` 把聊天上传的文件传给工具 | `fromAi` 不支持二进制，工具收到空值 | 预上传文件到存储，将键注入系统提示词，由工具按键下载 |
| 设了 `passthroughBinaryImages: true` 就以为工具也能看到文件 | 该开关只影响 LLM 视觉，不影响工具入参 | 仍需对工具使用上传+传键模式 |
| 经过 JSON 转换后丢失二进制 | 转换节点输出的新 item 不再包含 binary | 用 Merge 将 JSON 输出与原始二进制流合并 |
| 只把图片存在 n8n binary 里就指望聊天平台能展示出来 | 聊天平台需要可访问的 URL（或平台原生文件上传），不认裸 `$binary` | 上传到 CDN 并嵌入 URL，或调用平台文件 API |
| 在 Code 节点里硬编码二进制 Base64 | 工作流 JSON 极度膨胀、运行缓慢且存在泄露风险 | 正确通过 `$binary` 引用，或上传至存储后以 URL 引用 |
