---
name: mujoco-playground
description: >-
  通过 PlaygroundSim2Real 与 setup_scene(spec) 在 MuJoCo Playground 仿真与实体 SO-101 或 I2RT YAM
  DeviceLayer（以及仿真的 G1 与 Trossen WXAI）上运行并零样本迁移机器人控制器，无缝组合 Studio、感知、IK、
  运动规划与视觉伺服技能。默认用于 SO-101、YAM、G1 或 WXAI 的仿真或 sim-to-real 控制器。
  请勿用于自定义底层驱动、GPU RL 训练（请用 mujoco-playground-rl）或非机器人任务。
metadata:
  publisher: google
---

# MuJoCo Playground Sim-to-Real 组合架构（[`playground_sim2real.py`](scripts/playground_sim2real.py)）

在 `mujoco_playground` 开箱即用的 `so101` 与 `yam` 50 Hz `DeviceLayer` 技术栈上组合实时 MuJoCo Studio 可视化、感知、IK、避障运动规划与视觉伺服，以完全一致的代码同时运行于 `mode="sim"` 与 `mode="real"`：

1. **工作区环境搭建**：
   - 克隆并同步依赖：`git clone https://github.com/google-deepmind/mujoco_playground.git && cd mujoco_playground && make sync-cpu`（CUDA 13 用 `make sync`，Linux CUDA 12 用 `make sync-cu12`；在相同 `--group` 下追加 `--extra so101` 或 `--extra yam`，且运行 `uv run` 时传入 `--no-sync`）。如需组合其他技能，运行 `uv pip install --python .venv/bin/python ruckig opencv-python-headless scipy mink daqp`。仅在无头 Linux 环境下设置 `MUJOCO_GL=osmesa`（macOS 上切勿设置）。
   - 硬件启动与 CLI（也可不克隆仓库直接通过 `uvx --python 3.13 --from "playground[so101]>=1.1"` 运行）：使用 `uv run --no-sync python -m mujoco_playground.robots.so101.real.{get_ports --identify --roles=follower, get_cameras --identify, get_calibration --roles=follower}` 识别/标定 SO-101，并通过 `uv run --no-sync playground <train|play|deploy|teleop|sysid|view_log>` 运行任务。

2. **统一的 `sim` / `real` `DeviceLayer` 执行（[`PlaygroundSim2Real`](scripts/playground_sim2real.py)）**：
   - 通过 `with PlaygroundSim2Real(robot="yam", mode="sim", setup_scene=...) as env:` 封装 `SO101Follower` / `SO101FollowerDevice`（`so101_aloha_table`，机械臂单位为 `rad`，夹爪范围 `[0, 100]`）或 `YamFollower` / `YamFollowerDevice`（`yam_aloha_table`，机械臂单位为 `rad`，夹爪范围 `[0, 1]`），并传入 `setup_scene(spec)`（`mujoco-spec-editing` / `mujoco-python`）为任意场景自定义物体、容器、传送带或相机/基座位姿。
   - 绝不可绕过从臂 `DeviceLayer` 或在控制器内读取特权物体真值 `mj_data.xpos`；`PlaygroundSim2Real` 通过 `follower/goal_position/*` 步进控制，读取 `follower/joint_position/*` + 相机流，并在 `close()` 时通过余弦插值安全返回 `FOLLOWER_HOME`。

3. **实时 MuJoCo Studio 可视化与热重载（`mujoco-studio-sidecar` + `mujoco-studio`）**：
   - 每当交互式构建场景、控制器或 Studio UI 面板时，同时加载 **`mujoco-studio-sidecar`** 与 **`mujoco-studio`**。
   - `mujoco_playground/.venv/bin/python` 已内置 `mujoco.studio`：在 `<workspace_dir>/sim_plugin.py` 中通过 `SimPlugin` 发布 `build_playground_spec(robot="yam", setup_scene=...)`（`on_load_model` 调用 `self.handle.set_model(spec)` 并返回 `True`，并在 `HotReloadEvent` 中执行 `if self in event.plugins: self.handle.reload()`），在同级目录放置 `viewer_plugin.py` / `messages.py`，使用 `<playground_dir>/.venv/bin/python` 启动 `studiod.py`（`<mujoco-studio-sidecar>/scripts/studiod.py --workspace_dir=<dir>`，`IsDaemon: true`），在回复中包含 `[MuJoCo Studio](sidecar://robotics/mujoco_studio/)`，并在每次编辑后核查 `/_studio/status`（或者通过 `env.attach_studio(handle)` 将 `PlaygroundSim2Real` 的 rollout 实时推流至 Studio `ViewerHandle`）。

4. **零样本组合 `robotics` 插件技能（`sim` -> `real`）**：
   - **`rgb-object-localization`**：调用 `cam = env.camera_opencv("wrist_camera")`（根据实测 `q_arm` 通过 `mj_kinematics` + `mj_camlight` 计算 `K`、`T_world_cam` 和 `T_ee_cam`，并已应用 MuJoCo 到 OpenCV 的 `R @ diag([1, -1, -1])` 变换；对于固定 `extra_cameras`，`cam["T_ee_cam"]` 为 `None`），然后将 `(mask, cam["K"], cam["T_world_cam"], z_plane_m)`（Playground 世界坐标系中桌面位于 `z_plane_m = env.table_height_m` 加上物体高度偏置）传给 `ray_plane_contour_pose`，或将双视角传给 `triangulate_matched_points`。
   - **`i2rt-yam-ik` 与机械臂 IK**：在 `yam` 上，先用 `p_b = env.world_to_base_point(p_w)` 将世界坐标目标映射到机械臂基座坐标系（由 `env.mj_model` 动态通过 `env.t_world_base` 计算），再调用 `YamIk(xml_path=env.robot_xml_path).make_topdown_grasp_pose(*p_b)` + `ik.solve(...)`（完整位姿则用 `env.world_to_base_pose` 变换）。对于 5-DOF `so101`（或任一机械臂），直接调用 `env.solve_arm_ik(pos_world, approach_dir_world=(0, 0, -1), jaw_yaw_rad=...)`。
   - **`motion-planning`（`motion_planner` `mp`）**：通过 `env.world_to_base_point` / `env.world_to_base_pose` 将世界坐标系中的障碍物转换至机器人 MJCF 根坐标系（基座坐标系中 `table` 位于 `z = 0.0`），使用 `planner = mp.RobotArmPlanner(mjcf_path=env.robot_xml_path, joint_names=env.arm_joint_names, gripper_cmd=env.gripper_normalized)`（`planner.plan_arm` / `planner.plan_cartesian_stroke`，`control_dt_s=env.control_period_s`）规划自由空间绕障与直线笛卡尔轨迹，并通过 `env.execute_trajectory(res["q_trajectory"])` 流式执行。
   - **`visual-servoing`（`Ibvs`）**：使用 `Ibvs.principal_ray_hover_distance(cam["T_ee_cam"], env.approach_axis_ee)` 计算无遮挡悬停高度，在悬停处通过 `Ibvs.ray_plane_contour_pose(mask, cam["fx_px"], cam["fy_px"], cam["cx_px"], cam["cy_px"], cam["T_world_cam"], z_plane_m)`（或 6-DOF `Ibvs.compute_step`）精调腕部对准，随后下降、闭合夹爪（`env.set_gripper(...)`）并抬升。
