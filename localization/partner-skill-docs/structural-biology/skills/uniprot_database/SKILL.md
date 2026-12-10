---
name: uniprot-database
description: >-
  访问 UniProtKB、UniParc 和 UniRef 中的蛋白质元数据、功能、分类学与序列信息。
  适用于检索蛋白质、映射标识符或获取功能注释与文献引用。请勿用于序列比对、蛋白质折叠或
  序列相似性搜索（这些任务应使用专门的技能）。
metadata:
  publisher: google
---

# UniProt 数据库访问

## 前置条件

1.  **`uv`**：阅读 `uv` 技能并按照其安装配置说明操作，确保 `uv` 已安装并位于 PATH 中。
2.  **用户告知**：如果工作区根目录中尚不存在 `.licenses/uniprot_database_LICENSE.txt`，则（1）醒目地提醒用户查阅 https://www.uniprot.org/help/license 与 https://www.uniprot.org/help/api_queries 上的条款，随后（2）创建该文件以记录告知文本与时间戳。

## 概述

提供对 UniProt 知识库（UniProtKB）、非冗余序列归档库（UniParc）以及聚类序列集（UniRef）的直接编程访问。本技能支持蛋白质发现、交叉引用、人工审校生物学数据检索与底层数据库查询。

## 核心规则

-   **使用封装脚本**：始终使用提供的 Python 脚本（例如 `scripts/uniprot_tools.py`），而不要自行构造 curl 请求。
-   **杜绝臆造**：切勿编造蛋白质功能、元数据或序列。对于本技能服务可处理的任何任务，务必严格依据工具输出作答，而非依赖自身记忆知识。
-   **使用说明**：如果使用了本技能，务必在最终输出中予以说明。

## 常见用例

-   **检索蛋白质功能**：查询功能注释、GO 术语、亚细胞定位等。
-   **检索蛋白质序列**：在 UniProtKB、UniParc 与 UniRef 中按功能注释、基因等条件检索蛋白质序列。
-   **理清蛋白质与物种关系**：结合 Taxonomy 数据库与 Proteome 数据集进行分析。
-   **大规模元数据获取**：通过流式接口（streaming）获取数千条蛋白质注释。
-   **序列发现**：借助 UniParc 查找直系同源物或非模式生物蛋白。
-   **ID 映射**：在 UniProt 与 100 多个外部数据库之间转换 ID。
-   **历史数据（UniSave）**：检索条目的历史版本或追踪已删除的序列。

## 可用工具

根据任务类型与数据量选择合适的子命令：

-   **`get`**：获取特定条目的元数据与序列，最适合**单个已知登录号**。
    -   同样可访问 UniSave 历史数据（使用 `--dataset unisave`），非常适合核对旧版本数据或查明曾经有效的登录号为何不再出现在搜索结果中。
-   **`search`**：搜索匹配查询条件的条目，最适合**探索与发现**。
    -   先配合 `--limit 5` 验证查询是否返回预期蛋白，再执行大规模下载。
    -   若结果超过 500 条则自动分页，以保证下载稳定性。
    -   *警告*：在分页检索中，TXT 等格式与 `--limit` 搭配不可靠，因为此时限制按行数而非条目数生效。
    -   参阅 [搜索查询字段文档](references/search_query_fields.md)。
-   **`stream`**：流式返回所有匹配条目，最适合**批量获取**大型数据集（最多 10,000,000 条）。
    -   **不支持** `--limit`，始终返回完整结果集。
    -   如需子集，请改用带 `--limit` 的 `search`。
-   **`count`**：统计匹配查询的条目总数。最适合回答直接计数问题，或在运行完整 `search` 或 `stream` 之前进行**规模预估**。
-   **`sparql`**：执行图查询以应对复杂发现场景，最适合计数、精确序列匹配以及跨库联合查询。
    -   参阅 [SPARQL 示例](references/sparql_examples.md)。
-   **`map`**：在 UniProt 与 100 多个数据库之间转换 ID，最适合 ID 映射任务。
    -   参阅 [ID 映射文档](references/id_mapping_documentation.md)。
    -   **`search` 与 `map` 的取舍**：如果用户未明确指定 `map`，先尝试 `search`。例如某个外部 ID 可能在 UniParc 中可直接搜到，但在映射到 UniProtKB 时却会失败。

