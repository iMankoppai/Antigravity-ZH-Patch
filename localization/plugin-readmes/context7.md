# 适用于 Antigravity 的 Context7 插件

Context7 解决了 AI 编程智能体面临的一个常见痛点：训练数据过时与 API 幻觉。Context7 不再依赖陈旧的知识，而是直接从源代码仓库拉取最新文档。

## 包含内容

- **MCP 服务器** — 将 Antigravity 连接到 Context7 文档服务
- **技能** — 内置 `context7-mcp` 技能，提供解析代码库与获取文档的操作指引

## 身份验证

安装插件后，打开**智能体设置 → 自定义项**，点击 `context7_context7` 服务器旁的**验证身份**，然后在浏览器中登录 Context7 即可完成连接。

## 可用工具

### resolve-library-id

搜索代码库并返回兼容 Context7 的标识符。

```
Input: "next.js"
Output: { id: "/vercel/next.js", name: "Next.js", versions: ["v16.2.9", "v15.1.8", ...] }
```

### query-docs

获取指定代码库的文档，并按与你问题的相关性排序。

```
Input: { libraryId: "/vercel/next.js", query: "app router proxy" }
Output: Relevant documentation snippets with code examples
```

## 使用示例

当你询问各类代码库相关问题时，插件会自动生效：

- 「如何在 Next.js 16 中配置身份验证？」
- 「给我一些 React Server Components 的示例」
- 「Prisma 中定义关联关系的语法是什么？」

## 指定版本

如需获取特定版本的文档，请在代码库 ID 中包含版本号：

```
/vercel/next.js/v16.2.9
/supabase/supabase/v2.45.0
```

`resolve-library-id` 工具会返回所有可用版本，方便你选择与当前项目匹配的版本。
