---
name: clinvar-database
description: >
  当需要查询人类基因组变异的临床意义、致病性分类（例如 Pathogenic、Benign、VUS）、临床证据依据，或寻找“强阳性（hard positive）”基准对照时使用。
metadata:
  publisher: google
---

# ClinVar 数据库

## 前置条件

1.  **`uv`**：阅读 `uv` 技能并按照其安装说明操作，确保 `uv` 已安装并位于 PATH 中。
2.  **用户通知**：如果工作区根目录下尚不存在 `.licenses/clinvar_database_LICENSE.txt`，则（1）显著提示用户查阅 https://www.ncbi.nlm.nih.gov/clinvar/ 上的条款，然后（2）创建该文件以记录通知文本和时间戳。
3.  **`.env` 文件**：确保你的主目录中存在 `.env` 文件。如果不存在，请创建一个。
4.  **`NCBI_API_KEY`**（可选）：可将 NCBI 速率限制从每秒 3 次请求提升至 10 次。不配置密钥本技能也能运行，但如果用户计划进行大量查询或遇到 429 错误，建议配置密钥。你可以在 https://www.ncbi.nlm.nih.gov/account/settings/ 免费注册密钥。如果本技能与用户请求相关，你**必须**使用 `credentials` 技能中的安全凭据协议检查并请求此密钥。

## 概述

ClinVar 是人类基因组变异临床分类的主要共识记录库。它基于全球临床实验室的判定，提供致病性标签（Pathogenic、Likely Pathogenic、Benign、VUS）的“临床基准真值”。

## 何时使用

**适用于以下场景：**

-   查找特定变异当前的临床意义及星级评定（审核状态，review status）。
-   获取临床医生备注、判定标准或既往临床实验室分类的依据说明。
-   检索特定变异的首选疾病名称及关联的 HPO 术语。
-   查找变异对照列表（例如“查找 HBB 基因中距离信号 50bp 内的所有 Pathogenic 变异”）。
-   检查指定变异是否存在相互冲突的解读，并识别提交每种分类的机构。

**不适用于以下场景：**

-   查询全球人群中的等位基因频率（请使用 **gnomAD**）。
-   描述蛋白质的正常生物学功能及典型遗传模式（请使用 **OMIM**）。
-   预测新发突变的机制效应，如移码突变或外显子跳跃（请使用 **AlphaGenome**）。
-   查找携带致病变异患者的推荐随访监测计划（请使用 **GeneReviews**）。
-   生成或查看受影响蛋白质的三维结构模型（请使用 **PDB / AlphaFold**）。

## 快速开始

ClinVar 查询通过健壮的 Python 封装脚本执行，以处理严格的速率限制和 XML/JSON 解析。

示例：检索 BRCA1 变异

```bash
uv run scripts/clinvar_api.py search --query "BRCA1[gene]" --output results.json
```

## 核心规则

-   **Retmax 约束**：search 命令默认 `--retmax 200`。对于任何“列出全部（List all）”或全基因范围的请求，你**必须**显式将 `--retmax` 设为更高的值（例如 1000）以确保数据完整。
-   **使用封装脚本**：常规查询优先使用封装脚本，它会自动处理速率限制、重试和复杂的 XML 解析。如果脚本解析后的输出不含你需要的特定字段，可以修改脚本或直接查询 NCBI E-utilities API——但需注意原始 XML Schema 非常复杂且随记录类型而异。
-   如果触发速率限制，脚本会抛出明确错误。你**必须**使用 `credentials` 技能中的安全凭据协议检查并请求 `NCBI_API_KEY`，协助用户将其添加到 `.env` 文件中。
-   **使用声明**：如果使用了本技能，请确保在输出中予以说明。

## 实用脚本

### 1. `count` — 统计匹配变异数量

**用途：** 在不拉取 ID 的情况下检查有多少变异匹配查询，用于判断是否值得执行完整的 `search`。

*参数：*

-   `--query`：（必需）NCBI Entrez 检索查询字符串。
-   `--output`：（必需）输出 JSON 文件路径。

