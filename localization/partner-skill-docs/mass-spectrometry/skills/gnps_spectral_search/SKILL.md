---
name: gnps-spectral-search
description: >-
  检索公共 GNPS 谱图库，查找与实测 MS2 质谱图直接匹配或作为质量偏移类似物匹配的实验参考 MS2 谱图，并对排名靠前的命中结果进行注释。适用于通过 MS2 谱库匹配鉴定化合物，作为谱图预处理之后、分子式预测或计算机模拟裂解之前的首要鉴定步骤。不适用于 MS1 谱图、计算机模拟/从头裂解或分子式确定。
metadata:
  publisher: google
---

# GNPS 谱库检索（GNPS Spectral Search）

通过加州大学圣地亚哥分校（UC San Diego）在线托管的 GNPS2 fastMASST Web API（非本地数据库副本）检索 GNPS 谱图库，将用户的完整 MS2 谱图（`precursor_mz` 及全部 `{mz, intensity}` 峰）发送至 `https://api.fasst.gnps2.org`，并从 `https://external.gnps2.org` 获取排名靠前命中结果的化合物注释。

> **若未明确说明 MS 级别，请立即停止。** 编写或转换峰列表文件时，仅当用户、文件本身或其元数据（例如 MGF 中的 `MSLEVEL=2`）明确说明该谱图为 MS2 时，才写入 `ms_level: 2`。仅凭存在前体 m/z、看似碎片峰的图谱特征或用户请求谱库检索，均不足以断定其为 MS2。否则请在检索前先向用户确认。

## 前置条件

1. **`uv`**：确保已安装 `uv` 且位于 `PATH` 中（仅在缺少 `uv` 时阅读 `uv` 技能）。

## 核心规则

- **外部谱图上传**：运行 `gnps_search.py` 会将完整的 MS2 峰列表（`precursor_mz` 与全部 `{mz, intensity}` 峰）上传至 UCSD 托管的 GNPS2 服务器（`https://api.fasst.gnps2.org`）。如果用户未明确要求使用 GNPS，或表示谱图不可外传，请在运行检索前告知用户并取得确认。

- **优先检索；无内置置信度阈值**：谱图预处理完成后立即运行谱库检索，无需先推导分子式。本技能仅应用调用方指定的 `--min_cosine` 和 `--min_matched_peaks`。某条命中是否足以鉴定该化合物，由调用方依据 `cosine_score`、`matched_peaks`、`polarity_matches_query`、`delta_mass`（直接匹配应接近 0）以及与实测离子相符的 `adduct` 综合判断；报告结构时需一并报告这些数值。除非用户要求进一步确认，否则不要继续运行分子式预测、裂解分析或中性丢失分析。
- **先读错误信息**：发生错误后，先阅读 `ERROR_TYPE` 信息块或 `error` 字段并修复根因；切勿盲目重试，也不要擅自篡改调用方的输入值来凑合跑通。
- **极性处理**：fastMASST 接收的是 `abs(charge)`（GNPS 仅存储电荷绝对值）；符号用于确定查询极性，谱库中加合物以相反符号结尾的匹配（例如查询 `-1` 时匹配到 `[M+H]+`）会在 `--max_results` 截断前被过滤掉（无符号加合物如 `M+H` 会被保留）。`polarity_matches_query: false` 的命中不能用于鉴定查询化合物；请检查 `ion_mode_counts`，并将未知极性的命中如实标明。如果所有报告的命中均为 `polarity_matches_query: false` 且 `truncated_by_max_results` 为 true，请调高 `--max_results` 重新运行。
- **类似物命中仅供参考提示**：类似物检索（analog search）可能返回数千条匹配，其中包括余弦得分接近 1.0 的假阳性匹配；请将其视为结构线索，而非确证鉴定。`delta_mass` 定义为“查询前体 m/z 减去谱库前体 m/z”，因此查询下方 L Da 到上方 U Da 的窗口（`--lower_delta` L、`--upper_delta` U）对应 `delta_mass` 范围从 −U 到 +L；报告类似物命中时请明确说明该定义和窗口范围。
- **数值严格取自输出文件**：所有报告的标识符（`spectrum_id`、`usi`）、名称和得分必须直接从输出文件复制；仅报告文件中实际存在的字段，且一字不差。
- **声明所用参数**：报告所有使用的命令行标志值；凡是在缺少对应依据信息（质量精度、时间预算）的情况下选定的值，都必须明确标明为假设（参见“参数推导”）。
- **截断提示**：如果 `truncated_by_max_results` 为 true，切勿将已报告的命中表述为全部匹配结果。
- **串行运行**：GNPS 检索须逐次串行执行；客户端已实施速率限制（fastMASST 2 次请求/秒，注释获取 1 次请求/秒）。
- **输出处理**：始终通过 `--output` 写出文件，并用 `jq`（若无 `jq` 则用 Python）检查文件，而不要将其整份打印到终端。
- **引用与条款**：报告结果时须引用 GNPS（https://gnps2.org，https://doi.org/10.1038/nbt.3597），并向用户附注一条提醒：用户须自行遵守外部服务的使用条款与速率限制（https://gnps2.org），以及适用于所检索谱库记录的各自许可协议。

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
uv run scripts/gnps_search.py \
  --peaks_file caffeine_ms2.json \
  --precursor_mz 195.0877 --precursor_charge 1 --library gnpslibrary \
  --precursor_tolerance_da 0.02 --fragment_tolerance_da 0.02 \
  --min_cosine 0.7 --min_matched_peaks 2 --analog no --cache no \
  --max_results 5 --task_timeout_s 120 --request_timeout_s 30 \
  --output gnps_results.json
