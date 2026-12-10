---
name: blender-creation
description: >-
  使用无头 Blender（bpy、bmesh、blender_mesh_utils、asset_build_utils）、凸包碰撞合成、10 场景物理审计与 Studio 预览，从零构建经过物理标定、带关节且具备 PBR 纹理的 3D MuJoCo 资产（MJCF model.xml、.mjz、mjSpec）。仅在被要求根据 URL、图片或文字描述创建、建模或构建 3D MuJoCo 物体，或明确提及 blender-creation 时使用。不适用于非 MuJoCo 的 Blender/Cycles/CAD 建模任务。
metadata:
  publisher: google
---

# 在 Blender 中从零构建 3D MuJoCo 资产（`bpy` / `bmesh` + PBR）

> [!IMPORTANT]
>
> **与 [`rules/mujoco_asset_standards.md`][asset-standards] 配套使用**：请先阅读 [`rules/mujoco_asset_standards.md`][asset-standards]，了解强制性的 MuJoCo 坐标系（`UP_POSZ_FORWARD_POSX_RIGHT_NEGY`）、SI 单位规范、分组隔离（`group="2"` 视觉、`group="3"` 碰撞、`group="4"` 站点）以及物理/审计要求。本指南详细说明如何使用无头 Blender（`PYTHONDONTWRITEBYTECODE=1 "$BLENDER_BIN" -b -P ...`）、[`scripts/blender_mesh_utils.py`](scripts/blender_mesh_utils.py)（`bmu`）、[`scripts/asset_build_utils.py`](scripts/asset_build_utils.py)（`abu`）、[`mujoco-audit/SKILL.md`](../mujoco-audit/SKILL.md)、[`mujoco-showcase-shot/SKILL.md`](../mujoco-showcase-shot/SKILL.md)（[`render_showcase_shot.py`](../mujoco-showcase-shot/scripts/render_showcase_shot.py)）和 [`mujoco-studio-sidecar/SKILL.md`](../mujoco-studio-sidecar/SKILL.md)，从零完成新资产的调研、测量、建模、雕刻、UV 展开、纹理绘制、烘焙、导出、校验与交互式预览，使其在 **MuJoCo 的 Filament PBR 渲染器**与 **MuJoCo Studio** 中具有精准的外观、物理行为与检查体验。

---

## 1. 入口流程、子代理编排、本地 Blender 配置与参考资料采集

### 1.0 调用方式、默认配置与子代理编排

用户会通过自然语言附带商品 URL、参考图片或文字规格来调用本技能：

> *“为这款厨房夹构建一个 3D MuJoCo 资产：`<url>`”*
> *“按照 blender-creation 对 `<image/link>` 中的物体建模”*

**默认行为与可选覆盖项**：
默认情况下，本技能执行完整的端到端流水线：自动识别关节活动结构、中间阶段诊断渲染、10 场景动态物理仿真审计（§7.3）以及 360° Filament 旋转展示视频（§7.4）。用户也可以用自然语言或列表指定覆盖项：
- **`Fast` / `No Turntable`**：跳过第 7.4 步的展示视频渲染（节省渲染时间）。
- **`Rigid-Only`**：强制 `0` 个关节，将物体构建为单个刚体。
- **`Skip Physics Audit` / `Fast Audit`**：跳过第 7.3 步的 10 场景动态物理仿真套件（仅依赖第 7.1 步的静态规范与碰撞对齐检查）。

1. **如果你处于顶层 / 父会话**：
   - 通过 `invoke_subagent` 派生一个 `self` 子代理（`Model: "inherit"`）来构建并验证资产，向其传递所有用户指定的指令、URL、覆盖选项、`Parent Conversation ID: <parent_conv_id>` 以及目标资产输出父目录，并指示该子代理阅读本 `blender-creation` 技能、[`rules/mujoco_asset_standards.md`][asset-standards]、[`mujoco-audit/SKILL.md`](../mujoco-audit/SKILL.md) 与 [`mujoco-showcase-shot/SKILL.md`](../mujoco-showcase-shot/SKILL.md)。**切勿**指示子代理将临时/采集文件写入父会话的 `brain/<parent_conv_id>/` 目录（macOS Seatbelt 沙箱会以 `PermissionError` 阻止跨会话访问 `brain/`）；让子代理使用其自身的 `<ArtifactDir>/scratch/`，并在完成后返回最终资产与预览路径。
   - **当子代理完成后**：在顶层会话中遵循 **第 7.6 步**（[`mujoco-studio-sidecar/SKILL.md`](../mujoco-studio-sidecar/SKILL.md)），启动（或复用）指向成品资产目录（`--workspace_dir=<asset_dir>`）的 MuJoCo Studio Web sidecar 守护进程（`studiod.py`），并验证 `/_studio/status`（`"ok": true`、`"daemon_connected": true`）。务必在顶层会话而非构建子代理内部启动 `studiod.py`，以免子代理退出时后台守护进程被回收。在你的最终回复中，首先展示成品资产路径、模型摘要（尺寸、质量、关节、视觉/碰撞构成、审计状态）、并排对比图以及旋转展示视频（除非通过 `Fast (No Turntable)` 跳过；在 1 行图注中简要说明视频先呈现 360° 带纹理视觉旋转，再呈现半透明物理碰撞凸包检查），并**将 `[MuJoCo Studio](sidecar://robotics/mujoco_studio/)`（若 Node sidecar 代理未激活，则同时附上 `$SESSION_FILE` 中的 `http://127.0.0.1:<http_port>/`）放在回复最末尾的最后一项**，确保交互式 sidecar 入口卡片不会在回复顶部被忽略。

