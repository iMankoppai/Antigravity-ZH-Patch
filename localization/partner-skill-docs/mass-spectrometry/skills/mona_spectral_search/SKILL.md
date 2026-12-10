---
name: mona-spectral-search
description: >-
  检索北美质谱库（MassBank of North America，MoNA），查找与实测 MS2 碎片谱图匹配的参考 MS2 谱图（包括实验谱图及带标记的计算机模拟谱图），并按余弦相似度排序。适用于根据 MS2 谱图与观测前体 m/z 鉴定化合物，作为谱图预处理之后、分子式预测或计算机模拟裂解之前的首要鉴定步骤。不适用于 MS1 谱图、计算机模拟裂解、分子式或结构预测，或其他谱图库。
metadata:
  publisher: google
---

# MoNA 谱库检索（MoNA Spectral Search）

使用前体 m/z 窗口和可选的加合物/极性过滤器查询加州大学戴维斯分校（UC Davis）在线 MoNA REST API（`https://mona.fiehnlab.ucdavis.edu`，非本地数据库副本；不会上传碎片峰），下载匹配的 MoNA 参考谱图，并在本地使用精确二分图余弦相似度（`matchms` `CosineHungarian`）对照查询 MS2 谱图打分。

> [!IMPORTANT] MoNA 检索可能需要数分钟（同质量拥挤窗口、回退检索、MoNA 服务器响应缓慢等情况）。请等待其运行完成并读取输出文件后再报告化合物结构（命令转入后台运行时亦然；期间可并行开展其他分析）。提前中止检索或调小 `--max_library_spectra` 重跑都会导致结果不完整。

**何时询问用户：**

- 如果 `--output` 所在目录不存在，请向用户询问应将结果写入何处。脚本不会自动创建目录，并会以 `UNWRITABLE_DIRECTORY` 终止。
- 如果 `library_retrieval.library_spectra_truncated` 为 `true`，说明命中结果尚非最终完整结果。如果上限是用户指定的，在提高上限前先询问用户；否则按“检查截断”说明调高 `--max_library_spectra` 重跑一次并告知用户。

## 前置条件

1. **`uv`**：确保已安装 `uv` 且位于 `PATH` 中（仅在缺少 `uv` 时阅读 `uv` 技能）。

## 核心规则

- **优先检索；无内置置信度阈值**：谱图预处理完成后立即运行谱库检索，无需先推导分子式。本技能仅应用调用方指定的 `--min_cosine` 和 `--min_matched_peaks`。某条命中是否足以鉴定该化合物，由调用方依据 `cosine_score`、`matched_peaks` 以及命中的加合物和 `library_precursor_mz` 是否与查询相符综合判断；报告结构时需一并报告这些数值。除非用户要求进一步确认，否则不要继续运行分子式、裂解或中性丢失分析。
- **计算机模拟命中不是实验参考谱图**：MoNA 中还包含预测谱图（例如 LipidBlast）。`in_silico: true` 的命中最多仅支持化合物大类或元素总组成，必须作为预测谱图匹配来报告，绝不可称作实验谱库确证。
- **声明所用参数**：报告所有已使用或拟使用的标志值（即使运行被拒也不例外）；按“参数推导”根据仪器推导容差（例如 Orbitrap 采用 5 ppm 精度），凡是在缺乏所依赖信息时选定的值都须明确标注为假设。
- **检索顺序**：记录按 MoNA 服务器顺序返回，而非按相似度排序；因窗口、极性或 MS 级别检查被过滤掉的记录不计入 `--max_library_spectra`。
- **回退检索（Fallback）**：仅在设为 `yes` 且受限检索无任何命中时执行。回退命中（`retrieval: precursor_window_only`）可能带有不同的加合物，搭配 `--ion_mode any` 时还可能带有相反极性；务必核查并报告 `hits[].adduct` 与 `hits[].ion_mode`。
- **谱库前体精度**：部分 MoNA 记录存储的前体 m/z 经过了四舍五入，窄窗口可能无法检索到它们。如果预期的参考谱图缺失，可考虑放宽 `--precursor_tolerance_ppm` 并报告此调整。
- **检查截断**：如果 `library_retrieval.library_spectra_truncated` 为 `true`（超过上限后仍有更多记录、后续分页请求失败，或同一记录被重复返回），即使排在首位的命中得分很高，真实匹配仍可能遗漏。
  - 若某次检索的 `partial_timeout` 为 `true`，原因在 MoNA 服务端：请稍后重试，并说明匹配可能不完整。
  - 否则将 `--max_library_spectra` 提高到已检索谱图数的 2–3 倍（最高约 3000）重跑一次，并同时报告两次运行结果。
  - 切勿通过收窄 `--precursor_tolerance_ppm` 来规避截断。
  - 若仍为 `true`，须明确告知用户谱库匹配可能不完整。
