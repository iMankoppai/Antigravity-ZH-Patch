---
name: spectrum-preprocessing
description: >-
  对实测 MS2 碎片峰列表执行预处理（清洗与校验：m/z 窗口、噪声截断、峰数上限、可选移除前体附近峰、合并重复 m/z）。适用于在进行分子式预测、结构鉴定或谱库检索前需要对 MS2 峰列表或谱图文件进行预处理的场景。不适用于 MS1 谱图，也不适用于加合物或中性质量计算。
metadata:
  publisher: google
---

# MS2 谱图预处理（MS2 Spectrum Preprocessing）

使用 `matchms.filtering` 流水线清洗 MS2 峰列表，并输出按 m/z 排序、带相对强度的 JSON 峰文件。

> **若未明确说明 MS 级别，请立即停止。** 仅当用户、文件本身或其元数据（如 MGF 中的 `MSLEVEL=2`）明确说明谱图为 MS2 时，才写入 `"ms_level": 2`。仅凭前体 m/z、看似碎片峰的图谱形态或任务上下文均不足以断定。否则请先向用户询问，或在不带 `ms_level` 的情况下运行并报告 `MISSING_MS_LEVEL` 错误。切勿改为手工预处理 MS1 或未经确认的谱图。

## 前置条件

1. **`uv`**：确保已安装 `uv` 且位于 `PATH` 中（仅在缺少 `uv` 时阅读 `uv` 技能）。

## 核心规则

- **遵循调用方参数**：使用调用方给出的滤波参数；若未给出，则按“参数推导”规则推算，并随结果一并报告每项参数的选择。
- **精确输入**：按实测原样复制每一个峰（不增删、不四舍五入），且 `--precursor_mz` 和 MS 级别只能取自用户或谱图文件。
- **结果写入文件**：始终通过 `--output` 输出结果，并使用 `jq`（若无 `jq` 则使用 Python）读取。

## 快速上手

```bash
uv run scripts/preprocess_spectrum.py \
  --raw_spectrum_file raw.json --output preprocessed.json \
  --precursor_mz 153.0551 --merge_duplicate_mz sum \
  --mz_from 10 --mz_to 2000 --intensity_from 0.01 \
  --n_max 50 --n_required 3 --mz_tolerance 0.0
jq '{computation_metadata, peaks}' preprocessed.json
```

示例参数仅适配测试谱图；处理其他数据时，请按“参数推导”说明确定各值。

## 输入文件

输入谱图文件须为单个 JSON 对象，且采用且仅采用以下一种峰数据布局：

- (A) `"peaks_mz": [...]` 与 `"peaks_intensities": [...]`；
- (B) `"peaks": [{"mz": ..., "intensity": ...}, ...]`，每个峰对象必须且仅包含这两个键（本技能自身的输出文件可作为布局 B 输入）；
- (C) `"mzs"` 与 `"intensities"`，可为数组或逗号分隔的字符串（逗号之间不允许空值；允许末尾有一个尾随逗号）。

其他可接受的键：**`ms_level`**（必填；必须为 JSON 整数 `2`，不能是 `"2"`、`"MS2"` 或 `2.0`）、**`precursor_mz`**（可选；必须与 `--precursor_mz` 在 1e-6 Da 以内一致）、`schema_version`（仅允许 `"ms_peaks_v1"`）及 `computation_metadata`（将被忽略）。任何其他键（如 `ion_mode`、`adduct`）都会触发 `UNKNOWN_INPUT_KEY` 拒绝，需将其移除。文件按 UTF-8 读取（支持字节顺序标记 BOM）。

转换粘贴的峰文本、`.mgf`/`.msp` 记录、表格或从图像读取的峰列表时，将其写入上述布局之一，并原样复制每个峰（不增删、不四舍五入）。若未说明 MS 级别，请向用户获取或报告缺失，切勿自行假定。

## 参数说明

所有参数均需显式传入，无内置默认值。不接受缩写标志。各滤波标志沿用其透传给 matchms 的参数名、单位与语义。请按“参数推导”确定每个参数值。

