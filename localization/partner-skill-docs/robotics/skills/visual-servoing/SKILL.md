---
name: visual-servoing
description: >-
  利用机器人 IBVS（解析悬停平面射线对准或 CPU OpenCV 特征匹配 IBVS），将实体或仿真眼在手（eye-in-hand）
  机械臂末端执行器（SO-101、I2RT YAM 或 MuJoCo 机器人夹爪）及抓取朝向对准至亚毫米精度。
  仅用于抓取或操作前的眼在手机器人夹爪闭环视觉伺服。请勿用于非机器人显微镜、望远镜/云台、AR 眼镜或单应性任务。
metadata:
  publisher: google
---

# 眼在手视觉伺服（[`Ibvs`](scripts/ibvs.py)）

使用内置的 [`Ibvs`](scripts/ibvs.py)（`opencv-python numpy`，纯 CPU 运行，无需 GPU 或 `torch`），结合已标定相机内参 `(fx_px, fy_px, cx_px, cy_px)` 与手眼外参 `T_ee_cam`（`T_ee_cam` 与 `T_world_cam` 均采用 OpenCV 针孔相机坐标轴 `+X` 向右、`+Y` 向下、`+Z` 向前；从 MJCF 读取时使用 `mp.get_camera_poses_opencv`，切勿直接使用原始 `cam_xmat`；若缺少精确的 `K`/`T_ee_cam`，可依据近似视场角估算 `K`，并参照 `workspace-calibration` 在 `1-2 cm` 悬停间隙处通过两次微动拟合经验雅可比实现闭环对准）：

1. **根据目标纹理选择视觉前端**：
   - **光滑 / 低纹理物体**：分割目标前景掩码（传入可选 `roi_mask` 排除视野内可见的机器人/夹爪几何体），并通过 `Ibvs.ray_plane_contour_pose` 或 `Ibvs.pca_contour_target(..., min_aspect=1.0, roi_mask=roi_mask, prev_theta_rad=...)` 提取位姿特征。依据 `det["anisotropy"]`（`eigval_max / eigval_min`）判断是否需要对齐腕部偏航角，或对对称物体保持中性腕部滚转角。
   - **有纹理物体（CPU `match_keypoints`）**：调用 `m = match_keypoints(img_cur, img_goal, detector="sift", mask_cur=target_mask)`（`"orb"` 更快；传入掩码排除夹爪手指）。它会通过 Lowe 比率检验与 RANSAC 单应性内点筛选匹配对，并返回供 `compute_step` 使用的 `m["u_px"], m["v_px"]` -> `m["u_goal_px"], m["v_goal_px"]`；当幸存内点少于 `min_inliers` 时返回 `None`（此时应重新检测目标，而非依据劣质匹配继续伺服）。
2. **解析悬停平面对准（已知支撑平面 `z_plane_m`，2 步收敛至 `< 1 mm`）**：
   - 通过 `Ibvs.principal_ray_hover_distance(T_ee_cam, approach_axis_ee)["hover_distance_m"]` 解析计算最优无遮挡悬停高度（钳位至安全工作空间高度 `h_hover`）。
   - 在悬停位姿处，基于实测关节状态计算 `T_world_cam = T_world_ee(q_actual) @ T_ee_cam`，并调用 `target = Ibvs.ray_plane_contour_pose(mask, fx_px, fy_px, cx_px, cy_px, T_world_cam, z_plane_m, roi_mask=roi_mask, prev_yaw_rad=...)`（先按弧长加权将轮廓反投影至 `z_plane_m` 平面，使倾斜相机透视绝不会偏移 3D 中点）。
   - 驱动机器人 IK 求解器移向 `(target["x_m"], target["y_m"])`（当 `target["anisotropy"] >= 2.0` 时将夹爪偏航角对齐至 `target["yaw_rad"]`），直至度量 XY 误差 `||(x_ee, y_ee) - (target["x_m"], target["y_m"])|| < pos_tol_m`（或相对于 `servo.project_ee_point(h_actual * approach_axis_ee, T_ee_cam)` 的像素误差收敛）。
3. **全 6-DOF `IBVS` 速度步进（未知平面或非平面接近）**：
   - 将每帧时间戳 `t_img` 与对应时刻的 `q_actual(t_img)` 配对，结合深度 `z_depth_m`（来自对齐的 RGB-D 或双视角三角测量）实例化 `servo = Ibvs(fx_px, fy_px, cx_px, cy_px)`，调用 `step = servo.compute_step(u_px, v_px, z_depth_m, u_goal_px, v_goal_px, T_ee_cam)`，并将 `T_target = T_world_ee @ Ibvs.se3_exp(step["v_ee"], dt_s)` 积分输入微分 IK，直至 `step["converged"]`。
4. **闭环协议**：
   - **每步采用最新帧**：每次采图前放弃缓冲旧帧，基于采图时刻的 `q_actual` 重新计算 `T_world_cam`，并等待上一条指令步进执行完毕后再采下一帧。
   - **迭代上限**：悬停平面对准超过 `~10` 次或 IBVS 速度步进超过 `~200` 次仍未收敛时应立即停止，重新定位并重新规划，切勿盲目继续。
   - **目标丢失处理**：如果检测返回 `None` 或轮廓触及图像边界，绝不外推上一帧目标位置。沿 `-approach_axis_ee` 后撤 `3–5 cm` 以扩大视野并重新检测；若仍丢失，返回观测位姿并借助物体定位技能重新定位。
   - **接近目标时的相机遮挡**：如果夹爪、工具或抓取的物体在到达目标前会遮挡相机，则在目标仍完全可见的最后一个位姿停止伺服，并以一段适配任务的短距离开环运动完成收尾。若相机视野始终畅通，则全程伺服直至到达目标。
