---
name: human-protein-atlas-database
description: >
  当需要从 Human Protein Atlas (HPA) 获取半定量蛋白质表达及空间亚细胞定位数据时使用。
metadata:
  publisher: google
---

# Human Protein Atlas (HPA) 数据库集成

本技能提供来自 Human Protein Atlas (HPA) 的半定量蛋白质表达和空间定位数据。RNA-seq（例如 GTEx）只能说明基因是否发生转录，而 HPA 则可证实蛋白质产物是否真实存在、其在细胞内的具体定位（例如细胞核与细胞质），以及在全身血液循环中的浓度。这些数据基于正常人体组织及多种癌症类型的免疫组织化学（IHC）检测。

## 前置条件

1.  **`uv`**：阅读 `uv` 技能并按照其安装配置说明操作，确保 `uv` 已安装并位于 PATH 中。
2.  **用户告知**：如果工作区根目录中尚不存在 `.licenses/human_protein_atlas_database_LICENSE.txt`，则（1）醒目地提醒用户查阅 https://www.proteinatlas.org/about/licence 上的许可条款，随后（2）创建该文件以记录告知文本与时间戳。

## 适用场景

**在以下场景使用本技能：**

-   将基因符号映射为用于 HPA 查询的 Ensembl ID。
-   获取基于 IHC 染色的正常人体组织及癌症类型中的半定量蛋白质丰度（High、Medium、Low 或 Not Detected）。
-   查找蛋白质在细胞内定位的具体细胞器或亚细胞结构（例如 nucleoplasm、mitochondria）。
-   检查 RNA-seq 共识表达水平与蛋白质表达水平之间的一致性。
-   依据特定的蛋白质表达条件检索基因（例如“在杏仁核中高表达”或“分泌蛋白”）。

**以下场景请勿使用：**

-   查询 eQTL、pQTL 或任何变异水平关联。HPA 仅提供野生型表达数据，不包含 QTL 信息。
-   查询非人类物种的基因表达。HPA 仅针对人类蛋白质。
-   仅关注纯定量 RNA 表达而不关心蛋白质产物（请考虑改用 GTEx 技能）。

## 命令选择指南

**一次选对命令。** 将用户输入对应至下方的正确子命令：

-   将基因符号映射为 Ensembl ID：`resolve-ensembl-id`
-   获取组织蛋白质表达水平：`get-tissue-expression`
-   获取蛋白质的亚细胞定位：`get-subcellular-location`
-   获取基因的完整 HPA 元数据条目：`get-atlas-entry`
-   按特定条件在 HPA 中搜索基因：`search-hpa`

## 快速开始

```bash
# Map the ERBB2 gene symbol to its Ensembl ID
uv run scripts/hpa_cli.py resolve-ensembl-id ERBB2 --output /tmp/erbb2_id.json

# Get subcellular location by Ensembl ID
uv run scripts/hpa_cli.py get-subcellular-location ENSG00000141736 --output /tmp/erbb2_location.json
```

所有子命令都会将 JSON 写入磁盘。务必将输出保存在 `/tmp/` 目录中。如果未指定 `--output`，默认输出文件为 `/tmp/hpa_output.json`。

## 命令详解

### 1. `resolve-ensembl-id` —— 基因符号 → Ensembl ID

将常见基因符号（例如 `"TP53"`、`"ERBB2"`）映射为其 Ensembl 基因 ID。HPA 接口严格基于 Ensembl ID。

```bash
uv run scripts/hpa_cli.py resolve-ensembl-id TP53 --output /tmp/tp53_id.json
```

*参数：*

-   `gene_symbol`（位置参数）：标准基因符号（例如 `"TP53"`）。
-   `--output`：输出文件路径（默认：`/tmp/hpa_output.json`）。

### 2. `get-tissue-expression` —— 获取组织蛋白质水平

返回基于 IHC 染色的组织列表及其对应的蛋白质表达水平（High、Medium、Low 或 Not Detected）。

```bash
uv run scripts/hpa_cli.py get-tissue-expression ENSG00000130234 \
  --tissues "duodenum,thyroid gland" --output /tmp/tissue_expr.json
```

*参数：*

-   `ensembl_id`（位置参数）：Ensembl 基因 ID。
-   `--tissues`：用于筛选的逗号分隔组织列表（可选，默认返回全部可用组织）。
-   `--output`：输出文件路径（默认：`/tmp/hpa_output.json`）。

### 3. `get-subcellular-location` —— 获取亚细胞定位

检索该蛋白质已定位到的具体细胞器或细胞结构。

```bash
uv run scripts/hpa_cli.py get-subcellular-location ENSG00000141736 \
  --output /tmp/subcellular.json
```

*参数：*

-   `ensembl_id`（位置参数）：Ensembl 基因 ID。
-   `--output`：输出文件路径。

### 4. `get-atlas-entry` —— 获取完整 HPA 条目

获取某基因的完整元数据，包括 IHC 评分、RNA-seq 共识数据及亚细胞定位。

```bash
uv run scripts/hpa_cli.py get-atlas-entry ENSG00000254647 \
  --output /tmp/ins_entry.json
```

*参数：*

-   `ensembl_id`（位置参数）：Ensembl 基因 ID。
-   `--format`：返回条目的格式，例如 json（默认：`json`）。
-   `--output`：输出文件路径。

### 5. `search-hpa` —— 按属性搜索

支持按特定条件筛选基因（例如“在杏仁核中高表达”）。

```bash
uv run scripts/hpa_cli.py search-hpa \
  --query "brain_category_rna:amygdala" \
  --output /tmp/search_results.json
```

*参数：*

-   `--query`：搜索查询字符串。详情请参阅 references/search-api.md。
-   `--output`：输出文件路径。

## 核心规则

-   **使用封装脚本**：务必通过提供的辅助脚本查询数据库，而不要直接访问数据库。脚本会自动遵循合理使用规范并实现重试逻辑。
-   **使用说明**：如果使用了本技能，务必在最终输出中予以说明。

## API 版本说明

位于 `www.proteinatlas.org` 的 HPA 网站始终提供**最新**数据版本。旧版归档数据可通过 `vNN.proteinatlas.org`（例如 `v24.proteinatlas.org`）访问，而当前版本的子域名会重定向至 `www.proteinatlas.org`。本技能的脚本默认查询最新版本。

## 常见错误

-   如果未返回任何结果，请参照 `references/search-api.md` 中的 API 参考确认查询条件是否足够明确。
-   如果仍找不到结果，可在网络上搜索 HPA 示例查询语句，并参考其构造更准确的查询。
-   输出结果通常体积很大。请使用 jq 或编写自定义 Python 数据解析脚本处理搜索结果。切勿将其输出至 stdout 或直接 `cat` 输出文件。
