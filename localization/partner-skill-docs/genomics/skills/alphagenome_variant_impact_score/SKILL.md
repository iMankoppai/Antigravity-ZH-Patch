---
name: alphagenome-variant-impact-score
description: >-
  使用 AlphaGenome Variant Impact（AVI）评分对遗传变异的功能影响进行打分、注释与分析。支持通过 AlphaGenome Atlas API 查询 chr:pos:ref>alt 格式变异、注释 VCF/表格变异集、执行饱和诱变窗口扫描（1-based 闭区间 chr:start-end），以及提取 GENCODE v46 GTF 基因/外显子/剪接连接坐标。
metadata:
  publisher: google
---

# AlphaGenome 变异影响（AVI）分析

通过 `scripts/alphagenome_atlas_avi.py` 使用 AlphaGenome Variant Impact（AVI）模型对遗传变异进行打分和优先级排序。

> [!IMPORTANT] **仅限科研使用与临床安全规则**：AlphaGenome AVI 技能以及底层 AlphaGenome 模型/Atlas **严格作为科研工具使用**。访问输出结果需要 AlphaGenome API 密钥，并受禁止临床用途的服务条款约束。
>
> 1.  **禁止提供医疗建议或临床诊断**：你**绝不能**基于本技能或 AlphaGenome Atlas 的输出提供医疗建议、临床诊断、疾病管理策略或治疗方案。
> 2.  **严格限定在分子与功能层面**：高 AVI 评分反映的是**预测的分子/功能影响**（例如破坏剪接、改变转录因子结合、染色质可及性变化或编码区后果）。所有发现均须从分子机制和生物学注释角度阐述——切勿表述为临床诊断或医学结论。
> 3.  **禁止做出诊断性推论**：切勿将高功能影响外推为临床致病性、外显率或患者预后。如果用户提出临床或诊断问题，请明确说明 AlphaGenome 是科研工具，并将回答限定在预测的分子与功能效应范围内。

> [!IMPORTANT] **始终使用 AlphaGenome GENCODE v46 GTF（`scripts/alphagenome_atlas_avi.py gtf`）获取基因注释**：在检索基因模型、转录本 ID、外显子坐标、CDS/UTR 区域或剪接连接供体/受体边界时，**始终使用内置的 `scripts/alphagenome_atlas_avi.py gtf` 命令**。**切勿**查询外部来源（如 Ensembl REST API、UCSC、外部 GTF 数据库或 NCBI）以获取基因注释或转录本坐标。这能确保注释与评分及网站完全一致。

--------------------------------------------------------------------------------

## 前置用法

使用 `uv run` 运行 `scripts/alphagenome_atlas_avi.py`：

```bash
# Display CLI help:
uv run scripts/alphagenome_atlas_avi.py --help
```

> [!TIP] **代理与编程执行格式**：在代理工作流中调用 CLI 时，优先使用 `--format json` 或直接导出到文件（`-o <file>`）以获得确定性、结构化的解析结果，而不要从标准输出的 Markdown 表格中提取字段。

### 1. 查询变异（`query`）

以 1-based `chr:pos:ref>alt` 格式查询单个或多个变异，查看其评分及 18 项生物学特征归因权重：

```bash
# Query single variant with basic feature importances (stdout JSON preview):
uv run scripts/alphagenome_atlas_avi.py query "chr9:128225994:G>A" --format json

# Query variant with exact underlying Atlas track indices, biosamples, and target genes:
uv run scripts/alphagenome_atlas_avi.py query "chr9:128225994:G>A" --include_track_info --format json

# Query multiple variants and export full track info to a file (prevents stdout overflow):
uv run scripts/alphagenome_atlas_avi.py query "chr9:128225994:G>A" "chr22:36201698:A>C" \
  --include_track_info --format json -o query_results.json
```

*   **输出大小与重定向**：单变异的表格/JSON 查询较为紧凑（约 1.0–1.5 KB）。当查询超过 $3$ 个变异，或传入 `--include_track_info --format json`（每个变异约生成 3.9 KB）时，**始终使用 `-o <file.json>` 或 `-o <file.tsv>` 直接导出到文件**，以免超出上下文窗口限制。
*   **典型耗时**：约 0.5–1.0 秒/变异（包含环境启动总计约 12–15 秒）。单次调用超过 $100$ 个变异时耗时超过 $1$ 分钟。

### 2. 注释并排序变异文件（`annotate`）

以标准 Ensembl VEP `CSQ` 格式注释 VCF（或 CSV/TSV/Parquet）文件：

```bash
uv run scripts/alphagenome_atlas_avi.py annotate \
  --input test_data/example_variants.vcf \
  --output annotated_variants.vcf \
  --top_k 20 \
  --min_phred 15.0 \
  --top_output top_variants.json
```

