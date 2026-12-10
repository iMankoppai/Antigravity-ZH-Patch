---
name: rdkit-smiles-validation
description: >-
  使用 RDKit 校验 SMILES 结构，并报告其规范 SMILES、分子式、单同位素质量、环与双键计数以及不饱和度（RDBE）。适用于被问及 SMILES 或结构是否有效或化学上合理（价态、电荷）、核验候选结构、与已知或预测分子式比对，或计算环数与不饱和度。不适用于离子 m/z 与中性质量换算、化合物检索或依据谱图给结构打分。
metadata:
  publisher: google
---

# RDKit SMILES 校验（RDKit SMILES Validation）

使用 RDKit 校验单个 SMILES 字符串，并报告其规范形式、分子式、质量、环与不饱和度计数以及 InChI。

## 前置条件

1. **`uv`**：确保已安装 `uv` 且位于 `PATH` 中（仅在缺少 `uv` 时阅读 `uv` 技能）。

## 核心规则

- **使用脚本**：使用 `scripts/validate_smiles.py` 计算分子式、质量、环/键计数与 RDBE，切勿临时编写 RDKit 代码或手动计算。
- **带电结构**：明确报告你采用了哪一种质量（离子质量或中性质量）以及哪一种分子式比对字段（`formula_match` 或 `formula_match_ignoring_charge`）。如果未指明是否应计入电荷，请选定一种并明确声明。
- **JSON 处理**：使用 `jq`（若无 `jq` 则使用 Python）查看 `--output` JSON 文件。
- **保留结果**：将 `--output` JSON 文件保留在原处，不要删除。

## 快速上手

```bash
uv run scripts/validate_smiles.py \
  --smiles "Cn1c(=O)c2c(ncn2C)n(C)c1=O" \
  --expected_formula C8H10N4O2 \
  --output caffeine.json
```

上述数值仅为示例；各标志含义与推导方式见“参数推导”。stdout 会打印简短的 JSON 清单，完整结果写入 `--output`。

## 输入说明

- **每次调用传入单个 SMILES，且不含空白字符。** 若有多个候选结构，请按顺序逐个运行脚本，并为每个候选物指定独立的 `--output` 文件。
- **其他表示形式**：如果结构以化合物名称、结构图、图片、InChI 或表格形式给出，请先转换为 SMILES。精确输入：严格按源信息写出所有原子、电荷与立体中心（不增不删）；如果结构存在歧义，请先澄清或明确报告歧义。
- **盐与多片段 SMILES**（以 `.` 分隔）会严格按输入原样评估：`formula` 与 `monoisotopic_mass` 会涵盖全部片段（`num_fragments` > 1），且 `rdbe` 为 `null`。如果实际意图仅针对母体化合物（例如质谱中观测到的物种），请仅传入该片段并在报告中说明。
- **带电物种**（`[N+]`、`[O-]` 等）同样按原样评估：`monoisotopic_mass` 为离子质量，且 `formula` 带有电荷后缀（`C4H12N+`）。使用质量前请先核查 `formal_charge`。`neutral_formula_mass`（未做电子质量校正）对应于加合物计算器对固有带电 `[M]+` / `[M]-` 所期望的中性质量。
- **同位素标记**（`[13C]`、`[2H]`）在 `formula` 中按其元素符号计数；两种质量均采用所标记同位素的质量，且 `has_isotope_labels` 为 `true`。通配符/连接点原子（`*`）没有明确元素或质量，会返回 `valid: false`（`error_stage: "parse"`）。

## 参数推导

此处集中说明每个标志的含义、可接受值及推导方式。调用方只能从用户或上游工具结果中获取结构和预期分子式，本技能本身无法得知这些信息。

