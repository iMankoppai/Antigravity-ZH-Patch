---
name: sirius
description: >-
  对单个单电荷 MS2 前体离子的候选分子式进行排序，并用碎片分子式注释其碎片峰（支持从头预测或针对已知分子式计算）。适用于 MS2 谱图背后的分子式未知或需要确证，或需要用分子式解释碎片峰的场景。不适用于纯 MS1 谱图、多电荷或自由基前体离子，也不适用于结构鉴定。
metadata:
  publisher: google
---

# SIRIUS MS2 分子式鉴定与裂解树（SIRIUS MS2 Formula Identification & Fragmentation Trees）

对 SIRIUS 6.2.2 的轻量封装：所有化学计算（分子式分解、裂解树打分、碎片峰指认）均由 SIRIUS 完成；封装脚本仅负责输入输出格式转换。

## 前置条件

1. **`uv`**：确保已安装 `uv` 且位于 `PATH` 中（仅在缺少 `uv` 时阅读 `uv` 技能）。
2. **SIRIUS 6.2.2 与 `ExtractTrees.jar`**（锁定版本）：位于 `--binary_install_directory`（`sirius*/bin/sirius` 和 `ExtractTrees.jar`），或在指定 `--auto_setup yes` 时下载至该目录（SIRIUS Linux x64 构建包内置了独立的 Java 21 JRE，`ExtractTrees.jar` 来自 https://github.com/google-deepmind/extract_frag_trees）。SIRIUS 6.2.2 版本已超出官方支持周期，不再接收缺陷修复或安全补丁。使用不受支持的版本可能会引入安全漏洞或兼容性问题，从而影响本技能的运行效果与安全性。用户须自行负责维持依赖项处于受支持且安全的状态，并承担使用不受支持版本带来的任何风险。

## 核心规则

- **仅限单体离子**：必须传入单电荷单体离子（对于多聚体前体如 `[2M+Na]+`，请传入 `adduct-mass` 技能输出的 `monomer_adduct` 和 `monomer_precursor_mz`）；绝不可传入多聚体离子类型或 m/z。传入多聚体 m/z 会导致 SIRIUS 在 2M 附近搜索并返回错误分子式。多电荷前体会被拒绝。
- **选择元素字母表**：纯 MS2 输入不含同位素峰型信息，因此 SIRIUS 无法提供支持或排除 F、Cl、Br、S 或 P 的证据，而且每增加一个元素都会引入近等压（near-isobaric）分子式（例如 C3 对比 SH4，相差 3.4 mDa）。两种错误都可能发生：漏掉真实元素会使正确分子式无法命中，多加元素则会引入大量近等压干扰候选。请依据化合物的已知背景信息（化合物类别、如 HF 或 HCl 等特征丢失）选定元素集，报告所做选择，并对比排名靠前的多个候选物，而不要盲信第 1 名。
- **碎片证据**：SIRIUS 通过低于单体离子的碎片峰区分同一质量的候选分子式。如果谱图中不存在此类碎片峰（例如仅含单体和多聚体离子），请明确告知用户：此时排序完全依赖前体质量，候选分子式并未通过碎片得到区分。
- **`no_candidates`**：如实报告没有符合约束条件的分子式；在重跑前检查前体 m/z 精度、单体离子、加合物及元素字母表。仅报告 SIRIUS 实际返回的分子式。
- **输出处理**：始终通过 `--output` 输出，并用 `jq`（若无 `jq` 则用 Python）检查 JSON 文件。
- **引用与条款**：说明使用了 SIRIUS 6.2.2，引用 Dührkop et al., *Nature Methods* 2019, 16, 299–302 和 Böcker & Dührkop, *J. Cheminf.* 2016, 8, 5，并在通过 `--auto_setup yes` 下载或用户要求时告知 SIRIUS 许可条款（https://github.com/sirius-ms/sirius/blob/v6.2.2/LICENSE.txt，https://bio.informatik.uni-jena.de/software/sirius/）。

## 快速上手

以下标志值为适配示例谱图（参见“数据来源”）的示范参数；每个标志的说明及选值规则见“参数推导”。

从头分子式鉴定（分子式未知）：

