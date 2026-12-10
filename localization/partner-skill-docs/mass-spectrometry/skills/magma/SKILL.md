---
name: magma
description: >-
  使用 MAGMa 生成的计算机模拟子结构，对单个候选结构（SMILES）的 MS2 碎片峰进行注释。适用于检验已知候选结构对单电荷质子化、去质子化或常见盐加合物离子的串联质谱的解释程度。不适用于 MS1 谱图、多电荷离子、其他加合物，也不适用于检索或排序候选物。
metadata:
  publisher: google
---

# MAGMa MS2 子结构注释

使用 MAGMa 1.3（commit bfad0cc）通过化学键断裂（含氢重排）从候选分子生成的子结构，对单张 MS2 谱图中的每一个峰进行注释；所有质量、容差窗口与得分均直接来自 MAGMa。

> **若未说明前体 m/z 或加合物，请立即停止。** 在运行任何命令前，请先向用户询问，或报告无法执行注释。这两个值只能取自用户或谱图文件，切勿从文件名、谱图中的某个峰、候选结构或快速上手示例中臆测。

## 前置条件

1. **`uv`**：确保已安装 `uv` 且位于 `PATH` 中（仅在缺少 `uv` 时阅读 `uv` 技能）。

## 核心规则

- **加合物适用范围**：无论前体加合物是什么，MAGMa 始终将所有 MS2 碎片建模为 `[F+nH]+` / `[F-nH]-`，并且仅将未裂解分子建模为 `[M+H]+` / `[M]+` 或 `[M-H]-` / `[M]-`。遇到金属加合物（如 `[M+Na]+`）时，必须在回答中说明此局限，并建议改用能够建模含金属碎片的裂解工具。其他加合物（甲酸加合物、乙酸加合物、`[M+H-H2O]+`、预带电 `[M]+` / `[M]-`）会被拒绝；切勿用受支持的加合物替代（例如用 `[M-H]-` 替代 `[M+FA-H]-`）。
- **结构要求**：仅支持元素 C、H、N、O、F、P、S、Cl、Br 和 I。需传入单个中性、未同位素标记、连通的分子结构（例如传入游离酸或游离碱，而非盐）。对于氨基酸和其他可形成两性离子的化合物，请传入不带电荷的共价形式（例如 `CC(N)C(=O)O`，而不是 `CC([NH3+])C(=O)[O-]`）：MAGMa 会按字面含义处理 `[NH3+]` / `[O-]` 上的氢原子。甜菜碱（betaines）等永久电荷分离物种超出 MAGMa 的中性模型范围。
- **无强度截断、无候选排序**：与 MAGMa 完整流水线不同，这里会对每个输入峰执行匹配（如需过滤低强度峰请先自行处理），且不计算强度加权的候选物总分。输出仅报告计数，不包含覆盖率比例。
- **结果写入文件与 JSON 处理**：始终通过 `--output` 输出结果，并使用 `jq`（若无 `jq` 则使用 Python）检查内容。
- **引用与条款**：报告 MAGMa 结果时，请注明使用了 MAGMa 1.3，引用 Ridder et al., *Rapid Commun. Mass Spectrom.* 2012, 26, 2461-2471 和 Ridder et al., *Anal. Chem.* 2014, 86, 4767-4774，并在通过 `--auto_setup yes` 下载或用户要求时说明 MAGMa 许可条款（https://github.com/NLeSC/MAGMa/blob/bfad0ccf165e4af0b9f69e4a0f9235c0b28576d3/LICENSE）。

## 快速上手

