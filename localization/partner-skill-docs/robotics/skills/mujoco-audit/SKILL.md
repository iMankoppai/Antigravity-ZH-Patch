---
name: mujoco-audit
description: >-
  使用 7 项静态/PBR/网格规范检查器（--static_only）、10 场景物理测试套件（带 --scenarios 与 --thresholds_json 的 audit_scenarios.py）以及修复前后对比图，对 MuJoCo 3D 资产（MJCF model.xml、.mjz 压缩包或 mjSpec 模型）进行审计、验证与修复。仅当用户明确点名 MuJoCo、MJCF、.mjz 或 mjSpec 要求审计、验证或修复 MuJoCo 资产时使用；切勿用于非 MuJoCo 的 3D 网格/CAD/USD 检查工具。
metadata:
  publisher: google
---

# MuJoCo 资产审计、验证与修复技能

每当你需要对 MuJoCo MJCF 资产（`model.xml` 或 `.mjz` 压缩包）进行**审计、分诊、验证或修复**时——无论是运行只读诊断检查、对已有资产执行快速或深度修复，还是验证由 [`blender-creation/SKILL.md`](../blender-creation/SKILL.md) 新创建的资产——请使用本技能。

下文引用的规范 MJCF 制作标准（§1–§8：坐标系、命名、分组 `2`/`3`/`4`、手工制作凸包与解析图元 vs. `coacd` 兜底方案、质量/惯量、接触/关节以及 PBR 材质），请参阅 [`rules/mujoco_asset_standards.md`][asset-standards]。

> [!IMPORTANT]
>
> **保护你的上下文窗口**：
> * 初始阶段**仅阅读本 `mujoco-audit/SKILL.md`**（`1` 次 `read_file` 调用）。**切勿**预先通读整篇 [`rules/mujoco_asset_standards.md`][asset-standards]——请先运行 `audit_scenarios.py`（§2），**仅在某项检查失败时按需查阅** [`rules/mujoco_asset_standards.md`][asset-standards] 中对应的章节。
> * **切勿**阅读 [`scripts/audit_scenarios.py`](scripts/audit_scenarios.py) 或 [`../mujoco-showcase-shot/scripts/render_showcase_shot.py`](../mujoco-showcase-shot/scripts/render_showcase_shot.py) 的 `.py` 实现源码——所有 CLI 标志及 Python 返回结构均已在下文完整记录。

--------------------------------------------------------------------------------

## 0. 子代理编排与审计配置

### 标准用户提示词模板

用户通过**零跳转、末尾粘贴（Zero-Jump, Paste-at-the-End）**配置块调用本技能（所有默认选项均已预填在上方；用户只需在最后一行粘贴目标资产路径及可选备注，且写在最后一行的任何覆盖设置优先于上方默认值）：

```markdown
Audit and remediate MuJoCo MJCF asset using mujoco-audit:
- Action: Audit & Fix        # or: Read-Only Triage
- Depth: Full                # or: Fast
- Articulations: Keep        # or: Rigid-Only | Skip Passive Variant
Target(s) & optional notes:
```

### 编排规则（父对话 vs. 工作子代理）

1.  **如果你处于顶层/父对话**：

    *   通过 `invoke_subagent` 启动一个 `self` 子代理（`Model: "inherit"`）对目标资产执行本技能，传递所有用户指定的配置旋钮（`Action`、`Depth`、`Articulations`、`Passive Mechanism Variant` 与 `Known Issues / Custom Focus`）以及你的 `Parent Conversation ID: <parent_conv_id>`，并指示子代理首先阅读本 `mujoco-audit/SKILL.md`（仅在检查失败时按需查阅 [`rules/mujoco_asset_standards.md`][asset-standards]）。
    *   **子代理完成后**：向用户呈现修复后的资产路径（或分诊结论）、发现与修复的简明摘要，以及验证渲染图/视频。

2.  **如果你本身就是被派生的子代理（或正在 Blender 创建校验流程中运行）**：

    *   **切勿**再派生嵌套子代理——直接执行审计/修复。
    *   **临时文件整洁规范**：将所有临时脚本和中间文件放入 `<ArtifactDir>/scratch/`（绝不可写入代码仓库工作树内）。

--------------------------------------------------------------------------------

## 1. 提示词配置映射与执行路径选择

**切勿将每次审计都当作一刀切的流水线。**将用户的提示词选项（或自然语言指令）直接映射到对应的执行路径：

*   **`Action`**：
    *   **`Audit & Fix`** *（默认）*：诊断全部静态与动态缺陷，就地修复资产（或在指定输出目录修复），重新运行 `audit_scenarios.py` 验证修复效果，并渲染修复前后对比面板。
    *   **`Read-Only Triage`**：**切勿修改任何资产文件。**运行 `audit_scenarios.py`，结合 `model.xml` 检视 `.json` 评分卡与 `.png` 拼图预览，并输出结构化报告，明确说明：（1）总体结论（`PASS / Clean` vs. `NEEDS REMEDIATION`），（2）真正的建模/物理缺陷，以及（3）因几何形态预期而可忽略的告警项。
*   **`Depth`**：
    *   **`Full`** *（默认）*：评估全部 7 项静态标准（§3），在修复前后分别运行**全部 10 个物理场景（`--scenarios=all`）**（以及通过 `uv run` 执行的任何自定义 `MjSpec` 机构探针），渲染 6 视角视觉/碰撞检查图 + 修复前后对比图，并在 `Action == Audit & Fix` 时通过 [`mujoco-showcase-shot/SKILL.md`](../mujoco-showcase-shot/SKILL.md) 渲染 360° Filament PBR 旋转展示视频。
    *   **`Fast`**：优先追求速度与最少迭代次数。检查 7 项静态标准（§3，或运行 `--static_only` 执行 `<0.5s` 瞬时检查），并通过 `--scenarios=...` **仅运行与物体几何特征匹配的 1–3 个场景**（例如实心道具用 `--scenarios=1,3`，容器/环状物用 `--scenarios=1,4`，铰接工具用 `--scenarios=1,6`），使仿真在 `~1–2 s` 内完成。仅渲染一张修复前后视觉与碰撞叠加图，并**跳过** `_mechanical` 变体及 `showcase_shot` 旋转展示视频。
