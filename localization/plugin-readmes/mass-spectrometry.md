# 质谱分析（Mass Spectrometry）

用于 MS2 串联质谱结构解析的智能体技能集，涵盖谱图预处理、ESI 加合离子质荷比换算、中性丢失筛选、SMILES 验证、谱图库检索、分子式鉴定与裂解树构建、计算机模拟裂解（in-silico fragmentation）以及谱图覆盖度评估。

本插件将 Google Antigravity 中的化学推理能力与十项领域技能相结合，这些技能基于开源质谱工具（matchms、SIRIUS、MetFrag、MAGMa、RDKit）以及公共化学与谱图数据库（GNPS、MoNA、PubChem）构建。研究人员可以单独运行某项技能，也可以将它们串联起来，从原始 MS2 谱图出发，一路生成排序后的候选结构及可审计的裂解摘要。

## 技能

-   `spectrum-preprocessing`：使用 matchms 清洗并验证 MS2 碎片峰列表（m/z 窗口过滤、噪声阈值截断、峰数上限控制、母离子区域去除以及重复 m/z 合并）。
-   `adduct-mass`：在 49 种已编目的电喷雾电离（ESI）加合离子（包括多聚体和多电荷离子）之间，实现观测母离子 m/z 与中性单同位素质量的相互换算。
-   `gnps-spectral-search`：通过 GNPS2 fastMASST 查询公共 GNPS 参考谱图库，获取直接匹配和质量偏移类似物的 MS2 匹配结果，并附带化合物名称、分子式和结构注释。
-   `mona-spectral-search`：在指定的母离子 m/z、加合离子及极性窗口内，检索北美质谱库（MoNA）中的实验 MS2 谱图和带标记的计算机模拟 MS2 谱图，并在本地按精确二分余弦相似度对匹配结果排序。
-   `sirius`：针对单电荷 MS2 母离子对候选分子式进行排序，并通过 SIRIUS 6.2.2 裂解树注释碎片峰，支持从头推导或基于已知分子式进行分析。
-   `neutral-loss-lookup`：对照精选的 MS2Analyzer 文献特征闭壳层中性丢失表，筛选母离子到碎片离子以及碎片离子到碎片离子之间的 m/z 差值。
-   `metfrag`：按中性质量或分子式从 PubChem 检索候选结构（或接收自定义 SMILES 列表），并依据 MetFrag 2.6.11 化学键断裂 FragmenterScore 进行排序。
-   `magma`：使用 MAGMa 1.3 化学键断裂和氢重排生成的子结构，对候选 SMILES 结构的 MS2 碎片峰进行注释。
-   `spectral-coverage`：按峰数和加和强度两个维度，计算候选结构已解释碎片列表所覆盖的观测 MS2 峰比例。
-   `rdkit-smiles-validation`：使用 RDKit 验证 SMILES 结构，并报告规范同分异构 SMILES、分子式、单同位素质量、环数与多重键数量以及 RDBE。

## 先决条件

-   **uv**（Python 包管理器）：为所有辅助脚本管理隔离的 Python 环境。首次使用时，如果你的 `PATH` 中尚未安装 uv，智能体将提示你批准安装（首次安装 uv 后建议重启 Antigravity）。
-   **Java 21+**：`metfrag` 要求 `PATH` 中具备 `java`。`sirius` 所使用的 SIRIUS Linux x64 构建版本已自带 Java 21 运行时。
-   **外部工具**（`sirius`、`metfrag`、`magma`）：可通过 `--binary_install_directory` 将技能指向现有的本地目录，或允许首次运行配置（`--auto_setup yes`）从 GitHub 下载固定版本的发行包（SIRIUS 6.2.2 Linux x64 归档包与 `ExtractTrees.jar`、MetFrag 2.6.11 JAR，以及提交 `bfad0cc` 对应的 MAGMa 1.3 Python 源码）。注意：SIRIUS 6.2.2 已超过上游支持周期，不再接收错误修复或安全补丁；用户需自行承担运行不受支持依赖项所带来的任何风险。

## 使用方法

提供一个 MS2 峰列表 JSON 文件（`.json`，包含 `"ms_level": 2`）或直接粘贴峰列表，并在提示词中说明报告的母离子 m/z、加合离子和极性。技能不会自行猜测缺失的 MS 级别、母离子 m/z 值或 ESI 加合离子；如果文件与提示词中均缺少必需的元数据，智能体会在运行前请你确认。加合离子换算和谱图库检索支持多聚体与多电荷 ESI 离子，而分子式裂解树、中性丢失以及计算机模拟裂解技能则要求输入单电荷单体母离子。每一步都会在工作区中写入结构化的 JSON 输出，便于检查或重新运行。对映异构体、许多非对映异构体以及部分相近的位置异构体在串联质谱中的裂解行为几乎相同，需要借助正交测量手段（保留时间、离子淌度或 NMR）加以区分。

