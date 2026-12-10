---
name: reactome-database
description: >
  查询 Reactome 数据库（Analysis 与 Content Services）。当用户询问通路分析、基因列表富集、
  通过 token 检索结果、查找未映射或未找到的标识符、标识符映射、反应参与者（输入、输出）、
  通路层级结构（包括顶层通路）、图表导出、跨库引用映射或检索知识库时使用。
metadata:
  publisher: google
---

# Reactome 分析与内容服务

## 前置条件

1.  **`uv`**：阅读 `uv` 技能并按照其安装配置说明操作，确保 `uv` 已安装并位于 PATH 中。
2.  **用户告知**：如果工作区根目录中尚不存在 `.licenses/reactome_database_LICENSE.txt`，则（1）醒目地提醒用户查阅 https://reactome.org/license 与 https://reactome.org/cite 上的条款，随后（2）创建该文件以记录告知文本与时间戳。

## 概述

Reactome 是一个免费、开源、人工审校的生物通路数据库。本技能封装了 **Analysis Service**（`https://reactome.org/AnalysisService/`）与 **Content Service**（`https://reactome.org/ContentService/`），提供通路富集分析、标识符映射、反应详情、通路层级导航、图表导出、跨库引用映射以及检索功能。

## 适用场景

-   对基因/蛋白质列表执行通路富集（过表征）分析
-   使用先前富集分析返回的 token 检索分析结果
-   识别通路分析中未能找到的基因或蛋白质
-   结合通路注释分析基因表达数据
-   跨物种将标识符映射至 Reactome 实体
-   获取反应参与者（输入、输出、催化剂、调控因子）
-   浏览通路层级结构并列出顶层通路
-   查找哪些复合物或集合包含某个蛋白质
-   导出通路/反应示意图（PNG/SVG）并支持高亮特定基因
-   跨数据库映射交叉引用标识符（UniProt、Ensembl 等）
-   检索 Reactome 知识库
-   下载分析报告（PDF、CSV、JSON）
-   跨物种对比通路

## 常用物种 ID

常见模式研究生物参考列表：

-   Homo sapiens
    -   ID: 9606
-   Mus musculus (Mouse)
    -   ID: 48892
-   Rattus norvegicus (Rat)
    -   ID: 48895

## 常用通路 ID

常用 Reactome 通路稳定 ID 参考列表：

-   Cell Cycle
    -   稳定 ID: R-HSA-1640170
    -   说明：顶层通路（宽泛）
-   Cell Cycle, Mitotic
    -   稳定 ID: R-HSA-69278
    -   说明：具体子通路——用于绘图和下钻分析
-   Immune System
    -   稳定 ID: R-HSA-168256
    -   说明：顶层通路
-   Signal Transduction
    -   稳定 ID: R-HSA-162582
    -   说明：顶层通路
-   Gene Expression
    -   稳定 ID: R-HSA-74160
    -   说明：顶层通路
-   Programmed Cell Death
    -   稳定 ID: R-HSA-5357801
    -   说明：顶层通路

> **重要提示**：当用户请求“Cell Cycle”示意图或分析时，除非用户明确要求顶层总览，否则优先使用具体的 **Cell Cycle, Mitotic** 通路（`R-HSA-69278`）。本文档中的示例均使用 `R-HSA-69278`。

## 核心规则

1.  **始终使用 `--output`**：每个子命令都必须传入 `--output <file>` 将结果写入文件，切勿依赖 stdout 输出大型结果。
2.  **默认物种为 Homo sapiens**：如需覆盖请使用 `--species`。
3.  **Token 有效期为 7 天**：保存分析结果返回的 token，以便后续检索时无需重新提交数据。
4.  **使用 `--fdr` 和 `--pvalue` 进行过滤**：富集结果往往非常庞大，使用 `--fdr 0.05` 或 `--pvalue 0.01` 聚焦具有统计学意义的显著通路。
5.  **标识符格式**：Reactome 可自动识别多种标识符，包括基因符号（TP53）、UniProt（P04637）、Ensembl（ENSG00000141510）、ChEBI、OMIM、EntrezGene 等。
6.  **处理大型输出**：对于返回大量数据的命令（例如 `species-comparison`），使用 `--summary` 标志截断列表，避免超出工作区文件大小上限（1MB）。
7.  **使用说明**：如果使用了本技能，务必在最终输出中予以说明。