*   **`Articulations`**：
    *   **`Keep / Upgrade`** *（默认）*：保留/修复现有活动关节，或按 [`rules/mujoco_asset_standards.md`][asset-standards] §7.2 将原本焊死的可动部件（抽屉、门、铰链、脚轮）拆分为带关节的子刚体。
    *   **`Rigid-Only (0 DoF)`**：将资产视为单一刚体（`0` 个内部自由度）。在保持世界空间 geom 姿态不变的前提下，将所有内部子刚体或多余关节合并/烘焙到位于 `pos="0 0 0" quat="1 0 0 0"` 的单个根 `<body name="<asset_name>">` 中。跳过场景 6 并跳过 `<asset_name>_mechanical/`。
*   **`Passive Mechanism Variant`**：
    *   **`Auto`** *（默认）*：如果物体具有重要的耦合被动机构（棘轮、释放扳机、弹簧离合器），且 `Depth != Fast` 且 `Articulations != Rigid-Only`，则在 `<asset_name>/` 中保留简洁的直接关节基线版本，并按 [`rules/mujoco_asset_standards.md`][asset-standards] §7.2 另行创建 `<asset_name>_mechanical/`。
    *   **`Skip`**：仅构建/修复主目录 `<asset_name>/` 资产包。
*   **`Known Issues / Custom Focus`**：
    *   每当用户指定了具体症状、目标质量/尺寸或关注点（例如*“夹子夹不拢”*、*“把马克杯内部挖空”*）时，优先运行对应的场景（`--scenarios=6`、`--scenarios=4` 等），并第一时间针对该确切需求编写定向 `MjSpec` 探针。

> **关键说明 — 双层级遥测（`FAIL` vs. `INFO`）与工程判断**：
> [`scripts/audit_scenarios.py`](scripts/audit_scenarios.py) 采用严格的双层级设计：
>
> *   **层级 1 — 真正的无条件 `FAIL`**：仅针对明确无误的仿真/结构缺陷输出 `FAIL`（或 `passed=False`）：`NaN`/`Inf` 数值发散、高速薄板穿透（`Scenario 10`）、严重的静止悬浮或沉地（`Scenario 1` 中 `> max(3 mm, 3% min_span)`）、部件碰撞体缺失或严重坐标系/尺度错配（`collision_alignment`）、静态 XML/PBR/UV 错误（`static_and_mesh_hygiene`）、编译期 `maxhullvert="64"` 顶点截断（`maxhullvert_truncated_geoms`）、关节机构失效（`Scenario 6`），或 `<site>` 被错误放入碰撞 `group="3"`（`Scenario 9`）。
> *   **层级 2 — 诊断性 `INFO` 遥测（结合物理直觉解读）**：依赖上下文的指标（`c2v`/`v2c` 毫米百分位数、`z_band_mass_density`、`com_height_pct_of_z_span`、`hull_density_cv`、倾斜滑动/翻倒角、滚动静止时间、空腔/射线计数、抓取滑移、悬崖伸出百分比以及双体自堆叠比）均以 `status: "INFO"` 报告，以便你结合物体真实的几何形状与材质进行评估，而非机械套用硬性阈值：
>     *   **多材质与复合结构物体**（例如花盆底部沉重、上方枝叶蓬松的盆栽、带配重底座的台灯，或金属头部配塑料手柄的工具）：检查 `asset_info` / `Scenario 3` 中的 `z_band_mass_density`（`lower_third`、`mid_third`、`upper_third`）与 `com_height_pct_of_z_span`，为各区域分配符合真实物理的密度（使 `CoM_z` 落在配重底座/花盆内），切勿在不同材质间强行追求 `hull_density_cv = 0`。
>     *   **简洁语义凸包 vs. 亚毫米级 `c2v`/`v2c` 死磕**：一旦你的语义凸包在 6 视角视觉/碰撞叠加图中贴合干净（紧密贴合轮廓、无视觉穿出、功能性空腔/开口畅通无阻），**立即停止迭代**——切勿为了追逐亚毫米级弦差或百分位微小变化而浪费额外脚本迭代。
>     *   **球体与圆柱体**（球、罐头、横放的圆柱）在倾斜台上自然会在极小倾角下滚动（`Scenario 2`）、滚出很长距离（`Scenario 3`）、很早就从悬崖边缘滚落（`Scenario 7`），且在双体自堆叠时会相互滑落（`Scenario 8`）。
>
> 务必同时检视 JSON 遥测数据与 `.png` 拼图预览，判断某项指标究竟反映了**真正的建模缺陷**，还是**该物体正常的物理特性**。

--------------------------------------------------------------------------------

## 2. 运行静态与动态审计套件（`audit_scenarios.py`）

将 `SKILL_DIR` 解析为包含本 `SKILL.md` 的目录。内置的 [`scripts/audit_scenarios.py`](scripts/audit_scenarios.py) 通过 PEP 723 `# /// script` 头部声明了其 Python 依赖（`mujoco`、`trimesh`、`scipy`、`numpy`、`Pillow`、`absl-py`），因此首次使用 `uv run` 时会自动配置并缓存隔离环境：

