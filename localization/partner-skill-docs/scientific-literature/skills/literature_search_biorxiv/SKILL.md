---
name: literature-search-biorxiv
description: >
  浏览、筛选并获取来自 bioRxiv 和 medRxiv 的生命科学、生物学与医学预印本。支持按 DOI 获取论文元数据，以及按日期范围结合学科分类与关键词进行浏览。关键词过滤在本地执行，因此必须配合学科分类使用较窄的日期范围（1-4 周），以免超时。
metadata:
  publisher: google
---

# bioRxiv 与 medRxiv 文献检索

## 前置条件

1.  **`uv`**：阅读 `uv` 技能并按照其安装说明操作，确保 `uv` 已安装并位于 PATH 中。
2.  **用户通知**：如果工作区根目录中尚未存在 .licenses/literature_search_biorxiv_LICENSE.txt，则（1）醒目地通知用户查看 https://api.biorxiv.org/ 和 https://www.biorxiv.org/content/about-biorxiv 的使用条款，并始终核查本技能所检索论文的许可证是否存在任何限制，然后（2）创建该文件以记录通知文本和时间戳。

## 检索策略指南（必读）

**本技能用于浏览基于日期的预印本档案库，并非关键词搜索引擎。** 请根据你已掌握的信息选择合适方式：

-   **已知 DOI**（例如来自引文）：使用 `search_by_doi.py`。快速且可靠。
-   **已知大致日期 + 学科分类**：使用 `search_by_dates.py`，设置 1–4 周范围并指定 `--category`。
-   **仅有主题或关键词、无日期**：**切勿使用本技能进行发现性检索。** 请先使用支持关键词检索的文献技能找到相关 DOI，再回到此处获取元数据。

> **严重反模式 — 切勿这样做：** 切勿试图在宽泛的日期范围（数月或数年）内使用 `--keywords` 寻找特定论文。bioRxiv API 不支持服务端关键词搜索。脚本必须先下载整个日期范围内的全部元数据，再在 Python 中本地过滤。宽泛日期范围会导致数千次 API 调用、超时，甚至因滥用 API 而被封禁请求。这是本技能失败的首要原因。

## 核心规则

-   **使用封装脚本**：务必运行随附的辅助脚本来查询数据库，而非直接访问数据库。脚本会自动平稳地遵守所需的速率限制。
-   **本地过滤（严重警告）**：与 arXiv 不同，bioRxiv API **不支持服务端关键词或作者检索**。关键词与作者过滤均由脚本在下载指定日期范围的全部元数据后于*本地*完成。在使用 `--keywords` 或 `--author` 检索时，你**必须**使用较窄的日期范围（例如 1-4 周）并同时配合 `--category` 过滤器。
-   **默认不含摘要**：为节省输出 JSON 占用的上下文空间，输出中默认会剔除摘要。如果你按 `--keywords` 检索并希望阅读所获论文的摘要以理解上下文，**必须**传入 `--include_abstracts` 标志。
-   **输出重定向**：检索命令会将 JSON 数组打印至标准输出。请始终将输出重定向至文件（例如 `> results.json`），再单独解析该文件。
-   **列出资料来源**：如果使用了本技能，请确保在输出中说明这一点，并列出生成输出时所使用全部论文的 URL。

## 实用脚本

所有工具均实施跨进程速率限制，并在失败时采用退避重试策略。为确保遵守服务条款，切勿自行编写 `curl` 查询。

**分页机制：** bioRxiv API 每页最多返回 100 篇论文。`search_by_dates.py` 脚本会自动拉取所有页面，并将分页进度输出至 stderr（例如 `[Page 2] Fetched 200/543 papers...`）。输出至 stdout 的 JSON 包含跨全部页面的**完整**过滤结果集——无需手动分页。

### 1. 按日期检索（`search_by_dates.py`）

在明确的日期范围内检索预印本，可选按学科分类、关键词或作者进行过滤。