2. **如果你已经是派生的主构建子代理**：
   - **切勿**再派生嵌套的构建子代理——直接执行 **第 1.1 节至第 7.5 节**（如果商品 URL 需要客户端 JS 渲染，在第 1.1 步期间仍可调用只读的 `browser` 子代理）。将所有临时/采集文件保存在**本子代理自身的** `<ArtifactDir>/scratch/` 中，确保沙箱内的 `run_command` 步骤拥有本地读写权限且不会触发 `PermissionError`。**不要**在子代理内运行 **第 7.6 步**（`studiod.py`）；而是将成品 `<asset_dir>` 路径、模型摘要、对比图与旋转视频路径返回给父会话，由父会话启动 `studiod.py` 并呈现 Studio 链接。
   - **确保本地已安装 `uv` 与无头 Blender（`4.2+`）（macOS 与 Linux）**：
     ```bash
     uv --version
     if [ -x "/Applications/Blender.app/Contents/MacOS/Blender" ]; then
       BLENDER_BIN="/Applications/Blender.app/Contents/MacOS/Blender"
     else
       BLENDER_BIN="blender"
     fi
     "$BLENDER_BIN" --version || (sudo apt-get update && sudo apt-get install -y blender)
     ```
     使用 `PYTHONDONTWRITEBYTECODE=1 "$BLENDER_BIN" -b -P <ArtifactDir>/scratch/build_asset.py` 运行 Blender 脚本，并在 Blender 脚本内将 `<PLUGIN_DIR>/skills/blender-creation/scripts` 加入 `sys.path` 以便 `import blender_mesh_utils as bmu`。
   - **MuJoCo 编译、Filament 展示渲染与参考采集（`uv run`）**：
     ```bash
     uv run --with mujoco --with numpy --with scipy --with trimesh --with Pillow \
       python3 <ArtifactDir>/scratch/script.py
     ```
     在你的临时脚本中，将插件脚本目录（`<PLUGIN_DIR>/skills/blender-creation/scripts`、`<PLUGIN_DIR>/skills/mujoco-audit/scripts` 与 `<PLUGIN_DIR>/skills/mujoco-showcase-shot/scripts`）加入 `sys.path`，以导入 `asset_build_utils as abu`、`audit_scenarios` 和 `render_showcase_shot`。
   - **范围与工作区整洁规范**：
     - 默认运行 `audit_scenarios` 的 10 场景物理跌落/倾倒/抓取仿真（**第 7.3 步**），验证全部场景通过（若有检查失败，按 [`mujoco-audit/SKILL.md`](../mujoco-audit/SKILL.md) 进行修复）。仅当用户显式指定 `Skip Physics Audit` 或 `Fast Audit` 时才跳过动态仿真。除非明确要求，不要额外生成第二份 `<asset_name>_mechanical/` 资产包。务必验证静态 `MjModel` 干净编译、零背面法线（`abu.render_blender_diagnostic_sheet`）、碰撞对齐（`audit_scenarios.compute_collision_alignment_summary`）、运动学关节姿态（`Articulations: Auto`）以及所有动态物理跌落/倾倒/静止场景。
     - 将所有临时脚本、下载的参考照片、中间网格、诊断 `.jpg`/`.png` 拼图、`.blend` 文件、虚拟环境（`.venv`）及缓存保留在 `<ArtifactDir>/scratch/`、`~/.venvs/` 和 `~/.cache/mujoco_pbr_cache` 中。仅将最终资产交付物（`model.xml`、`meshes/*.obj`、`textures/*.png`）写入目标资产目录，绝不向资产目录写入 `.pyc` / `__pycache__`、`.venv` 或 `studiod` 脚手架/运行时文件。
   - 严格遵循覆盖选项：`Articulations: Rigid-Only` -> `0` 个关节；`Depth: Fast (No Turntable)` -> 跳过第 7.4 步；`Skip Physics Audit` / `Fast Audit` -> 跳过第 7.3 步。

### 1.1 参考采集、接触表/细节图拼板与形态简报

1. **商品 URL 与参考采集（图像读取 `<= 8` 次）**：
   - 绝不要仅凭 URL 路径 slug 猜测商品身份、品类或尺寸（例如 `/Walnut-Elegant-Design-Coffee-Products/dp/...` 可能是被截断的 SEO slug，而非一张咖啡桌）。
   - **当提供商品 URL 时**：
     1. 调用只读 `browser` 子代理代用户访问 `<product_url>`，像人类设计师一样检视实时渲染后的页面：
        - 提取经核实的商品标题、材质、结构机制说明以及尺寸规格（以 `mm` 计的 `L × W × H` 和以 `kg` 计的裸机质量，并交叉核对零售页的 `Item Weight` 与含包装运输重量）。
        - 识别高清商品图库/轮播图 URL。
     2. **若访问被交互式 CAPTCHA 或安全验证拦截**：立即停止，切勿尝试绕过验证，直接向用户索取商品尺寸、规格或参考照片。
     3. 将收集到的高清图库图片下载到 `<ArtifactDir>/scratch/intake/ref_*.jpg`（例如使用 `curl` 或极简内联下载脚本）。
   - **当未提供 URL（纯文本需求）时**：通过 `search_web` 查阅裸机 `L x W x H`（`mm`）和质量（`kg`）（若 `search_web` 仅返回无摘要的裸重定向链接，则调用 `browser` 子代理），并结合尺寸与材料密度交叉核对零售 `Item Weight`。
   - **合成拼图（图像读取 `<= 8` 次）**：绝不要对几十张单帧图片逐一调用 `read_file`。通过 `abu.build_ref_contact_and_detail_sheets` 将下载的 `ref_*.jpg` 照片与局部特征裁剪拼接为 `ref_contact_sheet` 和 `ref_details_grid`，再用 `read_file` 审阅这两张合成图。
2. **直接从参考图裁剪区域采样光度 RGB 分位数（`rgb_sample_boxes`）**：
   - **切勿**根据口头品类词（如 *“red plastic”*、*“black rubber”*、*“green plush”*）凭空编造 `RGB` 数值。向 `abu.build_ref_contact_and_detail_sheets` 传入 `rgb_sample_boxes=[('main_shell', ref_path, (x0, y0, x1, y1)), ...]`，直接从均匀的内部表面块（避开高光过曝点和投射阴影）测量 `[p25, p50, p75]` sRGB 三元组。
