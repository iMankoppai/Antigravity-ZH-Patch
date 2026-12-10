---
name: basin
description: 使用 Basin Pipelines、Basin Catalog 和 Basin SQL 构建并排查 Cloudflare Basin 分析工作流。适用于将流式数据写入 R2 Iceberg 表、管理目录或查询这些表，也适用于使用旧名称（Data Platform、Pipelines、R2 Data Catalog 或 R2 SQL）的请求。
---

# Cloudflare Basin

Basin 用于摄取和转换事件、在 R2 中管理 Apache Iceberg 表，并通过分布式 SQL 进行查询。请先从 [Basin overview](https://developers.cloudflare.com/basin/index.md) 入手，并在实施更改前检索最新的相关文档，尤其是限额、定价、权限和 CLI 语法相关内容。

## 品牌更名

Cloudflare Data Platform 现已更名为 **Basin**。Cloudflare Pipelines、R2 Data Catalog 和 R2 SQL 现分别更名为 **Basin Pipelines**、**Basin Catalog** 和 **Basin SQL**。Basin 及上述全部三款产品均已正式发布（GA）。现有资源和配置可继续正常使用；现有的 R2 Data Catalog 和 R2 SQL API 目前仍可继续使用，但未来将被弃用。在新编写的指导内容中请使用 Basin 命令和文档 URL。部分 API 标识符、权限组名称和指标名称仍沿用旧术语；在重命名它们之前，请务必核对最新文档。

## 选择工作流

| 需求 | 产品 | 参考文档 | 最新文档 |
|------|---------|-----------|--------------|
| 接收事件、转换数据行并投递至 R2 | Basin Pipelines | [Pipelines guide](references/pipelines/README.md) | [Basin Pipelines](https://developers.cloudflare.com/basin-pipelines/index.md) |
| 管理 Iceberg 元数据、表维护及引擎访问 | Basin Catalog | [Catalog guide](references/catalog/README.md) | [Basin Catalog](https://developers.cloudflare.com/basin-catalog/index.md) |
| 使用分析型 SQL 查询 Iceberg 表 | Basin SQL | [SQL guide](references/sql/README.md) | [Basin SQL](https://developers.cloudflare.com/basin-sql/index.md) |

典型流程：Basin Pipelines → R2 中的 Basin Catalog 表 → Basin SQL 或兼容的外部引擎。如需端到端配置，请从 [Basin getting started guide](https://developers.cloudflare.com/basin/get-started/guide/index.md) 开始。如需跨产品成本估算，请参阅 [Basin pricing](https://developers.cloudflare.com/basin/platform/pricing/index.md)。

对应的 Wrangler 命令族为 `wrangler basin pipelines`、`wrangler basin catalog` 和 `wrangler basin sql`。Basin SQL 使用环境变量 `WRANGLER_BASIN_SQL_AUTH_TOKEN`，其 REST 查询路径为 `/basin-sql/query/{BUCKET}`。如果系统无法识别 `wrangler basin` 命令，请先更新 Wrangler，再考虑回退到旧版命令族。

## 技能反馈

如果用户报告本技能提供了错误或过时的指导，或缺少相关信息，请阅读 [references/skill-feedback.md](references/skill-feedback.md)。
