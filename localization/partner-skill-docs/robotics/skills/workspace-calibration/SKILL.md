---
name: workspace-calibration
description: >-
  跨会话惰性机器人工作空间标定（.robot_calibration.json）以及经过验证的辅助函数，涵盖表面高度探测、
  腕部手眼检查或局部雅可比拟合与相机过期检测。在机器人操作前进行空间、相机、表面高度或夹爪标定、
  验证或复用时使用。请勿用于非机器人相机标定或非机器人任务。
metadata:
  publisher: google
---

# 惰性工作空间标定（[`calibration.py`](scripts/calibration.py)）

使用内置的 [`calibration.py`](scripts/calibration.py)（依赖 `numpy opencv-python`）在 `.robot_calibration.json` 中按能力键进行惰性缓存记忆（遵循 [`physical_robot_safety.md`](../../rules/physical_robot_safety.md)）。**仅探测当前任务真正需要的项目：** 在仿真中直接读取精确的模型参数（绝不在仿真与实体机器人之间共享 `.robot_calibration.json`）；只要腕部相机本身即可看到工作空间，就跳过固定相机标定；在刚性机械臂上若 RGB-D 深度图已能给出干净的目标 Z 高度，就跳过 `probe_surface_z`。

1. **缓存、内参与过期检测**：
   - 位姿统一存储在**机器人基座坐标系**下，相机外参采用 **OpenCV 光学坐标系**（`+X` 向右、`+Y` 向下、`+Z` 向前）。
   - 调用 `load_calibration` / `save_calibration`，分辨率变化时使用 `scale_intrinsics(K, from_wh, to_wh)` 缩放内参矩阵 `K`，并使用 `border_fingerprint(img)` 和 `is_border_stale` 校验固定相机的 `T_world_cam` / `H` 是否已失效。
2. **表面高度探测（`probe_surface_z`）**：
   - 切勿从零手写临时的 `|z_fk - z_cmd|` 探测逻辑（重力下垂会导致半空误触发）。应在闭合夹爪状态下，于空旷区域调用 `probe_surface_z(move_z_fn, read_z_fk_fn, z_start, z_min, mode="compliant" | "stiff", read_force_fn=...)`；同时持久化 `surface_z`（视觉平面高度）和 `surface_z_cmd`（已包含柔顺下垂补偿的桌面指令高度）。
3. **手眼标定（`verify_wrist_extrinsic_sign` / `fit_wrist_jacobian`）与夹爪**：
   - *存在 CAD 先验 `T_ee_cam`*：在填充缓存时（或相机支架被碰动后）通过 `verify_wrist_extrinsic_sign(...)` 检查一次坐标轴方向符号。
   - *外参未知*：执行两次正交悬停微动并调用 `fit_wrist_jacobian(duv_dx, duv_dy, step_x_m, step_y_m)` 拟合 `J_xy_uv`，随后通过 `jacobian_step_xy(J_xy_uv, uv_target, uv_ref)` 进行步进伺服。
   - 在 `.robot_calibration.json` 中记录一次 `closing_axis_ee`、`open_cmd`、`closed_cmd` 和 `gripper_empty_closed`。
   - 仅将固定相机的 `fit_plane_homography` 用作腕部相机的缓存粗定位引导（或在既无腕部相机、无深度图又无 `T_world_cam` 时的回退方案）。