## 工具执行

CLI 工具位于 `scripts/reactome_analysis.py`，通过 `uv` 运行：

```bash
uv run scripts/reactome_analysis.py <command> [options] --output /tmp/out.json
```

**列出所有可用子命令与标志**：

```bash
uv run scripts/reactome_analysis.py --help
```

在执行不熟悉的命令前，请先使用 `--help` 确认可用的子命令与标志。

## 功能模块

### 1. 数据库信息

```bash
uv run scripts/reactome_analysis.py db-version --output /tmp/version.json
uv run scripts/reactome_analysis.py db-name --output /tmp/name.json
```

### 2. 单标识符分析

```bash
uv run scripts/reactome_analysis.py identifier --id TP53 --output /tmp/tp53.json
uv run scripts/reactome_analysis.py identifier-projection --id TP53 --output /tmp/tp53_proj.json
```

### 3. 批量分析（富集）

提交标识符列表以开展过表征或表达分析：

```bash
uv run scripts/reactome_analysis.py analyze --data "TP53,BRCA1,EGFR" --output /tmp/enrich.json
uv run scripts/reactome_analysis.py analyze --file genes.txt --output /tmp/enrich.json
uv run scripts/reactome_analysis.py analyze-projection --data "TP53,BRCA1" --output /tmp/proj.json
uv run scripts/reactome_analysis.py analyze --data "TP53,BRCA1" --fdr 0.05 --output /tmp/sig.json
```

常用选项：`--page-size`（别名 `--limit`）、`--page`（别名 `--offset`）、`--sort-by`、`--order`、`--resource`、`--species`、`--fdr`、`--pvalue`。

### 4. 基于 Token 的结果检索

```bash
uv run scripts/reactome_analysis.py token-result --token TOKEN --output /tmp/result.json
uv run scripts/reactome_analysis.py token-not-found --token TOKEN --output /tmp/notfound.json
uv run scripts/reactome_analysis.py token-resources --token TOKEN --output /tmp/resources.json
uv run scripts/reactome_analysis.py token-found-entities --token TOKEN --pathway R-HSA-69278 --output /tmp/found.json
uv run scripts/reactome_analysis.py token-filter-species --token TOKEN --species-filter 9606 --output /tmp/filtered.json
uv run scripts/reactome_analysis.py token-reactions-pathway --token TOKEN --pathway R-HSA-69278 --output /tmp/rxns.json
```

### 5. 下载结果

```bash
uv run scripts/reactome_analysis.py download-result --token TOKEN --output /tmp/full.json
uv run scripts/reactome_analysis.py download-pathways --token TOKEN --output /tmp/pathways.csv
uv run scripts/reactome_analysis.py download-found --token TOKEN --output /tmp/found.csv
uv run scripts/reactome_analysis.py download-not-found --token TOKEN --output /tmp/notfound.csv
```

### 6. 标识符映射

```bash
uv run scripts/reactome_analysis.py mapping --data "TP53,BRCA1" --output /tmp/mapped.json
uv run scripts/reactome_analysis.py mapping-projection --data "TP53" --output /tmp/mapped_proj.json
```

### 7. 反应参与者与作用机制

获取某个反应的分子参与者（输入、输出、催化剂）：

```bash
uv run scripts/reactome_analysis.py participants --id R-HSA-6804194 --output /tmp/participants.json
uv run scripts/reactome_analysis.py participating-entities --id R-HSA-6804194 --output /tmp/entities.json
```

