---
name: interpro-database
description: >
  识别蛋白质中的结构域、家族和位点；查找属于同一家族或共享同一结构域的所有蛋白质；
  探索某个结构域的物种分布；使用蛋白质家族和 GO 术语注释基因组。InterPro 整合了 14 个数据库
  （如 Pfam、CDD）为单一可检索资源。InterPro-N 借助深度学习显著扩展了注释与序列覆盖度。
  包含结构域架构（IDA）搜索功能。
metadata:
  publisher: google
---

# InterPro 数据库访问

## 前置条件

1.  **`uv`**：阅读 `uv` 技能并按照其安装配置说明操作，确保 `uv` 已安装并位于 PATH 中。
2.  **用户告知**：如果工作区根目录中尚不存在 `.licenses/interpro_database_LICENSE.txt`，则（1）醒目地提醒用户查阅 https://www.ebi.ac.uk/interpro/ 与 https://www.ebi.ac.uk/about/terms-of-use/ 上的使用条款，随后（2）创建该文件以记录告知文本与时间戳。

## 概述

InterPro 将来自多个不同数据库的特征签名整合为一个可统一检索的资源，减少了冗余并帮助用户解读序列分析结果。通过融合各成员数据库（例如 Pfam、CDD、SMART），InterPro 充分发挥各自优势，构建了强大的诊断工具与综合数据库。

使用 `interpro-database` 可以：

-   识别特定蛋白质中包含哪些结构域、家族和位点。
-   找出属于某个蛋白质家族或包含特定结构域的所有蛋白质，即使它们的名称与活性千差万别。
-   考察某个蛋白质家族或结构域在哪些物种中存在。
-   使用蛋白质家族信息与基因本体（GO，Gene Ontology）术语为基因组添加注释。

本技能提供了一个稳健的实用工具 `interpro_client.py`，可与 InterPro API 无缝交互。它原生处理速率限制（HTTP 429）、后台查询等待（HTTP 408）、终止性错误（HTTP 404/410）以及延迟分页。

## 核心规则

-   **使用封装脚本**：务必通过辅助脚本 `scripts/interpro_client.py` 查询数据库，而不要直接访问数据库。脚本会自动遵循合理使用规范并实现重试逻辑。
-   **探索性查询**：在 CLI 中务必设置严格的 `--limit`，以便快速了解数据 schema，而不污染上下文窗口或拉取数百万条记录。
-   **输出至文件**：在 CLI 中使用 `--output` 将结果输出至文件，不要试图将其全部打印到控制台。请使用 `jq` 或代码处理输出文件。
-   **复杂流水线**：在 Python 脚本中直接导入该模块并消费生成器，避免在大型工作流中反序列化 CLI 字符串。
-   **使用说明**：如果使用了本技能，务必在最终输出中予以说明。

示例：

```bash
uv run ./scripts/interpro_client.py fetch protein --source_db reviewed --limit 2 --query_params tax_id=9606 --output exploratory_results.jsonl
```

```python
import sys
sys.path.append('scripts')
from interpro_client import fetch_interpro_data
import itertools

# fetch_interpro_data lazily yields results page-by-page
results = fetch_interpro_data(
    endpoint="entry",
    source_db="pfam",
    query_params={"page_size": 10}
)
for match in itertools.islice(results, 10):
    print(match["metadata"]["accession"])
```

### 构造端点的 4 种方式：

参数严格映射到四种常见 API 路径结构。**切勿自行拼接带 `/` 分隔的字符串：**

1.  **`/{endpoint}`**（例如 `/entry`）：`uv run ./scripts/interpro_client.py fetch entry --limit 10 --output entries.jsonl`
2.  **`/{endpoint}/{sourceDB}`**（例如 `/entry/pfam`）：`uv run ./scripts/interpro_client.py fetch entry --source_db pfam --limit 10 --output pfam_entries.jsonl`
3.  **`/{endpoint}/{sourceDB}/{accession}`**（例如 `/entry/pfam/PF00001`）：`uv run ./scripts/interpro_client.py fetch entry --source_db pfam --accession PF00001 --limit 10 --output pfam_entries.jsonl`
4.  **`/{endpoint}/{sourceDB}/{linked_endpoint}/{sourceDB}/{accession}`**（例如 `/entry/interpro/protein/uniprot/P04637`）：`uv run ./scripts/interpro_client.py fetch entry \ --source_db interpro \ --linked_endpoint protein \ --linked_source_db uniprot \ --linked_accession P04637 \ --limit 10 --output p04637_entries.jsonl`

