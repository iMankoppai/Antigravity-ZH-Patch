---
name: gtex-database
description: >
  用于从 GTEx（Genotype-Tissue Expression）项目获取跨 54 种非病变人体组织的定量 RNA 表达数据和变异 eQTL 信息。
metadata:
  publisher: google
---

# GTEx 数据库集成

本技能从 GTEx Portal API V2 检索转录组学数据（RNA 表达基线）及表达数量性状位点（eQTLs），可访问跨 54 种人类组织的基因中位 TPM（Transcripts Per Million）值及变异的显著 eQTLs。

## 前置条件

1.  **`uv`**：阅读 `uv` 技能并按照其安装说明操作，确保 `uv` 已安装并位于 PATH 中。
2.  **用户通知**：如果工作区根目录下尚不存在 `.licenses/gtex_database_LICENSE.txt`，则（1）显著提示用户查阅 https://gtexportal.org/home/license 和 https://gtexportal.org/home/documentationPage#gtexApi 上的条款，然后（2）创建该文件以记录通知文本和时间戳。

## 何时使用

**适用于以下场景：**

-   将基因符号映射到其带版本号的 GENCODE ID。
-   检索基因在不同组织中的基线中位表达水平（以 TPM 计）。
-   查找特定基因表达水平最高的组织列表。
-   获取某个变异或染色体窗口内的显著单组织 eQTLs。
-   获取与特定基因关联的所有显著 eQTLs。
-   利用 eQTL 数据在 GWAS 位点语境下解读变异。

**不适用于以下场景：**

-   查询蛋白质水平表达或翻译后修饰（PTMs）。GTEx 仅测量 mRNA 丰度。
-   查询病变组织（如肿瘤样本、肝硬化组织）中的基因表达。GTEx 是正常非病变组织的基线图谱。
-   查询胚胎或胎儿期的基因表达。GTEx 捐献者均为成年人。

## 核心规则

**关键**：你**必须**遵守 GTEx Portal API 使用条款。

-   **使用封装脚本**：始终通过提供的辅助脚本查询数据库，切勿直接访问数据库。这些脚本会自动平滑执行所需的速率限制。
-   在适用处将每次分页请求限制为最多 250 条记录。
-   **使用声明**：如果使用了本技能，请确保在输出中予以说明。

## 命令选择指南

**力争一次选对命令。** 根据下方对照将用户输入映射到正确的子命令。

-   将基因符号映射为 GENCODE ID：`resolve-gencode-id`
-   获取基因的中位表达量（TPM）：`get-median-expression`
-   查找某基因表达量最高的组织：`get-top-expressed-tissues`
-   获取特定基因的所有 eQTLs：`get-gene-eqtls`
-   查找某染色体区域内的 eQTLs：`get-eqtls-in-region`

## 快速开始

```bash
# Map the TNF gene symbol to its GENCODE ID
uv run scripts/gtex_cli.py resolve-gencode-id TNF --output /tmp/tnf_id.json

# Get median expression of a gene by GENCODE ID
uv run scripts/gtex_cli.py get-median-expression ENSG00000232810.2 --output /tmp/tnf_expr.json
```

所有子命令都会将 JSON 写入磁盘。请始终将输出保存在 `/tmp/` 目录中。如果未指定 `--output`，默认输出文件为 `/tmp/gtex_output.json`。

## 命令列表

### 1. `resolve-gencode-id` — 基因符号 → GENCODE ID

将标准基因符号（例如 "JUN"、"TNF"）映射到其带版本号的 GENCODE ID。其他所有表达量和 eQTL 调用均需要此 ID。

```bash
uv run scripts/gtex_cli.py resolve-gencode-id TNF --output /tmp/tnf_id.json
```

*参数：*

-   `gene_symbol`（位置参数）：标准基因符号（例如 "TNF"）。
-   `--output`：输出文件路径（默认：`/tmp/gtex_output.json`）。

### 2. `get-median-expression` — 获取中位表达量（TPM）

检索某基因在全部 54 个 GTEx 组织或指定组织中的中位 TPM 值。

```bash
uv run scripts/gtex_cli.py get-median-expression ENSG00000232810.2 \
  --tissues "Whole Blood,Spleen" --output /tmp/expr.json
```

*参数：*

-   `gencode_id`（位置参数）：带版本号的 GENCODE ID。
-   `--tissues`：逗号分隔的组织 ID 列表（可选，默认返回全部 54 种组织）。
-   `--output`：输出文件路径（默认：`/tmp/gtex_output.json`）。

### 3. `get-top-expressed-tissues` — 获取最高表达组织

返回目标基因中位表达量最高的 `n` 种组织。

```bash
uv run scripts/gtex_cli.py get-top-expressed-tissues ENSG00000232810.2 \
  --n 5 --output /tmp/top_tissues.json
```

*参数：*

-   `gencode_id`（位置参数）：带版本号的 GENCODE ID。
-   `--n`：返回的 Top 组织数量（默认：5）。
-   `--output`：输出文件路径。

### 4. `get-gene-eqtls` — 获取基因的全部 eQTLs

返回指定组织中与该基因关联的所有显著 eQTL。

```bash
uv run scripts/gtex_cli.py get-gene-eqtls ENSG00000232810.2 \
  --tissues "Whole Blood" --output /tmp/eqtls.json
```

*参数：*

-   `gencode_id`（位置参数）：带版本号的 GENCODE ID。
-   `--tissues`：逗号分隔的组织 ID 列表（可选，默认为全部组织）。
-   `--output`：输出文件路径。

### 5. `get-eqtls-in-region` — 获取染色体区域内的 eQTLs

返回指定染色体窗口内（最大 8Mb）的所有显著单组织 eQTL。

```bash
uv run scripts/gtex_cli.py get-eqtls-in-region chr17 7000000 7100000 "Esophagus - Muscularis" \
  --output /tmp/region_eqtls.json
```

*参数：*

-   `chromosome`（位置参数）：染色体名称（例如 `chr17`）。
-   `start`（位置参数）：起始位置。
-   `end`（位置参数）：终止位置（距起始位置最多 8Mb）。
-   `tissue_id`（位置参数）：目标组织 ID。
-   `--output`：输出文件路径。

## 典型工作流

### 识别某基因表达量最高的组织

```bash
# Step 1: Map symbol to GENCODE ID
uv run scripts/gtex_cli.py resolve-gencode-id GATA4 --output /tmp/gata4_id.json

# Step 2: Query for top tissues using the resolved ID
uv run scripts/gtex_cli.py get-top-expressed-tissues <gencode_id> --n 5 \
  --output /tmp/gata4_top.json
```