3. **撰写 `<= 25` 行的形态简报与命名参数块 `P`（`<= 40` 个命名尺寸）**：
   - 在编写 Blender `bmesh` 代码之前，先撰写简明的**形态简报（Form Brief）**并定义命名参数字典 `P = dict(...)`（不超过 40 个带单位 `mm` / `m`、`deg` 及来源注释的命名尺寸），而不要硬编码数百个魔数坐标元组：
     - **主要具名表面及其衔接方式**：侧面轮廓折面/倾角、俯视收窄梯度、顶部拱面截面、部件间的负空间/透光缝隙，以及齐平与阶梯衔接关系。
     - **左右（`+Y` 对比 `-Y`）与前后（`+X` 对比 `-X`）不对称性**：明确记录拨杆、卡扣、按钮、标签或接口分别位于哪一侧。
     - **材质分区与分模线**：例如双色注塑包胶中刚性 ABS 构成内芯与外露齐平边框、哑光 TPE 构成外层握持蒙皮，或下凹品牌铭牌槽。
     - **机构与行程**：活动子部件（铰链盖、滑块、夹片、刀片、按键、旋钮）的真实物理枢轴/轴向及行程（单位 `m` 或 `rad`）。

---

## 2. 工具参考与目标渲染器规则

### 2.1 辅助 API 速查（`blender_mesh_utils`、`asset_build_utils`、`render_showcase_shot`）

- **`blender_mesh_utils as bmu`** *（在无头 Blender `"$BLENDER_BIN" -b -P` 内使用，位于 [`scripts/blender_mesh_utils.py`](scripts/blender_mesh_utils.py)）*：
  - `bmu.clear_scene() -> None`
  - `bmu.assign_pbr_material(objects, name=None, *, base_color=None, base_color_srgb=(200, 200, 200), roughness=0.4, metallic=0.0, normal_bump_mm=0.0, bump_height_mm=0.0, bump_scale=250.0) -> bpy.types.Material`
  - `bmu.skin_skeleton(name, nodes_xyzr, edges=None, *, subsurf_levels=2) -> obj`
  - `bmu.metaball_sdf(name, elements, *, resolution=0.002) -> obj`
  - `bmu.swept_tube(name, points_xyzr, *, bevel_resolution=6) -> obj`
  - `bmu.voxel_smooth_union(name, objects, *, voxel_size=0.0015, smooth_iterations=6) -> obj`
  - `bmu.apply_boolean_cutter(target_obj, cutter_obj, *, operation='DIFFERENCE', solver='MANIFOLD') -> obj`
  - `bmu.smart_seam_unwrap(target_obj, *, angle_limit_deg=66.0, margin=0.005) -> obj`
  - `bmu.smart_uv_project(objects, *, angle_limit_deg=66.0, island_margin=0.01, margin=None) -> list[obj]`
  - `bmu.pack_shared_uv_atlas(objs, *, margin=0.005, rotate=True, align_minimal_bbox=True, match_3d_area=True) -> None`
  - `bmu.finalize_and_export_obj(target_obj, out_obj_path, *, crease_deg=None, world_pos=None, body_pos=None, ensure_uvs=True) -> {'verts', 'quads', 'tris', 'earclipped_ngons'}`
  - `bmu.export_convex_hull_col(source_obj_or_points, out_obj_path, *, clip_bounds_world_m=None, clip_bounds_m=None, max_verts=64, name=None, world_pos=(0,0,0), body_pos=None) -> col_obj`
  - `bmu.bake_pbr_maps(out_dir, *, material_groups=None, resolution=1024, samples=8) -> {key: {'basecolor', 'roughness', 'metallic', 'normal'}}`
- **`asset_build_utils as abu`** *（在 `uv run` 脚本内使用，位于 [`scripts/asset_build_utils.py`](scripts/asset_build_utils.py)）*：
  - `abu.build_ref_contact_and_detail_sheets(ref_paths, detail_crops, out_contact_png, out_details_png, *, raw_crops_dir=None, rgb_sample_boxes=None, cols=3, cell_size=440, include_shadow_lift=False) -> dict`
  - `abu.fetch_ambientcg_maps(asset_id, *, cache_dir=None, resolution='1K') -> {'color', 'roughness', 'normal_gl', 'metallic', 'ao', 'opacity', ...}`
  - `abu.rasterize_uv_world_fields(obj_paths, canvas_size=1024, *, part_offsets=None) -> dict`
  - `abu.dilate_uv_gutters(arr, valid_mask, *, max_dist_px=12) -> np.ndarray`
  - `abu.triplanar_project_map(map_2d, xyz, world_normal, *, texels_per_meter=4000.0, sharpness=4.0) -> np.ndarray`
  - `abu.height_to_normal_rgb(height_map, strength=3.5, *, smooth_sigma=0.0, valid_mask=None) -> (H,W,3) uint8`
  - `abu.normal_rgb_from_3d_height_fn(height_fn, uv_world_fields, *, step_mm=0.15, strength=1.0) -> (H,W,3) uint8`
  - `abu.fbm_noise_3d(xyz, *, base_freq=25.0, wavelength_mm=None, octaves=4, persistence=0.5, seed=42) -> (...,) float32`
  - `abu.compute_volume_weighted_hull_masses(mesh_dir, col_names, total_mass_kg, *, density_weights=None) -> {col_name: mass_kg}`
  - `abu.render_blender_diagnostic_sheet(blend_path, out_png, *, xml_path=None, part_pivots=None, panel_size=420) -> {'out_png', 'has_backfaces', 'backface_pixels_per_view'}`
  - `abu.build_variant_bundles(base_asset_dir, parent_assets_dir, base_name, variants, render_variant_textures_fn) -> list[str]`
- **`render_showcase_shot`** *（在 `uv run` 脚本内使用，位于 [`../mujoco-showcase-shot/scripts/render_showcase_shot.py`](../mujoco-showcase-shot/scripts/render_showcase_shot.py)）*：
  - `render_side_by_side_comparison(asset_path, ref_specs, out_png, *, detail_crops_out_png=None, six_view_out_png=None, six_view_panel_size=420, six_view_qpos=None, fovy=35.0, white_bg=True, clay_only=False) -> {'comparison_png', 'detail_crops_png', 'six_view_png'}`
  - `render_filament_still(asset_path, views, *, width=800, height=800, fovy=None, white_bg=False, show_plinth=False) -> list[np.ndarray]`
  - `render_6view_inspection_sheet(asset_path, out_png, *, panel_size=420, qpos=None) -> out_png`
  - `render_wireframe_and_uv_sheet(asset_path, out_png, *, panel_size=440) -> out_png`
  - `render_showcase_shot_video(asset_path, output_mp4, width=960, height=720, fps=30, duration=8.0, articulation_cycles=2.0) -> dict`