- **显式失败**：任意查询在达到上限前的第一页请求失败、回退检索失败或 `matchms` 报错都会以退出码 `1` 退出且不生成输出文件。请稍后重试，切勿循环盲目重试。
- **串行运行并等待结果**：每个进程对请求的限速为 1 次/秒。请逐次运行检索并等待每次运行完成（后台运行时亦然），依据输出文件汇报结果。
- **输出处理**：始终通过 `--output` 输出，并使用 `jq`（若无 `jq` 则使用 Python）检查文件，切勿打印整份 ID 列表。
- **署名与条款**：引用 MoNA（https://mona.fiehnlab.ucdavis.edu/）及每条报告命中的 `source_url`，并向用户附注一条提醒：用户须自行遵守外部服务的使用条款、速率限制以及适用于所检索 MoNA 谱图的各自记录许可协议（https://mona.fiehnlab.ucdavis.edu/documentation/license）。

## 快速上手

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
uv run scripts/mona_search.py \
  --peaks_file caffeine_ms2.json \
  --precursor_mz 195.0877 --adduct "[M+H]+" --ion_mode positive \
  --fallback_without_precursor_type no \
  --precursor_tolerance_ppm 10 --fragment_tolerance_da 0.01 \
  --min_cosine 0.7 --min_matched_peaks 3 \
  --intensity_power 1 --mz_power 0 \
  --max_results 20 --max_library_spectra 1500 --timeout_s 120 \
  --output mona_results.json