- **`--raw_spectrum_file`**（必填）：输入谱图文件（参见“输入文件”）。
- **`--output`**（必填）：输出 JSON 文件路径；其所在目录必须已存在。
- **`--precursor_mz`**（必填）：由用户或文件（如 MGF `PEPMASS`）给出的被裂解离子观测 m/z，有限值且 > 0；若未说明，请获取或报告缺失。对于多聚体离子如 `[2M+Na]+`，同样传入实测值，切勿换算为单体值。该值供 `remove_peaks_around_precursor_mz` 使用。
- **`--merge_duplicate_mz`**（必填）：`sum` 将具有完全相同 m/z 的峰强度相加（同一信号被拆分的情形，如合并扫描）；`max` 保留最高强度（同一峰被重复列出的情形）。该步骤在 matchms 之前执行，相近但不相等的 m/z 会保持独立。
- **`--mz_from`**（必填）：`select_by_mz(mz_from=)`，保留的最小 m/z，单位 Da（有限值，>= 0）。
- **`--mz_to`**（必填）：`select_by_mz(mz_to=)`，保留的最大 m/z，单位 Da（有限值，> `--mz_from`）。
- **`--intensity_from`**（必填）：`select_by_relative_intensity` 的 `intensity_from`，最小相对强度，范围 `[0.0, 1.0]`，以经过 m/z 窗口和前体滤波后剩余的最强峰为基准衡量。
- **`--n_max`**（必填）：`reduce_to_number_of_peaks(n_max=)`，最多保留强度最高的峰数（>= 1）。
- **`--n_required`**（必填）：`require_minimum_number_of_peaks` 的 `n_required`，滤波后要求至少保留的峰数（`1 <= n_required <= n_max`）。
- **`--mz_tolerance`**（必填）：`remove_peaks_around_precursor_mz` 的 `mz_tolerance`，围绕 `--precursor_mz` 移除峰的窗口，单位 Da（有限值，>= 0；`0.0` 禁用该滤波器）。

处理顺序：合并重复 m/z 并排序、`normalize_intensities`、`select_by_mz`、`remove_peaks_around_precursor_mz`（仅当 `--mz_tolerance` > 0）、`select_by_relative_intensity`、`reduce_to_number_of_peaks`、`require_minimum_number_of_peaks`。

关于前体峰：matchms 会移除位于 `--precursor_mz` 的 `--mz_tolerance` 窗口内的峰，但会保留 m/z 与 `--precursor_mz` 完全相等的峰；而 m/z 略有偏移的实测前体峰会被移除。若要移除残留前体峰本身（例如在谱库余弦检索前），可将 `--mz_to` 设为 `--precursor_mz` 减去其 m/z 不确定度（例如前体 m/z 为 153.0551、不确定度 0.1 Da 时设 `--mz_to 152.9551`）；正的 `--mz_tolerance` 无法移除 m/z 精确等于 `--precursor_mz` 的峰。通过 `--mz_to` 移除前体峰发生在 `--intensity_from` 截断之前，因此截断阈值将以剩余的最强碎片峰为基准。注意该方法会移除截断值以上的所有峰，因此不要用于多电荷前体（其低电荷碎片可能位于前体 m/z 以上）。执行移除后需在结果中说明。

## 参数推导

调用方需获取**测量元数据**（报告的前体 m/z、MS 级别、峰列表生成方式）以及清洗后谱图的预期用途，本技能本身无法得知这些信息；调用方只能从用户、谱图文件或环境中取值。调用方按下方规则选定每个标志；凡在缺乏所依赖信息的前提下选定的值均为假设，必须作为假设予以报告。单个建议值是针对所述目标的推荐选择，而非默认硬编码；目标不同时应相应调整。

- `--precursor_mz`：按报告给出的观测值。
- `--merge_duplicate_mz`：拆分信号或合并扫描选 `sum`，重复列出同一峰选 `max`。
- `--mz_from`、`--mz_to`：保留所有有信息量的碎片峰；`--mz_to` 高于前体 m/z 可保留前体区域，略低于前体 m/z 可去除残留前体峰。
- `--intensity_from`、`--n_max`、`--n_required`：更严格的阈值会同时去除噪声与弱碎片峰。`--intensity_from` 截断是相对于经过 m/z 窗口和前体移除后剩余的最强峰计算的，因此在移除前体峰后它相对于最强碎片峰生效。作为参考，SIRIUS 6.2.2 保留相对于最强非前体峰相对强度至少为 0.005 的峰，且最多保留 60 个峰。
- `--mz_tolerance`：`0.0` 保留前体区域；正值窗口用于移除前体附近的峰（如谱库检索前）。

