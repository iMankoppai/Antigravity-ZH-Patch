---
name: metfrag
description: >-
  通过 MetFrag 计算机模拟裂解对 MS2 碎片谱图的候选分子结构进行排序，候选物可来自 PubChem 或给定的 SMILES 列表。适用于在已知中性前体质量与单电荷加合物的情况下，鉴定串联质谱背后的化合物结构。不适用于 MS1 谱图、多电荷前体离子，也不适用于确定分子式或加合物。
metadata:
  publisher: google
---

# MetFrag 计算机模拟裂解（MetFrag In-Silico Fragmentation）

对 MetFragCommandLine 2.6.11 的轻量封装：MetFrag 通过化学键断裂对每个候选物执行裂解，将碎片与 MS2 峰进行匹配，并按 `FragmenterScore` 对候选物排序；封装脚本仅负责获取候选物及转换输入输出格式。在 `database-search` 模式下，候选结构通过在线 NCBI PubChem / Entrez Web 服务实时查询（发送分子式或中性质量窗口，而非使用本地数据库副本）；`score-smiles` 模式则完全离线运行于调用方提供的 SMILES 上。

## 前置条件

1. **`uv`**：确保已安装 `uv` 且位于 `PATH` 中（仅在缺少 `uv` 时阅读 `uv` 技能）。
2. **Java**：需安装 Java 21+ 且 `java` 位于 PATH 中（否则以退出码 2 退出，报错 `MISSING_JAVA_RUNTIME`）。
3. **MetFrag JAR**：`MetFragCommandLine-2.6.11.jar` 需位于 `--binary_install_directory`（或其 `metfrag_cache/` 子目录）中。当指定 `--auto_setup yes` 且文件缺失时，会从官方 GitHub 发布页自动下载到该位置。

## 核心规则

- **固定的 MetFrag 设置**：候选物仅按 `FragmenterScore` 排序，且具有相同 InChIKey 第一段（例如立体异构体）的候选物会被合并为一个。所有固定设置均列在 `computation_metadata.fixed_tool_settings.metfrag_parameters_passed` 中。
- **禁止静默回退**：如果发生 Java 异常或候选物因错误被丢弃且最终未保存任何结果，则本次运行失败；否则会在 stderr 打印警告，受影响的候选物不会出现在排名中。汇报结果时必须提及此类警告。
- **速率限制**：数据库检索须逐次串行运行；脚本通过共享文件锁按主机限流 PubChem（4 次请求/秒）和 Entrez（2.5 次请求/秒）。
- **结果写入文件与 JSON 处理**：始终通过 `--output` 输出结果，并用 `jq`（若无 `jq` 则用简短脚本）查看。当候选物达数千条时，输出文件可达数十 MB（每个候选物约 5 kB），因此请按切片读取（如 `.candidates[:10]`），切勿整份打印。
- **引用与条款**：报告结果时，请注明使用了 MetFrag 2.6.11（LGPL-2.1，https://github.com/ipb-halle/MetFragRelaunched）并引用 Ruttkies et al., *J. Cheminform.* 2016, 8, 3（https://doi.org/10.1186/s13321-016-0115-9）；当 `database-search` 查询 PubChem / Entrez 时，须注明候选结构检索自实时 NCBI 在线服务，且用户需自行遵守适用的服务条款、速率限制及数据许可协议（https://www.ncbi.nlm.nih.gov/home/about/policies/，https://pubchem.ncbi.nlm.nih.gov/docs/programmatic-access）。

## 快速上手

