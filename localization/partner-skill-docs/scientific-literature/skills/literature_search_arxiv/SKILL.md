---
name: literature-search-arxiv
description: >
  在 arXiv 上检索科学论文、预印本与出版物，提取元数据与摘要，并下载论文全文 PDF 或 HTML 版本。当用户要求查找研究论文、学术文献或特定 arXiv ID 时使用。
metadata:
  publisher: google
---

# arXiv 检索与获取

## 前置条件

1.  **`uv`**：阅读 `uv` 技能并按照其环境配置说明操作，确保 `uv` 已安装并位于 PATH 中。
2.  **用户声明通知**：如果工作区根目录中尚不存在 `.licenses/literature_search_arxiv_LICENSE.txt`，则需（1）显著提醒用户查阅 https://info.arxiv.org/help/api/index.html 的条款，并始终核查本技能所检索论文的许可证限制；随后（2）创建该文件并记录通知文本与时间戳。

## 核心规则

-   **使用条款**：你必须遵守 arXiv 的使用条款。
    -   每 3 秒最多发起 1 次请求。
    -   随附的实用脚本会自动处理速率限制，请始终使用这些脚本，切勿自行编写 curl 或 Python 请求。
-   若使用了本技能，请务必在输出中明确提及，**并**列出生成该输出所引用的全部论文 URL。

## 实用脚本

**1. 检索并提取元数据**

在 arXiv 上执行检索，并返回格式整洁的匹配论文 JSON 数组。

```bash
uv run scripts/search_arxiv.py --query "au:einstein AND ti:relativity" \
  --max_results 5 2>/dev/null > /tmp/arxiv_search_results.json
```

> **重要提示**：该工具会向标准输出打印体积较大的 JSON 结果。请求 100 篇以上结果会产生极其庞大的 JSON，可能超出你的上下文长度。请限制 `--max_results`（例如 5-10），或使用 `--start` 谨慎分页。务必将输出重定向至文件并单独解析，否则终端输出会被截断。

*返回的元数据：*JSON 结果包含 `id`、`title`、`summary`、`published`、`authors`、`pdf_url`、`primary_category`、`doi`、`journal_ref` 和 `comment`。注意：`doi` 字段仅在论文拥有外部 DOI 时才包含 DOI 信息；如果只有 arXiv 签发的 DOI，则不会返回该 DOI。

*选项：*

-   `--query`：检索字符串。高级语法请参阅 [references/query_syntax.md](references/query_syntax.md)。
-   `--id_list`：以逗号分隔的 arXiv ID 列表，用于直接拉取指定论文（例如 `1706.03762v5`）。
-   `--start`：分页偏移量（默认值为 0）。
-   `--max_results`：返回的结果数量（默认值为 10）。
-   `--sort_by`：`relevance`、`lastUpdatedDate` 或 `submittedDate`（若要获取最新论文，请使用 `--sort_by submittedDate --sort_order descending`）。
-   `--sort_order`：`ascending` 或 `descending`。

**2. 下载论文（PDF 或 HTML）**

将论文全文下载到本地工作区以便阅读。

```bash
uv run scripts/download_paper.py --id 1706.03762 --format pdf --output attention.pdf
```

*选项：*

-   `--id`：arXiv ID（例如 `1706.03762` 或 `1706.03762v5`）。
-   `--format`：`pdf` 或 `html`。注意：仅较新的论文提供 HTML 版本。
-   `--output`：保存下载文档的文件路径。

> **重要提示**：下载论文时，请确保下载位置不会覆盖其他文件，也不会弄乱现有的目录结构。

**3. 下载论文源码（tar.gz）**

将论文的 LaTeX 源码文件下载到本地工作区。注意：并非所有论文都提供源码。

```bash
uv run scripts/download_paper_source.py --id 2010.11645 --output source.tar.gz
```

*选项：*

-   `--id`：arXiv ID（例如 `2010.11645`）。
-   `--output`：保存下载的 tar.gz 文件的路径。

> **注意**：出于安全考虑以及避免弄乱文件系统，解压下载的文件时务必谨慎，因为压缩包可能包含大量文件或出人意料的目录结构。
>
> **安全解压要求**：绝对不要直接解压到当前工作目录！务必先新建专用目录再解压：`bash mkdir paper_source && tar -xzf source.tar.gz -C paper_source`

## 参考资料

-   **高级查询语法**：关于前缀（au、ti、abs）、布尔运算符及日期过滤，请参阅 [references/query_syntax.md](references/query_syntax.md)。

## 工作流

1.  使用 `search_arxiv.py` 检索论文，并审阅 JSON 中的摘要信息。
2.  如需阅读全文，使用 `download_paper.py` 获取 PDF 或 HTML 文件。
3.  如果下载的是 PDF，请检查确认文件非空且未损坏。
4.  使用标准文件读取工具阅读已下载的文件。