---

### 2.2 目标渲染器：针对 MuJoCo Filament 优化（而非独立 Cycles）

1. **尽早进入 MuJoCo Filament 并执行中间诊断渲染**：
   - **切勿**盲目做完整个资产才在最后渲染一次。在 Blender 中搭建好主体 3D 几何体（保存 `<ArtifactDir>/scratch/<asset_name>.blend` 并导出 `.obj` 网格）后，立即执行**中间诊断渲染**：
     - 调用 `abu.render_blender_diagnostic_sheet(blend_path, out_png=..., xml_path=...)` 检查六视图素模/线框着色、背面朝向（`has_backfaces == False`）及关节枢轴位置。
     - 调用 `render_showcase_shot.render_side_by_side_comparison(..., clay_only=True)`，在花时间做纹理和贴花之前，先以匹配机位将未贴图的 3D 造型直接与参考照片对比。
2. **MuJoCo Filament 法线处理（`model_resources.cc`）——平滑曲面与锐利折边**：
   - 在 MuJoCo 的 Filament 后端（`FillMeshBuffer`）中，若三角形的几何面法线 `face_normal` 与导出的顶点法线 `mesh_normal` 夹角超过 $\sim 36.87^\circ$（$\cos\theta < 0.8$），Filament 会回退使用平面 `face_normal`（`UseFaceNormal`）。
   - **对于平滑曲面、圆角与穹顶**：
     1. 在设置平滑着色或导出 `.obj` 之前，务必对每个封闭网格调用 `bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])`。
     2. 对平滑曲面/倒角面设置 `f.smooth = True`，并将相邻倒角/圆角分段夹角控制在 $\le 15^\circ\text{–}22^\circ$，确保 `dot(face_normal, vertex_normal) > 0.8`。
   - **对于锐利的工业设计折线、倒棱与多面体零件**：
     1. **切勿**在尖锐棱线、平顶棱柱折面或明显倒角斜面上盲目启用 `f.smooth = True`。
     2. 使用 `bmu.finalize_and_export_obj(obj, out_obj_path, crease_deg=35.0, body_pos=...)`（会将超过 `crease_deg` 的折边标记为锐边并应用 `WEIGHTED_NORMAL(keep_sharp=True)`），或让平折面保持 `f.smooth = False`，以便 Filament 保留锐利的高光过渡。

---

## 3. 纯 Blender 几何建模、模块化 `bmu` 构建器与拓扑规范

### 3.1 几何建模自由度与模块化 `blender_mesh_utils`（`bmu`）构建器

你可以在 Python（`bpy` / `bmesh` / `mathutils` / 修改器）中自由发挥，并结合 [`scripts/blender_mesh_utils.py`](scripts/blender_mesh_utils.py)（`bmu`）中的零魔数构建器，忠实还原每个部件的几何形态：

- **截面放样、挤出、倒角与布尔分壳（`bmesh` + `bmu.apply_boolean_cutter`）**：
  - 对于带折面或流线型曲面的工业外壳（例如带有肩部倒角、俯视收窄及双色弹性体/ABS 包胶分模线的人体工学工具壳体），使用命名参数字典 `P` 驱动各截面轮廓。
  - 使用 `bmu.apply_boolean_cutter(target_obj, cutter_obj, operation='DIFFERENCE' | 'INTERSECT' | 'UNION')`（安全调用 Blender 的 `MANIFOLD` 布尔求解器，并内置焊接 `EXACT` 自动回退）在共享外轮廓上雕刻凹槽、沟槽、执行器槽口以及齐平的双色材质分壳。
- **声明式有机形态与管状构建器（`bmu`）**：
  - `bmu.skin_skeleton(name, nodes_xyzr, edges=None, *, subsurf_levels=2)`：由 `(x, y, z, r)` 或 `(x, y, z, (rx, ry))` 骨架图生成分叉有机肢体、框架或手柄。
  - `bmu.metaball_sdf(name, elements, *, resolution=0.002)`：解析式隐式 SDF 融合（`BALL`、`CAPSULE`、`ELLIPSOID`、`CUBE`，可用 `use_negative=True` 雕出人体工学拇指凹坑或空腔）。
  - `bmu.swept_tube(name, points_xyzr, *, bevel_resolution=6)`：支持逐点半径和端盖的 3D `NURBS` 管件、线缆、绑带、线环或弯杆。
  - `bmu.voxel_smooth_union(name, objects, *, voxel_size=0.0015, smooth_iterations=6)`：对相交子部件生成水密体素重网格圆角融合。

### 3.2 运动学根刚体选择与按连杆/材质角色拆分网格

1. **运动学根 `<body>` 选择**：
   - 选择正常使用时的**主要静止基座或主要握持壳体**作为**根 `<body>`**，将相对该壳体运动的部件设为子 `<body>` 元素。
2. **按关节连杆与材质角色拆分为独立网格**：
   - 在 `meshes/` 中为每个带关节的 `<body>`（连杆）以及单个刚体内的每种独立 `<material>` 导出各自的 `.obj` 文件。

### 3.3 合理的面数预算与 `bmesh` 拓扑规范

- **面数预算**：
  - 简单平面/倒角部件：$100\text{–}1,500\text{ tris}$。
  - 带圆角、倒角与开孔的流线型外壳：$1,500\text{–}6,500\text{ tris}$。
  - 完整多部件道具/器具：全部视觉网格总计 **$5,000\text{–}20,000\text{ tris}$**。