```bash
cat > caffeine_ms2.json <<'EOF'
{"schema_version": "ms_peaks_v1", "ms_level": 2, "peaks": [
  {"mz": 83.0604, "intensity": 0.002302},
  {"mz": 110.0714, "intensity": 0.023686},
  {"mz": 138.0664, "intensity": 1.0},
  {"mz": 151.0984, "intensity": 0.006146},
  {"mz": 163.0617, "intensity": 0.004557},
  {"mz": 177.0162, "intensity": 0.008612},
  {"mz": 195.088, "intensity": 0.042052}
]}
EOF
uv run scripts/run_magma.py \
  --peaks_file caffeine_ms2.json \
  --smiles "Cn1cnc2c1c(=O)n(C)c(=O)n2C" \
  --monomer_precursor_mz 195.088 --precursor_tolerance_ppm 10 \
  --monomer_adduct "[M+H]+" \
  --fragment_tolerance_ppm 10 --fragment_tolerance_da 0.002 \
  --max_broken_bonds 3 --max_water_losses 1 \
  --binary_install_directory <tools_dir> --auto_setup no --timeout_s 120 \
  --output magma_caffeine.json
jq '{summary, precursor_match, adduct_note: .computation_metadata.adduct_note,
  explained: [.explained_peaks[] | {mz, annotation}], unexplained_peaks}' \
  magma_caffeine.json
```

上述参数仅为适配示例谱图（参见“数据来源”）的示范值；每个标志的推导方式请参见“参数推导”。

## 输入说明

- **谱图**：以 `ms_peaks_v1` JSON 文件形式提供单张 MS2 谱图：

  ```json
  {"schema_version": "ms_peaks_v1", "ms_level": 2,
   "peaks": [{"mz": 138.0664, "intensity": 1.0},
             {"mz": 195.088, "intensity": 0.042}]}
  ```

  峰对象必须且仅包含 `mz` 和 `intensity` 两个键（任何其他键都会触发 `INVALID_PEAKS_SCHEMA` 拒绝）；其他顶层键将被忽略。所有峰须满足有限值 `mz > 0`、`intensity >= 0`（至少一个 > 0），且按严格递增 m/z 排列、无重复值。强度可为绝对值或相对值；它们会被复制到输出中，但不影响注释计算。
- **其他格式**（粘贴的峰列表、`.mgf` / `.msp` 数据块、表格、从图像读取的峰）：请自行转换为该格式。精确输入：严格按测量值复制每个峰的 m/z 和强度（不增删、不四舍五入）。如存在重复 m/z，请显式合并或去重并向用户说明。
- **测量元数据**：前体 m/z、加合物、极性与 MS 级别只能取自用户或谱图文件（不存在 `[M+H]+` 或 MS2 默认值）。若缺少任意一项，请先获取，或报告无法运行注释。
- **前体离子输入**：必须传入单电荷单体离子。对于单体前体，即观测离子本身；对于多聚体前体（例如 `[2M+Na]+`），请使用 `adduct-mass` 技能输出的 `monomer_adduct` 与 `monomer_precursor_mz`。多电荷前体会被拒绝。前体 m/z 必须始终来自测量值，绝不可由候选结构反推。

## 参数推导

所有标志均为必填项，无内置默认值。本节集中说明每个标志的含义、取值范围与推导方式。调用方需获取**测量元数据**（带 `d` 位小数的报告前体 m/z、加合物、极性、MS 级别、仪器类型、以 ppm 计的前体和碎片质量精度）以及**运行环境信息**（安装目录、下载与网络许可、时间预算），本技能本身无法得知这些信息；调用方只能从用户、谱图文件或环境中取值。凡在缺少所依赖信息的前提下选定的值均为假设，必须作为假设予以报告。单个建议值是针对所述目标的推荐选择，而非默认硬编码；目标不同时应相应调整。

