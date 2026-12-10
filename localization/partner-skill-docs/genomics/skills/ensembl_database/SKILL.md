---
name: ensembl-database
description: >
  查询 Ensembl 数据库以解析基因、转录本和蛋白质 ID，获取基因组或蛋白质序列、检索基因结构（外显子），以及获取变异后果与效应预测（VEP）。将本技能作为主要的 ID 转换器、基因组序列数据库和变异效应预测工具使用。
metadata:
  publisher: google
---

# Ensembl 数据库：ID 映射与基因组特征

## 前置条件

1.  **`uv`**：阅读 `uv` 技能并按照其安装说明操作，确保 `uv` 已安装并位于 PATH 中。
2.  **用户通知**：如果工作区根目录下尚不存在 `.licenses/ensembl_database_LICENSE.txt`，则（1）显著提示用户查阅 https://useast.ensembl.org/index.html 和 https://github.com/Ensembl/ensembl-rest/wiki 上的条款，然后（2）创建该文件以记录通知文本和时间戳。

## 概述

Ensembl 数据库是权威的基因组注释资源。本技能允许你与 Ensembl REST API 交互，以解析存在歧义的基因符号、交叉引用外部 ID（RefSeq、HGNC、UniProt、ENSG）、获取原始序列，以及检索详细的转录本结构。

**核心概念：**

-   **ENSG（基因）：** 人类基因的稳定标识符。其他物种会使用不同的三字母物种代码。
-   **ENST（转录本）：** 转录本（剪接异构体）的稳定标识符。
-   **ENSP（蛋白质）：** 翻译后蛋白质的稳定标识符。
-   **MANE Select：** Ensembl 与 NCBI 共同商定的共识主转录本。
-   **Canonical：** Ensembl 的代表性转录本（当 MANE 不可用或非人类物种时使用）。

## 核心规则

-   **使用封装脚本**：始终通过提供的辅助脚本查询数据库，切勿直接访问数据库。这些脚本会自动平滑执行所需的速率限制。
-   **默认物种：** 如果提示中未指明物种或存在歧义，默认使用 `"human"`。你**必须**明确向用户标明这一默认设定以确保其知晓。
-   **主转录本：** 列出基因的转录本时，除非用户明确要求所有可变剪接异构体，否则仅返回 MANE Select 转录本（人类）或 Canonical 转录本（其他物种）。当存在多个转录本而你默认选用主转录本时，**必须**向用户明确说明。
-   **参考组装版本处理：** 默认组装版本为 GRCh38。对于 GRCh37 请求，你**必须**使用 `--assembly GRCh37` 标志，并向用户明确说明当前使用的是非默认组装版本。
-   **输出位置：** 脚本默认将完整 JSON/FASTA 输出写入 `/tmp` 下的临时文件，或通过 `--output` 标志写入用户指定文件，同时在 stdout 打印精简摘要。
-   **使用声明**：如果使用了本技能，请确保在输出中予以说明。

### 可用命令

**1. 解析基因 ID** — 将基因符号、别名或 RefSeq ID 解析为 ENSG ID。若主符号未找到，会自动回退至同义词解析。

```bash
uv run scripts/ensembl_api.py resolve-gene TP53 --species human --output tp53.json
uv run scripts/ensembl_api.py resolve-gene PCL2 --output pcl2.json # Falls back to synonym resolution
```

**2. 将 ID 映射到外部数据库** — 将 Ensembl ID 交叉引用至 UniProt、HGNC、RefSeq 等数据库。

```bash
uv run scripts/ensembl_api.py map-id ENSG00000141510 --external-db UniProt --output uniprot_map.json
uv run scripts/ensembl_api.py map-id ENST00000269305 --external-db RefSeq_mRNA --output refseq_map.json
```

**3. 获取基因组序列** — 获取指定坐标窗口的原始 DNA 序列。可通过 `--assembly GRCh37` 支持 GRCh37。

```bash
uv run scripts/ensembl_api.py get-sequence 17:7661779-7687550 --species human --output seq.txt
uv run scripts/ensembl_api.py get-sequence chr9:21971100-21971200 --assembly GRCh37 --output seq_grch37.txt
```

**4. 基因摘要** — 获取高层元数据：符号、生物类型（biotype）、描述、染色体位置。

```bash
uv run scripts/ensembl_api.py gene-summary ENSG00000141510 --output gene_summary.json
```

**5. 列出转录本** — 获取某基因的所有转录本，可选 `--only-mane` 或 `--only-canonical` 筛选器。输出包含转录本支持等级（Transcript Support Level，TSL）。

```bash
uv run scripts/ensembl_api.py transcripts ENSG00000141510 --only-mane --output transcripts_mane.json
uv run scripts/ensembl_api.py transcripts ENSG00000141510 --only-canonical --output transcripts_canonical.json
uv run scripts/ensembl_api.py transcripts ENSG00000141510 --output transcripts_all.json
```