```bash
SKILL_DIR="/path/to/skills/mujoco-audit"

# Fast (<0.3s) static XML, PBR material scalar-vs-layer, and .obj mesh/UV hygiene check:
uv run "$SKILL_DIR/scripts/audit_scenarios.py" \
  --xml_path=/path/to/model.xml \
  --static_only

# Run all 10 scenarios (default for deep audits or blind triage):
uv run "$SKILL_DIR/scripts/audit_scenarios.py" \
  --xml_path=/path/to/model.xml \
  --out_dir=<ArtifactDir>/audit_out \
  --label=<asset_name>

# Or run only a fast/targeted subset of scenarios (e.g. Scenarios 1 and 4):
uv run "$SKILL_DIR/scripts/audit_scenarios.py" \
  --xml_path=/path/to/model.xml \
  --out_dir=<ArtifactDir>/audit_out \
  --label=<asset_name> \
  --scenarios=1,4
```

### 自定义阈值（`--thresholds_json`）

`audit_scenarios.py` 中的 `DEFAULT_THRESHOLDS` 是**可配置的 CLI 启发式默认值，而非普适物理定律**。只要因微型、大型、多材质或柔性/弹性体物体的真实物理特性确有需要，均可通过 `--thresholds_json` 覆盖任意阈值或缩放比例：

```bash
--thresholds_json='{
  "hull_density_cv_tol": 0.30,
  "hover_tol_mm": 1.5,
  "bounce_ratio_tol": 0.45
}'
```

*   **可配置的 `DEFAULT_THRESHOLDS` CLI 默认值**：`hover_tol_mm`（`2.0`）、`min_flat_slip_deg`（`8.0`）、`hull_density_cv_tol`（`0.15`）、`max_residual_ang_speed_rad_s`（`0.25`）、`plugged_cavity_rays_tol`（`12`）、`plugged_cavity_deficit_mm_tol`（`8.0`）、`plugged_through_holes_tol`（`3`）、`grasp_lift_slip_mm_tol`（`25.0`）、`grasp_shake_slip_mm_tol`（`20.0`）、`ledge_overhang_diff_pct_tol`（`25.0`）、`high_speed_drop_scale`（`6.0`）、`thin_slab_min_dim_ratio`（`0.20`）、`bounce_ratio_tol`（`0.35`）。
*   **绝不通过操纵 `--thresholds_json` 来掩盖碰撞体缺陷**：仅在真实物体的尺度、材料柔顺性或多材质构成提供充分物理依据时才调整阈值。绝不可通过调高 `plugged_through_holes_tol` 或 `plugged_cavity_rays_tol` 来消音功能性手柄开口、夹环或容器空腔上的 `CHECK` 提示——应当修复碰撞凸包（例如将 U 形夹或手柄拆分为干净的左臂、右臂和横梁凸包），使开口真正畅通无阻。
*   你也可以在通过 `uv run` 执行的任何临时 Python 脚本中，将 `"$SKILL_DIR/scripts"` 加入 `sys.path`，直接调用 `audit_scenarios.validate_static_and_mesh_hygiene(xml_path)` 或 `audit_scenarios.run_all_scenarios_for_asset(xml_path, out_dir, label, thresholds={...}, scenarios="1,4")`。

--------------------------------------------------------------------------------

## 3. 7 项静态与结构审计检查清单

结合动态仿真，核验以下来自 [`rules/mujoco_asset_standards.md`][asset-standards] 的 7 条结构规范（其中多数已由 `audit_scenarios.validate_static_and_mesh_hygiene(xml_path)` 自动检查）：