### 8. 复合物与集合归属

查找包含给定实体的复合物或集合：

```bash
uv run scripts/reactome_analysis.py component-of --id R-HSA-69488 --output /tmp/complexes.json
```

### 9. 通路层级导航

在通路层级中向上（祖先通路）或向下（包含事件）浏览：

```bash
uv run scripts/reactome_analysis.py event-ancestors --id R-HSA-69278 --output /tmp/ancestors.json
uv run scripts/reactome_analysis.py contained-events --id R-HSA-69278 --output /tmp/steps.json
uv run scripts/reactome_analysis.py top-pathways --output /tmp/top.json
uv run scripts/reactome_analysis.py low-pathways --id R-HSA-69488 --output /tmp/low.json
```

### 10. 图表导出

将通路或反应示意图导出为 PNG/SVG，支持可选基因高亮：

```bash
uv run scripts/reactome_analysis.py diagram --id R-HSA-69278 --output /tmp/diagram.png
uv run scripts/reactome_analysis.py diagram --id R-HSA-69278 --highlight TP53 --output /tmp/highlighted.png
uv run scripts/reactome_analysis.py diagram --id R-HSA-69278 --format svg --output /tmp/diagram.svg
uv run scripts/reactome_analysis.py reaction-diagram --id R-HSA-6804194 --output /tmp/rxn.png
```

### 11. 交叉引用映射

将标识符解析为 Reactome 内部 ID 及跨库引用：

```bash
uv run scripts/reactome_analysis.py xref-mapping --id TP53 --output /tmp/xref.json
uv run scripts/reactome_analysis.py xref-mapping-batch --data "TP53,BRCA1" --output /tmp/xrefs.json
```

### 12. 检索

```bash
uv run scripts/reactome_analysis.py search --query "TP53 apoptosis" --output /tmp/results.json
```

### 13. 按 ID 查询条目

```bash
uv run scripts/reactome_analysis.py query --id R-HSA-69278 --output /tmp/entry.json
```

### 14. 报告与物种对比

```bash
uv run scripts/reactome_analysis.py report --token TOKEN --output /tmp/report.pdf
uv run scripts/reactome_analysis.py species-comparison --species-id 48892 --output /tmp/species.json
# Use --summary to truncate large output and avoid workspace file size limits
uv run scripts/reactome_analysis.py species-comparison --species-id 48892 --summary --output /tmp/species.json
```

## 实战配方：解读基因集富集分析

解读基因集富集结果的分步工作流：

1.  **提交基因列表**并投影至人类通路：`bash uv run scripts/reactome_analysis.py analyze-projection \ --data "TP53,BRCA1,EGFR,MYC,PTEN" --fdr 0.05 --output /tmp/enrichment.json`

2.  **审视排名靠前的通路** —— 检查输出中的 `pathwaysFound`、排名靠前的通路名称、p 值以及 FDR 值。

3.  **下钻某条通路** —— 获取其子事件和反应详情：`bash uv run scripts/reactome_analysis.py contained-events --id R-HSA-69278 --output /tmp/steps.json uv run scripts/reactome_analysis.py participants --id <reaction_id> --output /tmp/parts.json`

4.  **可视化** —— 导出高亮了目标基因的示意图：`bash uv run scripts/reactome_analysis.py diagram --id R-HSA-69278 \ --highlight "TP53,BRCA1" --output /tmp/diagram.png`

5.  **查看层级结构** —— 向上导航了解更宏观的生物学背景：`bash uv run scripts/reactome_analysis.py event-ancestors --id R-HSA-69278 --output /tmp/ancestors.json`

6.  **交叉引用** —— 将标识符映射到其他数据库：`bash uv run scripts/reactome_analysis.py xref-mapping --id TP53 --output /tmp/xrefs.json`

## 参考资料

有关详细的 API 端点文档，请参阅 [references/api_reference.md](references/api_reference.md)。
