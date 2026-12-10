---
name: i2rt-yam-ik
description: 在组合的 YAM + 夹爪 MJCF 模型上使用 Mink + DAQP 求解 I2RT YAM 与 YAM Pro 机械臂的 6-DOF 逆运动学。仅在为 I2RT YAM 或 YAM Pro 机械臂计算关节目标或局部笛卡尔运动时使用。请勿用于非 YAM 逆运动学、通用二次规划（QP）求解器或非机器人任务。
metadata:
  publisher: google
---

# I2RT YAM 逆运动学（通过 [`YamIk`](scripts/yam_ik.py) 结合 `mink` + `daqp`）

使用内置的 [`YamIk`](scripts/yam_ik.py)（安装依赖 `pip install mink daqp mujoco`，在 Linux 与 macOS 上单次求解 `<1 ms`），通过 `combine_arm_and_gripper_xml` 按 `arm_type`（`"yam"` 或 `"yam_pro"`）和 `gripper_type`（`"linear_4310"`、`"crank_4310"`、`"linear_3507"`、`"flexible_4310"` 等）完成参数化配置——驱动装配夹爪的机械臂时**绝不可**加载独立的 `yam.xml`，因为裸 `yam.xml` 的 `nsite = 0`：

1. **动态 `grasp_site` 夹爪闭合轴与腕部相机外参**：
   - YAM 拥有 3 个平行俯仰轴（`J2 || J3 || J4`）以及 `74.0 mm` 的 `J4-J5` 非球形腕部偏置。
   - `+Z_site` 始终是前向接近矢量，而平行夹爪闭合行程在 **`i2rt >= v1.4.7` 中为 `±X_site`**（法兰对齐 TCP），在**较旧的 `i2rt` / `mujoco_menagerie` XML 中则为 `±Y_site`**。`YamIk` 会直接从 `self.model` 内省获取手指滑动轴（`ik.closing_axis_site` 与 `ik.jaw_perp_axis_site`）——切勿手工硬编码 `+X_site` 或 `±Y_site`。
   - 对于腕部安装 D405 的 CAD 先验外参，调用 `ik.wrist_cam_extrinsic()`（将刚性法兰 D405 支架映射至所加载模型的精确 `grasp_site` 坐标系），并通过单次悬停微动验证符号方向。
   - 使用 `ik.make_grasp_pose(pos, approach_dir, jaw_perp_axis=...)`（适用于任意 3D 接近矢量——顶抓、斜抓或侧抓）或 `ik.make_topdown_grasp_pose(x, y, z, obj_yaw_rad=None, tilt_deg=0.0)`（只要可达，始终保持 `tilt_deg=0.0` 严格垂直向下；仅当在极限外展处 `0°` IK 运动学不可达时，才在 `except ValueError` 内回退至 `tilt_deg=10–15`）：
     - 对于对称物体传入 `jaw_perp_axis=None`（`obj_yaw_rad=None`），使腕部旋转 `J6` 保持在中性 `0` 附近。
     - 对于各向异性物体，若夹爪必须垂直于目标轴 `a` 闭合，传入 `jaw_perp_axis=a`（`YamIk` 会对齐 `ik.jaw_perp_axis_site || ±a`，使 `ik.closing_axis_site` 跨过物体闭合，并围绕 `J6 = 0` 以 `±pi` 回卷，从而确保 `J6` 保持在 `[-2.094, 2.094] rad` 范围内）。
2. **可靠初值与强制 FK 校验（[yam_ik.py](scripts/yam_ik.py)）**：
   - 实例化一次 `ik = YamIk(arm_type=..., gripper_type=...)`，并调用 `q_goal = ik.solve(T_target, q_seed=...)`。
   - `Q_DEFAULT_SEED = [0.0, 1.2, 1.2, -1.2, 0.0, 0.0]` 可避免向下抓取时卡在 `J4 in [-1.693, 1.571] rad` 限位处；对于局部移动，传入 `q_seed=q_actual[:6]`，使 `PostureTask` 围绕当前构型平滑正则化。
   - `YamIk.solve` 强制采用 `solver="daqp"`、`ConfigurationLimit`、非相邻自碰撞限制、冻结夹爪自由度（钳位到各模型的 `jnt_range`）、每次调用重新设定初值以及严格的 MuJoCo FK 校验（`pos_err <= 2 mm`）；一旦任何阶段路径点不可达，将在开始运动前抛出 `ValueError`。