```bash
cat > caffeine_ms2.json <<'EOF'
{"schema_version": "ms_peaks_v1", "ms_level": 2, "peaks": [
  {"mz": 83.0604, "intensity": 1530.2},
  {"mz": 110.0714, "intensity": 15741.6},
  {"mz": 138.0664, "intensity": 664590.9},
  {"mz": 151.0984, "intensity": 4084.7},
  {"mz": 163.0617, "intensity": 3028.7},
  {"mz": 177.0162, "intensity": 5723.5},
  {"mz": 195.088, "intensity": 27947.7}
]}
EOF
uv run scripts/sirius_fragmentation.py \
  --peaks_file caffeine_ms2.json \
  --monomer_precursor_mz 195.088 --monomer_adduct "[M+H]+" \
  --profile orbitrap --precursor_tolerance_ppm 10 --fragment_tolerance_ppm 10 \
  --elements CHNOPSFClBrI --bottom_up_search CUSTOM --candidates 10 \
  --binary_install_directory <tools_dir> --auto_setup yes \
  --timeout_s 300 --output sirius_caffeine.json
jq '{status, top_formula_candidate, top_formula_sirius_score,
  fragmentation_trees_status, num_explained_peaks,
  candidates: (.summaries["formula_identifications_top-10.tsv"]
    | map({formulaRank, molecularFormula, SiriusScore})),
  explained_peaks: .explained_peaks[:10]}' sirius_caffeine.json
```

已知分子式（仅计算该分子式的裂解树；沿用上例中的 `caffeine_ms2.json`）：

```bash
uv run scripts/sirius_fragmentation.py \
  --peaks_file caffeine_ms2.json \
  --monomer_precursor_mz 195.088 --monomer_adduct "[M+H]+" \
  --profile orbitrap --precursor_tolerance_ppm 10 --fragment_tolerance_ppm 10 \
  --formula C8H10N4O2 \
  --binary_install_directory <tools_dir> --auto_setup yes \
  --timeout_s 300 --output sirius_caffeine_formula.json
jq '{status, top_formula_candidate, fragmentation_trees_status,
  num_explained_peaks, explained_peaks: .explained_peaks[:10]}' \
  sirius_caffeine_formula.json
```

## 输入说明

- **格式**：以 `ms_peaks_v1` JSON 文件提供单张 MS2 谱图（UTF-8，支持带 BOM）：`{"schema_version": "ms_peaks_v1", "ms_level": 2, "peaks": [{"mz": ..., "intensity": ...}, ...]}`，需满足有限值 `mz > 0`、`intensity >= 0`（绝对或相对尺度均可），至少一个正强度峰，且按严格递增 m/z 排列、无重复。每个峰对象必须且仅包含 `mz` 和 `intensity` 两个键（任何其他键会报 `INVALID_PEAKS_SCHEMA`）；其他顶层键将被忽略。
- **其他输入**（粘贴的峰列表、`.mgf` / `.msp` 记录、表格、从图像读取的峰）：请自行写入上述格式。精确输入：按实测原样复制每个峰（不增删、不四舍五入）。重复 m/z 请先使用谱图预处理工具合并。
- **元数据**：前体 m/z、加合物（离子类型）、极性与 MS 级别只能取自用户或谱图文件。若未提供，请向用户获取或报告缺失；绝不默认假定为 `[M+H]+`、正离子模式或 MS2。

## 参数推导

调用方需获取**测量元数据**（带 `d` 位小数的报告前体 m/z、加合物、极性、MS 级别、仪器类型、以 ppm 计的前体和碎片质量精度）以及**运行环境信息**（安装目录、下载与网络许可、时间预算），本技能本身无法得知这些信息；调用方只能从用户、谱图文件或环境中取值。调用方按以下规则选定每个标志；凡在缺乏所依赖信息的前提下选定的值均为假设，必须作为假设予以报告。单个建议值是针对所述目标的推荐选择，而非默认硬编码；目标不同时应相应调整。

所有参数均须显式传入，无内置默认值。条件标志仅在所述上下文中有效，在其他上下文中会被拒绝。每项依次给出标志的含义与取值范围，随后以**推导规则**给出选值方法。