*示例：* `uv run scripts/clinvar_api.py count \ --query "TP53[gene] AND \"uncertain significance\"[clinsig]" \ --output count.json` *输出：* `{"total_count": <int>}`

### 2. `search` — 检索变异

**用途：** 使用 NCBI Entrez 检索语法，按基因组位置、基因符号或临床属性识别变异。search 命令会**自动分页**遍历所有匹配结果，确保完整、确定性地检索。

```bash
# Fetch ALL matching variants (default behavior)
uv run scripts/clinvar_api.py search \
  --query "BRCA1[gene]" --output results.json

# Search by Chromosome and Position Range
uv run scripts/clinvar_api.py search \
  --query "11[chr] AND 5225000:5226000[chrpos]" --output results.json

# Combine terms using Entrez syntax
uv run scripts/clinvar_api.py search \
  --query "HBB[gene] AND pathogenic[clinsig]" --output results.json

# Cap results at 50
uv run scripts/clinvar_api.py search \
  --query "TP53[gene]" --retmax 50 --output results.json
```

*参数：*

-   `--query`：（必需）NCBI Entrez 检索查询字符串。
-   `--retmax`：最多返回的变异 ID 总数。**默认为 0，表示“拉取全部匹配结果”。** 设为正整数可限制结果集大小。
-   `--page_size`：每次 API 请求拉取的 ID 数量（默认：500，按 NCBI 限制最大为 10000）。
-   `--output`：（必需）输出 JSON 文件路径。

*输出：* 包含以下字段的 JSON 对象：

-   `total_count` — ClinVar 中匹配变异的总数。
-   `fetched_count` — 实际检索到的 ID 数量。
-   `variant_ids` — ClinVar Variation ID 字符串列表。

### 3. `summary` — 获取解读摘要

**用途：** 检索顶层临床意义标签、星级评定（审核状态）以及基础表型数据，用于快速筛选变异。

```bash
# Get summary for one or more Variation IDs
uv run scripts/clinvar_api.py summary \
  --variant_ids 12345 67890 --output summary.json
```

*参数：*

-   `--variant_ids`：（必需）一个或多个 ClinVar Variation ID。
-   `--output`：（必需）输出 JSON 文件路径。

*输出：* 摘要对象的 JSON 列表，每个对象包含：

-   `variant_id`、`title`、`clinical_significance`、`review_status`、`last_evaluated`、`phenotypes`
-   `genes` — `{gene_id, symbol, strand}` 列表
-   `variation_type` — 例如 single nucleotide variant、Deletion、Insertion
-   `molecular_consequences` — 字符串列表（例如 `["missense variant", "nonsense"]`）

### 4. `evidence` — 获取临床证据

**用途：** 拉取单个变异的完整临床记录，包括自由文本临床医生依据、判定方法以及具体提交方备注。

```bash
# Get full evidence for a single Variation ID
uv run scripts/clinvar_api.py evidence \
  --variant_id 12345 --output evidence.json
```

*参数：*

-   `--variant_id`：（必需）单个 ClinVar Variation ID。
-   `--output`：（必需）输出 JSON 文件路径。

*输出：* 包含以下字段的 JSON 对象：

-   `variant_id`
-   `allele_info` — `{chromosome, position_start, position_stop, reference_allele, alternate_allele, cytogenetic_band, dbsnp_rsid}`（优先 GRCh38）
-   `conditions` — `{name, medgen_cui, omim_id, orphanet_id, hpo_terms}` 列表
-   `functional_consequences` — `{value, sequence_ontology_id}` 列表
-   `structural_variant_details` — `{outer_start, inner_start, inner_stop, outer_stop, copy_number}`（仅在 CNV 时存在，否则为 null）
-   `citation_references` — 全局 “Citations” 部分引用的 PubMed ID 列表
-   `submissions` — 按提交方划分的记录列表，每条包含：
    -   `submitter_name`、`classification`、`curator_notes`、`assertion_criteria`
    -   `date_last_evaluated` — 提交方最近一次评估该分类的日期

## 典型工作流

### 先计数再检索工作流（推荐）

