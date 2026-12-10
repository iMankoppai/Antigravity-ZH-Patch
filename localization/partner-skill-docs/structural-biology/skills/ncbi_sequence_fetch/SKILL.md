---
name: ncbi-sequence-fetch
description: >
  使用 E-utilities 从 NCBI 数据库获取蛋白质和核苷酸序列。支持按登录号直接查找、CDS 翻译、
  基因+物种搜索、基因座标签查找、PubMed 关联序列、专利蛋白提取以及物种+长度兜底搜索。
  当需要按登录号、基因名、基因座标签、PubMed ID 或专利号获取生物序列时使用。
metadata:
  publisher: google
---

# NCBI 序列获取

## 前置条件

1.  **`uv`**：阅读 `uv` 技能并按照其安装配置说明操作，确保 `uv` 已安装并位于 PATH 中。
2.  **用户告知**：如果工作区根目录中尚不存在 `.licenses/ncbi_sequence_fetch_LICENSE.txt`，则（1）醒目地提醒用户查阅 https://www.ncbi.nlm.nih.gov/ 与 https://www.ncbi.nlm.nih.gov/home/about/policies/ 上的条款，随后（2）创建该文件以记录告知文本与时间戳。
3.  **`.env` 文件**：确保用户主目录中存在 `.env` 文件；若不存在则创建一个。
4.  **`NCBI_API_KEY`**（可选）：可将 NCBI 请求速率限制从每秒 3 次提升至每秒 10 次。没有密钥本技能也能运行，但如果用户计划执行大量查询或遇到 429 错误，建议配置密钥。可在 https://www.ncbi.nlm.nih.gov/account/settings/ 免费注册获取。如果本技能与用户请求相关，你**必须**使用 `credentials` 技能中的安全凭据协议检查并提示配置此密钥。

## 核心规则

-   **使用封装脚本**：务必通过提供的辅助脚本查询数据库，而不要直接访问数据库。脚本会自动妥善遵循所需的速率限制。
-   **API 密钥支持**：如果用户在环境中提供了 `NCBI_API_KEY`，查询速率上限将自动显著提高。
-   **使用说明**：如果使用了本技能，务必在最终输出中予以说明。

## 概述

封装 NCBI 的 Entrez E-utilities（efetch、esearch、elink、esummary）以获取蛋白质与核苷酸序列。提供 10 个子命令，覆盖各类序列检索工作流：

-   `fetch-protein` —— 按蛋白质登录号直接查询（GenPept、RefSeq）
-   `fetch-nucleotide` —— 按核苷酸登录号直接查询
-   `cds-translate` —— 获取 CDS 并翻译为蛋白质序列（3 种方式）
-   `search` —— 在任意 NCBI 数据库中执行自由文本搜索
-   `elink` —— 沿跨数据库链接追踪（PubMed→Protein 等）
-   `gene-protein` —— 按基因名 + 物种搜索蛋白质
-   `locus-protein` —— 按基因座标签（locus tag）+ 物种搜索蛋白质
-   `pubmed-proteins` —— 查找关联到某篇 PubMed 文献的蛋白质
-   `patent-search` —— 从专利中提取蛋白质序列
-   `organism-length` —— 按物种 + 精确氨基酸长度进行兜底搜索

## 实用脚本

**`scripts/ncbi_fetch.py`** —— 包含多个子命令的单一脚本。

所有子命令均输出结构化 JSON。使用 `--output FILE` 保存到文件，或省略该参数直接输出到 stdout。人类可读的摘要始终打印到 stdout。

### 1. 按登录号获取蛋白质

根据登录号（XP_、NP_、GenPept 等）从 NCBI 获取蛋白质 FASTA。

```bash
uv run scripts/ncbi_fetch.py fetch-protein XP_022033624 -o /tmp/result.json
uv run scripts/ncbi_fetch.py fetch-protein NP_001234567 ABC12345.1
```

### 2. 按登录号获取核苷酸

根据登录号从 NCBI 获取核苷酸 FASTA。

```bash
uv run scripts/ncbi_fetch.py fetch-nucleotide MK034466 -o /tmp/result.json
```

### 3. CDS 翻译

获取 CDS/核苷酸登录号条目并翻译为蛋白质序列，按顺序尝试以下三种方式：1. NCBI 预翻译的 CDS 蛋白（`fasta_cds_aa`）

2. GenBank XML CDS 注释翻译结果 3. 原始核苷酸 → 六阅读框 ORF 查找

```bash
uv run scripts/ncbi_fetch.py cds-translate MK034466 -o /tmp/result.json
uv run scripts/ncbi_fetch.py cds-translate HQ662330 --target-length 1043
```

如果该登录号对应**基因组记录**（而非 mRNA/CDS），工具将报告 `is_genomic: true`，此时你可转而采用基于同源性的方法。

### 4. 搜索任意数据库

使用 Entrez 查询语法执行自由文本检索，支持所有 NCBI 数据库。

```bash
# Search protein database
uv run scripts/ncbi_fetch.py search "WRR4B[Gene Name] AND Arabidopsis[Organism]" \
  --database protein --retmax 5 --fetch-sequences

# Search nucleotide database
uv run scripts/ncbi_fetch.py search "Rz2[Gene Name] AND Beta vulgaris[Organism]" \
  --database nuccore --retmax 10

# Search with patent filter
uv run scripts/ncbi_fetch.py search "disease resistance AND Solanum[Organism] AND patent[Properties]" \
  --database protein --fetch-sequences

# Search by sequence length
uv run scripts/ncbi_fetch.py search '"Oryza sativa"[Organism] AND 1043[SLEN]' \
  --database protein --fetch-sequences --retmax 50
```

