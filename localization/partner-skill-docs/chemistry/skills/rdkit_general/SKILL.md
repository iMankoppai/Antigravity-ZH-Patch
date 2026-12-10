---
name: rdkit-general
description: >-
  采用 ACS 1996 出版规范生成 2D 化学结构图（PNG/SVG）、交互式 HTML 化合物网格、独立化学应用/可视化工具以及 ChemDraw（.cdxml/.cdx）文档；同时支持 IUPAC/立体化学命名校验，并提供共享的 RDKit 版本兼容辅助模块。
metadata:
  publisher: google
---

# RDKit 通用基础能力（`rdkit-general`）

## 概述

`rdkit-general` 提供 2D 分子结构绘制（`scripts/draw_molecules.py`）、可排序交互式 HTML 结构网格（`scripts/interactive_grid_viewer.py`）、ChemDraw `.cdxml`/`.cdx` 文档转换（`scripts/chemdraw_cdxml.py`）、程序化 IUPAC 与立体化学命名验证（`scripts/verify_chemical_nomenclature.py`）、共享的 RDKit 版本兼容性与绘图辅助模块（`scripts/compat.py`），以及基于 `cheminformatics-*` 技能套件构建独立化学应用、仪表盘和可视化工具的架构模式（`references/rdkit_applications_and_visualizers.md`）。

## 前置条件

1.  **`uv`**：阅读 `uv` 技能并按照其环境配置说明操作，确保 `uv` 已安装并位于 PATH 中。始终使用 `uv run /path/to/script.py ...`（或 `python3 /path/to/script.py ...`）执行技能脚本；**绝不要**运行 `uv run python3 /path/to/script.py`，因为在 `uv run` 之后放置 `python3` 会绕过脚本的 PEP 723 `# /// script` 依赖声明块。
2.  **用户声明通知**：如果工作区根目录中尚不存在 `.licenses/rdkit_general_LICENSE.txt`，则需（1）显著提醒用户查阅本技能所依赖工具及数据源的使用条款，随后（2）创建该文件并记录通知文本与时间戳：
    -   **OPSIN**（Apache 2.0，https://opsin.ch.cam.ac.uk）与 **PubChem PUG REST**（https://pubchem.ncbi.nlm.nih.gov/docs/citation-guidelines），由 `scripts/verify_chemical_nomenclature.py` 调用
    -   **RDKit**：BSD 3-Clause 许可证（Landrum et al.）

## 核心规则

-   **通过 `uv run <script.py>` 运行**：直接以 `uv run <path/to/script.py>` 执行每个脚本（不要在 `uv run` 后加 `python3`），以便内联 PEP 723 元数据正确解析依赖（`rdkit`、`polite-http`、`pandas` 等）。
-   **将结果写入文件**：传入 `--output`（或 `--output_csv` / `--output_json` / `--output_sdf`），避免庞大结果集挤占上下文窗口，随后仅回读所需部分。
-   **严禁编造化学数据**：不要报告脚本并未实际返回的描述符、价格、CAS 号、结合亲和力或供应商。在交付物中注明数据来源。
-   **不要原地修改技能脚本，也不要为系列采集或整理编写临时脚本**：直接运行 `scripts/` 中的现有脚本（可使用 `--help` 查看用法）。若需采集 ChEMBL/PubMed 文献、合并专利表格、对齐/归并测定列、划分队列、计算理化描述符及绘制化学空间分布，请阅读 **`cheminformatics-core`** 技能并使用其 `curate_congeneric_corpus.py` 和 `descriptors.py` 工作流，切勿在 `/tmp` 或 `scratch/` 中编写自定义 Python 脚本。
-   **禁止使用 ASCII 结构、等宽表格或 Mermaid 化学/SAR 图**：绝不要使用 ASCII 字符画、等宽代码块或 `mermaid` 流程图（`flowchart LR`/`TD` 方框）来绘制化学结构、骨架、先导化合物优化演进路径（`Lead A -> Precursor B -> Drug C`）、反应路线或性质表格。始终使用 `scripts/draw_molecules.py`（反应机理使用 `render_mechanism.py`）渲染 2D 结构图，并使用 GitHub Flavored Markdown（GFM）排布所有表格与化合物对比。格式化技术报告、GFM 表格、`file://` 链接或验证 IUPAC/立体化学命名时，请阅读 `references/reporting_and_nomenclature_invariants.md`。
-   **出版级视觉样式（`scripts/compat.py`）**：优先使用内置 `--plot` 标志，而非自行编写自由格式的绘图代码。凡编写自定义 Matplotlib/Seaborn 代码时，请从 `scripts/compat.py` 导入样式辅助函数，在创建图形（`layout="constrained"`）前调用 `set_safe_plot_style()`，使用 `PUBLICATION_PALETTE` 配色方案，并对每个子图坐标轴调用 `apply_publication_spines(ax)`：

    ```python
    from compat import PUBLICATION_PALETTE, apply_publication_spines, set_safe_plot_style
    set_safe_plot_style()  # Call before plt.subplots(..., layout="constrained"); call apply_publication_spines(ax) on every axis
    ```

    保持默认不透明白色背景（`clearBackground = True`），或将 2D 结构图包裹在白色 `.chem-svg-well`（`background: #ffffff; border-radius: 8px; padding: 8px;`）中，以确保 ACS 1996 黑色（`#000000`）化学键在浅色和深色界面下均清晰可读；仅当明确需要在深色画布上绘制浅色线条时，才在 `scripts/draw_molecules.py` 中将 `--transparent` 与 `--dark-mode` 配对使用。对于包含 $\ge 5$ 个分子的交互式 HTML 化合物网格，请使用 `scripts/interactive_grid_viewer.py`。

