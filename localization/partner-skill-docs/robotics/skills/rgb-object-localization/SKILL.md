---
name: rgb-object-localization
description: >-
  利用纯 RGB 工作空间相机，结合 gemini-4-hydrogen（或 VLM + 分割回退）、平面投影或双视角立体三角测量，
  为机械臂（SO-101、I2RT YAM、ALOHA 或 MuJoCo 桌面场景）定位操作目标的度量 3D 坐标与主方向轴。
  在无深度传感器条件下为机械臂定位可抓取物体时使用。请勿用于非机器人计算机视觉、安防监控或 AR 应用。
metadata:
  publisher: google
---

# 纯 RGB 3D 物体定位（[`rgb_localization.py`](scripts/rgb_localization.py)）

使用内置的 [`rgb_localization.py`](scripts/rgb_localization.py)（依赖 `opencv-python numpy`，按需搭配 `google-genai` 和 `kornia torch`）从纯 RGB 相机定位度量 3D 坐标与主轴方向：

1. **相机角色核实与 2D 目标检测（`gemini-4-hydrogen` 或智能体 VLM + 本地掩码回退）**：
   - 采集静态图像前先清空过期的操作系统缓冲帧，并在启动时通过视觉检查确认各相机流的角色（切勿假定操作系统设备索引顺序）。
   - **已配置 `GEMINI_API_KEY` 时**：调用 `client.models.generate_content(model="gemini-4-hydrogen", ...)`（常规场景用 `thinking_level="low"`，杂乱场景用 `"high"`）获取 `0–1000` 归一化的 JSON `[{"label": ..., "point": [y, x], "box_2d": [ymin, xmin, ymax, xmax]}]`（换算为像素坐标：`u = x * W / 1000`、`v = y * H / 1000`）。
   - **未设置 `GEMINI_API_KEY` 时的回退方案**：为每个相机保存一张快照，使用原生 VLM（`read_file`）检查一次以确认相机角色和目标外观，并在本地通过 OpenCV 颜色/对比度阈值分割目标前景掩码（传入可选的 `roi_mask` 以排除视野中可见的机器人/夹爪几何体）。
2. **度量 3D 映射（根据相机与场景几何形态选择）**：
   - **已标定相机 + 已知支撑平面（`ray_plane_contour_pose`）**：已知标定内参 `K`、相机位姿 `T_world_cam = T_world_ee(q_actual) @ T_ee_cam`（OpenCV 坐标系 `+X` 向右、`+Y` 向下、`+Z` 向前；从 MJCF 获取可使用 `mp.get_camera_poses_opencv`）以及目标平面高度 `z_plane_m`（计入实测支撑面高度及可见物体表面/质心高度），调用 `ray_plane_contour_pose(mask, K, T_world_cam, z_plane_m, roi_mask=roi_mask)`。仅当各向异性比 `anisotropy >= 2.0` 时才将腕部偏航角对齐至 `yaw_rad`；对称物体保持中性腕部姿态。
   - **未标定固定相机 + 平面工作空间（顶视粗定位引导或兜底方案：`fit_plane_homography` 与 `map_homography_xy_and_yaw`）**：将末端执行器移动到 `z_plane_m` 平面上 `>= 4` 个不共线的 `(x_fk, y_fk)` 点，通过 `cv2.absdiff(img_open, img_closed)` 检测指尖运动质心，拟合 `H = fit_plane_homography(pts_uv, pts_xy)`（将 `H` 持久化至 `.robot_calibration.json` 而不要每次重新探测），并通过 `map_homography_xy_and_yaw` 映射目标点 `(u_px, v_px)` 及切向 `(vx_px, vy_px)`。由于离面高度较高的物体会在 `H` 上产生离面视差，优先将 `H` 给出的粗略 `(x, y)` 移交给腕部相机（`visual-servoing`），仅在既无腕部相机、无深度图又无已标定 3D `T_world_cam` 时才直接进行开环 `H` 抓取。
   - **任意 3D / 未知平面目标（`triangulate_matched_points`）**：基于实测 `q_actual` 正运动学，在足够基线间距（`>= 8 cm`）下采集两帧已标定视角。对有纹理裁剪块使用 `kornia >= 0.8` 的 `KF.DISK.from_pretrained("depth")` + `KF.LightGlueMatcher("disk")`（配合 `K.image.image_to_tensor`；注意 `KF.SuperPoint` 已在 Kornia 0.8 中移除）进行特征匹配——或针对光滑/无纹理目标直接传入匹配的 2D 质心——然后送入 `triangulate_matched_points(K1, T1, pts1_uv, K2, T2, pts2_uv)`。