## 输出说明

输出 JSON 严格包含以下键：

- **`schema_version`**：`"ms_peaks_v1"`。
- **`ms_level`**：`2`。
- **`peaks`**：`[{"mz": ..., "intensity": ...}, ...]`，按严格递增 m/z 排序并保留完整浮点精度。强度按（合并后的）最强输入峰归一化，且归一化在移除任何峰之前完成，从而保持与原始谱图的可比性。如果 m/z 窗口或前体滤波器移除了该最强峰，输出中的最大强度将低于 1.0，且保留下来的峰强度也可能低于 `--intensity_from`。
- **`computation_metadata`**：`parameters_used`（除路径外的所有标志值）、`matchms_version`、`duplicate_mz_peaks_merged`、`peaks_before_filtering`（合并之后）及 `peaks_after_filtering`。

输出文件不包含前体、加合物或极性字段；请通过下游技能各自的命令行参数传入这些元数据。成功（退出码 0）时，stdout 输出包含 `status`、三个峰计数与 `output_file` 的清单。

## 错误处理

退出码为 `2` 时，stderr 输出包含 `WHAT_WAS_RECEIVED`、`WHY_REJECTED` 和 `HOW_TO_FIX` 的 `ERROR_TYPE` 信息块，且不写出输出文件。请遵循 `HOW_TO_FIX`，切勿擅自更改滤波参数值。

- **`INVALID_ARGUMENTS`**：缺失、未知、缩写或拼写错误的标志。
- **`INVALID_PRECURSOR_MZ`**、**`INVALID_MZ_RANGE`**、**`INVALID_INTENSITY_FROM`**、**`INVALID_PEAK_COUNTS`**、**`INVALID_MZ_TOLERANCE`**：标志值超出合法范围。
- **`INPUT_FILE_NOT_FOUND`**、**`INPUT_FILE_UNREADABLE`**、**`INVALID_INPUT_JSON`**：输入文件问题。
- **`UNKNOWN_INPUT_LAYOUT`**、**`UNKNOWN_INPUT_KEY`**、**`INVALID_PEAK_ARRAYS`**、**`INVALID_PEAKS`**：输入结构或峰数值问题（参见“输入文件”）。
- **`MISSING_MS_LEVEL`**、**`INVALID_MS_LEVEL`**、**`UNSUPPORTED_MS_LEVEL`**：仅针对已声明为 MS2 的谱图添加 `"ms_level": 2`；绝不可篡改 MS1/MSn 标签（超出范围，如实报告）。
- **`INVALID_EMBEDDED_PRECURSOR_MZ`**、**`PRECURSOR_MZ_MISMATCH`**：输入内嵌的 `precursor_mz` 无效或与 `--precursor_mz` 冲突；请查明正确值（不确定时向用户获取）。
- **`TOO_FEW_PEAKS_AFTER_FILTERING`**、**`NO_POSITIVE_INTENSITY_AFTER_FILTERING`**：向用户报告所用参数与过滤前后峰数，并请用户确定需要调整的参数值。

如果无法写入输出文件（例如目录不存在；脚本不会自动创建目录），脚本以退出码 `1` 退出，向 stderr 输出一行 `TOOL_FAILURE`，并向 stdout 输出单行清单 `{"status": "tool_failure", "skill": "spectrum-preprocessing", "output_file": null, "error": "..."}`，不写出输出文件。请改用已存在且可写目录下的 `--output` 路径重新运行。

## 数据来源

谱图滤波流水线与滤波参数约定：`matchms`（Apache-2.0，https://github.com/matchms/matchms/blob/master/LICENSE；Huber, F. et al., *JOSS* **5**(52), 2411 (2020), https://doi.org/10.21105/joss.02411, CC BY 4.0）。