```bash
cat > caffeine_ms2.json <<'EOF'
{"schema_version": "ms_peaks_v1", "ms_level": 2, "peaks": [
  {"mz": 83.0604, "intensity": 0.0023024690828598467},
  {"mz": 110.0714, "intensity": 0.023686150382137342},
  {"mz": 138.0664, "intensity": 1.0},
  {"mz": 151.0984, "intensity": 0.006146187075387279},
  {"mz": 163.0617, "intensity": 0.004557239649233836},
  {"mz": 177.0162, "intensity": 0.008612064956050406},
  {"mz": 195.088, "intensity": 0.04205248672529221}
]}
EOF
uv run scripts/metfrag_search.py score-smiles \
  --peaks_file caffeine_ms2.json \
  --neutral_precursor_mass 194.08037556 --monomer_adduct "[M+H]+" \
  --fragment_tolerance_ppm 5 --fragment_tolerance_da 0.001 \
  --maximum_tree_depth 2 \
  --candidates_smiles "Cn1cnc2c1c(=O)n(C)c(=O)n2C,CSc1ncnc2[nH]cnc12,CCO" \
  --binary_install_directory <tools_dir> --auto_setup no --timeout_s 600 \
  --output metfrag_caffeine.json
jq '{status, top: .candidates[:5] | map({identifier, smiles, formula, score,
  fragmenter_score, num_explained_peaks})}' metfrag_caffeine.json
```

数据库检索需将 `score-smiles` 及 `--candidates_smiles` 替换为 `database-search` 及“参数推导”中列出的标志。上述数值仅为适配示例谱图（参见“数据来源”）的示范参数；各标志推导规则见“参数推导”。

## 输入说明

- **谱图**（`--peaks_file`）：以 `ms_peaks_v1` JSON 文件提供单张 MS2 谱图 `{"schema_version": "ms_peaks_v1", "ms_level": 2, "peaks": [{"mz": ..., "intensity": ...}, ...]}`，需满足有限值 `mz > 0`、`intensity >= 0`（至少一个 > 0），且按严格递增 m/z 排列、无重复值。任意强度尺度均可。每个峰对象必须且仅包含 `mz` 和 `intensity` 两个键（包含其他键将以退出码 2 报 `INVALID_PEAKS_SCHEMA`）；其他顶层键将被忽略。
- **其他格式**（粘贴的峰文本、`.mgf` / `.msp` 文件、表格、从图像读取的峰）：先将其写入上述格式。
- **精确输入**：严格按测量原样复制每一个峰（不增删、不四舍五入）；前体 m/z、加合物与 MS 级别只能取自用户或谱图文件。重复 m/z 请使用谱图预处理工具合并。
- **缺失元数据**：如果 MS 级别、前体（m/z 或中性质量）、加合物或极性缺失或存在歧义，运行前必须向用户或谱图文件获取，或明确报告缺失项。
- **前体离子输入**：必须传入单电荷单体离子。对于单体前体，即观测离子本身；对于多聚体前体（例如 `[2M+Na]+`），请使用 `adduct-mass` 技能输出的 `monomer_adduct` 和 `neutral_mass`。多电荷前体会被拒绝。`--neutral_precursor_mass` 是 `adduct-mass` 计算出的 `neutral_mass`（单个分子 M 的中性单同位素质量），而非 m/z。
- **MetFrag 实际使用的峰**：MetFrag 会根据 `--neutral_precursor_mass` 和加合物推算前体离子 m/z，并忽略所有位于“该 m/z 减去 5 Da”及以上的峰（`num_peaks_used_by_metfrag`）。因此错误的中性质量会直接改变评分。对于多聚体前体，介于单体与多聚体离子 m/z 之间的峰同样会被忽略。

## 参数推导

调用方需获取**测量元数据**（带 `d` 位小数的报告前体 m/z、加合物、极性、MS 级别、仪器类型、以 ppm 计的前体和碎片质量精度）以及**运行环境信息**（安装目录、下载与网络许可、时间预算），本技能本身无法得知这些信息；调用方只能从用户、谱图文件或环境中获取。下方集中说明每个标志的含义、有效范围及**推导规则**。凡在缺乏所依赖信息的前提下选定的值均为假设，必须作为假设予以报告。单个建议值是针对所述目标的推荐选择，而非默认硬编码；目标不同时应相应调整。相关运行之间应保持参数一致。

所有参数均需显式传入，无内置默认值。条件标志仅在所述上下文中有效，在其他上下文中会被拒绝。必须且只能选择一个子命令：`database-search`（从 PubChem 检索候选物）或 `score-smiles`（对显式提供的候选物离线打分）。

### 两个子命令共有的标志

