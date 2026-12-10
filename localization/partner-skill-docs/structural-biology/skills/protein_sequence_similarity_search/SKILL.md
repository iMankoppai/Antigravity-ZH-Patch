---
name: protein-sequence-similarity-search
description: >
    使用 MMseqs2（快速，默认）或 BLAST（全面，回退）检索同源蛋白质序列。每当用户提供蛋白质序列
    或 FASTA 文件并要求查找同源物、序列匹配或基于序列相似性推断蛋白质功能时触发；
    当用户希望基于结构相似性推断功能时请勿使用。
metadata:
  publisher: google
---

## 前置条件

1.  **`uv`**：阅读 `uv` 技能并按照其安装配置说明操作，确保 `uv` 已安装并位于 PATH 中。
2.  **用户告知**：如果工作区根目录中尚不存在 `.licenses/protein_sequence_similarity_search_LICENSE.txt`，则（1）醒目地提醒用户查阅 https://www.ebi.ac.uk/jdispatcher/sss/ncbiblast 与 https://colabfold.com 上的使用条款，随后（2）创建该文件以记录告知文本与时间戳。
3.  **`.env` 文件**：确保用户主目录中存在 `.env` 文件；若不存在则创建一个。
4.  **`USER_EMAIL`**（可选但推荐）：EBI 推荐在 BLAST 任务追踪时提供，但未提供时本技能仍可运行。如果本技能与用户请求相关，你**必须**使用 `credentials` 技能中的安全凭据协议检查并提示配置该凭据。

## 目标

接收用户提供的氨基酸序列（或 `.fasta` 文件路径），使用最快的可用方法搜索序列同源物，生成排名靠前命中结果的 Markdown 格式表格，解读关键比对指标，总结推断出的蛋白质功能，并将结果保存在本地以供后续程序化分析。

## 核心规则

-   **严格校验**：使用 BLAST 时，仅限使用下方表格中列出的数据库代码。
-   **杜绝臆造**：如果脚本报错或未返回命中结果，请清晰告知用户，切勿编造序列同源物。
-   **不要手工解析原始输出文件**：切勿自行解析 JSON、a3m 或其他原始输出文件，总结时完全依赖生成的 `.md` 文件。JSON 等输出仅供后续工具使用。
-   **始终声明所用方法**：每份报告都必须明确指出检索使用的是快速的 MMseqs2（ColabFold API）还是较慢的 EBI BLAST 方法。
-   **使用说明**：如果使用了本技能，务必在最终输出中予以说明，明确提及使用了对应的程序（MMSEQS2 或 EBI BLAST）及序列数据库。

## 检索方法选择

根据用户请求选择检索方法：

如果**用户说“快速搜索”或“quick search / fast search”**、**未指定特定方法/进行常规同源搜索**，或者不确定时：使用 `mmseqs2_search.py` 运行 MMseqs2（快速、默认）。

如果 **MMseqs2 失败（退出码 2：RATELIMIT 或 API 错误）**，或者**用户明确要求使用“BLAST”**或**指定的 BLAST 数据库**（例如 `uniprotkb_swissprot`、`pdb`、`uniprotkb_human`）：使用 `uniprot_blast.py` 运行 BLAST。

## 操作步骤

1.  识别用户的查询输入。它可以是原始序列字符串（例如 `"MKVLY..."`），也可以是本地文件路径（例如 `"./data/sequence.fasta"`）。

2.  **确定检索方法**，参考上方规则。

### 路径 A：MMseqs2 检索（默认）

1.  **生成输出文件名：** 根据输入生成具描述性的文件名（例如 `proteinA_mmseqs2.json` 和 `proteinA_mmseqs2.md`）。
2.  执行 MMseqs2 脚本：

    *   **默认：**

    ```
    uv run scripts/mmseqs2_search.py <SEQUENCE_OR_FILE> -o <generated-filename.md> -j <generated-filename.json>
    ```

    *   **包含 mgnify：**

    ```
    uv run scripts/mmseqs2_search.py <SEQUENCE_OR_FILE> -o <generated-filename.md> -j <generated-filename.json> --include-mgnify
    ```

3.  脚本将查询 ColabFold MMseqs2 API 并轮询等待完成，通常较快（2 分钟以内）。

4.  **如果脚本以退出码 2 退出**（API 故障、速率限制），自动回退至 BLAST（下方路径 B），并告知用户：“MMseqs2 检索失败，正在回退至 BLAST。”

5.  **阅读结果：** 打开并阅读生成的 `.md` 文件。

### 路径 B：BLAST 检索（显式指定或回退）

1.  **数据库选择与校验：** 根据用户提示确定最合适的数据库：
    *   查阅下方的**可用 BLAST 数据库**列表。
    *   如果用户指定了分类群（例如“在微生物中查找同源物”），选择对应的 `Database Code`（例如 `uniprotkb_bacteria`）。
    *   如果用户明确要求人工审核的高质量条目，使用 `uniprotkb_swissprot`。
    *   如果未指定特定数据库，不要传入 `--databases`。
    *   **校验：** 确保数据库代码与列表中的条目完全一致。如果用户请求了列表之外的数据库，**切勿继续执行**，并向其提供允许列表。
