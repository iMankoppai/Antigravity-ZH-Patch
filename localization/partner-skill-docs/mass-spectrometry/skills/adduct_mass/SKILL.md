---
name: adduct-mass
description: >-
  针对已知的 ESI 加合物，在观测到的 MS2 离子前体 m/z 与分析物的中性单同位素质量之间进行换算，并查询加合物的电荷、极性与单体离子。适用于质谱图中已报告加合物的场景；不适用于推断未知加合物或计算平均分子量。
metadata:
  publisher: google
---

# ESI 加合物质量与电荷计算器（`adduct-mass`）

针对 49 种已收录的电喷雾电离（ESI）加合物（含多聚体与多电荷离子），计算精确的前体离子 m/z ↔ 中性单同位素质量换算。

## 前置条件

1. **`uv`**：确保已安装 `uv` 且位于 `PATH` 中（仅在缺少 `uv` 时阅读 `uv` 技能）。

## 核心规则

- **使用脚本**：运行 `scripts/adduct_mass.py`，不要手动进行加合物质量算术运算。
- **本文件与 stderr 信息已足够**：报错后只需报告 `ERROR_TYPE` 信息块，不要为了绕过限制而查看脚本源码或其测试代码。
- **读取输出文件**：使用 `jq`（若无 `jq` 则使用 Python）查看生成的 JSON 文件。

## 快速上手

在包含本 `SKILL.md` 的目录下运行：

```bash
uv run scripts/adduct_mass.py neutral-mass \
  --precursor_mz 195.087652 --adduct "[M+H]+" --output adduct_info.json
jq '{neutral_mass, precursor_charge, ion_mode, monomer_adduct,
  monomer_precursor_mz}' adduct_info.json
```

## 输入说明

脚本仅通过命令行接收普通数值与单个加合物字符串，不读取任何输入文件。

- **加合物记法**：采用 Fiehn 方括号记法 `[nM+X-Y]z+` / `[nM+X-Y]z-`，即方括号内为离子组成，右方括号后为电荷（单位电荷仅写正负号），例如 `[M+H]+`、`[2M+Na]+`、`[M+2H]2+`、`[M+FA-H]-`。脚本接受目录中的所有标准名称与已列出的别名，并在所有输出中报告 Fiehn 规范名称。空格、显式书写的单位电荷 `1` 以及 `+`/`-` 项的顺序都会被忽略，因此 `[M + H]+`、`[M+H]1+` 和 `[M+Na+H]2+` 分别等价于 `[M+H]+`、`[M+H]+` 和 `[M+H+Na]2+`；Unicode 减号（`−`）会被解析为 `-`，自由基标记（`[M]+*`、`[M]+•`）会被去除。
- **转录质谱元数据**（原样复制数值，切勿四舍五入）：
  - `.mgf`：前体 m/z 是 `PEPMASS` 中的第一个数字（第二个数字为强度）；加合物位于 `ADDUCT`、`PRECURSORTYPE` 或 `ION`（GNPS 风格）；极性位于 `IONMODE`，电荷态位于 `CHARGE`（如 `1+`、`2-`）。
  - `.msp`：`PrecursorMZ`、`Precursor_type` 和 `Ion_mode`。
  - 粘贴的文本、表格或从图片读取的数值：严格按所给出的前体 m/z 和加合物使用。
  - 仅在结果毫无歧义时，才将纯写法变体改写为方括号记法：例如正离子模式 / 电荷 `1+` 下的 `M+H` 写作 `[M+H]+`；`[M+H]+1` 写作 `[M+H]+`；负离子模式下的 `[M-H]` 写作 `[M-H]-`。如果元数据中无法读出电荷符号或电荷态，切勿自行补充。
- **缺失或有歧义的元数据**：如果未报告加合物、极性或前体 m/z，或者加合物不在目录中，切勿自行假设（尤其不要默认使用 `[M+H]+` / `[M-H]-`），也不要用目录中“相近”的加合物替代。请先向用户获取，或如实报告该值缺失。基于 MS1 推断加合物超出本技能范围。

## 子命令与参数

各子命令的所有标志均为必填项，不设默认值。每个子命令都会将结果写入 **`--output`** 指定的输出 JSON 文件路径（其所在目录必须已存在）。

