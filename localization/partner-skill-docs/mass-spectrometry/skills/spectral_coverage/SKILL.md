---
name: spectral-coverage
description: >-
  按峰数量和峰强度计算已解释碎片峰列表对实测 MS/MS 谱图的覆盖程度。适用于对比不同候选注释或候选结构对同一张谱图的解释能力。不适用于预测碎片、注释质谱峰或检索谱图库。
metadata:
  publisher: google
---

# 谱图覆盖率计算（Spectral Coverage）

计算理论或已注释的解释峰列表在观测 MS2 峰中所占的比例（分别按峰数量与总强度计算）。

## 前置条件

1. **`uv`**：确保已安装 `uv` 且位于 `PATH` 中（仅在缺少 `uv` 时阅读 `uv` 技能）。

## 核心规则

- **分母定义**：每一个观测峰都会计入分母，包括峰列表中存在的前体峰。碎片同位素峰和噪声峰通常不会被解释而留在分母中，因此未过滤峰列表上的低覆盖率反映的可能是峰列表本身而非候选物质量；如果这不是预期行为，请先使用谱图预处理工具过滤并在报告中说明。
- **可比性**：分子取决于已解释列表的具体内容。不同上游工具的行为不同：有的包含前体离子本身，有的从不解释前体峰，有的会忽略接近前体 m/z 的峰，而基于中性丢失的解释则不针对特定候选结构。只有当已解释列表来自同类上游工具且针对同一份峰列表进行匹配时，覆盖率数值之间才具有可比性（基于过滤后峰列表算出的解释去匹配未过滤列表会拉低覆盖率）。报告覆盖率时必须说明所用的上游工具。若仅比较碎片覆盖率，请先从峰列表中移除前体峰并向用户说明。
- **空的已解释列表**：只有当顶层存在 `"status": "success"` 时，空列表才会算出覆盖率 0；否则脚本会以 `EMPTY_EXPLAINED_PEAKS` 失败，并在 `HOW_TO_FIX` 中给出后续处理方式。请原样保留上游工具写出的 `status` 字段，若上游工具未写该字段则保持缺省。

## 快速上手

```bash
uv run scripts/compute_spectral_coverage.py \
  --peaks_file peaks.json \
  --explained_peaks explained.json \
  --fragment_tolerance_ppm 5 \
  --fragment_tolerance_da 0.001 \
  --output coverage.json
jq '{matched_count, total_count, coverage_count_ratio,
  coverage_intensity_ratio, unexplained_peaks: .unexplained_peaks[:10]}' \
  coverage.json
```

上述数值仅为测试谱图示例；各参数推导规则见“参数推导”。

## 输入说明

- **`--peaks_file`**：`ms_peaks_v1` JSON 文件：

  ```json
  {"schema_version": "ms_peaks_v1", "ms_level": 2,
   "peaks": [{"mz": 105.0338, "intensity": 0.3},
             {"mz": 149.0236, "intensity": 1.0}]}
  ```

  `ms_level` 必须为整数 `2`；所有峰须满足有限值 `mz > 0`、`intensity >= 0`（任意强度尺度，至少一个峰 `> 0`），且按严格递增 m/z 排列、无重复 m/z。每个峰对象必须且仅包含 `mz` 和 `intensity` 两个键（任何其他键会报 `INVALID_PEAKS_SCHEMA`）；其他顶层键将被忽略。

- **`--explained_peaks`**：包含顶层 `explained_peaks` 数组的任意 JSON 对象，数组元素为 `{"mz": <explained peak m/z>, "annotation": <string or null>}`（`null` 表示已解释但无文本标签）。`mz` 值直接按上游工具写出的原样使用：可以是它匹配到的观测峰 m/z（裂解工具通常如此），也可以是理论碎片 m/z。除空列表时需检查 `status` 外（参见**核心规则**），其他键均被忽略。

- **多个候选物**：上游工具的顶层 `explained_peaks` 通常仅对应其第 1 名候选物。如需计算其他候选物的覆盖率，请将该候选物的列表与上游工具的 `status` 一起写入新对象，例如提取 `candidates` 数组中索引为 2 的候选物：

  ```bash
  jq '{status, explained_peaks: .candidates[2].explained_peaks}' \
    producer.json > candidate_2.json
  ```

