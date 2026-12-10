---
name: cheminformatics-reactions
description: >-
  提出并建模有机反应、逆合成、多步合成路线、分子内环化与 Reaction SMARTS：优先检索实验先例、验证原子守恒、前手性（pro-R/pro-S、Re/Si）、同位性、1H/13C NMR 等价性及立体发生，并渲染二维弯箭头反应机理图。
metadata:
  publisher: google
---

# RDKit 化学反应与机理弯箭头（`cheminformatics-reactions`）

## 前置条件

1.  **`rdkit-general`**：在运行本技能中的任何工作流之前，请先阅读 `rdkit-general` 技能。
2.  **`uv`**：阅读 `uv` 技能并按照其安装配置说明，确保 `uv` 已安装并位于 PATH 中。始终以 `uv run /path/to/script.py ...`（或 `python3 /path/to/script.py ...`）执行技能脚本；**绝不要**运行 `uv run python3 /path/to/script.py`，因为在 `uv run` 之后放置 `python3` 会绕过脚本的 PEP 723 `# /// script` 依赖声明块。
3.  **用户告知**：如果工作区根目录下尚不存在 `.licenses/cheminformatics_reactions_LICENSE.txt`，则 (1) 醒目提醒用户本技能依赖的工具与数据源的使用条款，随后 (2) 创建该文件记录告知文本与时间戳：
    -   **RDKit**：BSD 3-Clause License (Landrum et al.)
    -   **Open Reaction Database (ORD)** (CC BY-SA 4.0, https://open-reaction-database.org)、**PubChem PUG REST** 与 **Google Patents** (https://patents.google.com)，当运行 `../cheminformatics_doc2mol/scripts/precedent_lookup.py` 时使用

## 核心规则

-   **共享基础规则**：遵循 `../rdkit_general/SKILL.md` 中的全部核心规则。
-   **先例优先的反应与合成设计**：在提出任何反应、条件或合成路线之前（除非用户明确另有指示），务必先通过 `uv run ../cheminformatics_doc2mol/scripts/precedent_lookup.py --api all`（`--product "<TARGET_SMILES>"`、`--reaction-smiles "R_SMILES>>P_SMILES"` 或 `--batch-json <steps.json>`）检索 ORD/USPTO 与 Google Patents，并结合同行评审文献（`pubmed-database`、`literature-search-openalex`）。优先采纳或改编已验证的路线与条件（引用 ORD ID、专利号或 DOI/PMID）；仅在确实缺乏可行先例时才做从头设计，并明确标注为建议性拓展步骤。
-   **每步转化均须绘制电子推动弯箭头**：你提出或展示的任何反应、分子内环化或合成步骤，都必须以 `scripts/render_mechanism.py` 生成的带红色（Crimson `#E11D48`）电子推动弯箭头的二维机理图交付。绝不可用直箭头或静态的原料/产物分子网格替代反应转化图。
-   **将辅因子或催化剂介导的反应拆解为基元步骤**：当酶催化或化学催化转化涉及辅因子或催化剂时，绝不可在省略辅因子或催化剂的情况下将净反应画成一步协同反应。务必纳入显式辅因子或催化剂 SMILES（必要时用 `atom_labels` 标注缩写辅基、配体或残基），并分步呈现基元催化循环（活化、底物转化及静息态再生）。

--------------------------------------------------------------------------------

## 1. 几何、立体化学与残基一致性不变量

完整贝塞尔曲线方程、字形排斥半径（$r_{\text{glyph}}$）、双键法向净距（$0.24\text{ cm}$）及氨基酸残基 SMILES 模板见 `references/mechanism_arrow_geometry.md`。

1.  **反应取向与 Kekulé 一致性（`--auto-rotate` 与 `scripts/rotation_solver.py`）**：在 CLI 传入 `--auto-rotate`（或在 JSON/YAML 中设 `"auto_rotate": true`），自动为反应物求解 12 角度 ChemDraw/IUPAC 取向，并为产物执行 MCS 最小 RMSD 骨架对齐。`render_mechanism.py` 会自动为芳香反应物选择与弯箭头一致的 Kekulé 共振结构、在芳香产物中保持箭头后的 Kekulé 键级，并通过基于 `CompareAny` MCS 的二维 $O(2)$ Procrustes 对齐产物环骨架，避免环系（例如 $\text{NAD}^+ \leftrightarrow \text{NADH}$）相对反应物发生镜像翻转。
2.  **显式氢（`add_h`）、虚拟标签（`atom_labels`）与氨基酸侧链身份闸门**：
    -   只要弯箭头起点或终点落在 $\text{C}-\text{H}$ 或杂原子 $-\text{H}$ 键上，就必须传入 `add_h: {"r1": parent_atom_idx}`；短程分子内质子转移请省略 `"side"`，以便 `compute_attack_bezier` 选择直接的内侧弧线。
    -   为虚拟连接点（`*`）提供 `atom_labels: {atom_idx: "Label"}`。
    -   **氨基酸侧链身份闸门**：`verify_mechanism_with_electron_graph` 会强制校验——任何 `name` 或 `atom_labels` 指向标准氨基酸残基的分子必须使用其真实官能团（如 `His` 用 `*c1cnc[nH]1` / `*c1c[nH+]c[nH]1`、`Asp`/`Glu` 用 `*CC(=O)[O-]` / `*C(=O)[O-]`、`Cys` 用 `*CS` / `*C[S-]`、`Ser` 用 `*CO`、`Lys` 用 `*CC[NH3+]`；全部 20 种残基模板见 `references/mechanism_arrow_geometry.md`）。
3.  **无碰撞净距与环外扇区**：
    -   断键弯箭头与双键保持 $0.24\text{ cm}$ 法向偏移（单键为 $0.14\text{ cm}$）。
    -   除非**两条**键都属于同一个环，否则禁止箭头向环中心内弯；环外迁移必须严格留在开放的环外扇区。
    -   每次运行都要检查 `render_mechanism.py` 打印的 `[AUDIT]` 行；CLI 调用默认开启 `strict_audit=True`，任何键、字形或箭头间净距不达标都会返回非零退出码。

--------------------------------------------------------------------------------

## 2. 标准可执行脚本与参考指南

### 参考指南（`references/`）

-   `references/mechanism_json_recipes.md` — 在编写 JSON/YAML 机理规格、选用 5 种箭头类型（`attack`、`bond_cleave`、`bond_to_bond`、`bond_to_atom`、`lone_pair_to_bond`）、单电子鱼钩箭头（`"electrons": 1`）、多步级联（`"steps": [...]`）、环形催化循环（`"mode": "catalytic_cycle"`）或调用 `compile_clean_reaction` Python API 时阅读。
-   `references/mechanism_arrow_geometry.md` — 在微调贝塞尔箭头几何、`--auto-rotate`、`add_h` 或核验标准氨基酸侧链身份闸门 SMILES 模板时阅读。
-   `references/atom_conservation_and_smarts_verification.md` — 在校验反应计量比（`verify_atom_conservation.py`）、编写分子内 Reaction SMARTS、根据原子映射 SMILES 自动合成电子推动弯箭头（`ReactionVerifierEngine.solve_arrows_from_mapped_smiles`），或运行 `ElectronGraph`（含 `strict_lewis=True` 偶极规范化与 Tier 4 Bredt 规则桥头张力检查）及 6 层 `ReactionSMARTSValidator` 时阅读。
-   `references/reaction_catalog_100.md` — 在查阅 100 个人名有机反应机理与 SMILES 模板时阅读。

### 标准可执行脚本（`scripts/`）

-   `uv run scripts/render_mechanism.py` — 通过 RDKit + LaTeX/TikZ 将反应机理 JSON/YAML 规格编译为 300 DPI PNG（`--rxn-json`、`--rxn-yaml`、`--out-dir`、`--auto-rotate`）。
-   `uv run scripts/reaction_to_cdxml.py` — 生成 ACS Document 1996 风格的 ChemDraw（`.cdxml`）单步与多步反应路线图（`--json`、`--output`）。
-   `uv run scripts/verify_atom_conservation.py` — 校验反应计量比、重原子守恒（$\Delta C = 0$）与环数变化（`--precursor`、`--product`、`--byproducts "2*H2O"`、`--strict-hydrogen`）。
-   `uv run scripts/reaction_smarts.py` — 生成、执行 6 层校验并转换 Reaction SMARTS（`--smarts`、`--intramolecular`、`--make-intramolecular`、`--list-templates`）。
-   `uv run scripts/electron_graph.py` — 形式图论反应校验与电子推动引擎：Dugundji–Ugi 自动弯箭头合成（`solve_arrows_from_mapped_smiles`）、严格 Lewis 偶极规范化（`strict_lewis=True`）以及立体化学检查（旁观手性中心保持、$sp^2$ 平面化、$S_N2$ 构型翻转/保持/外消旋、前手性 $sp^2$/$sp^3 \to sp^3$ 的 `Re`/`Si` 与 `R`/`S` 立体发生、烯烃 $E/Z$ 以及 Bredt 规则 $S = x + y + z < 7$ 桥头张力；见 `references/atom_conservation_and_smarts_verification.md`）。
-   `uv run scripts/prochirality.py` — 识别 $sp^3$（`pro-R`/`pro-S`）与 $sp^2$（`Re`/`Si`）前手性、判定配体/面同位性（`homotopic`、`enantiotopic`、`diastereotopic`）、计算快交换立体同位 ${}^{1}\text{H}$ / ${}^{13}\text{C}$ NMR 对称类（`achiral_classes_by_element`）并校验反应立体发生（`--smiles`、`--precursor`、`--product`、`--chiral-catalyst`）。
-   `uv run scripts/rotation_solver.py` — 多目标反应物取向与 MCS 产物对齐求解器。
-   `uv run scripts/eln_reaction_table.py` — 计算化学计量电子实验记录本（ELN）投料表（当量、质量、体积、限量试剂、理论收率）。
-   `uv run scripts/build_gallery.py` — 编译已渲染机理图的交互式 HTML 画廊（`scripts/reactions_data.py` 与 `scripts/reaction_specs_100.py` 存放 100 个反应的数据库与箭头坐标）。

--------------------------------------------------------------------------------

## 3. 核心 JSON 与分子内 SMARTS 配方

### A. 最小分子内环化示例（`scripts/render_mechanism.py`）

```json
{
  "id": "lactonization",
  "title": "Intramolecular Lactonization",
  "r1": {"smi": "[O-:1]CCC[C:2](=O)[Cl:3]"},
  "p1": {"smi": "O=C1CCCO1"},
  "cond": {"top": "Et3N, THF", "bottom": "-Cl-"},
  "arrows": [
    {"type": "attack", "src": ["r1", ":1"], "tgt": ["r1", ":2"]},
    {"type": "bond_cleave", "mol": "r1", "bond": [":2", ":3"], "tgt": ":3"}
  ]
}
```

```bash
uv run scripts/render_mechanism.py --rxn-json scratch/cyclization.json --out-dir ./images --auto-rotate
```

### B. 分子内 Reaction SMARTS 括号规则（`scripts/reaction_smarts.py`）

在 RDKit Reaction SMARTS 中，顶层点号（`.`）表示彼此独立的反应物分子（`GetNumReactantTemplates() > 1`）。对于**单个双官能团前体的分子内关环**，不相连的反应官能团**必须包裹在外层圆括号内**：

-   ❌ **错误（分子间二聚陷阱）**：`[C:1](=[O:2])[OH].[N;H1:3]>>[C:1](=[O:2])[N:3]`
-   ✅ **正确（分子内关环）**：`([C:1](=[O:2])[OH].[N;H1:3])>>[C:1](=[O:2])[N:3]`
-   通过 CLI 校验：`uv run scripts/reaction_smarts.py --smarts "<SMARTS>" --intramolecular`

### C. 原子守恒、NMR 对称性与立体发生校验（`scripts/verify_atom_conservation.py` 与 `scripts/prochirality.py`）

在定稿任何建议转化前，务必验证 $\Delta C = 0$、重原子守恒、快交换立体同位 ${}^{1}\text{H}$ / ${}^{13}\text{C}$ NMR 对称类（`achiral_classes_by_element`，假定单键快速旋转且处于单一非对映异构状态）以及立体发生合法性（拒绝同位中心上的虚假 `@`/`@@` 手性并核验 `pro-R`/`pro-S` 或 `Re`/`Si` 前手性）。绝不可仅凭 `Chem.CanonicalRankAtoms` 统计环状或手性分子的 ${}^{1}\text{H}$ NMR 峰数——即使提供三维坐标，它也无法区分同一碳上的非对映异位 $-\text{CH}_2-$ 质子：

```bash
uv run scripts/verify_atom_conservation.py \
    --precursor "<PRECURSOR_SMILES>" --product "<PRODUCT_SMILES>" \
    --reaction-type amide --macrocycle-size 12

uv run scripts/prochirality.py --smiles "<SMILES>"
uv run scripts/prochirality.py --precursor "<PRECURSOR_SMILES>" --product "<PRODUCT_SMILES>"
```

--------------------------------------------------------------------------------

## 4. 可视化交付规程

1.  始终完成编译（`scripts/render_mechanism.py`）、确认 `[AUDIT]` 零碰撞，并使用绝对路径将机理 PNG 嵌入 Markdown 报告产物（`![Reaction Mechanism](/abs/path/to/reaction_diagram.png)`）。
2.  将机理分析、原子守恒审计与先例引用整合撰写至输出目录中的 Markdown 总结。
