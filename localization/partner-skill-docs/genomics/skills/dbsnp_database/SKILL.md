---
name: dbsnp-database
description: >
  用于在 NCBI dbSNP 数据库中查询、映射与检索短遗传变异（SNP、indel）。支持在 rsID、VCF 格式基因组坐标和 HGVS 字符串之间相互解析。针对给定 rsID，返回变异类型、基因关联、临床意义、等位基因频率以及基因组坐标（GRCh38）。
metadata:
  publisher: google
---

# dbSNP 数据库集成

## 前置条件

1.  **`uv`**：阅读 `uv` 技能并按照其安装说明操作，确保 `uv` 已安装并位于 PATH 中。
2.  **用户通知**：如果工作区根目录下尚不存在 `.licenses/dbsnp_database_LICENSE.txt`，则（1）显著提示用户查阅 https://www.ncbi.nlm.nih.gov/snp/ 上的条款，然后（2）创建该文件以记录通知文本和时间戳。
3.  **`.env` 文件**：确保你的主目录中存在 `.env` 文件。如果不存在，请创建一个。
4.  **`NCBI_API_KEY`**（可选）：可将 NCBI 速率限制从每秒 3 次请求提升至 10 次。不配置密钥本技能也能运行，但如果用户计划进行大量查询或遇到 429 错误，建议配置密钥。你可以在 https://www.ncbi.nlm.nih.gov/account/settings/ 免费注册密钥。如果本技能与用户请求相关，你**必须**使用 `credentials` 技能中的安全凭据协议检查并请求此密钥。

## 核心规则

-   **使用封装脚本**：始终通过提供的封装脚本 `scripts/dbsnp_cli.py` 查询数据库，切勿自行构造 HTTP 或 curl 请求。该脚本会自动处理速率限制、重试与 JSON 解析。
-   **命令选择**：切勿使用 `search-region` 查找单个特定变异的 rsID；应改用 `resolve-variant`。
-   **输出大小**：除非确实需要，否则避免在 `get-variant` 上使用 `--full`，因为原始负载可能超过 1 MB。
-   **Shell 安全**：始终用单引号包裹 HGVS 字符串，防止 Shell 展开报错。
-   **使用声明**：如果使用了本技能，请确保在输出中予以说明。

## 何时使用

**适用于以下场景：**

-   将基因组变异（从 VCF 坐标或 HGVS 命名）映射到其标准 rsID。
-   检索某个 rsID 的摘要数据：变异类型、基因关联、临床意义以及人群等位基因频率。
-   将 rsID 转换回特定参考基因组组装版本上的基因组坐标。
-   查找某染色体区间内的所有已知变异。

**不适用于以下场景：**

-   获取附带提交方依据的临床致病性分类（请使用 **clinvar-database**）。
-   获取按人群祖源分层的精确群体等位基因频率（请使用 **gnomad-database**）。
-   预测新发突变的功能效应（请使用 **alphagenome-single-variant-analysis**）。
-   查看受变异影响的蛋白质三维结构（请使用 **alphafold-database-fetch-and-analyze / pdb-database**）。

## 命令选择指南

**力争一次选对命令。** 根据下方对照将用户输入映射到正确的子命令——通常一次命令调用即可满足需求。

-   用户提供……：运行以下命令
-   rsID（例如 `rs7412`、`rs268`）：`get-variant`
-   基因组坐标：chrom pos ref alt（例如 `8 19962213 C T`）：`resolve-variant`
-   HGVS 字符串（例如 `NC_000008.11:g.19962213del`）：`resolve-hgvs`
-   rsID 且需要获取其坐标：`resolve-rsid`
-   染色体区域（chrom start end）：`search-region`

> [!CAUTION] **切勿使用 `search-region` 查找单个特定变异的 rsID。** 如果用户提供了染色体、位置、参考等位基因和替代等位基因（四个值），请使用 `resolve-variant`——这是一次直接的单一 API 查询。`search-region` 仅用于普查某位置范围内的全部变异，可能返回成百上千条结果。

## 快速开始

```bash
# Look up variant rs7412: type, gene, clinical significance, MAF
uv run scripts/dbsnp_cli.py get-variant rs7412 --output /tmp/rs7412.json

# Find the rsID for a variant at chr8:19962213 C>T
uv run scripts/dbsnp_cli.py resolve-variant 8 19962213 C T \
  --output /tmp/resolve.json
```

所有子命令都会将 JSON 写入磁盘。请始终将输出保存在 `/tmp/` 目录中。`--output` 标志为必填项。

## 命令列表

### 1. `get-variant` — 获取变异记录

检索单个 rsID 的 RefSNP 记录。默认情况下输出已精简为最常用的字段。同时支持 `rs268` 和 `268` 两种写法。

```bash
uv run scripts/dbsnp_cli.py get-variant rs268 --output /tmp/rs268.json
uv run scripts/dbsnp_cli.py get-variant 268 --assembly GCF_000001405.40 \
  --output /tmp/rs268.json
```

