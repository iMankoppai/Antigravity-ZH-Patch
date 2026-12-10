---
name: cheminformatics-cofolding
description: >-
  对蛋白-配体、蛋白-DNA/RNA 以及共价抑制剂复合物执行共折叠：准备 AlphaFold 3 JSON、Boltz-2 YAML 与 Boltz API（boltz-2.1）输入，从 mmCIF/PDB 提取结合态配体构象，并计算三维蛋白-配体相互作用指纹（PLIF）与药效团重叠度。
metadata:
  publisher: google
---

# RDKit 生物分子共折叠中心（`cheminformatics-cofolding`）

## 前置条件

1.  **`rdkit-general`**：在运行本技能中的任何工作流之前，请先阅读 `rdkit-general` 技能。
2.  **`uv`**：阅读 `uv` 技能并按照其安装配置说明，确保 `uv` 已安装并位于 PATH 中。始终以 `uv run /path/to/script.py ...`（或 `python3 /path/to/script.py ...`）运行技能脚本；**绝不要**运行 `uv run python3 /path/to/script.py`，因为在 `uv run` 之后放置 `python3` 会绕过脚本的 PEP 723 `# /// script` 依赖声明块。
3.  **引擎就绪检查与许可确认（`scripts/check_cofolding_setup.py`）**：在执行共折叠推理之前，先运行 `uv run scripts/check_cofolding_setup.py` 并提示用户（除非用户已明确指定引擎和条款）：
    -   **如果检测到 AlphaFold 3 权重（`af3.bin.zst`）**（通过 `--model-dir`、`AF3_MODEL_DIR` 或 `~/.cache/alphafold3`）：请用户确认是依照 **Google DeepMind AlphaFold 3 Model Parameters Terms of Use（仅限非商业用途）** 运行 **AlphaFold 3**（`--accept-af3-terms`），还是运行 **Boltz-2（`--engine boltz2`，MIT 许可，商用安全）**，或是运行托管的 **Boltz API（`--engine boltz-api`，`boltz-2.1`）**。
    -   **如果未检测到 AlphaFold 3 权重**：询问用户希望 (a) 提供包含 `af3.bin.zst` 的本地 `--model-dir`（或设置 `AF3_MODEL_DIR`），(b) 运行 **Boltz-2（`--engine boltz2`，MIT 开源权重）**，或 (c) 运行托管的 **Boltz API（`--engine boltz-api`，`boltz-2.1`）**。当用户请求 `--engine af3` 时，未经询问绝不可静默替换为 Boltz-2。
    -   **Boltz API 凭据（`--engine boltz-api`，可选）**：使用托管 Boltz API（`https://api.boltz.bio`，模型 `boltz-2.1`）时，通过 `credentials` 技能检查 `grep -sq "^BOLTZ_API_KEY=" ~/.env`（可选环境变量 `BOLTZ_BASE_URL` 默认为 `https://api.boltz.bio`）。正式密钥（`sk_bc_*_live_*`）执行 GPU 推理并返回真实结构及 `binding_confidence` 与 `optimization_score`；测试密钥（`sk_bc_*_test_*`）返回零成本合成占位符用于流水线测试。绝不要打印或查看 `~/.env` 的内容；`scripts/check_cofolding_setup.py` 与 `scripts/run_cofolding_inference.py` 会通过 `python-dotenv` 自动加载 `~/.env`。
    -   **OpenProtein 凭据（`--engine esmfold2`，可选）**：使用 OpenProtein ESMFold2 引擎时，通过 `credentials` 技能检查 `grep -sq "^OPENPROTEIN_USERNAME=" ~/.env && grep -sq "^OPENPROTEIN_API_KEY=" ~/.env`。绝不要打印或查看 `~/.env` 内容；`scripts/check_cofolding_setup.py` 与 `scripts/run_cofolding_inference.py` 会通过 `python-dotenv` 自动加载 `~/.env`。
    -   将已接受的许可告知文本与时间戳记录至 `.licenses/cheminformatics_cofolding_LICENSE.txt`。

## 核心规则

