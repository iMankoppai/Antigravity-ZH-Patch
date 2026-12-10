---
name: opentargets-database
description: >
  查询 Open Targets Platform 以获取靶点-疾病关联、药物靶点发现、成药性/安全性数据、遗传学/组学证据以及已知药物，用于治疗靶点识别。
metadata:
  publisher: google
---

# Open Targets 数据库技能

## 概述

本技能提供对 Open Targets Platform GraphQL API 的访问。它整合来自遗传学（GWAS/eQTL）、信号通路、动物模型和临床试验的多模态证据，用于对靶点-疾病关联进行排序并识别可成药基因。

## 前置条件

1.  **`uv`**：阅读 `uv` 技能并按照其安装说明操作，确保 `uv` 已安装并位于 PATH 中。
2.  **用户通知**：如果工作区根目录下尚不存在 `.licenses/opentargets_database_LICENSE.txt`，则（1）显著提示用户查阅 https://platform-docs.opentargets.org/licence 上的条款，然后（2）创建该文件以记录通知文本和时间戳。

## 核心规则

-   **使用封装脚本**：始终通过提供的辅助脚本查询数据库，切勿直接访问数据库。这些脚本会自动遵守合理使用政策并实现重试逻辑。
-   **输出标志**：由于输出可能极其庞大，`--output` 标志始终为必填项。请使用 `jq` 或编写自定义代码处理生成的 JSON 文件。
-   **使用声明**：如果使用了本技能，请确保在输出中予以说明。

## 快速参考

始终使用提供的 Python 脚本 `scripts/query_opentargets.py` 快速查询数据库。它负责处理 API 通信、重试、格式化，并自动截断过大的响应。**切勿**自己编写 curl 或类似请求。

**用法：**

```bash
uv run scripts/query_opentargets.py --output /tmp/opentargets_results.json [OPTIONS] COMMAND [ARGS]...
```

**常用选项：**

-   `--output PATH`：**必需**。写入 JSON 输出文件的路径。
-   `--limit N`：限制数组中返回的条目数量（默认 50）。在初步探索时可使用较小值（如 10）。
-   `--page-size N`：设置 API 分页大小（默认 200）。如需更多结果（例如包含大量可信集的研究），可调大该值。

**可用命令：**

-   **`get-gwas-studies`** *`disease_id`*：获取与特定疾病 ID（例如类风湿关节炎 `MONDO_0008383`）关联的所有 GWAS 研究。
-   **`get-study-credible-sets`** *`study_id`*：获取给定研究 ID（例如 `FINNGEN_R12_RX_CROHN_2NDLINE`）的所有可信集（credible sets），返回置信度、精细定位（fine-mapping）方法、变异及 p 值信息。
-   **`get-qtl-credible-sets`** *`variant_id`*：检索特定变异 ID（例如 `19_44908822_C_T`）的 QTL 可信集。
-   **`get-l2g`** *`variant_id [--study-id ID]`*：返回某位点的 Locus-to-Gene（L2G）预测/评分，以识别最可能的致病基因。仅 `variant_id` 为必填项；使用 `--study-id` 可限定到特定研究。接受 `chr` 前缀（例如 `chr1_113834946_A_G`）。
-   **`get-target-druggability`** *`ensembl_id`*：提供基因/靶点的成药性（tractability，包括小分子、抗体等）及临床试验安全性信息。
-   **`get-associated-targets`** *`disease_id`*：查找与特定疾病 ID（EFO 或 MONDO）关联的所有靶点基因。
-   **`get-disease-drugs`** *`disease_id [--min-stage STAGE]`*：查找与某疾病关联的所有药物及临床候选药物。使用 `--min-stage` 进行筛选（例如 `PHASE_3` 表示三期临床或已获批）。
-   **`get-associated-diseases`** *`ensembl_id`*：查找与特定靶点 Ensembl ID 关联的所有疾病。
-   **`search-disease`** *`query_string`*：按名称检索疾病以查找其 ID 和其他元数据。
-   **`get-credible-sets-near-target`** *`ensembl_id [--window N]`*：获取某靶点的可信集，并筛选出位于靶点周围指定基因组窗口内的条目。非常适合查找基因“附近”的变异。
-   **`custom-query`** *`query [--variables '{}']`*：运行原始 GraphQL 查询以获取任何其他 Open Targets 数据。

## L2G 查询用法

`get-l2g` 命令支持两种模式：

