---
name: alphagenome-single-variant-analysis
description: >
  使用 AlphaGenome API 分析遗传变异对基因表达（RNA-seq）、染色质可及性（DNASE）、组蛋白修饰（ChIP）与转录因子的影响。当用户询问非编码区变异效应、致病性、临床意义、疾病关联、功能影响、基因表达变化、剪接破坏，或启动子与增强子中的调控效应时使用。也适用于将生物学名词解析为组织/细胞类型本体（UBERON/CL），或分析 chr:pos:ref>alt 格式的变异。
metadata:
  publisher: google
---

# 使用 AlphaGenome 进行变异分析

## 前置条件

1.  **`uv`**：阅读 `uv` 技能并按照其安装说明操作，确保 `uv` 已安装并位于 PATH 中。
2.  **用户通知**：如果工作区根目录下尚不存在 `.licenses/alphagenome_single_variant_analysis_LICENSE.txt`，则（1）显著提示用户查阅 https://deepmind.google.com/science/alphagenome/ 上的条款，然后（2）创建该文件以记录通知文本和时间戳。
3.  **`.env` 文件**：确保你的主目录中存在 `.env` 文件。如果不存在，请创建一个。
4.  **`ALPHAGENOME_API_KEY`**：本技能需要 API 密钥才能运行。

    你可以在 https://deepmind.google.com/science/alphagenome/ 注册获取密钥。如果本技能与用户请求相关，你**必须**使用 `credentials` 技能中的安全凭据协议检查并请求此密钥。
5.  **`ALPHAGENOME_GTF_PATH`（可选）**：通过指向本地 GTF feather 文件副本来加速基因/转录本查询，而无需从 GCS 下载：

    ```bash
    echo "ALPHAGENOME_GTF_PATH=/path/to/local/gencode.v46.annotation.gtf.gz.feather" >> ~/.env
    ```

## 核心规则

-   **切勿直接运行 `python3` 或 `python3 -c`。** 系统自带的 Python 不一定安装了 pandas、numpy 等关键依赖。**始终**使用 `uv run` 执行所有 Python 代码——包括脚本、临时分析文件和单行命令。请勿尝试 `pip install` 或手动创建新的虚拟环境——`uv` 会自动管理隔离环境。
-   **仅限离线查询**：切勿使用外部 API（如 MyGene.info、Ensembl REST）查询基因/转录本。请使用 `lookup_gene_info.py` 配合本地 GTF。如果运行失败，请修复环境或路径，切勿改用外部 API。
-   **必须配置 API 密钥**：运行任何脚本前必须先设置 `ALPHAGENOME_API_KEY`。
-   **使用声明**：如果使用了本技能，请确保在输出中予以说明。
-   **报告格式**：生成分析报告时始终使用 `docs/report-templates.md` 中的模板，并确保包含来自发现扫描（discovery scan）的 Top 命中结果表。

## 环境配置与故障排查

### Python 环境

所有脚本必须通过 `uv run` 执行，由 `uv` 自动管理带有正确依赖的隔离虚拟环境。

```bash
uv run <script_name> [args...]
```

对于临时脚本（例如保存到临时文件的内联分析代码），请传入完整路径而非短文件名：

```bash
uv run --project $SKILL_DIR /tmp/my_analysis.py --arg1 val1
```

> [!NOTE] 首次调用会解析并安装依赖（约 10 秒）。后续运行会复用缓存环境并立即启动。缓存位于 `~/.cache/uv/`。

### 常见问题