--------------------------------------------------------------------------------

## 1. 实证一致性与全数据集完整性

-   **全量数据集利用（禁止任意降采样或截断）**：绝不要对化学系列进行降采样、切片或人为设置行数上限。应对 100% 可用数据集进行特征化、评估和建模。
-   **先验证再撰写**：完成全部批量计算，并核实输出的 CSV/SDF/JSON 文件确实存在且与报告中引用的指标（$r, \rho, R^2, \text{RMSE}, N$）逐字一致后，再起草报告正文。
-   **主键连接与分区隔离**：合并表格时保留主键（`compound_id`、`inchikey`、`canonical_smiles`），并确保 `train_cv` 与 `held_out_test` 严格隔离。
-   **限定范围的缺失值处理**：绝不要对整个数据集调用全局 `df.dropna()`。将缺失值过滤严格限定在当前建模的目标列上（`df.dropna(subset=[target])`），将无标签化合物路由至前瞻性打分流程，并用 `try/except` 包裹逐分子处理循环。
-   **程序化命名与拓扑校验（`scripts/verify_chemical_nomenclature.py`）**：在引用系统 IUPAC 名称、大环环尺寸或 $(R)/(S)/(E)/(Z)$ 构型标记前，务必通过 `uv run scripts/verify_chemical_nomenclature.py` 进行程序化验证（参见 `references/reporting_and_nomenclature_invariants.md`）。如果涉及前手性（`pro-R`/`pro-S`、`Re`/`Si`）或立体等位/NMR 等价性（`homotopic` 对比 `enantiotopic` 对比 `diastereotopic`——即便执行了 `AssignStereochemistryFrom3D`，`Chem.CanonicalRankAtoms` 也无法区分这些情况），请使用 `uv run ../cheminformatics_reactions/scripts/prochirality.py --smiles "<SMILES>"`（`achiral_classes_by_element`）。

--------------------------------------------------------------------------------

## 2. 现代 RDKit API 不变量与 `compat.py` 边界

使用 RDKit 2024.03+ 指纹生成器（`rdFingerprintGenerator`）、`rdMolStandardize`、`SanitizeMol` 价态恢复、在未净化分子上进行环感知前的 `UpdatePropertyCache(strict=False)`，或在 `Chem.RWMol` 中按降序索引删除原子/键时，请阅读 `references/rdkit_api_and_sanitization.md`。

-   **`scripts/compat.py` 职责边界**：`scripts/compat.py` 是 RDKit 运行时 C++ 版本兼容垫片（`get_morgan_fingerprint`、`standardize_molecule`、`get_etkdg_params`、`safe_substruct_match`）以及出版级绘图主题辅助模块（`set_safe_plot_style`）。**`compat.py` 不导出领域描述符或 `calculate_cns_mpo`。**

--------------------------------------------------------------------------------

## 3. 规范描述符模式与标准化

在排查 RDKit 描述符所属模块（`Lipinski` 对比 `rdMolDescriptors` 对比 `Descriptors`）、规范化 DataFrame 列名或编写自定义描述符计算代码时，请阅读 `references/descriptor_schema_and_canonicalization.md`。

-   **规范短名称风格（表格与图表默认使用）**：`MW`、`cLogP`、`TPSA`、`HBD`、`HBA`、`RotB`、`Fsp3`、`HeavyAtoms`、`Rings`、`AromaticRings`、`AliphaticRings`、`QED`、`SA_Score`
-   **规范蛇形命名风格（Python 字典备选）**：`molecular_weight`、`clogp`、`tpsa`、`hbd`、`hba`、`rotatable_bonds`、`fraction_csp3`、`heavy_atom_count`、`ring_count`、`aromatic_ring_count`、`aliphatic_ring_count`、`qed`、`sa_score`

--------------------------------------------------------------------------------

## 4. 模块导入与可视化可执行脚本

