---
name: cheminformatics-physics
description: >-
  模拟三维分子物理、构象系综与 CADD 工作流：pH 依赖的配体与受体质子化、ETKDGv3 三维构象生成、二面角/弛豫 PES 扭转扫描、AutoDock Vina/smina 分子对接、配体构象张力能、PROTAC/大环三维几何以及 OpenMM 分子动力学模拟。
metadata:
  publisher: google
---

# RDKit 分子物理与三维 CADD 中心（`cheminformatics-physics`）

## 前置条件

1.  **`rdkit-general`**：在运行本技能中的任何工作流之前，请先阅读 `rdkit-general` 技能。
2.  **`uv`**：阅读 `uv` 技能并按照其安装配置说明，确保 `uv` 已安装并位于 PATH 中。始终以 `uv run /path/to/script.py ...`（或 `python3 /path/to/script.py ...`）执行技能脚本；**绝不要**运行 `uv run python3 /path/to/script.py`，因为在 `uv run` 之后放置 `python3` 会绕过脚本的 PEP 723 `# /// script` 依赖声明块。
3.  **用户告知**：如果工作区根目录下尚不存在 `.licenses/cheminformatics_physics_LICENSE.txt`，则 (1) 醒目提醒用户本技能依赖的工具与数据源的使用条款，随后 (2) 创建该文件记录告知文本与时间戳：
    -   **AutoDock Vina**：Apache 2.0 (Trott & Olson 2010; Eberhardt et al. 2021)
    -   **Open Babel**：GPLv2 (https://openbabel.org/; O'Boyle et al. 2011)
    -   **OpenMM & PDBFixer**：MIT 与 LGPL (Eastman et al. 2017)
    -   **OpenFF Sage**：Open Force Field Initiative (MIT)
    -   **RCSB PDB** (https://www.rcsb.org/pages/policies)，当 `--receptor` 为 4 字母 PDB ID 时使用

## 核心规则

-   **共享基础规则**：遵循 `../rdkit_general/SKILL.md` 中的全部核心规则。
-   **解耦质子化与用户指定的替代方法**：在将受体和小分子配体送入下游对接或模拟脚本**之前**，务必先完成质子化。默认使用 `scripts/protonate_ligands.py`（Open Babel `OBPhModel::CorrectForPH`）处理小分子，使用 `scripts/protonate_receptor.py`（OpenMM `Modeller` + `PDBFixer`）处理蛋白受体。如果用户要求改用其他质子化方法或外部工具（如 Dimorphite-DL、Epik、Marvin `cxcalc`、OpenEye `fixpka`、PROPKA、PDB2PQR、`reduce` 或自定义规则），请先运行用户指定的工具生成已质子化的 `.sdf`/`.csv` 或 `.pdb`/`.pdbqt` 文件。下游消费脚本（`scripts/molecular_docking_vina.py`、`scripts/run_openmm_simulation.py` 等）直接接收已完成质子化的体系，而不在内部隐式执行质子化。
-   **100% 全系列覆盖与批量核验**：在执行三维构象生成、Vina 对接或张力能计算时，绝不可随意对化学系列下采样。务必等待所有批量任务完全结束，并核实输出的 CSV/SDF 文件包含全部预期记录后，再执行下游 ML 对比或撰写报告。

--------------------------------------------------------------------------------

## 任务到领域路由目录

将用户目标匹配至下方领域，**阅读对应参考指南**，并从 `scripts/` 执行脚本：

1.  **质子化、构象系综、PES 扭转扫描、力场与基于结构的对接**

    -   **参考指南**：
        -   `references/3d_geometry_and_forcefields.md` — 在生成 ETKDGv3 构象系综、用 MMFF94s/UFF 能量最小化、计算 RMSD / 扭转指纹偏差（TFD）聚类，或计算三维形状描述符（PMI、回转半径、3D PSA）时阅读。
        -   `references/relaxed_pes_strain_and_docking.md` — 在目标 pH 下对小分子配体或蛋白受体进行质子化、执行波前弛豫 PES 扭转扫描、计算结合构象张力能（$\Delta E_{\text{strain}}$），或使用 AutoDock Vina/smina 分子对接时阅读。
    -   **标准可执行脚本**：
        -   `uv run scripts/protonate_ligands.py` — 独立的 pH 依赖小分子质子化工具（经由 Open Babel `OBPhModel::CorrectForPH` 的 `--ph 7.4`）、pH 窗口微态枚举（`--enumerate-microstates`）、三维 ETKDGv3 嵌入（`--embed-3d`）以及 `.sdf`/`.csv`/`.pdbqt` 导出。（若用户要求替代质子化方法，请改用该工具生成已质子化的 `.sdf`/`.csv`。）
        -   `uv run scripts/protonate_receptor.py` — 独立的 pH 依赖蛋白/受体质子化工具（经由 OpenMM `Modeller` + `PDBFixer` 的 `--ph 7.4`）、溶剂与 altLoc 清理、口袋质心计算（`--ligand-resname`）以及 `.pdb`/`.pdbqt` 导出。（若用户要求替代受体质子化方法，请改用该工具生成已质子化的 `.pdb`/`.pdbqt`。）
        -   `uv run scripts/molecular_docking_vina.py` — 接收已质子化受体（`.pdb` 或 `.pdbqt`）与已质子化配体（`.sdf`、`.mol`、`.csv`、`.smi` 或已质子化 SMILES），运行 Vina/smina 对接，并计算同态结合构象张力能（批量系列对接使用 `--workers 4`）。
        -   `uv run scripts/generate_3d_conformers.py` — ETKDGv3 构象系综生成，结合 MMFF94s/UFF 能量最小化与 RMSD 去重。
        -   `uv run scripts/torsion_drive_scanner.py` — 基于波前传播的弛豫 PES 扭转驱动扫描。
        -   `uv run scripts/torsion_fingerprint_deviation.py` — 基于内部二面角的 TFD 矩阵与构象聚类。
        -   `uv run scripts/compute_3d_descriptors.py` — 三维构象几何与形状描述符（PMI、回转半径、球度、非球度、惯性形状因子以及大环构象采样）。

2.  **OpenMM 分子动力学与轨迹分析**

    -   **参考指南**：`references/openmm_molecular_dynamics.md` — 在使用 OpenFF Sage（`openff-2.2.0`）对配体参数化、选择 `--charge-method auto` 与 `am1bcc`，或运行 OpenMM MD 与轨迹分析时阅读。
    -   **标准可执行脚本**：
        -   `uv run scripts/run_openmm_simulation.py` — 基于 OpenMM 与 OpenFF Sage 的端到端小分子 MD 与物理弛豫。
        -   `uv run scripts/openmm_trajectory_analyzer.py` — 分析多帧轨迹（RMSD、RMSF、TFD、Butina 聚类及代表性中心构象导出）。

--------------------------------------------------------------------------------

## 渐进式执行规程

1.  **查阅领域参考**：对上述目标参考指南调用 `view_file`，掌握 CLI 语法、力场参数与电荷方法规则。
2.  **质子化、结构与电荷准备**：在对接或模拟之前，使用 `protonate_ligands.py`（Open Babel）与 `protonate_receptor.py`（OpenMM + PDBFixer）在目标 pH（`--ph 7.4`）下分配生理质子化态（若用户指定其他工具则用替代工具），再将生成的已质子化 `.sdf`/`.csv` 与 `.pdb`/`.pdbqt` 文件传入下游脚本。在力场最小化或 OpenMM 参数化前确保已添加显式氢（`Chem.AddHs`）并具备三维 ETKDGv3 坐标（`--charge-method auto` 在安装了 AmberTools `sqm` 时使用 AM1-BCC，否则回退至 RDKit MMFF94 并输出显式警告；传入 `--charge-method am1bcc` 则强制要求 AM1-BCC）。
3.  **执行模拟/对接并核验输出**：运行 `scripts/` 中的指定脚本，确认磁盘上所有输出 SDF/CSV/PDB 文件均已完整写入。
4.  **以 Markdown 汇总发现**：在输出目录中使用 GFM 表格与生成的图表总结对接亲和力（$\Delta G$）、张力能（$\Delta E_{\text{strain}}$）、二面角势垒或 MD 轨迹指标（参见 `../rdkit_general/references/reporting_and_nomenclature_invariants.md`）。
