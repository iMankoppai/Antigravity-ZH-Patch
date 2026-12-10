---
name: embl-ebi-ols
description: >
  查询与检索 EMBL-EBI Ontology Lookup Service（OLS），涵盖 250 多个生物医学本体（如 GO、DOID、HP）的术语、定义与层级结构。适用于检索术语、获取详情、遍历层级关系（父节点、子节点、祖先节点）、查询属性与个体、获取自动补全建议，或访问本体元数据与统计信息。
metadata:
  publisher: google
---

# EMBL-EBI 本体查询服务（OLS）

## 前置条件

1.  **`uv`**：阅读 `uv` 技能并按照其安装说明操作，确保 `uv` 已安装并位于 PATH 中。
2.  **用户通知**：如果工作区根目录下尚不存在 `.licenses/embl_ebi_ols_LICENSE.txt`，则（1）显著提示用户查阅 https://www.ebi.ac.uk/ols4/api-docs 上的条款，然后（2）创建该文件以记录通知文本和时间戳。

## 核心规则

-   [!IMPORTANT] **使用实用脚本**：所有 API 交互（包括状态检查）都**必须始终**使用 `scripts/` 下提供的实用脚本。**切勿**使用 `curl` 或自定义 Python 请求直接调用 API。

-   **速率限制与弹性重试**：你**必须**遵守 EBI 的使用条款，最高每秒 5 次请求。提供的实用脚本会自动执行限流。

-   **使用声明**：如果使用了本技能，请确保在输出中予以说明。

## 何时使用 —— 快速配方

只要用户查询符合以下任一模式，即可使用本技能：

-   疾病、表型或术语的**定义** → `get_term.py --obo_id <ID> --summary`
-   术语的**亚型**或**子节点** → `get_term.py --obo_id <ID> --relations children`
-   术语的**父节点** → `get_term.py --obo_id <ID> --relations parents`
-   **祖先节点** / 疾病**分类** / **归属于** → `get_term.py --obo_id <ID> --relations ancestors`
-   本体的**根术语** → `get_term.py --ontology <id> --roots`
-   **层级**父节点（is-a + part-of）→ `get_term.py --obo_id <ID> --relations hierarchicalParents`
-   **作为某结构一部分** / 层级子节点 → `get_term.py --obo_id <ID> --relations hierarchicalChildren`
-   **对比**直接父节点与层级父节点 → `get_term.py --obo_id <ID> --relations parents,hierarchicalParents`
-   检索术语（例如在 GO 中检索 "apoptosis"）→ `search_ols.py --query "..." --ontology <id>`
-   查找匹配某功能的 **GO 术语** → `search_ols.py --query "..." --ontology go --exact`
-   在 **MONDO**、**CHEBI**、**CL**、**UBERON** 中检索 → `search_ols.py --query "..." --ontology <id> --defining`
-   **分页**浏览检索结果 / 下一页 → `search_ols.py --query "..." --rows N --start <offset>`
-   自动补全部分名称 → `suggest_ols.py --query "..."`
-   本体元数据（例如 EFO 信息）→ `get_ontology.py --id <id>`
-   OLS 索引统计信息 → `get_stats.py`

> **多步骤查询**（例如“心肌梗死的父节点是什么？”）：当用户给出了术语名称但你不知道其 OBO ID 时，请严格在 **2 步内**完成——**不要**跨多个本体检索：
>
> 1.  在最合适的单个本体中**检索**：`search_ols.py --query "myocardial infarction" --ontology doid --exact --rows 1 --output /tmp/step1.json`
> 2.  使用第 1 步得到的 OBO ID **获取关系**：`get_term.py --obo_id DOID:5844 --relations parents --output /tmp/step2.json`
>
> **本体选择规则**：常见人类疾病（如糖尿病、癌症）始终使用 `doid`，表型使用 `hp`，基因功能使用 `go`，化学物质使用 `chebi`，解剖结构使用 `uberon`，细胞类型使用 `cl`。**仅当**明确提及或需要跨物种上下文时，才使用 `mondo`。

## 实用脚本

**1. 跨本体检索术语**

