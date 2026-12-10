---
name: alphafold-database-fetch-and-analyze
description: >
  获取并分析蛋白质的 AlphaFold 预测结构。当用户提供具体的 UniProt 登录号（Accession ID）并希望获取结构置信度指标（pLDDT）、结构域边界分析或无序区域评估时使用。如果用户仅提供蛋白质名称、基因名称或氨基酸序列，请勿使用——应先向其索要 UniProt ID。
metadata:
  publisher: google
---

# AlphaFold 数据库：获取与分析

## 前置条件

1.  **`uv`**：阅读 `uv` 技能并按照其安装配置说明操作，确保 `uv` 已安装并位于 PATH 中。
2.  **用户告知**：如果工作区根目录中尚不存在 `.licenses/alphafold_database_fetch_and_analyze_LICENSE.txt`，则（1）醒目地提醒用户查阅 https://alphafold.ebi.ac.uk/ 上的使用条款，随后（2）创建该文件以记录告知文本与时间戳。

## 概述

针对给定的 UniProt ID，从 AlphaFold Database 下载 AlphaFold 预测结构（mmCIF）及预测对齐误差（PAE，Predicted Aligned Error）矩阵，然后对结构置信度（pLDDT）、固有无序区域、刚性结构域边界以及结构域间柔性执行自动化启发式分析。

**以下情况请勿使用：**

-   用户仅有蛋白质名称、基因名称或氨基酸序列（没有 UniProt ID）——请先请用户前往 [UniProt](https://www.uniprot.org) 查询对应的 ID。
-   用户希望搜索结构同源物（请使用 **Foldseek**）。
-   用户希望针对自定义序列运行 AlphaFold 预测。
-   用户需要实验测定的 PDB 结构（请使用 **RCSB PDB**）。

## 核心规则

-   **使用封装脚本**：务必通过提供的辅助脚本查询数据库，而不要直接访问数据库。脚本会自动妥善遵循所需的速率限制。
-   切勿自行计算结构域边界或评估结构无序度；始终以脚本输出的分析结果为准。
-   如果使用了本技能，务必在最终输出中予以说明。

## 实用脚本

**1. 获取结构文件**

为指定 UniProt ID 下载 `.cif` 结构文件、`_predicted_aligned_error.json` 以及 API 元数据 JSON（`-metadata.json`）。对超大蛋白质支持片段回退处理。

示例：

```bash
uv run scripts/fetch_structure.py P00520 -o /path/to/output/
uv run scripts/fetch_structure.py P04637 -o /path/to/custom_results/
```

指定 `-o` 时务必使用绝对路径或相对于用户项目根目录的路径，切勿使用相对于技能目录的路径。

**2. 分析 pLDDT 置信度**

读取已保存的 AFDB 元数据 JSON 文件（由 `fetch_structure.py` 生成）中的 pLDDT 置信度指标，并输出启发式置信度评估结果（有序、无序或混合）。

示例：

```bash
uv run scripts/analyze_plddt.py ./data/AF-P00520-F1-metadata.json
```

**3. 分析 PAE / 结构域边界**

读取已下载的 PAE JSON 文件，并使用滑动窗口 PAE 启发式方法检测刚性结构域边界。

示例：

```bash
uv run scripts/analyze_pae.py ./data/AF-P00520-F1-predicted_aligned_error_v6.json
```

## 解读输出结果

脚本会将分析结果打印至标准输出（stdout）。请仔细阅读并为用户综合提炼结果：

1.  **异构体 / 超大蛋白质警告（强制）：** 检查脚本输出中是否存在任何 `[!] WARNING` 行。如果脚本报告未找到经典条目（canonical entry）而改用了异构体（isoform），或者该蛋白质非常大（>2700 个氨基酸），你**必须**醒目地将该警告转达给用户，绝不可遗漏。
2.  **综合结构分析**：将“pLDDT Conclusion”与“PAE Structural Conclusion”整合为一段连贯完整的总体摘要，描述该蛋白质的整体折叠置信度、无序区域的存在情况及其刚性结构域布局。
3.  突出展示支撑性指标：
    -   整体全局 pLDDT 以及各置信度区间的占比分布（特别是 Very Low 与 Very High）。
    -   结构域边界分析（独立全局结构域的数量及其具体残基范围）。
4.  **显式无序警告：** 如果分析结论表明该蛋白质高度固有无序（例如 pLDDT <50 的占比很高或缺乏刚性结构域），请单独发布一条醒目警告。建议用户不要对全长蛋白继续开展下游结构分析（如 Foldseek 或分子对接）。如果在无序背景中存在较小的有序结构域，请建议用户将后续分析严格限定在这些特定的残基边界内。
5.  提醒用户，逐残基 pLDDT 值已嵌入在所下载 mmCIF 文件的 B-factor 列中。