## 工作流

### 典型蛋白质研究工作流

可复制以下清单以追踪进度：

-   [ ] 第 1 步：确定目标蛋白质与物种。
-   [ ] 第 2 步：在 UniProtKB 中检索已人工审校的条目（`reviewed:true`）。
-   [ ] 第 3 步：若无已审校条目，则检索未审校条目，或借助 UniParc 进行序列发现。
-   [ ] 第 4 步：必要时将外部 ID（例如 Ensembl、PDB）映射为 UniProt 登录号。
-   [ ] 第 5 步：按所需格式（JSON、FASTA）获取功能元数据或序列。

### 处理搜索未命中（如非模式生物基因查询）

如果直接查询（例如 `gene:SYMBOL`）失败：

1.  **转向蛋白质名称**：按常见蛋白质名称检索（例如 `protein_name:Alpha-crystallin A`）。
2.  **使用 UniParc**：查询整合了全生命域序列的 UniParc 数据集，即便它们在 UniProtKB 中尚未完整注释。
3.  **查阅直系同源物/经典条目**：先解析人类或小鼠直系同源物，找到规范的命名或助记符。

### 批量获取优先级

> [!IMPORTANT] 批量获取数据始终优先使用 **`stream`** 或 **`sparql`**。`search` 适用于探索场景；当结果超过 500 条时它会自动分页以保证稳定下载。

-   **优先级 0：`count`**：在运行 `search` 或 `stream` 之前，务必先检查结果总数。
-   **优先级 1：`stream`**：批量获取数据的首选方法（上限 1000 万条）。不支持 `--limit`，始终返回全部结果。
-   **优先级 2：`sparql`**：最适合在检索阶段执行复杂过滤与精确匹配。

### 基于序列的精确搜索

> [!IMPORTANT] 按完整氨基酸序列搜索蛋白质时，请使用 **SPARQL**。REST API 的 `/search` 端点不支持直接按序列字符串查询。非精确匹配请使用专门的序列相似性搜索技能。如果在 UniProt 中查不到目标序列，请改查 UniParc。

**SPARQL 查询模式（UniProt）：**

```text
PREFIX up: <http://purl.uniprot.org/core/>
PREFIX rdf: <http://www.w3.org/1999/02/22-rdf-syntax-ns#>
SELECT ?protein ?name WHERE {
  ?protein a up:Protein ;
           up:sequence/rdf:value "SEQUENCE_HERE" .
  OPTIONAL {
    ?protein up:recommendedName/up:fullName ?name .
  }
}
```

**SPARQL 查询模式（UniParc）：**

```text
PREFIX up: <http://purl.uniprot.org/core/>
PREFIX rdf: <http://www.w3.org/1999/02/22-rdf-syntax-ns#>

SELECT ?uniparc ?val WHERE {
  GRAPH <http://sparql.uniprot.org/uniparc> {
    ?uniparc a up:Sequence ;
             rdf:value ?val .
    FILTER (?val = "SEQUENCE_HERE")
  }
}
```

### 高效计数

> [!IMPORTANT] 统计条目数量（例如“人类有多少种蛋白质？”）请使用 **`count`** 或 **`SPARQL`**。

**计数模式（按物种统计蛋白质数）：**

```text
PREFIX up: <http://purl.uniprot.org/core/>
PREFIX taxon: <http://purl.uniprot.org/taxonomy/>
SELECT (COUNT(?protein) AS ?count) WHERE {
  ?protein a up:Protein ;
           up:reviewed true ;
           up:organism taxon:9606 .
}
```

### REST 搜索语法

-   **列表中不可使用逗号**：逗号会被当作字面字符处理。请使用大写的 `OR` 分隔多项：
    *   分组写法：`accession:(P12345 OR P67890)`
    *   重复写法：`accession:P12345 OR accession:P67890`
-   **空格 = AND**：例如 `gene:p53 human` 表示同时匹配两者。

## 示例命令

以下为 `uniprot_tools.py` 各种模式的示例命令。

统计给定查询的匹配条目总数：

```bash
uv run scripts/uniprot_tools.py count "taxonomy_id:9606"
```

检索条目：

```bash
uv run scripts/uniprot_tools.py search "gene:p53 AND reviewed:true" --limit 5
```