- **`--smiles`**（必填）：单个不含空白字符的 SMILES 字符串。推导规则：按给定的候选结构原样传入（参见“输入说明”）。
- **`--output`**（必填）：结果 JSON 普通文件的路径（不能是目录、符号链接或特殊设备）。其所在目录必须已存在，脚本不会自动创建。推导规则：为每个候选物分配一个新的文件名。
- **`--expected_formula`**（可选；不需比对时省略）：用于与 `formula` 比对的已知或预测分子式，可采用任意元素顺序（`ClH`、`H6C2O`、`CH3CH2OH` 均支持）；脚本会将其改写为 RDKit 记法（`expected_formula_normalized`：Hill 顺序，无碳时 H 在前，例如 `HCl`）。带电物种需附带电荷后缀（`+`、`-`、`+2` 等）。将被拒绝的内容：空格、括号（应写作 `C4H12N+`，而非 `(CH3)4N+`）、得分或其他文本、同位素标记、未知元素、零计数以及 `none`。推导规则：取自调用方已知或工具预测的分子式（如分子式鉴定结果）；否则省略。

## 输出说明

stdout 清单包含 `status`、`output_file`、`valid`、`jq_hint` 及简短结果摘要。`--output` 文件包含 `smiles`、`valid` 以及：

当 `valid: true` 时：

- **`canonical_smiles`**：RDKit 规范异构 SMILES。
- **`formula`**：RDKit `CalcMolFormula` 跨全部片段计算出的分子式，附带净电荷后缀（`C4H12N+`、`H8N2+2`）。
- **`monoisotopic_mass`**：按原样书写的物种单同位素质量，单位 Da（已做电子质量校正）；**`neutral_formula_mass`**：同一分子式对应的中性原子质量之和（对于不带电物种两者相等）。
- **`num_fragments`**、**`num_rings`**（真实 SSSR 环数：立方烷为 5）、**`num_double_bonds`**、**`num_triple_bonds`**（凯库勒化结构图）、**`formal_charge`**、**`num_radical_electrons`**、**`has_isotope_labels`**。
- **`rdbe`**：基于分子式计算的环加双键当量（采用 Kind & Fiehn 2007 价态）；当 `|formal_charge| + num_radical_electrons` 为奇数时为半整数。不要将其与环/键计数直接划等号（含 S=O、P=O 时二者不同）。遇到多片段 SMILES 或表外元素（B、Se、金属）时为 `null`，并附带 `rdbe_null_reason` / `rdbe_unmodelled_elements`。
- **`inchi`**、**`inchi_key`**、**`inchi_error`**，外加 `inchi_warnings`、`rdkit_warnings`（RDKit 日志消息）与常量 `message`。

当 `valid: false` 时：**`error_stage`**（`parse` = 语法错误，`sanitize` = 非法价态/电荷/芳香性）、**`error`**、**`rdkit_messages`**（具体 RDKit 消息，如 `AtomValenceException: ...`）以及 **`hint`**。

当传入 `--expected_formula` 时（无论有效与否）：**`expected_formula`**（去首尾空白）、**`expected_formula_normalized`**、**`formula_match`**（精确匹配，含电荷后缀）以及 **`formula_match_ignoring_charge`**（双方去除电荷后缀后比对，例如 `C4H12N` 对比 `C4H12N+`）；对于无效 SMILES，两个比对字段均为 `null`。

`computation_metadata` 记录 `parameters_used`（`expected_formula`）与 `rdkit_version`。

## 错误处理

无论 `"valid": true` 还是 `"valid": false`，退出码均为 `0`：无效 SMILES 本身属于合法结果；请阅读 `error_stage`、`error` 和 `hint`，修正 SMILES 后重跑。退出码 `1` 表示工具故障（如 `--output` 不可写），并在 stdout 输出 `{"status": "tool_failure", "output_file": null, "error": ...}`。退出码 `2` 会在 stderr 输出包含 `HOW_TO_FIX` 的 `ERROR_TYPE` 信息块且不写入文件，错误类型包括：`INVALID_ARGUMENTS`（也包括空的 `--output`、以路径分隔符结尾或指向目录/符号链接/特殊文件的路径）、`EMPTY_SMILES`、`INVALID_SMILES_WHITESPACE`、`EMPTY_EXPECTED_FORMULA`、`INVALID_EXPECTED_FORMULA`。

## 数据来源

结构校验与理化性质计算：RDKit（BSD-3-Clause，https://github.com/rdkit/rdkit/blob/master/license.txt，https://www.rdkit.org）。分子式 RDBE 定义：Kind, T. & Fiehn, O., *BMC Bioinformatics* **8**, 105 (2007), eq. 1（https://doi.org/10.1186/1471-2105-8-105，CC BY 2.0）。