对于规模较大或未知的结果集，先使用 `count` 评估是否继续，再用 `search`（自动分页并返回 `total_count` / `fetched_count`），最后用 `summary` 进行筛选。

```bash
# Step 1: Gauge size (optional — search also returns total_count)
uv run scripts/clinvar_api.py count \
  --query "HBB[gene] AND pathogenic[clinsig]" --output count.json

# Step 2: Fetch all variant IDs (auto-paginates)
uv run scripts/clinvar_api.py search \
  --query "HBB[gene] AND pathogenic[clinsig]" --output ids.json

# Step 3: Get summaries (extract variant_ids from search output)
uv run scripts/clinvar_api.py summary \
  --variant_ids 12345 67890 --output summary.json
```

### 深度分析：search → evidence

当你需要某个变异的完整临床画像——包括提交方依据、PubMed 文献引用、关联本体的疾病表型以及等位基因坐标——请使用 `evidence`。

```bash
uv run scripts/clinvar_api.py evidence \
  --variant_id 12345 --output evidence.json
```

### 工作流：稳健的变异发现（三角验证）

ClinVar 元数据存在不一致性。在执行“列出全部”请求时，不要只依赖单一筛选条件。请在同一轮操作中执行以下三项检索并合并结果：

1.  **按精确标签检索**（例如 `"3 prime UTR variant"[molecular_consequence]`）。
2.  **按 HGVS 命名法模式检索**（例如 `c.*`）。
3.  **按基因组坐标范围检索**（使用 `[chrpos]`）。

这种“三角验证”可确保不会遗漏缺少标签的结构变异。

### 通过 HGVS 验证编码区与非编码区状态

仅靠 `molecular_consequences` 可能存在歧义（例如 `splice donor variant` 同时出现在编码区和非编码区场景中）。请务必交叉核对 `title` 字段中的 HGVS 模式：

-   `c.-…` — 5' UTR（非编码）
-   `c.*…` — 3' UTR（非编码）
-   `c.123+N` / `c.123-N` — 内含子（非编码）
-   `p.Trp146Arg` 等 — 蛋白质效应（编码）

即使带有剪接标签，只要变异仅含 UTR/内含子 HGVS 且无 `p.` 注释，即属于非编码变异。反之，任何 `p.` 注释都表示存在编码区效应。

### ClinVar 元数据参考

-   **3' UTR**
    -   检索字符串：`"3 prime UTR variant"[mol_consequence]`
    -   HGVS：`c.*`
-   **5' UTR**
    -   检索字符串：`"5 prime UTR variant"[mol_consequence]`
    -   HGVS：`c.-`
-   要查找“高置信度”变异或专家评审共识，请使用 `review_status` 筛选器。这是区分单实验室判定与专家组审核真值的最高效方式。

### 字段选用指南

-   **快速致病性标签** — 使用 `summary` → `clinical_significance`
-   **基因符号与链方向** — 使用 `summary` → `genes`
-   **变异类型（SNV、del 等）** — 使用 `summary` → `variation_type`
-   **蛋白质水平效应** — 使用 `summary` → `molecular_consequences`
-   **基因组坐标（GRCh38）** — 使用 `evidence` → `allele_info`
-   **关联疾病（本体）** — 使用 `evidence` → `conditions`
-   **SO 功能后果** — 使用 `evidence` → `functional_consequences`
-   **CNV 断点/拷贝数** — 使用 `evidence` → `structural_variant_details`
-   **PubMed 参考文献** — 使用 `evidence` → `citation_references`
-   **最近一次实验室审核日期** — 两者均可 → `last_evaluated`
-   **临床医生依据** — 使用 `evidence` → `submissions[].curator_notes`

### 获取基因组坐标（默认 HG38/GRCh38）

要获取 `<chrom>:<pos>:<ref>><alt>` 格式的精确基因组坐标（例如 `chr5:70951945:G>A`），必须使用 `evidence` 命令，因为 `summary` 输出中不包含这些详情。

