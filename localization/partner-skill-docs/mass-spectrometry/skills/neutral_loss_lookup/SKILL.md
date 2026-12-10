---
name: neutral-loss-lookup
description: >-
  将串联质谱（MS/MS）中的 m/z 差值与精选文献中性丢失列表进行匹配，例如水、二氧化碳，或糖基、硫酸酯和磷酸酯结合物丢失。适用于对单电荷前体离子的 MS/MS 谱图进行特征中性丢失筛查。不适用于多电荷前体离子、纯 MS1 谱图或候选结构排序。
metadata:
  publisher: google
---

# 中性丢失查询（Neutral Loss Lookup）

将前体到碎片（以及可选的碎片到碎片）的 m/z 差值与 MS2Analyzer 文献表中精选的闭壳层中性丢失子集进行匹配（Ma, Y., Kind, T., Yang, D., Leon, C. & Fiehn, O., *Analytical Chemistry* 86, 10724–10731 (2014), https://doi.org/10.1021/ac502818e, Supporting Information Table S-1）。

## 前置条件

1. **`uv`**：确保已安装 `uv` 且位于 `PATH` 中（仅在缺少 `uv` 时阅读 `uv` 技能）。

## 核心规则

- **严格以工具输出为准**：分子式、名称与质量误差必须严格按照输出文件中的内容报告，且仅报告文件中的匹配。未匹配到图谱条目的峰须如实报告为未指认：切勿通过拼接图谱中的多个丢失（例如 `HCl` + `CO`）或手工计算理论质量来强行解释它们。
- **歧义匹配处理**：落入容差窗口的每一条图谱条目都会被报告，因此同一个 m/z 差值可能匹配多个条目。`SO3`（79.956815 Da）与 `HPO3`（79.966331 Da）仅相差 9.5 mDa，当窗口宽度超过其一半（约 4.8 mDa）时，80 Da 的丢失会同时匹配两者；此时应将两者都作为候选报告。要区分硫酸酯与磷酸酯丢失，窗口必须小于约 4 mDa，只有在此条件下 `signed_error_da` 才能将它们区分开。

## 快速上手

```bash
cat > sample_ms2.json <<'EOF'
{"schema_version": "ms_peaks_v1", "ms_level": 2, "peaks": [
  {"mz": 155.0345, "intensity": 0.2},
  {"mz": 271.109, "intensity": 0.5},
  {"mz": 271.1216, "intensity": 0.6},
  {"mz": 299.1039, "intensity": 1.0}
]}
EOF
uv run scripts/lookup_losses.py \
  --peaks_file sample_ms2.json \
  --precursor_mz 317.1145 \
  --precursor_charge 1 \
  --loss_tolerance_da 0.002 \
  --mode all_pairs \
  --output neutral_losses.json
jq '{precursor_losses: .precursor_losses[:10],
     fragment_pair_losses: .fragment_pair_losses[:10]}' neutral_losses.json
```

上述数值仅为适配该示例谱图的示范值；各参数推导规则见“参数推导”。

## 输入说明

- **接受的格式**：`ms_peaks_v1` JSON 文件：

  ```json
  {"schema_version": "ms_peaks_v1", "ms_level": 2,
   "peaks": [{"mz": 271.109, "intensity": 0.5},
             {"mz": 299.1039, "intensity": 1.0}]}
  ```

  `ms_level` 必须为整数 `2`；所有峰须满足有限值 `mz > 0`、`intensity >= 0`（任意强度尺度，至少一个峰 `> 0`），且按严格递增 m/z 排序（完全重复的 m/z 会被拒绝，请使用谱图预处理工具合并）。每个峰对象必须且仅包含 `mz` 和 `intensity` 两个键（包含其他键如 `charge` 会报 `INVALID_PEAKS_SCHEMA`）；其他顶层键将被忽略。
- **其他输入**（粘贴的峰文本、`.mgf` / `.msp` 文件、表格、从图像读取的峰列表）：请自行转换为上述格式。
- **精确输入**：严格按实测原样复制每个峰（不增删、不四舍五入）；前体 m/z、前体电荷（或加合物）与 MS 级别只能取自用户或谱图文件。
- **缺失元数据**：前体 m/z、前体电荷和 MS 级别均为必需。如果其中任意一项缺失或存在歧义，请向用户获取或如实报告，切勿自行假设默认值（如电荷 +1 或 MS2）。

## 参数说明

所有参数均须显式传入，无内置默认值。`--peaks_file` 为输入文件（参见“输入说明”），`--output` 为输出 JSON 文件路径（其所在目录必须已存在）。其余每个标志的含义、取值范围与推导规则均在下方“参数推导”中统一说明。

## 参数推导

调用方需获取**测量元数据**（带 `d` 位小数的报告前体 m/z、加合物、极性、MS 级别、仪器类型、以 ppm 计的前体和碎片质量精度），本技能本身无法得知这些信息；调用方只能从用户、谱图文件或环境中取值。调用方按以下规则选定每个标志；凡在缺乏所依赖信息的前提下选定的值均为假设，必须作为假设予以报告。单个建议值是针对所述目标的推荐选择，而非默认硬编码；目标不同时应相应调整。

