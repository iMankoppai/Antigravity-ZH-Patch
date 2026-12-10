---
name: literature-search-openalex
description: >
  查询 OpenAlex 学术数据库以获取研究论文、作者、机构、主题、期刊来源、出版商、资助方、地理位置与关键词。适用于检索学术论文、解析 DOI、下载开放获取 PDF、查找作者发表记录、汇总文献计量数据（被引数、h-index、影响因子）、探索学科分类体系或执行 DOI 查询。
metadata:
  publisher: google
---

# OpenAlex 技能

## 前置条件

1.  **`uv`**：阅读 `uv` 技能并按照其安装配置说明，确保 `uv` 已安装并位于 PATH 中。
2.  **用户告知**：如果工作区根目录下尚不存在 `.licenses/literature_search_openalex_LICENSE.txt`，则 (1) 醒目提醒用户查阅 https://help.openalex.org/ 上的使用条款，并始终核实通过本技能检索到的每篇论文自身的许可限制，随后 (2) 创建该文件记录告知文本与时间戳。
3.  **`.env` 文件**：确保用户主目录下存在 `.env` 文件；若不存在请创建一个。
4.  **`OPENALEX_API_KEY`**（可选但推荐）：无密钥也可运行，但无密钥请求按 IP 地址共享每天 $0.10 的预算额度。免费密钥拥有独立的每天 $1 预算和更高速率限制，且从 `content.openalex.org` 下载全文（`download-pdf`）时必须提供密钥。添加 `mailto`（旧称“polite pool”）已不再提升限额。可在 OpenAlex.org → account settings 免费申请密钥。检查或请求此密钥时，你**必须**遵循 `credentials` 技能中的安全凭据协议，且在未配置时不得阻塞无密钥模式的执行。

## 核心规则

1.  **列出来源。** 使用本技能时，必须在输出中明确说明使用了本技能，**并**列出用于生成输出的所有论文 URL。
2.  **先解析再过滤。** 绝不要直接按名称过滤。务必先通过 `resolve` 将名称解析为 ID，再将该 ID 传入 `--filter`。
3.  **仅使用 CLI。** 切勿用 `curl`/`urllib` 直接调用 API。CLI 会自动处理重试与速率限制。
4.  **严禁编造。** 绝不虚构 OpenAlex ID 或 DOI。使用 `resolve`/`get` 真实查询，并如实报告空结果。
5.  **API 密钥。** 当命令返回 401、因速率限制或每日预算耗尽返回 429，或需要大批量查询时，你**必须**遵循 `credentials` 技能的安全凭据协议检查并引导用户将 `OPENALEX_API_KEY` 添加到 `.env` 文件中。注意：免费密钥无法解决 429 `Plan upgrade required` 错误。
6.  **控制输出体积。** 概览性查询始终使用 `--select` 与 `--per-page 5–10`。将 `filter` 输出重定向至文件（`> results.json`），再用 `jq` 精简后读入上下文。

## 速率限制

-   **无密钥：** 10 req/s；每 IP 地址每日 $0.10 预算，由该 IP 下所有无密钥请求共享。
-   **免费密钥：** 30 req/s；每日 $1 预算。
-   **年费套餐：** 50 req/s。

操作                   | 费用
---------------------- | -------
单条 `get`             | 免费
`filter`               | $0.0001
`--search` / `resolve` | $0.001
`download-pdf`         | $0.01

## CLI 参考

```
uv run scripts/openalex_cli.py [--api-key KEY] <command> [flags]
```

实体类型（所有命令通用）：`works`、`authors`、`sources`、`institutions`、`topics`、`domains`、`fields`、`subfields`、`sdgs`、`countries`、`continents`、`languages`、`keywords`、`publishers`、`funders`、`work-types`、`source-types`、`institution-types`、`licenses`

### 命令

**resolve** `<entity> <query>` — 名称 → 候选 ID。返回 `id`、`display_name`、`hint`。使用 `--per-page N` 获取更多候选。

**get** `<entity> <id>` — 获取单个实体的完整元数据。接受短 ID（`W2741809807`）、完整 URL 或 DOI URL。使用 `--select` 限定返回字段。

**filter** `<entity>` — 检索/过滤实体。关键标志包括：

-   `--search <query>`：全文检索（费用为 `--filter` 的 10 倍）
-   `--filter <expr>`：过滤表达式。用 `,` 表示 AND，用 `|` 表示 OR。
-   `--sort <field:dir>`：排序结果（如 `cited_by_count:desc`）
-   `--select <fields>`：限定输出返回的字段。
-   `--group-by <field>`：按指定字段分组聚合。
-   `--per-page <N>`：每页条数（默认 25，最大 100）。
-   `--page <N>`：指定要拉取的页码。
-   `--sample <N>`：随机抽样最多 10,000 条结果。
-   `--seed <N>`：可复现随机抽样的随机种子。

**download-pdf** `<work-id> <output-path>` — 下载 PDF（`content.openalex.org` 需要 `OPENALEX_API_KEY`；若未认证或主服务器失败，将回退尝试论文元数据中的备选 `pdf_url`）。务必运行 `download-pdf` 并验证下载得到的 PDF 非空且未损坏；若缺少 `OPENALEX_API_KEY`，同时参照 `credentials` 技能协助用户添加。

**rate-limit** — 检查当前速率限制与每日额度状态（无密钥时报告每 IP 共享额度，设置了 `OPENALEX_API_KEY` 时报告密钥专属额度；若未设置 `OPENALEX_API_KEY`，同时参照 `credentials` 技能协助用户添加）。

### 搜索技巧

-   若 `resolve` 无匹配，尝试替代拼写或缩写。
-   若 `--search` 返回 0 条结果，尝试更宽泛的关键词（最多重试 3 次）。
-   若 `resolve` 返回多个候选项，向用户展示 `display_name` 与 `hint` 供其人工选定。

## 实体参考

查阅 `references/` 了解各实体合法的 filter、sort 与 group-by 字段：

-   [Works](references/works.md) — [Authors](references/authors.md) — [Sources](references/sources.md)
-   [Institutions](references/institutions.md) — [Topics](references/topics.md) — [Taxonomy](references/taxonomy.md)
-   [Geo & Language](references/geo_and_language.md) — [Publishers & Funders](references/publishers_funders.md)
-   [Type Values](references/type_values.md)

若遇到本文未覆盖的功能，或 API 行为与技能描述不一致，请查阅官方文档索引：https://help.openalex.org/llms.txt。

## 常见工作流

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

CLI 已针对普通 429 内置退避重试，但遇到 `Plan upgrade required` 时会立即失败并给出说明。不要盲目重试任何一类 429；报错输出中的 `Server body` 会明确区分两者。

状态码 | 含义 | 处理方式
---- | ---------------------------------------- | ------
401  | 未授权 | 必须遵循 `credentials` 技能的安全凭据协议协助用户向 `.env` 添加 API 密钥
404  | 未找到 | 核对 ID，优先尝试 `resolve`
429  | 响应体提示 `Plan upgrade required` | 付费套餐专属功能（例如受套餐限制的过滤条件）。勿重试，免费密钥无效。移除该过滤条件或告知用户；详见 https://openalex.org/pricing
429  | 响应体提示触发限流或预算耗尽 | 无密钥时：必须遵循 `credentials` 技能协助用户将 API 密钥加入 `.env`。有密钥时：等待后重试（限流）或告知用户每日预算已用尽

已知受付费套餐限制的过滤器：`from_created_date`、`from_updated_date`、`to_updated_date`。

面对空响应绝不编造结果——如实汇报并建议替代检索词。