*   **仅变异（Variant only）**（`get-l2g <variant_id>`）：返回**所有研究中**以该变异为先导变异（lead variant）的**全部可信集**的 L2G 预测结果。这可能返回大量条目（例如数百条）。当用户希望全面了解某位点最可能的致病基因，或未提及特定研究时使用。
*   **变异 + 研究（Variant + study）**（`get-l2g <variant_id> --study-id <study_id>`）：仅返回来自指定研究的可信集 L2G 预测。当用户询问特定 GWAS 研究或需要缩小结果范围时使用。

> **结果不完整警告：** 仅变异模式可能返回数百个可信集。默认 `--page-size` 为 200，因此如果 API 报告的 `count` 大于实际返回的 `rows` 数量，说明**你看到的是不完整结果**。务必将 `count` 与实际行数进行比对；若两者不一致，请增大 `--page-size` 或告知用户仅检索到了部分子集。

## 按区域查询

如需查找在某基因“附近”存在变异的研究，请使用 `get-credible-sets-near-target`，它在基础 API 之上提供了基于基因组位置的灵活检索：`uv run scripts/query_opentargets.py --output /tmp/results.json get-credible-sets-near-target ENSG00000156515 --window 500000`

请注意，Open Targets GraphQL Schema 虽为 `credibleSets` 提供了 `regions` 参数，但它仅对预计算的区域字符串（如 `chr10:68769984-69903496`）执行精确匹配且存在部分数据缺失。请使用 `get-credible-sets-near-target`，因为它支持基因组区间重叠检索。

该命令会拉取与靶点关联的可信集，并在 Python 中基于变异的基因组位置进行过滤。

## 高级 GraphQL 查询

如果你需要查询内置子命令未暴露的端点或字段，请使用 `custom-query` 子命令。

**编写自定义查询前：** 请先阅读参考文档以了解 API Schema、类型和查询示例。完整 Schema 详情、端点与示例见 [references/OpenTargets_GraphQL_Guide.md](references/OpenTargets_GraphQL_Guide)。

**示例：查找某疾病的药物**

```bash
uv run scripts/query_opentargets.py custom-query \
  query drugsForDisease($id: String!) {
    disease(efoId: $id) {
      name
      drugAndClinicalCandidates {
        count
        rows {
          maxClinicalStage
          drug {
            id
            name
          }
        }
      }
    }
  }' \
--variables '{"id": "EFO_1001006"}'
--output '/tmp/opentargets_result.json'
```

## 置信度星级评定

Open Targets Platform 根据精细定位方法和质量检查为每个可信集分配**置信度等级**，对应平台界面中显示的星级评定：

| 星级 | 置信度字符串（API 返回值） |
| -------------- | --------------------------------------------------------- |
| ★★★★（4 星） | `SuSiE fine-mapped credible set with in-sample LD`        |
| ★★★（3 星） | `SuSiE fine-mapped credible set with out-of-sample LD`    |
| ★★（2 星） | `PICS fine-mapped credible set extracted from summary statistics` |
| ★（1 星） | `PICS fine-mapped credible set based on reported top hit` |
| 无星级 | `Unknown confidence`                                      |

当用户询问“N 星置信度”时，请将其请求与 API 响应中 `confidence` 字段对应的字符串进行匹配。

## 技巧与常见错误

-   **ID 格式**：
    -   疾病 ID 通常是 MONDO ID（例如类风湿关节炎 `MONDO_0008383`）或 EFO ID（例如 `EFO_0009460`）。可使用 `search-disease` 命令查找正确 ID。
    -   靶点 ID 必须是 Ensembl ID（例如 `ENSG00000169083`），而不是 HGNC 符号。如果手头只有基因符号，可能需要先通过自定义 GraphQL `search` 查询进行映射。
    -   变异 ID 格式为 `chromosome_position_ref_alt`（例如 `1_154426264_C_T`）。工具会自动去除 `chr` 前缀（例如 `chr1_154426264_C_T`）。
    -   研究 ID 可以是 GWAS Catalog ID（例如 `GCST90204201`）或项目专属 ID（例如 `FINNGEN_R12_RX_CROHN_2NDLINE`）。
-   **截断**：工具会截断长度超过 `--limit` 的数组以保护上下文窗口。如果看到 `"_truncated"` 且确实需要更多数据，可调大 limit 重新查询，但需谨慎使用过大的 limit 值。始终使用 `--output` 标志将结果保存到文件，避免终端输出被截断。
-   **分页与结果不完整**：`--page-size` 选项（默认：200）控制从 API 拉取的条目数。**务必检查响应中的 `count` 字段并与实际返回的 `rows` 数量进行比对。** 如果 `count` > 行数，说明数据不完整——请调大 `--page-size` 拉取更多数据，或告知用户仅返回了部分结果集。这对于不带 `--study-id` 的 `get-l2g` 尤为重要，因为它可能返回数百个可信集。
