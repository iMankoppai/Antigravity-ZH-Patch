---
name: chembl-database
description: >
  查询 ChEMBL 数据库以获取生物活性分子、药物靶点、生物活性数据、已获批药物及化学结构。适用于用户询问化合物、靶点、IC50/Ki 值、药物作用机制或化学结构检索时。
metadata:
  publisher: google
---

# ChEMBL 数据库查询

## 前置条件

1.  **`uv`**：阅读 `uv` 技能并按照其安装配置说明，确保 `uv` 已安装并位于 PATH 中。
2.  **用户告知**：如果工作区根目录下尚不存在 `.licenses/chembl_database_LICENSE.txt`，则 (1) 醒目提醒用户查阅 https://chembl.gitbook.io/chembl-interface-documentation/about 上的使用条款，随后 (2) 创建该文件以记录告知文本与时间戳。

## 核心规则

-   [!IMPORTANT] **使用实用脚本**：所有 ChEMBL API 交互（包括状态检查）都**必须始终**通过提供的实用脚本 `scripts/chembl_api.py` 执行。切勿直接使用 `curl` 或自定义 Python requests 查询 ChEMBL API，以确保遵守速率限制并在网络错误时自动重试。

-   **输出至文件（必填）**：每个子命令都**必须**提供 `--output` 参数。所有 JSON 结果将写入指定文件。命令运行后，使用 jq 或自行编写代码读取输出文件以提取数据。列表结果通常按端点名称封装在 JSON 数组中（例如 `molecules`、`activities`）。

-   **使用说明**：如果使用了本技能，请确保在最终输出中提及。

## 实用脚本

所有 ChEMBL API 查询均通过同一个脚本配合子命令完成：

```bash
uv run scripts/chembl_api.py <subcommand> --output <file> [options]
```

--------------------------------------------------------------------------------

### 1. 检查 API 状态

```bash
uv run scripts/chembl_api.py status --output /tmp/status.json
```

--------------------------------------------------------------------------------

### 2. 分子查询

**按 ChEMBL ID 获取：** `bash uv run scripts/chembl_api.py molecule --id CHEMBL25 --output /tmp/mol.json`

**按名称搜索：** `bash uv run scripts/chembl_api.py molecule --search "aspirin" --limit 3 --output /tmp/mol_search.json`

**批量获取：** `bash uv run scripts/chembl_api.py molecule --ids "CHEMBL25;CHEMBL1642" --limit 10 --output /tmp/mol_batch.json`

**按属性过滤：** `bash uv run scripts/chembl_api.py molecule --filter molecule_properties__mw_freebase__lte=500 --limit 5 --output /tmp/mol_filter.json`

**按范围过滤：** `bash uv run scripts/chembl_api.py molecule --filter molecule_properties__mw_freebase__range=150,200 --limit 5 --output /tmp/mol_range.json`

**下载 SDF 结构文件：** `bash uv run scripts/chembl_api.py molecule --id CHEMBL25 --dl_format sdf --output /tmp/aspirin.sdf`

> **提示**：SDF/MOL 文件可直接传入 PyMOL 或 RDKit 等工具进行三维可视化与分析。

--------------------------------------------------------------------------------

### 3. 靶点查询

**搜索靶点：** `bash uv run scripts/chembl_api.py target --search "EGFR" --limit 5 --output /tmp/targets.json`

**按 ID 获取：** `bash uv run scripts/chembl_api.py target --id CHEMBL203 --output /tmp/egfr.json`

--------------------------------------------------------------------------------

### 4. 生物活性数据

**按 ID 获取活性记录：** `bash uv run scripts/chembl_api.py activity --id 31863 --output /tmp/act.json`

**搜索活性记录：** `bash uv run scripts/chembl_api.py activity --search "EGFR" --limit 5 --output /tmp/act_search.json`

**按靶点过滤活性数据：** `bash uv run scripts/chembl_api.py activity --filter target_chembl_id=CHEMBL203 standard_type=IC50 --limit 10 --output /tmp/egfr_ic50.json`