### 5. 跨数据库链接（elink）

追踪 NCBI 的跨数据库关联（例如 PubMed 文献 → 关联蛋白质）。

```bash
uv run scripts/ncbi_fetch.py elink 24896089 --dbfrom pubmed --db protein \
  --fetch-sequences -o /tmp/linked.json
```

### 6. 基因 + 物种搜索

按基因名和物种搜索蛋白质序列，使用 `[Gene Name]` 和 `[Organism]` 限定符检索 NCBI Protein。

```bash
uv run scripts/ncbi_fetch.py gene-protein WRR4B --organism "Arabidopsis thaliana"
uv run scripts/ncbi_fetch.py gene-protein Pikh-2 --organism "Oryza sativa" \
  --target-length 1043 -o /tmp/result.json
```

### 7. 基因座标签搜索

在 NCBI Protein 与 Nuccore 数据库中按基因座标签检索。当无直接蛋白质命中时，从 GenBank XML 中提取 CDS 翻译结果。

```bash
uv run scripts/ncbi_fetch.py locus-protein At1g56540 --organism "Arabidopsis thaliana"
uv run scripts/ncbi_fetch.py locus-protein Niben101Scf02422g02015.1 \
  --organism "Nicotiana benthamiana" -o /tmp/result.json
```

### 8. PubMed 关联蛋白质

查找关联至某篇 PubMed 文献的蛋白质序列。按 PMID 检索 NCBI Protein、追踪 elink PubMed→Protein，并从关联的 Nuccore 记录中提取 CDS 翻译序列。

```bash
uv run scripts/ncbi_fetch.py pubmed-proteins 30692254 --identifier WRR4B
uv run scripts/ncbi_fetch.py pubmed-proteins 24896089 --identifier "K2" \
  -o /tmp/result.json
```

### 9. 专利序列搜索

两种模式：

**按专利号** —— 获取指定专利中的所有蛋白质序列：
`bash uv run scripts/ncbi_fetch.py patent-search --patent-number US10123456 -o /tmp/patent.json`

**按关键词** —— 搭配 `patent[Properties]` 过滤器检索 NCBI Protein：
`bash uv run scripts/ncbi_fetch.py patent-search --keywords WRR4B Albugo --organism "Arabidopsis thaliana" -o /tmp/patent.json`

> [!IMPORTANT] **专利惯例**：在分子生物学专利中，SEQ ID NO: 1 通常是 DNA 序列，SEQ ID NO: 2 是主要的目标蛋白质。更高编号的 SEQ ID NO 往往为变体或相关序列。选择目标主蛋白时应优先考虑 Sequence 2。

### 10. 物种 + 长度搜索

仅知晓物种与预期蛋白质长度时的兜底检索方式，使用 NCBI 的 `[SLEN]` 过滤器进行精确长度匹配。

```bash
uv run scripts/ncbi_fetch.py organism-length \
  --organism "Arabidopsis thaliana" --length 1048 --retmax 50 \
  -o /tmp/result.json
```

> [!NOTE] 该方式通常会返回多个候选序列。请借助 JSON 输出中的标题（header）信息辨别目标蛋白质。

## 工作流

### 标准序列检索级联策略

查找蛋白质序列时，建议按以下优先级依次尝试：

1.  **直接登录号** —— 使用 GenPept/RefSeq 登录号运行 `fetch-protein`
2.  **CDS 翻译** —— 使用核苷酸/CDS 登录号运行 `cds-translate`
3.  **PubMed 关联** —— 使用 PMID + 基因名运行 `pubmed-proteins`
4.  **基因座标签查找** —— 使用基因座标签 + 物种运行 `locus-protein`
5.  **基因 + 物种** —— 使用基因名 + 物种运行 `gene-protein`
6.  **专利搜索** —— 使用专利号或关键词运行 `patent-search`
7.  **物种 + 长度** —— 作为最后手段运行 `organism-length`

### 解读结果

-   所有子命令均返回包含 `results` 数组的 JSON
-   每条结果包含 `sequence`（氨基酸字符串）、`length` 以及 `header`/元数据
-   当返回多条结果时，按以下标准筛选：
    -   与预期长度（`target_length`）最接近的匹配
    -   标题相关性（匹配基因名、“disease resistance”等关键词）
    -   来源优先级（RefSeq > GenPept > patent）

## 参考资料

-   **NCBI E-utilities 文档**：https://www.ncbi.nlm.nih.gov/books/NBK25499/
-   **Entrez 搜索语法**：https://www.ncbi.nlm.nih.gov/books/NBK49540/
-   **数据库列表**：protein、nuccore、gene、pubmed、pmc、biosample 等
-   **常见登录号格式**：
    -   `XP_` / `NP_` —— NCBI RefSeq 蛋白质
    -   `AAA` 至 `AZZ` + 数字 —— GenPept（翻译自 GenBank）
    -   `MK`、`MN`、`HQ` 等 + 数字 —— GenBank 核苷酸
    -   `ENSG`、`ENST`、`ENSP` —— Ensembl（请改用 `ensembl-database` 技能）
    -   `Q`、`P`、`O` + 数字 —— UniProt（请改用 `uniprot-database` 技能）
