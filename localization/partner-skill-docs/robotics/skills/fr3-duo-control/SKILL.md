---
name: fr3-duo-control
description: 仅限 Franka Duo 机器人（配备 Robotiq 2F-85 夹爪、ZED Mini 与 RealSense D405 相机的 Franka Research 3 / FR3 Duo 双臂工作单元）。在硬件上通过 pylibfranka 或在 MuJoCo 仿真中执行启动、回零与控制。仅在用户明确提及 Franka Duo、FR3 Duo 或 fr3_duo 时使用。
metadata:
  publisher: google
---

# Franka Research 3 Duo 控制（`fr3_duo`）

依据 [safety_rules.md](references/safety_rules.md) 与 [hardware_limits.md](references/hardware_limits.md) 中的 `R1–R16` 规范操作并编程双臂 **FR3 Duo**（`left`/`right` 7-DOF FR3 机械臂、Robotiq 2F-85 夹爪、顶视 ZED Mini 双目相机以及腕部 RealSense D405 RGB 相机）。关于离线 `mode="sim"`、标准 `MjSpec` 场景及实时 MuJoCo Studio 工作流，请参阅 [mujoco_sim.md](references/mujoco_sim.md)。

## 1. 环境与安全门禁

1. **仅运行离线仿真：** 直接运行 `Fr3DuoRobot(cfg, mode="sim")`（`default_robot_config()` 无需硬件或 `config/robot_config.json` 即可运行；在无头 Linux 上调用 `render_sim_cameras` 时设置 `MUJOCO_GL=egl` 或 `osmesa`）。
2. **缺少/不完整的 `config/robot_config.json`，或执行硬件点亮/回零/诊断：** 遵循 [bringup_checklist.md](references/bringup_checklist.md)，通过 [bringup.py](scripts/bringup.py) 运行（`uv run scripts/bringup.py`，例如 `--dry-run`、`--step geometry`、`--up-to all`、`--step home --yes`；其编排了 [discover_hardware.py](scripts/discover_hardware.py)、[check_cameras.py](scripts/check_cameras.py) 与 [check_robot.py](scripts/check_robot.py)）。在阶段 1 中务必将面向操作员的提示干净地拆分为**两轮交互**，切勿一次性倾倒全部检查项：
   * **第 1 轮（连接前置检查 -> 运行 `--step preflight --read-only`）：** 仅确认左/右 FR3 FCI IP（同时说明机器人视角与操作员视角的左右对应关系），并确认关节已解锁、FCI 已启用且实体急停按钮触手可及。让 `--step preflight` 自动检查倾斜的 Desk 重力/负载配置、USB/RS-485 串口、相机及冲突进程，再请操作员介入。
   * **第 2 轮（阶段 1b 几何标定 -> 运行 `--step geometry`）：** 在请操作员将闭合指尖轻触桌面前缘**之前**，先在回复中内联展示/附上 [cuff_touch_explainer.gif](assets/cuff_touch_explainer.gif) 与 [fr3_duo_dimensions_reference.png](assets/fr3_duo_dimensions_reference.png)（让其直观看到所需位姿与桌面尺寸），并使用**单臂闭合夹爪 FR3 袖口按键触碰标定**（`uv run scripts/bringup.py --step geometry` 或 `--touch-geometry`；`--touch-arm auto` 优先采样已启用的 `left`，否则采样 `right`，可选 `--touch-arm both`）。若磁盘上已有已标定配置，交互式 `--step geometry` 会提示 `[1] Reuse existing config | [2] Recalibrate (start fresh)`（传入 `--touch-geometry` / `--yes` 可跳过复用提示）。确认闭合状态下的 `tcp_offset_z_m`（原厂 2F-85 指垫为 `0.145 m`，加长指为 `0.185 m`）及桌面尺寸（ALOHA 预设 `1.22 x 0.74 m` 或自定义），让操作员按住袖口按键将闭合指尖轻放在桌面前缘并松开回到 `Idle` 以执行零运动 FCI FK 采样——彻底省去拿卷尺量地面/底座的麻烦（非交互式覆盖仍支持显式 CLI 测量标志 + `--confirm-geometry`）。将可选的 `tmux` 提示（`R11`）推迟到实际运动阶段再提出。
   在执行实机驱动或组合下游技能之前，`config/robot_config.json` 必须满足 `validate_robot_config_complete(cfg) == []`（包含 `arms.{left,right}.{ip,gripper_port}`、全部 3 项 `cameras.*` 条目以及 `geometry_confirmed=True`）。