```bash
# Broad category search over a 2-week period
uv run scripts/search_by_dates.py --server biorxiv \
  --start_date 2024-01-01 --end_date 2024-01-14 \
  --category neuroscience > results.json

# Deep keyword filtering using OR logic and including abstracts
uv run scripts/search_by_dates.py --server medrxiv \
  --start_date 2023-11-01 --end_date 2023-11-30 \
  --category infectious_diseases \
  --keywords "covid" "sars-cov-2" --match_logic OR \
  --include_abstracts > covid_papers.json

# Finding papers by a specific author in a narrow window
uv run scripts/search_by_dates.py \
  --start_date 2024-05-01 --end_date 2024-05-14 \
  --author "Smith" > smith_papers.json
```

*必填参数：*

-   `--start_date`：YYYY-MM-DD
-   `--end_date`：YYYY-MM-DD

*可选参数：*

-   `--server`：`biorxiv`（默认）或 `medrxiv`
-   `--category`：有效的学科分类（见下文）。**强烈推荐**——可大幅减少脚本需要下载和过滤的数据量。
-   `--keywords`：在标题/摘要中搜索的字符串列表。
-   `--match_logic`：关键词匹配逻辑，`AND`（默认）或 `OR`。
-   `--author`：作者姓名（不区分大小写的字符串匹配）。
-   `--include_abstracts`：在 JSON 输出中包含完整摘要的标志。

### 2. 按 DOI 获取元数据（`search_by_doi.py`）

如果已知单篇论文的 DOI，可获取其详细的 JSON 元数据。**这是最可靠的入口方式。**

```bash
uv run scripts/search_by_doi.py --server biorxiv \
  --doi "10.1101/2023.08.15.551388" \
  --include_abstracts > paper_info.json
```

### 下载全文 PDF

> **本技能不支持 PDF 下载。** 如需下载 bioRxiv 或 medRxiv 预印本的全文 PDF，请使用 **`literature-search-europepmc`** 技能。先通过 EuropePMC 用论文 DOI 查出其 PMCID，再使用 EuropePMC 的 PDF 下载功能获取文档。

## 有效学科分类

你可以将以下值传给 `search_by_dates.py` 的 `--category` 参数。脚本会对它们进行严格校验。

### bioRxiv 分类：

`animal_behavior_and_cognition`, `biochemistry`, `bioengineering`,
`bioinformatics`, `biophysics`, `cancer_biology`, `cell_biology`,
`clinical_trials`, `developmental_biology`, `ecology`, `epidemiology`,
`evolutionary_biology`, `genetics`, `genomics`, `immunology`, `microbiology`,
`molecular_biology`, `neuroscience`, `paleontology`, `pathology`,
`pharmacology_and_toxicology`, `physiology`, `plant_biology`,
`scientific_communication_and_education`, `synthetic_biology`,
`systems_biology`, `zoology`

### medRxiv 分类：

`addiction_medicine`, `allergy_and_immunology`, `anesthesia`,
`cardiovascular_medicine`, `dentistry_and_oral_medicine`, `dermatology`,
`emergency_medicine`, `endocrinology`, `epidemiology`, `forensic_medicine`,
`gastroenterology`, `genetic_and_genomic_medicine`, `health_informatics`,
`health_economics_and_outcomes_research`, `health_policy`,
`health_systems_and_quality_improvement`, `hematology`, `hiv_aids`,
`infectious_diseases`, `intensive_care_and_critical_care_medicine`,
`medical_education`, `medical_ethics`, `nephrology`, `neurology`, `nursing`,
`nutrition`, `obstetrics_and_gynecology`,
`occupational_and_environmental_health`, `oncology`, `ophthalmology`,
`orthopedics`, `otolaryngology`, `pain_medicine`, `palliative_care`,
`pathology`, `pediatrics`, `pharmacology_and_therapeutics`,
`primary_care_research`, `psychiatry_and_clinical_psychology`,
`public_and_global_health`, `radiology_and_imaging`,
`rehabilitation_medicine_and_physical_therapy`, `respiratory_medicine`,
`rheumatology`, `sexual_and_reproductive_health`, `sports_medicine`, `surgery`,
`toxicology`, `transplantation`, `urology`