1.  **模型与根刚体命名及零变换（[`rules/mujoco_asset_standards.md`][asset-standards] §2.2 & §3.2）**：验证 `spec.modelname` 为具描述性的 `snake_case` 名称（绝不可是 `untitled` 或纯数字），并验证 `spec.worldbody.bodies` 中仅有一个顶层资产刚体，具备具描述性的 `snake_case` 名称（绝不可是 `root`、`blender_export`、`model`、`object`、`body`）、零位置（`pos == [0, 0, 0]`）、单位四元数姿态（`quat == [1, 0, 0, 0]`），且可复用 `model.xml` 中不包含 `<freejoint/>`。
2.  **标准朝向、真实世界尺寸（`<mesh scale="..."/>`）、合理原点与双向碰撞对齐（`UP_POSZ_FORWARD_POSX_RIGHT_NEGY`，[`rules/mujoco_asset_standards.md`][asset-standards] §3.1 & §6.1）**：
    *   **真实世界视觉与尺寸尽职核查（参考产品照片、规格参数与 `search_web`）**：
        *   **对照参考照片进行视觉比对**：只要提供了真实世界参考照片或产品图片，你**必须目视比对**更新后资产的 6 视角渲染图与**参考照片**，核实资产的**轮廓/形状、长宽比、主色与辅色/色调、表面标识/标签、透明度/不透明度以及组件结构**与真实实物相符。明确指出任何颜色不匹配（如红 vs. 橙、绿 vs. 蓝）、错误物体替代（如青柠 vs. 塑料蛋）、缺失标签/盖子或材质/不透明度偏差！
        *   **尺寸与规格交叉核验（严防被网络“相似商品”误覆盖！）**：务必对照参考产品规格、`<custom>` 元数据及参考照片交叉核验 `vis_span_cm`。
            *   **何时使用 `search_web` 并重新缩放（`<mesh scale="sx sy sz"/>`）**：当你能够从参考照片中确认**确切品牌/SKU/型号**，**或者**需要核实资产是否存在明显的单位或采集尺度错误（例如 `2×` 尺度错误，如 `45 cm` 的餐盘或 `13.5 cm` 的减压球，或 `10×`/`100×`/`1000×` 的厘米/毫米转米单位错误）时，使用 `search_web`。
            *   **绝不用网络上的“相似商品”列表覆盖物理上已合理的真实扫描件**：审计无法确认确切 SKU/厂商的真实实物时，**切勿仅为了迎合网上搜到的通用或仅仅*相似*的商品而重新缩放物理上已经合理的资产**（例如将 `14 cm` 的碗强行改成 `18 cm`，或施加 `sx != sy != sz` 的非等比拉伸畸变）——实物扫描数据与参考照片才是第一手基准事实！
    *   **功能优先的碰撞体设计哲学（优先手工凸包与解析图元，必要时回退 `coacd`）**：
        *   **碰撞几何体必须服务于资产的物理功能**：开口容器必须能容纳掉落物体，手柄/夹环开口必须畅通以便抓取，支撑底座必须平贴无晃动，滚轮必须顺滑滚动，铰接连杆在其整个关节运动范围内不得互相干涉。
        *   **优先采用手工制作的凸包与解析图元**：先尝试手动将每个刚性连杆拆分为简洁的解析图元（`sphere`、`capsule`、`cylinder`、`box`、`ellipsoid`）或按部件拆分的 $\le 64$ 顶点凸包（`bmu.export_convex_hull_col` 或在 `trimesh` 中按语义切分子网格）。
        *   **当手工拆分过于复杂时回退至 `coacd` 并精调参数**：若有机形态或轮廓极其复杂的网格难以手工拆分，运行 `coacd`（例如 `uv run --with coacd --with trimesh python3 ...`）并主动调优 `threshold`、`max_convex_hull`、`preprocess_mode`（`"auto"` vs. `"off"`）及 `<mesh maxhullvert="64"/>`，直至凸包既符合资产功能，又不会封堵空腔或把封闭外壳切碎。
    *   验证 `+Z` 朝上、`+X` 朝前、`-Y` 朝右，原点 `(0, 0, 0)` 合理位于底部、质心或枢轴处，并检查 `<label>_scenarios.json` 中的 `asset_info["collision_alignment"]`（或直接在独立资产 `model` 上调用 `audit_scenarios.compute_collision_alignment_summary(model, data)`）。确认经接缝过滤的碰撞体到视觉表面贴合度（`c2v_mean_mm`、`c2v_p95_mm`、`bridged_col_area_pct`）以及焊接后的逐组件视觉到碰撞体覆盖度（`v2c_p95_mm`、`uncollided_vis_area_pct` 及 `missing_visual_components == []`）。**切勿**仅依赖整体 AABB 对比，因为整体 AABB 无法发现对角线角落悬挑及内部未覆盖部件。注意：在 Python 中检查逐 geom 质量时，请读取 `MjSpec` 上的 `spec.geoms[i].mass`（`mujoco.MjModel` 仅暴露逐刚体 `model.body_mass`，不暴露 `model.geom_mass`）；使用 `trimesh` 拆分含 UV 接缝的 `.obj` 网格时，先调用 `m.merge_vertices()`，并用 `len(c.vertices) >= 4 and np.min(c.extents) > 1e-4` 过滤共面二维薄片。
    *   **高效的内存内候选凸包参数扫描（避免反复拉起 CLI 进程）**：每次独立启动进程都会引入 Python/MuJoCo 导入开销。在合成或调优语义凸包时（例如选择碗/瓶子的 Z 轴环切位置或枝干分段数），**绝不要**编写 `test_decomp1.py`、`test_decomp2.py`……并反复调用 `uv run`。而应在**单个 Python 脚本的内存中**评估多组候选参数（在 Python `for` 循环中构建 `MjSpec` 并调用 `audit_scenarios.compute_collision_alignment_summary(model, data)` 或检查射线通透性），并在该单次运行中直接输出最优的 `.obj` 文件与 `model.xml`。同样，调用 `run_command` 时将 `WaitMsBeforeAsync` 设为 `10000`，且切勿在忙循环中反复轮询 `manage_task("list" / "status")`。
    *   **强制性的逐凸包彩色编码目视检查与语义部件审计**：
        *   检查多凸包碰撞分解时，绝不可让所有凸包都渲染成同一种均匀绿色 `rgba`——相同颜色会掩盖跨凹陷颈部/凹槽搭桥的合并凸包，以及不对称的扇形切块。
        *   在 6 视角检查渲染图（及修复前后对比图）中，**为每个碰撞 geom 分配截然不同的色相**，并包含前视图（`+X`）、侧视图（`+Y`）、`3/4` 等轴测视图、顶视图（`+Z`）、底视图（`-Z`），以及半透明视觉 + 碰撞叠加视图。**相机取景规则（零裁切）**：始终将 `cam.lookat` 设为精确的三维 AABB 中点 `0.5 * (bmin + bmax)`，并将 `cam.distance >= 1.75 * max_dim`（对于 `fovy = 45°`，若 `distance < 1.55 * max_dim`，前表面的透视放大效应会裁切高瘦物体），确保整个物体（从底座到顶部）在每个面板内四周均留有 $\ge 15\%$ 边距且绝不在画幅边缘被截断。
        *   从视觉与几何上核实每个凸包都对应一个**合理的凸几何部件**——按需将刚体分解为足够数量的简洁解析图元或原生制作的 $\le 64$ 顶点凸包（`maxhullvert="64"` 编译上限），确保凹面拐点、功能性空腔、支撑面和抓握环不被搭桥封堵，同时封闭外壳和平坦/凸起区域不被无谓地过度切碎成细薄碎片。
        *   **功能性接触精简原则 vs. 过度分解**：每个碰撞 geom 都会带来运行时求解器开销——请根据物体的**功能性接触拓扑**选择相称的 geom 数量（检查 `asset_info.n_col_geoms_by_body` 和 `asset_info.over_decomposed_bodies`）。仅雕刻出机械手指、工具或被操作物体实际会进入或抓握的凹腔、槽口或通孔：
            *   如果某个模压外壳或封闭壳体（其视觉网格带有内壁厚度或开放边界接缝）被盲目的体积 CoACD 切碎成数十片薄壁碎片，**替换掉这堆碎块拼凑**，改用简洁的外轮廓凸包（每个 $\le 64$ 顶点），再为参与接触的凸出按钮、边缘或支脚单独配备凸包或图元。
            *   如果开口支架、夹子、框架或手柄环存在功能性通孔，但被 CoACD 部分搭桥封堵（`plugged_through_holes` $> 0$）或过度切分成不规则细条，请沿结构肢段交界处切分其视觉顶点，生成简洁的 $\le 64$ 顶点凸肢段凸包，使 `plugged_through_holes_by_axis == {'X': 0, 'Y': 0, 'Z': 0}`。
            *   反之，对于植物冠层（盆栽上的叶片/花瓣）、刷毛或装饰性表面细缝，请用平滑包络凸包包裹枝簇，切勿为了把场景 4 的 `plugged_ray_count` 或 `plugged_through_holes` 硬降到 `0` 而拆出数百个逐叶凸包。
    *   **原始 `.obj` vs. 编译后 `maxhullvert="64"` 截断检查**：
        *   针对每一个碰撞 `<mesh>`，将原始 `.obj` 凸包顶点数及体积与编译后的 `model.mesh_vert`（`model.mesh_vertnum[mid]`，亦在 `asset_info.maxhullvert_truncated_geoms` 中汇报）进行对比。如果原始 `.obj` 超过 64 个顶点并在编译时被 `maxhullvert="64"` 贪心简化（导致平坦歪斜刻面、径向 AABB 收缩 $> 1\text{ mm}$ 或体积损失 $> 2\%$），将其标出并替换为原生制作的简洁 $\le 64$ 顶点凸包部件。
