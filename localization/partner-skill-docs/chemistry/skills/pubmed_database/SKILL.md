---
name: pubmed-database
description: >-
  在 PubMed 中检索科学文献（包括已发表的临床试验），获取摘要和全文，将已发表研究关联至生物数据库（基因、蛋白质、核苷酸、PubChem）以发现论文与特定化合物或基因之间的关联，校验医学拼写、匹配原始引文，以及缓存结果集以便批量处理。对接 NCBI E-utilities 与 PMC BioC API。
metadata:
  publisher: google
---

# PubMed API

## 前置条件

1.  **`uv`**：阅读 `uv` 技能并按照其安装配置说明确保已安装 `uv` 且位于 PATH 中。
2.  **用户通知**：如果工作区根目录下尚不存在 `.licenses/pubmed_database_LICENSE.txt`，则（1）以醒目方式提醒用户查阅 https://pubmed.ncbi.nlm.nih.gov/disclaimer/ 与 https://www.ncbi.nlm.nih.gov/home/about/policies/ 上的条款，并务必核查通过本技能检索到的每篇论文的许可证限制，然后（2）创建该文件以记录通知文本与时间戳。
3.  **`.env` 文件**：确保用户主目录中存在 `.env` 文件；若不存在则创建一个。
4.  **`NCBI_API_KEY`**（可选）：将 NCBI E-utilities 速率限制从每秒 3 次提升至每秒 10 次请求。无密钥时本技能仍可运行，但若用户计划执行大量查询或遇到 429 错误，建议配置密钥。可在 https://www.ncbi.nlm.nih.gov/account/settings/ 免费注册。如果本技能与用户请求相关，你**必须**遵循 `credentials` 技能中的安全凭据协议检查并向用户请求该密钥。
5.  **`USER_EMAIL`**（可选）：向 NCBI 标识调用方身份（其使用条款推荐提供）。如果本技能与用户请求相关，你**必须**遵循 `credentials` 技能中的安全凭据协议检查并向用户请求该凭据。

本技能通过 `scripts/pubmed_api.py` 提供对 NCBI PubMed 与 PubMed Central API 的 CLI 访问——单一 CLI 包含 10 项功能，涵盖搜索、拉取、跨库关联、全文获取、拼写检查、全局发现、引文匹配与结果缓存。

## 核心规则

-   **API 调用规范**：始终使用提供的封装脚本 `scripts/pubmed_api.py`，它会自动管理速率限制并防止 API 滥用。设置 `NCBI_API_KEY` 环境变量可将速率限制从每秒 3 次提升至 10 次请求。严禁以任何其他方式（例如通过 curl、wget 或手写代码）直接查询 API。
-   **JSON 处理**：使用 `jq`（若无 `jq` 则使用等效 Python 脚本）对 JSON 输出进行过滤和转换，以防出现幻觉和上下文溢出。
-   **临时文件**：为避免 JSON 文件污染工作目录，请在当前目录下使用临时子目录。并行运行多个代理或任务时，确保各自使用唯一的子目录名（例如 `tmp_$TASK_ID/`），以防文件冲突。
-   **使用声明**：如果使用了本技能，必须确保在输出中明确说明，并列出生成输出所依据的所有论文的 URL。

## 技能目录结构

-   `SKILL.md` - 本文件
-   `scripts/pubmed_api.py` - 技能 CLI 脚本
-   `references/` - 包含各功能详细规范的目录
    -   `advanced-linking.md`
    -   `advanced-search.md`
    -   `bulk-workflows.md`
    -   `citation-matching.md`
    -   `cross-database-linking.md`
    -   `fetch-and-resolve.md`
    -   `search-and-discovery.md`
    -   `utilities.md`

## CLI 用法

```bash
uv run scripts/pubmed_api.py <output_file> <function_name> <required_args> [--flag value ...]
```

-   **位置参数**：参数按位置传入；列表参数以无空格的逗号分隔字符串传入（例如 `"35113657,31234568"`）。
-   **标志选项**：可选参数可通过 `--flag value` 形式传入，而不必作为位置参数。
-   **输出处理**：成功时将 JSON 写入 `output_file`；出错时进程以非零退出码退出且不写入输出文件。

