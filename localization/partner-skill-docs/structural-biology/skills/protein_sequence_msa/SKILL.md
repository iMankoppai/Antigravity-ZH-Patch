---
name: protein-sequence-msa
description: >
  使用 EBI Clustal Omega 对蛋白质执行多序列比对（MSA）。适用于需要比对多条序列以评估相似性、
  结构域保守性或关键残基保守性的场景。最多支持 4000 条序列，文件大小上限 4 MB。
  请勿用于数据库同源蛋白检索（请用 MMseqs2、BLAST）、非蛋白序列（DNA、RNA）比对、
  结构比对（请用 Foldseek、PyMOL），或仅有单条序列的场景。
metadata:
  publisher: google
---

## 前置条件

1.  **`uv`**：阅读 `uv` 技能并按照其安装配置说明操作，确保 `uv` 已安装并位于 PATH 中。
2.  **用户告知**：如果工作区根目录中尚不存在 `.licenses/protein_sequence_msa_LICENSE.txt`，则（1）醒目地提醒用户查阅 https://www.ebi.ac.uk/jdispatcher/msa/clustalo 与 https://www.ebi.ac.uk/about/terms-of-use/ 上的使用条款，随后（2）创建该文件以记录告知文本与时间戳。
3.  **`.env` 文件**：确保用户主目录中存在 `.env` 文件；若不存在则创建一个。
4.  **`USER_EMAIL`**：封装脚本需要该凭据以进行 Clustal Omega 任务追踪（EBI 推荐配置）。如果本技能与用户请求相关，你**必须**使用 `credentials` 技能中的安全凭据协议检查并提示配置该凭据。

## 核心规则

-   **使用封装脚本**：务必通过 `scripts/msa_align.py` 执行比对，而不要自行编写 curl 或自定义 Python 请求。该脚本会自动执行速率限制以遵守 EBI 的使用条款。
-   **使用说明**：如果使用了本技能，务必在最终输出中予以说明。
*   **始终声明所用方法：** 每份报告都必须明确指出该比对是使用 **EBI Clustal Omega** 完成的。
-   **杜绝臆造**：切勿编造比对结果或保守性指标，仅报告比对文件中实际存在的内容。

## 目标

接收包含多条 FASTA 格式蛋白质序列的文件，通过 EBI Clustal Omega API 执行多序列比对，将生成的比对结果保存在本地以供后续程序分析，并围绕用户的具体研究目标（例如评估相似性、识别保守结构域或分析关键残基）解读结果。

## 操作步骤

1.  **准备输入文件：** 输入必须是包含两条及以上 FASTA 格式蛋白质序列的纯文本文件。每条序列的标题行必须以 `>` 符号开头。示例：

    ```
    >Sequence_1_Name
    MQIFVKTLTGKTITLEVEPSDTIENVKAKIQDKEGIPPDQ
    QRLIFAGKQLEDGRTLSDYNIQKESTLHLVLRLRGG
    >Sequence_2_Name
    MQIFVKTLTGKTITLEVEPSDTIENVKAKIQDKEGIPPDQ
    QRLIFAGKQLEDGRTLSDYNIQKESTLHLVLRLRGG
    ```

2.  **执行比对：** 运行比对脚本：

    ```bash
    uv run scripts/msa_align.py <INPUT_FASTA> -o <OUTPUT_FILE>
    ```

    务必通过 `-o` 或 `--output` 指定输出文件。

3.  **解读与汇报结果：** 结合研究目标选择合适的指标与特征映射策略，对 Clustal Omega 比对结果进行分析。注意，尽管 Clustal Omega 生成的是全局比对（Global Alignment），但仍可从中提取两两比对指标以评估集合中特定序列间的关系：

    *   **一致性指标选项：** 分母的选取决定了插入/缺失（空位，gap）如何影响最终百分比。请依据生物学语境选择最合适的计算口径：
        *   **两两序列——序列覆盖度（Pairwise - Sequence Coverage）：** `(Identical Residue Matches) / (Length of Shorter Sequence)`。适用于判断某个特定结构域或片段是否完整保留在较长蛋白质中。该指标忽略较长序列中的空位，仅聚焦较短序列的“内容”。
        *   **两两序列——全局一致性（Pairwise - Global Identity）：** `(Identical Residue Matches) / (Total Alignment Columns)`。适用于比较预期长度相近的全长序列。这是最保守的指标，会对 MSA 中任意序列引入的所有空位（indel）进行惩罚。
        *   **两两序列——重叠区一致性（Pairwise - Overlap Identity）：** `(Identical Residue Matches) / (Total Alignment Columns - Terminal Gaps)`。适用于将片段与全长蛋白比对，或序列两端存在较长未比对“尾端”的场景。该指标仅关注序列实际物理重叠区域的相似性。
        *   **多序列——保守指数（Multisequence - Conservation Index）：** `(Fully Conserved Columns) / (Total Alignment Columns)`。用于量化在整个比对集合中 100% 完全一致的残基比例，有助于识别蛋白质家族的核心进化特征。
    *   **特征映射：** 借助特定序列的已知生物学数据使分析有据可依：
        *   **知识收集：** 从用户输入或外部工具中整理已知的相关位点或区域（例如催化残基、结合基序）。
        *   **坐标投影：** 将这些特征映射到比对结果中对应的列索引（Column Indices）。
        *   **定向探讨：** 基于这些列展开评估：
            *   **局部保守性：** 分析已知功能残基在整个序列集合中是否严格不变。
            *   **区域专项指标：** 专门在映射的功能区域内计算一致性/相似性，而非笼统计算全长。
            *   **目标支撑：** 讨论这些发现如何服务于研究目标，例如利用保守性佐证功能预测，或利用分化现象否决功能假设。

## 参考资料

-   多序列比对服务：https://www.ebi.ac.uk/jdispatcher/msa/clustalo