3.  **全元素语义命名（[`rules/mujoco_asset_standards.md`][asset-standards] §2.2）**：验证所有 body、geom、joint、site、mesh 与 material 均采用具描述性的 `snake_case` 命名（不得出现类似 `__box_surface` 的双下划线前缀占位符，或通用的 `visual_00` / `collision_00`）。
4.  **分组隔离、视觉零质量与可见 `rgba`（[`rules/mujoco_asset_standards.md`][asset-standards] §4.1–§4.3）**：
    *   视觉 geom（`contype == 0 and conaffinity == 0`）位于 `group="2"`，且 `density="0"`、`mass="0"`。
    *   碰撞 geom（`contype > 0 or conaffinity > 0`）位于 `group="3"`，并带有可见的半透明 `rgba`（$\alpha \in [0.35, 0.60]$；绝不可 $\alpha = 0$）。
    *   语义可供性 `<site>`（如存在）位于 `group="4"`，并带有可见的 `rgba`（$\alpha \in [0.25, 0.50]$）。
5.  **质量、质心（CoM）、主惯量与真实产品重量尽职核查（[`rules/mujoco_asset_standards.md`][asset-standards] §4.3）**：
    *   验证总质量（`np.sum(model.body_mass[1:])`）、有效凸包密度（$\rho_{\text{eff}} = m / V_{\text{hull}}$）、逐凸包密度均匀度（`hull_density_cv`），以及各连杆 `body_ipos` / `body_inertia` 满足三角不等式（$I_1 + I_2 \ge I_3$）。
    *   **当 `hull_density_cv > 0.15` 时的根因排查**：在未检查碰撞网格前，绝不要将偏高的 `hull_density_cv` 简单视作 XML 数值四舍五入问题！`hull_density_cv > 0.15` 往往是金丝雀预警信号，表明 `maxhullvert="64"` 截断了一个 150–270 顶点的 CoACD 凸包（使其编译后体积相对于截断前的 CoACD 质量大幅缩水），或者表明 CoACD 生成了糟糕的扇形切块/跨颈搭桥凸包。请先检视逐凸包彩色渲染图、Z 轴范围及原始 `.obj` 顶点数，先将碰撞凸包重建为简洁的语义凸包部件（每个凸包原生顶点数 $\le 64$），再按体积比例分配质量！反之，对于**多材质/复合结构物体**（例如沉重花盆底座配轻盈塑料枝叶、金属工具头配木质/塑料手柄，或配重台灯底座），不同材质区域*理应*具备不同密度（整体 `hull_density_cv > 0.15` 符合物理预期，而同一材质区域内密度均匀）——此时应按语义部件分配符合现实的质量占比，使质心落在真实物理位置，切勿跨不同材质强行平均密度，也不要为了把 `hull_density_cv` 压到 `0` 而塞入嵌套的内部“压舱物”凸包。
    *   **强制性的在线与元数据尽职核查（`search_web`）**：切勿盲信现有 XML 中的质量或凭空猜测。先查阅 `<custom>` 元数据和用户提供的链接；**若均未提供，主动使用 `search_web` 搜索该确切商品（或同尺寸同材质的可比实物）的零售/厂商页面**以核实单件净重与材质构成，同时警惕四大经典陷阱：
        1.  **多件装总重量**：核查参考商品页面是否为 2 件装、6 件装、12 件装或 30 件装，并除以包装件数。
        2.  **非均质混合套装**：对于混装尺寸套装（例如 9 英寸 + 12 英寸食物夹套装），根据资产实际建模的包围盒尺寸匹配对应单品重量，而非简单除以 2。
        3.  **含包装运输重量 vs. 净重，以及拆件重复计算**：当一件产品拆分为配套资产（例如外层午餐袋 + 可拆卸硬质内胆，或容器 + 盖子）时，确保各组件质量之**和**等于未装箱的产品净重。
        4.  **有效凸包密度合理性校验（$\rho_{\text{eff}}$）**：标记并修正违背物理常识的密度（例如给泡沫道具赋予了真实水果或整箱重量，导致 $\rho_{\text{eff}} > 1.5\text{ g/cm}^3$）。
