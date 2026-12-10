---
name: quickgo-database
description: >
  查询 QuickGO 与 Evidence & Conclusion Ontology（ECO）REST API。适用于将基因映射到生物学过程、分子功能或细胞组分，查找与特定通路/GO 术语关联的基因，或探索 Gene Ontology 层级结构。不适用于查询药物靶点（请使用 OpenTargets）或机制性信号通路图（请使用 KEGG）。
metadata:
  publisher: google
---

# QuickGO 数据库技能

GO（Gene Ontology）注释是标记基因功能的主要方式之一。QuickGO 是由 EMBL-EBI 的 Gene Ontology Annotation（GOA）团队维护的高速 Web 浏览器，用于浏览 GO 和 Evidence & Conclusion Ontology（ECO）。

它提供了一个集中化的资源，用于探索基因产物（蛋白质、RNA 及复合物）的功能属性。作为首要的功能注释映射工具，它能将特定基因（例如 USH2A）关联到其具体的生物学过程（例如光刺激的感官知觉）、分子功能和细胞组分。

## 前置条件

1.  **`uv`**：阅读 `uv` 技能并按照其安装说明操作，确保 `uv` 已安装并位于 PATH 中。
2.  **用户通知**：如果工作区根目录下尚不存在 `.licenses/quickgo_database_LICENSE.txt`，则（1）显著提示用户查阅 https://www.ebi.ac.uk/QuickGO/ 和 https://www.ebi.ac.uk/QuickGO/api/index.html 上的条款，然后（2）创建该文件以记录通知文本和时间戳。

## 用法

本技能提供了一个 Python CLI 封装脚本 `scripts/quickgo_tool.py`，用于查询 QuickGO REST API。它会自动处理请求格式化、遵守速率限制，并安全存储可能庞大的 JSON 响应。

## 核心规则

-   **使用封装脚本**：始终通过提供的辅助脚本查询数据库，切勿直接访问数据库。这些脚本会自动平滑执行所需的速率限制。
-   **分页与上限**：使用 `--limit 100` 将每次端点查询限制为每页最多 100 条结果，对于更大数据集请使用 `--page` 参数分页。
-   **输出文件**：始终使用 `--output` 标志将响应增量保存到文件，或通过 `jq` 解析。
-   **证据代码（Evidence Codes）**：优先使用实验证据（`ECO:0000269`）而非电子推断证据（`ECO:0000501`），以避免噪声预测。
-   **物种筛选**：在分析临床或人类基因组数据时，使用 `--taxonId 9606` 将结果限定为人类。
-   **使用声明**：如果使用了本技能，请确保在输出中予以说明。

该工具包含四个主要子命令：

1.  **`go`**：用于检索 GO 术语信息（如定义、祖先节点、后代节点及 Slim）。参见 [references/go_terms.md](references/go_terms.md)。
2.  **`annotation`**：用于查找将基因产物链接到 GO 术语的功能注释，是你首要的功能映射工具。参见 [references/annotations.md](references/annotations.md)。
3.  **`geneproduct`**：用于将基因符号（如 `PROC`）解析为正式的数据库标识符。参见 [references/gene_products.md](references/gene_products.md)。
4.  **`eco`**：用于查询 Evidence & Conclusion Ontology 术语（在注释中用于标明注释的来源方式，例如实验验证 vs 电子推断）。参见 [references/eco_terms.md](references/eco_terms.md)。

## 常见工作流

### 1. 将基因映射到其功能（注释）

要查明某个基因的功能，必须先将其基因符号解析为 UniProtKB ID，再查询其注释。通常建议按实验证据筛选（例如表示 EXP 的 `ECO:0000269`，或 IDA、IMP 等），以避免带有噪声的电子预测结果。

```bash
# Step 1: Find the UniProtKB ID for human (9606) gene PROC
uv run scripts/quickgo_tool.py geneproduct search --query "PROC" --taxonId 9606 --limit 5 --output proc_id.json
# (Look at proc_id.json, observe the ID is e.g., UniProtKB:P04070)

# Step 2: Find experimental GO annotations for that ID
uv run scripts/quickgo_tool.py annotation search --geneProductId "UniProtKB:P04070" --taxonId 9606 --evidenceCode "ECO:0000269" --limit 50 --output proc_annotations.json
```

### 2. 查找某通路中的全部基因

查找注释到特定 GO 术语（例如表示“转录因子活性”的 `GO:0003700`）的所有基因：

```bash
# Find human genes with this specific molecular function
uv run scripts/quickgo_tool.py annotation search --goId "GO:0003700" --taxonId 9606 --limit 50 --output tf_genes.json
```

### 3. 探索 GO 层级结构

检查特定 GO 术语是否属于更广泛类别的后代，或获取其定义：

```bash
# Fetch term details (definitions, synonyms)
uv run scripts/quickgo_tool.py go terms --ids "GO:0003150" --output term_details.json

# Check ancestry (e.g., is GO:0001917 a child of something?)
uv run scripts/quickgo_tool.py go terms --ids "GO:0001917" --relation ancestors --output term_ancestors.json
```

### 4. 创建 GO Slim 摘要

如果你有一组候选基因并希望获得高层次的功能摘要，可以将它们向上映射到预定义的 GO Slim。先获取这些基因的注释以提取其 GO ID，再将这些 ID 传给 slim 端点：

```bash
# Step 1: Find GO IDs for candidate genes (e.g., via their UniProt IDs, fetching their annotations)
# ... (output yields e.g., GO:0006915,GO:0008219)

# Step 2: Create a slim summary from those specific GO IDs
uv run scripts/quickgo_tool.py go slim --slimsToIds "GO:0005575,GO:0008150,GO:0003674" --slimsFromIds "GO:0006915,GO:0008219" --output my_slim.json
```