*   **输出大小与重定向**：`annotate` 通过 `--output`（`.vcf`、`.vcf.gz`、`.parquet`、`.tsv`、`.csv`）将完整变异集直接流式写入磁盘。标准输出仅显示有界摘要（Top 候选变异表 + Top 3 模态分解，约 4.0–5.5 KB）。当下游工具需要机器可读的 Top 候选数据时，使用 `--top_output <file.json>`。
*   **典型耗时与规模扩展**：吞吐量约为 10 个变异/秒（默认）或 5 个变异/秒（含轨道信息）。小型变异集（$\le 100$ 个变异）耗时约 15 秒。$\ge 500$ 个变异的集合会静默执行超过 $1$ 分钟（例如 1,000 个变异约 2–3 分钟；10,000 个变异约 20 分钟）。

### 3. 饱和诱变窗口扫描（`region`）

扫描 1-based 闭区间基因组窗口（`chr:start-end`），对所有可能的单核苷酸替换打分（长度为 $N$ bp 的窗口包含 $3 \times N$ 个变异）：

```bash
uv run scripts/alphagenome_atlas_avi.py region \
  --region chr9:128225990-128226000 \
  --min_phred 15.0 \
  --top_k 20 \
  --output region_hotspots.tsv
```

*   **输出大小与重定向**：扫描 100 bp 窗口会产生 300 个 SNV（约 42 KB TSV / 约 105 KB JSON），而 1,000 bp 窗口会产生 3,000 个 SNV（约 421 KB TSV / 约 1.06 MB JSON）。**始终指定 `--output <file.tsv|parquet>`** 以保存完整数据集；标准输出仅显示前 20 名候选预览。
*   **典型耗时**：通过 gRPC 查询预计算的稠密评分，最多 1,000 bp（默认 `--max_window_size`）仅需 **1.5–3.0 秒**。

### 4. 检查 Atlas 数据库元数据（`metadata`）

导出或检索已注册评分器、18 项生物学特征定义或实验轨道目录：

```bash
# List all registered scorers:
uv run scripts/alphagenome_atlas_avi.py metadata --scorers --format json

# List the 18 biological feature attribution modalities:
uv run scripts/alphagenome_atlas_avi.py metadata --features --format json

# Search experimental tracks by query keyword with a controlled preview (top 20):
uv run scripts/alphagenome_atlas_avi.py metadata --tracks --query "GATA1" --top_n 20

# Dump complete 9,440-track catalog to Parquet or TSV for offline search:
uv run scripts/alphagenome_atlas_avi.py metadata --tracks --output atlas_tracks.parquet
```

*   **输出大小与重定向**：`--features`（约 1.3 KB）和 `--scorers` 表格（约 1.7 KB）均安全低于 4 KB。实验轨道目录包含 **9,440 条轨道**（约 972 KB 表格 / 约 2.55 MB JSON）。**切勿将未筛选的轨道直接输出到标准输出**；务必提供精确的 `--query`、指定 `--top_n 20`，或导出到 `--output atlas_tracks.parquet`。
*   **典型耗时**：约 1.5–2.5 秒。

### 5. 检查基因结构与剪接连接（`gtf`）

查询 GENCODE v46 基因注释，提取带供体/受体坐标的 1-based 外显子边界，并计算经典剪接连接与外显子跳跃剪接连接坐标：

```bash
# Query MANE Select exon boundaries for a gene (stdout JSON preview):
uv run scripts/alphagenome_atlas_avi.py gtf --gene CAPN3 --exons --format json

# Query canonical and exon-skipping splice junctions for a variant locus:
uv run scripts/alphagenome_atlas_avi.py gtf --variant "chr15:42387805:C>G" --junctions --format json

# Extract CDS and UTR segments for an Ensembl transcript ID:
uv run scripts/alphagenome_atlas_avi.py gtf --transcript_id ENST00000397163.8 --cds --utr --format json
```

*   **输出大小与重定向**：带 `--exons` 的单基因 MANE Select 查询非常紧凑（<2.5 KB）。当传入 `--all_transcripts`（30–500 KB）、`--region`（$>50\text{ kb}$）、`--format json`，或查询外显子数 $>30$ 的基因（如 `TTN`、`DMD`）时，**始终导出到 `--output <file.tsv|parquet>` 或重定向（`> gtf_out.json`）**。
*   **典型耗时与内存**：会加载 318 MB 的 GENCODE v46 feather 数据集（约占 4.37 GB 内存）。命中缓存的查询耗时约 **4–6 秒**。首次冷启动从 GCS 下载文件在公司/Cloudtop 网络下耗时约 **5–10 秒**，但在外部网络下可能需要 **60–90 秒**。初次下载期间切勿过早终止进程。