**5b. 经典转录起始位点（Canonical TSS）** — 获取某基因经典转录本的转录起始位点（TSS）单个坐标。

> [!NOTE] 与标准的 `transcripts` 命令不同，`canonical-tss` 同时接受基因符号（例如 `TP53`）和 Ensembl ID 并自动解析。它还会处理链方向计算（`+` 链 TSS 为 `Start`，`-` 链为 `End`），直接输出单个整数坐标。

```bash
uv run scripts/ensembl_api.py canonical-tss TP53 --output tp53_tss.json
uv run scripts/ensembl_api.py canonical-tss ENSG00000141510 --output tss.json
```

**6. 转录本结构** — 获取转录本的外显子坐标、CDS 边界以及计算得出的 5'/3' UTR 区域。

```bash
uv run scripts/ensembl_api.py transcript-structure ENST00000269305 --output structure.json
```

**7. 蛋白质信息** — 获取转录本对应的 ENSP ID 和序列长度。

```bash
uv run scripts/ensembl_api.py protein-info ENST00000269305 --output protein_info.json
```

**8. 蛋白质序列** — 获取转录本（ENST）或蛋白质（ENSP）ID 的氨基酸 FASTA 序列。

```bash
uv run scripts/ensembl_api.py protein-sequence ENST00000269305 --output protein.fasta
uv run scripts/ensembl_api.py protein-sequence ENSP00000269305 --output protein_ensp.fasta
```

**9. 变异后果预测（VEP）** — 预测基因组变异的分子后果。包含开源许可插件：AlphaMissense、Conservation、DosageSensitivity、IntAct、MaveDB、OpenTargets、LoF（Loftee）、NMD、UTRAnnotator、mutfunc、LOEUF。

```bash
uv run scripts/ensembl_api.py vep 9:21971147:T:C --species human --output vep.json
uv run scripts/ensembl_api.py vep rs699 --species human --output vep_rs699.json
```

VEP 标准输出示例：

```
[*] Variant: 9:21971147:T>C
[*] Most severe consequence: missense_variant
[*] Found 15 transcript consequences.

[*] VEP Predictions:

  - ENST00000304494 (CDKN2A): Consequence = missense_variant
  - ENST00000304494 (CDKN2A): Amino Acids = N/S
  - ENST00000304494 (CDKN2A): SIFT = deleterious (0.01)
  - ENST00000304494 (CDKN2A): AlphaMissense Class = likely_benign
  - ENST00000304494 (CDKN2A): AlphaMissense Pathogenicity = 0.2129
  - ENST00000304494 (CDKN2A): Conservation = 2.05
  - ENST00000304494 (CDKN2A): Dosage Sensitivity (Haplo) = 0.889228328567991
  - ENST00000304494 (CDKN2A): Dosage Sensitivity (Triplo) = 0.135514349094646
  - ENST00000304494 (CDKN2A): Loss of Function (LOEUF) = 0.791
```

**展示 VEP 结果：** 运行 VEP 命令后，你**必须**向用户完整呈现来自 stdout 的 VEP Predictions 列表。该列表既包含标准 VEP 预测（Consequence、Amino Acids、SIFT、PolyPhen），也包含开源插件结果（AlphaMissense、Conservation、Dosage Sensitivity、LOEUF、Loftee LoF、NMD、UTRAnnotator、Mutfunc）。**切勿**只做泛泛总结——应展示完整列表，使用户看到所有预测结果。如果列表很长（涉及大量转录本），请完整展示 MANE Select / canonical 转录本对应的行，并注明完整数据保存在 JSON 输出文件中。

## 解析输出

如果用户需要 stdout 未汇总的详细嵌套结构数据（例如某转录本第 2 号外显子的精确整数坐标）：

1.  定位 JSON 文件（通过 `--output` 指定的文件，或脚本打印的临时文件路径）。
2.  使用终端工具（如 `jq`）或编写简短的一次性 Python 代码片段提取所需的数据点。如果 JSON 文件非常庞大，**切勿**尝试将其完整读入上下文。

## 自定义查询

如果你需要发起脚本不支持的 API 调用（例如获取蛋白质结构域注释、跨参考组装版本坐标映射、同源检索、连锁不平衡或表型查询），请阅读 `references/ensembl_rest_api_reference.md` 获取可用端点、参数及响应字段的完整参考。

**关键：** 编写自定义脚本或采用替代方式调用接口时，你**必须**遵守 Ensembl REST API 的速率限制（最高每秒 15 次请求），并妥善处理 `429 Too Many Requests` 错误（例如采用指数退避重试）。
