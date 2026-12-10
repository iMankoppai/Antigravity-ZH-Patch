---
name: openfda-database
description: >
  从 openFDA API 查询、搜索和下载药品、医疗器械、食品、烟草、化妆品、动物及兽医产品、物质以及透明度数据。适用于覆盖全部 28 个 API 端点的 FDA 不良事件、召回、说明书标签、上市批准、短缺、510(k) 许可、NDC 查询以及任何 FDA 安全性或监管数据查询。
metadata:
  publisher: google
---

# openFDA 搜索与查询

## 前置条件

1.  **`uv`**：阅读 `uv` 技能并按照其安装配置说明确保已安装 `uv` 且位于 PATH 中。
2.  **用户通知**：如果工作区根目录下尚不存在 `.licenses/openfda_database_LICENSE.txt`，则（1）以醒目方式提醒用户查阅 https://open.fda.gov/apis/ 和 https://open.fda.gov/license 上的条款，然后（2）创建该文件以记录通知文本与时间戳。
3.  **`.env` 文件**：确保用户主目录中存在 `.env` 文件；若不存在则创建一个。
4.  **`FDA_API_KEY`**（可选但强烈推荐）：将每日请求限额从 1,000 次提升至 120,000 次。本技能在无密钥时也可运行，但代理在单次会话中很容易耗尽无密钥限额。可在 https://open.fda.gov/apis/authentication/ 免费注册密钥。如果本技能与用户请求相关，你**必须**遵循 `credentials` 技能中的安全凭据协议检查并向用户请求该密钥。

## 核心规则

-   **使用封装脚本**：始终通过提供的辅助脚本查询数据库，切勿直接访问数据库。脚本会自动、优雅地执行所需的速率限制。

-   **速率限制**：遵守 openFDA 速率限制。无 API 密钥：每 IP 每分钟 240 次请求、每天 1,000 次请求。有 API 密钥：每密钥每分钟 240 次请求、每天 120,000 次请求。在执行多查询工作流之前，务必配置 API 密钥。

> **警告**：自动化代理在单次研究会话中很容易耗尽每天 1,000 次的请求限额。运行多查询工作流前请务必设置 API 密钥。

> 如果本技能与用户请求相关，你**必须**遵循 `credentials` 技能中的安全凭据协议，帮助用户将 `FDA_API_KEY` 添加至其 `.env` 文件。如果未检测到 API 密钥，脚本会向 stderr 输出警告。

-   **始终使用 `--output`**：所有子命令均要求通过 `--output <file>` 将结果写入文件，以避免大体积输出淹没上下文。请使用 `jq` 或编写代码读取输出文件。

-   **使用声明**：如果使用了本技能，请确保在输出结果中予以说明。

## 实用脚本

**单一脚本覆盖全部操作：**

```bash
uv run scripts/openfda_query.py {search,count,download} --output <file> [options]
```

### 1. 搜索（Search）

搜索全部 28 个端点中的任意一个，并将 JSON 结果保存到文件。

```bash
uv run scripts/openfda_query.py search \
  --category drug --endpoint event \
  --search "patient.drug.medicinalproduct:aspirin" \
  --limit 5 --output /tmp/fda_results.json
```

标准输出（stdout）会打印一条紧凑摘要：

```json
{"status": "success", "output": "/tmp/fda_results.json", "results_in_file": 5, "total_matching": 601477}
```

*选项：*

-   `--output`：完整 JSON 结果的输出文件路径（必填）。
-   `--category`：API 类别 — `drug`、`device`、`food`、`tobacco`、`other`、`animalandveterinary`、`cosmetic`、`transparency`。
-   `--endpoint`：对应类别下的端点（例如 `event`、`label`、`510k`）。完整列表见 [references/api_endpoints.md](references/api_endpoints.md)。
-   `--search`：查询字符串（例如 `patient.drug.medicinalproduct:aspirin+AND+serious:1`）。
-   `--sort`：排序字段及方向（例如 `receivedate:desc`）。
-   `--limit`：最大返回条数（默认 10，最大 1000）。
-   `--skip`：分页偏移量（默认 0）。
-   `--api_key`：API 密钥（也会自动读取环境变量 `FDA_API_KEY`）。

### 2. 计数聚合（Count）

统计匹配结果中某个字段的唯一值分布。

```bash
uv run scripts/openfda_query.py count \
  --category drug --endpoint event \
  --search "patient.drug.medicinalproduct:aspirin" \
  --count_field "patient.reaction.reactionmeddrapt.exact" \
  --summary 10 --output /tmp/aspirin_reactions.json
```

标准输出（stdout）会打印包含前 5 个高频词条的摘要，完整数据保存在输出文件中。

*附加选项：*

-   `--count_field`：要统计的字段（追加 `.exact` 以按完整短语统计）。
-   `--summary N`：仅返回频次最高的前 N 个词条。使用此选项可避免数百个低频词条淹没上下文。

### 3. 批量下载（Download）

将多页结果下载到指定文件中。

```bash
uv run scripts/openfda_query.py download \
  --category drug --endpoint event \
  --search "patient.drug.medicinalproduct:aspirin" \
  --limit 100 --max_pages 5 \
  --output /tmp/aspirin_events.json
```

*附加选项：*