2.  **生成输出文件名：**（例如 `proteinA_ebi_blast.json` 和 `proteinA_ebi_blast.md`）。
3.  该 API 需要在 `USER_EMAIL` 环境变量中设置用户邮箱以写入请求头。如果本技能与用户请求相关，你**必须**使用 `credentials` 技能中的安全凭据协议检查并提示配置该凭据。
4.  执行 BLAST 脚本：

    *   **默认（uniprotkb）：**

    ```
    uv run scripts/uniprot_blast.py <SEQUENCE_OR_FILE> -o <generated-filename.md> -j <generated-filename.json>
    ```

    *   **自定义数据库：**

    ```
    uv run scripts/uniprot_blast.py <SEQUENCE_OR_FILE> -o <generated-filename.md> -j <generated-filename.json> --databases <db1,db2>
    ```

5.  脚本将查询 EBI BLAST API 并轮询服务器。**注意：** 此过程可能需要长达 15 分钟，请耐心等待。

6.  **阅读结果：** 打开并阅读生成的 `.md` 文件。

### 通用步骤（适用于两种方法）

1.  **解读指标：** 为用户总结前 3 至 5 个序列同源物，使用以下指标评估匹配质量：
    *   **Q-Cov（查询覆盖度）：** 高百分比表示匹配覆盖了查询序列的大部分区域。
    *   **E-value：** 越低的 E-value（例如 `1e-50`）表示统计学意义越显著。
    *   **Seq Identity（序列一致性）：** 提供进化背景（高度保守还是远缘同源物）。
2.  **开展功能分析：**
    *   如果结果表中已包含蛋白质描述，直接分析：汇报排名靠前同源物的具体蛋白名称/功能，并总结所发现功能、结构域或蛋白家族的多样性。
    *   如果结果仅包含 UniProt 登录号而无描述（MMseqs2 常见情况），在总结之前先通过 **uniprot-database** 技能或其他合适方式查询前 3–5 个命中条目的蛋白名称与功能。
3.  告知用户新创建的两个文件（`.json` 和 `.md`）及其存放路径。

## 可用 BLAST 数据库

*   `uniprotkb` – UniProt Knowledgebase（包含 UniProtKB/Swiss-Prot 与 UniProtKB/TrEMBL）：UniProt 知识库（UniProtKB）是汇聚详尽蛋白质注释信息（包括功能、分类与交叉引用）的核心入口，检索 UniProtKB 可获取关于某条序列的“全部已知信息”
*   `uniprotkb_swissprot` – UniProtKB/Swiss-Prot（UniProtKB 的人工注释部分）：UniProt 知识库中经过人工审校的子集
*   `uniprotkb_swissprotsv` – UniProtKB/Swiss-Prot isoforms（UniProtKB/Swiss-Prot 人工注释异构体）：人工审校子集的异构体序列
*   `uniprotkb_reference_proteomes` – UniProtKB Reference Proteomes：UniProtKB 参考蛋白质组的分类子集
*   `uniprotkb_trembl` – UniProtKB/TrEMBL（UniProtKB 的自动注释部分）：源自 ENA Sequence（原 EMBL-Bank）编码序列翻译并经自动化流程注释的子集
*   `uniprotkb_refprotswissprot` – UniProtKB Reference Proteomes plus Swiss-Prot：UniProtKB 参考蛋白质组加 Swiss-Prot
*   `uniprotkb_archaea` – UniProtKB Archaea：UniProt 知识库古菌分类子集
*   `uniprotkb_arthropoda` – UniProtKB Arthropoda：UniProt 知识库节肢动物分类子集
*   `uniprotkb_bacteria` – UniProtKB Bacteria：UniProt 知识库细菌分类子集
*   `uniprotkb_complete_microbial_proteomes` – UniProtKB Complete Microbial Proteomes：UniProt 知识库完整微生物蛋白质组分类子集
*   `uniprotkb_eukaryota` – UniProtKB Eukaryota：UniProt 知识库真核生物分类子集
*   `uniprotkb_fungi` – UniProtKB Fungi：UniProt 知识库真菌分类子集
*   `uniprotkb_human` – UniProtKB Human：UniProt 知识库人类分类子集
*   `uniprotkb_mammals` – UniProtKB Mammals：UniProt 知识库哺乳动物分类子集
*   `uniprotkb_nematoda` – UniProtKB Nematoda：UniProt 知识库线虫分类子集
*   `uniprotkb_rodents` – UniProtKB Rodents：UniProt 知识库啮齿动物分类子集
*   `uniprotkb_vertebrates` – UniProtKB Vertebrates：UniProt 知识库脊椎动物分类子集
*   `uniprotkb_viridiplantae` – UniProtKB Viridiplantae：UniProt 知识库绿色植物分类子集
*   `uniprotkb_viruses` – UniProtKB Viruses：UniProt 知识库病毒分类子集
*   `uniprotkb_enzyme` – UniProtKB Enzyme：UniProt 知识库酶分类子集
*   `uniprotkb_covid19` – UniProtKB COVID-19：UniProt 知识库 COVID-19 子集
*   `uniref100` – UniProt Clusters 100% (UniRef100)：包含 100% 一致序列的 UniProt 参考聚类
*   `uniref90` – UniProt Clusters 90% (UniRef90)：包含 90% 一致序列的 UniProt 参考聚类
*   `uniref50` – UniProt Clusters 50% (UniRef50)：包含 50% 一致序列的 UniProt 参考聚类
*   `pdb` – Protein Structure Sequences（PDBe 蛋白质结构序列）：源自 Brookhaven Protein Data Bank (PDB) 所收录结构的蛋白质序列