- **`neutral-mass`**：观测前体 m/z + 加合物 → 中性质量。
  - **`--precursor_mz`**：被裂解离子的观测 m/z（有限值，> 0），不要四舍五入；小数位数不足会传递误差到 `neutral_mass`。
  - **`--adduct`**：随质谱图报告的加合物（参见“输入说明”）。
- **`precursor-mz`**：中性质量 + 加合物 → 理论前体 m/z。
  - **`--neutral_mass`**：单个中性分析物分子的单同位素质量，单位 Da（有限值，> 0；不是平均分子量）。
  - **`--adduct`**：同 `neutral-mass`。
- **`list`**：列出目录中所有加合物及其电荷、多聚倍数、质量差和可接受的别名。
  - **`--ion_mode`**：`positive`、`negative` 或 `any`。

## 参数推导

调用方需从**测量元数据**（参见“输入说明”）中获取全部数值，本技能本身无法得知这些信息；调用方只能从用户或质谱元数据中取值。

- `--precursor_mz`：按报告给出的观测值，保留全部小数位。
- `--adduct`：按报告给出的加合物，绝不可为了让计算成功而随意挑选。`--ion_mode`：报告的极性，或 `any`。
- `--neutral_mass`：已知的中性单同位素质量（例如某个候选化合物的质量）。

## 输出说明

执行成功时，脚本写出 JSON 文件并向 stdout 打印一行清单（包含 `status`、`subcommand`、`output_file`、`jq_hint`）。

`neutral-mass` / `precursor-mz` 写出一个扁平对象。核心字段：`neutral_mass`（Da，单分子）、`precursor_mz`（`neutral-mass` 回显的输入）或 `theoretical_precursor_mz`（`precursor-mz`）、`precursor_charge`（带符号电荷 z）、`canonical_adduct`（Fiehn 规范名；传递给其他技能时请使用该字段而非原始拼写）、`monomer_adduct` 和 `monomer_precursor_mz`（对应单分子的同类型加合物，例如 `[2M+Na]+` 对应 `[M+Na]+`）。此外还包括：`input_adduct`、`description`、`ion_mode`、`mult`、`is_multimer` 和 `mass_delta`（Da，满足 m/z = (mult * neutral_mass + mass_delta) / |precursor_charge|）。`list` 写出 `ion_mode`、`count`、`aliases`（别名 → 规范名）以及 `adducts[]`（含 `adduct`、`ion_mode`、`precursor_charge`、`mult`、`mass_delta`、`description`、`monomer_adduct`）。所有输出均包含 `computation_metadata.parameters_used`（传入的标志参数）。

- 多电荷前体离子（如 `[M+2H]2+`）保留其电荷态：`monomer_adduct` 即该离子本身。仅支持单电荷离子建模的工具会拒绝它；遇到此类情况请如实报告，切勿强行转换为单电荷离子。
- `[M]+` / `[M]-` 涵盖自由基离子以及固有带电离子（如季铵盐）；`neutral_mass` 是该离子元素组成作为中性物种的质量（对 `[M]+` 为观测 m/z + 电子质量）。

## 支持的加合物

`list --ion_mode any` 提供带有精确数值的权威目录；请通过该命令或下方列表确认某加合物是否受支持，而不要去翻看脚本源码。

- **正离子（33 种）**：`[M+3H]3+`、`[M+2H+Na]3+`、`[M+H+2Na]3+`、`[M+3Na]3+`、`[M+2H]2+`、`[M+H+NH4]2+`、`[M+H+Na]2+`、`[M+H+K]2+`、`[M+ACN+2H]2+`、`[M+2Na]2+`、`[M+2ACN+2H]2+`、`[M+3ACN+2H]2+`、`[M+H]+`、`[M+NH4]+`、`[M+Na]+`、`[M+CH3OH+H]+`、`[M+K]+`、`[M+ACN+H]+`、`[M+2Na-H]+`、`[M+IsoProp+H]+`、`[M+ACN+Na]+`、`[M+2K-H]+`、`[M+DMSO+H]+`、`[M+2ACN+H]+`、`[2M+H]+`、`[2M+NH4]+`、`[2M+Na]+`、`[2M+K]+`、`[2M+ACN+H]+`、`[2M+ACN+Na]+`、`[M+H-H2O]+`、`[M+H-2H2O]+`、`[M]+`。
- **负离子（16 种）**：`[M-3H]3-`、`[M-2H]2-`、`[M-H2O-H]-`、`[M-H]-`、`[M+Na-2H]-`、`[M+Cl]-`、`[M+K-2H]-`、`[M+FA-H]-`、`[M+Hac-H]-`、`[M+Br]-`、`[M+TFA-H]-`、`[2M-H]-`、`[2M+FA-H]-`、`[2M+Hac-H]-`、`[3M-H]-`、`[M]-`。

