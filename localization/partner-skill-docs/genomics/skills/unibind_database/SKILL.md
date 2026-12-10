---
name: unibind-database
description: >-
  查询 UniBind 数据库以获取经实验验证的转录因子（TF）结合位点。适用于检索直接 TF-DNA 相互作用数据集、下载结合位点坐标（BED/FASTA）进行本地分析，或按物种、细胞系或 TF 名称列出可用数据集。不适用于查询特定区间、坐标位置、基因、基序模型或表达数据。
metadata:
  publisher: google
---

# UniBind 数据库技能

UniBind 是一个涵盖 9 个物种的直接 TF–DNA 相互作用数据库，通过 DAMO 框架将 ChIP-seq 峰与 JASPAR 转录因子结合谱相结合。

## 前置条件

1.  **`uv`**：阅读 `uv` 技能并按照其安装说明操作，确保 `uv` 已安装并位于 PATH 中。
2.  **用户通知**：如果工作区根目录下尚不存在 `.licenses/unibind_database_LICENSE.txt`，则（1）显著提示用户查阅 https://unibind.uio.no/ 和 https://unibind.uio.no/api/overview 上的条款，然后（2）创建该文件以记录通知文本和时间戳。

## 快速开始

查询命令默认将 JSON 打印到 stdout。大多数输出较小，可直接阅读。对于大型输出（`list_cell_lines`、`list_tfs`），请通过管道传给 `jq` 仅提取所需字段。

```bash
uv run <SKILL DIR>/scripts/unibind_api.py list_species
```

`download_tfbs` 命令则会将 BED/FASTA 文件写入 `--output-dir`。如有需要，你也可以在任何查询命令上选用 `--output <path>` 将结果保存到文件。

## 核心规则

-   **使用封装脚本**：始终通过提供的辅助脚本查询数据库，切勿直接访问数据库。这些脚本会自动平滑执行所需的速率限制。
-   **输出方式**：查询命令默认将 JSON 打印到 stdout，大多数响应较紧凑，可直接阅读。
-   **大型结果**：`list_cell_lines` 和 `list_tfs` 会产生庞大输出。请将其通过管道传给 `jq` 提取特定字段，切勿将完整输出读入上下文。
-   **保存到文件**：当稍后需要引用数据，或需使用 `jq` 处理超大型结果时，使用 `--output <path>`。
-   **分页**：使用 `--page` 和 `--page-size`（最大 1000）对大型结果集进行分块获取。
-   **排序**：在任意列表命令上使用 `--order field_name`（前缀 `-` 表示降序）。
-   **使用声明**：如果使用了本技能，请确保在输出中予以说明。

## 实用脚本

*请将 `<SKILL DIR>` 替换为本技能目录的绝对路径。*

### 1. 列出物种

```bash
uv run <SKILL DIR>/scripts/unibind_api.py list_species
```

### 2. 列出集合（Collections）

```bash
uv run <SKILL DIR>/scripts/unibind_api.py list_collections
```

### 3. 列出细胞系与 TF（大型输出 —— 使用 `jp`）

这些命令返回庞大的数据集。请使用 `uvx --from jmespath jp` 仅提取所需字段。

```bash
uv run <SKILL DIR>/scripts/unibind_api.py list_cell_lines | uvx --from jmespath jp "results[].name"
uv run <SKILL DIR>/scripts/unibind_api.py list_tfs | uvx --from jmespath jp "results[].tf_name"
```

### 4. 列出并筛选数据集（以及特定谱数据集）

使用以下参数筛选数据集：

-   `--species`（例如 `"Homo sapiens"`）
-   `--tf-name`（例如 `"CTCF"`）
-   `--cell-line`（例如 `"mESC"`）
-   `--collection`（例如 Permissive、Robust）
-   `--search`（检索词）
-   `--biological-condition`（生物学条件或来源）
-   `--data-source`（数据来源，例如 `"ENCODE"`）
-   `--has-pvalue`（`"true"` 或 `"false"`）
-   `--identifier`（例如 `"GSE60130"`）
-   `--jaspar-id`（JASPAR 数据库谱矩阵 ID）
-   `--model`（预测模型）
-   `--summary`（摘要筛选器）
-   `--threshold-pvalue`（p 值阈值）

标准数据集查询使用 `list_datasets`，特定结合谱查询使用 `list_specific_datasets`。

```bash
uv run <SKILL DIR>/scripts/unibind_api.py list_datasets --species "Homo sapiens" --tf-name "CTCF" --data-source "ENCODE"
uv run <SKILL DIR>/scripts/unibind_api.py list_specific_datasets --species "Mus musculus" --cell-line "mESC"
```

### 5. 获取数据集详情

```bash
uv run <SKILL DIR>/scripts/unibind_api.py get_dataset "EXP047889.HMLE-Twist-ER_breast_cancer.SMAD3"
```

### 6. 下载 TFBS 文件（BED / FASTA）

将某个数据集的全部 TFBS 文件下载到本地目录。使用 `--format bed`（默认）或 `--format fasta`。

```bash
uv run <SKILL DIR>/scripts/unibind_api.py download_tfbs "EXP047889.HMLE-Twist-ER_breast_cancer.SMAD3" --output-dir /tmp/tfbs --format bed
```

## 反模式

-   **切勿**尝试使用 UniBind API 查询特定的基因组区间、坐标位置或基因。
-   **切勿**猜测或凭空捏造基因组坐标。如果要拉取本地 BED 轨道进行离线 bedtools 交集分析，务必使用 `ensembl-database` 进行外部核验。
-   **切勿**用于获取基序模型（PFM），请改用 **jaspar-database** 技能。
-   **切勿**用于获取基因表达数据，UniBind 仅存储结合事件。
-   **切勿**仅凭数据集列表推断组织特异性表达。
-   **切勿**使用 `cat` 将大型 JSON 输出文件读入上下文。输出体积过大，请使用 `jq` 或自定义代码解析输出文件。