6.  **接触、摩擦与关节参数（[`rules/mujoco_asset_standards.md`][asset-standards] §7.1–§7.3）**：
    *   验证 `condim`（`3`、`4` 或 `6`）和 `friction`（`[sliding, torsional, rolling]`）符合该物体的物理材质及接触/滚动工况（例如面向操作任务的道具使用 `condim="4"` 扭转摩擦以抵抗指间旋转，需要滚动阻力的球体/圆柱使用 `condim="6"`），同时核查 `solref`（`timeconst >= 2 * timestep`，`dampratio="1"`）、`solimp` 与 `margin="0"`。
    *   对于带关节资产，验证**最小自由度原则**（不得存在多余的未耦合铰链关节导致中间枢轴/U 形夹刚体欠驱动并松垮晃动——对于食物夹、剪刀、钳子等 1 自由度工具，将其中一臂合并入根刚体以构成单个 1 自由度铰链，或通过 `<equality><joint>` 耦合对称铰链），并核查关节类型（`hinge` vs. `slide`）、枢轴（`pos`）、轴向（`axis`）、弧度限位 `range`（例如钳口在闭合限位处严丝合缝）、`damping`、`armature`、`frictionloss`、`stiffness` 以及 `solreflimit="0.005 1"`，确保无自碰撞卡死。
7.  **PBR 材质、多层 2D 纹理贴图与纹理色彩空间（[`rules/mujoco_asset_standards.md`][asset-standards] §4.4）**：验证 2D basecolor/albedo 纹理声明 `colorspace="sRGB"`，非颜色 2D 数据贴图（`role="normal"`、`role="roughness"`、`role="metallic"`、`role="occlusion"`、`role="orm"`）声明 `colorspace="linear"`；验证 `<material>` 标签要么为 `roughness`/`metallic`/`normal` 绑定 2D `<layer>` 纹理贴图（同时在 `<material>` 上设置标量 `roughness="1.0"` / `metallic="1.0"`，以免 Filament 将标量与纹理贴图二次相乘），要么在无纹理时设置物理上合理的标量 `metallic` 与 `roughness`，且不存在多余的视觉 geom `rgba` 覆盖。

--------------------------------------------------------------------------------

## 4. 参考指南：全局遥测与 10 大物理场景

### 全局资产遥测（`asset_info`）

*   **`total_mass_g`**（`g`）：刚体质量之和（`mjModel.body_mass[1:] * 1000`）。用于捕捉 `10×`/`1000×` 单位错误或重复计算视觉网格质量。
*   **`vis_span_cm` / `col_span_cm`**（`[sx, sy, sz]`，单位 `cm`）：视觉（`group="2"`）与碰撞（`group="3"`）的 AABB 跨度。用于捕捉尺度错误及 AABB 碰撞体膨胀或欠缺。
*   **`com_local_m` / `com_z_above_floor_m`**（`m`）：复合世界坐标系质心及静止时距地面（`z = 0`）的高度。
*   **`com_height_pct_of_z_span`**（`%`）：静止时 `CoM_z` 占总视觉 Z 高度的百分比（`50%` = 中部高度；`< 45%` = 重心偏下；`> 55%` = 头重脚轻）。
*   **`z_band_mass_density`**（`dict`：`lower_third`、`mid_third`、`upper_third`）：各高度区间的 `n_hulls`、`vol_cm3`、`mass_g`、`mass_pct` 与 `density_g_cm3`。用于核验多材质质量分布（例如沉重花盆底座 vs. 蓬松枝叶凸包）。
*   **`total_hull_vol_cm3`**（`cm³`）：所有碰撞 geom（`group="3"`）编译后 64 顶点凸包体积之和。
*   **`eff_hull_density_g_cm3`**（`g/cm³`）：`total_mass_g / total_hull_vol_cm3`。对照水的密度（`1.0 g/cm³`）参考：中空容器 `0.05–0.4`，塑料/木材 `0.5–1.4`，金属 `2.0–8.0`。
*   **`hull_density_cv`**（无量纲）：逐凸包密度的变异系数（$\sigma / \mu$，`INFO`）。单一均质材料内部应满足 `≈ 0`，而在多材质或复合结构物体上自然 `> 0.15`。
*   **`collision_alignment`**（`dict`）：来自 `compute_collision_alignment_summary(model, data)` 的双向表面贴合摘要（`status`、`issues`、`c2v_mean_mm`、`c2v_p95_mm`、`bridged_col_area_pct`、`v2c_p95_mm`、`uncollided_vis_area_pct`、`missing_visual_components`）。
*   **`static_and_mesh_hygiene`**（`dict`）：来自 `validate_static_and_mesh_hygiene(xml_path)` 的快速静态 XML、PBR 标量与贴图倍乘检查以及 `.obj` 拓扑/UV 检查结果（`passed`、`errors`、`warnings`、`mesh_topology`）。

### 10 个自适应尺度物理场景（`scenarios.*`）

1.  **`1_six_pose_drop_and_hover` — 六姿态跌落（`±X, ±Y, ±Z`）与静止悬浮间隙**
    *   **指标**：`upright_vis_hover_mm`、`upright_col_min_mm`、`upright_normal_force_N`、`expected_weight_N`、`any_nan`、`max_final_speed_m_s`，以及各姿态 `vis_min_z_mm`（`+Z_up`、`-Z_up` 等）。
    *   **检出问题**：底部碰撞体膨胀导致的桌面悬浮（`upright_vis_hover_mm > +2.0 mm`）、顶部/底部碰撞覆盖缺失导致的视觉沉地（`< -2.0 mm`，例如盖子碰撞体过薄时在 `-Z_up` 下沉地），或 NaN/数值发散。
    *   **工程判断**：圆形物体在跌落结束时可能仍在缓慢滚动（`max_final_speed_m_s > 0.05`）。