-   `--max_pages`：最多拉取的页数（默认 10）。
-   `--all_results`：自动分页拉取全部匹配结果。每次下载设有最高 25,000 条记录的安全上限，以防止失控下载及过度消耗 API 额度。

    > **提示**：常见药物的报告数量可能极其庞大。建议使用日期范围（例如 `receivedate:[20250101+TO+20250131]`）来限制下载数据量。

## 实体解析：使用 .exact 实现精确匹配

在搜索特定产品名、药品名或分类术语时，请始终在字段后附加 `.exact` 后缀以获取精确匹配结果。如果不加 `.exact`，API 会对多词字符串进行分词，从而返回大量嘈杂的部分匹配。

```bash
# Precise: matches only "ADVIL"
uv run scripts/openfda_query.py search --category drug --endpoint label \
  --search 'openfda.brand_name.exact:"ADVIL"' \
  --limit 5 --output /tmp/advil_label.json
```

> **注意**：FDA 数据库中许多商品名带有变体后缀（例如 `"TYLENOL Extra Strength"` 而非单纯的 `"TYLENOL"`）。如果 `.exact` 搜索返回 0 条结果，可先去掉 `.exact` 查看可用的商品名变体，再使用完整的精确名称重新查询。

使用 `--count_field` 时也必须加上 `.exact` 后缀，以按完整短语而非单个单词进行聚合。

## NDC 查询：连字符与已停产药品

1.  **带连字符的 NDC 务必加引号**：在 openFDA 搜索语法中，未加引号的连字符（`-`）会被解析为布尔 **NOT** 运算符（例如 `51285-092` 会被解析为 `51285 AND NOT 092`）。因此务必用转义双引号将带连字符的 NDC 字符串括起来：

    ```bash
    uv run scripts/openfda_query.py search --category drug --endpoint ndc \
      --search 'product_ndc:"51285-092"' \
      --limit 5 --output /tmp/ndc.json
    ```
2.  **已停产药品的兜底查询（`drug/label`）**：`drug/ndc` 端点仅收录**当前在售/有效**的产品。如果一个有效的 NDC 在 `drug/ndc` 中返回 0 条结果，请改用精确短语引号查询 **`drug/label`** 端点（`--search '"51285-092"'`）。请注意，对于已停产药品，`openfda` 元数据块可能为空（`{}`），此时需直接从标签文本字段（`package_label_principal_display_panel`、`description` 或 `spl_product_data_elements`）读取商品名、活性成分及标签商信息。

## MedDRA 术语解析

openFDA 不良事件数据使用 MedDRA（监管活动医学词典，Medical Dictionary for Regulatory Activities）术语来记录不良反应。该 API 仅报告**首选术语（Preferred Terms，PT）**，不提供 MedDRA 层级结构（系统器官分类、高级别术语等）。

> **注意**：MedDRA 属于专有本体，**未被索引**在 EMBL-EBI OLS 中。如需近似查询 MedDRA 层级结构，请使用 **Human Phenotype Ontology（HP）** 或 **NCI Thesaurus（NCIT）** 作为替代本体——它们与 MedDRA ID 存在交叉引用，并提供父级/祖先关系。

```bash
# Step 1: Get top reactions from openFDA
uv run scripts/openfda_query.py count \
  --category drug --endpoint event \
  --search "patient.drug.medicinalproduct:metformin" \
  --count_field "patient.reaction.reactionmeddrapt.exact" \
  --summary 5 --output /tmp/metformin_reactions.json

# Step 2: Look up the top reaction term using a biomedical ontology service
# skill (e.g. embl-ebi-ols skill).
# MedDRA is not available in OLS; use the Human Phenotype Ontology (HP) or
# NCI Thesaurus (NCIT) as a proxy to find the hierarchical classification of
# the reaction term.
```

## 可用端点（共 28 个）

类别与端点的映射关系：

-   `drug`：event、label、ndc、enforcement、drugsfda、shortages
-   `device`：510k、classification、enforcement、event、pma、recall、registrationlisting、udi、covid19serology
-   `food`：enforcement、event
-   `tobacco`：problem、researchpreventionads、researchdigitalads、researchsmokefree
-   `other`：historicaldocument、nsde、substance、unii
-   `animalandveterinary`：event
-   `cosmetic`：event
-   `transparency`：crl

## 参考文档

-   **查询语法与全部端点**：字段名、搜索语法、日期范围及布尔运算符请参见 [references/api_endpoints.md](references/api_endpoints.md)。

## 常用配方

涵盖药品、医疗器械、食品、烟草、化妆品、动物及兽医产品、物质、透明度数据、不良事件、召回、说明书标签、上市批准、短缺、510(k) 许可、NDC 查询以及各类 FDA 安全/监管查询的常用模式，完整配方请参见 [references/recipes.md](references/recipes.md)。

## 标准工作流

1.  使用 `search` 配合 `--output` 检索记录，并读取输出文件。
2.  使用 `count` 配合 `--summary 10 --output` 汇总字段分布。
3.  使用 `download`（如需穷举拉取则附加 `--all_results`）获取较大规模数据集。
4.  使用标准工具读取并分析输出文件。
5.  对于 MedDRA 术语层级问题，使用生物医学本体服务技能（例如配合 HP 或 NCIT 本体的 EMBL-EBI OLS 技能）查询目标术语。