--------------------------------------------------------------------------------

## Python SDK 编程用法

在 Python 中以编程方式查询 AlphaGenome 时：

1.  **客户端工厂**：始终使用 `atlas.create(api_key)` 实例化客户端——**切勿**直接实例化 `atlas.AtlasClient()`（它需要内部 gRPC stub）。
2.  **坐标系**：`genome.Interval` 采用 **0-based 左闭右开索引**（`[start, end)`）。查询 1-based 闭区间 `chr:start_1_based-end_1_based` 时，应传入 `start = start_1_based - 1` 和 `end = end_1_based`。
3.  **单个变异**：`genome.Variant.from_str("chr:pos:ref>alt")` 预期使用 **1-based** 位置坐标。

```python
import os
from alphagenome.atlas import atlas
from alphagenome.data import genome
import dotenv

dotenv.load_dotenv(os.path.expanduser('~/.env'))
client = atlas.create(os.environ['ALPHAGENOME_API_KEY'])

# Query 1-based closed interval chr11:5225727-5226575 using 0-based half-open [5225726, 5226575)
interval = genome.Interval(chromosome='chr11', start=5225726, end=5226575)
results = client.query_interval(
    interval,
    requested_scorers=['AVI_SCORE', 'AVI_SCORE_FEATURE_IMPORTANCE'],
)

# Query single variant with 1-based coordinate
variant = genome.Variant.from_str('chr11:5225488:A>T')
variant_scores = client.query_variant(
    variant,
    requested_scorers=['AVI_SCORE', 'AVI_SCORE_FEATURE_IMPORTANCE'],
)
```

--------------------------------------------------------------------------------

## 输出 Schema 与响应结构

### 1. VCF CSQ 与 INFO 标签 Schema（`annotate`）

写出带注释的 VCF 文件时，会注入以下注释信息：

*   **Ensembl VEP `CSQ` 格式字符串**：`Allele|AVI_PHRED|AVI_RAW|AVI_QUANTILE|AVI_TOP_PERCENTILE|AVI_TOP_FEATURE`
*   **子字段定义**：
    *   `Allele`（*string*）：替代等位基因碱基（例如 `A`）。
    *   `AVI_PHRED`（*float*）：校准后的 Phred 影响评分（$\text{Phred} = -10 \cdot \log_{10}(1.0 - \text{quantile})$）。范围：`[0.0, ~70.0]`。分值越高表示功能影响越大。
    *   `AVI_RAW`（*float*）：原始连续模型预测值。
    *   `AVI_QUANTILE`（*float*）：校准后的尾部分位数（$1 - \text{CDF}$）。范围：`(0.0, 1.0]`。
    *   `AVI_TOP_PERCENTILE`（*float*）：全基因组 SNV 中的前百分位（$10^{-\text{Phred}/10} \times 100\%$，例如 `0.0380` 表示前 0.038%）。
    *   `AVI_TOP_FEATURE`（*string*）：贡献最大的生物学模态显示名称（例如 `Splicing`、`AlphaMissense`、`ChIP-TF`、`DNASE-seq`、`Cactus`）。
*   **独立 INFO 标签**（除非指定 `--vep_csq_only`）：`AVI_PHRED=Float`、`AVI_RAW=Float`、`AVI_QUANTILE=Float`、`AVI_TOP_PERCENTILE=Float`、`AVI_TOP_FEATURE=String`。

### 2. 表格与 JSON 记录 Schema（`query`、`region`、`--top_output`）

导出至 JSON、TSV、CSV 或 Parquet 的输出记录包含以下字段：

*   `rank`（*integer*，出现在 `--top_output` 和 `region` 表格导出中）：按 Phred 降序排列的 1-based 候选排名。
*   `variant`（*string*）：`chr:pos_1_based:ref>alt` 格式的基因组变异字符串（例如 `chr9:128225994:G>A`，坐标为 1-based）。
*   `chromosome`（*string*）：带 `chr` 前缀的染色体名（例如 `chr9`）。
*   `position`（*integer*）：1-based 基因组坐标。
*   `ref`（*string*）：参考等位基因碱基。
*   `alt`（*string*）：替代等位基因碱基。
*   `avi_phred`（*float*）：校准后的 Phred 标度评分。
*   `avi_raw`（*float*）：原始连续模型评分。
*   `avi_quantile`（*float*）：尾部分位数（$1 - \text{CDF}$）。
*   `top_percentile`（*float*）：精确的前百分位数值（例如 `0.3421` 表示前 0.34%）。
*   `top_modality`（*string*）：贡献最大的生物学模态显示名称（例如 `Splicing`、`AlphaMissense`、`ChIP-TF`）。
*   `top_feature_importance`（*float*）：首要模态的归因权重（SHAP 值）。
*   **可选归因权重（`--include_features`）**：18 列 `fi_<MODALITY>`（例如 `fi_MERGED_SPLICING`、`fi_ALPHAMISSENSE`、`fi_MAX_ABS_RNA_SEQ`、`fi_CACTUS_241_WAY`）。
*   **可选轨道溯源（`--include_track_info`）**：`track_idx_<MODALITY>`、`track_name_<MODALITY>`、`track_biosample_<MODALITY>`、`track_gene_<MODALITY>`。

