---
name: literature-search-europepmc
description: >
  在 Europe PMC 中检索科学文献，并下载开放获取全文及 PDF。支持通过 PMCID 获取全文 XML/纯文本，以及查询引文列表与参考文献目录。
metadata:
  publisher: google
---

# Europe PMC 数据库

用于从 [Europe PMC](https://europepmc.org/) 检索、下载与探索开放获取论文的技能。Europe PMC 是一个全面、免费的生命科学文献数据库，收录超过 4300 万篇摘要和 900 万篇全文文献。

## 前置条件

1.  **`uv`**：阅读 `uv` 技能并按照其安装说明操作，确保 `uv` 已安装并位于 PATH 中。
2.  **用户通知**：如果工作区根目录中尚未存在 .licenses/literature_search_europepmc_LICENSE.txt，则（1）醒目地通知用户查看 https://europepmc.org/ 的使用条款，并始终核查本技能所检索论文的许可证是否存在任何限制，然后（2）创建该文件以记录通知文本和时间戳。

## 核心规则

-   **仅限开放获取**：本技能仅检索开放获取内容。脚本会自动为每条检索查询追加 `OPEN_ACCESS:y`。切勿移除或覆盖此过滤条件。
-   **切勿直接运行 python3 或 python3 -c**：系统 Python 未必包含所有关键依赖。不要尝试执行 pip install 或创建新的虚拟环境（venv）。
-   **使用封装脚本**：务必使用随附脚本，而非直接调用 API。脚本会自动处理速率限制（1 req/s）和错误。
-   **输出文件**：所有子命令都需要通过 `--output` 将结果写入文件。请单独读取输出文件，避免上下文溢出。
-   **列出资料来源**：如果使用了本技能，请确保在输出中说明这一点，并列出生成输出时所使用全部论文的 URL。

## 实用脚本

所有命令均为 `scripts/europepmc_api.py` 的子命令。速率限制和重试均会自动处理。

### 1. 检索（`search`）

按查询条件检索 Europe PMC。支持 DOI 查询、关键词检索、作者检索、PMID 查询以及完整的 [Europe PMC 检索语法](https://europepmc.org/searchsyntax)。

```bash
# Look up a paper by DOI
uv run scripts/europepmc_api.py search "DOI:10.1038/s41586-021-03819-2" --output result.json

# Keyword search
uv run scripts/europepmc_api.py search "CRISPR cancer" --max_results 5 --output results.json

# Author search
uv run scripts/europepmc_api.py search "AUTH:Jumper J" --max_results 10 --output results.json

# PMID lookup
uv run scripts/europepmc_api.py search "EXT_ID:34265844 AND SRC:MED" --output result.json

# Sorted by citations
uv run scripts/europepmc_api.py search "machine learning" \
  --sort "CITED desc" --max_results 20 --output results.json
```

**参数：**

-   `query`（str，必填）— 使用 Europe PMC 语法的检索查询
-   `--output`（str，必填）— 输出 JSON 文件路径
-   `--max_results`（int，默认 10）— 每页最大结果数（上限 1000）
-   `--result_type`（str，默认 `core`）— `core`（完整元数据）或 `lite`
-   `--cursor`（str，默认 `*`）— 分页游标标记；传入上一次响应中的 `nextCursorMark` 值以获取下一页
-   `--sort`（str）— 排序方式，例如 `CITED desc`、`P_PDATE_D desc`（按发表日期降序）、`P_PDATE_D asc`

**输出：** 包含三个字段的 JSON 文件：

-   `hitCount`（int）— 匹配文献总数
-   `nextCursorMark`（str）— 下一页游标；无更多页面时为空字符串
-   `results`（list）— 文献元数据对象数组

**检索语法速查：**

-   `DOI:10.xxxx/yyyy` — 按 DOI 查询
-   `EXT_ID:12345678 AND SRC:MED` — 按 PMID 查询
-   `AUTH:surname initials` — 按作者检索
-   `TITLE:keyword` — 仅在标题中检索
-   `JOURNAL:name` — 按期刊检索
-   `PUB_YEAR:2024` 或 `(FIRST_PDATE:[2023-01-01 TO 2023-12-31])` — 日期过滤
-   `HAS_FT:y` — 仅限在 Europe PMC 中提供全文的文献
-   布尔运算符：`AND`、`OR`、`NOT`

> **注意**：所有查询都会自动追加 `OPEN_ACCESS:y`，无需手动添加。

### 2. 下载 PDF（`download_pdf`）

按 PMCID 从 Europe PMC 下载开放获取 PDF。

```bash
uv run scripts/europepmc_api.py download_pdf PMC8371605 --output alphafold.pdf
```

**参数：**

-   `pmcid`（str，必填）— PubMed Central ID（例如 `PMC8371605`）
-   `--output`（str，必填）— 保存 PDF 的文件路径

**输出：** 将 PDF 保存至指定文件。如果未找到 PMCID 或响应不是有效 PDF，则报错退出。每次下载 PDF 后，请检查下载的 PDF 是否为空或损坏。

### 3. 获取全文（`get_fulltext`）

获取开放获取文献的全文并保存至文件。默认返回纯文本（已剥离 XML 标签），也可使用 `--format xml` 获取原始 XML。

```bash
# Get plain text (default)
uv run scripts/europepmc_api.py get_fulltext PMC8371605 --output fulltext.txt

# Get raw XML
uv run scripts/europepmc_api.py get_fulltext PMC8371605 --format xml --output fulltext.xml
```

**参数：**

-   `pmcid`（str，必填）— PubMed Central ID
-   `--output`（str，必填）— 输出文件路径
-   `--format`（str，默认 `text`）— `text`（纯文本）或 `xml`（原始 JATS XML）

**输出：** 将全文写入指定文件。如果该文献不在 Europe PMC 开放获取子集中，则报错退出。

> **重要提示**：仅 PMC 开放获取子集（PMC Open Access Subset）中的文献提供全文。如果获取失败，请使用 `search` 检查 `isOpenAccess` 字段并回退至摘要。

### 4. 获取被引文献（`get_citations`）

检索引用某篇指定论文的文献。

```bash
# Get citations for the AlphaFold paper (PMID 34265844)
uv run scripts/europepmc_api.py get_citations MED 34265844 \
  --page_size 25 --output citations.json
```

**参数：**

-   `source`（str，必填）— 来源数据库：`MED`（PubMed）、`PMC`、`PPR`（预印本）、`PAT`（专利）
-   `article_id`（str，必填）— 来源数据库中的文献 ID
-   `--output`（str，必填）— 输出 JSON 文件路径
-   `--page`（int，默认 1）— 页码
-   `--page_size`（int，默认 25）— 每页结果数

**输出：** 包含 `hitCount` 和 `citations` 数组的 JSON 文件。

### 5. 获取参考文献（`get_references`）

检索某篇指定论文的参考文献列表（bibliography）。

```bash
# Get references from the AlphaFold paper
uv run scripts/europepmc_api.py get_references MED 34265844 \
  --page_size 100 --output references.json
```

**参数：**

-   `source`（str，必填）— 来源数据库：`MED`、`PMC`、`PPR`、`PAT`
-   `article_id`（str，必填）— 来源数据库中的文献 ID
-   `--output`（str，必填）— 输出 JSON 文件路径
-   `--page`（int，默认 1）— 页码
-   `--page_size`（int，默认 25）— 每页结果数

**输出：** 包含 `hitCount` 和 `references` 数组的 JSON 文件。

## 常见工作流

### 从 DOI 到 PDF

```bash
# Step 1: Search for the PMCID
uv run scripts/europepmc_api.py search "DOI:10.1038/s41586-021-03819-2" --output result.json
PMCID=$(jq -r '.results[0].pmcid // empty' result.json)

# Step 2: Download the PDF
uv run scripts/europepmc_api.py download_pdf "$PMCID" --output paper.pdf
```

### 从 PMID 到全文

```bash
# Step 1: Find the PMCID from a PMID
uv run scripts/europepmc_api.py search "EXT_ID:34265844 AND SRC:MED" --output result.json
PMCID=$(jq -r '.results[0].pmcid // empty' result.json)

# Step 2: Get the full text
uv run scripts/europepmc_api.py get_fulltext "$PMCID" --output fulltext.txt
```

### 引文图谱遍历

```bash
# Find what papers cite a landmark study, then check their references
uv run scripts/europepmc_api.py get_citations MED 34265844 --page_size 50 --output citing.json
# Parse a cited paper's PMID and explore its references
uv run scripts/europepmc_api.py get_references MED <CITING_PMID> --output refs.json
```

### 分页检索

```bash
# First page
uv run scripts/europepmc_api.py search "CRISPR" --max_results 100 --output page1.json
# Extract cursor for next page
CURSOR=$(jq -r '.nextCursorMark // empty' page1.json)
# Next page
uv run scripts/europepmc_api.py search "CRISPR" --max_results 100 --cursor "$CURSOR" --output page2.json
```