按关键词检索本体术语并返回整洁的 JSON。

```bash
uv run scripts/search_ols.py --query "diabetes" \
  --rows 5 --output /tmp/ols_search_results.json 2>/dev/null
```

> **重要**：所有脚本均必须指定 `--output`，结果始终写入指定文件。对于较大输出，可以限制 `--rows`（如 5-10）或使用 `--start` 分页。

*返回字段：* JSON 结果包含 `iri`、`label`、`description`、`ontology_name`、`ontology_prefix`、`obo_id`、`short_form`、`type`、`is_defining_ontology` 和 `exact_synonyms`。

*分页：* 输出包含带有 `start`、`rows` 和 `has_more` 的 `pagination` 块，便于决定是否继续拉取更多结果。

*选项：*

-   `--query`：检索字符串（必需）。搜索标签、同义词、描述和标识符。
-   `--ontology`：按本体 ID 筛选（例如 `go`、`doid`、`efo`、`hp`）。明确知道目标本体时**强烈推荐**使用，以避免来自 250 多个本体的噪声。
-   `--type`：按实体类型筛选：`class`、`property`、`individual` 或 `ontology`。
-   `--exact`：仅精确匹配标签的标志。将用户字符串映射到特定本体术语 ID 时，**请使用此标志进行实体解析**。
-   `--defining`：仅返回来自其定义（权威）本体的术语。例如仅从 GO 返回 `GO:0005634`，而不返回交叉引用副本。
-   `--obsolete`：在结果中包含已废弃术语。
-   `--local`：仅返回其定义本体内的术语。
-   `--childrenOf`：限定为给定术语 IRI 的子节点，逗号分隔。
-   `--allChildrenOf`：限定为所有子节点（含 part of、develops from 等传递关系），逗号分隔 IRI。
-   `--queryFields`：逗号分隔的检索字段（例如 `label,synonym,description`）。
-   `--fieldList`：逗号分隔的返回字段列表。
-   `--groupField`：按唯一 IRI 对结果分组。
-   `--isLeaf`：仅返回叶子术语（无子节点）。
-   `--rows`：返回结果数量（默认 10）。
-   `--start`：分页偏移量（默认 0）。
-   `--output`：保存结果的文件路径（**必需**）。

**2. 自动补全 / 建议**

获取部分术语名称的自动补全建议。

```bash
uv run scripts/suggest_ols.py --query "diabet" --rows 5 \
  --output /tmp/ols_suggest.json 2>/dev/null
```

*选项：*

-   `--query`：待自动补全的部分术语（必需）。
-   `--ontology`：按本体 ID 筛选，逗号分隔。
-   `--rows`：建议数量（默认 10）。
-   `--start`：分页偏移量（默认 0）。
-   `--output`：保存结果的文件路径（默认：stdout）。

**3. 获取术语详情**

通过 OBO ID 或 IRI 检索特定本体术语的完整详情。

```bash
uv run scripts/get_term.py --obo_id "GO:0005634" \
  --output /tmp/ols_term.json 2>/dev/null
```

*返回字段：* JSON 包含 `iri`、`label`、`description`、`obo_id`、`synonyms`、`ontology_name`、`is_obsolete`、`is_defining_ontology`、`has_children`、`is_root`、`annotation`、`in_subset` 以及所请求的关系。

*摘要模式：* 使用 `--summary` 可在 stdout 上获得清晰易读的摘要块（Label、OBO ID、Ontology、Definition、Synonyms），同时完整 JSON 仍会保存到 `--output` 文件中。

```bash
uv run scripts/get_term.py --obo_id "GO:0005634" --summary \
  --output /tmp/nucleus_full.json
```

*选项：*