- **`bmesh` 拓扑规范**：
  1. **雕刻局部边缘特征前先细分直边**，并添加内圈边环（inner rim loop），使切口干净地局限在外唇边范围内。
  2. **在调用 `bmesh.ops.triangle_fill` 之前，确保平面孔洞边环严格位于外轮廓内部（净距 $\ge 2\text{ mm}$）**。
  3. **防止叠层部件间共面 Z-fighting**：相邻叠层表面保持 $\ge 0.2\text{ mm}$ 间距，或在内层挖出容纳凹槽。
  4. **统一公制边缘偏移**：在细长零件上沿 $X$ 和 $Y$ 方向按恒定公制距离 $d$（米）内缩周界倒角，不要按径向比例缩放；也不要把上下端环捏合成零厚度的刀刃赤道。
  5. **水密厚度 + 薄视觉网格设置 `inertia="shell"`**：将薄铭牌、标签、刀片和镜片挤出至 $\ge 1.5\text{–}3\text{ mm}$ 的水密厚度，并声明 `<mesh name="..._vis" file="..._vis.obj" inertia="shell"/>`，防止 `mjCMesh::Compile` 报 `mesh volume is too small` 错误。

---

## 4. 标准 MuJoCo 坐标系、相机视角与 `model.xml`

1. **世界坐标系（`UP_POSZ_FORWARD_POSX_RIGHT_NEGY`，`1 unit = 1.0 m`）**：
   - **`+Z`** 向上（静止底面位于 $z = 0.000\text{ m}$），**`+X`** 向前，**`-X`** 向后，**`+Y`** 向左，**`-Y`** 向右。
   - 从 **`+X` 正面**朝 `-X` 观察时，观察者左侧为 **`-Y`**，右侧为 **`+Y`**。从 **`-Y` 右侧**朝 `+Y` 观察时，观察者左侧为 **`-X`**，右侧为 **`+X`**。
2. **MuJoCo `mjvCamera` 方位角与俯仰角约定**：
   - **`azimuth = 180°`**：正视 **`Front (+X)`** | **`azimuth = 0°`**：正视 **`Back (-X)`** | **`azimuth = 90°`**：正视 **`Right (-Y)`** | **`azimuth = 270°`**：正视 **`Left (+Y)`**。
   - **`elevation < 0°`**：相机位于上方俯视（`-25°..-45°` = 桌面 3/4 视角；`-88°` = 顶视 `Top (+Z)` 视角）。
3. **带关节子刚体与无损单位轴导出（`bmu.finalize_and_export_obj`）**：
   - 在 `.blend` 中将所有场景对象保持在装配后的世界位姿，导出时向 `bmu.finalize_and_export_obj(obj, out_obj_path, crease_deg=..., body_pos=(px, py, pz))` 传入 `body_pos=(px, py, pz)`，使其以 `forward_axis='Y', up_axis='Z', export_materials=False` 将 `.obj` 顶点围绕每个子刚体的局部关节原点 `(0, 0, 0)` 导出，且不篡改 `.blend` 中的实时位置。
4. **标准 `model.xml` 骨架**（`<asset_name>/model.xml`，不包含 `scene.xml`、`<option/>` 或根 `<freejoint/>`；视觉几何体位于 `group="2"` 且 `mass="0" density="0"`；物理质量赋予 `group="3"` 碰撞体）：

```xml
<mujoco model="asset_name">
  <compiler angle="radian" meshdir="meshes" texturedir="textures" autolimits="true"/>

  <default>
    <default class="visual">
      <geom group="2" type="mesh" contype="0" conaffinity="0" density="0" mass="0"/>
    </default>
    <default class="collision">
      <geom group="3" type="mesh" contype="1" conaffinity="1" condim="4"
            friction="0.7 0.02 0.005" solref="0.004 1" margin="0"
            rgba="0.25 0.75 0.45 0.45"/>
    </default>
  </default>

  <asset>
    <texture name="body_basecolor" type="2d" file="body_basecolor.png" colorspace="sRGB"/>
    <texture name="body_roughness" type="2d" file="body_roughness.png" colorspace="linear"/>
    <texture name="body_normal" type="2d" file="body_normal.png" colorspace="linear"/>
    <texture name="body_metallic" type="2d" file="body_metallic.png" colorspace="linear"/>

    <!-- Set scalar roughness="1.0" (and metallic="1.0") when wiring texture layers -->
    <material name="body_mat" rgba="1 1 1 1" metallic="1.0" roughness="1.0">
      <layer texture="body_basecolor" role="rgb"/>
      <layer texture="body_roughness" role="roughness"/>
      <layer texture="body_normal" role="normal"/>
      <layer texture="body_metallic" role="metallic"/>
    </material>

    <mesh name="body_vis" file="body_vis.obj" inertia="shell"/>
    <mesh name="body_hull_0_col" file="body_hull_0_col.obj" maxhullvert="64"/>
  </asset>

  <worldbody>
    <body name="asset_name" pos="0 0 0" quat="1 0 0 0">
      <geom name="body_vis" class="visual" mesh="body_vis" material="body_mat"/>
      <geom name="body_hull_0_col" class="collision" mesh="body_hull_0_col" mass="0.250"/>
    </body>
  </worldbody>
</mujoco>
```

---

## 5. PBR 纹理、程序化法线贴图与 Cycles 烘焙

### 5.1 Cycles PBR 烘焙（`bmu.assign_pbr_material` + `bmu.bake_pbr_maps`）与 3D UV-世界场合成

1. **在 Blender 中烘焙程序化材质（`bmu.assign_pbr_material` + `bmu.bake_pbr_maps`）**：
   - 指定程序化 PBR 材质（使用 `bmu.assign_pbr_material` 或自定义 Blender `ShaderNodeTexNoise`/`ShaderNodeBump` 节点树），并通过 `bmu.bake_pbr_maps` 烘焙 4 通道 PBR 贴图（`basecolor`、`roughness`、`metallic`、`normal`）：
   ```python
   bmu.assign_pbr_material(
       ["housing_vis"], base_color_srgb=(200, 28, 34), roughness=0.32, bump_height_mm=0.08
   )
   bmu.bake_pbr_maps(f"{asset_dir}/textures", resolution=1024, samples=8)
   ```