- **`--peaks_file`**（必填）：MS2 谱图文件（参见“输入说明”）。
- **`--neutral_precursor_mass`**（必填）：MetFrag 的 `NeutralPrecursorMass`，即分子 M 的中性单同位素质量，单位 Da（> 0）。推导规则：使用 `adduct-mass` 对报告前体计算得到的 `neutral_mass`。
- **`--monomer_adduct`**（必填）：单电荷单体加合物，采用 Fiehn 规范名或 MetFrag 自有拼写；不接受其他拼写。输出中统一报告 Fiehn 规范名。推导规则：取自 `adduct-mass` 对报告前体输出的 `monomer_adduct`。
  - `[M+H]+`、`[M+NH4]+`、`[M+Na]+`、`[M+K]+`、`[M+CH3OH+H]+`、`[M+ACN+H]+`、`[M+ACN+Na]+`、`[M+2ACN+H]+`、`[M-H]-`、`[M+Cl]-`（两者拼写相同）
  - `[M+FA-H]-` 或 `[M+HCOO]-`
  - `[M+Hac-H]-` 或 `[M+CH3COO]-`
  - `[M+Na-2H]-` 或 `[M-2H+Na]-`
  - `[M+K-2H]-` 或 `[M-2H+K]-`
  - `[M]+` 和 `[M]-`，用于固有带电分子（MetFrag 的 `[M]` 不带极性，不被接受）
- **`--fragment_tolerance_ppm`**（必填）：MetFrag 的 `FragmentPeakMatchRelativeMassDeviation`，单位 ppm（>= 0）。推导规则：碎片质量精度；若未知，假设与前体精度相同。
- **`--fragment_tolerance_da`**（必填）：MetFrag 的 `FragmentPeakMatchAbsoluteMassDeviation`，单位 Da（>= 0）。实际匹配窗口为两者之和 `fragment_tolerance_da + m/z * fragment_tolerance_ppm * 1e-6`，因此二者之一可以为 0，但不能同时为 0。推导规则：低 m/z 处的下限（MetFragCL 文档示例为 5 ppm 搭配 0.001 Da）。注意两者是相加关系，过宽的窗口会拉平候选物排名区分度。
- **`--maximum_tree_depth`**（必填）：MetFrag 的 `MaximumTreeDepth`，最大连续断键深度（>= 1）。推导规则：MetFragCL 文档示例使用 `2`；运行时间随深度急剧增加（深度为 3 时数十个候选物就可能超过 300 s），因此面对数百或数千个候选物检索时请使用 `2`。
- **`--binary_install_directory`**（必填）：存放 JAR 文件或其 `metfrag_cache/` 子目录的路径（参见“前置条件”）。若 JAR 已存在，该目录可为只读；MetFrag 在系统临时目录中运行。推导规则：调用方存放 MetFrag JAR 或 `metfrag_cache/<JAR>` 的目录，或允许安装的目录。
- **`--auto_setup`**（必填）：`yes` 在 JAR 缺失时自动下载（需网络访问）；`no` 绝不下载，JAR 缺失时以退出码 `1` 退出。推导规则：仅在允许向 `--binary_install_directory` 下载时设为 `yes`。
- **`--timeout_s`**（必填）：仅针对 MetFrag 运行阶段的超时秒数上限（> 0）；PubChem 检索与首次下载时间另计。推导规则：依据时间预算设定；运行时间随候选数量、分子大小和深度增长。在深度为 2 时，约 400 Da 分子的打分速度约为每候选物 25–45 ms（5000 个候选物约 2–4 分钟；15000 个候选物约 6–11 分钟）；建议预留约 1.5 倍余量（例如 15000 个候选物设为 1000 s），更大分子需进一步增加。
- **`--output`**（必填）：输出 JSON 文件路径；空值、以路径分隔符结尾或指向已存在目录均会以退出码 2 报 `INVALID_ARGUMENTS`。其父目录必须已存在且可写（会在任何下载、数据库请求或 MetFrag 运行前检查；否则以退出码 2 报 `UNWRITABLE_DIRECTORY`）。

### `database-search` 的专属标志

