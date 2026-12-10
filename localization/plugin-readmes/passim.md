# Passim AI for Antigravity

将 Google Antigravity 连接到 **Passim AI**（原 BIA Edge）远程 MCP 服务器，用于开展美国移民法研究——与面向 Claude 和 ChatGPT 提供的只读 MCP 端点完全一致。

## 包含内容

本插件配置了 Passim AI 远程 Streamable HTTP MCP 服务器（`https://mcp.biaedge.com/mcp`），提供覆盖以下领域的只读检索工具：

- 已公布的 BIA、美国司法部长（Attorney General）、OCAHO、美国最高法院、联邦巡回上诉法院及联邦地区法院移民判例
- 未公布的 BIA 与 AAO 非先例裁决
- 判例效力与引证状态核查（ImmCite）
- INA 及《美国联邦法规》第 8 篇（Title 8）/ 相关 CFR 法律法规
- USCIS 政策手册（Policy Manual）、美国国务院外交事务手册（FAM）及机构指引
- 用于涉刑移民（crimmigration）筛查的各州及联邦刑法典
- 签证排期公告（Visa Bulletin）优先日与 EOIR 移民法庭统计数据

Passim AI 作为语料库与检索层，旨在辅助智能体验证原文并综合生成工作成果；它不构成法律意见，也不执行任何写入、发送或删除操作。

## 安装

在 Antigravity CLI 中直接从本代码仓库安装：

```bash
agy plugin install https://github.com/passim-ai/passim-antigravity-plugin
```

也可在上架后通过**自定义项 → 应用市场**添加该插件。

## 前置条件与身份验证

- 一个 Passim AI 账号（[passimai.com](https://passimai.com)）
- 身份验证采用基于 PKCE 与动态客户端注册的 OAuth 2.1（WorkOS AuthKit）。当 MCP 服务器建立连接时，Antigravity 会自动提示你登录。

## 示例提示词

- *核查 Matter of A-R-C-G- 目前是否仍为有效判例，并总结其后续引证与处理历史*
- *检索关于极端困难豁免（extreme hardship waivers）的未公布 BIA 与 AAO 裁决*
- *查询现行 INA、CFR 及 USCIS Policy Manual 中关于非法滞留豁免的规定*

## 支持与链接

- 官网：https://passimai.com
- 支持：chris@passimai.com