2.  **`2_tilt_table_sweep` — 双轴连续倾斜扫描（沿 `X` 与 `Y` 从 `0° -> 55°`）**
    *   **指标**：`axes.X_axis` 与 `axes.Y_axis` 下的 `slip_angle_deg`、`tip_angle_deg`、`implied_mu`（$\tan\theta_{\text{slip}}$）。
    *   **检出问题**：接触摩擦缺失或过低（`implied_mu < 0.2`），或头重脚轻的质心（`tip_angle_deg < slip_angle_deg`）。
    *   **工程判断**：球体和圆柱会在 `< 8°` 时滚动（`tip_angle_deg` / `slip_angle_deg` 较小）——这属于正常滚动，并非摩擦力过低。
3.  **`3_roll_and_isotropy` — Froude 尺度平面推动、旋转衰减与凸包密度均匀度**
    *   **指标**：`roll_distance_cm`、`settle_time_s`、`settled_within_2p5s`、`final_ang_speed_rad_s`、`hull_density_cv`、`eff_hull_density_g_cm3`。
    *   **检出问题**：当物理上需要旋转/滚动阻尼时缺少扭转或滚动摩擦（例如球体或圆柱缺少 `condim="6"` 滚动阻力导致 `final_ang_speed_rad_s` 偏高），以及均质部件上非预期的逐凸包密度跳变（`hull_density_cv > 0.15`）。
    *   **工程判断**：多材质物体（如钢臂 + 硅胶夹头）的 `hull_density_cv` 自然略高（`~0.15–0.25`），而均质塑料托盘应满足 `hull_density_cv ≈ 0.0`。
4.  **`4_three_axis_ray_and_cavity_probe` — 俯视空腔 + 三轴（`X, Y, Z`）通孔射线与弹珠投放**
    *   **指标**：`has_visual_cavity`、`opened_joints_for_probe`、`plugged_ray_count_of_400`、`max_ray_plug_deficit_mm`、`plugged_through_holes_by_axis`（`X, Y, Z`）、`clear_through_holes_by_axis`、`probe_sphere_radius_mm`。
    *   **检出问题**：收缩包裹式凸包横跨开口容器（碗、马克杯、敞口午餐袋）或封堵功能性手柄环/拉环。
    *   **工程判断**：实心凸物体的空腔数为 `0`。只要主空腔/环口畅通（`clear_through_holes_by_axis` 数值高且弹珠能顺利落入空腔），少量（`1–4` 条）擦过外圆角倒角、内部分隔筋或微小铆钉接缝的告警射线属于良性现象。
5.  **`5_com_aligned_grasp_lift_shake` — 自适应尺度质心对齐平行夹爪抓取、提升与 3 Hz 晃动**
    *   **指标**：`grasp_axis`、`grasp_span_cm`、`exceeds_standard_16cm_gripper`、`hoist_height_cm`、`lift_slip_mm`、`shake_slip_mm`、`grasp_retained`。
    *   **检出问题**：碰撞摩擦力过滑、质量过重，或楔形侧面凸包在提升/晃动过程中把平行指尖挤开。
    *   **工程判断**：宽大物体（`grasp_span_cm > 16 cm`）自然会置位 `exceeds_standard_16cm_gripper = True`。张开的弹簧食物夹在受到外部被动挤压时铰链会发生偏转——此类工具请改看 `Scenario 6` 的主动夹口闭合测试。
6.  **`6_articulation_sweep_and_polarity` — 关节限位扫描、开合极性、重力保持与自碰撞检查**
    *   **指标**：`num_articulated_joints`、逐关节 `range`、`closes_at_limit`、`opens_at_limit`、`link_sep_at_rmin_cm`、`link_sep_at_rmax_cm`、`internal_contacts_at_limits`、`gravity_load_at_mid`、`frictionloss`、`stiffness`、`mid_pose_gravity_drift_pct`、`holds_against_gravity`。
    *   **检出问题**：关节轴向/限位反向、夹口无法闭合、限位处发生内部自碰撞卡死，以及垂直/倾斜定位关节（如升降立柱、伸缩扶手、摩擦定位铰链或折叠支架）因 `frictionloss < gravity_load_at_mid`，在 `0.5 s` `mj_step` 重力保持测试中在自身子树重量下坍塌。
    *   **工程判断**：纯刚体资产的 `num_articulated_joints == 0`（`INFO`）。自由摆动的钟摆或斜坡上未锁扣的盖子在重力下摆动可能属于刻意设计，而高度调节滑轨与摩擦铰链必须满足 `holds_against_gravity == True`（`frictionloss >= 1.25 * gravity_load_at_mid` 且 `solreffriction="0.004 1"`）。
7.  **`7_cliff_ledge_overhang_slide` — 准静态悬崖边缘伸出倾覆测试**
    *   **指标**：`tip_overhang_pct`、`expected_com_overhang_pct`。
    *   **检出问题**：水平质心偏移导致相对于几何中心（对称底座约 `~50%`）提前或延迟倾覆。
    *   **工程判断**：球体和滚轮会很早从曲面边缘滚落（约 `~10%` 伸出）；对于球体，请直接检查 `asset_info.com_local_m`。
8.  **`8_twin_self_stack_and_nudge` — 双体自堆叠与桌面轻推稳定性**
    *   **指标**：`stacked_stably_static`、`retained_after_table_nudge`、`vertical_separation_ratio_z_over_sz`。
    *   **检出问题**：平顶物体顶面碰撞凸包凹凸不平（`coacd` 伪影），或顶部盖子碰撞体缺失导致上方副本陷入下方副本内部（`vertical_separation_ratio_z_over_sz < 0.95`）。
    *   **工程判断**：仅平顶物体（方块、封闭平顶盒、杯垫）应当能够自堆叠；球体、樱桃、敞口容器和食物夹自然会滑落或嵌套滑开（`INFO`）。