### 3. GTF 查询 Schema（`gtf`）

使用 `gtf --format json` 查询基因结构时，每个转录本对象提供：

*   **基因与转录本元数据**：`gene_name`、`gene_id`、`transcript_id`、`transcript_type`、`chromosome`、`start`、`end`、`strand`、`is_mane_select`、`num_exons`（坐标为 1-based 闭区间）。
*   **外显子数组（`--exons`）**：
    *   `exon_number`（*int*）：按转录本 5' 到 3' 顺序的 1-based 外显子编号。
    *   `start`、`end`、`width`（*int*）：1-based 闭区间外显子坐标及长度（bp）。
    *   `acceptor`、`donor`（*int*）：1-based 5' 剪接受体与 3' 剪接供体坐标。
    *   `overlaps_variant`（*bool*）：若与查询突变位点重叠则为 True。
*   **剪接连接数组（`--junctions`）**：
    *   `type`（*string*）：`Canonical Intron {i}` 或 `Exon {k} Skipping`。
    *   `upstream_exon`、`downstream_exon`（*int*）：按转录本 5' 到 3' 顺序的 1-based 侧翼外显子编号。
    *   `junction_start`、`junction_end`（*int*）：1-based 基因组供体与受体坐标。
    *   `intron_length`（*int*）：内含子长度（bp）。
    *   `score_id`（*string*）：构建好的 Atlas 轨道对比令牌。
    *   `atlas_url`（*string*）：指向 Atlas 轨道预测的可点击深度链接。
*   **CDS 与 UTR 数组（`--cds`、`--utr`）**：1-based 闭区间 `start`、`end`、`width`（*int*）。

--------------------------------------------------------------------------------

## 评分指标与解读

*   **AVI Phred**：校准评分（`Phred = -10 * log10(1.0 - quantile)`）：
    *   `Phred >= 40`：全基因组所有 SNV 中预测影响位于**前 0.01%**。
    *   `Phred >= 30`：全基因组所有 SNV 中预测影响位于**前 0.10%**。
    *   `Phred >= 20`：全基因组所有 SNV 中预测影响位于**前 1.0%**。
    *   `Phred >= 15`：全基因组所有 SNV 中预测影响位于**前 3.16%**。
    *   `Phred >= 10`：全基因组所有 SNV 中预测影响位于**前 10.0%**。
    *   `Phred < 10`：全基因组所有 SNV 中位于**后 90%**。
*   **Top Percentile**：具有同等或更高影响的全基因组 SNV 精确百分比：`Top Percentile = 10^(-Phred/10) * 100%`（例如 Phred 29.7 $\implies$ 前 0.11%）。
*   **Top Modality**：主导生物学特征归因（`metadata --features`）。

--------------------------------------------------------------------------------

## 可视化与 Atlas 深度链接

> [!IMPORTANT] **带变异评分时必须提供 Atlas 深度链接**：每当报告、讨论或展示某个变异的 AVI 评分时（无论是单变异查询、候选排序表还是基因组区域扫描），你**必须始终为每个变异提供可点击的 [AlphaGenome Atlas](https://deepmind.google.com/science/alphagenome/atlas) 深度链接**。

1.  **优先使用用户上下文**：始终**优先采纳用户提供的上下文**（如疾病、组织或相关细胞类型）。若缺失，在 `query` 中使用 `--include_track_info` 来发现起驱动作用的生物样本、细胞系、本体 CURIE 和轨道索引。
2.  **强制性剪接与 RNA-seq 联合绘图规则**：每当绘制或可视化剪接变异时，**必须始终将连续 RNA-seq 表达轨道与剪接轨道（`SPLICE_JUNCTIONS`、`SPLICE_SITE_USAGE`、`SPLICE_SITES`）一并绘制**，以同时评估结构性剪接破坏及由此导致的转录本丰度变化。
3.  **Atlas 链接构建**：所有 URL 生成、布局配置（`lItems`）、生物样本筛选（`f`）以及 `/atlas/track-predictions` 对比图表链接，均请使用 **`alphagenome-atlas-website-links` 技能**（`scripts/alphagenome_atlas_links.py`）。
