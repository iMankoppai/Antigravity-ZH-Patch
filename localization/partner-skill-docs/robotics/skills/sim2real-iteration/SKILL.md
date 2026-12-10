---
name: sim2real-iteration
description: >-
  指导严谨的 MuJoCo 机器人 sim-to-real 控制器迭代，结合 robosim_gauntlet 验证、预检场景/目标审计、
  确定性回合分叉重演、配对公共随机数（CRN）以及对抗性机器人评审。仅用于迭代 MuJoCo 机器人操作控制器、
  排查接触/安全故障或比较候选控制器。请勿用于 RL 训练（请用 mujoco-playground-rl）或非机器人调优。
metadata:
  publisher: google
---

# Sim-to-Real 控制器迭代流程

在面向实体部署调优或调试操作控制器时，将本技能与 `sim2real-gauntlet`（将 `src/robosim_gauntlet` 加入 `sys.path`）搭配使用。绝不可凭单种子运行、仅测 `T0` 或非配对 rollout 宣称性能提升。参考示例：`../sim2real-gauntlet/examples/playground_tasks.py` 与 `../sim2real-gauntlet/examples/color_blob_ik_controller.py`。

## 迭代闭环

1. **预检门禁（Preflight gate）**：开始迭代前，先审计编译后的 `MjModel` 物理特性以及正/反例目标对照（关节式夹具使用 `safety.goal_setter`）：
   ```bash
   python -m robosim_gauntlet.cli --task-py=../sim2real-gauntlet/examples/playground_tasks.py --robot=yam --tasks=cube_in_bowl --preflight-only
   ```
   修复报告中的全部问题（操作物焊死约束、非机器人执行器、操作物 margin/gap、接触覆盖，或恒真/永假 `task.success`）。
2. **无特权控制器契约**：在进程外驱动 `proxy.RemoteDeviceLayer(os.environ["GAUNTLET_URL"])`（或在进程内通过 `wrappers.AllowlistWrapper` 封装 `fn(dl)`），且仅使用 `task.deployment_keys()` 与 `<cam>_timestamp`。遇到 `T4` 终止性故障（`camera_freeze` 或 `dead_gripper`）时，观测故障发生后的状态并以 `{"status": "abort", "fault": "<fault>"}` 退出；在无激活故障时中止将以 `spurious_abort` 判负。
3. **内循环诊断（`episode.fork`）**：检查 `result.grade.violations`、`result.grade.metrics` 与 `result.log`（`poses_at`、`FORCES`）以定位最早的根因故障 tick，随后在完全相同种子的 `T0`-`T4` 物理环境中确定性重放至该 `tick`，并无缝移交给候选命令或可调用对象：
   ```python
   forked = episode.fork(result, task, tick, candidate_cmd_or_fn)
   ```
   完成分叉调试后，务必通过全回合批量扫描验证修复效果。
4. **配对 CRN 爬山优化**：设置 `GAUNTLET_CRN_SECRET`（`>= 16` 字节）启用 HMAC 锁定的评测，并在完全相同的 `--task-py`、`--robot`、`--tiers=T0,T1,T2,T3,T4`、`--episodes` 和 `--seed` 下对比基线（`v0`）与候选版本（`v1`）：
   ```bash
   GAUNTLET_CRN_SECRET="$KEY" python -m robosim_gauntlet.cli \
     --task-py=../sim2real-gauntlet/examples/playground_tasks.py --robot=yam \
     --compare-controller="$V0_CMD" --controller="$V1_CMD" \
     --tiers=T0,T1,T2,T3,T4 --episodes=4 --seed=0 --output-json=/tmp/crn.json
   ```
   也可通过 `--baseline-json=v0.json --candidate-json=v1.json` 对比已保存的运行结果。裁决（`scorecard.compare`）：`INVALID`（修复密钥/种子/`scene_sha256` 不一致）、`WORSE`（立即回退；安全性退步将一票否决任务指标提升）、`INDISTINGUISHABLE`（保留更简洁的控制器，或增加 `--episodes` 以达到 >= 6 对不一致样本）、`BETTER`（仅在通过 [critic_rubric.md](references/critic_rubric.md) 评审后晋升，随后运行 `--mode=real --mcap-log-dir=...`）。