3. **硬件已验证通过（`R2`，配置完整）：** 跳过点亮运动检查；先以 `Fr3DuoRobot(cfg, mode="hardware", dry_run=True)`（或 `Fr3DuoSafetyChecker`）演练任务，等待明确收到 `"go"` 指令（`R1`）后再切换为 `dry_run=False`。

## 2. 标准契约、坐标系与运行时控制 API

* **基座坐标系（`base` / `franka_fr3_duo_world`）：** `+X` 跨桌面朝前（`[0.15, 0.95] m`），`+Y` 朝机器人左侧（`[-0.55, +0.55] m`，面向底座的操作员右侧），`+Z` 朝上（`z_table_m` 通常在 `[-0.03, +0.05] m`）。`left` 与 `right` 均以**机器人自身视角为准（而非面向底座的操作员视角）**——向人类提示时务必同时注明两者。
* **关节、夹爪与工具中心点（TCP）：** `state_16d` 顺序为 `[left_q1..q7, left_grip, right_q1..q7, right_grip]`（`{side}/fr3_joint1..7`）。TCP 位于 `{side}/robotiq_gripper_{side}/pinch_site`（默认 `tcp_offset_z_m` 为 `0.145 m`；`Y_site` 为夹爪闭合轴，`X_site` 沿指垫宽度方向、与跨夹圆柱轴线平行，`Z_site` 为接近轴）；夹爪 `0.0 = 85 mm 全开`，`1.0 = 0 mm 全闭`（空夹堵转在 `0.82–0.91`）。
* **4 路标准 RGB 图像流（`1280x720` USB/UVC）：** `head_camera_left`、`head_camera_right`（由 `2560x720` ZED Mini 双目流拆分）、`wrist_camera_left`、`wrist_camera_right`（`{side}/wrist_camera/wrist_camera_{side}` D405）。
* **Python / `uv` 环境（`pylibfranka`）：** `pylibfranka` 为 Python `3.9–3.12` 提供预编译 Linux x86_64 wheel（[bringup.py](scripts/bringup.py) 中声明了 `requires-python = ">=3.9,<3.13"`）。直接运行 `uv run scripts/bringup.py ...`，或为自定义任务脚本传入 `uv run --python 3.12 <task_script>.py` / 使用 `--python 3.12` 创建 `.venv`。
* **软件架构（`Fr3DuoRobot` -> `Fr3DuoRealBackend` / `Fr3DuoSimBackend` -> 硬件控制器 + 服务层）：**
  1. **机器人与后端：**
     * [fr3_duo_robot.py](scripts/fr3_duo_robot.py)：`Fr3DuoRobot(cfg, mode="sim"|"hardware", dry_run=False, read_only=False)` 上下文管理器，通过 `Fr3DuoSafetyChecker` 校验所有运动并分发至 `Fr3DuoRealBackend` 或 `Fr3DuoSimBackend`（支持 `observe_scene`、`read_state`、`recover_errors`、`render_sim_cameras`、`activate_grippers`、`move_gripper`、`move_arm_waypoints`、`move_bimanual_waypoints`、`move_cartesian_until_contact` -> `ContactMoveResult`、`home`、`record_episode`、`start_recording`、`stop_recording`）。在 `mode="hardware", dry_run=False` 下传入 `read_only=True` 可通过 `observe_scene()` / `record_episode()` 采集实时 FCI 状态与真实 USB 帧，同时在结构上以 `RuntimeError` 阻断一切驱动。每当需要同步的实时关节角、FK 位姿、全部 4 路相机 RGB 帧、OpenCV 相机标定（`K`、`T_base_cam`）及桌面边界时，**务必直接调用 `robot.observe_scene(*, output_dir=None, width=1280, height=720)`**——切勿手写杂糅 `Fr3DuoCameraController`、`read_arm_joints_or_rest` 和 `get_camera_calibration_opencv` 的自定义 `observe_scene.py`。它在 `mode="sim"`、`mode="hardware", dry_run=True` 与 `mode="hardware", dry_run=False` 下行为完全一致（在实机上惰性打开/复用 `Fr3DuoCameraController` 并在 `robot.close()` 时妥善关闭），返回 `{"timestamp_s", "mode", "dry_run", "state", "state_16d", "frames", "camera_meta", "calibration", "z_table_m", "table_box_bounds", "saved_paths"}`（传入 `output_dir` 时同时保存 4 张流 PNG、`contact_sheet_2x2.png` 与 `observation.json`）。`Fr3DuoRealBackend` 会读取 `state.current_errors` 并在可恢复错误/保护触发时尝试调用 `pylibfranka.Robot.automatic_error_recovery()`；扩展 `pylibfranka` 或实机后端特性时应同步更新 `fr3_arm_controller.py` + `fr3_duo_robot.py`。
     * [fr3_recording.py](scripts/fr3_recording.py)：`EpisodeRecorder`（`with robot.record_episode(out_dir, fps=10.0) as rec:` + `rec.set_phase(...)` / `rec.log_state(...)`）、`load_recorded_episode` 及 `replay_episode_in_sim`（由 `fr3_duo_robot.py` 重新导出）。以线程安全方式录制 `2x2` `episode_mosaic.mp4`、`episode_frames.jsonl`、`episode_summary.json`、`first_frame.png` 与 `last_frame.png`，不与 `ArmWorkerProcess` 或 RS-485 夹爪轮询冲突，并支持离线 MuJoCo 运动学回放。
     * [fr3_session.py](scripts/fr3_session.py)：`Fr3Session(Fr3DuoRobot(...), record_dir=...)` 与 `PhaseResult`。在多阶段任务全程保持 `Fr3DuoRobot`、预热的 `RobotArmPlanner` 实例（`session.planner("left"|"right", gripper_cmd=0.0)`）、`AbortWatcher` 及可选的 `EpisodeRecorder` 处于打开状态；`session.run_phase(name, step, *, until=None, every_s=0.0, max_retries=0)` 自动标注 `recorder.set_phase(name)`、轮询 `abort_watcher` 并通过 `until` 校验完成与重试。
  2. **硬件控制器：**
     * [fr3_arm_controller.py](scripts/fr3_arm_controller.py)：核心 `pylibfranka` 封装（独立 1 kHz FCI 工作进程 `ArmWorkerProcess`、`read_pylibfranka_state`、`recover_pylibfranka_errors`、`audit_arm_desk_config`、`validate_arm_readiness`、`probe_arm_readonly`、`read_arm_joints_or_rest`）。
     * [robotiq_gripper_controller.py](scripts/robotiq_gripper_controller.py)：`RobotiqGripper`、`RobotiqStatus`、`resolve_serial_ports`、`select_gripper_ports`。
     * [fr3_camera_controller.py](scripts/fr3_camera_controller.py)：`Fr3DuoCameraController`（帧新鲜度 `<= 0.30 s`，并排 ZED 双目流拆分）、`CameraCalibration`、`render_contact_sheet`、`discover_uvc_devices`、`check_linux_usb_permissions`。
  3. **服务与共享工具：**
     * [fr3_config.py](scripts/fr3_config.py)：`RobotConfig`、`ArmConfig`、`ArmsConfig`、`CamerasConfig`、`DEFAULT_CONFIG_PATH`、`default_robot_config`、`load_robot_config`、`save_robot_config`、`normalize_robot_config`、`table_box_bounds`、`validate_robot_config_complete`、`detect_preempt_rt`、`resolve_realtime_config`。
     * [fr3_mjcf.py](scripts/fr3_mjcf.py)：`build_fr3_duo_spec(cfg)` 与 `build_fr3_duo_mjcf(cfg)`（唯一标准 Menagerie `MjSpec` 构建器 + 稀疏 GitHub 缓存）、`DEFAULT_REST_POSE_RAD`。
     * [fr3_kinematics.py](scripts/fr3_kinematics.py)：`compute_arm_fk`、`compute_arm_pinch_from_flange`、`estimate_external_wrench_base`、`get_camera_calibration_opencv`、`project_base_points_opencv`。
     * [fr3_safety.py](scripts/fr3_safety.py)：`FR3_HW_MAX_VEL_RAD_S`、`FR3_HW_MAX_ACC_RAD_S2`（J1–J2 为 `7.5`，J3–J7 为 `9.5`）、`FR3_HW_MAX_JERK_RAD_S3`（`3500` / `4500`）、`MIN_INTER_ARM_CLEARANCE_M`（`0.030`）、`generate_quintic_trajectory`、`validate_joint_waypoints`、`AbortWatcher`、`Fr3DuoSafetyChecker`。