常见替代拼写（如 `[M+HCOO]-`、`[M+OAc]-`、`[M-H2O+H]+`、`[M-H+2Na]+`）及其二聚体形式（如 `[2M+OAc]-`）均会被接受并解析为规范名称；`list` 会在 `aliases` 字段中列出它们。

## 错误处理

被拒绝的输入会以退出码 `2` 退出，并向 stderr 输出 `ERROR_TYPE`、`WHAT_WAS_RECEIVED`、`WHY_REJECTED` 和 `HOW_TO_FIX`，不会创建输出文件。错误类型包括：`UNSUPPORTED_ADDUCT`、`INVALID_PRECURSOR_MZ`、`INVALID_NEUTRAL_MASS`、`NONPHYSICAL_MASS`（加合物与数值不符，也适用于多聚体的单体离子）、`INVALID_ARGUMENTS`（也包括空的 `--output`、以路径分隔符结尾的路径或指向目录的路径）。Fiehn 表中有两行存在电荷不一致，故不受支持：`[M+IsoProp+Na+H]+`（标为 1+，但 Na⁺ 与 H⁺ 实际为 2+）和 `2M+3H2O+2H`（标为 1+ 且 m/z 为 2M + 28.02312，实际是 2+ 的值）；`[M+IsoProp+H]+` 受支持。对于不受支持的加合物，绝不可用其他加合物替代；缺失值必须先获取。被拒绝的 m/z 或质量必须按原样报告：绝不可改变其符号或量级（负的中性质量不是正数的笔误），也绝不可为其报告任何换算值（无论是手算还是自写代码算出的）。

如果输出文件无法写入（例如所在目录不存在；脚本不会自动创建目录），脚本以退出码 `1` 退出，向 stderr 输出一行 `TOOL_FAILURE`，并向 stdout 输出单行清单 `{"status": "tool_failure", "skill": "adduct-mass", "output_file": null, "error": "..."}`，不创建输出文件。请改用已存在且可写目录下的 `--output` 路径重新运行。

## 数据来源

原子质量：SCINE Utilities `ElementInfo.cpp`（https://github.com/qcscine/utilities/blob/master/src/Utils/Utils/Geometry/ElementInfo.cpp，BSD-3-Clause，https://github.com/qcscine/utilities/blob/master/LICENSE.txt；AME2012 单同位素质量）。电子质量：CODATA 2018（`scipy.constants` `txt2018["electron mass in u"]`，https://github.com/scipy/scipy/blob/main/scipy/constants/_codata.py，BSD-3-Clause，https://github.com/scipy/scipy/blob/main/LICENSE.txt；NIST 存档，https://physics.nist.gov/cuu/Constants/ArchiveASCII/allascii_2018.txt）。加合物与别名：matchms `known_adducts_table.csv`（https://github.com/matchms/matchms/blob/master/matchms/data/known_adducts_table.csv）和 `known_adduct_conversions.csv`（https://github.com/matchms/matchms/blob/master/matchms/data/known_adduct_conversions.csv），采用 Apache 2.0 许可（https://github.com/matchms/matchms/blob/master/LICENSE；Huber, F. et al., *JOSS* **5**, 2411 (2020)）；脱水加合物来自 SIRIUS（Dührkop, K. et al., *Nat. Methods* **16**, 299 (2019)）；`[M]+` / `[M]-` 来自 matchms 及 Ruttkies, C. et al., *J. Cheminform.* **8**, 3 (2016)。
