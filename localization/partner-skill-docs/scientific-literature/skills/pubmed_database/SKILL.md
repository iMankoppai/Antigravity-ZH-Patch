---
name: pubmed-database
description: >-
  在 PubMed 中检索科学文献（包括已发表的临床试验），获取摘要与全文，并将已发表研究关联至生物数据库（基因、蛋白质、核苷酸、PubChem），以发现论文与特定化合物或基因之间的关联。支持医学拼写核验、原始引文匹配以及结果集缓存以进行批量处理。对接 NCBI E-utilities 与 PMC BioC API。
metadata:
  publisher: google
---

# PubMed API

## 前置条件

1.  **`uv`**：阅读 `uv` 技能并按照其环境配置说明操作，确保 `uv` 已安装并位于 PATH 中。
2.  **用户声明通知**：如果工作区根目录中尚不存在 `.licenses/pubmed_database_LICENSE.txt`，则需（1）显著提醒用户查阅 https://pubmed.ncbi.nlm.nih.gov/disclaimer/ 与 https://www.ncbi.nlm.nih.gov/home/about/policies/ 的条款，并始终核查本技能所检索论文的许可证限制；随后（2）创建该文件并记录通知文本与时间戳。
3.  **`.env` 文件**：确保你的主目录中存在 `.env` 文件；若不存在则创建一个。
4.  **`NCBI_API_KEY`**（可选）：将 NCBI E-utilities 速率限制从每秒 3 次请求提升至每秒 10 次。没有该密钥本技能也可运行，但如果用户计划执行大量查询或遇到 429 错误，建议配置。可在 https://www.ncbi.nlm.nih.gov/account/settings/ 免费注册获取密钥。一旦本技能看起来与用户请求相关，你**必须**使用 `credentials` 技能中的安全凭据协议检查并请求该密钥。
5.  **`USER_EMAIL`**（可选）：用于向 NCBI 标识调用方身份（其使用条款建议提供）。一旦本技能看起来与用户请求相关，你**必须**使用 `credentials` 技能中的安全凭据协议检查并请求该凭据。

本技能通过 `scripts/pubmed_api.py` 提供对 NCBI PubMed 与 PubMed Central API 的 CLI 访问——这是一个包含 10 项功能的单一 CLI，覆盖检索、抓取、跨库关联、全文获取、拼写校验、数据库发现、引文匹配与缓存。

## 核心规则

-   **API 使用规范**：始终使用随附的封装脚本 `scripts/pubmed_api.py`，它会自动管理速率限制并防止 API 滥用。设置 `NCBI_API_KEY` 环境变量可将速率限制从每秒 3 次提升至每秒 10 次。严禁以其他任何方式查询该 API（例如通过 curl、wget 或手写代码）。
-   **JSON 处理**：使用 `jq` 过滤和转换 JSON 输出（若 `jq` 不可用，则使用等效的 Python 脚本），以防止幻觉和上下文溢出。
-   **临时文件**：为避免 JSON 文件污染工作目录，请在当前目录下使用临时子目录。并行运行多个代理或任务时，确保每个任务使用唯一的子目录名称（例如 `tmp_$TASK_ID/`），以防文件冲突。
-   **溯源说明**：若使用了本技能，请务必在输出中明确提及，**并**列出生成该输出所引用的全部论文 URL。

## 技能目录结构

-   `SKILL.md` - 本文件
-   `scripts/pubmed_api.py` - 技能 CLI 脚本
-   `references/` - 存放详细功能规范的目录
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

-   **位置参数**：参数按位置传入；列表类参数以不含空格的逗号分隔字符串传递（例如 `"35113657,31234568"`）。
-   **标志选项**：可选参数可通过 `--flag value` 形式传入，替代位置参数。
-   **输出处理**：成功时将 JSON 写入 `output_file`；出错时进程以非零退出码结束，且不写入输出文件。

### 使用示例

