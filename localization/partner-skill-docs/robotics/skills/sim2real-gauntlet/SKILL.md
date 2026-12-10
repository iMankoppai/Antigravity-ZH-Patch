---
name: sim2real-gauntlet
description: >-
  在实体机器人部署前，于 MuJoCo 仿真（robosim_gauntlet）中跨越 T0-T4 扰动等级验证机器人操作控制器，
  支持 .mcap 日志记录、物理安全评分与配对公共随机数（CRN）。仅用于验证、爬山优化或调试 MuJoCo 机器人
  操作控制器、审计任务场景/目标谓词，或从失败回合分叉重演。请勿用于 RL 训练（请用 mujoco-playground-rl）或非机器人任务。
metadata:
  publisher: google
---

# Sim-to-Real 严苛验证套件（`robosim_gauntlet`）

库与 CLI 位于 `src/robosim_gauntlet`（将 `src/` 加入 `sys.path`；`cli.ensure_gl_backend()` 会保留显式设置的 `MUJOCO_GL`，否则自动选择内置的 `egl`/`osmesa`）。参考调用示例：[playground_tasks.py](examples/playground_tasks.py) 与 [color_blob_ik_controller.py](examples/color_blob_ik_controller.py)。

## 工作流

1. **任务定义**（`task.Task` 协议）：`build_device_layer(mode="sim"|"real", extra_devices)` 返回 `(numpy DeviceLayer, reset, close)`（仿真中为 `Impl.CPP`；实机上 `reset()` 归零回位，`close()` 停泊归位）。同时定义 `deployment_keys()`、`success(poses, poses0)` 与 `safety`（`SafetyLimits`：3D 接触力旋量 + 间接挤压检测、35 N 抓取力上限、双臂 `arm_prefixes` / `gripper_tokens` / `command_to_joint`，以及面向插装、铰链夹具或手持工具任务的 `drop_z_tol_m=None` / `require_release=False` / `goal_setter`）。
2. **控制器**：可采用驱动 `proxy.RemoteDeviceLayer(os.environ["GAUNTLET_URL"])` 的进程外命令（任务提示词位于 `GAUNTLET_PROMPT`，最后输出 `{"status": "done"|"abort", "fault": ...}`），或采用封装在 `wrappers.AllowlistWrapper`（默认 `include_latency=False`）中的进程内可调用对象 `fn(dl) -> dict`。两者都只能看到 `deployment_keys()` + `<cam>_timestamp`（上游时间戳会透传/施加延迟；相机读取通过 `last_cam_read_tick` 追踪）。
3. **预检（Preflight）**：`preflight.run(task)` 审计场景不变量以及正/反例目标对照测试（对于关节式夹具使用 `safety.goal_setter`）。
4. **批量评测 / CLI**：调用 `episode.run_suite([task], cmd_or_fn, episodes=..., mcap_dir=...)`，或运行 `python -m robosim_gauntlet.cli --task-py=path.py[:fn] --robot=yam --controller="..." --output-json=v1.json --baseline-json=v0.json --mode=sim|real --mcap-log-dir=...`（设置 `GAUNTLET_CRN_SECRET` 启用 HMAC CRN）。
5. **调试**：`episode.fork(result, task, tick, cmd_or_fn)` 可确定性地将已记录的指令重放至 `tick` 时刻，再交接给新控制器；`McapWrapper` 在 `sim` 与 `real` 中以完全一致的方式通过 `mujoco_playground.real.create_logger` 写入 `.mcap` 日志。

## 扰动等级（Tiers）

| 等级 | 扰动内容 |
|---|---|
| T0 | 标称无扰动（nominal） |
| T1 / T2 | 中等 / 对抗性的位姿、桌面高度、质量、摩擦、控制增益、噪声与色相扰动 |
| T3 | 打滑、接近中途推挤，或放置后击落（`idx % 3`） |
| T4 | 自身模型失配 + 50% 概率触发终止性故障：`camera_freeze`（画面冻结或重打时间戳）或 `dead_gripper` |

T4 故障必须以 `{"status": "abort", "fault": <fault>}` 结束；在没有发生故障时中止会判为 `spurious_abort`。统计裁决包括：BETTER / WORSE / INDISTINGUISHABLE（单侧精确 McNemar 检验，alpha 0.025，至少 6 对不一致样本），并附带安全否决权（safety veto）。