## 有效的源数据库（`--source_db`）

每个端点仅接受特定的 `source_db` 值。传入无效值会返回 404 错误。

*   **`/entry`**（16 个值）：`interpro`、`pfam`、`cathgene3d`、`ssf`、`panther`、`cdd`、`profile`、`smart`、`ncbifam`、`prosite`、`prints`、`hamap`、`pirsf`、`sfld`、`antifam`。
*   **`/protein`**（3 个值）：`uniprot`（全部）、`reviewed`（SwissProt）、`unreviewed`（TrEMBL）。
*   **`/structure`**（1 个值）：`pdb`。
*   **`/taxonomy`**（1 个值）：`uniprot`。
*   **`/proteome`**（1 个值）：`uniprot`。
*   **`/set`**（2 个值）：`pfam`、`cdd`。

## 快速参考 / 核心端点与参数

**有关所有查询参数的完整详尽列表，请参阅 [完整 API 参考](references/api_reference.md)。**

该 API 完全开放并支持 6 个核心端点。你可以结合上述关联参数组合使用。以下为各端点支持的特定查询参数：

*   **`/entry`**（结构域、家族、活性位点、重复序列或同源超家族条目）

    *   `integrated`：按集成状态筛选（例如 `pfam`）。
    *   `type`：按类型筛选（例如 `family`、`domain`、`homologous_superfamily`）。
    *   `go_term` / `go_category`：按基因本体（Gene Ontology）筛选。
    *   `ida_search` / `ida_ignore` / `exact` / `ordered`：按结构域架构筛选（参见下文 IDA 搜索章节）。
    *   `extra_fields`：请求附加数据（例如用 `counters` 获取匹配坐标）。
    *   `group_by` / `sort_by`：聚合或排序结果*（有效值取决于上下文，参见 [完整 API 参考](references/api_reference.md)）*。
    *   *示例*：`uv run ./scripts/interpro_client.py count entry --source_db pfam --query_params type=domain --output count.jsonl`

*   **`/protein`**（匹配条目或结构域的蛋白质记录）

    *   `tax_id`：按分类学 ID 筛选（不递归搜索谱系）。
    *   `match_presence`：筛选是否具有 InterPro 匹配的蛋白质（`true`/`false`）。
    *   `is_fragment`：筛选完整序列与片段序列。
    *   `group_by`：聚合结果（例如 `taxonomy`）。
    *   `extra_fields`：请求序列或匹配详情。
    *   `isoforms` / `residues` / `structureinfo`：包含特定子特征。
    *   `conservation` / `extra_features`：附加残基保守性标记或 Mobidb/coil 特征*（仅对 `/protein/{source_db}/{accession}` 有效）*。
    *   *示例*：`uv run ./scripts/interpro_client.py fetch protein --source_db uniprot --limit 20 --query_params tax_id=9606 --output human_proteins.jsonl`

*   **`/structure`**（关联到 InterPro 条目的 PDB 结构）

    *   `experiment_type`：按实验方法筛选（例如 `X-RAY DIFFRACTION`）。
    *   `resolution`：按分辨率上限筛选。
    *   `extra_fields`：包含附加结构元数据。
    *   `group_by`：聚合结果。
    *   *示例*：`./scripts/interpro_client.py fetch structure --source_db pdb --accession 1ATP --limit 10 --output 1atp_structures.jsonl`

*   **`/taxonomy`**（分类学分布节点）

    *   `key_species`：筛选限定至关键物种。
    *   `with_names`：包含学名。
    *   `filter_by_entry` / `filter_by_entry_db`：筛选与特定条目的交集。
    *   `extra_fields`：附加分类学元数据。
    *   *示例*：`./scripts/interpro_client.py fetch taxonomy --source_db uniprot --accession 9606 --limit 10 --output human_taxonomy.jsonl`

*   **`/proteome`**（关联到 InterPro 的完整蛋白质组）

    *   `extra_fields`：常规查询扩展字段。
    *   *示例*：`uv run ./scripts/interpro_client.py fetch proteome --source_db uniprot --accession UP000005640 --limit 10 --output proteome.jsonl`