- **`--peaks_file`**：MS2 谱图 JSON 文件（参见“输入说明”）。
- **`--smiles`**：候选结构的 SMILES（参见“核心规则”）。
- **`--monomer_precursor_mz`**：由 `--monomer_adduct` 指定的单电荷单体离子的 m/z（> 0，参见“前体离子输入”）。推导规则：使用 `adduct-mass` 针对报告的前体 m/z 和加合物计算所得的结果。
- **`--monomer_adduct`**：Fiehn 规范名称或 MAGMa `ionmasses` 键名，不接受其他拼写。输出中统一报告 Fiehn 规范名。推导规则：取自 `adduct-mass` 针对报告加合物输出的 `monomer_adduct`。
  - `[M+H]+` 或 `+H`
  - `[M+NH4]+` 或 `+NH4`
  - `[M+Na]+` 或 `+Na`
  - `[M+K]+` 或 `+K`
  - `[M-H]-` 或 `-H`（使用 `-H` 时须写作 `--monomer_adduct=-H`，否则以 `-` 开头的值会被解析为命令行标志）
  - `[M+Cl]-` 或 `+Cl`
- **`--precursor_tolerance_ppm`**：将候选物前体离子 m/z 与 `--monomer_precursor_mz` 匹配的 ppm 容差（> 0）；仅以 ppm 计量，独立于碎片容差。推导规则：前体精度 + `10^-d / precursor m/z × 1e6`（因为报告的 m/z 可能被截断）；若精度未知，可假设采用 SIRIUS 6.2.2 仪器配置偏差（Orbitrap 或 FT-ICR 为 5 ppm，Q-TOF 或未知仪器为 10 ppm）。
- **`--fragment_tolerance_ppm`**：相对 MS2 碎片容差，单位 ppm（> 0）。推导规则：碎片质量精度；若未知，同前体假设。
- **`--fragment_tolerance_da`**：绝对 MS2 碎片容差，单位 Da（> 0）。MAGMa 取相对与绝对两个碎片容差窗口中较宽者。推导规则：低 m/z 处的下限至少为 m/z 200 处的 ppm 窗口（`ppm × 2e-4` Da，即 SIRIUS 采用的下限）；窗口越宽，偶然假匹配越多。
- **`--max_broken_bonds`**：最大断键次数（整数 >= 1）。推导规则：断键次数越多，能解释的峰越多，但解释特异性越低，且运行时间随分子尺寸急剧增长。
- **`--max_water_losses`**：在达到 `--max_broken_bonds` 之后允许的额外末端 OH / NH2 脱除次数（即 H2O / NH3 丢失，整数 >= 0），仅作用于已达到断键上限的子结构。推导规则：同 `--max_broken_bonds`，次数越多能解释的峰越多但特异性下降，运行时间随分子尺寸急剧增长。
- **`--output`**：输出 JSON 文件路径（不能为空、不能以路径分隔符结尾、不能是已存在目录）；其所在目录必须已存在且可写（会在任何下载或 MAGMa 运行前预先检查）。
- **`--binary_install_directory`**：存放 MAGMa 源码（路径形态为 `magma/job/magma/pars.py`）的目录（即源码目录的父目录）；搭配 `--auto_setup yes` 时若缺失源码会自动下载至此。若源码已就绪，该目录可为只读。推导规则：调用方的 MAGMa 安装目录，或允许安装的位置。
- **`--auto_setup`**：`yes` 表示源码缺失时从 GitHub 下载 MAGMa 1.3（commit bfad0cc，需要网络访问）；`no` 表示绝不下载，源码缺失时以退出码 `1` 退出。推导规则：仅在允许向 `--binary_install_directory` 下载时选择 `yes`。
- **`--timeout_s`**：碎片生成与峰匹配（以及下载过程）的墙钟时间上限，正整数秒（> 0，最大 2147483647）。推导规则：依据时间预算决定；分子越大、断键数越多则需预留更长时间。

## 输出说明

stdout 输出的清单为单行 JSON 对象：成功时包含 `status`、`output_file`、`summary`、`adduct_note` 和 `jq_hint`；退出码 `1` 时为 `{"status": "tool_failure", "skill": "magma", "output_file": null, "error": "<message>"}`（该错误消息同时打印至 stderr）。

`--output` 文件（仅成功时原子写入）包含：