-   "将观测到的 m/z 395.1387 的 [M-H]- 母离子换算为其中性单同位素质量及理论 [M+Cl]- 母离子 m/z，并验证 SMILES CC1=CC(NC(=O)N2CCC(C3=NC=NC=C3)CC2)=NN1C1=CC=C(Cl)C=C1 是否匹配该中性质量（5 ppm 以内）及分子式 C20H21ClN6O。"
-   "清洗 spectrum.json 中的 MS2 谱图（母离子 m/z 395.1387）：移除高于母离子 m/z 的峰，合并重复的 m/z 值，并过滤掉相对强度低于 1% 的基线噪声。"
-   "在 0.01 Da 容差范围内，检索 GNPS 参考谱图库中与 spectrum.json（母离子 m/z 395.1387，[M-H]-）匹配的实验 MS2 谱图（包括质量偏移类似物）。"
-   "使用 SIRIUS 预测 spectrum.json 中 Q-TOF MS2 谱图（母离子 m/z 395.1387，[M-H]-）排名前列的候选分子式和碎片峰分子式。"
-   "端到端分析 spectrum.json 中的 Q-TOF 串联质谱（母离子 m/z 395.1387，[M-H]-）：预处理 MS2 峰，检索 GNPS 和 MoNA 参考谱图库，推导分子式，对来自 PubChem 的候选结构进行排序，并总结排名第一候选结构的化学证据。"
-   "使用 MAGMa 为候选 SMILES CC1=CC(NC(=O)N2CCC(C3=NC=NC=C3)CC2)=NN1C1=CC=C(Cl)C=C1 注释 spectrum.json（母离子 m/z 395.1387，[M-H]-）中的 MS2 碎片峰，给出计算机模拟子结构。"
-   "并排比较排名前两位的同分异构体候选结构：按峰数和加和强度计算它们的谱图覆盖度，筛查 MS2 峰中具有诊断意义的文献中性丢失，并解释哪些化学键断裂能够将它们区分开来。"
-   "使用 RDKit 验证排名第一的提议候选结构的 SMILES，确认其规范 SMILES、精确单同位素质量、分子式、环数和 RDBE，并总结任何尚未解释的主要峰或无法区分的立体异构体与区域异构体。"

## 数据处理与外部在线服务

所有辅助脚本均在用户的本地工作站上执行。有三项技能会直接从用户机器查询实时外部在线数据库与 Web API，而非查询这些数据库的本地副本：`gnps-spectral-search` 查询加州大学圣迭戈分校的 GNPS2 / fastMASST 服务（`https://api.fasst.gnps2.org`、`https://external.gnps2.org`）；`mona-spectral-search` 查询加州大学戴维斯分校的北美质谱库（MoNA）REST API（`https://mona.fiehnlab.ucdavis.edu`）；`metfrag`（`database-search` 模式）查询 NCBI PubChem PUG-REST 与 Entrez E-utilities（`https://pubchem.ncbi.nlm.nih.gov`、`https://eutils.ncbi.nlm.nih.gov`）。在这些服务中，可能从用户机器发送的数据项包括：MS2 碎片峰列表（`m/z` 和强度值）、母离子 `m/z` 或中性单同位素质量窗口、母离子电荷、极性与加合离子类型、候选分子式、检索容差与过滤参数，以及匹配的谱图库或化合物标识符。

所有其他技能（`spectrum-preprocessing`、`adduct-mass`、`neutral-loss-lookup`、`rdkit-smiles-validation`、`spectral-coverage`、`sirius`、`magma` 以及 `metfrag` 的 `score-smiles` 模式）均在本地处理谱图和结构，不会向外部服务传输用户数据（网络访问仅用于首次运行时解析 Python 包依赖，或在传入 `--auto_setup yes` 时从 GitHub 下载缺失的 `sirius`、`magma` 或 `metfrag` 发行归档包）。

## 使用条款与许可

用户有责任遵守这些技能所查询的任何外部服务的使用条款和速率限制，并遵守适用于所检索的任何数据或其他材料的许可协议与条款。

特别需要注意的是，从 MoNA（`https://mona.fiehnlab.ucdavis.edu/documentation/license`）和 GNPS（`https://gnps2.org`）检索到的谱图库记录可能附带各自的逐条记录许可（包括署名、相同方式共享或非商业条款）；在进行下游使用或商业使用前，请核查适用的记录条款与服务条款。

## 许可协议与免责声明

Copyright 2026 Google LLC

所有软件均根据 Apache License, Version 2.0（Apache 2.0）许可发布；除非遵守 Apache 2.0 许可协议，否则不得使用本文件。你可以在以下地址获取 Apache 2.0 许可协议副本：
https://www.apache.org/licenses/LICENSE-2.0

如上文“使用条款与许可”以及各个技能文件（`SKILL.md`）的 Sources 章节所述，各个技能中引用的第三方软件工具、谱图库和化学数据库均受其各自适用的许可协议与使用条款约束。你有责任确保对各个技能及所检索记录的使用符合所有此类适用的许可协议与使用条款。

所有其他材料均根据知识共享署名 4.0 国际许可协议（CC-BY）许可发布。你可以在以下地址获取 CC-BY 许可协议副本：
https://creativecommons.org/licenses/by/4.0/legalcode

除非适用法律要求或书面同意，否则此处根据 Apache 2.0 或 CC-BY 许可协议分发的所有软件和材料均按“原样”提供，不附带任何明示或暗示的担保或条件。有关许可协议下的具体权限和限制，请参阅相应许可协议文本。