- **`--peaks_file`**（必填）：MS2 谱图文件（参见“输入说明”）。
- **`--monomer_precursor_mz`**（必填）：由 `--monomer_adduct` 指定的单电荷单体离子的 m/z（> 0，参见“核心规则”）。**推导规则：** 取自 `adduct-mass` 对报告前体 m/z 和加合物输出的 `monomer_precursor_mz`。
- **`--monomer_adduct`**（必填）：单体离子类型，使用 Fiehn 规范名或 SIRIUS 拼写（参见“支持的加合物”）。**推导规则：** 取自 `adduct-mass` 对报告前体 m/z 和加合物输出的 `monomer_adduct`。
- **`--profile`**（必填）：`orbitrap` 或 `qtof`，用于选择对应仪器的 SIRIUS 打分质量偏差配置。SIRIUS 6.2.2 没有 FT-ICR 配置文件。**推导规则：** Orbitrap 或 FT-ICR 选 `orbitrap`（FT-ICR 数据须在报告中注明传入了 `orbitrap`），Q-TOF 选 `qtof`；仪器未知时选 `qtof`（偏差更宽），并标注为假设。
- **`--precursor_tolerance_ppm`**（必填）：前体最大质量偏差，单位 ppm（> 0）；SIRIUS 会施加 `ppm × 2e-4` Da 的下限，因此在 m/z 200 以下实际窗口宽于 `ppm × m/z`。**推导规则：** 前体精度 + `10^-d / precursor m/z × 1e6`（报告 m/z 可能被截断）；若精度未知，可假设采用 SIRIUS 6.2.2 仪器配置偏差（Orbitrap 或 FT-ICR 为 5 ppm，Q-TOF 或未知仪器为 10 ppm）。窗口过窄会漏掉正确分子式。
- **`--fragment_tolerance_ppm`**（必填）：碎片最大质量偏差，单位 ppm（> 0），同样具有 `ppm × 2e-4` Da 的下限。**推导规则：** 碎片质量精度；若未知，同前体假设。
- **`--elements`**（条件必填：仅在不传 `--formula` 时使用）：不含分隔符或计数的连续元素符号串（`CHNOPSFClBrI`，而非 `C,H,N,O`）。无论从头分解还是 SIRIUS 数据库检索，候选分子式都不会包含字母表之外的元素。在从头预测运行时，字母表必须包含加合物自身的元素（例如 `[M+NH4]+` 需要包含 H、N）；若缺失，报错信息会指明缺少哪些元素。**推导规则：** 根据化合物已知信息选定（参见“核心规则 → 选择元素字母表”）；若一无所知，则使用宽泛字母表 `CHNOPSFClBrI`（仅靠 MS2 数据无法排除卤素），并确保包含加合物自身元素。
- **`--bottom_up_search`**（条件必填：仅在不传 `--formula` 时使用）：`DISABLED`（仅从头分解）、`CUSTOM`（数据库分子式 + 前体 m/z 400 以下的从头分解）或 `BOTTOM_UP_ONLY`（仅数据库分子式）。**推导规则：** 若化合物可能已被收录则用 `CUSTOM`，严格从头预测用 `DISABLED`，已知化合物库内排查用 `BOTTOM_UP_ONLY`。
- **`--candidates`**（条件必填：仅在不传 `--formula` 时使用）：保留并导出的候选分子式个数（> 0）；候选表文件名为 `formula_identifications_top-<n>.tsv`，其中 `n = --candidates`（传入 `--formula` 时 `n = 1`）。**推导规则：** 足够看清第 1 名与后续候选物的差距即可；数量越多耗时越长。
- **`--formula`**（可选）：单个已知中性分子式；此时 SIRIUS 仅计算该分子式的裂解树。传入 `--formula` 时若同时传入 `--elements`、`--bottom_up_search` 或 `--candidates`，会以退出码 `2` 被拒绝。**推导规则：** 仅当分子式已知或已被采纳时传入，并省略上述三个标志；从头鉴定（分子式未知）时省略 `--formula` 并传入 `--elements`、`--bottom_up_search` 和 `--candidates`。
- **`--binary_install_directory`**（必填）：存放 SIRIUS 6.2.2（`sirius*/bin/sirius`）与 `ExtractTrees.jar` 的目录；搭配 `--auto_setup yes` 时缺失的二进制文件会下载至此。两者皆已安装时该目录可为只读。**推导规则：** 调用方的 SIRIUS 安装目录，或允许安装的位置。
- **`--auto_setup`**（必填）：`yes` 在缺失时自动下载 SIRIUS 与 `ExtractTrees.jar`（需要网络）；`no` 绝不下载。**推导规则：** 仅当允许向 `--binary_install_directory` 下载时选 `yes`。
- **`--timeout_s`**（必填）：每个外部步骤的整数秒超时上限（> 0；包含 3 个 SIRIUS/Java 步骤；搭配 `--auto_setup yes` 时，SIRIUS 下载、解压和 `ExtractTrees.jar` 下载也各自受此上限约束）。**推导规则：** 根据时间预算决定；每次调用最多运行 3 个步骤（启用 `--auto_setup yes` 时还会加上下载步骤），较大前体与较宽元素集需要更长时间（大前体可能需数分钟）。
- **`--output`**（必填）：输出 JSON 文件路径；其所在目录必须已存在且可写（在定位、下载或运行 SIRIUS 前预先检查）。空路径、以路径分隔符结尾或已存在目录均会以 `INVALID_ARGUMENTS` 被拒绝。

