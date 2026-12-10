---
name: pdb-database
description: >
  当需要检索或下载实验测定的生物分子（蛋白质、核酸、结合配体）3D 结构时使用。
  支持按序列相似性、结构相似性、化学属性及其他属性进行搜索，也可用于获取生物分子结构实验的元数据。
metadata:
  publisher: google
---

# RCSB Protein Data Bank 技能

## 前置条件

1.  **`uv`**：阅读 `uv` 技能并按照其安装配置说明操作，确保 `uv` 已安装并位于 PATH 中。

2.  **用户告知**：如果工作区根目录中尚不存在 `.licenses/pdb_database_LICENSE.txt`，则（1）醒目地提醒用户查阅 https://www.rcsb.org/pages/usage-policy 上的使用政策，随后（2）创建该文件以记录告知文本与时间戳。


## 核心规则

-   **始终优先使用提供的脚本**。仅作为最后手段才使用 `curl`、`urllib`、原始 HTTP 请求或其他方式访问 PDB API。脚本会自动遵循所需的速率限制。
-   **始终将输出重定向到文件**。使用 `jq`、`grep` 或简短的 Python 代码片段解析输出。切勿将大型 API 响应直接打印至 stdout 以防截断。
-   **使用说明**：如果使用了本技能，务必在最终输出中予以说明。
-   **解释你的查询**：完成使用 PDB JSON/GraphQL 查询的任务后，用清晰的自然语言说明你的查询逻辑，以便用户纠正任何不当假设。

## 基于属性的检索工作流

1.  **获取对应 schema** 以发现可检索的属性名。结构属性：`uv run scripts/fetch_schema.py --api search_structure --output schema_structure.txt`；化学属性：`uv run scripts/fetch_schema.py --api search_chemical --output schema_chemical.txt`。

2.  **使用 grep 检索 schema** 查找相关属性。每次 grep 一个关键词并查看多行结果——存在大量相似属性，你必须挑选**最契合**用户意图的属性。

3.  **构造并运行 JSON 搜索查询**：`uv run scripts/search_pdb.py --query '<JSON>' --return_type <RETURN_TYPE> --output results.json`。如果只需获取匹配条目数量，传入 `--count_only` 标志即可。

### 针对第 2 步：部分基础 PDB 概念（有助于准确选择属性）

-   **Entity（实体）**：结构中发现的唯一分子。
-   **Instance / Chain（实例 / 链）**：某个实体的特定拷贝。例如，若一个结构包含两条序列相同的蛋白质链，它们属于同一个实体，但是不同的实例/链。
-   **Assembly（生物组装体）**：具有生物学意义的实例/链集合。它可能与提交的原始结构相同，也可能是其子集或多个拷贝。
-   **Label 与 Auth 编号方案**：聚合物实例使用字母标记（`"A"`、`"B"`、`"AA"`），其单体则按序号编号。存在作者指定（`"auth"`）与 PDB 内部（`"label"`）两套编号方案。label 方案一致性更高，脚本和 API 均固定采用它；不过用户和论文中可能引用 auth 方案（必要时需向用户明确说明使用的是哪套方案）。
-   **Chemical component（化学组分）**：小分子或单体，ID 符合 `[A-Z]{1,3}` 格式。
-   **Primary citation（主要引文）**：描述该结构的核心发表论文。优先使用 `primary_citation` 属性，而非一般的 `citation` 属性。
-   **Resolution（分辨率）**：衡量结构质量的常用指标（数值越低越好）。通常优先选用 `rcsb_entry_info.resolution_combined`，它综合考虑了不同实验测定方法。

### 针对第 3 步：示例查询

```bash
# Non-human proteins published in Nature, newest first
uv run scripts/search_pdb.py --query '{ "type": "group", "logical_operator": "and", "nodes": [ { "type": "terminal", "service": "text", "parameters": { "operator": "exact_match", "negation": true, "value": "Homo sapiens", "attribute": "rcsb_entity_source_organism.taxonomy_lineage.name" } }, { "type": "terminal", "service": "text", "parameters": { "operator": "exact_match", "value": "Nature", "attribute": "rcsb_primary_citation.rcsb_journal_abbrev" } } ] }' --return_type entry --sort_by rcsb_accession_info.initial_release_date --sort_direction desc --page_start 0 --rows 100 --output results.json
```

```bash
# Structures containing the chemical component CA (Ca2+ ion)
uv run scripts/search_pdb.py --query '{ "type": "terminal", "service": "text_chem", "parameters": { "operator": "exact_match", "value": "CA", "attribute": "rcsb_chem_comp_container_identifiers.comp_id" } }' --return_type entry --output results.json
```