-   **模块导入（`scripts/skill_paths.py`）**：编写自定义后处理脚本时，在**同一条命令**中将 `scripts/skill_paths.py` 输出的冒号分隔目录前置添加到 `PYTHONPATH`（每次工具调用均在全新子 shell 中运行，且 `scripts/skill_paths.py` 相对于 `rdkit_general` 技能目录定位——从其他工作目录运行时请传入 `skill_paths.py` 的完整路径），然后直接导入共享辅助函数（`from compat import set_safe_plot_style`），不要硬编码绝对安装路径：

    ```bash
    PYTHONPATH="$(uv run scripts/skill_paths.py)${PYTHONPATH:+:$PYTHONPATH}" uv run scratch/apply_selection.py
    ```
-   **2D 结构图绘制（`scripts/draw_molecules.py`）**：渲染单个化合物或网格的 2D 结构图（支持 `--input_csv`、`--ids`、`--legend_cols`；保持默认不透明白色背景以兼顾深色模式可读性，或搭配 `--dark-mode` 与 `--transparent` 在深色表面绘制浅色线条）。
-   **交互式 2D HTML 网格浏览器（`scripts/interactive_grid_viewer.py`）**：为化合物集合（$\ge 5$ 个分子）生成可排序的交互式 HTML 结构网格与性质散点图。**关键 UI 渲染规则**：

    1.  先调用 `write_to_file` 创建占位文件 `<artifact_dir>/interactive_compound_browser.html`，并传入 `ArtifactMetadata={"Summary": "...", "UserFacing": True, "RequestFeedback": False}`，使代理界面在侧边栏面板中注册该产物卡片；随后运行 `uv run scripts/interactive_grid_viewer.py --output <artifact_dir>/interactive_compound_browser.html` 填充内容。
    2.  在所有 Markdown 报告和聊天回复中，**始终**通过 `<artifact_dir>/` 路径链接该 HTML 查看器（`[interactive_compound_browser.html](file://<artifact_dir>/interactive_compound_browser.html)`），**绝不要**链接到代码仓库源工作区路径（代码仓库中的 `.html` 链接会打开原始 HTML 源码，而不是交互式预览）。
-   **ChemDraw `.cdxml`/`.cdx` 互操作（`scripts/chemdraw_cdxml.py`）**：将 SMILES/Molfiles 转换为出版风格的 `.cdxml`（`--style {acs1996,rsc,wiley}`）、解析 `.cdxml`/`.cdx`（`--format {smiles,sdf,json,rxn}`）或审查 `.cdxml` 文件（`--inspect`）。生成或解析 ChemDraw 文件时请阅读 `references/chemdraw_cdxml_and_acs1996.md`。

--------------------------------------------------------------------------------

## 5. 构建独立化学应用与可视化工具

当被要求构建独立化学应用、交互式分子或 SAR 可视化工具或 Web 仪表盘时，**始终在 `rdkit-general` 及配套 `cheminformatics-*` 技能之上构建**，不要从零编写原始 RDKit 样板代码：

-   **阅读 `references/rdkit_applications_and_visualizers.md`**：查阅该参考文档，了解各技能中现有的可视化工具、开箱即用的 HTML 查看器、`PYTHONPATH` 模块配置、响应式 SVG 生成以及 Antigravity（AGY）宿主主题样式。
-   **开箱即用的零 CDN HTML 可视化工具**：沙箱化的产物 webview 会拦截外部 JS CDN（`3Dmol.js`、`SmilesDrawer`、`RDKit.js`、`Plotly`、`Chart.js`）。请使用 `scripts/interactive_grid_viewer.py` 构建 2D 化合物浏览器与 SAR 散点图仪表盘。
-   **通过 `skill_paths.py` 导入已验证的技能模块**：在自定义 Python 后端或多标签页应用生成器中，于同一命令中将 `scripts/skill_paths.py`（相对于 `rdkit_general` 技能目录）输出的脚本目录前置加入 `PYTHONPATH`（`PYTHONPATH="$(uv run scripts/skill_paths.py)${PYTHONPATH:+:$PYTHONPATH}" uv run app.py`），并复用 `standardize_molecule`、`compute_standard_descriptors`、`calculate_cns_mpo` 和 `screen_structural_alerts`，不要重复编写描述符或结构警示逻辑。
-   **AGY 主题变量、结构清晰度与图表尺寸约束**：在 `<head>` 中引入 `<script src="/preload.js"></script>`，并使用宿主注入的 AGY CSS 变量（`var(--background)`、`var(--card)`、`var(--border)`、`var(--foreground)`、`var(--muted-foreground)`、`var(--primary)`、`var(--accent)`）为自定义 HTML UI 设置样式，且不要覆盖 `:root`。始终将标准 ACS 1996 2D 结构图放入高对比度白色 `.chem-svg-well`（`background: #ffffff`）中，或启用 `rdMolDraw2D.SetDarkMode(opts)`（`--dark-mode`），并为所有嵌入式图表施加 `max-width: 100%; max-height: min(360px, 42vh); object-fit: contain;` 样式约束，确保 300-DPI 图像绝不溢出视口。