按登录号获取单个条目：

```bash
uv run scripts/uniprot_tools.py get P04637
```

获取历史或已删除条目（UniSave）：

```bash
uv run scripts/uniprot_tools.py get P04637 --dataset unisave
```

流式批量获取大型结果集（返回全部匹配条目，不支持 `--limit`）：

```bash
uv run scripts/uniprot_tools.py stream "taxonomy_id:9606 AND reviewed:true" --format tsv --fields accession,gene_names > human_reviewed.tsv
```

跨数据库映射 ID：

```bash
uv run scripts/uniprot_tools.py map "P04637" --from_db UniProtKB_AC-ID --to_db Gene_Name
```

使用 SPARQL 执行图查询：

```bash
uv run scripts/uniprot_tools.py sparql 'PREFIX up: <http://purl.uniprot.org/core/> SELECT ?protein WHERE { ?protein a up:Protein ; up:reviewed true . } LIMIT 5'
```

## 常见错误

-   **误用 `name:` 代替 `protein_name:`**：`name:` 不是受支持的查询词，请改用 `protein_name:`。
-   **忽略 UniParc**：非模式生物的序列可能只收录在 UniParc 中。
-   **混淆登录号与 UPI**：UniProtKB 登录号（例如 `P04637`）关联完整功能元数据；UniParc ID（`UPI...`）仅对应序列。可使用 ID 映射工具查找 UniParc ID 到 UniProtKB 登录号的交叉引用。
-   **在 ID 映射中误用 `UniProtKB-AC` 作为目标库**：应使用 `UniProtKB`。
-   **在复杂查询上轻言放弃**：如果复杂的搜索查询失败，尝试改用 SPARQL 而不是放弃。
-   **未核实含义就直接使用 ID**：绝不要自以为知道某个 ID（如关键词、GO 术语、Pfam ID 等）的含义。将其用于查询前，务必在 UniProt 中核对其自然语言描述，确认与预期检索意图吻合。
-   **忽略宽泛检索中的引文噪音**：宽泛文本搜索（`search "term"`）经常返回误报（如常见管家蛋白），因为 UniProt 会检索包含论文标题在内的全部元数据。开展功能发现时务必优先使用字段限定符（如 `cc_function:` 或 `protein_name:`）。
-   **短检索词忘记加引号或前缀**：未加引号的短词（例如 `lanM`）可能误匹配物种名中的子串（如 *Lan*cefieldella）或其他字段。请加引号并使用字段前缀（例如 `gene:lanM`）以精准定位真实命中。
-   **手工操作蛋白质序列**：所有序列操作务必借助代码和工具完成，切勿手动编辑、截断或修改蛋白质序列。
-   **滥用 `search` 拉取批量数据**：当 `stream` 或 `sparql` 能胜任时，切勿用 `search` 拉取数百万条记录。流式下载对于超大型数据集高效得多。注意 `stream` 硬性上限为 10,000,000 条且不支持 `--limit`。
-   **忘记先检查数据规模**：在运行不带 `--limit` 的 `search` 或运行 `stream` 之前，务必先执行 `count`。不加限制的查询如果命中数百万条目，将耗时极久并消耗大量资源。
-   **对 `stream` 使用 `--limit`**：`stream` 命令不支持 `--limit`。若只需限量结果，请改用带 `--limit` 的 `search`。
-   **遗漏许可声明**：在**首次**呈现 UniProt 数据结果时，切勿忘记声明使用了 UniProt Database 并提醒用户查阅其许可条款。即便任务本身很简短，在包含 UniProt 数据的首次回复中也必须注明该归属声明。

## 参考资料

-   [SPARQL 示例](references/sparql_examples.md)
-   [搜索查询字段文档](references/search_query_fields.md)
-   [ID 映射文档](references/id_mapping_documentation.md)
-   [UniProt 证据文档](https://www.uniprot.org/help/evidences)
-   **底层 API 端点**（由 `scripts/uniprot_tools.py` 调用）：
    -   `get`、`search`、`stream`、`count` -> `rest.uniprot.org/{dataset}/`
    -   `map` -> `rest.uniprot.org/idmapping/`
    -   `sparql` -> `sparql.uniprot.org/sparql`
    -   `get --dataset unisave` -> `rest.uniprot.org/unisave/`
