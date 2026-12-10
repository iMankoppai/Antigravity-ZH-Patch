---
name: cheminformatics-ml
description: >-
  针对化学系列训练、基准评测与评估预测性 SAR 及 QSAR/ADMET 模型：小样本正则化回归器、嵌套交叉验证、Tukey HSD 模型分层、骨架/时间划分、匹配分子对分析（MMPA）、相似性归因热图、模型持久化及候选分子打分。
metadata:
  publisher: google
---

# RDKit 机器学习与预测性 SAR 中心（`cheminformatics-ml`）

## 前置条件

1.  **`rdkit-general`**：在运行本技能中的任何工作流之前，请先阅读 `rdkit-general` 技能。
2.  **`uv`**：阅读 `uv` 技能并按照其安装配置说明，确保 `uv` 已安装并位于 PATH 中。始终以 `uv run /path/to/script.py ...`（或 `python3 /path/to/script.py ...`）执行技能脚本；**绝不要**运行 `uv run python3 /path/to/script.py`，因为在 `uv run` 之后放置 `python3` 会绕过脚本的 PEP 723 `# /// script` 依赖声明块。
3.  **用户告知**：如果工作区根目录下尚不存在 `.licenses/cheminformatics_ml_LICENSE.txt`，则 (1) 醒目提醒用户本技能依赖的工具与数据源的使用条款，随后 (2) 创建该文件记录告知文本与时间戳：
    -   **RDKit**：BSD 3-Clause License (Landrum et al.)
    -   **scikit-learn**：BSD 3-Clause License

## 核心规则

-   **共享基础规则**：遵循 `../rdkit_general/SKILL.md` 中的全部核心规则。
-   **全量标注数据集处理（禁止下采样）**：在整理后系列中 100% 的定量标注化合物上执行训练与评估；绝不可将系列抽样缩减为小型代表子集。
-   **严禁使用 ASCII 结构图或等宽文本表格**：绝不用 ASCII 字符画或等宽代码块绘制化学结构、骨架或表格。使用 `../rdkit_general/scripts/draw_molecules.py` 或 `../cheminformatics_reactions/scripts/render_mechanism.py`，所有表格均使用 GitHub Flavored Markdown（GFM）格式（参见 `../rdkit_general/references/reporting_and_nomenclature_invariants.md`）。
-   **发表级可视化样式**：绝不使用未加修饰的默认 matplotlib/seaborn 配色。请使用 `scripts/plot_archetypes.py` 或应用 `compat.py::set_safe_plot_style()`。
-   **可解释特征归因**：绝不将匿名圆形指纹位哈希（`FP_\d+`、`Bit_\d+`）绘制成具名特征重要性柱状图。始终使用连续理化/二维描述符归因重要性（`--output-metrics` 中的 `standardized_feature_coefficients`）。
-   **时间划分洁净度与零时间重叠**：绝不可把布尔标记（`False` / `True`）当作时间顺序（`False < True` 不是时间划分）。只要具备文献来源，务必回填真实发表或专利日期（`document_year`、`publication_date`、`filing_date`、`priority_date`），并以显式 `--time-cutoff <year_or_YYYY-MM-DD>`（`train <= cutoff`、`test > cutoff`）执行每次时间切分，保证 $\max(t_{\text{train}}) < \min(t_{\text{test}})$ 且时间戳零重叠。

--------------------------------------------------------------------------------

## 任务到领域路由目录

将用户目标匹配至下方领域，**阅读对应参考指南**，并从 `scripts/` 执行脚本：

1.  **小样本 QSAR 基准评测、TabFM、数据划分与统计分层**

    -   **参考指南**：
        -   `references/small_n_qsar_and_regularization.md` — 在训练正则化 QSAR 模型、运行嵌套交叉验证、按 Tukey HSD 分层或提取标准化 $\beta$ 特征系数时阅读。
        -   `references/tabfm_molecular_modeling.md` — 在运行零样本 TabFM 表格基础模型建模时阅读。
        -   `references/hit_to_lead_and_sbdd.md` — 在执行骨架/时间划分、Butina 聚类、MaxMin 多样性挑选或位点类似物扫描时阅读。
    -   **标准可执行脚本**：
        -   `uv run scripts/congeneric_series_ml.py` — 核心自适应正则化 QSAR 基准评测引擎：构建二维描述符、指纹、混合及 TabFM 表征，运行嵌套交叉验证，按 Tukey HSD 对模型分层，导出标准化特征 $\beta$ 系数（`--output-metrics`），并序列化最优 `.joblib` 模型包。
        -   `uv run scripts/scaffold_splitter.py` — Bemis-Murcko 骨架划分与基于截止时间的时间划分（`--split-method time --time-cutoff <year_or_YYYY-MM-DD>`），自动回填真实日期并确保零时间重叠。
        -   `uv run scripts/cluster_compounds.py` — 基于 Morgan 指纹 Tanimoto 相似度的 Butina 聚类。
        -   `uv run scripts/diversity_picker.py` — MaxMin 多样性挑选。
        -   `uv run scripts/positional_analogue_scanner.py` — 取代位点的系统性位点类似物扫描。
        -   `uv run scripts/ring_system_analyzer.py` — 提取环系及其频次分布。
        -   `uv run scripts/stereoisomer_enumerator.py` — 枚举未定义手性中心及双键顺反异构体。

