---
name: encode-ccres-database
description: >
    通过 SCREEN GraphQL API 查询 ENCODE 顺式调控元件注册库（cCREs），或向 ENCODE Portal REST API 发起自定义查询以获取实验与文件（如 ChIP-seq 峰等）。适用于查询人类细胞类型中的调控注释或原始实验数据。
metadata:
  publisher: google
---

# ENCODE 数据库技能

本技能支持通过 SCREEN GraphQL API 查询 ENCODE cCREs（候选顺式调控元件，candidate cis-Regulatory Elements）注册库，通过分析生化特征（DNase、H3K4me3、H3K27ac、CTCF）帮助识别功能性非编码 DNA 元件（如启动子、增强子和绝缘子）。

## 前置条件

1.  **`uv`**：阅读 `uv` 技能并按照其安装说明操作，确保 `uv` 已安装并位于 PATH 中。
2.  **用户通知**：如果工作区根目录下尚不存在 `.licenses/encode_ccres_database_LICENSE.txt`，则（1）显著提示用户查阅 https://www.encodeproject.org/help/rest-api/ 上的条款，然后（2）创建该文件以记录通知文本和时间戳。

## 核心规则

-   **使用封装脚本**：始终通过提供的辅助脚本查询数据库，切勿直接访问数据库。这些脚本会自动平滑执行所需的速率限制。
-   **解析输出**：切勿使用 `cat` 将整个 JSON 输出文件读入上下文，因为它可能非常庞大。你**必须**使用 `jq` 高效解析并提取相关字段。
-   **使用声明**：如果使用了本技能，请确保在输出中予以说明。

### 快速开始

```bash
# Search cCREs by coordinates
uv run scripts/screen_api.py search --chromosome chr11 \
  --start 5205263 --end 5207263 \
  --output /tmp/search.json

# Get details for a specific cCRE
uv run scripts/screen_api.py details EH38E2941922 \
  --output /tmp/details.json
```

所有子命令都会将 JSON 写入磁盘。请始终将输出保存在临时目录（如 `/tmp/`）中。

### 识别高置信度（"Type A"）生物样本

ENCODE 中的生物样本通常按数据完整度分类。**"Type A"**（即高置信度）生物样本指同时具备全部四项核心表观遗传标记实验数据的样本：**DNase、H3K4me3、H3K27ac 和 CTCF**。

`biosamples` 和 `details` 命令会自动为每个生物样本补充一个 `is_type_a` 布尔标志。

**示例：查找高置信度细胞类型**

```bash
uv run scripts/screen_api.py biosamples --output /tmp/biosamples.json
# Use jq to filter for Type A biosamples
jq '.data.ccREBiosampleQuery.biosamples[] | select(.is_type_a == true) | .displayname' /tmp/biosamples.json
```

### 解析输出（关键）

**切勿使用 `cat` 将整个 JSON 输出文件读入上下文，因为它可能极其庞大。** 相反，你**必须**使用 `jq` 从脚本保存的 JSON 文件中高效解析并提取相关字段。如果系统未安装 `jq`，请编写自定义 Python 过滤代码（例如 `python3 -c "import json..."`）来提取所需数据。

如需了解每个命令返回的完整 JSON 结构参考（以便知道应使用 `jq` 查询哪些字段），请阅读 `references/json_output_structure.md`。

### 可用命令

-   `search`：按坐标、登录号或表观遗传信号检索 cCREs。

    ```bash
    uv run scripts/screen_api.py search \
        --chromosome chr11 --start 5205263 --end 5207263 \
        --output /tmp/search.json
    ```

-   `nearby-genes`：查找给定 cCRE 登录号的邻近基因。

    ```bash
    uv run scripts/screen_api.py nearby-genes \
        EH38E1516972 --output /tmp/nearby.json
    ```

-   `details`：获取特定 cCRE 的详细信息及各生物样本特异性的最大 Z-score。

    ```bash
    uv run scripts/screen_api.py details EH38E2941922 \
        --output /tmp/details.json
    ```

-   `biosamples`：获取指定参考组装版本的生物样本元数据。

    ```bash
    uv run scripts/screen_api.py biosamples \
        --output /tmp/biosamples.json
    ```

-   `orthologs`：获取另一参考组装版本中的直系同源 cCREs。

    ```bash
    uv run scripts/screen_api.py orthologs EH38E2941922 \
        --output /tmp/orthologs.json
    ```

-   `linked-genes`：通过 HiC 或 eQTL 等方法查找关联基因。

    ```bash
    uv run scripts/screen_api.py linked-genes \
        EH38E1516972 --output /tmp/linked.json
    ```

-   `gene-expression`：获取指定基因在所有生物样本中的基因表达量（TPM）。内部会将基因符号解析为 Ensembl 基因 ID，再查询各生物样本的 RNA-seq 定量结果。

    ```bash
    uv run scripts/screen_api.py gene-expression GAPDH \
        --output /tmp/gene_expr.json
    ```

-   `entex`：获取某个 cCRE 或基因组区域的 ENTEx 数据。

    ```bash
    uv run scripts/screen_api.py entex \
        --accession EH38E1310345 \
        --output /tmp/entex.json
    ```

    ```bash
    uv run scripts/screen_api.py entex \
        --region chr1:1000068:1000409 \
        --output /tmp/entex.json
    ```

-   `gwas`：查询全基因组关联研究（GWAS）、SNP 或富集数据。

    ```bash
    uv run scripts/screen_api.py gwas studies \
        --output /tmp/gwas.json
    ```

    ```bash
    uv run scripts/screen_api.py gwas snps --study \
        Ahola-Olli_AV-27989323-Eotaxin_levels \
        --output /tmp/gwas_snps.json
    ```

对于大多数命令，你可以传入 `--assembly mm10` 或 `--assembly grch38` 标志以显式请求特定的参考组装版本。默认情况下，脚本以 `grch38` 为目标，但如果未找到结果或查询失败，会自动回退至 `mm10`。

## ENCODE Portal REST API（直接访问）

如需访问原始实验、ChIP-seq 峰，或 SCREEN 中未以 cCREs 形式呈现的其他数据集，请使用 `scripts/encode_portal_api.py` 脚本。它支持向 ENCODE Portal REST API 发起自定义查询。

### 用法

```bash
uv run scripts/encode_portal_api.py search "type=Experiment&target.label=ZNF549" --output /tmp/znf549_experiments.json
```

### 数据分析提示

分析从 ENCODE 下载的 `.bed` 或 `.bigBed` 文件时，强烈建议使用标准生物信息学工具查找重叠区域（例如基因启动子与峰之间的重叠）：

-   **`bedtools`**：用于对基因组区间执行快速数学集合运算。
-   **`bigBedToBed`**：用于将二进制 BigBed 文件转换为可读的 BED 格式。
-   **`pybedtools`**：`bedtools` 的 Python 封装库。

如果这些工具未预装，请编写自定义逻辑。

## 自定义查询（SCREEN GraphQL）

如果你需要发起脚本不支持的复杂 GraphQL 查询，请阅读 `references/graphql_schema.md` 以查阅 SCREEN GraphQL API 中的可用查询、参数和返回字段。
