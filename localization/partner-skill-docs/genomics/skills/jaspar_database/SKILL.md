---
name: jaspar-database
description: >
    查询 JASPAR 数据库以获取转录因子（TF）结合谱。适用于获取特定 TF 的位置频率矩阵（PFM）或位置权重矩阵（PWM）、将基因符号解析为 JASPAR Matrix ID，或获取 TF 元数据。支持多种输出格式（MEME、TRANSFAC、PFM、JASPAR、YAML）。
metadata:
  publisher: google
---

# JASPAR 技能

JASPAR 是权威的开放获取转录因子（TF）结合谱数据库，以位置频率矩阵（Position Frequency Matrices，PFM）的形式存储结合特征。

使用本技能将抽象序列基序或基因组区域映射到具体的生物学调控因子（例如“有哪些转录因子结合在这里？”或“CTCF 的结合基序是什么？”）。

## 前置条件

1.  **`uv`**：阅读 `uv` 技能并按照其安装说明操作，确保 `uv` 已安装并位于 PATH 中。
2.  **用户通知**：如果工作区根目录下尚不存在 `.licenses/jaspar_database_LICENSE.txt`，则（1）显著提示用户查阅 https://jaspar.elixir.no/ 和 https://jaspar.elixir.no/api/ 上的条款，然后（2）创建该文件以记录通知文本和时间戳。

## 核心规则

**关键**：你**必须**遵守 JASPAR API 使用条款，遵循以下规则：

-   **使用封装脚本**：始终通过提供的辅助脚本查询数据库，切勿直接访问数据库。这些脚本会自动平滑执行所需的速率限制。
-   **单次 API 最大窗口限制**：单次 API 查询的基因组窗口**不得超过** 100,000 bp（100kb）。当查询更大区域时，`jaspar_api.py` 脚本会自动为你分块请求以规避该限制。
-   **有效 Matrix ID**：`get_tf_motif`、`get_tf_metadata` 和 `get_tf_pwm` 均要求传入稳定的 JASPAR Matrix ID（例如 `MA0488.2`）。如果用户提供的是基因符号（例如 `JUN`），必须先使用 `resolve_tf_id` 进行解析。
-   **必须提供物种分类号（Taxonomy）**：解析 ID 时需要传入 `tax_id` 以限定物种检索范围。常见 ID：人类=9606，小鼠=10090。
-   **使用声明**：如果使用了本技能，请确保在输出中予以说明。

## 实用脚本

通过内置 Python 脚本运行所有命令：

### 1. 将 TF 解析为 Matrix ID

将转录因子名称映射为稳定的 Matrix ID。若仅提供了基因名称，在获取基序前必须先执行此步骤。

```bash
uv run scripts/jaspar_api.py resolve_tf_id --name "JUN" --tax-id 9606
```

### 2. 获取 TF 基序（PFM）

检索特定转录因子的原始位置频率矩阵。支持 `--format` 标志。

```bash
uv run scripts/jaspar_api.py get_tf_motif --matrix-id "MA0488.2"
uv run scripts/jaspar_api.py get_tf_motif --matrix-id "MA0488.2" --format meme
```

### 3. 获取 TF 元数据

检索转录因子的类别、家族以及指向外部数据库（如 UniProt）的链接。支持 `--format` 标志。

```bash
uv run scripts/jaspar_api.py get_tf_metadata --matrix-id "MA0488.2"
uv run scripts/jaspar_api.py get_tf_metadata --matrix-id "MA0488.2" --format yaml
```

### 4. 计算 PWM（位置权重矩阵）

拉取指定矩阵的 PFM 并将其转换为对数几率评分（log-odds scores，即 PWM）。

```bash
uv run scripts/jaspar_api.py get_tf_pwm --matrix-id "MA0488.2"
uv run scripts/jaspar_api.py get_tf_pwm --matrix-id "MA0488.2" --pseudocount 0.1
```

### 5. 根据蛋白质序列推断矩阵

根据原始转录因子蛋白质序列推断潜在的 JASPAR 矩阵谱。

```bash
uv run scripts/jaspar_api.py infer_from_sequence --sequence "QAQLLPSHHVG"
```

### 6. 获取 TF 柔性模型（TFFM）

检索 JASPAR TF 柔性模型（TF Flexible Model）的元数据。（注意：JASPAR TFFM 端点偶尔会出现 500 Internal Server 错误）。

```bash
uv run scripts/jaspar_api.py get_tffm --tffm-id "TFFM0001.1"
```

### 输出格式

`get_tf_motif` 和 `get_tf_metadata` 命令支持可选的 `--format` 标志。支持的格式包括：`json`（默认）、`jsonp`、`jaspar`、`meme`、`transfac`、`pfm`、`yaml`。

## 反模式

*   **切勿**直接向 `get_tf_motif` 传入基因符号（例如 `JUN`），必须传入 `MA...` 格式的 Matrix ID。
*   **切勿**在解析 TF 名称时遗漏 `--tax-id`。
*   **切勿**使用本技能判断组织特异性的表观遗传可及性（JASPAR 反映的是*潜在*结合能力，而非*实际*组织表达语境）。
*   **切勿**使用本技能模拟特定蛋白质突变对结合能力的影响。
