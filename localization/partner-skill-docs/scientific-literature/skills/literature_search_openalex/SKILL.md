---
name: literature-search-openalex
description: >
  查询 OpenAlex 学术数据库，检索研究论文、作者、机构、主题、来源、出版商、资助机构、地理位置及关键词。适用于检索学术论文、解析 DOI、下载开放获取 PDF、查找作者发表成果、汇总文献计量指标（被引次数、h-index、影响因子）、探索学科分类体系或执行 DOI 查询。
metadata:
  publisher: google
---

# OpenAlex 技能

## 前置条件

1.  **`uv`**：阅读 `uv` 技能并按照其环境配置说明操作，确保 `uv` 已安装并位于 PATH 中。
2.  **用户声明通知**：如果工作区根目录中尚不存在 `.licenses/literature_search_openalex_LICENSE.txt`，则需（1）显著提醒用户查阅 https://help.openalex.org/ 的条款，并始终核查本技能所检索论文的许可证限制；随后（2）创建该文件并记录通知文本与时间戳。
3.  **`.env` 文件**：确保你的主目录中存在 `.env` 文件；若不存在则创建一个。
4.  **`OPENALEX_API_KEY`**（可选但推荐）：无密钥也可使用本技能，但无密钥请求会按 IP 地址共享每天 $0.10 的预算。免费密钥拥有独立的每天 $1 预算和更高的速率限制，并且是从 content.openalex.org 下载全文（`download-pdf`）的必需条件。添加 `mailto`（旧版“礼貌池 polite pool”）已不再提升限额。你可以在 OpenAlex.org → account settings 免费获取密钥。每当检查或请求该密钥时，你**必须**使用 `credentials` 技能中的安全凭据协议，但在未设置密钥时不应阻断无密钥执行。

## 核心规则

1.  **列出信息来源。**若使用了本技能，请务必在输出中明确提及，**并**列出生成该输出所引用的全部论文 URL。
2.  **先解析再过滤。**绝不要按名称直接过滤。务必先通过 `resolve` 将名称解析为 ID，再将该 ID 用于 `--filter`。
3.  **仅使用 CLI。**切勿通过 `curl`/`urllib` 直接调用 API。CLI 会自动处理重试与速率限制。
4.  **严禁编造。**绝不捏造 OpenAlex ID 或 DOI。请使用 `resolve`/`get` 查询，并如实报告空结果。
5.  **API 密钥。**如果命令返回 401，或因速率限制/每日预算耗尽返回 429，或需要大批量查询，你**必须**使用 `credentials` 技能中的安全凭据协议检查并请求 `OPENALEX_API_KEY`，协助用户将其添加到 `.env` 文件中。注意：免费密钥无法解决 429 `Plan upgrade required` 错误。
6.  **控制输出体积。**执行概览查询时，始终使用 `--select` 和 `--per-page 5–10`。将 `filter` 输出重定向至文件（`> results.json`），并用 `jq` 精简后再读入上下文。

## 速率限制

-   **无密钥**：10 次请求/秒；每个 IP 地址每天 $0.10 预算，由该 IP 下的所有无密钥请求共享。
-   **使用免费密钥**：30 次请求/秒；每天 $1 预算。
-   **年度付费套餐**：50 次请求/秒。

操作 | 费用
---------------------- | -------
单项 `get` | 免费
`filter` | $0.0001
`--search` / `resolve` | $0.001
`download-pdf` | $0.01

## CLI 参考

```
uv run scripts/openalex_cli.py [--api-key KEY] <command> [flags]
```

实体类型（各命令通用）：`works`、`authors`、`sources`、`institutions`、`topics`、`domains`、`fields`、`subfields`、`sdgs`、`countries`、`continents`、`languages`、`keywords`、`publishers`、`funders`、`work-types`、`source-types`、`institution-types`、`licenses`

### 命令列表

**resolve** `<entity> <query>` —— 名称 → ID 候选项。返回 `id`、`display_name`、`hint`。可使用 `--per-page N` 获取更多候选。

**get** `<entity> <id>` —— 获取单个实体的完整元数据。支持短 ID（`W2741809807`）、完整 URL 或 DOI URL。使用 `--select` 限制返回字段。

**filter** `<entity>` —— 检索/过滤实体。关键参数如下：

