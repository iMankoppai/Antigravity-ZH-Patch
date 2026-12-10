---
name: ucsc-conservation-and-tfbs
description: >
  从 UCSC Genome Browser 获取进化保守性评分（phyloP、phastCons）和转录因子结合位点（TFBS）。适用于分析基因组变异或区域是否具有进化保守性、功能重要性，或在主流项目（ENCODE、JASPAR、ReMap）中是否被转录因子调控元件结合。
metadata:
  publisher: google
---

# 保守性评分与 TFBS 查询（UCSC）

本技能提供对 UCSC Genome Browser 中进化约束评分和保守元件的访问。它基于多序列比对检索来自 PHAST 软件包的评分——具体包括 `phastCons`（用于识别功能性保守块）和 `phyloP`（用于衡量单个位点的进化约束）。

使用本技能判断某个非编码变异是否落在自共同祖先以来未发生变化的位点上（这是致病性的强信号），或查找调控元件上的保守性峰。

## 前置条件

1.  **`uv`**：阅读 `uv` 技能并按照其安装说明操作，确保 `uv` 已安装并位于 PATH 中。
2.  **用户通知**：如果工作区根目录下尚不存在 `.licenses/ucsc_conservation_and_tfbs_LICENSE.txt`，则（1）显著提示用户查阅 https://genome.ucsc.edu/conditions.html 和 https://genome.ucsc.edu/goldenPath/help/api.html 上的条款，然后（2）创建该文件以记录通知文本和时间戳。

## 核心规则

-   **使用封装脚本**：始终通过提供的辅助脚本查询数据库，切勿直接访问数据库。这些脚本会自动平滑执行所需的速率限制。
-   **大输出处理**：始终传入 `--output` 将输出重定向至文件，然后单独解析（使用 `jq` 或自定义代码）。
-   **使用声明**：如果使用了本技能，请确保在输出中予以说明。

## 实用脚本

本技能包含用于从 UCSC 查询不同类型基因组数据的脚本：

1.  **`scripts/get_conservation.py`**：用于获取进化保守性评分（phyloP、phastCons）。
2.  **`scripts/get_tfbs.py`**：用于获取转录因子结合位点（TFBS）。
3.  **`scripts/list_tracks.py`**：用于按搜索词或分组条件列出可用轨道。

除非用户另有指定，否则默认始终使用 `hg38` 基因组组装版本。

### 获取特定变异的保守性

用于获取单个碱基或一组特定碱基的进化约束，最适合单核苷酸变异（SNVs）。`phyloP` 是衡量单个碱基的最佳指标。

```bash
uv run scripts/get_conservation.py --coordinates "chr1:215867804" "chr1:215867823" --output /tmp/cons_output.json
```

### 获取区域与保守元件

用于在非编码调控元件（如增强子）上识别“保守性峰”，以检验 ISM 预测的重要性峰是否与进化历史吻合。由于经过 HMM 平滑处理，`phastCons` 最适合功能窗口分析。`--conserved-elements` 标志还会一并检索受到极强约束的预定义保守块。

```bash
uv run scripts/get_conservation.py --coordinates "chr8:11748914-11749085" --conserved-elements --output /tmp/region_cons.json
```

### 谱系特异性约束

你可以使用 `--collection` 标志控制进化深度。默认值（`vertebrate`）在 hg38 和 hg19 上均采用 **100 种脊椎动物 Multiz 比对**，与 UCSC Genome Browser 默认的比较基因组学轨道一致。

#### hg38 集合

-   **`vertebrate`**（默认）：UCSC 100 种脊椎动物 Multiz 比对。phyloP：`phyloP100way`，phastCons：`phastCons100way`。
-   **`mammal`**：Hiller Lab 470 种哺乳动物比对。phyloP：`phyloP470wayBW`，phastCons：`phastCons470way`。
-   **`primate`**：UCSC 30 种灵长类 Multiz 比对。phyloP：`phyloP30way`，phastCons：`phastCons30way`。

#### hg19 集合