### 使用示例

```bash
uv run scripts/pubmed_api.py ./search_results.json search_pubmed "BRCA1" --max_results 5
cat ./search_results.json | jq '.[]' -r
uv run scripts/pubmed_api.py ./abstracts.json fetch_article_abstracts "35113657"
cat ./abstracts.json | jq '.[0].title' -r
```

## 核心配方

**拼接 PMID 供下一次调用（最常用的链式模式）：**

```bash
cat ./search_results.json | jq -r 'join(",")'
```

**精简摘要为必要字段并截断过长摘要：**

```bash
cat ./abstracts.json | jq '[.[] | {pmid, title, snippet: (.abstract // "")[:500]}]'
```

**按关键词过滤（空值安全）：**

```bash
cat ./abstracts.json | jq '[.[] | select((.title // "") | contains("Review"))]'
```

### 上下文管理与准确性

处理较大结果集（超过 10 篇摘要）时：

1.  **尽早过滤**：在将完整 JSON 读入上下文*之前*，先用 `jq` 核验摘要中的关键词。
2.  **字段精简**：除非另有明确指示，仅提取 `title` 和 `abstract` 字段。作者列表和其他元数据会引入大量噪声。
3.  **批量操作（N > 10）**：避免逐个拉取或处理 ID。API 与 History Server 专为批量检索而设计。应在**单轮**中拉取全部数据，并通过 shell 管道精简结果后再读入上下文，从而避免交互轮次耗尽和上下文溢出。
4.  **事实依据**：若未检索到结果，切勿凭内部知识编造具体标识符（PMID、CID、Gene ID）。请如实汇报工具输出，确保结论严格基于当前数据库状态。
5.  **搜索终止条件**：当被要求查找可能并不存在的论文时，将探索限制在 3–5 次高质量、多样化的检索查询内。若经过这些尝试仍无匹配结果，除非明确要求彻底排查，否则应直接得出“未找到符合条件的论文”的结论，而不要无休止地迭代。

## 功能列表

> **⚠️ 强制要求**：在**调用任一功能分组中的任何函数之前**，你**必须**先阅读对应的链接参考文档。下方列表仅说明每个函数*做什么*，并不说明*怎么调用*。参数名称、参数顺序、标志选项和输出结构**仅**记录在参考文档中。**切勿根据函数名猜测或推断参数。**如果在未阅读参考文档的情况下直接调用函数，你**必然**会产生错误的调用。

### [搜索](references/search-and-discovery.md)

-   `search_pubmed`：查找匹配自由文本或结构化 NCBI 查询的 PMID。
-   `global_database_discovery`：统计查询在每一个 NCBI 数据库中匹配的记录数。

### [获取与解析](references/fetch-and-resolve.md)

-   `fetch_article_abstracts`：批量获取一组 PMID 的元数据与摘要。
-   `get_full_text_pmc`：从 PMC 获取开放获取（Open-Access）论文全文。
-   `fetch_database_summary`：将任意 NCBI 数据库的不透明 UID 解析为人类可读的元数据。

### [跨数据库关联](references/cross-database-linking.md)

-   `find_linked_biological_data`：查找其他 NCBI 数据库中与源记录相关联的记录。
-   `discover_available_links`：列出指定记录所有可用的 ELink 链接名称（linknames）。

### [批量工作流](references/bulk-workflows.md)

当需要处理**超过约 10 个 PMID** 时，避免逐条处理 ID。可通过 `cache_results_history` 将其上传至 NCBI History Server 获取会话句柄（`webenv` + `query_key`），然后将该句柄传给 `fetch_article_abstracts` 或 `find_linked_biological_data` 完成单次批量调用。结合 `jq` shell 管道对结果进行精简后再读入上下文，可有效避免轮次耗尽和上下文溢出。完整工作流配方（搜索→拉取、跨库探索、引文解析以及带数据精简的批量检索）请参阅参考文档。

-   `cache_results_history`：将 PMID 上传至 NCBI History Server 以便批量检索。

### [实用工具](references/utilities.md)

-   `verify_medical_spelling`：在检索前对生物医学术语进行拼写检查。
-   `match_raw_citations`：将不完整的参考文献引文解析为 PMID。