- **其他输入**（粘贴的峰文本、`.mgf` / `.msp` 文件、表格、从图像读取的峰列表）：请自行转换为上述格式。精确输入：严格按原样复制每一个峰与解释条目（不增删、不四舍五入）。重复 m/z 请先使用谱图预处理工具合并。如果不清楚指代哪张谱图或哪份解释列表，请先向用户澄清。

## 参数说明

全部五个标志均为必填项，无内置默认值。每次运行仅使用计算解释时所基于的那份峰列表，以及单一解释来源（例如单个候选物）。`--peaks_file` 与 `--explained_peaks` 见“输入说明”；`--output` 必须指向已存在目录下的文件路径。两个容差标志见“参数推导”。

## 参数推导

调用方需从用户或数据中获取**测量元数据**（带 `d` 位小数的报告前体 m/z、加合物、极性、MS 级别、仪器类型、以 ppm 计的前体和碎片质量精度），本技能本身无法得知这些信息；调用方只能从用户或数据中取值。调用方按下方规则选定每个标志；凡在缺乏所依赖信息的前提下选定的值均为假设，必须作为假设予以报告。单个建议值是针对所述目标的推荐选择，而非默认硬编码；目标不同时应相应调整。两个容差之一可以为 `0`（关闭该部分窗口），但不能同时为 `0`。

- `--fragment_tolerance_ppm`：相对于观测 m/z 的匹配窗口（ppm），有限值且 `>= 0`。推导规则：碎片质量精度，通常与传给上游工具的值一致；若精度未知，可假设采用 SIRIUS 6.2.2 仪器配置偏差（Orbitrap 或 FT-ICR 为 5 ppm，Q-TOF 或未知仪器为 10 ppm）。
- `--fragment_tolerance_da`：在低 m/z 处起主导作用的绝对窗口下限（Da），有限值且 `>= 0`。推导规则：至少为 m/z 200 处的 ppm 窗口（`ppm × 2e-4` Da，即 SIRIUS 采用的下限）。
- 通用提示：当已解释峰携带的是观测 m/z 时，任意较小的窗口都能复现上游工具的匹配；当携带理论 m/z 时，更宽的窗口会引入更多偶然匹配。

## 输出说明

**匹配规则：**

- 观测峰 `mz_i` 的容差窗口为 `max(mz_i * fragment_tolerance_ppm * 1e-6, fragment_tolerance_da)`。
- 每个已解释峰被分配给其窗口包含该解释峰且距离最近的观测峰（距离相等时取较小 m/z）。未落入任何观测峰窗口的已解释峰计入 `unmatched_explained_count`。
- 至少获得一条解释的观测峰在 `matched_count` 中计 1 次，其强度在 `matched_intensity` 中计 1 次。
- `coverage_count_ratio = matched_count / total_count`，`coverage_intensity_ratio = matched_intensity / total_intensity`。

stdout 清单（单行 JSON）包含 `status`、`skill`、`output_file`、计数、两项覆盖率以及 `jq_hint`。输出文件（`schema_version: "spectral_coverage_v1"`）额外包含 `total_intensity`、`matched_intensity`、`unexplained_peaks[]`（`mz`、`intensity`），以及 `matched_peaks[]`（含 `best_annotation`、`best_error_da`、`best_error_ppm`——均为相对于观测 m/z 的无符号误差，当已解释峰为观测 m/z 时为 `0.0`——及全部 `matching_explanations[]`）。注释字符串原样透传，因此不同上游工具的记法可能存在差异。`computation_metadata.parameters_used` 记录了两个容差值。

## 错误处理

无效输入会以退出码 `2` 退出，并在 stderr 输出 `ERROR_TYPE`、`WHAT_WAS_RECEIVED`、`WHY_REJECTED` 和 `HOW_TO_FIX`。请遵循 `HOW_TO_FIX`，除非修复指南明确要求，否则不要修改数值重试（绝不可将 MS1 谱图篡改标记为 MS2）。如果调用方给出的容差或其他值被拒绝（如负 ppm 触发 `INVALID_FRAGMENT_TOLERANCE_PPM`），请按原样报告该值及无效原因并停止运行：绝不可翻转符号或替换为自拟值，也不报告任何覆盖率。空的 `--output`、以路径分隔符结尾或指向已存在目录的 `--output` 会在读取任何输入前即以退出码 `2`（`INVALID_ARGUMENTS`）退出。若无法写入输出文件，脚本以退出码 `1` 退出，并输出单行 `status: "tool_failure"` 清单（含 `skill`、`output_file: null`、`error`）；文件采用原子写入，不会残留半成品或临时文件。