```bash
# Number of entries with disulfide bonds
uv run scripts/search_pdb.py --query '{ "type": "terminal", "service": "text", "parameters": { "operator": "exact_match", "value": "disulfide bridge", "attribute": "rcsb_polymer_struct_conn.connect_type" } }' --return_type entry --count-only --output count.json
```

常用运算符：`exact_match`、`equals`、`exists`、`contains_phrase`、`contains_words`、`in`、`greater`、`less`

## 基于相似性的检索工作流

相似性检索无需先拉取 schema。基础示例如下：

```bash
# Sequence similarity
uv run scripts/search_pdb.py --query '{ "query": { "type": "terminal", "service": "sequence", "parameters": { "evalue_cutoff": 1, "identity_cutoff": 0.9, "sequence_type": "protein", "value": "MTEYKLVVVGAGGVGKSALTIQLIQNHFVDEYDPTIEDSYRKQ" } }, "request_options": { "scoring_strategy": "sequence" } }' --return_type polymer_entity --output results.json
```

```bash
# Structure similarity
uv run scripts/search_pdb.py --query '{ "type": "terminal", "service": "structure", "parameters": { "value": {"entry_id": "6LU7", "asym_id": "A"}, "number_of_candidates": 2000 } }' --return_type polymer_entity --output results.json
```

```bash
# Sequence motif match
uv run scripts/search_pdb.py --query '{ "type": "terminal", "service": "seqmotif", "parameters": { "value": "C-x(2,4)-C-x(3)-[LIVMFYWC]-x(8)-H-x(3,5)-H.", "pattern_type": "prosite", "sequence_type": "protein" } }' --return_type polymer_entity --output results.json
```

```bash
# Chemical descriptor match
uv run scripts/search_pdb.py --query '{ "type": "terminal", "service": "chemical", "parameters": { "value": "InChI=1S/C8H9NO2/c1-6(10)9-7-2-4-8(11)5-3-7/h2-5,11H,1H3,(H,9,10)", "type": "descriptor", "descriptor_type": "InChI", "match_type": "graph-strict" } }' --return_type mol_definition --output results.json
```

更多详情请参见 https://search.rcsb.org/#search-services。

## 全文搜索工作流

搜索与条目关联的**所有**文本内容。示例：

```bash
uv run scripts/search_pdb.py --query '{ "type": "terminal", "service": "full_text", "parameters": { "value": "isopeptide + ( collagen | fibrinogen )" } }' --return_type entry --output results.json
```

> **重要提示**：仅在没有更精确的属性检索方式时，才将 `full_text` 搜索作为**最后手段**使用。请优先考虑使用 `struct.title` 或 `rcsb_pubmed_abstract_text` 等属性。

## 文件下载工作流

如需下载完整的 PDB 条目，请使用 `download_coordinate_files.py` 脚本。适用于需要访问原子坐标、用户明确索要 pdb / mmcif 文件，或笼统要求获取某个 PDB 编号的场景。示例：

```bash
uv run scripts/download_coordinate_files.py --ids "4HHB,6BEA" --format "mmcif" --output_dir <OUTPUT_DIR>
```

## 元数据查询工作流

当你只需要每个条目/实体的少量元数据字段时，此流程比下载完整坐标文件高效得多。

1.  **获取目标对象类型的 schema**，例如：`uv run scripts/fetch_schema.py --api data_entry --output schema_entry.txt`

2.  **使用 grep 检索 schema** 查找所需字段（每次一个关键词，多看几行）。

3.  **构造并运行 GraphQL 元数据查询**：`uv run scripts/fetch_pdb_metadata.py --query '<GraphQL>' --output results.json`

### 针对第 3 步：示例查询

```bash
# Fetch structure titles and experimental methods
uv run scripts/fetch_pdb_metadata.py --query '{ entries(entry_ids: ["1STP", "2JEF", "1CDG"]) { rcsb_id struct { title } exptl { method } } }' --output results.json
```

```bash
# Fetch polymer entity taxonomy and cluster membership
uv run scripts/fetch_pdb_metadata.py --query '{ polymer_entities(entity_ids:["2CPK_1","3WHM_1","2D5Z_1"]) { rcsb_id rcsb_entity_source_organism { ncbi_taxonomy_id ncbi_scientific_name } rcsb_cluster_membership { cluster_id identity } } }' --output results.json
```

```bash
# Fetch polymer entity external sequence database accessions
uv run scripts/fetch_pdb_metadata.py --query '{ entries(entry_ids:["7NHM", "5L2G"]){ polymer_entities { rcsb_id rcsb_polymer_entity_container_identifiers { reference_sequence_identifiers { database_accession database_name } } } } }' --output results.json
```