- **`status`**：恒为 `"success"`；`explained_peaks` 为空表示 MAGMa 未能解释任何峰，而非运行失败。
- **`input_smiles`**、**`monomer_adduct`**（Fiehn 规范名）、**`ion_mode`**（`positive` / `negative`）。
- **`precursor_match`**：`monomer_precursor_mz`、`candidate_precursor_mz` 以及 `mass_error_ppm`（输入值减去候选值，相对于输入值计算）。
- **`summary`**：`total_peaks`、`num_explained_peaks`、`num_unexplained_peaks`、`total_fragments`（MAGMa 枚举的子结构总数）、`total_hits`。
- **`explained_peaks`**：每个被解释峰对应的 MAGMa 最佳命中：`mz`、`annotation`（`"<formula> <magma_ion> (<smiles>)"`）、`fragment_formula`、`fragment_smiles`、`hydrogen_shift`、`theoretical_mz`、`bond_break_score`（越低越合理）、`num_bond_breaks`。
- **`unexplained_peaks`**：未获匹配的观测峰（`mz`、`intensity`）。
- **`peak_annotations`**：MAGMa 的每一条命中记录：`matched_mz`、`matched_intensity`、`theoretical_mz`、`mass_error_da`、`mass_error_ppm`（均为观测值减去理论值）、`fragment_formula`、`fragment_smiles`、`neutral_fragment_mass`、`hydrogen_shift`、`magma_ion`（例如 `[X+H]+`）、`bond_break_score`、`num_bond_breaks`、`num_heavy_atoms`、`atom_bits`、`is_magma_best_hit`。`fragment_formula` 表示发生氢迁移之前的子结构（候选分子中保留原氢原子的片段），而非离子分子式；`hydrogen_shift`（MAGMa 的 `deltaH`）包含用于电离的质子。
- **`computation_metadata`**：`magma_version`、`adduct_note` 与 `parameters_used`（传入的加合物、容差、断键/脱水上限、超时）。对于 `[M+Na]+`、`[M+K]+`、`[M+NH4]+` 和 `[M+Cl]-`，`adduct_note`（也会出现在清单中）会说明 MAGMa 永远无法解释哪些峰；其余情况为 `null`。这类未解释的峰不能作为否定该候选结构的证据。

每个峰的最佳命中遵循 MAGMa 的规则：优先 `bond_break_score` 更低者，其次为 `hydrogen_shift` 绝对值更小者。对于得分相同的命中，同一候选物的不同 SMILES 写法可能导致选出的 `fragment_smiles` 不同，但分子式与 m/z 不会变化。`fragment_smiles` 是从候选分子切出的子结构片段字符串，大多数无法解析为独立完整分子。后续分析请使用 `fragment_formula`、`theoretical_mz` 和 `hydrogen_shift`。

## 错误处理

- **`0`**：成功。
- **`1`**：工具故障；清单中的 `error` 会说明未找到或无法导入 MAGMa 源码、MAGMa 超出 `--timeout_s`（请调大 `--timeout_s` 或减小 `--max_broken_bonds`）、MAGMa 拒绝了该分子或运行失败（附 MAGMa 原始错误），或无法写入 `--output` 文件。
- **`2`**：输入或参数被拒；stderr 输出 `ERROR_TYPE`、`WHAT_WAS_RECEIVED`、`WHY_REJECTED` 和 `HOW_TO_FIX`（按提示修复，切勿盲目重试）。错误类型包括：`INVALID_ARGUMENTS`（也包括空的 `--output`、以路径分隔符结尾的路径或已存在目录）、`MISSING_PEAKS_FILE`、`INVALID_PEAKS_JSON`、`INVALID_PEAKS_SCHEMA`、`UNSUPPORTED_MS1_SPECTRUM`、`EMPTY_PEAKS_LIST`、`UNSORTED_PEAKS_INPUT`、`EMPTY_SMILES`、`INVALID_CANDIDATE_SMILES`、`UNSUPPORTED_ELEMENT_FOR_MAGMA`、`UNSUPPORTED_STRUCTURE_FOR_MAGMA`、`UNSUPPORTED_CHARGE_STATE`、`UNSUPPORTED_MAGMA_ADDUCT`、`INVALID_MONOMER_PRECURSOR_MZ`、`INVALID_PRECURSOR_TOLERANCE`、`INVALID_FRAGMENT_TOLERANCE`、`INVALID_MAX_BROKEN_BONDS`、`INVALID_MAX_WATER_LOSSES`、`INVALID_TIMEOUT`、`CANDIDATE_PRECURSOR_MISMATCH`、`UNWRITABLE_DIRECTORY`。