**将生物活性单位归一化为 nM：** `bash uv run scripts/chembl_api.py activity --filter target_chembl_id=CHEMBL203 standard_type=IC50 --limit 5 --normalize --output /tmp/egfr_normalized.json`

> **重要提示**：生物活性数值来源单位各异（nM、µM、pM）。使用 `--normalize` 可将全部数值统一换算为 nM 以便一致比较。每条记录将包含 `normalized_value_nM` 与 `normalization_note`。

--------------------------------------------------------------------------------

### 5. 药物信息

**获取药物详情：** `bash uv run scripts/chembl_api.py drug --id CHEMBL25 --output /tmp/drug.json`

**药物适应症：** `bash uv run scripts/chembl_api.py drug_indication --filter molecule_chembl_id=CHEMBL25 --limit 10 --output /tmp/indications.json`

**按临床阶段过滤适应症：** `bash uv run scripts/chembl_api.py drug_indication --filter molecule_chembl_id=CHEMBL25 max_phase_for_ind=4.0 --limit 10 --output /tmp/approved_indications.json`

**药物安全警示：** `bash uv run scripts/chembl_api.py drug_warning --limit 5 --output /tmp/warnings.json`

**作用机制：** `bash uv run scripts/chembl_api.py mechanism --filter molecule_chembl_id=CHEMBL25 --limit 5 --output /tmp/mech.json`

--------------------------------------------------------------------------------

### 6. 基于结构的搜索

> **注意**：相似性搜索与子结构搜索均在 ChEMBL 预索引数据库上**服务端执行**，无需本地安装 RDKit。

**相似性搜索（SMILES + 阈值）：** `bash uv run scripts/chembl_api.py similarity --smiles "CC(=O)Oc1ccccc1C(=O)O" --similarity 85 --limit 5 --output /tmp/similar.json`

**子结构搜索（SMILES）：** `bash uv run scripts/chembl_api.py substructure --smiles "c1ccccc1" --limit 5 --output /tmp/substruct.json`

--------------------------------------------------------------------------------

### 7. 化合物结构图

下载二维结构图（默认 SVG，可无损缩放用于论文发表）：

```bash
uv run scripts/chembl_api.py image --id CHEMBL25 --output /tmp/chembl25.svg
```

*选项：*

-   `--dimensions`：图像尺寸（像素，最大 500，默认 500）。
-   `--engine`：渲染引擎（默认：`rdkit`）。
-   `--img_format`：输出格式——`svg`（默认，矢量）或 `png`（栅格）。

--------------------------------------------------------------------------------

### 8. 与其他数据库交叉引用

ChEMBL 与 UniProt、Ensembl、PubChem 等数据库集成。常见交叉引用模式：

**通过 UniProt 登录号查找 ChEMBL 靶点：** `bash uv run scripts/chembl_api.py target --filter target_components__accession=P00533 --limit 5 --output /tmp/uniprot_target.json`

**将任意 ChEMBL ID 解析为其对应的实体类型：** `bash uv run scripts/chembl_api.py chembl_id_lookup --id CHEMBL203 --output /tmp/lookup.json`

**查询交叉引用数据源：** `bash uv run scripts/chembl_api.py xref_source --limit 10 --output /tmp/xrefs.json`

> **提示**：使用 `target_component` 端点可查询任意 ChEMBL 靶点的 UniProt 登录号、基因名与蛋白序列。

--------------------------------------------------------------------------------

### 9. 分页

所有列表端点均支持 `--limit` 与 `--offset` 分页参数：

```bash
# First page: 2 results starting at offset 0
uv run scripts/chembl_api.py molecule --limit 2 --offset 0 --output /tmp/page1.json

# Second page: next 2 results starting at offset 2
uv run scripts/chembl_api.py molecule --limit 2 --offset 2 --output /tmp/page2.json
```

响应中包含 `page_meta`，提供 `total_count`、`limit`、`offset`、`next` 与 `previous` 链接。通过连续递增 `--offset` 可遍历大型结果集。