jq '{match_counts, ion_mode_counts, top_hits: [.hits[:5][] | {compound_name, spectrum_id, adduct, ion_mode, polarity_matches_query, cosine_score, matched_peaks, delta_mass, annotation_status}]}' gnps_results.json
```

上述数值仅为示例谱图（参见“数据来源”）的演示参数；各标志取值方式请参见“参数推导”。

## 输入说明

- **峰列表文件**：一个 `ms_peaks_v1` 格式的 JSON 对象，包含 `schema_version: "ms_peaks_v1"`、整数 `ms_level: 2` 以及按严格递增 m/z 排序（无重复 m/z）的非空 `peaks` 数组。每个峰对象必须且只能包含 `mz` 和 `intensity` 两个数值键；包含任何其他键（如 `charge`）都会触发 `INVALID_PEAKS_SCHEMA` 拒绝。其他顶层键将被忽略。强度可以是绝对值或相对值。
- **其他输入形式**（粘贴的峰文本、`.mgf` / `.msp` 文件、表格、从图像读取的峰）：请自行将其转换为该格式。精确输入：按测量原样复制每一个峰（不得增删或四舍五入）。如存在重复 m/z，请先使用谱图预处理工具合并。查询谱图会原样提交，因此如需去除噪声峰或残留前体峰，请先完成预处理。
- **元数据**：前体 m/z、带符号电荷和 MS 级别只能取自用户、数据本身或其描述（如 `.mgf` 的 `PEPMASS` / `CHARGE`）。仅针对已知为 MS2 的谱图设置 `ms_level: 2`：数据或调用方必须明确注明为 MS2（或 MS/MS），仅有前体 m/z 并不足够。若某值缺失，请获取或如实报告缺失。

## 参数推导

以下每个标志均为必填（无内置默认值）；不接受缩写标志，条件标志在其适用上下文之外会被拒绝。调用方需获取**测量元数据**（带 `d` 位小数的报告前体 m/z、加合物、极性、MS 级别、仪器类型、以 ppm 计的前体和碎片质量精度）以及**运行环境信息**（网络许可、时间预算），本技能本身无法得知这些信息；调用方只能从用户、谱图文件或环境中获取。调用方按下方每项的“推导规则”选定各标志值；凡在缺乏所依赖信息的情况下选定的值均为假设，必须作为假设予以报告。单个建议值是针对所述目标的推荐选择，而非默认硬编码；目标不同时应相应调整。

- **`--peaks_file`**（必填）：`ms_peaks_v1` 格式 MS2 文件路径（参见“输入说明”）。
- **`--precursor_mz`**（必填）：被裂解离子的观测 m/z（> 0）。推导规则：直接使用报告的观测值，对多聚体离子如 `[2M+Na]+` 亦然（切勿换算为单体值）。
- **`--precursor_charge`**（必填）：带符号的非零整数电荷（例如 `1`、`-1`）；参见“核心规则 → 极性处理”。推导规则：取自 `adduct-mass` 的 `precursor_charge`。
- **`--library`**（必填）：fastMASST 谱库标识符。`gnpslibrary` 为带注释的 GNPS 参考谱库（用于化合物鉴定）；`gnpsdata_index` 存放未注释的公共 GNPS/MassIVE 谱图（用于查找谱图出现在哪些数据集中，而非鉴定化合物）。还存在其他索引（如 `massivedata_index`），但本技能未对其做过验证；未知标识符会导致退出码 `1` 失败。推导规则：化合物鉴定使用 `gnpslibrary`。
- **`--precursor_tolerance_da`**（必填）：以 Da 为单位的前体 m/z 容差窗口（> 0；在 m/z M 处，x ppm 等于 x × M × 1e-6 Da），作为 `pm_tolerance` 发送。推导规则：至少为前体精度换算的 Da 值（`ppm × m/z × 1e-6`）+ `10^-d`；若精度未知，可假设采用 SIRIUS 6.2.2 仪器配置偏差（Orbitrap 或 FT-ICR 为 5 ppm，Q-TOF 或未知仪器为 10 ppm）。由于谱库记录来自多种仪器，更宽的窗口能检索到更多参考谱图。
- **`--fragment_tolerance_da`**（必填）：以 Da 为单位的碎片 m/z 容差窗口（> 0），作为 `fragment_tolerance` 发送。推导规则：至少为最大碎片 m/z 处的碎片精度（Da），并按前体窗口同理适当放宽。
- **`--min_cosine`**（必填）：最小余弦相似度，取值范围 `(0, 1]`，作为 `cosine_threshold` 发送。推导规则：`0.7` 是 GNPS 谱库检索的默认阈值（GNPS Documentation，https://ccms-ucsd.github.io/GNPSDocumentation/librarysearch/，MIT License）。
- **`--min_matched_peaks`**（必填）：fastMASST 最少匹配峰数（>= 1），由脚本过滤应用。推导规则：小分子通常匹配峰数较少。
- **`--analog`**（必填）：`yes` / `no`。`no` 将命中限定在前体容差窗口内的直接匹配（鉴定）；`yes` 检索带质量偏移的结构类似物。推导规则：化合物鉴定选 `no`。
- **`--lower_delta`**、**`--upper_delta`**（条件必填：仅在 `--analog yes` 时使用）：低于 / 高于查询前体 m/z 的类似物窗口宽度（单位 Da，>= 0）。负宽度会被拒绝（`INVALID_ANALOG_DELTA`）；绝不可翻转其符号（“-10 Da below”既不是“10 Da below”，也不是“10 Da above”）。推导规则：更宽的类似物窗口会返回更多但可靠性更低的类似物。
- **`--cache`**（必填）：`yes` 允许 fastMASST 从其服务端缓存响应相同查询（可能反映较早版本的谱库状态）；`no` 强制执行新检索。推导规则：重复查询选 `yes`，需匹配当前最新谱库选 `no`。
- **`--max_results`**（必填）：报告并拉取注释的最大命中条数（>= 1）；每条命中需要消耗一次注释请求（限速 1 次/秒）。推导规则：根据时间预算确定。
- **`--task_timeout_s`**（必填）：等待 fastMASST 检索完成的秒数（> 0）。推导规则：根据时间预算确定；类似物检索耗时更长。
- **`--request_timeout_s`**（必填）：每次 HTTP 请求的单次尝试超时秒数（> 0，最多重试两次）。推导规则：根据时间预算确定。
- **`--output`**（必填）：输出 JSON 文件路径（不能是目录）；其父目录必须已存在且可写（脚本不会自动创建）。

## 输出说明

脚本将结果原子写入 `--output`（仅在完整写入后才可见），并向 stdout 输出一行清单（`status`、`skill`（`gnps-spectral-search`）、`output_file`、`fastmasst_matches`、`num_hits`、`ion_mode_counts`、`top_hit`、`jq_hint`）。

输出文件包含：

- **`status`**：`success`（至少一条命中）或 `no_matches`。
- **`database`**：恒为 `GNPS`。
- **`query_precursor_mz`**、**`query_precursor_charge`**：原样回显的查询参数。
- **`match_counts`**：`fastmasst_matches`、`below_min_cosine`（完整性检查，通常为 0）、`opposite_polarity`、`below_min_matched_peaks`、`qualified`、`truncated_by_max_results` 以及 `ties_cut_by_max_results`（与最后一条报告命中余弦得分并列但被截断的匹配数；若非零可调高 `--max_results`）。
- **`ion_mode_counts`**：按 `ion_mode` 统计的报告命中数（null 计入 `unknown`）。
- **`num_hits`**：报告的命中条数（`hits` 数组长度）。
- **`hits[]`**：按 `cosine_score` 降序排列（并列项保留 fastMASST 原始顺序）：
  - `cosine_score`、`matched_peaks`：原样透传的 fastMASST 原始值。
  - `compound_name`、`smiles`、`inchi`（带 `InChI=` 前缀）、`formula`（优先取 GNPS 分子式，否则从单组分 InChI 读取；带电物种附带电荷后缀如 `C5H14NO+`；未知时为空字符串）、`adduct`（GNPS 拼写）、`instrument`。
  - `ion_mode`（`positive`、`negative` 或 null）与 `polarity_matches_query`（true、false，或在极性未知、`ion_mode` 与 `adduct` 冲突时为 null）。
  - `library_precursor_mz`（谱库记录的前体 m/z，非查询值）与 `delta_mass`（查询减去谱库前体 m/z，单位 Da）。
  - `spectrum_id`（`CCMSLIB…`）、`usi`、`dataset`、`source_database`、`source_url`。
  - `annotation_status`：`library_accession`（带注释的参考谱图）、`no_library_accession`（数据索引命中，不含化合物字段）、`annotation_fetch_failed` 或 `annotation_ambiguous`（仅填充 fastMASST 字段，原因见 `annotation_error`）。连续 3 次注释请求失败后，其余注释请求将被跳过。
- **`computation_metadata`**：`query_timestamp_utc`（溯源时间戳：GNPS 谱库会动态更新且 fastMASST 不暴露版本号）、`tool_versions`、`parameters_used`。

## 错误处理

被拒绝的输入会以退出码 `2` 退出，并在 stderr 输出 `ERROR_TYPE`、`WHAT_WAS_RECEIVED`、`WHY_REJECTED` 和 `HOW_TO_FIX`；请按 `HOW_TO_FIX` 处理。如果调用方给出的值超出范围而被拒（例如 `INVALID_PRECURSOR_MZ`、`INVALID_MIN_COSINE`），请按原样报告该值及合法范围并停止检索：绝不可修改其符号或量级（负的 m/z 不是正数的笔误），绝不可换用自拟值重跑，也不要报告任何命中结果。但对于不适用的标志（例如搭配 `--analog no` 传入 `--lower_delta` / `--upper_delta` 触发 `INVALID_ARGUMENTS`）则不同：说明其为何不适用，去掉该标志重跑并告知用户。绝不可篡改 MS1 数据的标签来绕过 `UNSUPPORTED_MS1_SPECTRUM`；遇到 `UNSORTED_PEAKS_INPUT` 时请使用谱图预处理工具合并重复 m/z。空的 `--output`、以路径分隔符结尾的路径或已存在的目录会以 `INVALID_ARGUMENTS` 终止；若 `--output` 所在目录不存在或不可写，则会以 `UNWRITABLE_DIRECTORY` 终止。这两种检查均在发送任何检索请求之前执行，且不会自动创建目录。请如实报告错误，切勿声称已为该路径生成结果。

外部故障会以退出码 `1` 退出，并向 stdout 输出单行清单 `{"status": "tool_failure", "skill": "gnps-spectral-search", "output_file": null, "error": ...}`：包括 fastMASST HTTP 或 API 错误、检索状态既非进行中也非 `COMPLETED`（未知的 `--library` 会返回简短错误如 `'Delta Mass'`）、超出 `--task_timeout_s`、意外的结果载荷（绝不会误报为 `no_matches`），或检索完成后写入 `--output` 失败（不会残留半成品文件）。

## 数据来源

示例 MS2 谱图（`caffeine_ms2.json`）：改编自 MassBank 记录 `MSBNK-UFZ-UF408903`（*Caffeine; LC-ESI-ITFT; MS2; CE: 35; R=15000; [M+H]+*; Schulze, T. & Krauss, M., Department of Effect-Directed Analysis, Helmholtz Centre for Environmental Research - UFZ GmbH, Leipzig, Germany; Copyright (C) 2017; https://massbank.eu/MassBank/RecordDisplay?id=MSBNK-UFZ-UF408903; MassBank: Neumann, S. et al., *Nucleic Acids Res.* **54**, D601–D606 (2026), https://doi.org/10.1093/nar/gkaf1193），采用 CC BY 许可（记录字段 `LICENSE: CC BY`，无版本号；https://creativecommons.org/licenses/）；全部 7 个 m/z 值已重排为 `ms_peaks_v1` JSON 格式，强度均除以基峰强度（m/z `138.0664` 处的 `664590.9`）并保留 6 位小数。
