---
name: pubchem-database
description: >
  面向化学信息学查询 PubChem：按名称/CID/SMILES 搜索、获取理化性质、执行相似性与子结构检索以及查询生物活性。适用于用户询问特定化学品、药物或分子时。
metadata:
  publisher: google
---

# PubChem 数据库

## 前置条件

1.  **`uv`**：阅读 `uv` 技能并按照其安装配置说明，确保 `uv` 已安装并位于 PATH 中。
2.  **用户告知**：如果工作区根目录下尚不存在 `.licenses/pubchem_database_LICENSE.txt`，则 (1) 醒目提醒用户查阅 https://pubchem.ncbi.nlm.nih.gov/docs/citation-guidelines 与 https://pubchem.ncbi.nlm.nih.gov/docs/pug-rest 上的使用条款，随后 (2) 创建该文件记录告知文本与时间戳。

## 快速开始

所有 PubChem 查询均通过健壮的 Python 封装脚本执行，以遵守服务条款并处理复杂的 JSON 解析，支持多智能体安全并发使用 API。

示例：将化学品名称解析为其化合物 ID（CID）

```bash
uv run scripts/pubchem_api.py resolve --name "aspirin" --output result.json
```

## 核心规则

-   **使用封装脚本**：始终运行提供的辅助脚本来查询数据库，切勿绕开脚本直接访问数据库。脚本会自动优雅地遵守速率限制。
-   读取生成的 JSON 输出文件，并用 jq 或代码进行解析处理。
-   **核验事实**：当用户询问可在 PubChem 中核实的具体事实时，务必通过数据库查询核验记忆中的信息，切勿仅凭内部知识作答。
-   **使用说明**：如果使用了本技能，请确保在最终输出中提及。

## 核心能力

**1. 化合物解析（名称或 InChI 转标识符）** 将化学品名称、商品名或 InChI 字符串解析为 PubChem CID、SMILES 与 InChIKey。

```bash
uv run scripts/pubchem_api.py resolve --name "ibuprofen" --output result.json
# OR
uv run scripts/pubchem_api.py resolve --inchi "InChI=1S/C3/c1-3-2/i1+1" --output result.json
```

**2. 理化性质获取** 拉取计算理化性质（例如 MolecularWeight、XLogP、TPSA）。

```bash
uv run scripts/pubchem_api.py properties --cid 2244 --output result.json
```

**3. 同义词与商品名** 查找别名与商业品牌名。

```bash
uv run scripts/pubchem_api.py synonyms --cid 2244 --output result.json
```

## 高级上下文信息

**4. 安全与危害信息（GHS）** 获取全球化学品统一分类和标签制度（GHS）的危险性说明与操作防范措施（基于 PUG-View）。

```bash
uv run scripts/pubchem_api.py safety --cid 2244 --output result.json
```

**5. 药物与药理信息** 拉取 FDA 药理学数据、作用机制及治疗用途（基于 PUG-View）。

```bash
uv run scripts/pubchem_api.py pharmacology --cid 2244 --output result.json
```

**6. 自定义标题节点（PUG-View）** 从 PUG-View 系统中检索任意指定标题（例如 `'Geometry'`、`'Crystal Structures'`）。

```bash
uv run scripts/pubchem_api.py view --cid 3939 --heading "Crystal Structures" --output result.json
```

**7. 结构图生成** 获取二维化学结构图。脚本会返回 Markdown 格式的图片链接。

```bash
uv run scripts/pubchem_api.py image --cid 2244 --output result.json
```

## 复杂检索与生物学数据

**8. 基于结构的检索（相似性与子结构）** 查找与给定 SMILES 相似或包含指定子结构的分子。

```bash
uv run scripts/pubchem_api.py similarity --smiles "CC(=O)OC1=CC=CC=C1C(=O)O" --output result.json
```

以及

```bash
uv run scripts/pubchem_api.py substructure --smiles "C1=CC=CC=C1" --output result.json
```

**9. 生物测定与靶点相互作用** 识别与该化学品存在相互作用的基因或蛋白质。

```bash
uv run scripts/pubchem_api.py assays --cid 2244 --output result.json
```

## 高级用法与工作流

**10. 交叉引用（Xrefs）** 获取与指定 CID 关联的外部标识符（例如 PatentID、PubMedID）。

```bash
uv run scripts/pubchem_api.py xrefs --cid 2244 --type "PatentID" --output result.json
```

**11. 性质区间检索** 按指定理化性质区间查找 CID。支持的特征包括：`molecular_weight`、`heavy_atom_count`、`xlogp`、`tpsa`、`h_bond_donor_count`、`h_bond_acceptor_count`、`rotatable_bond_count`、`exact_mass`、`monoisotopic_mass` 与 `complexity`。

```bash
uv run scripts/pubchem_api.py range --feature molecular_weight --min 400.0 --max 400.05 --output result.json
```

**12. 自定义 PUG-REST 查询** 直接针对 PUG-REST API 执行原始路径查询。

```bash
uv run scripts/pubchem_api.py query --path "compound/cid/2244/xrefs/PatentID/JSON" --output result.json
```

## 回退检索策略

如果按名称或分子式直接解析失败（例如复杂化合物或特定离子）：

-   **检索母体/中性分子**：检索离子或盐时，尝试搜索对应的中性母体化合物。
-   **拆解复杂分子式**：如果复杂分子式无结果，尝试检索其主要组分或配体。
-   **改用子结构或相似性检索**：如果手头有 SMILES 或能为关键组分构造 SMILES，用它查找相关化合物。

## 复杂查询与多步任务

*   **自定义/复杂查询**：更多细节请阅读 [references/endpoints.md](references/endpoints.md) 以构造原始 PUG-REST URL。
*   **多步任务**：对于药物发现流水线等复杂任务，请遵循 [references/workflows.md](references/workflows.md) 中的检查清单。