2. **获取真实 CC0 PBR 扫描贴图（`abu.fetch_ambientcg_maps`）与 3D UV-世界场合成（`abu.rasterize_uv_world_fields`）**：
   - 使用 `abu.fetch_ambientcg_maps(asset_id, resolution='1K')` 拉取真实 CC0 PBR 纹理贴图（缓存于 `~/.cache/mujoco_pbr_cache`）。
   - 在 `uv run` 中如需跨越 UV 岛生成无缝 3D 程序化法线贴图或三平面投影，先通过 `fields = abu.rasterize_uv_world_fields(obj_path, canvas_size=1024)` 光栅化导出的 `.obj` UV 布局，再使用 `abu.normal_rgb_from_3d_height_fn(height_fn, fields)` 或 `abu.height_to_normal_rgb(..., valid_mask=fields['valid_mask'])` 合成切线空间法线贴图。
   - **Filament 标量与纹理相乘规则**：连接粗糙度/金属度贴图图层时，务必在 `<material>` 上设置 `roughness="1.0"`（以及 `metallic="1.0"`），使 `<layer role="roughness"/>` 和 `<layer role="metallic"/>` 表达真实物理值，而不会发生二次相乘。
3. **程序化图例/文字贴图的外法线平面 UV 规则（`PIL.ImageDraw`）**：
   - 在 `bmesh` 中手动投影平面 UV 时，利用面的外法线 $\vec{n}$ 将 $u$ 轴对齐观察者的局部向右切线 $\hat{t}_{\text{right}} = \text{normalize}(\vec{n} \times \hat{z})$，确保相对的两个面（`+Y` 与 `-Y`、`+X` 与 `-X`）绝不会出现水平镜像翻转。

---

## 6. 碰撞凸包与质量/惯量（`bmu.export_convex_hull_col` 与 `coacd` 回退）

1. **碰撞几何体必须契合资产的功能用途**：
   - `group="3"` 碰撞表征必须忠实保留资产的功能可供性（affordances）：
     - **开放空腔与容器**（马克杯、碗、储物箱、托盘、抽屉）必须保持内部畅通无阻，以便更小的物体可以落入或放入其中。
     - **通孔与抓握环**（剪刀指环、壶铃/杯子手柄、扳机护圈）必须保持镂空，以便手指或挂钩穿过。
     - **稳定支撑底面与滚动轮廓**：平底支脚必须紧贴 $z = 0.000\text{ m}$ 放置，不得在多面体刻面上晃动；圆柱/球形滚动表面必须保持光滑同心。
     - **关节活动间隙**：父子连杆上的碰撞体在整个关节行程内不得发生自碰撞或卡死。
     - **无间隙轮廓覆盖（禁止针刺穿透）**：每一处视觉表面背后都必须有碰撞几何体支撑，确保没有任何射线/细针能穿透视觉网格（`group="2"`）却未与碰撞体（`group="3"`）相交。
2. **优先手工构建凸包（`bmu.export_convex_hull_col`）与解析基础体**：
   - **当确切部件边界与功能切分已知时，代理应优先在 Blender 脚本中手工创建凸包与解析基础体**：
     - 切勿用方正生硬的 `<geom type="box"/>` 基础体去近似圆润外壳或曲面部件。使用 `bmu.export_convex_hull_col(source_obj_or_points, out_obj_path, clip_bounds_world_m=(cmin, cmax), max_verts=64, body_pos=...)` 直接从视觉网格执行平面裁剪（`bmesh.ops.bisect_plane`）、降采样（`<= 64` 顶点）、三维封闭体积校验并导出紧密贴合的凸包（`maxhullvert="64"`）。
     - **在接缝处重叠相邻切片与环形分段**：跨多个 `clip_bounds_world_m` 包围盒切分零件，或围绕空腔/环孔排布壁面/环形基础体时，让相邻边界/分段重叠 `1–2 mm`（或在降采样前共享精确切面），避免相邻碰撞体之间留下缝隙或角部缺口。
     - 对于纯粹的几何轴、杆、轮与平板，使用解析基础体（`cylinder`、`capsule`、`sphere`、`box`），或沿空腔/环孔排布环形分段。
     - 在 `uv run` 中使用 `abu.compute_volume_weighted_hull_masses(mesh_dir, col_names, total_mass_kg, density_weights=...)`，按凸包体积与材料密度比例将总物理质量分配到各个 `group="3"` 碰撞几何体上。
3. **复杂凹几何体回退至 `coacd`**：
   - 如果资产几何形态过于复杂，难以手工拆分为平面裁剪凸包或解析基础体，请**回退使用 `coacd`**（通过 `uv run --with coacd --with trimesh` 调用标准 `coacd` 包/CLI），并**调优其参数**（`threshold`、`max_convex_hull`、`preprocess_mode` 与 `maxhullvert="64"`），确保分解结果既契合资产功能，又不会堵死空腔或把简单薄壁打碎成细长碎片凸包：
   ```python
   # Run via: uv run --with coacd --with trimesh --with numpy python3 <ArtifactDir>/scratch/run_coacd.py
   import coacd
   import trimesh

   mesh = trimesh.load("/path/to/asset/meshes/part_vis.obj", force="mesh")
   coacd_mesh = coacd.Mesh(mesh.vertices, mesh.faces)
   parts = coacd.run_coacd(
       coacd_mesh,
       threshold=0.05,        # Tune (e.g. 0.02..0.08) to preserve cavities without over-shattering
       max_convex_hull=16,    # Cap hull count per link to match functional features
       preprocess_mode="auto",
   )
   ```

---

## 7. 中间校验、对齐检查、物理审计、旋转展示与 Studio 预览

### 7.1 静态规范检查、碰撞对齐与两栏并排对比（`render_side_by_side_comparison`）

将静态 `MjModel` 编译、网格/UV 规范检查、碰撞对齐（`audit_scenarios.compute_collision_alignment_summary`）、Blender 中间背面诊断（`abu.render_blender_diagnostic_sheet`）以及展示对比渲染（`ref_vs_filament_comparison.jpg` + `render_details_grid.jpg` + `six_view_inspection_sheet.jpg`）整合到**单次 `verify_and_render.py` 调用**中：

```bash
uv run --with mujoco --with numpy --with scipy --with trimesh --with Pillow \
  python3 <ArtifactDir>/scratch/verify_and_render.py
```

