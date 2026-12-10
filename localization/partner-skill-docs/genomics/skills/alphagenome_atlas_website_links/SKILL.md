---
name: alphagenome-atlas-website-links
description: >-
  构建 AlphaGenome Atlas 网站的深度链接与 URL。支持生成单变异探索链接（1-based VCF 风格坐标）、基因组位点视图（1-based 闭区间 chr:start-end）、候选变异汇总表以及 AlphaGenome 参考等位基因与替代等位基因（ref vs. alt）对比预测链接。适用于在 AlphaGenome Atlas 上可视化、探索、绘图或链接遗传变异与基因组位点，或当用户要求查看、检视或链接某基因组变异的预测结果时。不适用于在不使用 Atlas URL 的情况下直接计算原始 AlphaGenome 变异预测（请改用 alphagenome-single-variant-analysis 或 alphagenome-variant-impact-score）。
metadata:
  publisher: google
---

# AlphaGenome Atlas 深度链接与 URL 配置

为 AlphaGenome Atlas Web 应用（`https://deepmind.google.com/science/alphagenome/atlas`）构建并校验深度链接。

基础 URL：`https://deepmind.google.com/science/alphagenome/atlas`

> [!IMPORTANT] **带变异评分时必须提供 Atlas 深度链接**：每当展示、讨论或评估遗传变异评分时，你**必须始终提供可点击的 [AlphaGenome Atlas](https://deepmind.google.com/science/alphagenome/atlas) 深度链接**。请使用 `scripts/alphagenome_atlas_links.py` 自动生成链接与表格。

--------------------------------------------------------------------------------

## 前置用法

```bash
# 1. Single Variant Exploration Link:
uv run scripts/alphagenome_atlas_links.py variant "chr9:128225994:G>A" \
  --biosample K562 \
  --modalities RNA_SEQ,DNASE,CHIP_TF

# 2. Genomic Locus / Interval Link:
uv run scripts/alphagenome_atlas_links.py locus "chr11:5288500-5290500" \
  --biosample K562 \
  --modalities RNA_SEQ,DNASE,CHIP_TF

# 3. Format Candidate Variant Records Table (with embedded clickable links):
uv run scripts/alphagenome_atlas_links.py table --input top_variants.json --biosample K562

# 4. Construct Ref vs. Alt Track Predictions Link (/atlas/track-predictions):
uv run scripts/alphagenome_atlas_links.py track-predictions \
  --variant "chr15:42387805:C>G" \
  --gene CAPN3 \
  --biosample "Muscle_Skeletal"
```

--------------------------------------------------------------------------------

## 2. URL 查询参数

*   **`q`**（*string*，**必需**）：主要检索目标。支持 1-based 闭区间（`chr11:5288500-5290500`）、基因符号（`BRCA1`）、Ensembl ID（`ENSG00000012048`）或 1-based 变异（`chr7:27170000:A>G`）。
*   **`m`**（*enum*，可选）：视图模式。基因/变异默认为 `entity`，坐标区间默认为 `locus`。变异查询请使用 `variant`。（允许值：`locus`、`entity`、`variant`、`motifs`）。
*   **`i`**（*string*，可选）：以 1-based 闭区间 `chr:start-end` 格式指定的居中视口缩放区间（例如 `chr11:5289310-5289690`）。自动渲染基序（motif）时必需。
*   **`f`**（*string*，可选）：以 `KEY:VALUE` 格式逗号分隔的筛选谓词（例如 `BIOSAMPLE_NAME:K562,SCORER_MODALITY:RNA-seq,ASSAY_TRANSCRIPTOR_FACTOR:GATA1`）。控制可见的热图行。
*   **`lItems`**（*string*，可选）：布局项序列、AVI 评分轨道开关（`avi`）、分模态热图板块及固定轨道（pinned tracks）列表（例如 `avi,section:RNA_SEQ,section:DNASE,pinned:<TrackKey>`）。
*   **`scores`**（*string*，可选）：逗号分隔的 `ScoreId` 列表，用于 `/atlas/track-predictions` 页面对比（例如 `<ScoreId1>,<ScoreId2>`）。
*   **`md`**（*enum*，可选）：轨道预测视图中的当前激活模态标签页（`RNA_SEQ`、`SPLICE_JUNCTIONS`、`SPLICE_SITE_USAGE`、`DNASE`）。
*   **`tpRenames`**（*string*，可选）：针对特定评分预测的自定义标题覆盖（`ScoreId:CustomTitle`）。
*   **`tpLegendTitle`**（*string*，可选）：轨道预测图表卡片的自定义图例标题（例如 `Predicted Gene Expression`）。

> [!IMPORTANT] **变异查询格式**：`q` 中的变异必须严格遵循 `chr:pos_1_based:ref>alt` 格式（例如 `chr7:27170000:A>G` 或 URL 编码的 `chr7:27170000:A%3EG`，其中位置为 1-based）。**请勿使用**冒号分隔的等位基因（`A:G`）或 dbSNP rsID（不支持 rsID）。

--------------------------------------------------------------------------------

## 3. 多模态筛选与 Assay 分组陷阱（`f`）

### 筛选分组与布尔求值

`f` 中的筛选器映射到三个主要求值分组：

*   **`Biosample` 组（`BIOSAMPLE_NAME`、`BIOSAMPLE_TYPE`）**：按 **AND** 逻辑求值。
*   **`Assay` 组（`SCORER_MODALITY`、`ASSAY_TRANSCRIPTOR_FACTOR`、`ASSAY_HISTONE_MARK`）**：按 **OR** 逻辑求值。
*   **`Gene` 组（`GENE_NAME`）**：按 **OR** 逻辑求值。

### ⚠️ 强制性多模态筛选规则

`RNA-seq` 和 `DNase` 轨道没有转录因子代码（`transcriptionFactorCode === ""`）。如果 `f` 在 Assay 分组下*仅*包含 `ASSAY_TRANSCRIPTOR_FACTOR` 筛选器，`RNA-seq` 和 `DNase` 轨道将无法通过 Assay 组求值并从热图中被隐藏。

若要在展示特定 ChIP-seq 转录因子的同时显示 `RNA-seq` 和 `DNase` 轨道，**必须在 `f` 中显式包含 `SCORER_MODALITY:RNA-seq` 和 `SCORER_MODALITY:DNase`**（`scripts/alphagenome_atlas_links.py` 会自动处理此逻辑）：

```
f=BIOSAMPLE_NAME:<CellLine>,SCORER_MODALITY:RNA-seq,SCORER_MODALITY:DNase,ASSAY_TRANSCRIPTOR_FACTOR:<TF1>,ASSAY_TRANSCRIPTOR_FACTOR:<TF2>
```

--------------------------------------------------------------------------------

## 4. 布局配置、AVI 评分与固定轨道（`lItems`）

### 绘制 AVI 评分与模态板块

*   **AVI 变异影响轨道（`avi`）**：在 `lItems` 中包含 `avi` 可为目标区间或变异渲染顶层的 AlphaGenome Variant Impact 评分轨道。
*   **数据库模态板块（`section:<MODALITY>`）**：板块会为该模态下所有匹配轨道渲染完整的非固定热图（例如 `section:RNA_SEQ`、`section:DNASE`、`section:CHIP_TF`、`section:ATAC`、`section:CAGE`）。

### 固定轨道与基序实例（Motif Instances）

> [!NOTE] **特定轨道基序准则**：带有基序实例和贡献权重矩阵（CWM）序列标识的固定 Active-ISM 轨道，应**仅在明确要求针对单个轨道展示时添加**。只有有限子集的轨道（例如与该位点相关的关键 ChIP-TF 或 RNA-seq 轨道）支持并适合叠加固定基序视图。对于常规探索链接，优先使用默认的板块热图（`avi,section:RNA_SEQ,section:DNASE,section:CHIP_TF`）而不添加固定轨道。

基序实例与 CWM 序列标识**仅在碱基对分辨率下的固定序列轨道上渲染**（`ACTIVE_ISM` 或 `RAW_SCORES`，不含 `REF_SCORES`）。常规板块热图不会触发基序足迹渲染。

### 固定轨道键 Schema

```
pinned:<TrackMetadataName>:<StrandNumber>:<ScorerShortName>:<Source>
```

原始 URL 查询字符串中的 `lItems` 示例条目：

```
pinned:EFO:0002067%20TF%20ChIP-seq%20GATA1:3:CHIP_TF:ACTIVE_ISM
```

*   `<TrackMetadataName>`：来自元数据 proto 的精确轨道名（例如 `EFO:0002067 TF ChIP-seq GATA1`），在原始 URL 查询字符串中需进行百分号编码（空格编码为 `%20`；若通过 `urllib.parse.urlencode` 传入则无需预先编码）。
*   `<StrandNumber>`：`1`（`STRAND_POSITIVE`）、`2`（`STRAND_NEGATIVE`）、`3`（`STRAND_UNSTRANDED`）。
*   `<ScorerShortName>`：`RNA_SEQ`、`CHIP_TF`、`DNASE`、`ATAC`、`CAGE`、`PROCAP`、`CHIP_HISTONE`（或仅支持 `RAW_SCORES` 的模态：`SPLICE_SITES`、`SPLICE_SITE_USAGE`、`SPLICE_JUNCTIONS`、`POLYADENYLATION`、`CONTACT_MAPS`）。
*   `<Source>`：热图瓦片集数据源标识符：`ACTIVE_ISM`（按活性加权的 `_TIMES_ACTIVE` 基序足迹与 CWM 序列标识）、`RAW_SCORES`（原始 ISM 变异评分轨道，同样在所有模态上渲染原始 ISM 基序足迹与 CWM 序列标识）或 `REF_SCORES`（连续参考信号折线图，不含序列字母或基序）。校准（Calibrated）轨道与 AVI 轨道不可固定，且旧版 `:heatmap:...:<TilesetId>` 后缀会导致轨道查找失败并被忽略。

### 加载时自动显示基序的配方

1.  仅针对特定目标轨道，在 `lItems` 中直接追加 `pinned:<TrackMetadataName>:<StrandNumber>:<ScorerShortName>:<Source>` 条目（活性加权基序使用 `ACTIVE_ISM`，原始 ISM 基序使用 `RAW_SCORES`）。
2.  将视口区间 `i` 设置为碱基对分辨率（$\ge 2\text{ px/bp}$，窗口 $\le 380\text{ bp}$）。
3.  在 `f` 中配置细胞系与转录因子。

--------------------------------------------------------------------------------

## 5. 轨道预测与 Ref vs. Alt 对比（`/atlas/track-predictions`）

专用的 `/atlas/track-predictions` 页面用于在基因组窗口内对比所选评分在参考等位基因（Reference）与替代等位基因（Alternate）之间的预测功能图谱：

*   **路由**：`https://deepmind.google.com/science/alphagenome/atlas/track-predictions`
*   **可视化形式**：展开式折线图（基因表达、染色质可及性、转录因子结合）与 Sashimi 弧线图（剪接连接）。

### 自动生成预测链接（`scripts/alphagenome_atlas_links.py track-predictions`）

务必使用 `scripts/alphagenome_atlas_links.py track-predictions` 构建轨道预测 URL。由于供体/受体跳跃坐标、链方向（+/-）以及基因内与基因外后缀规则复杂，手动拼接 `ScoreId` 字符串极易出错。该脚本会自动处理 GENCODE v46 坐标提取、轨道目录解析与 URL 合成。

```bash
# Variant & Gene:
uv run scripts/alphagenome_atlas_links.py track-predictions \
  --variant "chr15:42387805:C>G" \
  --gene CAPN3 \
  --biosample "Muscle_Skeletal" \
  --modalities SPLICE_JUNCTIONS,RNA_SEQ,DNASE,CHIP_TF \
  --tf CTCF

# Interval/Locus query:
uv run scripts/alphagenome_atlas_links.py track-predictions \
  --variant "chr15:42387805:C>G" \
  --interval "chr15:41869312-42917888" \
  --biosample "Muscle_Skeletal" \
  --modalities SPLICE_JUNCTIONS,RNA_SEQ,DNASE,CHIP_TF
```

### `track-predictions` 支持的 CLI 选项

*   **`--variant`、`-v`**（*string*，默认：`None`）：`chr:pos_1_based:ref>alt` 格式的变异字符串。
*   **`--gene`、`-g`**（*string*，默认：`None`）：目标基因符号（用于限定 `i=` 视口并计算剪接连接）。
*   **`--gene_id`**（*string*，默认：`None`）：目标 Ensembl 基因 ID（例如 `ENSG00000092529.26`）。
*   **`--interval`、`-i`**（*string*，默认：`None`）：`chr:start-end` 格式的基因组区间视口。
*   **`--biosample`、`-b`**（*string*，默认：`Muscle_Skeletal`）：目标生物样本或组织查询（例如 `Muscle_Skeletal`、`K562`、`Whole_Blood`）。
*   **`--modalities`、`-m`**（*string*，默认：`SPLICE_JUNCTIONS,RNA_SEQ,DNASE,CHIP_TF`）：逗号分隔的模态列表（`SPLICE_JUNCTIONS`、`RNA_SEQ`、`DNASE`、`ATAC`、`CHIP_TF`）。
*   **`--tf`**（*string*，默认：`CTCF`）：ChIP-TF 轨道的转录因子名称（例如 `CTCF`、`GATA1`）。
*   **`--rename`**（*string*，默认：`None`）：图表卡片中的自定义轨道重命名覆盖。
*   **`--legend_title`**（*string*，默认：`None`）：图表卡片的自定义图例标题。
*   **`--format`**（*enum*，默认：`table`）：输出格式（`table`、`url`、`json`）。

> [!IMPORTANT] **强制性剪接与 RNA-seq 联合绘图规则**：为剪接变异生成 `/atlas/track-predictions` 深度链接、绘图或可视化变异影响数据时，**必须始终将连续的 RNA-seq 表达轨道与剪接轨道（`SPLICE_JUNCTIONS`、`SPLICE_SITE_USAGE`、`SPLICE_SITES`）一并绘制**。剪接突变通常会激活隐蔽剪接连接并触发无义介导的 mRNA 降解（NMD），或改变总转录本产出；将剪接连接（Sashimi 弧线）与连续 RNA-seq 读段覆盖度结合评估，才能同时观察到结构性剪接缺陷及其引起的整体转录本丰度变化。

> [!IMPORTANT] **在轨道预测 URL 中始终提供有界的 `i=`**：省略 `scores=` 或未限定基因组区间（`i=`）会导致 Web 应用尝试查询更大位点范围内的所有匹配轨道，造成严重延迟或页面卡死。`alphagenome_atlas_links.py track-predictions` 会自动将 `i=` 限定在目标基因或所请求的区间内。