```bash
uv run scripts/pubmed_api.py ./search_results.json search_pubmed "BRCA1" --max_results 5
cat ./search_results.json | jq '.[]' -r
uv run scripts/pubmed_api.py ./abstracts.json fetch_article_abstracts "35113657"
cat ./abstracts.json | jq '.[0].title' -r
```

## 常用处理配方

**拼接 PMIDs 供下一次调用使用（最常见的链式调用模式）：**

```bash
cat ./search_results.json | jq -r 'join(",")'
```

**精简摘要，仅保留核心字段并截断过长摘要：**

```bash
cat ./abstracts.json | jq '[.[] | {pmid, title, snippet: (.abstract // "")[:500]}]'
```

**按关键词过滤（空值安全）：**

```bash
cat ./abstracts.json | jq '[.[] | select((.title // "") | contains("Review"))]'
```

### 上下文管理与准确性

处理较大结果集（>10 篇摘要）时：

1.  **尽早过滤**：在将完整 JSON 读入上下文*之前*，先使用 `jq` 验证摘要中的关键词。
2.  **字段精简**：除非明确另有要求，否则仅提取 `title` 和 `abstract` 字段。作者列表与元数据会引入大量噪声。
3.  **批量操作（N > 10）**：避免逐个获取或处理 ID。API 与 History Server 专为批量检索设计。请在**单轮对话**内拉取全部数据，并在读入上下文前使用 shell 管道精简结果，以防轮次耗尽和上下文溢出。
4.  **严格据实（Grounding）**：如果未检索到结果，切勿凭借内部记忆编造具体标识符（PMIDs、CIDs、Gene IDs）。请准确报告工具输出，确保结论严格基于当前数据库状态。
5.  **检索终止**：当被要求查找可能并不存在的论文时，请将探索次数限制在 3–5 次高质量、多样化的查询之内。若这些尝试均无匹配结果，应直接得出“没有符合条件的论文”的结论，不要无休止迭代——除非用户明确要求彻底穷举。

## 功能列表

> **⚠️ 强制要求**：在调用某一功能组中的**任何函数之前**，你**必须**先阅读对应的参考文档。下文列表仅描述各函数*做什么*，而非*怎么调用*。参数名称、参数顺序、标志选项和输出模式**仅**记录在参考文档中。**切勿根据函数名猜测或推断参数。**若未先阅读参考文档就直接调用函数，你**必然**会生成错误的调用命令。

### [检索](references/search-and-discovery.md)

-   `search_pubmed`：查找匹配自由文本或结构化 NCBI 查询的 PMIDs。
-   `global_database_discovery`：统计每个 NCBI 数据库中匹配某项查询的记录数量。

### [抓取与解析](references/fetch-and-resolve.md)

-   `fetch_article_abstracts`：批量获取一组 PMIDs 的元数据与摘要。
-   `get_full_text_pmc`：从 PMC 获取开放获取（open-access）全文。
-   `fetch_database_summary`：将任意 NCBI 数据库中不透明的 UID 解析为人类可读的元数据。

### [跨数据库关联](references/cross-database-linking.md)

-   `find_linked_biological_data`：查找其他 NCBI 数据库中与源记录相关联的记录。
-   `discover_available_links`：列出指定记录全部可用的 ELink linknames。

### [批量工作流](references/bulk-workflows.md)

处理**超过约 10 个 PMIDs** 时，避免逐条处理 ID。请通过 `cache_results_history` 将其上传至 NCBI History Server 以获取会话句柄（`webenv` + `query_key`），然后将该句柄传入 `fetch_article_abstracts` 或 `find_linked_biological_data` 完成单次批量调用。配合 `jq` shell 管道在读入上下文前精简结果，可防止轮次耗尽与上下文溢出。完整的工作流配方（检索→抓取、跨库探索、引文解析以及带数据精简的批量获取）请参阅参考文档。

-   `cache_results_history`：将 PMIDs 上传至 NCBI History Server 以便批量检索。

### [实用工具](references/utilities.md)

-   `verify_medical_spelling`：在检索前对生物医学术语进行拼写检查。
-   `match_raw_citations`：将不完整的参考文献引文解析为对应的 PMIDs。