--------------------------------------------------------------------------------

### 10. 其他端点

其余所有端点均遵循相同调用模式：

```bash
uv run scripts/chembl_api.py <subcommand> --output <file> [--id ID | --ids ID1;ID2 | --search QUERY] [--limit N] [--offset N] [--filter KEY=VAL ...]
```

**核心子命令速览：**

-   `molecule`（searchable: true）：分子/化合物——主要入口
-   `target`（searchable: true）：药物靶点（蛋白、生物体等）
-   `activity`（searchable: true）：生物活性数据（IC50、Ki、EC50 等）
-   `drug`（searchable: false）：已获批药物
-   `mechanism`（searchable: false）：药物作用机制
-   `assay`（searchable: true）：生物测定描述
-   `similarity`（searchable: false）：相似性搜索（专用）
-   `substructure`（searchable: false）：子结构搜索（专用）
-   `image`（searchable: false）：化合物结构图下载（专用）

**完整子命令列表：**

-   `activity_supp`（searchable: false）：补充活性数据
-   `assay_class`（searchable: false）：测定分类
-   `atc_class`（searchable: false）：ATC 药物分类
-   `binding_site`（searchable: false）：结合位点信息
-   `biotherapeutic`（searchable: false）：生物治疗大分子
-   `cell_line`（searchable: false）：细胞系详情
-   `chembl_id_lookup`（searchable: true）：ChEMBL ID 实体类型解析
-   `chembl_release`（searchable: false）：数据库版本信息
-   `compound_record`（searchable: false）：化合物记录
-   `compound_structural_alert`（searchable: false）：结构警示
-   `document`（searchable: true）：文献记录
-   `document_similarity`（searchable: false）：文献相似性
-   `drug_indication`（searchable: false）：药物适应症
-   `drug_warning`（searchable: false）：药物安全警示
-   `go_slim`（searchable: false）：GO slim 术语
-   `metabolism`（searchable: false）：代谢数据
-   `molecule_form`（searchable: false）：分子形态（盐型/母体）
-   `organism`（searchable: false）：物种/生物体
-   `protein_classification`（searchable: true）：蛋白分类
-   `source`（searchable: false）：数据来源
-   `target_component`（searchable: false）：靶点蛋白组分
-   `target_relation`（searchable: false）：靶点关系
-   `tissue`（searchable: false）：组织类型
-   `xref_source`（searchable: false）：交叉引用来源
-   `status`（searchable: false）：API 状态检查（专用）

## 常用选项

-   `--output FILE`：**必填。** JSON 结果的输出文件路径。
-   `--id ID`：按 ID 获取单条记录。
-   `--ids ID1;ID2;...`：批量获取多条记录。
-   `--search QUERY`：全文检索（仅限支持搜索的端点，标记为 ✓）。
-   `--limit N`：最大返回条数（默认：5）。
-   `--offset N`：分页偏移量。
-   `--filter KEY=VAL`：过滤参数（可指定多个）。
-   `--normalize`：（仅限 activity）将数值归一化为 nM。
-   `--dl_format sdf|mol`：（仅限 molecule）下载结构文件。

## 参考文档

-   **API 端点参考**：查看 [references/api_endpoints.md](references/api_endpoints.md) 获取完整端点列表与过滤运算符说明。

## 工作流

1.  先运行 `status --output /tmp/status.json` 验证 API 可用。
2.  使用对应子命令检索靶点、分子或药物。
3.  读取输出 JSON 文件以提取 ID 与数据。
4.  利用检索结果中的 ID 拉取完整详细记录。
5.  带过滤条件查询 `activity` 获取靶点或分子的生物活性数据；跨研究对比时务必加上 `--normalize`。
6.  使用 `similarity` 或 `substructure` 执行服务端结构搜索。
7.  使用 `image` 下载化合物结构图，或用 `molecule --dl_format sdf` 下载结构文件。
8.  使用 `target --filter target_components__accession=<UniProt>` 与 UniProt 交叉关联。