- **`--database`**（必填）：`PubChem`，目前唯一受支持的数据库（体量庞大、异构体众多）。需要网络访问 `pubchem.ncbi.nlm.nih.gov`，使用 `--elements` 时还需访问 `eutils.ncbi.nlm.nih.gov`；无网络时请使用 `score-smiles` 对已知候选物打分。
- **`--formula`** / **`--elements`**（二选一，必传其一）：`--formula` 为已知中性分子式（会规范化为 Hill 顺序，例如 `H10C8O2N4` → `C8H10N4O2`），仅对完全符合该分子式的候选物打分，不设质量窗口。`--elements` 用于未知分子式时的元素字母表（例如 `CHNOPS`），仅对元素组成属于其子集的候选物打分；氢原子与其他元素一样参与过滤，因此务必包含 `H`。两者均仅接受 MetFrag 元素表中的元素。推导规则：仅当分子式已知或被采纳时使用 `--formula`；否则根据化合物已知信息构造包含 `H` 的元素集（漏掉必需元素会排除真实结构，多余元素会增加候选物数量）。
- **`--database_mass_tolerance_ppm`**（条件必填：仅与 `--elements` 搭配使用且此时必填）：围绕 `--neutral_precursor_mass` 的中性质量检索窗口，单位 ppm（有限值，> 0）；换算成 Da 的窗口 `--neutral_precursor_mass * ppm * 1e-6` 也必须为有限值（否则以退出码 2 报 `INVALID_DATABASE_MASS_TOLERANCE`）。推导规则：`(precursor accuracy in ppm × precursor m/z + 10^-d × 1e6) / (n × M)`，其中 M 为 `--neutral_precursor_mass`，n 为前体离子包含的分子数，因为窗口施加于 M，而精度对应于实测 m/z（且可能被截断至 d 位小数）；若精度未知，可假设采用 SIRIUS 6.2.2 仪器配置偏差（Orbitrap 或 FT-ICR 为 5 ppm，Q-TOF 或未知仪器为 10 ppm）。
- **`--max_candidates`**（必填）：候选物数量上限（> 0），在打分前按检索顺序截取前 N 个候选物。推导规则：参见下方“上限规则”。
- **`--pubchem_max_cids`**（必填）：从标识符检索中获取的 PubChem CID 最大数量（> 0）。推导规则：参见下方“上限规则”。
- **`--pubchem_retrieval_timeout_s`**（必填）：PubChem 属性查询阶段的时间预算，单位秒（> 0，每批查询 200 个 CID；已启动的批次会执行完毕，因此总耗时可能略超一次请求时间）。推导规则：参见下方“上限规则”。
- **上限规则**（`--max_candidates`、`--pubchem_max_cids`、`--pubchem_retrieval_timeout_s`）：更高的上限会提高真实结构被纳入打分的概率，代价是耗时更长；务必检查 `status` 是否为 `incomplete_retrieval`。使用 `--formula` 时，请将 `--max_candidates` 与 `--pubchem_max_cids` 设为相同值（超出 `--max_candidates` 的 CID 虽会被查询属性但永远不会被评分）。对未知物执行 PubChem 分子式检索时，两者均设为 `15000`，`--pubchem_retrieval_timeout_s` 设为 `600`：类药小分子的 PubChem 分子式列表通常包含 5000–15000 个异构体，且真实结构往往排在列表靠后位置，因此 15000 在大多数情况下可覆盖完整列表（查询耗时数分钟，600 s 为 PubChem 响应缓慢留出充足余量）。仅在时间预算紧张时使用较小上限，并如实报告该上限。

### `score-smiles` 的专属标志

- **`--candidates_smiles`**（必填）：以逗号分隔的 SMILES 列表，每个 SMILES 须为单个连通、未同位素标记、净电荷为 0 的分子（仅搭配 `[M]+` / `[M]-` 时允许净电荷为 +1 / -1）。候选物按输入顺序依次命名为 `cand_<n>`。

## 候选物检索机制