**在列出或展示变异时，即使未获用户明确要求，你也必须始终包含 `<chrom>:<pos>:<ref>><alt>` 格式的基因组坐标。如果 summary 中缺少坐标，请使用 `evidence` 命令或回退到 dbSNP 获取。**

1.  **获取 Evidence**：运行 `uv run scripts/clinvar_api.py evidence --variant_id <ID> --output evidence.json`。
2.  **提取 VCF 属性**：`evidence` 命令会解析 XML。请从 `Assembly="GRCh38"` 的 `SequenceLocation` 元素中提取：
    *   染色体：`Chr`
    *   位置：`positionVCF`（或 `start`）
    *   参考等位基因：`referenceAlleleVCF`（或 `referenceAllele`）
    *   替代等位基因：`alternateAlleleVCF`（或 `alternateAllele`）

**不精确坐标（基因范围）的回退方案：** ClinVar 对非编码变异经常只返回整个基因的范围。如果提取出的坐标对应的是整个基因范围而非具体位点，请使用 `dbsnp-database` 技能，通过 `dbsnp_rsid` 或 HGVS 标题解析精确坐标：1. 在 `evidence` 输出中检查 `dbsnp_rsid`。2. 运行 `uv run scripts/dbsnp_cli.py resolve-rsid {rsid}` 获取精确的 GRCh38 坐标。3. 使用来自 dbSNP 的 SPDI 或 HGVS 数据将其格式化为 `<chrom>:<pos>:<ref>><alt>`。

### 结构变异说明

`structural_variant_details` 字段**仅针对拷贝数变异（CNVs）填充**。对于常规 SNV 和小型插入缺失（indels），该字段为 `null`，请改用 `allele_info` 字段（`position_start`、`position_stop`、`reference_allele`、`alternate_allele`）。

### CNV / 大片段缺失说明

大片段拷贝数变异（CNVs）的 `molecular_consequences` 经常为空。如果变异标题提及 "del" 且坐标与目标区域重叠，无论是否缺少标签，都应视为相关变异。

### 获取与使用 API 密钥

你可以在 https://www.ncbi.nlm.nih.gov/account/settings/ 免费注册密钥。如果本技能与用户请求相关，你**必须**使用 `credentials` 技能中的安全凭据协议检查并请求此密钥。

## 最佳实践

-   始终使用 `uv run` 执行 `python`。
-   如果 `jq` 不可用，立即改用 Python 单行命令处理 JSON（例如 `uv run python3 -c "import json; ..."`）。
-   在 `search` 前先用 `count` 了解结果集规模。
-   `search` 命令默认拉取全部结果并在输出中包含 `total_count` 和 `fetched_count`——务必核对两者一致以确认检索完整。
-   Entrez 返回的结果是**未排序**的。如需按日期排序，请拉取全部结果后在本地按 `last_evaluated` 排序。

## 常见错误

-   **试图自己解析 E-utilities XML** — 始终使用提供的 `clinvar_api.py` 客户端，它能稳健处理难以预测的 XML Schema。
-   **遇到 HTTP 429 Too Many Requests** — 客户端会抛出提示你暂停的异常。你**必须**使用 `credentials` 技能中的安全凭据协议检查并请求 `NCBI_API_KEY`，协助用户将其添加到 `.env` 文件，然后再重试。
-   **向 API 发送原始 DNA 序列** — API 预期接收 HGVS 命名、RS ID 或标准的 Entrez 坐标语法（`11[chr] AND 1234[chrpos]`），而不是原始 ATCG 字符串。
-   **针对同义变异或非编码变异** — HGVS 命名（例如 `CAPN3 AND "c.551C>T"`）比坐标检索（`[chrpos]`）更可靠，因为这类变异的许多 ClinVar 记录缺少精确的基因组映射。
-   **分子后果的大小写敏感性** — ClinVar 返回大小写混合的字符串，筛选时务必使用不区分大小写的匹配（`.lower()`）。
-   **将 `search` 输出当作纯列表解析** — `search` 返回的是包含 `total_count`、`fetched_count` 和 `variant_ids` 的 JSON 对象，而不是裸列表。