```

随后运行 stdout 清单中打印的 `jq_hint`。上述标志值仅为适配该示例谱图（参见“数据来源”）的示例；各标志推导规则见“参数推导”。

## 输入说明

- `--peaks_file` 须为 `ms_peaks_v1` JSON 对象：包含 `"schema_version": "ms_peaks_v1"`、整数 `"ms_level": 2` 以及 `"peaks": [{"mz": ..., "intensity": ...}, ...]`，数值有限、`mz > 0`、`intensity >= 0`（至少一个 `> 0`），按严格递增 m/z 排序且无重复 m/z。强度可为绝对值或相对值。每个峰对象必须且仅包含 `mz` 和 `intensity` 两个键（任何其他键都会触发 `INVALID_PEAKS_SCHEMA`）；其他顶层键将被忽略。
- **精确输入**：转换其他输入（粘贴的峰文本、`.mgf` / `.msp` 数据块、表格、从图像读取的峰列表）时，严格按实测值复制每个峰（不增删、不四舍五入），按 m/z 排序，并对重复 m/z 进行合并或向用户确认。

## 参数推导

以下每个标志均为必填项，不设默认值。调用方需获取**测量元数据**（带 `d` 位小数的报告前体 m/z、加合物、极性、MS 级别、仪器类型、以 ppm 计的前体和碎片质量精度）以及**运行环境信息**（网络许可、时间预算），本技能本身无法得知这些信息；调用方只能从用户、谱图文件或环境中取值。调用方按下方每项的“推导规则”选定各标志值；凡在缺乏所依赖信息的前提下选定的值均为假设，必须作为假设予以报告。单个建议值是针对所述目标的推荐选择，而非默认硬编码；目标不同时应相应调整。

- **`--peaks_file`**：待查询的 `ms_peaks_v1` 文件（参见“输入说明”），原样参与打分。推导规则：若 MS 级别未知，请询问用户，切勿擅自标记为 MS2。残留前体峰往往是强度最高的峰，若谱库谱图同样包含该峰会拉高余弦得分；如需去除残留前体峰或做其他滤波，请在检索前完成。
- **`--precursor_mz`**：被裂解离子的观测 m/z（`> 0`）。推导规则：直接使用实测观测 m/z，对多聚体离子（如 `[2M+Na]+`）亦然（绝不换算为单体值）；若缺失请向用户询问。
- **`--adduct`**：实测离子的加合物，使用 Fiehn 规范名或已列出的 MoNA 拼写（参见“加合物记法”），或 `none`。推导规则：使用报告的加合物；仅在依然未知时传 `none`。保持所陈述的加合物不变，切勿为了凑出匹配而换成别的加合物。
- **`--ion_mode`**：`positive`、`negative` 或 `any`。`positive` / `negative` 在每次检索中都只保留对应极性的 MoNA 记录，且必须与 `--adduct` 的电荷符号一致；`any` 不做极性过滤。推导规则：使用报告的极性；仅在依然未知时传 `any`。
- **`--fallback_without_precursor_type`**（当 `--adduct` 非 `none` 时必填；为 `none` 时禁止传入）：`yes` 表示当受限检索无命中时，在相同窗口下不限制加合物再次检索；`no` 表示绝不回退。推导规则：除非检索必须严格限定于所声明的加合物，否则选 `yes`。
- **`--precursor_tolerance_ppm`**：窗口半宽，单位 ppm（`> 0` 且 `< 1e6`）。推导规则：前体精度 + `10^-d / precursor m/z × 1e6`（报告 m/z 可能被截断）；若精度未知，可假设采用 SIRIUS 6.2.2 仪器配置偏差（Orbitrap 或 FT-ICR 为 5 ppm，Q-TOF 或未知仪器为 10 ppm）。避免设置数十至数百 ppm。
- **`--fragment_tolerance_da`**：碎片 m/z 容差，单位 Da（`> 0`）。推导规则：至少为最大碎片 m/z 处的碎片精度（Da）；谱库谱图来源仪器多样，更宽的窗口既能找到更多参考谱图，也会引入更多偶然假匹配。
- **`--min_cosine`**：成为有效命中的最低余弦相似度，范围 `(0, 1]`。推导规则：`0.7` 是 GNPS 谱库检索默认阈值（GNPS Documentation，https://ccms-ucsd.github.io/GNPSDocumentation/librarysearch/，MIT License）；更低的值会提高召回率但增加假阳性。
- **`--min_matched_peaks`**：成为有效命中的最少匹配碎片峰数（`>= 1`）。推导规则：小分子通常匹配峰数较少。
- **`--intensity_power`** / **`--mz_power`**：`CosineHungarian` 的指数参数（`>= 0`）。推导规则：始终设为 `1` 和 `0`（标准余弦）；两个标志均必填。
- **`--max_results`**：返回的排名靠前命中条数（`>= 1`）。推导规则：足够用于对比前列候选物即可。
- **`--max_library_spectra`**：每次检索保留的谱库谱图上限（`>= 1`），在经过窗口、离子模式和 MS 级别过滤后计数。推导规则：至少 `1500`，以确保拥挤的同质量窗口（超过 1000 张谱图）能够读取完整（同时检查 `library_spectra_truncated`）。
- **`--timeout_s`**：单次 HTTP 请求超时秒数（`> 0`）。推导规则：MoNA 服务器可能较慢，整个检索可能耗时数分钟，请耐心等待（参见顶部提示）。
- **`--output`**：输出 JSON 文件路径；其所在目录必须已存在且可写（不会自动创建）。

## 加合物记法

传入以下 Fiehn 规范名称之一（或 `none`）：

- 正离子：`[M+3H]3+`、`[M+2H+Na]3+`、`[M+H+2Na]3+`、`[M+3Na]3+`、`[M+2H]2+`、`[M+H+NH4]2+`、`[M+H+Na]2+`、`[M+H+K]2+`、`[M+ACN+2H]2+`、`[M+2Na]2+`、`[M+2ACN+2H]2+`、`[M+3ACN+2H]2+`、`[M+H]+`、`[M+NH4]+`、`[M+Na]+`、`[M+CH3OH+H]+`、`[M+K]+`、`[M+ACN+H]+`、`[M+2Na-H]+`、`[M+IsoProp+H]+`、`[M+ACN+Na]+`、`[M+2K-H]+`、`[M+DMSO+H]+`、`[M+2ACN+H]+`、`[2M+H]+`、`[2M+NH4]+`、`[2M+Na]+`、`[2M+K]+`、`[2M+ACN+H]+`、`[2M+ACN+Na]+`、`[M+H-H2O]+`、`[M+H-2H2O]+`、`[M]+`。
- 负离子：`[M-3H]3-`、`[M-2H]2-`、`[M-H2O-H]-`、`[M-H]-`、`[M+Na-2H]-`、`[M+Cl]-`、`[M+K-2H]-`、`[M+FA-H]-`、`[M+Hac-H]-`、`[M+Br]-`、`[M+TFA-H]-`、`[2M-H]-`、`[2M+FA-H]-`、`[2M+Hac-H]-`、`[3M-H]-`、`[M]-`。

以上为受认可的完整规范名称列表。部分 MoNA 拼写同样被接受：MoNA 使用的无方括号形式（如 `M+H`、`M-H`、`2M+Na`）以及 MassBank 形式（如 `[M+HCOO]-`、`[M+CH3COO]-`、`[M-H2O+H]+`、`[M+FA]-`）。检索时会自动查询该加合物的所有 MoNA 拼写形式，并在输出中报告规范名称。任何其他字符串都会以 `UNSUPPORTED_ADDUCT` 退出；对于未列出的加合物，请使用 `--adduct none`。使用脚本未收录拼写存储的记录只能通过回退检索找到。

## 输出说明

使用 `jq` 检查 `--output` 文件（stdout 清单会打印 `jq_hint` 和 `top_hit`）。关键字段：

- `status`（`success` 或 `no_matches`）、`num_hits`、`ion_mode_counts`（按 `hits[].ion_mode` 统计命中数，`null` 计入 `unknown`）、`query_adduct`。
- `hits[]`，先按 `cosine_score` 再按 `matched_peaks` 排序：`compound_name`、`smiles`、`inchi_key`、`formula`、`adduct`（原样保留 MoNA `precursor type`）、`ion_mode`（`positive` / `negative` / `null`）、`library_precursor_mz`、`in_silico`（预测谱图为 `true`）、`cosine_score`、`matched_peaks`、`source_url`、`retrieval`（`precursor_type_filtered` 或 `precursor_window_only`）。
- `library_retrieval`：`library_spectra_retrieved`、`library_spectra_truncated`、`fallback_without_precursor_type`（仅在实际执行了回退时为 `true`）、`fallback_reason`、`fallback_skipped_reason`、`retrieved_at_utc`（用于弥补 MoNA 无版本号的溯源时间），以及 `retrievals[]`（每次检索的 `queries`、`partial_timeout`、计数及丢弃/跳过 ID 列表）。
- `computation_metadata`：`parameters_used`（传入的原样标志）以及 `fixed_tool_settings`（锁定/已安装的 `matchms`、`polite-http` 版本）。

## 错误处理

退出码：`0` 运行完成（`success` 或 `no_matches`）；`1` 表示 MoNA HTTP/API 错误、意外的 `matchms` 错误或检索完成后写入 `--output` 失败（stdout 输出单行 `{"status": "tool_failure", "skill": "mona-spectral-search", "output_file": null, "error": ...}`，无输出文件也无半成品残留）；`2` 表示输入被拒绝。所有退出码 `2` 的错误均会向 stderr 输出 `ERROR_TYPE`、`WHAT_WAS_RECEIVED`、`WHY_REJECTED` 和 `HOW_TO_FIX`。请针对根因修复一次，切勿盲目重试或更改调用方给出的值。`INVALID_ARGUMENTS` 表示缺少、未知或无效选项的标志（包括带加合物却漏传 `--fallback_without_precursor_type`），或 `--output` 为空、以路径分隔符结尾或是已存在目录（在发送任何 MoNA 请求前检查）。带指数记法或 `-inf` 的负值（如 `-1e5`）会被解析为标志并同样触发 `INVALID_ARGUMENTS`：按无效值报告，绝不可翻转其符号。`NON_FINITE_ARGUMENT` 及数值类 `INVALID_*` 错误表示数值超出了“参数推导”中的合法范围（例如 `--max_results 0`、`--min_matched_peaks 0`、负的 `--precursor_mz`，或过大无法计算/触及 m/z 0 的前体窗口）：按原样报告被拒绝的值和 `WHY_REJECTED` 中的有效范围，然后停止。绝不可修改其符号或量级（负的 m/z 不是正数的笔误），不要用其他数值试探脚本，也不要为其报告任何命中结果。`MISSING_PEAKS_FILE`、`INVALID_PEAKS_JSON`、`INVALID_PEAKS_SCHEMA` 和 `EMPTY_PEAKS_LIST` 涉及峰列表文件。其余错误规则如下：

- **`UNSUPPORTED_ADDUCT`**：匹配严格。使用 `adduct-mass` 技能获取规范 Fiehn 名称（`adduct_mass.py neutral-mass --precursor_mz ... --adduct ...` 输出 `canonical_adduct`），若在列表中则传入；否则使用 `--adduct none` 并向用户说明。绝不可替换为其他加合物。
- **`CONTRADICTORY_ADDUCT_ION_MODE`**：向用户核实正确值；如果极性未知则使用 `--ion_mode any`。
- **`FALLBACK_NOT_APPLICABLE`**：搭配 `--adduct none` 时请省略 `--fallback_without_precursor_type`，或传入已知加合物。
- **`UNSUPPORTED_MS1_SPECTRUM`**：切勿篡改 MS1 谱图或未知级别谱图的标签。
- **`UNSORTED_PEAKS_INPUT`**：在不改变数值的前提下排序并合并重复 m/z。
- **`UNWRITABLE_DIRECTORY`**：`--output` 所在目录不存在或不可写（在发送任何 MoNA 请求前检查，不会自动创建）。请改用已存在且可写目录下的路径。

## 数据来源

示例 MS2 谱图（`caffeine_ms2.json`）：MassBank 记录 `MSBNK-UFZ-UF408903`（*Caffeine; LC-ESI-ITFT; MS2; CE: 35; R=15000; [M+H]+*; Schulze, T. & Krauss, M., Department of Effect-Directed Analysis, Helmholtz Centre for Environmental Research - UFZ GmbH, Leipzig, Germany; Copyright (C) 2017; https://massbank.eu/MassBank/RecordDisplay?id=MSBNK-UFZ-UF408903，在 MoNA 中镜像为 `UF408903`，https://mona.fiehnlab.ucdavis.edu/spectra/display/UF408903；MassBank: Neumann, S. et al., *Nucleic Acids Res.* **54**, D601–D606 (2026), https://doi.org/10.1093/nar/gkaf1193），采用 CC BY 许可（记录字段 `LICENSE: CC BY`，无版本号；https://creativecommons.org/licenses/）；全部 7 个 m/z 值与绝对强度已重排为 `ms_peaks_v1` JSON 格式。本地余弦打分使用 `matchms`（Apache 2.0，https://github.com/matchms/matchms/blob/master/LICENSE）。