- **PubChem**：使用 `--formula` 时，检索所有完全匹配该分子式的记录；使用 `--elements` 时，检索落入中性质量窗口 `neutral_precursor_mass * (1 ± ppm * 1e-6)` 且元素组成符合字母表的记录。无结构、分子式带电荷或含同位素标记的记录会被跳过并计数。剩余记录先按质量偏差排序，再按标识符检索顺序排序（使用 `--formula` 时，PubChem 会将注释完善的记录如获批药物和具名天然产物排在前面；使用 `--elements` 时，最新入库的记录排在前面，因此被 `--pubchem_max_cids` 截断会遗漏已知很久的经典化合物），然后取前 `--max_candidates` 个进入打分。同一分子式的异构体质量完全相同，因此在 `--formula` 模式下检索顺序单独决定了哪些异构体会被打分：筛选库与商业目录化合物常常排在数千个异构体之后，过小的上限可能会漏掉真实结构。带电化合物（如季铵盐）无法通过此方式检索，请改用 `score-smiles` 打分。
- **不完整的 PubChem 检索**：如果存在的 CID 多于 `--pubchem_max_cids`、符合条件的候选物多于 `--max_candidates`（`cap_reached`）、检索超时，或某个属性查询批次失败（失败批次会被跳过；若所有批次均失败，则运行报 `tool_failure`），脚本仍会对已收集的候选物打分，但将 `status` 设为 `incomplete_retrieval`。务必向用户报告该状态，切勿将排名呈现为完整结果。如果所用上限低于“参数推导”中的推荐值且时间预算允许，可按推荐值重跑一次；否则在调高上限前先征询用户意见。
- **无质量窗口过滤**：`score-smiles` 和 `--formula` 模式不施加质量窗口过滤：请检查每个候选物的 `mass_deviation_ppm_from_neutral_mass`，仅将质量与前体相符的候选物作为结果呈现。

## 输出说明

stdout 输出的清单为单行 JSON 对象，包含 `status`、`output_file`、`search_mode`、`source_db`、`num_candidates`、`top_candidate` 和 `jq_hint`；退出码为 1 时输出 `{"status": "tool_failure", "skill": "metfrag", "output_file": null, "error": "<message>"}`（错误消息同时输出至 stderr）。

`--output` 文件（原子写入）包含：

- **`status`**：`success`（至少一个已打分候选物）、`no_candidates`（有效结果）或 `incomplete_retrieval`（仅限 `database-search`，参见“候选物检索机制”）。
- **`search_mode`**（`formula_database`、`mass_window_database`、`score_smiles`）、**`source_db`**（`PubChem`、`CandidatesSMILES`）、**`monomer_adduct`**（Fiehn 规范名）、**`neutral_mass`**（`--neutral_precursor_mass` 传入值）、**`formula`**、**`num_candidates`**。
- **`candidates`**，按 MetFrag 顺序（先 `score` 后 `fragmenter_score` 降序）排列：`identifier`（PubChem CID 或 `cand_<n>`）、`name`（PubChem 为 `<Title> (<IUPAC name>)`，常用名在前）、`smiles`、`inchi_key`、`formula`、`monoisotopic_mass`、`mass_deviation_ppm_from_neutral_mass`、`score`（单次运行内归一化得分，最佳为 1.0）、`fragmenter_score`（原始得分，跨次运行比较请用此字段）、`num_explained_peaks`、`num_peaks_used_by_metfrag`、`explained_peaks`、`source_db`。
- **`explained_peaks`**（每个候选物内部均有，同时顶层提供第 1 名候选物的详情）：`mz` 和 `intensity`（精确输入峰数值）、`annotation`（MetFrag 碎片分子式，例如 `[C6H7N3O]+H+`）、`mz_printed_by_metfrag`、`fragmenter_score_value`。
- **`pubchem_retrieval`**（仅限 `database-search`）：标识符检索详情、按原因分类的跳过计数、`candidates_kept`、`cap_reached`、`retrieval_incomplete_reason`。
- **`metfrag_process_summary`**：MetFrag 候选计数及 Java 异常日志行。
- **`candidate_smiles_rows`**（仅限 `score-smiles`）：提交给 MetFrag 的候选物行数据。
- **`computation_metadata`**：`parameters_used`（传入标志、规范化值及 MetFrag 加合物代码）与 `fixed_tool_settings`（版本号、JAR 路径、`metfrag_parameters_passed` 即实际传给 MetFrag 的精确参数）。