```python
import os
import sys

plugin_dir = os.environ.get("PLUGIN_DIR", "/path/to/plugins/robotics")
for sub in (
    "skills/blender-creation/scripts",
    "skills/mujoco-audit/scripts",
    "skills/mujoco-showcase-shot/scripts",
):
  p = os.path.join(plugin_dir, sub)
  if p not in sys.path:
    sys.path.insert(0, p)

import asset_build_utils
import audit_scenarios
import mujoco
import render_showcase_shot

xml_path = "/path/to/asset/model.xml"
blend_path = "/path/to/scratch/asset_name.blend"
scratch_dir = "/path/to/scratch"

if hasattr(audit_scenarios, "validate_static_and_mesh_hygiene"):
  hygiene = audit_scenarios.validate_static_and_mesh_hygiene(xml_path)
  assert hygiene["passed"], f"Hygiene errors: {hygiene['errors']}"

m = mujoco.MjModel.from_xml_path(xml_path)
d = mujoco.MjData(m)
mujoco.mj_forward(m, d)
align_res = audit_scenarios.compute_collision_alignment_summary(m, d)
assert align_res["status"] != "FAIL", f"Alignment failed: {align_res['issues']}"
if m.njnt > 0:
  for _ in range(100):
    mujoco.mj_step(m, d)
  assert d.qacc.size == 0 or all(abs(float(x)) < 1e6 for x in d.qacc), "Unstable joint settle!"
  mujoco.mj_resetData(m, d)
  mujoco.mj_forward(m, d)

diag = asset_build_utils.render_blender_diagnostic_sheet(
    blend_path=blend_path, out_png=f"{scratch_dir}/blender_diag_sheet.jpg", xml_path=xml_path
)
assert not diag["has_backfaces"], f"Flipped faces: {diag['backface_pixels_per_view']}"

ref_specs = [
    {
        "ref_path": f"{scratch_dir}/intake/ref_00.jpg",
        "label": "View 1 (Hero View)",
        "azimuth": 135.0,
        "elevation": -25.0,
        "white_bg": True,
        "crop_boxes_norm": [("Primary Form & Surface", (0.25, 0.20, 0.75, 0.70))],
    },
]

if "--clay" in sys.argv:
  render_showcase_shot.render_side_by_side_comparison(
      xml_path,
      ref_specs=ref_specs,
      out_png=f"{scratch_dir}/ref_vs_clay.jpg",
      detail_crops_out_png=f"{scratch_dir}/clay_details_grid.jpg",
      clay_only=True,
  )
  sys.exit(0)

render_showcase_shot.render_wireframe_and_uv_sheet(
    xml_path, out_png=f"{scratch_dir}/wireframe_and_uv_sheet.jpg"
)
render_showcase_shot.render_side_by_side_comparison(
    xml_path,
    ref_specs=ref_specs,
    out_png=f"{scratch_dir}/ref_vs_filament_comparison.jpg",
    detail_crops_out_png=f"{scratch_dir}/render_details_grid.jpg",
    six_view_out_png=f"{scratch_dir}/six_view_inspection_sheet.jpg",
)
```

### 7.2 差异驱动的自检迭代（中间阶段与终版评审）

- 使用 `read_file` 直接审阅 `blender_diag_sheet.jpg`、`ref_vs_clay.jpg`（几何体起型阶段）、`ref_vs_filament_comparison.jpg`、`render_details_grid.jpg` 和 `six_view_inspection_sheet.jpg`。
- 在每次修改几何或材质之前，明确列出参考照片与渲染图之间**最显著的 3 处视觉差异**：
  1. **视角**（例如 `View 1 Right (-Y)` 或 `View 2 Front-Right 3/4`），
  2. **特征部位**（例如前顶倒角斜率、上沿边框厚度、执行器按钮高度），
  3. **以 `mm` 或 `deg` 估算的误差值**（例如上沿边框偏高约 `~4 mm`；前端俯视收窄宽度偏宽约 `~3 mm`），
  4. **在 `P` 中对应的参数键或材质参数**（例如 `P["rim_z_frac"] = 0.72 -> 0.66`），然后重新运行 Blender 脚本与 `verify_and_render.py` 确认修复效果。

### 7.3 程序化物理场景审计（`audit_scenarios`）

默认情况下（除非通过 `Skip Physics Audit` / `Fast Audit` 覆盖；参见 [`mujoco-audit/SKILL.md`](../mujoco-audit/SKILL.md) 与 [`audit_scenarios.py`](../mujoco-audit/scripts/audit_scenarios.py)），运行 10 场景物理跌落/倾倒/抓取仿真测试套件：

```bash
uv run "$PLUGIN_DIR/skills/mujoco-audit/scripts/audit_scenarios.py" \
  --xml_path=/path/to/asset/model.xml \
  --out_dir=<ArtifactDir>/scratch/audit_out \
  --label=<asset_name>
```

确认全部场景均已通过。如果某个场景失败（例如穿透、过度反弹或静止接触不稳定），在资产定稿前按照 [`mujoco-audit/SKILL.md`](../mujoco-audit/SKILL.md) 中的工程判断修复规则调整质量/惯量对角项、接触摩擦系数或碰撞几何体。

### 7.4 最终 360° Filament PBR 旋转展示视频（`render_showcase_shot`）

默认情况下（除非通过 `Fast (No Turntable)` 覆盖；参见 [`mujoco-showcase-shot/SKILL.md`](../mujoco-showcase-shot/SKILL.md) 与 [`render_showcase_shot.py`](../mujoco-showcase-shot/scripts/render_showcase_shot.py)）：

```bash
uv run "$PLUGIN_DIR/skills/mujoco-showcase-shot/scripts/render_showcase_shot.py" \
  --asset=/path/to/asset/model.xml \
  --output=<ArtifactDir>/showcase_shots/<asset_name>_turntable.mp4 \
  --width=960 --height=720 --fps=30 --duration=8.0
```

### 7.5 独立 MJZ 就绪目录中的配色/表面变体（`build_variant_bundles`）

每个变体都必须输出到各自独立的同级自包含目录中（`<asset_name>_<variant>/model.xml`，配备各自的 `meshes/` 与 `textures/`——绝不在共享目录中生成 `model_<variant>.xml`）：