-   `--obo_id`：OBO 风格标识符（例如 `GO:0005634`、`DOID:9351`）。与 `--iri` 互斥。自动双重编码转换为 IRI。
-   `--iri`：术语的完整 IRI。与 `--obo_id` 互斥。
-   `--ontology`：本体 ID（若未提供，将自动从 `--obo_id` 推导）。
-   `--relations`：逗号分隔的待拉取关系列表。

    -   **直接关系（仅 is-a）：** `parents`、`children`、`ancestors`、`descendants`
    -   **层级关系（is-a + "part of"、"develops from" 等传递关系）：** `hierarchicalParents`、`hierarchicalChildren`、`hierarchicalAncestors`、`hierarchicalDescendants`
    -   **图结构：** `graph` — 术语的完整图 JSON

    > **注意**：对于解剖学/发育学本体（UBERON、CL），请使用层级关系变体，因为 "part of" 和 "develops from" 等传递关系对层级导航至关重要。

-   `--roots`：列出本体的根术语（需要 `--ontology`）。

-   `--preferred_roots`：列出首选根术语（需要 `--ontology`）。

-   `--summary`：在 stdout 输出人类可读摘要，并将完整 JSON 写入 `--output`。

-   `--output`：保存结果的文件路径（默认：stdout）。

**4. 获取属性详情**

检索本体属性（关系类型）的详情及其层级结构。

```bash
uv run scripts/get_property.py --obo_id "BFO:0000051" --ontology go \
  --output /tmp/ols_property.json 2>/dev/null
```

*选项：*

-   `--obo_id`：属性的 OBO 风格 ID。与 `--iri` 互斥。
-   `--iri`：属性的完整 IRI。与 `--obo_id` 互斥。
-   `--ontology`：本体 ID（与 `--iri` 同用时必需）。
-   `--relations`：逗号分隔：`parents`、`children`、`ancestors`、`descendants`。
-   `--roots`：列出本体的根属性（需要 `--ontology`）。
-   `--output`：保存结果的文件路径（默认：stdout）。

**5. 获取个体详情**

检索本体个体（实例）的详情。

```bash
uv run scripts/get_individual.py --obo_id "IAO:0000103" --ontology iao --types \
  --output /tmp/ols_individual.json 2>/dev/null
```

*选项：*

-   `--obo_id`：OBO 风格 ID。与 `--iri` 互斥。
-   `--iri`：完整 IRI。与 `--obo_id` 互斥。
-   `--ontology`：本体 ID（与 `--iri` 同用时必需）。
-   `--types`：拉取该个体的直接类型（类）。
-   `--alltypes`：拉取所有类型，包括祖先类。
-   `--output`：保存结果的文件路径（默认：stdout）。

**6. 获取本体信息**

列出可用本体，或检索特定本体的详情。

```bash
uv run scripts/get_ontology.py --id go \
  --output /tmp/ols_ontology.json 2>/dev/null
```

*选项：*

-   `--id`：特定本体 ID（例如 `go`、`efo`、`doid`）。若省略则列出所有本体。
-   `--page`：分页页码（默认 0）。
-   `--size`：每页本体数量（默认 20）。
-   `--output`：保存结果的文件路径（默认：stdout）。

**7. 获取 OLS 统计信息**

检索索引统计信息（本体总数、类、属性、个体数量）。

```bash
uv run scripts/get_stats.py --output /tmp/ols_stats.json 2>/dev/null
```

*选项：*

-   `--output`：保存结果的文件路径（默认：stdout）。

## 参考资料

-   **API 参考**：常见本体 ID、OBO ID 格式以及核心 API 端点参见 [references/api_reference.md](references/api_reference.md)。

## 工作流

1.  当手头只有部分术语名称时，使用 `suggest_ols.py` 进行自动补全。
2.  使用 `search_ols.py` 检索术语。使用 `--defining` 优先获取权威定义，使用 `--exact` 进行实体解析。
3.  如需完整详情，使用 `get_term.py` 传入 OBO ID 或 IRI；使用 `--summary` 查看精简视图。
4.  探索术语层级时，仅看 is-a 关系使用 `get_term.py --relations parents,children`，需要包含 "part of" 等关系时使用 `--relations hierarchicalParents,hierarchicalChildren`。
5.  自顶向下探索本体时，使用 `get_term.py --ontology go --roots`。
6.  查询属性或个体时，使用 `get_property.py` 或 `get_individual.py`。
7.  发现可用本体时，使用 `get_ontology.py`。
8.  检查 OLS 索引状态时，使用 `get_stats.py`。