*   **`/set`**（人工整理的相关条目集合，例如 Pfam 氏族）

    *   `extra_fields`：附加元数据*（仅对 `/set/{sourceDB}` 有效）*。
    *   *示例*：`uv run ./scripts/interpro_client.py fetch set --source_db pfam --accession CL0001 --limit 10 --output pfam_clan.jsonl`

## InterPro 结构域架构（IDA）搜索

InterPro 提供强大的工具用于按结构域架构（结构域的精确组合与排列顺序）检索蛋白质。由于 API 不支持一次性按多个结构域直接查询蛋白质（例如“找出同时含 PF00069 和 PF00017 的蛋白质”），查找具有特定结构域组合的蛋白质需要分两步完成。

### 第 1 步：查找匹配的架构（`ida_search`）

在根端点 `/entry` 上使用 `ida_search` 参数查找包含所指定结构域的全部结构域架构（IDA）。

-   **约束条件**：
    -   仅在根端点 `/entry` 上有效。
    -   不可与非 IDA 参数组合使用。
-   **修饰符**（仅与 `ida_search` 搭配有效）：
    -   `ida_ignore`：在搜索中忽略给定的结构域（查询参数）。
    -   `ordered`：确保结构域严格按照指定顺序出现（标志）。
    -   `exact`：确保架构精确匹配（不含额外结构域）（标志）。**必须同时启用 `ordered` 标志。**

**示例**：查找严格按先后顺序同时包含激酶结构域（PF00069）与 SH2 结构域（PF00017）的架构：

```bash
uv run scripts/interpro_client.py fetch entry
  --query_params ida_search=PF00069,PF00017
  --flags ordered exact
  --output architectures.jsonl
```

*注意：该命令返回的是架构列表及其唯一的 `ida_id`，而非所有具体蛋白质。*

### 第 2 步：获取对应架构的蛋白质（`ida`）

拿到第 1 步返回的 `ida_id`（例如 `619edbb...`）后，通过对 `/protein` 端点进行筛选，即可获取所有共享该精确排布的实际蛋白质。

**约束条件**：

-   在 `/protein` 与 `/entry/{sourceDB}/{accession}` 端点上有效。

**示例**：获取匹配第 1 步某个架构 ID 的蛋白质：

```bash
uv run scripts/interpro_client.py fetch protein
  --source_db uniprot
  --query_params ida=619edbb2b445bfa3ad51bd894e3c115b025a5f25
  --output matching_proteins.jsonl
```

*（构建流水线或开展全面查询时，可遍历第 1 步返回的全部 `ida_id` 并逐一执行第 2 步。）*

## InterPro 条目类型

每个 InterPro 条目都会被分配一个类型，表明当蛋白质匹配该条目时可以做出何种推断：

-   **Domain（结构域）**：独立的功能、结构或序列单元，可出现在多种生物学背景下。例如：*PH 结构域*或*经典 C2H2 锌指*。
-   **Family（家族）**：具有共同进化起源的一组蛋白质，表现为相关功能、序列相似性或一级/二级/三级结构相似性。
-   **Homologous Superfamily（同源超家族）**：具有共同进化起源且表现为结构相似性的蛋白质，但序列相似性往往非常低。通常包含来自 SUPERFAMILY 和 CATH-Gene3D 数据库的特征签名。
-   **Repeat（重复序列）**：通常在蛋白质内部多次重复出现的短序列，长度一般小于 50 个氨基酸。例如：*亮氨酸富含重复序列（Leucine Rich Repeats）*或 *WD40 重复序列*。
-   **Site（位点）**：包括 `Active site`（活性位点，含催化活性所需保守残基的序列）和 `Binding site`（结合位点，含构成蛋白质相互作用位点的保守残基的序列）。

## InterPro-N 预测

InterPro-N 是标准 InterPro 数据库基于深度学习的扩展。它采用受计算机视觉启发的 AI 架构，将蛋白质序列注释视为“全景分割（panoptic segmentation）”任务，对残基进行标注并区分不同结构域。

### 何时使用 InterPro-N

标准 InterPro 特征签名仍是“金标准”，绝不应为了 InterPro-N 预测而放弃它们。InterPro-N 主要用于填补空白或细化结果。

**作为标准 InterPro 的补充：**