*参数：*

-   `rsid`（位置参数，必需）：RefSNP 标识符。
-   `--assembly`：RefSeq 组装版本号（默认：`GCF_000001405.40` = GRCh38）。
-   `--full`：返回完整的原始 JSON 负载——参见下方警告。
-   `--output`：输出文件路径（默认：`/tmp/dbsnp_output.json`）。

*精简输出字段：*

-   `refsnp_id`：数字形式的 rsID
-   `variant_type`：例如 `snv`、`ins`、`del`、`delins`
-   `genes`：排序后的基因符号列表（位点名称）
-   `clinical_significances`：临床意义标签列表
-   `minor_allele_frequencies`：研究名称、等位基因计数、总计数
-   `placements`：所请求参考组装版本上的基因组定位信息

> [!WARNING] **关于 `--full`：** 原始 RefSNP 负载通常为 50–500 KB，对于拥有大量提交记录的临床重要变异甚至可能超过 1 MB。仅当你明确需要精简输出中不包含的数据时才使用 `--full`，例如：
>
> -   涵盖每个转录本与蛋白质异构体的完整 HGVS 命名。
> -   包含单个提交方详情和时间戳的完整提交历史。
> -   研究内按亚人群划分的人群等位基因频率明细（例如 gnomAD 各亚群计数）。
> -   跨多个参考组装版本（同时包含 GRCh37 和 GRCh38）的完整基因组定位集合。
> -   显示哪些旧 rsID 被合并到此 rsID 的合并历史。

### 2. `resolve-variant` — 基因组坐标 → rsID

根据基因组坐标（染色体、位置、参考等位基因、替代等位基因）确定变异的 rsID。**当用户以空格分隔坐标形式提供变异（如 `8 19962213 C T`）时，应使用此命令。**

```bash
uv run scripts/dbsnp_cli.py resolve-variant 8 19962213 C T \
  --output /tmp/resolve.json
```

*参数：*

-   `chrom`（位置参数）：染色体编号（例如 `8`）或 RefSeq 序列登录号（例如 `NC_000008.11`）。**X 和 Y 染色体必须传入对应的数字编号：X 为 `23`，Y 为 `24`。**
-   `pos`（位置参数）：1-based 基因组位置。
-   `ref`（位置参数）：参考等位基因（例如 `C`）。
-   `alts`（位置参数）：替代等位基因，逗号分隔（例如 `T`）。
-   `--assembly`：RefSeq 组装版本号（默认：`GCF_000001405.40`）。
-   `--output`：输出文件路径（默认：`/tmp/dbsnp_output.json`）。

*输出：* `{"rsids": ["12345", "67890"]}`

### 3. `resolve-rsid` — rsID → 基因组坐标

获取已知 rsID 在特定参考组装版本上的基因组定位（序列 ID 与等位基因详情）。

```bash
uv run scripts/dbsnp_cli.py resolve-rsid rs7412 --output /tmp/coords.json
```

*参数：*

-   `rsid`（位置参数）：RefSNP 标识符。
-   `--assembly`：RefSeq 组装版本号（默认：`GCF_000001405.40`）。
-   `--output`：输出文件路径（默认：`/tmp/dbsnp_output.json`）。

*输出：* `{"rsid": "7412", "assembly": "...", "placements": [...]}`

### 4. `resolve-hgvs` — HGVS → rsID

查找与某条 HGVS 表达式对应的 rsID。

```bash
uv run scripts/dbsnp_cli.py resolve-hgvs 'NC_000008.11:g.19962213del' \
  --output /tmp/hgvs.json
```

*参数：*

-   `hgvs`（位置参数）：HGVS 字符串。
-   `--assembly`：RefSeq 组装版本号（默认：`GCF_000001405.40`）。
-   `--output`：输出文件路径（默认：`/tmp/dbsnp_output.json`）。

*输出：* `{"rsids": ["12345"]}`

> [!TIP] HGVS 字符串经常包含会被 Shell 解析的特殊字符（冒号、大于号）。请始终用**单引号**将其包裹，以防止 Shell 展开。

### 5. `search-region` — 区域变异检索

查找限定染色体区间内的所有 rsID。

```bash
uv run scripts/dbsnp_cli.py search-region 7 117100000 117300000 \
  --output /tmp/region.json
```

*参数：*

-   `chrom`（位置参数）：染色体（例如 `7`）。**X 染色体请使用 `23`，Y 染色体请使用 `24`。**
-   `start`（位置参数）：起始位置。
-   `end`（位置参数）：终止位置。
-   `--retmax`：最多返回的 rsID 数量（默认：500，上限：5 000）。
-   `--output`：输出文件路径（默认：`/tmp/dbsnp_output.json`）。

*输出：*

```json
{
  "rsids": ["12345", "67890", "..."],
  "returned": 500,
  "total_available": 1423,
  "truncated": true,
  "note": "Only 500 of 1423 variants returned.  Increase --retmax ..."
}
```