-   **列名差异**：`tidy_scores` 和元数据通常使用 `gene_name`（而非 `gene_symbol`）和 `output_type`（而非 `modality`）。筛选前务必先检查 `df.columns`。
-   **超长基因**：超过 500kb 的基因（如 `USH2A`）会导致 `whole_gene` 视图出错。请改用 `--view detail` 或手动指定区域窗口。
-   **Sashimi 链参数错误**：`plot_components.Sashimi` **不**直接接受 `strand` 参数。请改为预先筛选输入轨道。
-   **KeyError: 'ontology_curie'**：并非所有轨道都包含 `ontology_curie`。筛选前请先检查 `track.metadata.columns`。
-   **Python 路径错误**：如果出现 `exec: "python": executable file not found`，请确保使用 `uv run` 而不是直接调用 `python`/`python3`。
-   **NotImplementedError（pandas）**："iLocation based boolean indexing on an integer type is not available"。这发生在新版 pandas 中对整数索引 DataFrame 使用布尔掩码配合 `.iloc` 时。**修复方法**：使用 `np.flatnonzero(mask)` 将布尔掩码转换为整数索引。
-   **GTF Feather 大小写敏感**：AlphaGenome GTF Feather 文件使用**首字母大写**的列名（`Feature`、`Start`、`End`、`Strand`），不同于标准 GTF 文件。如遇 KeyError 请务必检查 `df.columns`。
-   **`score_variant` 本体筛选**：`score_variant` **不**接受 `ontology_terms` 参数。你必须检查 `adata.var` 列手动筛选返回的 AnnData 对象。相比之下，`predict_variant` **确实**直接接受 `ontology_terms`。
-   **Sashimi 缩放逻辑**：为确保“外显子跳跃（skipping）”弧线清晰可见，请扩大缩放范围以包含**侧翼外显子**，而不要仅依赖剪接连接重叠范围。
-   **剪接连接评分**：来自 `prediction` 的原始 `Junction` 对象可能只是简单区间。请使用 `junction_data.get_junctions_to_plot(predictions=..., name=...)` 获取包含 `.k`（丰度/评分）属性的对象。
-   **未找到 `uv`**：如果出现 `exec: uv: not found`，请按照[前置条件](#prerequisites)中的安装说明操作。
-   **软件源认证错误（401）**：如果 `uv` 在私有源上出现 401 Unauthorized，请在运行脚本前设置 `UV_INDEX_URL=https://pypi.org/simple`。

## 参考资料

-   [alphagenome-api.md](docs/alphagenome-api.md) — API 参考与代码模式
-   [interpretation-guide.md](docs/interpretation-guide.md) — 解读指南、评分量级规则、ISM 与检查清单。
-   [report-templates.md](docs/report-templates.md) — 完整报告模板
-   [`scripts/visualize_variant_effects.py`](scripts/visualize_variant_effects.py) — 单变异可视化模板（Ref/Alt 对比、剪接分析）。
    -   **剪接缩放策略**：采用**混合方法（Hybrid Approach）**以获得最佳可视效果：
        1.  **基础区间**：变异位点上下游各 +/- 1 个外显子（结构上下文）。
        2.  **连接扩展**：扩展以涵盖任何**显著剪接连接**的完整跨度（例如跨越多外显子的外显子跳跃事件）。
        3.  **锚点保障**：确保*锚定*这些长距离剪接连接的外显子完全可见。*经验教训*：简单的固定窗口（如 2kb）或最近外显子逻辑在跳跃事件中经常失效。务必依据*观测到的剪接连接数据*来驱动缩放级别。
-   [`examples/splicing/`](docs/examples/splicing/) — 剪接分析示例
-   [`examples/model_limitation_RNU4ATAC/`](docs/examples/model_limitation_RNU4ATAC/) — ncRNA 结构局限性案例研究
-   [`examples/polyadenylation_HBA2/`](docs/examples/polyadenylation_HBA2/) — 3' UTR / 多聚腺苷酸化案例研究
-   [`examples/regulatory/`](docs/examples/regulatory/) — 调控变异示例
-   [`examples/negative_result_GATA4/`](docs/examples/negative_result_GATA4/) — 阴性结果（数学伪影）
-   [`examples/negative_result_TGFB3/`](docs/examples/negative_result_TGFB3/) — 阴性结果（代理信号）
-   [`scripts/lookup_gene_info.py`](scripts/lookup_gene_info.py) — 基因与转录本查询
-   [`scripts/resolve_ontology_terms.py`](scripts/resolve_ontology_terms.py) — 本体术语解析（UBERON/CL ID）

--------------------------------------------------------------------------------

## 代码模式

### 广谱发现扫描（Broad Discovery Scan）

仅使用**差异评分器（differential scorers）**运行 `score_variant`，以发现意料之外的组织效应。

```python
from alphagenome.models import dna_client
from alphagenome.models import variant_scorers
from alphagenome.data import genome
import os
import pandas as pd
import dotenv

# Load environment variables from ~/.env
dotenv.load_dotenv(os.path.expanduser('~/.env'))

# Setup API Key and Client
dna_model = dna_client.create(api_key=os.environ.get('ALPHAGENOME_API_KEY'),
                              address='dns:///gdmscience.googleapis.com:443')

# Define Variant (example)
variant_str = "chr2:1234:A>C"
chrom, pos_str, ref_alt = variant_str.split(':')
ref, alt = ref_alt.split('>')
pos = int(pos_str)

# Use supported sequence length (e.g., 2**20 for optimal performance)
SEQ_LENGTH = 2**20
interval = genome.Interval(chrom, pos - SEQ_LENGTH // 2, pos + SEQ_LENGTH // 2)
variant = genome.Variant(chrom, pos, ref, alt)

scorers = [
    variant_scorers.RECOMMENDED_VARIANT_SCORERS[m]
    for m in variant_scorers.RECOMMENDED_VARIANT_SCORERS
    if "ACTIVE" not in m and "CAGE" not in m and "PROCAP" not in m
]

print(f"Scoring variant {variant_str}...")
scores_list = dna_model.score_variant(interval=interval, variant=variant, variant_scorers=scorers)

# Process and Display Results
all_dfs = []
for score_adata in scores_list:
    df = variant_scorers.tidy_scores([score_adata], match_gene_strand=True)
    if df is not None:
        all_dfs.append(df)

if all_dfs:
    df = pd.concat(all_dfs)
    significant = df[df['quantile_score'].abs() > 0.995]
    ranked = significant.sort_values('raw_score', key=abs, ascending=False)
    print("Top Significant Hits:")
    print(ranked[['biosample_name', 'gene_name', 'output_type', 'quantile_score', 'raw_score']])
```

### 疾病相关组织的扩展检索

```python
# Define keywords based on disease context
disease_keywords = ["liver", "hepatocyte"]

# Filter for any match
mask = df['biosample_name'].str.contains('|'.join(disease_keywords), case=False, na=False)

relevant_hits = df[mask].sort_values('raw_score', key=abs, ascending=False)
print(f"\n--- Extended Analysis (Keywords: {disease_keywords}) ---")
print(relevant_hits.head(20)[['biosample_name', 'output_type', 'raw_score', 'quantile_score']])
```

## 工作流检查清单

```
Variant Analysis Progress:
- [ ] Step 0: Review Golden Examples (MANDATORY)
- [ ] Step 1: Create Output Folder and Setup
- [ ] Step 2: Parse User Query & Research
- [ ] Step 3: Resolve Tissues & Modalities
- [ ] Step 4: Visualize & Save Plots
- [ ] Step 5: Analyze Predictions (view plots, no code). MANDATORY: Read [interpretation-guide.md](docs/interpretation-guide.md) before interpreting results.
- [ ] Step 6: Write Report, save it as `report.md` (MANDATORY)
- [ ] Step 7: Self-Critique (view `report.md` to verify links & claims)
- [ ] Step 8: Make artifact out of `report.md`
```

--------------------------------------------------------------------------------

## 多变异工作流

如果指定了多个变异，请派发子代理分别执行每个变异的分析，随后将各自的 `report.md` 汇总为一份统一报告。

### 脚本参考

| 脚本 | 用途 |
| --------------------------- | ---------------------------------------------- |
| `lookup_gene_info`          | 基于 GTF 数据进行全面的基因与转录本查询 |
| `resolve_ontology_terms`    | 生物学名词 → UBERON/CL/EFO ID |
| `visualize_variant_effects` | REF/ALT 可视化（表达、调控、剪接） |
| `analyze_ism`               | 计算机模拟诱变（In-Silico Mutagenesis）SeqLogo 生成 |
| `interpret_splicing`        | 定量剪接分析（差值评分、剪接连接） |
| `visualize_genome_tracks`   | 特定区域的基因组轨道可视化 |