2.  **物理方法 vs ML 基准对比、Delta-Learning 与前瞻候选打分**

    -   **参考指南**：
        -   `references/prospective_scoring_and_physics_benchmarking.md` — 在对比物理方法与机器学习（`--eval-split test`）、校准多变量 $\Delta$-ML 或跨多终点对前瞻类似物打分时阅读。
        -   `references/model_persistence_and_inference.md` — 在序列化/加载 `.joblib` 模型包以及校验 Tanimoto 适用域时阅读。
    -   **标准可执行脚本**：
        -   `uv run scripts/physics_ml_comparator.py` — 将物理打分（对接 $\Delta G$、张力能 $\Delta E_{\text{strain}}$）与 ML 预测并排对比（`--eval-split test`），并拟合校准后的多变量 $\Delta$-ML 回归（$\hat{y} = w_0 + w_{\text{ml}}\hat{y}_{\text{ml}} + w_{\text{dock}}(-\Delta G_{\text{dock}}) + w_{\text{strain}}\Delta E_{\text{strain}}$）。
        -   `uv run scripts/predict_potency.py` — 加载 `.joblib` 模型包，对新 SMILES 打分并输出适用域校验结果。

3.  **匹配分子对（MMPA）、活性悬崖与归因热图**

    -   **参考指南**：
        -   `references/small_n_qsar_and_regularization.md` — 在执行 Hussain-Rea MMPA 碎裂、SALI 活性悬崖检测或匹配分子对差值分布分析时阅读。
        -   `references/standard_agy_science_integration.md` — 在生成逐原子相似性归因热图或与同族 `rdkit-*` 技能联动时阅读。
    -   **标准可执行脚本**：
        -   `uv run scripts/mmpa_sar_analysis.py` — Hussain-Rea 匹配分子对碎裂（按原始标准分 $|\mu_\Delta| / \sigma_\Delta$ 排序高频转化）、拓扑匹配分子对偏移分析（`--min_similarity 0.60`、`--plot <out.png>`、`--paired_x_col <Delta_CNS_MPO|Delta_cLogP|Delta_TPSA|Delta_MW|Delta_RotB>`，由智能体按该系列优化主轴选取），以及 SALI 活性悬崖检测。
        -   `uv run scripts/similarity_map_generator.py` — 在二维结构图上叠加逐原子归因与性质热图。

4.  **科研报告撰写与多面板可视化**

    -   **参考指南**：`references/scientific_reporting_and_visualization.md` — 在绘制多面板科研图（`plot_archetypes.py`）、MPO 雷达图或组装报告时阅读。
    -   **标准可执行脚本与自定义绘图样式规则**：
        -   始终使用脚本自带的 `--plot` 参数（`mmpa_sar_analysis.py --plot`、`congeneric_series_ml.py --plot_parity --plot_coefficients`）及 `uv run scripts/plot_archetypes.py`，而非手写自由风格的 Matplotlib 绘图。若确需自定义绘图，请从 `../rdkit_general/scripts/compat.py` 导入样式助手（`from compat import PUBLICATION_PALETTE, apply_publication_spines, set_safe_plot_style; set_safe_plot_style()`），并在每个坐标轴上调用 `apply_publication_spines(ax)`。
        -   `uv run scripts/mpo_pareto_radar.py` — 绘制归一化多参数优化（MPO）雷达图与 Pareto 前沿叠加图以对比候选分子画像。
        -   `uv run scripts/report_builder.py` — 组装内嵌图表的分章节 Markdown 交付报告。

--------------------------------------------------------------------------------

## 渐进式执行规程

1.  **查阅领域参考**：阅读 `references/` 中对应的参考指南，加载 CLI 参数与建模防线。
2.  **严格隔离数据划分并训练（`congeneric_series_ml.py`）**：严格保持 `train_cv` 与 `held_out_test` 分离（`--eval-split test`；绝不在混合的 train+test 集上评估），并按 Tukey HSD 为模型分层。
3.  **物理 vs ML 基准对比（100% 系列覆盖）**：若请求涉及物理打分或分子对接，先用 `../cheminformatics_physics/scripts/molecular_docking_vina.py --workers 4` 对 100% 系列执行批量对接，再运行 `physics_ml_comparator.py --eval-split test`（将对接能与张力能分别独立汇报，同时给出校准后的多变量 $\Delta$-ML）。
4.  **对前瞻候选打分并汇总发现**：使用 `predict_potency.py` 对新设计分子打分，并在输出目录汇总评估指标、GFM 表格及生成图表。
