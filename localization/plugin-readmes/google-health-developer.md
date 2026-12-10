# Google Health Developer

通过远程 Google Health Developer 模型上下文协议（MCP）服务器（`https://healthdevelopers.googleapis.com/mcp`），为你的编程智能体提供直接访问官方 [Google Health API](https://developers.google.com/health) 文档的能力。

完整的配置与使用说明，请参阅官方 [Google Health Developer MCP 指南](https://developers.google.com/health/mcp)。

## 概览

无需依赖模型训练截止前的旧知识或未经核实的网页搜索结果，你的智能体可以直接检索并阅读以下主题的权威 Google Health 文档：

-   **Google Health REST 与 gRPC API**（`developers.google.com/health`）
-   **OAuth 2.0 作用域、权限与用户授权同意流程**
-   **数据类型、架构与 REST / gRPC 端点**（活动、睡眠、心率及健康指标）
-   **Fitbit Web API 迁移文档**（`developers.google.com/health/migration`）

## 身份验证与配置

本插件无需 API 密钥或 Google Cloud 凭据。安装并启用本插件后，你的智能体会通过 Streamable HTTP 直接连接到 `https://healthdevelopers.googleapis.com/mcp`。

本插件仅提供针对公开 Google Health 文档的只读文档检索功能（`search_health_docs` 与 `get_health_docs`）。它不会执行自动代码迁移、调用实时 Google Health API 端点或访问用户健康数据。

## 迁移与旧版 API

-   **Fitbit Web API 迁移**：本插件会检索 Fitbit Web API [迁移指南](https://developers.google.com/health/migration)中的 OAuth 切换和端点映射信息。如需交互式对比 Fitbit Web API 与 Google Health API 的端点和响应，请使用 Google Health API [对等对比工具](https://developers.google.com/health/migration/parity-tool)。
-   **Google Fit（已弃用）**：Google Fit API 已弃用。新建及迁移后的集成请改用 [Google Health API](https://developers.google.com/health) 进行构建。

## 包含的组件

### 远程 MCP 服务器（`google-health-developer_HealthDevelopers`）

该服务器提供两项只读文档工具：

-   **`search_health_docs`**：使用语义匹配和关键词匹配搜索官方 Google Health 文档，返回摘要片段与 `documents/...` 资源名称。
-   **`get_health_docs`**：根据 `document` 资源名称（`names`）获取最多 20 篇文档页面的完整 Markdown 内容。

### 智能体规则（`rules/AGENTS.md`）

该规则用于指导智能体以 `search_health_docs` 和 `get_health_docs` 为依据回答 Google Health API 问题，针对 Fitbit Web API 迁移提供交互式[对等对比工具](https://developers.google.com/health/migration/parity-tool)链接，将已弃用的 Google Fit 查询引导至 Google Health API，并引用规范的 `https://developers.google.com/health/...` 链接。