```python
import os
import sys

skill_dir = os.environ.get("SKILL_DIR", "/path/to/skills/blender-creation")
sys.path.insert(0, os.path.join(skill_dir, "scripts"))
import asset_build_utils

variant_dirs = asset_build_utils.build_variant_bundles(
    base_asset_dir=base_asset_dir,
    parent_assets_dir=parent_assets_dir,
    base_name=base_name,
    variants={"<variant_name>": {...}},
    render_variant_textures_fn=render_variant_textures,
)
```

### 7.6 在交互式 MuJoCo Studio 中呈现资产（`mujoco-studio-sidecar`）

当资产包（`<asset_dir>/model.xml`、`meshes/*.obj`、`textures/*.png`）构建并验证完毕后，按照 [`mujoco-studio-sidecar/SKILL.md`](../mujoco-studio-sidecar/SKILL.md)（及随附的 `mujoco-studio` 技能）将其加载到交互式 **MuJoCo Studio** 窗口中展示：

1. **在不污染 `<asset_dir>` 的前提下安装 `mujoco.studio`（若尚未安装）**：
   - 检查当前激活环境中 `python -c "import mujoco.studio, mujoco_studio_wasm"` 是否成功；若失败，从 PyPI 安装 `mujoco>=4.0.1`（`pip install --upgrade "mujoco>=4.0.1"` 或 `uv pip install --upgrade "mujoco>=4.0.1"`）到现有工作区 `.venv` 或外部虚拟环境（例如 `~/.venvs/mujoco-studio`）——**绝不要**在 `<asset_dir>` 内创建 `.venv`。
2. **复用活动会话或针对 `<asset_dir>` 启动 `studiod.py`**：
   - 先检查 `${TMPDIR:-/tmp}/mujoco_studio_session_$(id -u).json`，确认是否已有守护进程在运行。当 `<asset_dir>/model.xml` 已存在时，`studiod.py --workspace_dir=<asset_dir>` 会自动检测到 `model.xml`，跳过在 `<asset_dir>` 中生成初始 Python 脚手架文件，并将其运行时文件（`status.json`、`latest_snapshot.json`）写入工作区之外的运行时目录：

   ```bash
   SESSION_DIR="${TMPDIR:-/tmp}"
   SESSION_FILE="${SESSION_DIR%/}/mujoco_studio_session_$(id -u).json"
   SIDECAR_FILE="${SESSION_DIR%/}/mujoco_studio_sidecar_$(id -u).json"
   ```

   - 检查 Antigravity Node sidecar 代理（`main.mjs`）是否处于活动状态（检查 `$PLUGIN_DATA/sidecar.json`、`$ANTIGRAVITY_EXECUTABLE_DATA_DIR/sidecar.json` 或 `$SIDECAR_FILE`）。若不存在任何 sidecar 发现文件（例如在禁用了 `enable-ui-sidecars` 的 Antigravity 客户端上），添加 `--open_browser`，以便 `studiod.py` 同时自动打开本地 WebViewer 标签页。
   - 从**顶层 / 父会话**在后台启动 [`studiod.py`](../mujoco-studio-sidecar/scripts/studiod.py)（设置 `IsDaemon: true`；若运行在沙箱 shell 中，则同时设置 `BypassSandbox: true` 以允许回环 IPC 访问）：

   ```bash
   ~/.venvs/mujoco-studio/bin/python "$PLUGIN_DIR/skills/mujoco-studio-sidecar/scripts/studiod.py" \
     --workspace_dir=<asset_dir>
   ```

   - 如果在第 7.5 步创建了多个变体，请将 `--workspace_dir` 指向主资产（或者在切换查看特定变体时传入 `--scene_file=...` / 使用 `--workspace_dir=<variant_dir>` 重启）。
3. **验证守护进程连接与热重载**：
   - 从 `$SESSION_FILE` 读取 `control_port` 和 `http_port`，并查询 `curl --noproxy '*' -s http://127.0.0.1:<control_port>/_studio/status`，确认返回 `"ok": true` 与 `"daemon_connected": true`（注：`"daemon_connected"` 与 `"http_port"` 由 `/_studio/status` 和 `$SESSION_FILE` 报告，而磁盘上的 `status_file` 记录 `"ok"` 与场景加载状态）。
   - 若在启动后继续微调 `model.xml`、`meshes/*.obj` 或 `textures/*.png`，MuJoCo Studio 会自动监听并原地热重载模型——每次修改后再次检查 `/_studio/status` 或 `status_file`，确认重载成功且无报错。
   - 若用户希望在资产旁附带自定义交互控件或实时跌落/操作测试台，请保持 `<asset_dir>/model.xml` 纯净，在 `<asset_dir>` 之外的独立 Studio 工作区中通过 `mujoco.MjSpec.from_file("<asset_dir>/model.xml")`（`spec.worldbody.add_body(...).add_freejoint()` + `self.handle.set_model(spec, watch=[...])`）加载它。
4. **在最终回复的最末尾呈现交互式链接**：
   - **摆放位置要求**：将 `[MuJoCo Studio](sidecar://robotics/mujoco_studio/)`（以及任何备用 `[MuJoCo Studio Web](http://127.0.0.1:<http_port>/)` 链接）放在最终回复的**最末尾最后一项**——位于成品资产路径、模型摘要、并排对比图及旋转展示视频**之后**。绝不要把 `sidecar://` 链接放在回复顶部或中间，以免渲染出的交互胶囊卡片被忽略。
   - 务必始终包含 `[MuJoCo Studio](sidecar://robotics/mujoco_studio/)`（即使宿主客户端不会自动打开 `sidecar://` 面板，也不要隐藏该链接）。
   - 如果不存在活动的 Node sidecar 发现文件（意味着用户客户端上未运行 sidecar 辅助面板代理），请在其紧邻位置一并附上本地 WebViewer 直达链接 `[MuJoCo Studio Web](http://127.0.0.1:<http_port>/)`（`http_port` 取自 `$SESSION_FILE` / `/_studio/status`），让用户能够一键打开交互式 3D 查看器。

[asset-standards]: ../../rules/mujoco_asset_standards.md