处理决策：

- **被拒绝的数值**：调用方给出的数值（m/z、容差、断键或脱水次数、超时）若被拒绝，须按原样报告该值及 `WHY_REJECTED` 的原因并停止运行：绝不可更改数值、换用自拟值重跑，或为其报告注释结果。负值（如 `-1e5` 或 `-inf`）会被解析为命令行标志（`INVALID_ARGUMENTS`）；同样按无效值报告，绝不可翻转其符号。
- **`UNSORTED_PEAKS_INPUT`**：对峰进行排序并合并或移除重复 m/z（其余所有数值保持不变），向用户说明后重新运行。
- 遇到盐类或其他以 `.` 分隔的 SMILES 触发 **`UNSUPPORTED_STRUCTURE_FOR_MAGMA`**：仅注释形成实测离子的母体片段（例如盐酸盐对应的游离碱），并明确说明结果针对的是该母体片段而非整盐。
- **`UNSUPPORTED_MS1_SPECTRUM`**：MAGMa 仅注释 MS2 碎片。请如实报告并停止；绝不可修改谱图的 `ms_level` 标签或将其峰复制到 MS2 文件中，也不要改为手动注释。
- **`CANDIDATE_PRECURSOR_MISMATCH`**：候选物前体离子 m/z 超出了 `--monomer_precursor_mz` 的 `--precursor_tolerance_ppm` 容差范围，因此未执行裂解。该候选物不匹配；请检查分子式、加合物和前体 m/z（参见“参数推导”中的前体容差说明）。绝不可从候选物反推前体 m/z。
- **`UNSUPPORTED_MAGMA_ADDUCT`** / **`UNSUPPORTED_CHARGE_STATE`**：对于多聚体，应传入单体离子及其 m/z；对于受支持离子但拼写不同的情况，请改用受认可的拼写；其余情况直接报告 MAGMa 无法评估。绝不可替换为其他加合物或电荷态。

## 数据来源

示例 MS2 谱图（快速上手中的 `caffeine_ms2.json` 以及输入说明中的 2 峰节选）：改编自 MassBank 记录 `MSBNK-UFZ-UF408903`（*Caffeine; LC-ESI-ITFT; MS2; CE: 35; R=15000; [M+H]+*; Schulze, T. & Krauss, M., Department of Effect-Directed Analysis, Helmholtz Centre for Environmental Research - UFZ GmbH, Leipzig, Germany; Copyright (C) 2017; https://massbank.eu/MassBank/RecordDisplay?id=MSBNK-UFZ-UF408903; MassBank: Neumann, S. et al., *Nucleic Acids Res.* **54**, D601–D606 (2026), https://doi.org/10.1093/nar/gkaf1193），采用 CC BY 许可（记录字段 `LICENSE: CC BY`，无版本号；https://creativecommons.org/licenses/）；m/z 值重排为 `ms_peaks_v1` JSON 格式，强度均除以基峰强度（m/z `138.0664` 处的 `664590.9`）并保留 6 位小数（2 峰节选保留 3 位小数）。MAGMa 1.3（`bfad0cc`）：Apache-2.0（https://github.com/NLeSC/MAGMa/blob/bfad0ccf165e4af0b9f69e4a0f9235c0b28576d3/LICENSE）。