## 支持的加合物

- **正离子**（Fiehn 规范名与 SIRIUS 拼写一致）：`[M+H]+`、`[M+Na]+`、`[M+K]+`、`[M+NH4]+`、`[M+H-H2O]+`、`[M+H-2H2O]+`、`[M+CH3OH+H]+`、`[M+ACN+H]+`、`[M+ACN+Na]+`、`[M+2ACN+H]+`、`[M+DMSO+H]+`、`[M+2Na-H]+`、`[M+2K-H]+`。
- **负离子**（一致）：`[M-H]-`、`[M-H2O-H]-`、`[M+Cl]-`、`[M+Br]-`、`[M+TFA-H]-`、`[M+Na-2H]-`、`[M+K-2H]-`。
- **拼写存在差异**（Fiehn 规范名 / SIRIUS 拼写，两者皆接受）：`[M+IsoProp+H]+` / `[M+C3H8O+H]+`；`[M+FA-H]-` / `[M+HCOO]-`；`[M+Hac-H]-` / `[M+CH3COO]-`。
- **被拒绝**（`UNSUPPORTED_SIRIUS_ADDUCT`）：多电荷离子、多聚体、`[M]+` / `[M]-`（Fiehn 记法中表示自由基离子，而在 SIRIUS 中代表不同物种）及任何其他拼写。请用 `adduct-mass` 技能获取规范 Fiehn 名称（多聚体则获取单体离子）后传入；切勿篡改加合物本身。

## 输出说明

stdout 清单为单行 JSON，汇总了 `status`、`output_file`、`top_formula_candidate`、`top_formula_sirius_score`、`fragmentation_trees_status`、`tree_summary` 以及峰计数。`--output` JSON（原子写入，绝不残留半成品）包含：

- **`status`**：`success`（已导出第 1 名裂解树）、`no_candidates`（SIRIUS 无报错运行，但没有任何分子式符合前体 m/z、加合物与元素集或指定分子式；属于有效结果）或 `tool_failure`。
- **`computation_metadata`**：`sirius_version` 与 `parameters_used`（科学参数标志值与 `timeout_s`，外加实际传给 SIRIUS 的 `*_passed_to_sirius` 值与 `sirius_config_pinned`）。
- **`summaries`**：`formula_identifications.tsv`（第 1 名行）与 `formula_identifications_top-<n>.tsv`（全部候选物），以字典列表呈现，原样保留 SIRIUS 原始字符串列（`formulaRank`、`molecularFormula`、`adduct`、`precursorFormula`、`SiriusScore`、`TreeScore`、`IsotopeScore`、`numExplainedPeaks`、`explainedIntensity`、`formulaId` 等）。注意：`massErrorPrecursor(ppm)` 对源内丢失离子与金属交换离子（`[M+H-H2O]+`、`[M+2Na-H]+` 等）没有实际意义。
- **`top_formula_candidate`**：第 1 名中性分子式的纯字符串（如 `"C8H10N4O2"`）；`top_formula_sirius_score` 为其 SIRIUS 得分。无候选时两者均为 `null`。
- **`fragmentation_trees_status`**：`"ok"`、`"not computed: <reason>"`（无候选）或 `"failed: <reason>"`。
- **`trees`**：按 `formulaId` 索引的 SIRIUS 裂解树（`molecularFormula`、`formulaRank`、`precursorIonType`、各项得分、`fragments[]`、`losses[]`）；`tree_summary` 记录裂解树数量、分子式列表与第 1 名裂解树的 `formulaId`。
- **`explained_peaks`**：第 1 名裂解树解释的实测碎片峰：`mz`（与输入峰按位完全相等）、`annotation`（中性碎片分子式）、`ionization`（如 `[M + H]+`）、`relative_intensity`（相对于 SIRIUS 处理后谱图最强峰的相对强度，而非输入强度尺度）、`neutral_formula_mass`、`is_precursor`。`annotation` 与 `ionization` 直接取自 SIRIUS 裂解树：对于含加合基团（如 `[M+NH4]+`、`[M+FA-H]-`）或金属交换（如 `[M+2Na-H]+`）的加合物，这两个字段会略去加合基团或其中一个金属原子，因此切勿据此推算离子分子式；完整离子类型见 `tree_summary.top_tree_precursor_ion_type`。对于含加合基团的加合物，丢失加合基团的峰可能未被计入，导致解释覆盖率偏低。
- **`num_explained_peaks`**：`len(explained_peaks)`，含前体峰；`sirius_num_explained_peaks`：SIRIUS 报告的 `numExplainedPeaks`，不含前体峰。