## 3. 技能组合映射（`rgb-object-localization` -> `motion-planning` -> `fr3_duo_robot` -> `visual-servoing` / `iteration`）

* **感知与规划（`rgb-object-localization`、`motion-planning`、`visual-servoing`）：** 调用 `obs = robot.observe_scene()`，将 `obs["calibration"]`（`K`、`T_base_cam`）传入 `ray_plane_contour_pose`，将 `build_fr3_duo_mjcf(cfg)` 传入 `mp.RobotArmPlanner(..., arm="left"|"right")`（配合 `add_other_arm_to_scene`），并将 `wrist_camera_{side}`（`intrinsics_tuple`、`T_ee_cam`）传入 `ibvs.Ibvs`。
* **迭代与 Studio / 仿真（`iteration`、`mujoco-studio-sidecar`、`sim2real-gauntlet`）：** 编写带 4 路相机 MP4 录制的分阶段脚本；通过 `fr3_mjcf.build_fr3_duo_spec` 构建交互式 Studio 场景（见 [mujoco_sim.md](references/mujoco_sim.md)）或离线评测。
* **多阶段会话（`Fr3Session`）：** 对于多阶段任务，优先使用 `with Fr3Session(Fr3DuoRobot(cfg, mode=...), record_dir=...) as session:`，而不要每个阶段重新连接 `Fr3DuoRobot` 或重建 `RobotArmPlanner`（参见 [multi_phase_task_execution.md](references/multi_phase_task_execution.md)、[scene_understanding.md](references/scene_understanding.md)）；使用 `session.planner("left"|"right")` 和 `session.run_phase(name, step, until=...)` 以保持 `history` 与分阶段标注的 2x2 MP4 统一连贯。
* **边界 `q_rad` 同步（`R5`）：** 跨越技能边界（`visual-servoing` / `ibvs` -> `motion-planning`）或在机械臂与夹爪调用之间（`move_gripper()` -> `move_arm_waypoints` / `move_bimanual_waypoints` / `plan_cartesian_stroke`）务必重新读取 `q_now = robot.read_state()[arm]["q_rad"]`。开合夹爪或桌面接触都会使机械臂产生微小偏转，而当 `waypoints[0]` 偏差 `> 1e-4 rad` 时 `Fr3DuoRobot` 会自动前置实时 `q_start`——因此复用夹爪动作前缓存的 `q_at_grasp` 作为 `waypoints[0]` 可能导致机械臂意外扎向桌面并触发 `cartesian_reflex`。

