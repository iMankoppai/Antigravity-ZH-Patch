---
name: cheminformatics-core
description: >-
  计算 RDKit 理化描述符（MW、cLogP、TPSA、CNS MPO、SA score）、PAINS/Brenk 结构警示、pH 7.4 电离态、同系物系列整理、活性悬崖、组合库枚举、商业供应商报价以及有机金属 %V_bur 空间位阻。
metadata:
  publisher: google
---

# RDKit 化学信息学核心中心（`cheminformatics-core`）

## 前置条件

1.  **`rdkit-general`**：在运行本技能中的任何工作流之前，请先阅读 `rdkit-general` 技能。
2.  **`uv`**：阅读 `uv` 技能并按照其安装配置说明，确保 `uv` 已安装并位于 PATH 中。始终以 `uv run /path/to/script.py ...`（或 `python3 /path/to/script.py ...`）执行技能脚本；**绝不要**运行 `uv run python3 /path/to/script.py`，因为在 `uv run` 之后放置 `python3` 会绕过脚本的 PEP 723 `# /// script` 依赖块。
3.  **用户告知**：如果工作区根目录下尚不存在 `.licenses/cheminformatics_core_LICENSE.txt`，则 (1) 醒目提醒用户本技能依赖的工具与数据源的使用条款，随后 (2) 创建该文件记录告知文本与时间戳：
    -   **RDKit**：BSD 3-Clause License (https://www.rdkit.org/)
    -   **PubChem PUG REST** (https://pubchem.ncbi.nlm.nih.gov/docs/citation-guidelines)，供 `bioassay_data_curator.py`、`find_coupling_partners.py`、`enumerate_matrix_library.py`、`chemical_vendor_resolver.py` 与 `validate_chemical_table.py` 调用
    -   **ChEMBL / EMBL-EBI** (CC BY-SA 3.0, https://chembl.gitbook.io/chembl-interface-documentation)，供 `curate_congeneric_corpus.py` 与 `bioassay_data_curator.py` 调用
    -   **NIST Chemistry WebBook** (https://webbook.nist.gov/chemistry/)，供 `nist_webbook_fetcher.py` 调用
    -   **Enamine** (https://enamine.net)、**MolPort** (https://www.molport.com) 与 **Chemspace** (https://chem-space.com) 商业目录，供 `screen_compound_pricer.py` 与 `chemical_vendor_resolver.py` 调用
4.  **可选实时供应商报价凭据（`credentials`）**：若需通过 `screen_compound_pricer.py` 查询 MolPort 或 Chemspace 的实时商业报价（而非离线目录 CSV），请先阅读 `credentials` 技能，并在不打印密钥值的前提下检查 `~/.env` 中是否存在 `MOLPORT_API_KEY` / `CHEMSPACE_API_KEY`（`grep -sq '^MOLPORT_API_KEY=.\+' ~/.env` 与 `grep -sq '^CHEMSPACE_API_KEY=.\+' ~/.env`）。

## 核心规则

-   **共享基础规则**：遵循 `../rdkit_general/SKILL.md` 中的全部核心规则。
-   **严禁使用 ASCII 结构图或等宽文本表格**：所有表格均须使用 GitHub Flavored Markdown（GFM）排版，二维分子结构图使用 `../rdkit_general/scripts/draw_molecules.py` 渲染（参见 `../rdkit_general/references/reporting_and_nomenclature_invariants.md`）。
-   **大数据集处理**：针对核外（out-of-core）SDF 流式读取、两阶段子结构预筛或大批量相似性计算，遵循 `references/performance_and_optimizations.md`。

--------------------------------------------------------------------------------

## 任务到领域路由目录

将用户目标匹配至下方领域，**阅读对应参考指南**，并从 `scripts/` 执行指定脚本：

1.  **分子标准化、描述符计算与化合物语料整理**

    -   **参考指南**：
        -   `references/corpus_curation_and_scaffold_triage.md` — 在整理同系物系列（`curate_congeneric_corpus.py`）、用 `--scaffold_survey` / `--query_scaffold` 分拣专利抓取结果、配置 `--panels` / `--plot-only`，或统一 PubChem $\mu\text{M}$ 与 $\text{nM}$ 单位时阅读。
        -   `references/api_reference.md` — 在计算二维 RDKit 描述符、Pfizer CNS MPO（`calculate_cns_mpo`）或执行分子标准化与 pH 7.4 电离态处理时阅读。
    -   **端到端系列整理流水线**：
        -   整理专利或目录抓取结果时，**务必先分拣**：运行 `uv run scripts/library_search.py --scaffold_survey`，再用 `--query_scaffold '<scaffold>'` 筛选目标核心骨架（同时放宽阈值 `--max_mw 900 --max_logp 8.0 --max_tpsa 250 --max_rotb 20` 以保留大环与大分子类似物；切勿将 Murcko SMILES 直接粘贴到 `--query_smarts`）。
        -   运行 `uv run scripts/curate_congeneric_corpus.py`（`--input-csv`、`--chembl-docs` / `--pmids`、`--col-map` / `--rename-cols`、`--group-by`、`--split-by`、`--panels`、`--highlight`、`--plot-only`），合并文献与分拣后的专利表、通过 `--col-map` 融合异构终点列（如 `--col-map "Unified_Ki_nM=colA|colB"`）、按 `canonical_smiles` 去重并合并溯源信息（`all_sources`、`patent_example_id`）、计算 13 项标准描述符 + CNS MPO + SA_Score，输出总表及分队列（`--split-by`）CSV/SDF、GFM 摘要表和多面板化学空间图。
    -   **单用途可执行脚本**：
        -   `uv run scripts/descriptors.py` — 标准 13 项理化性质特征器、列名标准化器（`DescriptorCanonicalizer`）及 Pfizer CNS MPO 评分器（`calculate_cns_mpo` 定义在此，绝不在 `compat.py` 中）。
        -   `uv run scripts/filter_catalogs.py` — PAINS/Brenk/NIH/ZINC 结构警示与 CNS MPO 筛选。
        -   `uv run scripts/standardize_molecule.py` — 去盐、电荷中和及互变异构体规范化。
        -   `uv run scripts/standardize_physiological_ionization.py` — 为整张 CSV 赋予 pH 7.4 下的优势质子化微态。
        -   `uv run scripts/peptide_helm_converter.py` — 将肽序列、FASTA 与 HELM 记法转换为分子对象。
        -   `uv run scripts/synthetic_accessibility_scorer.py` — Ertl & Schuffenhauer SA_Score（1 易合成至 10 难合成）。
        -   `uv run scripts/compute_descriptors.py` — 单条 SMILES 的二维性质、复杂度指数及警示标记计算。
        -   `uv run scripts/bioassay_data_curator.py` — 拉取、标准化并缓存 ChEMBL/PubChem 生物测定 SAR 数据集与活性悬崖（`--pmids`、`--chembl-docs`、`--pubchem_aid`、`--input_csv`）。
        -   `uv run scripts/nist_webbook_fetcher.py` — 拉取 NIST WebBook 实验热化学数据（$\Delta_f H^\circ$、$T_{\text{boil}}$、$T_{\text{fus}}$、Antoine 常数、2D MOL）。
        -   `uv run scripts/pareto_frontier_optimizer.py` — 非支配多目标先导化合物优选。
        -   `uv run ../rdkit_general/scripts/draw_molecules.py` — 单分子及网格二维结构图渲染（PNG/SVG，`--input_csv`、`--ids`、`--legend_cols`）。

2.  **DataFrame、商业报价、生态集成与性能优化**

    -   **参考指南**：
        -   `references/chemical_pricing_and_procurement.md` — 在查询商业供应商报价、包装规格梯度或归一化每毫克单价（`$/mg`）时阅读。
        -   `references/chemical_supplier_apis.md` — 在解析 CAS 登记号或检索商业砌块供应商（`resolve-cas`、`lookup-suppliers`）时阅读。
        -   `references/pandas_and_dataframe_integration.md` — 在校验化学 DataFrame、读写 SDF 文件或渲染交互式 HTML 化合物网格时阅读。
        -   `references/ecosystem_integrations.md` — 在使用 Open Babel 转换化学文件格式或集成外部化学信息学工具包时阅读。
        -   `references/performance_and_optimizations.md` — 在并行计算描述符或筛选数千级大型化合物库时阅读。
    -   **标准可执行脚本**：
        -   `uv run scripts/screen_compound_pricer.py` — 聚合 MolPort、Chemspace、Mcule、Enamine 与 Sigma-Aldrich 的供应商报价和包装梯度，统一归一化为每毫克价格。
        -   `uv run scripts/chemical_vendor_resolver.py` — CAS 登记号解析与供应商查询（`resolve-cas`、`lookup-suppliers`）。
        -   `uv run ../rdkit_general/scripts/interactive_grid_viewer.py` — 带属性排序功能的交互式 HTML 化合物网格浏览器。
        -   `uv run scripts/validate_chemical_table.py` — 并行审计 SMILES、CAS、性质及供应商列的完整性。
        -   `uv run scripts/format_converter_openbabel.py` — 经由 Open Babel 执行化学格式转换（支持原生 RDKit 回退）。

3.  **化学反应、SMARTS、库空间检索与偶联砌块发现**

    -   **参考指南**：
        -   `references/chemical_reactions_and_smarts.md` — 在编写 Reaction SMARTS、执行子结构/MCS 检索或单步逆合成拆解时阅读。
        -   `references/library_and_reaction_space_search.md` — 在发现偶联砌块、执行 $M \times N$ 矩阵库枚举或虚拟筛选时阅读。
    -   **标准可执行脚本**：
        -   `uv run scripts/chemical_reaction.py` — 构建、校验并应用 Reaction SMARTS。
        -   `uv run scripts/substructure_search.py` — SMARTS 匹配及带二维高亮的 MCS 对齐。
        -   `uv run scripts/find_coupling_partners.py` — 从 PubChem 流式检索市售偶联砌块、执行虚拟反应并评估产物性质。
        -   `uv run scripts/library_search.py` — 骨架普查（`--scaffold_survey`）、骨架过滤（`--query_scaffold`）与虚拟筛选。
        -   `uv run scripts/enumerate_matrix_library.py` — $M \times N$ 组合库枚举及性质画像。
        -   `uv run scripts/retrosynthesis_decomposer.py` — 单步逆合成拆解、RECAP 树与 BRICS 合成子溯源。

4.  **有机金属、配体位阻、配位立体化学与催化循环**

    -   **参考指南**：
        -   `references/coordination_chemistry_and_dative_bonds.md` — 在标准化配位键（`->`）、计算 CBC MLX 价电子数或渲染二维 `horizon_perspective` 配合物时阅读。
        -   `references/ligand_descriptors_and_buried_volume.md` — 在计算 SambVca 埋藏体积（$\%V_{\text{bur}}$）、Tolman 锥角或二维空间位阻地形图时阅读。
    -   **标准可执行脚本**：
        -   `uv run scripts/organometallic_standardizer.py` — 配位键规范化、氧化态与 18 电子计数（`--render --render_style horizon_perspective`）。
        -   `uv run scripts/ligand_steric_descriptors.py` — 埋藏体积 $\%V_{\text{bur}}$ 与 Tolman 锥角计算。
        -   `uv run scripts/catalytic_reaction_engine.py` — 面向交叉偶联、C-H 活化与复分解反应的精选 Reaction SMARTS 引擎。
        -   `uv run scripts/coordination_complex_builder.py` — 组装并能量最小化三维过渡金属配位多面体。
        -   `uv run scripts/render_steric_map.py` — 绘制金属配位球周边的二维空间位阻等高线地形图。

5.  **专利文献检索与文档系列整理（`cheminformatics-doc2mol`）**

    -   从专利或学术论文中提取化学系列或生物测定表时，通过 `view_file` 阅读 `../cheminformatics_doc2mol/SKILL.md` 并执行 `uv run ../cheminformatics_doc2mol/scripts/patent_fetcher.py` 和 `uv run ../cheminformatics_doc2mol/scripts/document_mol_curator.py`（切勿自行编写基于 `requests`/`BeautifulSoup` 的 Google Patents 爬虫）。

--------------------------------------------------------------------------------

## 渐进式执行规程

1.  **确认范围与采购量**：使用 `screen_compound_pricer.py` 询价时，若用户未指定采购量，请先确认每个化合物所需毫克数（如 1–2 mg 对比 20–50 mg），再传入 `--target-amount-mg <amount>`。
2.  **查阅领域参考**：对上述目标参考指南调用 `view_file`，掌握精确 CLI 参数与边界条件。
3.  **执行或通过 Scratch 定制**：运行 `uv run scripts/...`；如需自定义逻辑，先将模板脚本复制到 `scratch/` 目录再修改（`cp scripts/... scratch/...`）。
4.  **汇总发现与结构图**：输出总结报告时，所有表格采用 GitHub Flavored Markdown（GFM）并配以二维结构图（`../rdkit_general/scripts/draw_molecules.py`）。对于化合物集合（$\ge 5$ 个分子），先通过 `write_to_file`（`UserFacing: True`）注册占位产物 `<artifact_dir>/interactive_compound_browser.html`，再运行 `../rdkit_general/scripts/interactive_grid_viewer.py --output <artifact_dir>/interactive_compound_browser.html` 填充内容，并始终链接产物目录中的 `[interactive_compound_browser.html](file://<artifact_dir>/interactive_compound_browser.html)`（绝不链接源代码工作区路径下的 `.html` 文件）。
