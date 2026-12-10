---
name: gnomad-database
description: >
  查询 Genome Aggregation Database（gnomAD）。适用于确定特定遗传变异的罕见程度或等位基因频率、获取基因约束指标（pLI、LOEUF）以评估功能丧失不耐受性、查找某基因组区域或基因内的变异，或查询结构变异。不适用于分析个体患者基因组、追踪癌症体细胞突变（请使用 COSMIC）或请求原始测序读段（请使用 ENA）。
metadata:
  publisher: google
---

# gnomAD 数据库

## 前置条件

1.  **`uv`**：阅读 `uv` 技能并按照其安装说明操作，确保 `uv` 已安装并位于 PATH 中。
2.  **用户通知**：如果工作区根目录下尚不存在 `.licenses/gnomad_database_LICENSE.txt`，则（1）显著提示用户查阅 https://gnomad.broadinstitute.org/policies 和 https://gnomad.broadinstitute.org/data#api 上的条款，然后（2）创建该文件以记录通知文本和时间戳。

## 核心规则

-   **使用封装脚本**：始终通过提供的辅助脚本查询数据库，切勿直接访问数据库。这些脚本会自动平滑遵守 gnomAD API 的速率限制。
-   **使用声明**：如果使用了本技能，请确保在输出中予以说明。

## 实用脚本

所有脚本均位于本技能安装目录的 `scripts/` 子目录中。运行时请使用脚本的完整绝对路径（例如 `/path/to/gnomad_database/scripts/get_variant_frequency.py`）。

**1. 变异频率（Variant Frequency）。** 检索外显子组（exome）、全基因组（genome）及合计（exome+genome）的全球与按人群祖源分层的等位基因频率、纯合子计数，以及 **Grpmax Filtering AF**（faf95/faf99）。过滤等位基因频率（FAF）是指最大可信遗传祖源群体的等位基因频率（95% 或 99% 置信区间下限）。变异 ID 格式必须为 `chrom-pos-ref-alt`（例如 `1-55516888-G-GA`），也可以改用 `rsID`。

```bash
# By variant ID:
uv run scripts/get_variant_frequency.py --variant_id {variant_id} [--dataset {dataset}] --output variant_frequency.json

# By rsID (e.g., rs1800562):
uv run scripts/get_variant_frequency.py --rsid {rsid} [--dataset {dataset}] --output variant_frequency.json
```

**2. 基因约束（Gene Constraint）。** 检索基因的约束指标。响应中将明确包含 `pli`，而 LOEUF 评分由 `oe_lof_upper` 字段表示。

```bash
uv run scripts/get_gene_constraint.py --gene {gene_symbol} --output {gene_symbol}_constraint.json
```

**3. 区域/基因变异检索（Region/Gene Variant Search）。** 查找指定区域或基因内的全部变异。

```bash
# By region:
uv run scripts/search_variants.py --chrom {chrom} --start {start} --end {end} --output region_variants.json
# By gene:
uv run scripts/search_variants.py --gene {gene_symbol} --consequence {pLoF|missense} --output {gene_symbol}_variants.json
```

## 参考资料

更多数据文档：https://gnomad.broadinstitute.org/data#api
更多通用数据库文档：https://gnomad.broadinstitute.org/help