9.  **`9_pendulum_impact_and_sites` — 体积/Froude 尺度弹道撞击与 `<site>` 审计**
    *   **指标**：`striker_mass_g`、`striker_speed_m_s`、`peak_object_vx_m_s`、`inelastic_ref_vx_m_s`、`post_impact_slide_cm`、`num_sites`、`sites`、`issues`。
    *   **检出问题**：`10×` 质量/惯量异常值（`peak_object_vx_m_s` 严重偏离 `inelastic_ref_vx_m_s`）、`<site>` 被误放在碰撞 `group="3"` 而非 `group="4"`，或 site 埋藏于地面以下。
10. **`10_high_speed_thin_slab_drop` — 高速（`6× max_dim`）跌落至薄板（`20% min_dim`）**
    *   **指标**：`drop_height_cm`、`slab_thickness_mm`、`tunneled_through_thin_slab`、`max_penetration_mm`、`resting_penetration_mm`、`rebound_height_cm`、`bounce_ratio`。
    *   **检出问题**：高速 CCD 穿透薄桌面（`tunneled_through_thin_slab == True`，例如细长臂杆被拆成了纸片般的薄凸包）、静止沉陷（`resting_penetration_mm > 2.5 mm`）或欠阻尼弹跳（`bounce_ratio > 0.35`）。

--------------------------------------------------------------------------------

## 5. 修复与前后对比交付物工作流

当需要**修复**资产（而非仅做检测）时：

1.  **执行初始诊断与真实世界规格尽职核查**：
    *   对照 7 项静态标准（§3）检查 `model.xml`，主动检索并交叉核验物体的真实尺寸、单件净重（警惕多件装、非均质套装与运输重量陷阱）以及材料密度（$\rho_{\text{eff}}$）。
    *   运行 `audit_scenarios.py`（按 §1 选择 `--scenarios=all` 或符合提示词的子集）建立 **Before（修复前）** 基线。
2.  **按需修复与重新分解**：
    *   按照 [`rules/mujoco_asset_standards.md`][asset-standards]（§1–§8）与上文 §3 的 7 项检查清单实施修复。
    *   **确保碰撞几何体服务于资产功能（§3.2）**：
        *   **优先手工凸包与解析图元**：对真正的规则几何部件使用解析图元（`sphere`、`capsule`、`cylinder`、`box`），并手动将模压外壳、开口支架/夹子/手柄以及轴对称/阶梯状容器拆分为简洁的、原生制作的 $\le 64$ 顶点凸包（`bmu.export_convex_hull_col`，或在 `trimesh` 中按语义切分子部件并在切面处保留共享边界环），使功能性空腔、支撑面与通孔保持畅通且不产生碎片化薄片。
        *   **手工拆分过于复杂时回退至 `coacd`**：如果资产几何形态过于复杂或呈有机曲面难以手工拆分，切勿用生硬的方块近似曲面轮廓——请回退至 `coacd`（`uv run --with coacd --with trimesh python3 ...`）并调优其参数（`threshold`、`max_convex_hull`、`preprocess_mode` 及 `<mesh maxhullvert="64"/>`），检查逐凸包彩色编码渲染图以确认未封堵空腔或过度切碎封闭外壳，并在编译后的 64 顶点凸包间按体积加权分配质量，使每个均质连杆满足 `hull_density_cv ≈ 0.0`。
    *   如果物体带有耦合被动机构（且提示词未要求 Fast 或 Rigid-Only 模式），在 `<asset_name>/` 中保留直接关节基线版本，并按 [`rules/mujoco_asset_standards.md`][asset-standards] §7.2 创建 `<asset_name>_mechanical/`。
3.  **修复后验证**：
    *   通过 `uv run` 在修复后的 `model.xml` 上重新运行 [`scripts/audit_scenarios.py`](scripts/audit_scenarios.py)（以及通过 `uv run` 执行的任何自定义 `MjSpec` 机构验证实验），确认所有物理缺陷均已消除。
4.  **渲染可视化交付物（匹配提示词模式）**：
    *   **修复前后对比图（`--before_xml` 内置辅助功能）**：直接向 `audit_scenarios.py` 传入 `--before_xml=/path/to/before/model.xml`、`--comparison_out=<ArtifactDir>/remediated/<asset>_before_vs_after.png` 以及（若有）`--real_img_path=/path/to/reference_photo.png`（或通过 `uv run` 从 `"$SKILL_DIR/scripts"` 导入 `audit_scenarios` 并调用 `audit_scenarios.render_before_vs_after_sheet(before_xml, after_xml, out_png, real_img_path=...)`），自动渲染一张无裁切、取景经校验的 3 行 × 6 列对比图，依次展示：**（第 1 行）真实资产照片 + 视觉模型（`group="2"`）**、**（第 2 行）修复前碰撞凸包（`group="3"`，逐凸包不同颜色 + `3/4` 叠加图）**，以及**（第 3 行）修复后碰撞凸包（`group="3"`，逐凸包不同颜色 + `3/4` 叠加图）**。务必用 `read_file` 目视检查输出的 PNG，确认零相机裁切且零视觉网格穿出！
    *   **可选 360° Filament PBR 旋转展示视频（`showcase_shot`）**：在执行深度审计/修复或新资产展示（且未被 Fast/Rigid-Only 提示词跳过）时，运行 [`mujoco-showcase-shot/SKILL.md`](../mujoco-showcase-shot/SKILL.md)。

[asset-standards]: ../../rules/mujoco_asset_standards.md