-   **共享基础规则**：遵循 `../rdkit_general/SKILL.md` 中的全部核心规则。
-   **CPU / Apple Silicon 执行（`--skip-data-pipeline`）**：不要在纯 CPU 或 Apple Silicon 主机上跳过共折叠；在没有 NVIDIA GPU 时传入 `--skip-data-pipeline`（`--msa-free` / `msa: empty`），使 `run_cofolding_inference.py` 自动启用 CPU/MPS 标志，或使用 `--engine boltz-api` 将结构与结合推理卸载至 Boltz 云端 API。
-   **100% 全量数据集处理**：对系列中全部定量标注化合物执行完整处理，并对所有前瞻性专利结构逐一打分，严禁随意抽样。
-   **严格披露引擎与许可证**：检查 `inference_metadata.json` / `confidence_summary.json`，明确报告生成三维复合物所用的共折叠引擎（**AlphaFold 3**、**Boltz-2**、**Boltz API (`boltz-2.1`)** 或 **ESMFold2**）及其许可证。
-   **显式指定配体链（`--ligand-chain`）**：使用 `scripts/extract_cofolded_complex.py` 提取构象或接触时，只要已知就务必显式传入 `--ligand-chain` 与 `--ligand-smiles`，避免将蛋白链误识别为小分子配体。

--------------------------------------------------------------------------------

## 任务到领域路由目录

将用户目标匹配至下方领域，**阅读对应参考指南**，并从 `scripts/` 执行对应脚本：

1.  **环境检查、输入准备与多引擎推理**

    -   **参考指南**：`references/af3_input_schema_and_ligands.md` — 在准备 AF3 JSON、Boltz-2 YAML 或 Boltz API（`boltz-2.1`）JSON 输入、共价 `bondedAtomPairs`、口袋约束（`--pocket-residues`）、DNA/RNA 双链、RDKit 3D 预检，或解析 `af3`、`boltz2`、`boltz-api` 与 `esmfold2` 的多引擎权重/缓存时阅读。
    -   **标准可执行脚本**：
        -   `uv run scripts/check_cofolding_setup.py` — 诊断容器运行时、GPU/MPS 可用性以及已安装的引擎/权重/API 凭据。
        -   `uv run scripts/prepare_cofolding_input.py` — 为蛋白、SMILES/CCD 配体、DNA/RNA 及共价复合物生成 AF3 JSON（`--output-json`）、Boltz-2 YAML（`--output-boltz-yaml`）和 Boltz API JSON（`--output-boltz-api-json`），并附带 RDKit 3D 构象预检。
        -   `uv run scripts/run_cofolding_inference.py` — 执行共折叠推理（`--engine {af3,boltz2,boltz-api,esmfold2,auto}`、`--json-path`、`--output-dir`、`--boltz-model`、`--num-samples`）。

2.  **构象提取、PLIF 接触与药效团重叠分析**

    -   **参考指南**：`references/af3_cadd_and_pose_analysis.md` — 在从 mmCIF/PDB 提取预测配体构象、计算三维蛋白-配体相互作用指纹（PLIF）或评估三维药效团特征图重叠度时阅读。
    -   **标准可执行脚本**：
        -   `uv run scripts/extract_cofolded_complex.py` — 从输出 mmCIF/PDB 提取预测配体，还原精确键级并汇总置信度/结合指标（`--ligand-chain`、`--ligand-smiles`、`--output-sdf`、`--output-csv`）。
        -   `uv run scripts/compute_plif.py` — 基于 mmCIF/PDB 复合物计算蛋白-配体相互作用指纹（氢键、$\pi$-堆积、盐桥、疏水接触）。
        -   `uv run scripts/feature_map_3d_scorer.py` — 计算对齐构象间的三维 RDKit 药效团特征图重叠度。

--------------------------------------------------------------------------------

## 渐进式执行规程

1.  **检查环境并确认引擎**：运行 `uv run scripts/check_cofolding_setup.py` 并确认引擎选择（`af3`、`boltz2`、`boltz-api` 或 `esmfold2`；见 `references/af3_input_schema_and_ligands.md`）。
2.  **准备输入并运行推理**：运行 `prepare_cofolding_input.py`（`--output-json`、`--output-boltz-yaml`、`--output-boltz-api-json`、`--msa-free`），随后执行 `run_cofolding_inference.py`。
3.  **提取构象与解析相互作用**：运行 `extract_cofolded_complex.py`（显式提供 `--ligand-chain` 与 `--ligand-smiles`）及 `compute_plif.py`。
4.  **以 Markdown 汇总发现**：在输出目录撰写 Markdown 摘要，明确报告实际使用的共折叠引擎、`iptm`、`plddt`、Boltz `binding_confidence` / `optimization_score`（经由 `boltz-api` 运行时）、结合接触以及 GFM 表格。