相对于 `skills/fr3-duo-control/` 导入同级 `robotics` 脚本（`../rgb-object-localization/scripts`、`../motion-planning/scripts`、`../visual-servoing/scripts`；组合 `motion-planning` 时通过 `--with pillow --with scipy` 或 `.venv` 引入 `pillow` 和 `scipy`）：

```python
from pathlib import Path
import sys
import tempfile

_SKILLS_DIR = Path(__file__).resolve().parents[2]
for rel in ("fr3-duo-control/scripts", "motion-planning/scripts", "rgb-object-localization/scripts", "visual-servoing/scripts"):
  sys.path.insert(0, str(_SKILLS_DIR / rel))

from fr3_config import load_robot_config
from fr3_mjcf import build_fr3_duo_mjcf
from fr3_duo_robot import Fr3DuoRobot
from fr3_safety import clamp_q_to_padded_limits
import motion_planner as mp
import rgb_localization
import ibvs

cfg = load_robot_config("config/robot_config.json")
_, mjcf_xml = build_fr3_duo_mjcf(cfg)
tmp_xml = Path(tempfile.mkdtemp(prefix="fr3_mp_")) / "fr3_duo.xml"
tmp_xml.write_text(mjcf_xml, encoding="utf-8")
left_planner = mp.RobotArmPlanner(mjcf_path=str(tmp_xml), arm="left", gripper_cmd=0.0)
scene = mp.Scene3D()
with Fr3DuoRobot(cfg, mode="sim") as robot:  # pass dry_run=True to validate real moves offline first
  obs = robot.observe_scene()  # pass output_dir=... to also write 4 PNGs, contact_sheet_2x2.png, observation.json
  state, frames, cal = obs["state"], obs["frames"], obs["calibration"]
  bounds = obs["table_box_bounds"]
  scene.add_aligned_box("table", center=bounds["center"], half_extents=bounds["half_extents"], group="table")
  left_planner.add_other_arm_to_scene(scene, other_arm_q=state["right"]["q_rad"], other_gripper_cmd=state["right"]["gripper_ratio"])

  # 1. Localize target (OpenCV T_base_cam on frames["head_camera_left"]) or triangulate (MuJoCo mj_pose for mp.*)
  pose_3d = rgb_localization.ray_plane_contour_pose(mask_u8, cal["head_camera_left"]["K"], cal["head_camera_left"]["T_base_cam"], z_plane_m=obs["z_table_m"])
  table_pt = mp.intersect_ray_plane(640.0, 360.0, cal["head_camera_left"]["mj_pose"], cal["head_camera_left"]["mp_intrinsics"], plane_z=obs["z_table_m"])

  # 2. Plan & execute sparse waypoints (clamping J4 safety margin to [−2.9421, −0.2518])
  plan = left_planner.plan_arm(scene, state["left"]["q_rad"], q_pregrasp)
  safe_wps = [clamp_q_to_padded_limits(q).tolist() for q in plan["waypoints"]]
  robot.move_arm_waypoints("left", safe_wps)

  # 3. Close-range eye-in-hand IBVS alignment before grasp
  ibvs_left = ibvs.Ibvs(*cal["wrist_camera_left"]["intrinsics_tuple"])
  step = ibvs_left.compute_step(u, v, z_depth, u_goal, v_goal, cal["wrist_camera_left"]["T_ee_cam"])

  # 4. Grasp and re-read live q_rad before planning lift/retract across skill/gripper boundaries
  robot.move_gripper("left", 1.0)
  state_now = robot.read_state()
  q_now = state_now["left"]["q_rad"]
  lift_plan = left_planner.plan_cartesian_stroke(q_now, lift_pos, scene=scene)
  if not lift_plan["solved"]:
    raise RuntimeError(f"Lift plan failed: {lift_plan}")
  robot.move_arm_waypoints("left", [clamp_q_to_padded_limits(q).tolist() for q in lift_plan["waypoints"]])
```

## 4. 场景 VQA 与 Decisions API 判定门禁（[fr3_vqa.py](scripts/fr3_vqa.py)）

* **`ask_scene_vqa(obs, question, cameras=...)`：** 通过 `google-genai`（默认 `gemini-4-hydrogen`）针对 `observe_scene()` 帧与机器人状态执行开放式多模态视觉问答（VQA）。
* **`decide_scene(obs, questions, cameras=..., resolution="medium")`：** 通过 `client.decisions.create(model="gemini-decision-1", ...)`（零输出 token）执行闭集校准的是/否（`noul`）、多选（`choice`）与打分（`score`）判定门禁，用于抓取验证、机械臂分配路由以及稳定性/间隙检查。
* **离线 VLM 回退（未设置 `GEMINI_API_KEY` 或未安装 `google-genai`）：** 两个函数均会将 `head_camera_*.png`、`wrist_camera_*.png`、`contact_sheet_2x2.png`、`observation.json` 以及 `vqa_request.json` / `decision_request.json` 写入 `output_dir`（默认为阶段 VQA 日志目录）并返回 `status="fallback_saved"`，以便宿主智能体直接通过 `read_file` 审阅图像。