## 错误处理

- **退出码 `0`**：MetFrag 运行完成，具体状态见 `status`。
- **退出码 `1`**：工具故障（`tool_failure` 清单）：JAR 缺失或下载失败、MetFrag 运行失败/超时/输出不一致、在收集到任何候选物前 PubChem 失败（或返回意外载荷），或无法写入 `--output` 文件。请如实报告；仅在征得调用方同意后才重试或切换 `--auto_setup`。
- **退出码 `2`**：输入被拒绝；stderr 输出 `ERROR_TYPE`、`WHAT_WAS_RECEIVED`、`WHY_REJECTED` 和 `HOW_TO_FIX`，明确指出了修复方式。如果调用方给出的数值被拒绝（例如 0 ppm 或在 Da 下非有限的窗口触发 `INVALID_DATABASE_MASS_TOLERANCE`，或 0 ppm 且 0 Da 触发 `INVALID_FRAGMENT_TOLERANCE`），请按原样报告该值与合法范围并停止运行：仅能用来自任务的有效值重跑，绝不可改变符号或量级，也不要报告任何得分。像 `-1e5` 或 `-inf` 这样的负值会被当作命令行标志解析（`INVALID_ARGUMENTS`），同样按无效值报告。解决退出码 `2` 的唯一方法是严格按 `HOW_TO_FIX` 修正输入，切勿直接绕过脚本运行 MetFrag/Java/JAR、反查 JAR 或自写打分代码。切勿自行推断或违背以下规则：
  - `INVALID_ARGUMENTS`：也包括空的 `--output`、以路径分隔符结尾的路径或指向已存在目录的路径。
  - `FLAG_NOT_APPLICABLE`：该标志在当前模式下无意义（例如 `--database_mass_tolerance_ppm` 是 `--elements` 检索的质量窗口，而已知 `--formula` 已固定了质量）。向用户解释原因；若去掉该标志重跑，须在回答中说明。
  - `UNSUPPORTED_METFRAG_ADDUCT`：加合物匹配严格。请使用 `adduct-mass` 技能获取规范 Fiehn 名称（`adduct_mass.py neutral-mass` 会输出 `canonical_adduct`；对多聚体则使用其 `monomer_adduct` 和单个 M 的 `neutral_mass`），若在支持列表中则传入该名称；绝不可替换为其他加合物。若不在列表中，报告 MetFrag 无法对其建模。
  - `UNSUPPORTED_CHARGE_STATE`：报告无法评估多电荷前体，保留原电荷态（不可替换为单电荷）。
  - `UNSUPPORTED_CANDIDATE_STRUCTURE`：若涉及同位素标记，如实报告并保持原结构不变（不可替换为未标记分子）；若永久带电候选物搭配质子化或去质子化前体，请说明它仅适用于 `[M]+` / `[M]-`，且不为其报告得分。
  - `UNSUPPORTED_MS1_SPECTRUM`：报告 MetFrag 需要 MS2 谱图，保持原 MS 级别不变。
  - `UNSORTED_PEAKS_INPUT`：使用谱图预处理工具对峰排序并合并重复 m/z，其余每个峰保持实测原值。

## 数据来源

示例 MS2 谱图（`caffeine_ms2.json`）：改编自 MassBank 记录 `MSBNK-UFZ-UF408903`（*Caffeine; LC-ESI-ITFT; MS2; CE: 35; R=15000; [M+H]+*; Schulze, T. & Krauss, M., Department of Effect-Directed Analysis, Helmholtz Centre for Environmental Research - UFZ GmbH, Leipzig, Germany; Copyright (C) 2017; https://massbank.eu/MassBank/RecordDisplay?id=MSBNK-UFZ-UF408903; MassBank: Neumann, S. et al., *Nucleic Acids Res.* **54**, D601–D606 (2026), https://doi.org/10.1093/nar/gkaf1193），采用 CC BY 许可（记录字段 `LICENSE: CC BY`，无版本号；https://creativecommons.org/licenses/）；全部 7 个 m/z 值已重排为 `ms_peaks_v1` JSON 格式，强度均除以基峰强度（m/z `138.0664` 处的 `664590.9`）。
