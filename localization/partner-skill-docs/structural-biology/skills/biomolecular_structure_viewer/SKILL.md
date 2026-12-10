---
name: biomolecular-structure-viewer
description: >
  基于 Mol* 的交互式 3D 生物分子结构查看器。可从本地工作区文件（.cif、.mmcif、.pdb）或
  对话制品渲染 3D 分子结构，并管理用户的 3D 注释与高亮残基。当用户要求可视化蛋白质或核酸、
  展示 3D 结构，或询问 3D 生物分子结构注释和高亮残基时使用。
metadata:
  publisher: google
---

# 生物分子结构查看器（Biomolecular Structure Viewer）

Biomolecular Structure Viewer 边车（sidecar）应用使用 Mol* 在 Antigravity 侧面板中渲染交互式 3D 分子结构。

与查看器的所有交互均通过 **`structural-biology_structure_viewer_mcp`** MCP 工具目录进行。切勿打开或编辑查看器自身的代码、配置或保存的状态文件；MCP 工具是操作查看器的唯一途径，能够校验输入、应用原子级状态补丁并避免竞态条件。

> [!IMPORTANT] **仅限本地文件**：查看器仅加载保存在本地的结构文件。务必先将结构下载到当前对话的制品目录中（使用 `pdb-database` 或 `alphafold-database-fetch-and-analyze`，参见 [文件存放位置](#where-files-live)），再将文件路径传给 `load_structure`。数据库 ID（如 `1CRN`、`P01308`、`AF-P01308-F1`）和 URL 都会被拒绝；若需从 URL 获取，应先用 `curl` 下载到制品目录，而不要使用 `read_url_content` 等网页抓取工具，因为它们可能会静默截断大文件。

--------------------------------------------------------------------------------

## 文件存放位置

查看器的作用域限定在**当前对话**：仅列出和加载当前对话制品目录中的结构文件。

查看器状态（包括用户笔记）完全由 MCP 工具管理；绝不可直接读写状态文件。

--------------------------------------------------------------------------------

## 标准生物分子结构可视化工作流

当用户要求**可视化**、**展示**或**显示**生物分子结构时：

1.  **获取本地结构文件（必需）**：
    -   如果结构文件（`.cif`、`.mmcif` 或 `.pdb`）已在当前对话的制品目录中（包括 `.user_uploaded/`），直接使用其相对于该目录的路径。
    -   如果文件位于磁盘其他位置（例如用户的工作区中），先将其复制到当前对话的制品目录（例如用 `cp`）：查看器无法加载该目录之外的文件。
    -   如果用户提供的是蛋白质名称、基因符号、UniProt ID 或 PDB ID，使用相应的检索/获取技能或工具（例如 `pdb-database`、`alphafold-database-fetch-and-analyze`）将 3D 坐标文件下载至对话制品目录。若文件为 `.gz` 压缩包，务必先解压（例如用 `gunzip`）；查看器无法读取 gzip 压缩文件。
    -   如果下载失败，告知用户失败原因并停止。切勿将数据库 ID 传给 `load_structure`：它会被拒绝。
2.  **加载到查看器**：调用 **`load_structure`** MCP 工具，传入相对于对话目录的本地文件路径（例如 `P00533/AF-P00533-F1-model_v6.cif` 或 `4HHB/pdb_00004hhb.cif`）。
3.  **呈现边车链接**：务必在聊天回复中包含以下链接，方便用户一键打开查看器：

    ```markdown
    [Biomolecular Structure Viewer](sidecar://structural-biology/biomolecular_structure_viewer/ui.html)
    ```

--------------------------------------------------------------------------------

## MCP 工具目录（`structural-biology_structure_viewer_mcp`）

| 工具 | 参数 | 说明 |
| --- | --- | --- |
| `get_state` | *（无）* | 返回边车查看器的当前状态（当前激活结构、`selections`、用户的 `activeSelection`）以及状态版本号。 |
| `load_structure` | `id`（必填），`source`（可选：`'workspace' \| 'artifact'`） | 将本地结构文件加载到查看器：接受工作区/制品文件路径或制品文件名。拒绝数据库 ID 和 URL（须先下载）。每个结构独立保留各自的选区、样式和叠加层（参见**按结构保存视图状态**）：切换回旧结构时会自动恢复，重新加载当前已显示的结构则不做任何变更。省略 `source` 时自动检测。 |
| `set_representation` | `style`（必填：`'cartoon' \| 'stick' \| 'sphere' \| 'surface' \| 'line'`），`components`（可选：`{waters, sugars, ligands, sidechains}`） | 更改 3D 渲染表现形式及可选的分子组分可见性开关。 |
| `set_overlays` | `annotations`、`confidence`（可选布尔值；至少传入一个） | 显示或隐藏注释图钉/笔记叠加层以及 pLDDT 置信度着色与图例。参见下方 **叠加层**。 |
| `highlight_region` | `residues`（见下文）或 `start_auth_seq_id` / `end_auth_seq_id`；`auth_asym_id`（默认 `'A'`），`color`（颜色名或 `#rrggbb`） | 向 `selections` 追加一条**无标签**的颜色高亮条目（Mol* 覆涂），覆盖所有列出的残基，但不创建注释笔记。返回其 `id`。该高亮绘制在更早的条目（包括笔记）之上，原有条目仍保留各自的残基与颜色。 |
| `annotate_region` | `text`（必填）；`residues`（见下文）或 `start_auth_seq_id` / `end_auth_seq_id`；`auth_asym_id`（默认 `'A'`）；`color`（可选；默认沿用残基颜色，否则为 `#ff4fa8`） | 向 `selections` 追加一条**带标签**的条目（注释笔记），覆盖所有列出的残基（可跨多条链），并自动开启 `annotations` 叠加层。返回其 `id` 与解析后的 `color`。如果已有笔记恰好覆盖完全相同的残基，则原地更新该笔记（`updated` 为 true，`id` 不变）。 |
| `remove_annotation` | `id`（必填，例如 `'s2'`） | 移除具有该 `id` 的注释笔记。如果该条目不是带标签的笔记则报错（并列出有效 ID）。 |
| `clear_annotations` | *（无）* | 移除所有带标签的条目（笔记）。颜色高亮保留不变。 |
| `clear_highlights` | *（无）* | 移除所有无标签的条目（颜色高亮）。笔记保留不变。 |

**`residues`**（同时适用于 `highlight_region` 与 `annotate_region`）是一个由残基编号和/或 `{"auth_asym_id", "start_auth_seq_id", "end_auth_seq_id"}` 对象任意混合组成的列表。单个数字代表 `auth_asym_id` 上的单个残基：`[6, 10]` 表示残基 6 和 10，而不是 6–10 的连续区段。仅在需要表示连续区段（`{"start_auth_seq_id": 57, "end_auth_seq_id": 60}`）或另一条链上的残基时使用对象形式；`end_auth_seq_id` 默认等于 `start_auth_seq_id`，省略 `auth_asym_id` 时默认使用顶层 `auth_asym_id`。`start_auth_seq_id`/`end_auth_seq_id` 是单个区段的简写形式。`activeSelection` 中的条目（`{"startResidue", "endResidue"}`，参见 [当前用户选区](#current-user-selection-stateactiveselection)）也可原样传入。仅此格式携带残基名称：当用户提供了残基名称，或你从结构文件（`_atom_site.auth_comp_id`）读取了残基名称时，可通过 `auth_comp_id` 传入，例如 `{"startResidue": {"auth_seq_id": 57, "auth_comp_id": "HIS"}, "endResidue": {"auth_seq_id": 60, "auth_comp_id": "GLY"}}`。它们将按传入值直接保存（不对照结构文件校验）。

**`chains`**（两个工具均支持）按 `auth_asym_id` 列出**整条链**，例如 `chains=["B"]`。每当用户意指整条链（如“把 B 链染成红色”、“给 C 链加一条笔记”）时，应使用 `chains` 而不要列举链上的残基；它可与其他链上的 `residues` 组合使用。查看器会自动从已加载结构填充该链的残基，并将其显示为 `Chain B`。

当同一条注释适用于多个残基时，只需发起**一次** `annotate_region` 调用并列出所有残基——不要为每个残基各建一条笔记。同理，一次 `highlight_region` 调用即可为全部列出的残基着色。

**根据请求是否包含文本来选择工具，而非根据动词。** 用户可能使用“高亮”、“着色”、“注释”、“备注”、“标记”等各种说法：

*   请求为残基附加了**文本**（标签、笔记、名称或说明），即使同时指定了颜色（例如“把催化三联体标蓝并加注说明”）：仅发起**一次** `annotate_region` 调用，并将颜色通过 `color` 传入。注释本身就会为对应残基着色。
*   请求**仅要求着色**，即使说明了残基含义（例如“把结合位点残基标成绿色”）：调用 `highlight_region`。切勿凭空编造用户未要求的文字标签。
*   切勿对同一组残基同时调用两个工具：那样会额外创建一条无标签条目，在查看器中显示为多余的“No annotation”卡片。

对已有笔记（例如用户在查看器中添加的笔记）完全相同的残基调用 `annotate_region` 会**覆写**该笔记的文本，并保留其 `id`、位置及原颜色（除非传入新的 `color`）。因此，当用户要求在已有笔记上补充信息时，应对相同残基调用 `annotate_region` 并传入完整的新文本（保留旧笔记中值得留下的内容，旧内容会以 `previousNote` 返回）。作用在不同残基或仅部分重叠残基上的笔记则会作为新条目并存。

### 调用示例

**加载已下载的 AlphaFold 模型：**
`load_structure(id="P00533/AF-P00533-F1-model_v6.cif")`

**加载已下载的 PDB 条目：** `pdb-database` 的 `download_coordinate_files.py --ids 4HHB --format mmcif --output_dir <conv artifact dir>/4HHB` 会保存 `4HHB/pdb_00004hhb.cif.gz`。由于查看器不读取 gzip 压缩文件，需先对其 `gunzip` 解压，再调用 `load_structure(id="4HHB/pdb_00004hhb.cif")`。

**从对话制品加载：** `load_structure(id="prediction.cif", source="artifact")`

**会被拒绝的调用：** `load_structure(id="1CRN")`、`load_structure(id="https://files.rcsb.org/download/1CRN.cif")`。务必先下载文件。

**更改渲染样式并隐藏水分子：** `set_representation(style="stick", components={"waters": false})`

**显示注释图钉并隐藏 pLDDT 着色：** `set_overlays(annotations=true, confidence=false)`

**用蓝色高亮活性位点：** `highlight_region(start_auth_seq_id=50, end_auth_seq_id=60, auth_asym_id="A", color="#0000ff")`

**在两个不相邻残基上添加同一条注释：** `annotate_region(text="hi 2", auth_asym_id="A", residues=[6, 10])`

**注释结合口袋：** `annotate_region(start_auth_seq_id=100, end_auth_seq_id=115, text="ATP binding pocket", auth_asym_id="A")`

**注释跨越两条链的位点：**

```
annotate_region(residues=[{"auth_asym_id": "A", "start_auth_seq_id": 57,
                           "end_auth_seq_id": 60},
                          {"auth_asym_id": "B", "start_auth_seq_id": 102}],
                text="Catalytic triad")
```

**移除该注释：** `remove_annotation(id="s3")`（使用 `annotate_region` 返回或 `get_state` 列出的 `id`）

**更新或更改笔记颜色：** 针对相同 `residues` 再次调用 `annotate_region`，传入新的 `text` 以及可选的新 `color`，原笔记将被原地覆写。（用户也可以在查看器侧面板中重命名笔记，或在相同残基上重新保存以改色。）

--------------------------------------------------------------------------------

## 渲染样式

`load_structure` 与 `set_representation` 的 `style` 参数用于控制 3D 渲染表现形式：

取值      | 说明
--------- | -----------------------------------------
`cartoon` | 飘带 / 螺旋 / 折叠片主链（默认）
`stick`   | 键棒模型搭配小型原子球
`sphere`  | 范德华空间填充球模型
`surface` | 高斯分子表面
`line`    | 连接成键原子的细线

## 分子组分

`set_representation` 的可选参数 `components` 用于控制各类分子组分的可见性。所有子属性均为布尔值；首次展示结构时默认仅开启 `ligands`：

子属性       | 说明
------------ | -------------------------------------
`waters`     | 溶剂水分子
`sugars`     | 碳水化合物 / 聚糖链
`ligands`    | 非聚合物小分子配体
`sidechains` | 氨基酸侧链（Cβ 及以外原子）

## 叠加层（`annotations` 与 `confidence`）

使用 **`set_overlays`** 开启或关闭两个视口叠加层，仅传入需要变更的叠加层即可：

叠加层        | 默认值  | 说明
------------- | ------- | -----------------------------------------
`annotations` | `false` | 3D 注释图钉与飘带高亮。
`confidence`  | `true`  | 逐残基 pLDDT 置信度 3D 着色。

```
set_overlays(annotations=true)
set_overlays(confidence=false)
```

两个标志均按结构独立保存（参见 [按结构保存视图状态](#per-structure-view-state-statestructures)）：首次展示的结构从默认值起步，切回旧结构时会恢复其标志状态。`annotate_region` 会自动开启 `annotations`。查看器不会仅因为结构有已保存笔记就自动开启该叠加层：当用户希望查看已有笔记时，应调用 `set_overlays(annotations=true)`。用户也可以通过查看器侧面板（点击视口右上角按钮打开）中 **Selections** 和 **Confidence** 栏标题上的眼睛图标自行显隐各叠加层；切勿仅仅为了维持用户选择而多调 `set_overlays`。

带有逐残基置信度评分的预测模型（AlphaFold DB、ColabFold、ESMFold 等）会自动按 pLDDT 着色；侧面板的 **Confidence** 区域会展示图例及各置信区间的残基占比。检测依据文件内容而非文件名，因此对实验测定结构设置 `confidence` 不会产生任何效果——它会保持默认配色且不显示 Confidence 区域。

当用户希望以标准配色查看预测模型（例如为了将其与实验结构并排对比）时，调用 `set_overlays(confidence=false)`。

--------------------------------------------------------------------------------

## 按结构保存视图状态（`state.structures`）

查看器展示过的每个结构都在 **`structures`** 中独立保存其视图状态，以结构的工作区路径（或制品文件名）作为键：包含 `style`、`components`、`selections`、`annotations` 与 `confidence`。当前正在展示的结构由顶层 `source` 及 `path`/`filename` 指定；`nextSelectionId` 与用户的 `activeSelection` 保持在顶层：

```json
{"source": "workspace", "path": "4HHB/4hhb.cif",
 "nextSelectionId": 4, "activeSelection": null,
 "structures": {
   "4HHB/4hhb.cif": {"style": "stick", "annotations": true,
                     "selections": {"s3": {"label": "Heme pocket", ...}}},
   "1crn.cif": {"confidence": false,
                "selections": {"s1": {"color": "#ff1f3d", ...}}}}}
```

*   切换结构（通过 `load_structure`、查看器文件列表或上传）仅改变当前展示的结构；切换回旧结构时会恢复其选区、样式、组分和叠加层。尚无记录的新结构采用默认值：`cartoon`、仅显示配体、关闭 `annotations`、开启 `confidence`。
*   `set_representation`、`set_overlays` 以及选区工具仅作用于当前正在展示的结构。如需修改另一结构，须先加载它。
*   仅包含默认值的结构条目会被自动清理移除。
*   上述工具均要求当前已展示某个结构；在加载结构前调用它们会返回错误，提示先调用 `load_structure`。

## 选区（`state.structures[...].selections`）

颜色高亮与注释笔记共享同一个以 ID 为键的映射表 **`selections`**，存放在当前展示结构对应的 `structures` 条目下。每条记录以其选区 ID（`s<n>`）作为键：

```json
{"s3": {"label": "Catalytic triad", "color": "#06b6d4",
        "residues": [
          {"startResidue": {"auth_seq_id": 57, "auth_comp_id": "HIS",
                            "auth_asym_id": "A"},
           "endResidue": {"auth_seq_id": 60, "auth_comp_id": "GLY",
                          "auth_asym_id": "A"}},
          {"startResidue": {"auth_seq_id": 102, "auth_comp_id": "ASP",
                            "auth_asym_id": "B"},
           "endResidue": {"auth_seq_id": 102, "auth_comp_id": "ASP",
                          "auth_asym_id": "B"}}]}}
```

`residues` 采用与 `activeSelection` 相同的残基区段格式（见下文）：同一条链上从 `startResidue` 到 `endResidue` 的连续残基段。`auth_comp_id` 为传给工具的名称（按原样保存），当查看器保存条目时会替换为已加载结构中的真实名称；两者均未指定时则不含该字段。

*   **无标签**条目（仅有 `color`，无 `label`）：颜色高亮。
*   **带标签**条目：覆盖 `residues` 中所有区段的注释笔记。图钉落在第一个区段上，飘带高亮与点击缩放则覆盖全部区段。带标签条目始终具有 `color`：其飘带、3D 图钉与笔记面板标记均以该颜色绘制，且用户可在查看器中修改颜色。创建笔记时若未指定颜色，将沿用覆盖其首个残基（排序后首区段的第一个残基）的最后一条颜色高亮之颜色；若该残基未着色，则默认使用 `#ff4fa8`（亮粉色）。读取到缺少 `color` 的条目时也遵循相同规则补齐。
*   条目按映射表顺序绘制：当笔记与颜色高亮发生重叠时，`selections` 中排在后面的条目覆盖在上方。
*   键名（`s<n>`）是该选区的稳定 `id`，也是 `remove_annotation` 所需的参数。区段按链与起始编号排序，重叠或相邻的区段会自动合并。
*   ID 在所有结构间全局唯一且永不复用，即便条目被删除亦然。下一个可用编号保存在顶层 `nextSelectionId` 中，切勿编辑。
*   用户选中整条链保存的条目（无论通过何种方式选中了整条链的全部残基），或者通过 `highlight_region` / `annotate_region` 传入 `chains` 写入的条目，还会附带 `"chains": ["A", ...]`：表示整条选中的链，查看器会将其展示为 `Chain A` 而非冗长的残基范围（同一条目中其他链上单独选中的残基仍逐一列出）。`residues` 中同样会列出这些链的所有区段，因此读取残基时直接看 `residues` 即可。刚调完工具后，某条链在 `residues` 中可能尚未展开区段：查看器会自动从已加载结构填充该链的聚合物残基（对于不含聚合物的链，如纯配体链，则填充其全部残基），并丢弃结构中不存在的链。一旦该链的区段发生修改，查看器会将其从 `chains` 中移出。

## 当前用户选区（`state.activeSelection`）

用户当前正在选中的残基（在 3D 视图或序列面板中点击、尚未保存）由查看器以 **`activeSelection`** 汇报，它是一个由单链连续残基段构成的列表，每段包含 `startResidue` 和 `endResidue`（单个残基时两者相同）。每个残基表示为 `{"auth_seq_id", "auth_comp_id", "auth_asym_id"}`（mmCIF 作者残基编号、残基名称与链标识），其中 `auth_comp_id` 从已加载结构读取（未知时省略）；未选中任何内容时为 `[]`：

```json
{"activeSelection": [
  {"startResidue": {"auth_seq_id": 1, "auth_comp_id": "ADP",
                    "auth_asym_id": "A"},
   "endResidue": {"auth_seq_id": 1, "auth_comp_id": "ADP",
                  "auth_asym_id": "A"}},
  {"startResidue": {"auth_seq_id": 308, "auth_comp_id": "THR",
                    "auth_asym_id": "A"},
   "endResidue": {"auth_seq_id": 310, "auth_comp_id": "LYS",
                  "auth_asym_id": "A"}}]}
```

当用户提到“这个残基”、“选中的残基”或“我刚才点的位置”时，调用 `get_state` 并使用 `activeSelection`——例如将其中的条目原样作为 `residues` 传给 `annotate_region` 或 `highlight_region`。如果它为空，向用户确认具体指哪些残基。该字段为只读且短暂存在：每次用户改变选择时查看器都会覆写它，因此切勿写入，也不要将其当作已保存的高亮或笔记。

> [!IMPORTANT] **作者编号（Author numbering）**：所有 ID 均采用作者编号（`auth_asym_id`、`auth_seq_id`、`auth_comp_id`），绝不使用 `label_*`。例如在 2GXA 中，作者 A 链第 1 号残基是 ADP，而 label A 链第 1 号残基则是作者 M 链上的一个 DT。

--------------------------------------------------------------------------------

## 为特定残基着色

使用 **`highlight_region`** 为特定残基、功能位点、活性口袋或突变位点着色，**且不创建注释标签**：

```
highlight_region(residues=[50, 51, 52, 53], auth_asym_id="A",
                   color="#0000ff")
highlight_region(start_auth_seq_id=100, end_auth_seq_id=110,
                   auth_asym_id="B", color="#ff0000")
highlight_region(chains=["B"], color="#ff0000")
```

仅在用户只需要着色、不需要文字时使用高亮。高亮不会创建注释标签或笔记；当请求包含文字时，请仅调用 `annotate_region`（带上 `color`），它会同时完成残基着色。`auth_asym_id` 可选，默认值为 `A`。若需为**整条链**着色，请直接传入 `chains` 而不要猜测其残基范围：查看器会自动从已加载结构填充该链的残基，并将其展示为 `Chain B`。

`#ff4fa8` 保留给注释飘带使用，应避免选用该颜色，以免普通高亮与注释标记难以区分。

`highlight_region` 支持叠加：新的颜色条目会绘制在同一残基的旧条目（含笔记）之上，旧条目仍保留原有残基与颜色，因此删除新高亮（用户可在 Selections 列表中删除）后会重新露出旧条目。每次调用都会新增一条记录，所以切勿为了重申已有颜色而重复着色。

用户也可以在查看器的侧面板中自行给残基着色。在 3D 视图或序列面板中单击即可选中单个残基（或在 **Select: Chain** 模式下选中整条链）；按住 Shift+单击会选中从上次点击处到当前残基的连续区段并缩放至所有选中区域（以球棍模型显示）；按住 Ctrl/Cmd+单击可增选或取消当前残基并同样缩放；点击空白处或按 Escape 可清空选区。**Select & customize** 区域会以标签筹码（chips）列出当前选中内容（每个残基一个筹码，若某条链全部残基被选中则显示为 `Chain X`，无论通过何种模式选中；每个筹码均带移除按钮），并提供 **Clear** 按钮。筹码下方可选择颜色（内置命名色板与笔记粉色，或通过取色器/`#rrggbb` 自选颜色；默认预选第一个色块），可选填写注释文本，最后点击统一的 **Save** 按钮。不填注释直接保存即为着色高亮；填写了注释则以所选颜色在这些残基上保存笔记（参见**用户 3D 注释与上下文笔记**）。这些颜色遵循与 `highlight_region` 相同的规则，作为无标签条目保存在 `selections` 中，由智能体与用户共享：`get_state` 会返回用户涂上的颜色，`clear_highlights` 也会一并清除用户涂上的颜色。

如需清除所有高亮，调用 **`clear_highlights`**。

高亮归属于应用它的具体结构：每个结构在各自的 `structures` 条目中独立保存。切换结构时仅展示新结构的高亮，因此像“A 链 50-60”这样的范围绝不会误染其他结构的无关残基，切回原结构时则会完整还原。

--------------------------------------------------------------------------------

## 用户 3D 注释与上下文笔记

注释笔记即 **`selections`** 中带标签的条目，由智能体与用户共享。用户在侧面板的 **Select & customize** 区域撰写笔记：选中残基（在 3D 视图或序列中，支持跨区段与跨链）、挑选颜色、在 **Annotation** 输入框中键入内容后按 Enter 或点击 Save。在与现有笔记完全相同的残基上保存新笔记会替换旧笔记，行为与 `annotate_region` 一致。`selections` 中的全部条目（笔记与颜色高亮）均列于下方的 **Selections** 区域；颜色高亮卡片显示为“No annotation”。每张卡片均配有铅笔图标用于原地编辑笔记（按 Enter 或勾选保存，按 Escape 取消；为颜色高亮补写笔记后会将其转为笔记）、垃圾桶图标用于删除条目，以及按残基区段展示的筹码；点击卡片、筹码或 3D 图钉均可缩放聚焦到对应位置。点击 **Delete All** 可清空所有条目。用户撰写的笔记与你通过 `annotate_region` 添加的笔记同处一个列表中，`get_state` 始终返回最新列表。系统不会向磁盘写入独立的注释文件。

| 任务 | 工具 |
| --- | --- |
| 添加笔记 | `annotate_region(text, start_auth_seq_id, end_auth_seq_id, auth_asym_id)` 或 `annotate_region(text, residues)`，同时自动开启 `annotations` 叠加层 |
| 读取笔记 | `get_state`，随后读取 `selections` 中带有 `label` 字段的条目 |
| 更新笔记 | 针对相同残基调用 `annotate_region` 并传入新的 `text`（以及 `color`） |
| 移除单条笔记 | `remove_annotation(id)` |
| 移除所有笔记 | `clear_annotations()` |
| 显示或隐藏笔记 | `set_overlays(annotations=true/false)` |

笔记归属于当前加载的结构，每个结构维护各自的笔记列表。调用 `load_structure` 或在查看器中切换结构时会显示新结构的笔记（首次打开时为空）；切换回旧结构时恢复旧结构的笔记。

使用 `annotate_region` 添加笔记且未传入 `color` 时，会沿用对应残基当前已涂的颜色（否则用粉色）；在查看器中保存笔记则采用旁边选中的颜色。在查看器的 **Select & customize** 区域只保存颜色而不填笔记（参见**为特定残基着色**）不会破坏已有笔记：新颜色仅覆绘在对应残基的笔记上方。用户可通过在相同残基上重新保存笔记来更改笔记颜色。

### 智能体处理注释的操作规范

当用户询问 3D 生物分子结构注释、高亮残基、结构笔记，或说出*“告诉我我注释过的区域”*时：

1.  **读取当前状态**：调用 `get_state`。确认当前展示的结构，并读取其 `structures` 条目下的 `selections`（带标签的为笔记，无标签的为颜色高亮）。
2.  **严格忠实原则**：**仅**针对 `get_state` 返回的笔记与高亮展开评述。切勿猜测、臆造或沿用先前对话轮次中残留的残基或未选中的区域。
3.  **单一事实来源**：每次作答前都须重新调用 `get_state`，因为用户随时可能在查看器中增删笔记。
4.  **综合结构分析**：严格围绕当前激活的注释，提供逐残基的精细结构分析（二级结构位置、疏水堆积、氢键、二硫键、结构域边界及突变影响）。

--------------------------------------------------------------------------------

## 核心原则

1.  **MCP 工具是唯一接口**：始终使用上方 MCP 工具目录中的工具（`load_structure`、`set_representation`、`set_overlays`、`highlight_region`、`clear_highlights`、`annotate_region`、`remove_annotation`、`clear_annotations`、`get_state`）。切勿打开或编辑查看器自身的代码、配置或状态文件，其中没有任何内容能帮助你操作查看器。
2.  **将文件限定在当前对话范围内**：将下载的结构文件保存为对话制品。
3.  **核查当前激活状态**：在回答有关可视化效果的问题前，先调用 `get_state` 核实查看器当前正在展示的内容。
4.  **委派数据获取任务**：需要检索、下载或分析磁盘上的结构文件时，使用 `pdb-database` 或 `alphafold-database-fetch-and-analyze`。
5.  **保持可视化留在边车查看器中**：避免在聊天框中倾倒冗长的原始坐标文本或 ASCII 字符画。
6.  **修复加载失败**：当查看器无法呈现状态时，你会收到 `BiomolecularStructureViewer: <message>` 通知。请检查文件是否存在且 `id` 为正确路径，修正参数或重新获取损坏文件（用 `curl` 重新下载），然后再次调用工具。修复后的文件须保存为新文件名：相同的 `id` 不会触发重新加载。如果路径与文件均无问题，则告知用户查看器无法加载该文件并停止。