-   **分析“暗物质”（未表征蛋白质）**：当蛋白质在标准 InterPro 中无任何命中时使用。InterPro-N 擅长识别远缘同源物。
-   **解析复杂重复序列**：适用于具有多个串联重复（例如 TPR 或 WD40）且标准 HMM 可能将其合并或遗漏的蛋白质。
-   **预测不连续结构域**：适用于结构域序列被另一段完全不同的插入序列打断的情况。

**在特定场景下替代标准 InterPro：**

-   **精确边界划分**：当你需要比标准模糊命中更精确的结构域起止坐标时。
-   **大规模宏基因组筛选**：适用于对碎片化或高度分化的序列开展高召回率初筛。

### 回退策略：检查 InterPro-N

当你被要求查找某蛋白质的注释而标准 InterPro 查询未返回任何结果或注释时，你**必须**检查 InterPro-N 作为回退方案。

**示例场景：** 如果用户要求“列出蛋白质 X 的 SSF 注释”，而标准查询未返回命中结果，应带上 `interpro_n` 标志重试查询。

这一回退至关重要，因为 InterPro-N 能够发现标准方法遗漏的“暗物质”蛋白中的远缘同源物与结构域。

如果检索到结果，**务必**向用户明确说明这些注释来自 InterPro-N 的深度学习预测。

### 使用方式

在以 `uniprot` 为源数据库的 `protein` 端点上传递 `interpro_n` 标志即可访问 InterPro-N 预测。

**通过 CLI：**

```bash
uv run ./scripts/interpro_client.py fetch protein
    --source_db uniprot
    --accession A0A096LNN2
    --flags interpro_n
    --output A0A096LNN2_interpro_n.jsonl
```

**通过 Python 流水线：**

```python
results = fetch_interpro_data(
    endpoint="protein",
    source_db="uniprot",
    accession="A0A096LNN2",
    flags=["interpro_n"])
```

## 严格查询规则

1.  **始终使用 UniProt 登录号，绝不使用基因名：** 在 InterPro 中查询蛋白质时，必须使用其 UniProt 登录号（例如 `P04637`）。InterPro 原生不支持也无法可靠映射基因名（例如 `TP53`）。如果用户提供的是基因名，必须先通过 Ensembl 或 UniProt 等数据库将其解析为登录号。

2.  **绝不通过遍历来计数：** 当被问及汇总数量（例如“有多少个结构域？”）时，必须使用 `get_interpro_count()` 辅助函数（或 `count` 子命令）读取初始 API JSON 响应中的 `count` 字段。绝不可遍历 `fetch_interpro_data` 生成器来统计条数。为了计数而遍历超过 50,000 个条目的端点会导致智能体静默卡死并滥用 API。任何时候皆无例外。

    ✅ **正确做法**：

    **通过 CLI：**

    ```bash
    uv run ./scripts/interpro_client.py count entry
        --source_db interpro
        --query_params type=domain
        --output count.json
    ```

    **通过 Python 流水线：**

    ```python
    from interpro_client import get_interpro_count
    cnt = get_interpro_count(
        endpoint="entry",
        source_db="interpro",
        query_params={"type": "domain"},
    )
    ```

    ❌ **错误做法**（遍历 fetch 结果）：

    ```bash
    # NEVER DO THIS:
    uv run ./scripts/interpro_client.py fetch entry
        --source_db interpro
        --query_params type=domain
        --output output.jsonl
        && wc -l output.jsonl
    ```

## 快速示例

**有关各端点调用示例及返回的 JSON 输出结构详解，请参阅 [示例响应参考](references/example_responses.tsv)。** 该 TSV 文件包含命令行调用、等效 Python 代码及对应的 JSON 载荷结构。

### 1. 确定某蛋白质的全部结构域

```bash
# Fetches InterPro Entries within UniProt protein P04637
# URL equivalent: /entry/interpro/protein/uniprot/P04637
uv run ./scripts/interpro_client.py fetch entry
    --source_db interpro
    --linked_endpoint protein
    --linked_source_db uniprot
    --linked_accession P04637
    --output p04637_domains.jsonl
```

### 2. 获取某个条目的全部 PDB 结构

```bash
# URL equivalent: /structure/pdb/entry/interpro/IPR011615
# Only fetch the first 5 structures
uv run ./scripts/interpro_client.py fetch structure
    --source_db pdb
    --linked_endpoint entry
    --linked_source_db interpro
    --linked_accession IPR011615
    --output ipr011615_structures.jsonl
```