- **`--precursor_mz`**（必填）：被裂解前体离子的观测 m/z（> 0）。推导规则：直接使用随谱图报告的观测值，对多聚体离子（如 `[2M+Na]+`）亦然（传入实测多聚体 m/z，切勿换算为单体值）。
- **`--precursor_charge`**（必填）：被裂解前体离子的带符号电荷，`1` 或 `-1`。本工具仅对单电荷离子建模，因为仅当 |z| = 1 时 m/z 差值才等于中性质量丢失。推导规则：取自 `adduct-mass` 针对报告加合物输出的 `precursor_charge`；即便工具会拒绝该电荷，也应保留原电荷（绝不可篡改电荷以强行跑通工具）。
- **`--loss_tolerance_da`**（必填）：针对 `|Δ(m/z) − loss mass|` 的绝对容差，单位 Da（有限值，> 0）。推导规则：一次差值同时承载两个 m/z 的测量误差——即前体精度与碎片精度的 Da 值之和（各自为 `ppm × m/z × 1e-6`），若前体 m/z 可能被截断，再额外加上 `10^-d`；若精度未知，可假设采用 SIRIUS 6.2.2 仪器配置偏差（Orbitrap 或 FT-ICR 为 5 ppm，Q-TOF 或未知仪器为 10 ppm）。更宽的窗口会产生更多偶然假匹配（参见“核心规则”）。
- **`--mode`**（必填）：`precursor_only`（`precursor_mz − peak_mz`）是更保守的筛查模式。`all_pairs` 还会额外比较每一对亚前体碎片（`mz < precursor_mz - loss_tolerance_da`，跳过前体窗口及高于前体的峰）；它能发现连续中性丢失，但会产生多得多的偶然匹配，尤其是小质量丢失。推导规则：除非明确需要检测连续丢失，否则选用 `precursor_only`。

## 输出说明

输出文件遵循 `schema_version: "explained_peaks_v1"`，包含：

- `precursor_losses[]`：`loss_mz`（`= precursor_mz - peak_mz`）、`peak_mz`、`peak_intensity`、`matched_formula`、`hill_formula`（Hill 顺序，如 `HCl` 写作 `ClH`）、`matched_name`、`exact_mass`（Da）、`signed_error_da`（`loss_mz - exact_mass`，Da）；按 `|signed_error_da|` 升序排列。高于或等于 `--precursor_mz` 的峰会被跳过。
- `fragment_pair_losses[]`：`loss_mz`（`= peak1_mz - peak2_mz`）、`peak1_mz`（较高 m/z）、`peak1_intensity`、`peak2_mz`（较低 m/z）、`peak2_intensity` 以及相同的匹配字段；在 `--mode precursor_only` 下为空数组。仅亚前体峰（`mz < precursor_mz - loss_tolerance_da`）参与配对，从而避免残留前体峰和超前体峰重复统计前体丢失或解释前体峰自身。
- `explained_peaks[]`：每个被解释峰（对于碎片对，指较低 m/z 的峰）对应的 `{"mz", "annotation"}`。它不针对特定候选结构，且永不包含前体峰或超前体峰。
- `status`：恒为 `"success"`（文件仅在成功时写出）；若 `explained_peaks` 为空，表示没有任何峰命中（覆盖率为 0），并非运行失败。
- `precursor_mz`、`precursor_charge`、`loss_tolerance_da`、`mode` 以及 `computation_metadata`（包含除 `--output` 之外全部标志值的 `parameters_used`、`atlas_entries`、`atlas_sha256`）。
- stdout：简洁的单行 JSON 清单（`status`、`skill`、`output_file`、`what_was_computed`、各项计数、`jq_hint`）。

## 错误处理

无效输入会以退出码 `2` 退出，并向 stderr 打印 `ERROR_TYPE`、`WHAT_WAS_RECEIVED`、`WHY_REJECTED` 和 `HOW_TO_FIX`；请按 `HOW_TO_FIX` 处理，除非明确指示，否则不要修改数值重试。错误类型：`INVALID_ARGUMENTS`（也包括空的 `--output`、以路径分隔符结尾或指向目录的路径）、`INVALID_PRECURSOR_CHARGE`（电荷为 0，最先检查；传入真实电荷或询问用户，切勿自行假设）、`UNSUPPORTED_CHARGE_STATE`（|charge| >= 2；报告无法评估多电荷前体，切勿替换为单电荷离子）、`INVALID_PRECURSOR_MZ`、`INVALID_LOSS_TOLERANCE_DA`（若数值由调用方给出，如实报告，不可擅自替换）、`MISSING_PEAKS_FILE`、`INVALID_PEAKS_JSON`、`INVALID_PEAKS_SCHEMA`、`UNSUPPORTED_MS1_SPECTRUM`、`EMPTY_PEAKS_LIST`、`UNSORTED_PEAKS_INPUT`。

工具自身故障（图谱表不可读、`--output` 所在目录不存在或不可写）会以退出码 `1` 退出，并向 stdout 打印单行 JSON `{"status": "tool_failure", "skill": "neutral-loss-lookup", "output_file": null, "error": ...}`，且不会残留半成品或临时输出文件。