## 错误处理

退出码 `0`：`status` 为 `success` 或 `no_candidates`。退出码 `1`：`tool_failure`（SIRIUS 报错、即使退出码为 0 但日志中出现 `SEVERE` 行、超时、裂解树导出失败或 `--output` 写入失败）。如果 `sirius formula` / `write-summaries` 失败或无法写入 `--output`，不会创建输出文件，且 stdout 输出单行 `{"status": "tool_failure", "skill": "sirius", "output_file": null, "error": "<message>"}`；若仅裂解树导出失败，则会写出输出文件（设置 `output_file`）并保留 SIRIUS 的 `summaries`，而 `trees` / `explained_peaks` 为空。退出码 `2`：在 SIRIUS 运行前即发现输入、参数或环境问题（例如缺失或只读 `--output` 目录触发 `UNWRITABLE_DIRECTORY`，空的/以路径分隔符结尾的/已存在目录的 `--output` 触发 `INVALID_ARGUMENTS`）；stderr 输出 `ERROR_TYPE`、`WHAT_WAS_RECEIVED`、`WHY_REJECTED` 和 `HOW_TO_FIX`。请遵循 `HOW_TO_FIX`，严格保留原始加合物、电荷态、数值与 MS 级别：按原样报告被拒绝的数值，由用户决定是否更换（绝不可改变其符号或量级），并保持 MS1 数据的 MS1 标签不变。遇到 `UNSUPPORTED_SIRIUS_ADDUCT` 后，使用 `adduct-mass` 技能获取规范 Fiehn 名称（`adduct_mass.py neutral-mass` 输出 `canonical_adduct`，多聚体则取 `monomer_adduct` / `monomer_precursor_mz`）并传入，绝不可替换为其他加合物。遇到 `UNSUPPORTED_MS1_SPECTRUM` 后不要报告任何分子式；分子式只能来自成功运行的封装脚本，绝不可直接调用 `sirius` 可执行文件（如 `decomp`）或手工推算。

## 数据来源

示例 MS2 谱图（`caffeine_ms2.json`）：MassBank 记录 `MSBNK-UFZ-UF408903`（*Caffeine; LC-ESI-ITFT; MS2; CE: 35; R=15000; [M+H]+*; Schulze, T. & Krauss, M., Department of Effect-Directed Analysis, Helmholtz Centre for Environmental Research - UFZ GmbH, Leipzig, Germany; Copyright (C) 2017; https://massbank.eu/MassBank/RecordDisplay?id=MSBNK-UFZ-UF408903; MassBank: Neumann, S. et al., *Nucleic Acids Res.* **54**, D601–D606 (2026), https://doi.org/10.1093/nar/gkaf1193），采用 CC BY 许可（记录字段 `LICENSE: CC BY`，无版本号；https://creativecommons.org/licenses/）；全部 7 个 m/z 值与绝对强度已重排为 `ms_peaks_v1` JSON 格式。SIRIUS 6.2.2 二进制文件：AGPL-3.0（https://github.com/sirius-ms/sirius/blob/v6.2.2/LICENSE.txt，https://bio.informatik.uni-jena.de/software/sirius/）。
