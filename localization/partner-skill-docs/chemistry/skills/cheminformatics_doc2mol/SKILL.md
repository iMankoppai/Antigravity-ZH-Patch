---
name: cheminformatics-doc2mol
description: >-
  从专利、学术文献、合成实验步骤及 Markush 核心/R 基团表中提取并整理经过校验的化学结构：经由 OPSIN 与 PubChem 解析 IUPAC 命名、抓取 Google Patents 全文与生物测定表，并导出标准化 SDF/CSV。
metadata:
  publisher: google
---

# RDKit 化学文档智能中心（`cheminformatics-doc2mol`）

## 前置条件

1.  **`rdkit-general`**：在运行本技能中的任何工作流之前，请先阅读 `rdkit-general` 技能。
2.  **`uv`**：阅读 `uv` 技能并按照其安装配置说明，确保 `uv` 已安装并位于 PATH 中。始终以 `uv run /path/to/script.py ...`（或 `python3 /path/to/script.py ...`）执行技能脚本；**绝不要**运行 `uv run python3 /path/to/script.py`，因为在 `uv run` 之后放置 `python3` 会绕过脚本的 PEP 723 `# /// script` 依赖声明块（`polite-http`、`rdkit` 等）。
3.  **用户告知**：如果工作区根目录下尚不存在 `.licenses/cheminformatics_doc2mol_LICENSE.txt`，则 (1) 醒目提醒用户本技能依赖的工具与数据源的使用条款，随后 (2) 创建该文件记录告知文本与时间戳：
    -   **RDKit**：BSD 3-Clause License (https://www.rdkit.org/)
    -   **OPSIN** (Apache 2.0, https://opsin.ch.cam.ac.uk) 与 **NCI CACTUS** (https://cactus.nci.nih.gov/chemical/structure)，供 `iupac_resolver.py` 与 `patent_fetcher.py` 调用
    -   **PubChem PUG REST** 与 **NCBI E-utilities** (https://www.ncbi.nlm.nih.gov/home/about/policies/)，供 `iupac_resolver.py`、`patent_fetcher.py`、`paper_fetcher.py` 与 `precedent_lookup.py` 调用
    -   **Google Patents** (https://patents.google.com) 与 **ChEMBL / EMBL-EBI** (CC BY-SA 3.0, https://chembl.gitbook.io/chembl-interface-documentation)，供 `patent_fetcher.py`、`paper_fetcher.py` 与 `precedent_lookup.py` 调用
    -   **Open Reaction Database (ORD)** (CC BY-SA 4.0, https://open-reaction-database.org)，供 `precedent_lookup.py` 调用

## 核心规则

-   **共享基础规则**：遵循 `../rdkit_general/SKILL.md` 中的全部核心规则。
-   **生产级专利全量检索**：在正式整理工作流中运行 `scripts/patent_fetcher.py` 时，保持 `--limit` 未设置（默认为 `None`；`--limit` 仅用于连通性或冒烟测试）。专利数据库常把合成中间体排在实施例活性先导物之前；让多页 API 分页与 OPSIN 解析跑完全程才能确保不遗漏任何活性实施例。
-   **前体系列与优化先导系列的物质专利族**：整理药物化学系列以研究结构跃迁（如骨架跃迁、关环或生物电子等排体）时，应连同靶点全量 ChEMBL 生物活性记录（`target_chembl_id`）一并纳入**前体结构系列**与**优化先导系列**双方的主物质专利族（`--include-family`，$150 \le \text{MW} \le 900\text{ Da}$）。完整的专利族、HTML 表格与分组手性峰规则见 `references/synthesis_and_patent_retrieval.md`。
-   **Google Patents 全文 HTML 表格与手性分离峰分组**：务必使用 `scripts/patent_fetcher.py`（绝不自写 `requests`/`BeautifulSoup` Google Patents 爬虫）。它会自动解析 Google Patents 全文 HTML `<table>` 活性行（`Example N`）、将共享父级合成标题传播给分组手性 SFC 峰（`Peak 1` / `Peak 2`）、修复 OCR 位次拼写错误（`repair_chemical_ocr_text()`），并通过 OPSIN 解析 IUPAC 名称。
-   **全参数生物活性与 ADMET 提取**：除主终点 $K_i$ / $\text{IC}_{50}$ 外，尽可能完整采集所有可用的次级测定、突变体面板、细胞测定以及 ADMET/PK 终点（$\text{CL}_{\text{int}}$、$P_{\text{app}}$、外排比、$\log D$、脱靶选择性）。
-   **骨架分拣与双层专利角色保留**：由于专利抓取具有关联性（会混入试剂和现有技术），务必先用 `../cheminformatics_core/scripts/library_search.py`（先 `--scaffold_survey`，再用 `--query_scaffold` 并设 `--max_mw 900 --max_logp 8.0 --max_tpsa 250 --max_rotb 20`）对 `patent_fetcher.py` 的输出进行分拣，再送入 `curate_congeneric_corpus.py`。同时保留定量标注化合物（`dataset_role='labeled_train_eval'`）与未标注实施例专利先导物（`dataset_role='prospective_patent'`）。

--------------------------------------------------------------------------------

## 任务到领域路由目录

将用户目标匹配至下方领域，**阅读对应参考指南**，并从 `scripts/` 执行脚本：

1.  **化学命名法与文本/OCR 清洗**

    -   **参考指南**：`references/nomenclature_and_text.md` — 在清洗 OCR/PDF 化学文本、修复损坏 SMILES，或经由 OPSIN/PubChem/CACTUS 解析系统 IUPAC 名称时阅读。
    -   **标准可执行脚本**：
        -   `uv run scripts/chemical_text_sanitizer.py` — 修复排版、OCR 及断行/零氧混淆导致的 SMILES 损坏。
        -   `uv run scripts/iupac_resolver.py` — 级联调用 OPSIN、PubChem 与 CACTUS 解析 IUPAC 名称、商品名、研发代号及 CAS 号。

2.  **专利表格与 Markush 枚举**

    -   **参考指南**：`references/markush_and_patent_tables.md` — 在将 Markush 核心骨架（`[*:1]`、`[*:2]`）与 R 基团取代基表组装枚举时阅读。
    -   **标准可执行脚本**：
        -   `uv run scripts/markush_assembler.py` — 将通式核心与 R 基团取代基表组合，枚举并校验完整结构。

3.  **合成步骤、学术论文抓取与公开专利检索**

    -   **参考指南**：`references/synthesis_and_patent_retrieval.md` — 在抓取专利（`patent_fetcher.py`）、抓取学术论文（`paper_fetcher.py`）、检索 ORD/USPTO 或专利反应先例，或解析实验合成步骤时阅读。
    -   **标准可执行脚本**：
        -   `uv run scripts/patent_fetcher.py` — 从 ChEMBL/PubChem 获取专利结构、扩展专利族（`--include-family`），并经由 OPSIN 解析 Google Patents 全文 HTML 生物测定表（`Example N`），汇总为单张统一 CSV。
        -   `uv run scripts/paper_fetcher.py` — 从 ChEMBL 与 PubMed/PubChem 拉取学术文献结构、`paper_compound_id` 编号（`1a`、`2b`）以及透视展开的 WT/突变体/ADMET 生物测定列（`--pmids`、`--chembl-docs`、`--dois`、`--output-csv`）。
        -   `uv run scripts/precedent_lookup.py` — 通过预索引 ORD v2 API + 向量化 DRFP 相似性检索 ORD/USPTO 反应语料，并经由批量 PubChem + Google Patents XHR/HTML 检索专利文献（`--api all`），聚类分析单步反应或多步路线（`--batch-json`）的条件与收率分布。
        -   `uv run scripts/procedure_extractor.py` — 将实验合成段落解析为产物、盐型、收率与 LC-MS 母离子。

4.  **SAR 表格提取与系列整理**

    -   **参考指南**：`references/sar_tables_and_curation.md` — 在标准化生物测定 SAR 表格（`<`、`>`、`=`）、将摩尔活性转换为 pActivity 或审计系列完整性时阅读。
    -   **标准可执行脚本**：
        -   `uv run scripts/sar_table_extractor.py` — 解析测定表、规范化不等号（`<`、`>`、`=`）并将摩尔浓度转换为 pActivity。
        -   `uv run scripts/document_mol_curator.py` — 规范化结构、按 InChIKey 去重并导出 CSV/SDF/HTML。

--------------------------------------------------------------------------------

## 渐进式执行规程

1.  **查阅领域参考**：调用 `view_file` 阅读 `references/` 中对应的参考指南，确认详细参数与边界情况。
2.  **运行模块化脚本（勿仓促截断）**：带 `--output-csv` 与 `--output-sdf` 运行 `scripts/` 工具，不加 `--limit` 上限，让多页 API 与 OPSIN 解析完整结束。
3.  **分拣与整理**：使用 `library_search.py` 分拣专利抓取结果（`--scaffold_survey` $\to$ `--query_scaffold`），然后运行 `document_mol_curator.py` 或 `curate_congeneric_corpus.py`。
4.  **汇总发现与结构可视化**：在输出目录撰写包含提取收率、来源拆解与 GFM 表格的 Markdown 总结，使用 `../rdkit_general/scripts/draw_molecules.py` 生成二维结构图，并为化合物集（$\ge 5$ 个分子）经由 `../rdkit_general/scripts/interactive_grid_viewer.py` 生成交互式 HTML 浏览器（或向 `../cheminformatics_core/scripts/curate_congeneric_corpus.py` 传入 `--output-html` 与 `--output-structures-png`）。