当 `total_available` 超过已返回数量时，输出会包含 `truncated` 标志和 `note` 提示。调高 `--retmax` 可获取更多结果（最高 5 000）。

## 典型工作流

### 根据坐标识别已知变异

```bash
# Step 1: Map VCF coordinates to rsID
uv run scripts/dbsnp_cli.py resolve-variant 19 44908684 T C \
  --output /tmp/step1.json

# Step 2: Get the full details for the resolved rsID
uv run scripts/dbsnp_cli.py get-variant <rsid_from_step1> \
  --output /tmp/step2.json
```

### 普查基因区域内的变异

```bash
# Step 1: Find all variants in a region spanning the CFTR gene
uv run scripts/dbsnp_cli.py search-region 7 117100000 117300000 \
  --retmax 1000 --output /tmp/region.json

# Step 2: Retrieve details on individual rsIDs of interest
uv run scripts/dbsnp_cli.py get-variant <rsid> --output /tmp/detail.json
```

### 将 HGVS 命名转换为基因组坐标

```bash
# Step 1: Get the rsID for an HGVS expression
uv run scripts/dbsnp_cli.py resolve-hgvs 'NC_000019.10:g.44908684T>C' \
  --output /tmp/hgvs.json

# Step 2: Resolve that rsID to VCF-style coordinates
uv run scripts/dbsnp_cli.py resolve-rsid <rsid> --output /tmp/coords.json
```

## 默认组装版本与自动回退

Variation Services 端点（供 `get-variant`、`resolve-variant`、`resolve-rsid`、`resolve-hgvs` 使用）要求提供 **RefSeq 组装版本号**。GRCh38 的 RefSeq 登录号为 `GCF_000001405.40`，GRCh37 为 `GCF_000001405.25`。

`search-region` 子命令始终检索 GRCh38 坐标位置。

> [!IMPORTANT] **自动组装版本回退：** `resolve-variant` 和 `resolve-hgvs` 命令会先自动尝试 GRCh38。若未找到 rsID，它们会自动回退至 GRCh37 重试后再报告失败。发生回退时，输出 JSON 会包含一个 `"note"` 字段，说明最终在哪个组装版本上查询成功。**你无需手动切换组装版本重试**——脚本会透明地处理这一过程。

仅当你明确希望将查询**限定**在单一组装版本（例如已知用户坐标属于 GRCh37）时，才需要覆盖 `--assembly`。

## NCBI API 密钥与速率限制

不配置 API 密钥时，脚本限制为 **每秒 3 次请求**；配置密钥后可提升至 **每秒 10 次请求**。

你可以在 https://www.ncbi.nlm.nih.gov/account/settings/ 免费注册密钥。如果本技能与用户请求相关，你**必须**使用 `credentials` 技能中的安全凭据协议检查并请求此密钥。

## 排查 HTTP 500 错误

### 参考等位基因不匹配

如果收到 HTTP 500 错误，并提示声明的参考等位基因与参考序列不一致：

**含义：** 坐标位置本身可能有效，但你提供的参考等位基因（`ref`）与所请求组装版本该位点上的参考碱基不匹配。

**处理方法：** 1. **切勿机械重试**完全相同的查询。2. **核对参考组装版本**：坐标高度依赖组装版本。3. **切换组装版本**：如果之前查询的是 GRCh37，请尝试 GRCh38（使用 `--assembly GCF_000001405.40`）；如果之前查询的是 GRCh38，请尝试 GRCh37（使用 `--assembly GCF_000001405.25`）。

## 常见错误

-   **错误：** 忘记为 HGVS 字符串加引号。**修复：** 用单引号包裹：`'NC_000008.11:g.19962213del'`

-   **错误：** 向 `resolve-variant` 传入染色体名称而非序列登录号。**修复：** 使用数字染色体 ID（如 `8`）或 RefSeq 登录号（如 `NC_000008.11`）

-   **错误：** 在不需要的情况下对 `get-variant` 使用 `--full`。**修复：** 精简输出已覆盖绝大多数场景；`--full` 会返回 50–500 KB 以上的 JSON

-   **错误：** 误以为 `search-region` 默认返回全部结果。**修复：** 默认 `--retmax` 为 500；请检查输出中的 `total_available` 以确认结果是否被截断

-   **错误：** 在 `search-region` 中使用 GRCh37 坐标。**修复：** `search-region` 始终使用 GRCh38 坐标；若起点为 GRCh37，请先执行坐标转换（lift over）

-   **错误：** 首次调用失败后，手动切换 `--assembly` 重试 `resolve-variant` 或 `resolve-hgvs`。**修复：** 脚本已自动依次尝试 GRCh38 和 GRCh37，调用一次即可

-   **错误：** 传入 `X` 或 `Y` 作为染色体值。**修复：** 请使用对应数字编号：X 染色体用 `23`，Y 染色体用 `24`。CLI 默认以数字方式处理染色体。