-   **`vertebrate`**（默认）：UCSC 100 种脊椎动物 Multiz 比对。phyloP：`phyloP100way`，phastCons：`phastCons100way`。
-   **`vertebrate46`**：UCSC 46 种脊椎动物 Multiz 比对（旧版）。phyloP：`phyloP46wayAll`，phastCons：`phastCons46way`。
-   **`mammal`**：46 种胎盘哺乳动物子集。phyloP：`phyloP46wayPlacental`，phastCons：`phastCons46wayPlacental`。
-   **`primate`**：46 种灵长类子集。phyloP：`phyloP46wayPrimates`，phastCons：`phastCons46wayPrimates`。

```bash
# hg38 mammal (Hiller 470-way)
uv run scripts/get_conservation.py --coordinates "chr5:1045330-1046172" --collection mammal --output /tmp/mammal_cons.json

# hg19 with legacy 46-vertebrate alignment
uv run scripts/get_conservation.py --coordinates "chr5:1045330-1046172" --genome hg19 --collection vertebrate46 --output /tmp/vert46_cons.json
```

### 分析进化加速

要分析特定位点是否正在经历进化加速（即进化速度快于中性漂变基线），请使用 `--analyze`。它会计算 `phyloP` 评分的标量统计量（均值、最小值、最大值），并提供启发式布尔字段 `is_accelerated` 以简化评估。

```bash
uv run scripts/get_conservation.py --coordinates "chr5:1045330-1046172" --analyze --output /tmp/accelerated_cons.json
```

### 获取转录因子结合位点（TFBS）

用于识别给定基因组区间内的转录因子结合位点，非常适合解读可能破坏转录因子结合的非编码变异。

通过 `--coordinates` 和 `--tracks` 运行 `scripts/get_tfbs.py`，可一次查询多条轨道。

```bash
uv run scripts/get_tfbs.py --coordinates "chr11:1001000-1010000" --tracks encRegTfbsClustered --output /tmp/tfbs_encode.json
```

JASPAR 轨道可能返回极其庞大的结果集。使用 `--tf-filter` 仅保留 `TFName` 字段包含给定子串（不区分大小写）的条目：

```bash
uv run scripts/get_tfbs.py --coordinates "chr6:36670000-36690000" --tracks jaspar2024 --tf-filter TP53 --output /tmp/tp53_sites.json
```

#### 常见已验证轨道（hg38）

-   **ENCODE**：`encRegTfbsClustered`（TF 聚类）
-   **JASPAR**：`jaspar2026`、`jaspar2024`（预测 TFBS）
-   **ReMap**：`ReMapTFs`（ChIP-seq 图谱）

> [!CAUTION] 不带年份的 `jaspar` 或 `ReMap` 等轨道通常是“容器”轨道，直接查询会返回 400 错误。请务必使用具体的子轨道名称（例如 `jaspar2026`）。

### 列出可用轨道

列出可用轨道（例如不同版本的 JASPAR，或探索特定基因组组装版本下存在哪些轨道）：

```bash
uv run scripts/list_tracks.py --search "jaspar" --output /tmp/jaspar_tracks.json
```

也可以按功能分组筛选：

```bash
uv run scripts/list_tracks.py --group "regulation" --output /tmp/regulation_tracks.json
```

## 反模式

*   **切勿**在明确需要考察跨所有脊椎动物的深层进化根源时查询哺乳动物（`--collection mammal`）约束，应使用默认的 `vertebrate` 集合。
*   **切勿**使用本技能进行核苷酸的祖先状态重建（本技能衡量的是位点发生了*多大程度*的变化，而非祖先核苷酸*具体是什么*）。
*   **切勿**假定低保守性必然意味着序列中性或无功能；这也可能反映局部高突变率，仅靠保守性评分无法区分两者。
*   **切勿**将结果打印到标准输出，或对输出文件运行 `cat`。输出体积过大，请使用 `jq` 或自定义代码解析输出文件。
*   **切勿**使用 hg19，除非用户明确要求。默认应始终使用 hg38。
