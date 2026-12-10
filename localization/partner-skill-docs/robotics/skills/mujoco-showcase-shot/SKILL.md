---
name: mujoco-showcase-shot
description: >-
  使用 MuJoCo 的 Filament PBR 渲染器（mjrf）为 MuJoCo 资产（MJCF model.xml、.mjz 或 mjSpec/MjModel）
  渲染影棚打光的 360 度转台展示视频（.mp4）与关键帧图鉴，支持驱动关节扫掠、碰撞几何体脉冲展示及 HUD 叠加层。
  仅用于为 MuJoCo MJCF、.mjz、mjSpec 或 MjModel 资产渲染转台展示视频。
  请勿用于非 MuJoCo 转台、Filament、OpenGL 或 CAD 渲染。
metadata:
  publisher: google
---

# MuJoCo Filament 展示镜头转台视频生成器

每当需要借助 **MuJoCo 的 Filament PBR 渲染器（`mjrf`）** 为 MuJoCo MJCF 资产（`model.xml`）生成精良的影棚级 **360° 转台展示视频（`.mp4`）** 时，使用本技能。

## 展示内容亮点

1.  **Filament 影棚柔光箱 IBL、渐变天空盒与反光转台底座**：
    *   自动将资产置入影棚场景，配备程序化 6 面影棚柔光箱立方体贴图 IBL（`studio_ibl_tex`）、均衡的 4 点物理影棚布光（投射阴影的主聚光灯、冷色补光、暖色轮廓光以及向上的地面反弹平行光）、ACES 色调映射、高质量 SSAO 以及柔和泛光（bloom）。
    *   将资产放置于光滑的 96 分段双层倒角转台底座上，配拉丝金属装饰环，并置于无限延伸的反光影棚棋盘格地面（`reflectance="0.08"`）之上。
2.  **双圈 360° 转台运镜 + 关节运动演示**：
    *   **第 1 圈（`0%–50%`，完整 360°）** 纯粹展示带纹理的视觉网格，让用户无干扰地审视资产的每一个面；紧接着 **第 2 圈（`50%–100%`，第二个 360°）** 切换展示物理碰撞验证，同时通过余弦轨迹平滑扫掠所有 `<joint type="hinge"/>` 和 `<joint type="slide"/>` 自由度。
3.  **交叉淡入淡出的物理碰撞几何体检视**：
    *   通过平滑的透明交叉淡变（约 8–10 帧，避免生硬的单帧突跳）衔接三个直观章节：
        *   **`0%–50%`（第 1 圈 —— 完整 360°）**：**带纹理视觉模型（`group="2"`）**
        *   **`50%–78%`（第 2a 圈）**：**视觉模型 + 半透明幽灵碰撞体叠加**（在纹理网格上覆一层统一薄荷青色半透明外壳）
        *   **`78%–100%`（第 2b 圈）**：**仅物理碰撞凸包**（隐藏视觉网格，按凸包逐个分色展示）
4.  **一目了然的 HUD 叠加层**：
    *   左上角半透明信息卡显示**资产名称**、**包围盒尺寸（`L × W × H`，单位 `mm` / `cm`）**、**总质量（`g` / `kg`）**、**视觉/碰撞体数量**以及**实时关节角度/位置**。
    *   右上角章节徽章（`1/3 · TEXTURED VISUAL (360°)` / `2/3 · VISUAL + COLLIDER OVERLAY` / `3/3 · COLLISION HULLS ONLY`）与旋转圈数读数（`Orbit 1/2` / `Orbit 2/2`）。
    *   底部居中清晰模式提示横幅与 **3 段章节进度时间轴**，三阶段一目了然。

--------------------------------------------------------------------------------

## 命令行用法

将 `SKILL_DIR` 解析为包含本 `SKILL.md` 文件的目录。内置脚本 [`scripts/render_showcase_shot.py`](scripts/render_showcase_shot.py) 带有 PEP 723 `# /// script` 头部（依赖 `mujoco`、`av`、`numpy`、`Pillow`、`absl-py`），首次调用 `uv run` 时会自动解析并缓存隔离环境（传入 `--before_xml` 时请同时确保已安装 `ffmpeg`）。务必将输出视频与图像写入 `<ArtifactDir>/`（绝不写入源代码仓库内）：

```bash
SKILL_DIR="/path/to/skills/mujoco-showcase-shot"
uv run "$SKILL_DIR/scripts/render_showcase_shot.py" \
  --asset=/path/to/model.xml \
  --output=<ArtifactDir>/showcase_shots/<asset_name>_turntable.mp4 \
  --width=960 \
  --height=720 \
  --fps=30 \
  --duration=8.0
```

上述命令会同时生成：

*   `<ArtifactDir>/showcase_shots/<asset_name>_turntable.mp4`（H.264 转台视频）
*   `<ArtifactDir>/showcase_shots/<asset_name>_turntable_keyframes.png`（覆盖 4 个展示阶段的 2×2 关键帧汇总图）

在 Python 中导入后（将 `$SKILL_DIR/scripts` 加入 `sys.path` 并 `import render_showcase_shot`），该模块还提供以下功能：

*   `render_6view_inspection_sheet`：渲染 `4×7` 多视角检视图（`Front (+X)`、`Back (-X)`、`Right (-Y)`、`Left (+Y)`、`Top (+Z)`、`Bottom (-Z)` 及 `3/4 Front-Right`），横跨 PBR 视觉（`group="2"`）、无纹理白模 3D 形态（`group="4"`）、视觉+碰撞叠加（`group="2" + "3"`）和逐凸包碰撞（`group="3"`）四种模式。
*   `render_side_by_side_comparison`：渲染参考图 vs. Filament PBR vs. 无纹理白模并排对比图（支持 `clay_only=True` 加速早期几何迭代、`detail_crops_out_png` 生成 1:1 高清局部特写裁剪，以及 `six_view_out_png` 单次输出多视图）。
*   `render_wireframe_and_uv_sheet`：渲染 `2×3` 原始 `.obj` 四边形/三角形拓扑线框及按材质划分的 UV 布局检视图。
*   `render_filament_still`：批量渲染 Filament PBR、白模（Clay）、叠加层或碰撞体静帧视图。