-   `--search <query>`：全文检索（费用为 `--filter` 的 10 倍）
-   `--filter <expr>`：过滤表达式。用 `,` 表示 AND，用 `|` 表示 OR。
-   `--sort <field:dir>`：结果排序（例如 `cited_by_count:desc`）
-   `--select <fields>`：限制输出中返回的字段。
-   `--group-by <field>`：按指定字段聚合统计结果。
-   `--per-page <N>`：每页结果数（默认 25，最大 100）。
-   `--page <N>`：指定要拉取的页码。
-   `--sample <N>`：随机抽样，最多 10,000 条结果。
-   `--seed <N>`：用于可复现抽样的随机种子。

**download-pdf** `<work-id> <output-path>` —— 下载 PDF（`content.openalex.org` 需要 `OPENALEX_API_KEY`；若未认证或主服务器失败，会自动回退至论文元数据中的备用 `pdf_url` 地址）。务必运行 `download-pdf` 并验证下载的 PDF 非空且未损坏；若缺少 `OPENALEX_API_KEY`，同时参考 `credentials` 技能帮助用户配置。

**rate-limit** —— 查看当前速率限制与每日额度状态（无密钥时报告按 IP 共享的限额，设置 `OPENALEX_API_KEY` 时报告密钥专属限额；若未设置 `OPENALEX_API_KEY`，同时参考 `credentials` 技能帮助用户配置）。

### 检索技巧

-   如果 `resolve` 未返回匹配项，请尝试拼写变体或缩写。
-   如果 `--search` 返回 0 条结果，请放宽检索词（最多重试 3 次）。
-   如果 `resolve` 返回多个候选项，请向用户展示 `display_name` 与 `hint` 供其手动选择。

## 实体参考文档

查阅 `references/` 目录了解各实体合法的过滤、排序与分组字段：

-   [Works](references/works.md) — [Authors](references/authors.md) — [Sources](references/sources.md)
-   [Institutions](references/institutions.md) — [Topics](references/topics.md) — [Taxonomy](references/taxonomy.md)
-   [Geo & Language](references/geo_and_language.md) — [Publishers & Funders](references/publishers_funders.md)
-   [Type Values](references/type_values.md)

若遇本技能未覆盖的内容，或 API 行为与本文档描述不一致，请查阅官方索引文档：https://help.openalex.org/llms.txt。

## 常用工作流

```bash
# Author's works (resolve → filter)
uv run scripts/openalex_cli.py resolve authors "Geoffrey Hinton"
uv run scripts/openalex_cli.py filter works \
  --filter "authorships.author.id:A5108093963" \
  --sort "cited_by_count:desc" --per-page 10 > papers.json
cat papers.json | jq '[.results[] | {id, title: .display_name, year: .publication_year, citations: .cited_by_count}]'

# DOI lookup
uv run scripts/openalex_cli.py get works "https://doi.org/10.1038/s41586-021-03819-2"

# Bulk DOI lookup (up to 100)
uv run scripts/openalex_cli.py filter works \
  --filter "doi:10.1234/a|10.1234/b|10.1234/c" --per-page 100 > results.json

# Institutional impact by year
uv run scripts/openalex_cli.py resolve institutions "MIT"
uv run scripts/openalex_cli.py filter works \
  --filter "authorships.institutions.id:I63966007" \
  --group-by "publication_year" > mit_by_year.json

# Random sample
uv run scripts/openalex_cli.py filter works \
  --filter "publication_year:2023,is_oa:true" \
  --sample 100 --seed 42 > results.json
```

## 错误处理

CLI 已内置针对 429 错误的退避重试机制，但 `Plan upgrade required` 类错误除外——此类错误会立即失败并给出说明。切勿盲目重试这两类错误；错误输出中的 `Server body` 可用于区分二者。

状态码 | 含义 | 处理措施
---- | ---------------------------------------- | ------
401 | 未认证（Unauthorized） | 必须使用 `credentials` 技能中的安全凭据协议帮助用户将 API 密钥添加到 `.env`
404 | 未找到（Not found） | 核实 ID；先尝试执行 `resolve`
429 | 响应体提示 `Plan upgrade required` | 付费套餐专属功能（例如受套餐限制的过滤器）。不要重试，免费密钥也无法解决。移除该过滤器或告知用户；参见 https://openalex.org/pricing
429 | 响应体提示速率限制或预算耗尽 | 无密钥时：必须使用 `credentials` 技能中的安全凭据协议帮助用户将 API 密钥添加到 `.env`。有密钥时：等待后重试（速率限制）或告知用户每日预算已用尽

已知的付费套餐专属过滤器：`from_created_date`、`from_updated_date`、`to_updated_date`。

遇到空响应时严禁编造结果——应如实汇报并建议替代检索词。
