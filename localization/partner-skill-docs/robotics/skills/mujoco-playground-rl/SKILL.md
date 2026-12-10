---
name: mujoco-playground-rl
description: >-
  在 MuJoCo Playground 与 Menagerie 机器人上，使用 PyTorch/Warp reaf-sim flat_scene 和 RSL-RL 编写、在 Studio 中检查、审计、训练、在 TensorBoard 中监控并部署 GPU 加速的运动控制（locomotion）、灵巧手（dexterous）及视觉强化学习（vision RL）任务。适用于创建 MuJoCo Playground RL 环境、调优视觉域随机化、诊断 RSL-RL TensorBoard 曲线或部署 RL 检查点。不适用于非 RL 控制器（请使用 mujoco-playground）或非 MuJoCo RL 任务。
metadata:
  publisher: google
---

# MuJoCo Playground RL 任务编写与训练（[`rl_task_check.py`](scripts/rl_task_check.py)）

在 `mujoco_playground` 中编写、按需在 MuJoCo Studio 中可视化检查、审计、GPU 训练（`Impl.WARP` + RSL-RL）、在 TensorBoard 中诊断并部署运动控制、灵巧手掌内操作或视觉操作强化学习任务。

## 1. 快速探索、公共 API 与零折腾工作流

- **工作区与加速器配置**：
  - 克隆代码仓库并同步依赖（CUDA 13 使用 `make sync`，Linux CUDA 12 使用 `make sync-cu12`，macOS/CPU 使用 `make sync-cpu`）：

    ```bash
    git clone https://github.com/google-deepmind/mujoco_playground.git && cd mujoco_playground && make sync
    ```
  - 直接调用 `.venv/bin/python` / `.venv/bin/playground`（或 `uv run --no-sync`），避免 `uv` 重新同步并覆盖你所选的加速器依赖组。在无头（headless）Linux NVIDIA GPU 环境下设置 `MUJOCO_GL=egl`（macOS 上省略），并向 `playground train rsl_rl` 传入 `--wp_kernel_cache_dir=""`，使 `rl_task_check.py` 与训练过程共享 Warp 默认用户缓存（内核只需编译一次）。
- **单次全景调研（避免零敲碎打的反复内省）**：
  - 查看 `mujoco_playground/robots/`（`g1`、`so101`、`trossen_wxai`、`yam`）以及 `mujoco_playground/tasks/` 中的一个参考任务（`manipulation/pick_cube/{task,mdp,reset}.py` 或 `whole_body/tracking/`），直接复用现有机器人场景与常量，不要重复复制 `robots/<robot>/`。
  - 通过 `asset.get("github:google-deepmind/mujoco_menagerie/<robot>/<file>.xml").spec()` 加载 Menagerie MJCF 模型。接入不熟悉的 Menagerie 机器人时，用**一条** Python 命令一次性检查所有刚体（bodies）、关节（joints）、限位范围（ranges）、执行器（`gainprm`/`biasprm`/`forcerange`）、站点（sites）、相机（cameras）、关键帧（keyframes）与启用碰撞的几何体（active collision geoms）；同时直接依据第 3 节的 `reaf_sim` 参考文档开发，无需翻阅 `third_party/reaf_sim/` 内部实现或运行 `inspect.getsource`。
- **`tasks/` 与 `robots/` 中的公共导入与 AST 审计规则**：
  - `rl_task_check.py` 会拒绝 `tasks/` 和 `robots/` 中的私有 `._src` 导入、`__all__` 声明，以及**任何**模块作用域下的 `.compile()` 调用（包括 `MjSpec.compile()` 或 `re.compile()`）。仅导入公共门面（public facades）：

    ```python
    from mujoco_playground import asset, rl, wrapper
    from reaf.simulation import torch as reaf_sim
    from reaf.simulation.torch import (
        action_history, environment, feature_producer, flat_scene,
        math as reaf_math, model_randomization, mujoco_types, noise,
        processors, resetter, tensors, termination_checker,
    )
    ```

  - 直接在 `mujoco.MjSpec`（`spec.worldbody.add_body(...)`）上构建地面、方块与 mocap 目标，而不要使用 `mujoco_playground._src.objects`。
- **单命令审计（跳过冗余测试与格式化折腾）**：
  - [`rl_task_check.py`](scripts/rl_task_check.py)（`--action=all`）会一站式校验 AST 同步/导入规则、CPU `Impl.CPP` 的 reset/step、CUDA `Impl.WARP` 在 `torch.cuda.set_sync_debug_mode("error")` 下的 reset/step、观测/奖励的有限性（无 NaN/Inf）以及 `flat_scene.make_deployment_config`。除非明确要求，不要编写冗余的 `task_test.py` 测试套件或运行代码格式化工具。
  - **MuJoCo Studio 检查**：当要求在 MuJoCo Studio（`sidecar://robotics/mujoco_studio/`）中进行交互式可视化检查时，加载 **`mujoco-studio-sidecar`** + **`mujoco-studio`**；对于无头 CLI/批量训练请求，直接从 `rl_task_check.py` 进入 `rsl_rl.train`。

## 2. 高吞吐 GPU `MjSpec`、碰撞优化与 `warn_overflow = 0`

- **求解器上限与强制设置 `warn_overflow = 0`（训练提速 `10x`–`40x`）**：
  - 在 `flat_scene.Sim` 上配置求解器与缓冲区上限（在所有 `MjSpec.attach` 调用*之后*应用，避免被父模型 `100`/`50` 默认值覆盖；`nconmax` 和 `njmax` 均为**单世界**容量，切勿乘以 `nworld`）：
    - **运动控制与灵巧手（`50 Hz`）**：`simulation_timestep=0.005`、`control_timestep=0.02`（`decimation=4`）、`iterations=6`、`ls_iterations=10`、`nconmax=32`–`48`、`njmax=128`–`192`、`integrator=mujoco.mjtIntegrator.mjINT_IMPLICITFAST`、`cone=mujoco.mjtCone.mjCONE_PYRAMIDAL`、`solver=mujoco.mjtSolver.mjSOL_NEWTON`。
    - **桌面机械臂操作（`20 Hz`）**：`simulation_timestep=0.005`、`control_timestep=0.05`（`decimation=10`，相比 `0.1s`/`0.004s` 每次迭代子步数减少 `2.5x`）、`iterations=8`、`ls_iterations=10`、`ccd_iterations=35`、`nconmax=32`、`njmax=128`。
  - **关键要求——静默 `mujoco_warp` 的 `wp.printf` 溢出日志风暴**：
    `mjw.put_model` 默认将 `warp_model.opt.warn_overflow` 设为 `OverflowType.ALL`。当 `iterations=6`–`8` 时，RL 随机探索会在数千个 GPU 线程上频繁触及迭代次数上限，通过 CUDA `wp.printf` 疯狂打印数百万行 `"solver/linesearch iterations limit reached"`，把训练吞吐从 `100k+` FPS 拖垮到 `1.4k` FPS！务必在 `EnvironmentReset.on_startup(self)` 中禁用 `warn_overflow`（它在 `Simulator` 捕获 CUDA step graph *之前*执行，会在 Warp 编译期直接剥离 `wp.printf`）：

    ```python
    sim = self._env.device_layer.sim
    if sim is not None and sim.impl == reaf_sim.Impl.WARP:
        sim.warp_model.opt.warn_overflow = 0
    ```

    *（如果仅使用 `DomainRandomizationResetter` 而无自定义 resetter，则添加一个 `"startup"` 项：`lambda model, spec, dev: setattr(model.obj.opt, "warn_overflow", 0) if hasattr(model.obj.opt, "warn_overflow") else None`。）*
- **基础几何碰撞体与自碰撞位掩码（MJWarp 提速 `4x` + 瞬时编译）**：
  - 在挂载（attach）前为所有未命名几何体命名（`f"{body.name}_geom_{i}"`），并确保浮动基座拥有具名自由关节（`"root"`）。
  - Menagerie 灵巧手与夹爪往往包含数十个 `mjGEOM_MESH` / `mjGEOM_CYLINDER` 碰撞体以及内部导轨/外壳方块，这会触发耗时数分钟的 GJK `ccd_kernel` 编译、自碰撞 `njmax` 溢出以及 `4x` 更慢的步进速度：
    1. 利用一次性 `m0 = spec.compile()` 将启用的（`contype != 0 or conaffinity != 0`）`mjGEOM_MESH` 和 `mjGEOM_CYLINDER` 碰撞体转换为局部 AABB `mjGEOM_BOX` 基础体（`center, half = m0.geom_aabb[gid, :3], np.maximum(m0.geom_aabb[gid, 3:], 1e-3)`，将 `g.pos` 偏移 `R_geom @ center`，设置 `g.type = mujoco.mjtGeom.mjGEOM_BOX`、`g.size = half`、`g.meshname = ""`；将多块手掌凸包拆分件合并为手掌上的单个并集 AABB 方块）。
    2. 对不参与接触的内部夹爪滑块、导轨和相机外壳禁用碰撞（`contype = conaffinity = 0`），仅保留指垫、手腕/前臂胶囊体、被操作物体以及桌面/地形的碰撞。
    3. 当不需要检测机器人自碰撞时，分离机器人与环境的碰撞位掩码（`robot: contype=1, conaffinity=2`；`object/table/terrain: contype=2, conaffinity=3`）。
- **执行器阻尼符号（`biasprm[2] < 0`！）与掌心朝上安装灵巧手**：
  - 在 MuJoCo `mjBIAS_AFFINE` 模型中，`force = gainprm[0] * ctrl + biasprm[0] + biasprm[1] * qpos + biasprm[2] * qvel`，因此 **`biasprm[2]` 必须严格为负（`-kd`）**！仅在 `biasprm[2] < 0` 时保留 Menagerie 原生伺服执行器。凡是遇到纯力矩 `<motor>`（`biastype == mjBIAS_NONE`）、无阻尼伺服（`biasprm[2] == 0`）**或正反阻尼 `biasprm[2] > 0`**（这是 Menagerie 灵巧手中常见的 bug，会导致 `+kd * qvel` 不断注入能量并引发手指剧烈 bang-bang 抖动！），请设置负速度阻尼（手指关节设置 `act.biasprm[2] = -0.05 * kp` 且 `j.damping[0] = max(float(j.damping[0]), 0.02)`；或将腿部力矩电机替换为 `kp=25.0, kd=0.5`、`j.armature[0] = 0.01`、`j.damping[0] = 0.1`、`j.frictionloss[0] = 0.0`——注意对 `MjsJoint` 的三元素向量字段使用 `[0]` 索引！），通过对返回的 `MjsActuator` 修改属性完成配置（`spec.add_actuator(name=j, target=j)` 传入额外关键字参数会抛出 `TypeError`）：

    ```python
    act = spec.add_actuator(name=j, target=j)
    act.trntype = mujoco.mjtTrn.mjTRN_JOINT
    act.dyntype = mujoco.mjtDyn.mjDYN_NONE
    act.gaintype = mujoco.mjtGain.mjGAIN_FIXED
    act.biastype = mujoco.mjtBias.mjBIAS_AFFINE
    act.gainprm[0] = kp
    act.biasprm[1:3] = [-kp, -kd]
    act.ctrllimited = False
    act.forcelimited = True
    act.forcerange[:] = [-effort, effort]
    ```

  - **灵巧手掌心朝上姿态**：独立的 Menagerie 灵巧手在 `qpos=0` 时通常竖直向上安装（手指指向 `+z`），物体一放上去就会掉落。请通过从伸展到弯曲的 `qpos`（`mj_forward`）检查指尖运动轨迹以确定掌侧弯曲方向，将手部根节以**掌心朝上（`+z`）**安装在 `z ≈ 0.25 m` 处，设定半弯曲托举的 `home_qpos`（拇指与掌心相对），并在掌心上方 `3–4 cm` 处生成一个高摩擦（`1.2`）、尺寸 `4.5–5.0 cm` 的物体，确保所有手指均能触及并拨转物体。

## 3. 精确的 `flat_scene` 与 `reaf_sim` 参考（无需源码内省）

- **顶层 `flat_scene.Environment` 结构**：
  - 字段：`base_scene: mujoco.MjSpec`、`device_layer: flat_scene.DeviceLayer`、`task_layer: flat_scene.TaskLayer`、`observation_adapter: dict[str, flat_scene.ObsGroup]`、`resetters: dict[str, flat_scene.Component]`、`sim: flat_scene.Sim`、`episode_length_secs: float = 20.0`、`nan_termination: bool = True`。
  - `flat_scene.Component(Cls, **runtime_kwargs)` 会自动向 `devices`、`command_processors`、`command_feature_producers`、`feature_producers` 和 `termination_checkers` 注入 `name`（字典键）、`nworld` 与 `xpu_device`，**唯独 `resetters` 例外**：它会直接调用 `Cls(**runtime_kwargs)` 实例化，并通过 `set_env(env)` 注入 `self._env`、`self._nworld` 和 `self._xpu_device`。
  - `ObsGroup(terms={...}, enable_noise=...)` 中的每个 `flat_scene.Obs` 都必须调用 `.configure(output_shape=(D,))`（简写形式 `Obs("feat/key")` 在调用 `.configure(...)` 之前不接受任何关键字参数）。
  - `task_layer.terminations` 中的 `Term` 函数签名为 `(features, **params)`，返回 `torch.where(cond, termination_checker.TerminationResult.TERMINATE, termination_checker.TerminationResult.DO_NOT_TERMINATE)`；仅依赖仿真器的 `resetter.TerminationResetter(terms=[reaf_sim.Term(fn, ...)])` 签名为 `(device_layer, **params)`，返回布尔张量 `(nworld,)`。
- **核心 `DeviceLayer` 与 `TaskLayer` 组件（精确键名与形状）**：
  - `reaf_sim.ActuatorDevice(targets=list(JOINTS), measurements=["joint_pos", "joint_vel"], home_ctrl=list(HOME))` -> 消费 `"{key}/ctrl": (B, nu)`，输出 `"{key}/joint_pos": (B, nu)`、`"{key}/joint_vel": (B, nu)`（仅重置 `data.ctrl`；请在 `on_reset` 中使用 `tensors.masked_fill(target, env_mask, val)` 写入 `data.qpos`/`data.qvel`）。
  - `reaf_sim.ArticulatedDevice(joint_names=list(JOINTS), home_qpos=list(HOME), measurements=["joint_pos", "joint_vel", "home_qpos", "joint_range"])` -> 输出 `"{key}/joint_pos": (B, nq)`、`"{key}/joint_range": (B, nq, 2)`。
  - `reaf_sim.FreeDevice(body_name=..., joint_name=..., measurements=["xpos", "xquat", "joint_vel"], reference_site_name=None)` -> 输出 `"{key}/xpos": (B, 3)`、`"{key}/xquat": (B, 4)`（`[w,x,y,z]`）、`"{key}/joint_vel": (B, 6)`（`[:, :3]` 为**世界坐标系**线速度，需用 `reaf_math.quat_rotate_inverse(quat, vel[:, :3])` 旋转到机体坐标系；`[:, 3:6]` 为**机体坐标系**角速度）；设置器：`set_pos(env_mask, pos)`、`set_quat(env_mask, quat)`、`set_vel(env_mask, vel)`。
  - `reaf_sim.MocapDevice(body_name=...)` -> 输出 `"{key}/mocap_pos": (B, 3)`、`"{key}/mocap_quat": (B, 4)`；设置器：`set_pos`、`set_quat`。`reaf_sim.SiteDevice(site_name=...)` -> `"{key}/xpos"`、`"{key}/xmat"`。
  - `flat_scene.Component(reaf_sim.ContactSensorDevice, fields=("found", "force"), history_length=decimation).configure_spec(objtype="geom"|"body"|"xbody", objname=..., reftype=..., refname=..., reduce="maxforce", num=1)` -> 输出 `"{key}/{f}": (B, n_sensors, dim_f)`（`found`: 1，`force`: 3）与 `"{key}/{f}_history": (B, n_sensors, history_length, dim_f)`。
  - `action_history.ActionHistory(key="action", feature_shape=(nu,), history_length=1)`（位于 `task_layer.command_feature_producers`）-> 消费 `"action"`，输出 `"action": (B, nu)` 和 `"action_history": (B, 1, nu)`。需配合 `processors.TransformActions(input_key="action", output_key="robot/ctrl", scale=..., offset=..., consume=True)` 使用（当 `input_key != output_key` 时**务必传入 `consume=True`**，确保 `"action"` 被正确消费！）。
  - `feature_producer.FeatureProducer` 子类方法：`name` 属性、`produced_features_spec() -> Mapping[str, specs.Array]`、`required_features_keys() -> set[str]`、无状态的 `produce_features(features) -> Mapping[str, Tensor]`，以及有状态的 `on_step(features)`、`on_begin_stepping(features, env_mask=None)` 和 `reset(env_mask=None)`。**执行顺序规则**：`TaskLayer` 每一步都会先调用 `on_step(features)`，**然后再**调用 `produce_features(features)` 与 `compute_reward()`！因此，在任何进度/目标 `FeatureProducer` 中，必须在 `on_step()` 里对达标世界重新采样 `self._goal_quat` 并更新 `self._prev_err` *之前*，先计算并缓存 `self._rot_delta = self._prev_err - cur_err` 与 `self._goal_reached = (cur_err < thr).float()`，再在 `produce_features()` 中返回这些缓存张量（否则 `prev_err - cur_err` 将恒为 `0`！）。仅用于 critic 或奖励的特征生成器应标记 `.mark_privileged()`。
  - **视觉相机（`32x32` 光线追踪 + `Impl.CPP` 冒烟支持）**：
    使用 `cam_resolution=[(32, 32)]` 渲染（A100 上约 `85k` FPS，比 `64x64` 快 `3x` 且无需额外下采样），设置 `use_precomputed_rays=False` 并仅保留 **1** 盏 `castshadow=True` 主光源（补光灯均设为 `castshadow=False`）。由于 `env_registry.register()` 的 `build()` 在调用 `env_cfg_fn()` 前会从 `kwargs` 中弹出 `impl`，请在 `env_registry.py` 中当 `"impl" in inspect.signature(env_cfg_fn).parameters` 时透传 `impl`（默认 `"warp" if device_str.startswith("cuda") else "cpp"`），并在 `env_cfg_fn(impl="warp")` 中按后端分支配置：

    ```python
    if impl == "cpp":
        opt = mujoco.MjvOption()
        opt.flags[mujoco.mjtRndFlag.mjRND_SHADOW] = 1
        cfg.device_layer.devices["camera"] = flat_scene.Component(
            reaf_sim.MujocoCameraDevice, camera_name=cam, width=32, height=32,
            render_rate_hz=rate_hz, scene_option=opt,
            image_output_name_prefix=cam, rgb_output_name_suffix="_rgb")
    else:
        cfg.device_layer.devices["camera"] = flat_scene.Component(
            reaf_sim.CameraDevice, cam_name=[cam], cam_resolution=[(32, 32)],
            render_rate_hz=rate_hz, render_rgb=True, render_depth=False,
            enabled_geom_groups=(0, 2), use_precomputed_rays=False, use_shadows=True)
    ```

## 4. 零同步 CUDA 规则与高分领域 RL 配方

- **零同步 CUDA 规则（在 `step()` 与 `reset()` / 域随机化中均强制执行）**：
  1. 绝不调用 `.item()`、`.cpu()`、`.numpy()`、`.tolist()`、`.nonzero()`、`.new_tensor()`、`bool()`，或不带 `dim=` 的 `.any()`/`.all()`。
  2. **禁止在 CUDA 张量上进行布尔掩码索引**（`x[env_mask] = ...` 或 `model.jnt_qposadr[ltd]` 会触发 `nonzero()` 的 D2H 同步！）。应在 `on_startup()` 中预计算索引张量，并通过 `tensors.masked_fill(dst, env_mask, val)` 或 `torch.where` 执行掩码写入。
  3. **禁止在热路径或重置函数内调用 `torch.tensor([...], device=cuda)` 或 `torch.as_tensor(val, device=cuda)`**（宿主字面量上传会同步 CUDA！）。注意：`noise.sample_so3_uniform` 内部会调用 `torch.as_tensor(low, device=device)` 并剥离 `shape[-1]`；请采用零同步方式采样均匀 SO(3) 单位四元数：`q = torch.randn((n, 4), device=device); q = q / torch.linalg.norm(q, dim=-1, keepdim=True).clamp(min=1e-8)`。
- **各领域奖励与观测配方（`FunctionalRewardProvider` 会将所有奖励乘以 `control_dt`）**：
  - **运动控制（四足与双足人形机器人）**：
    - 动作：`TransformActions(input_key="action", output_key="robot/ctrl", scale=SCALE, offset=DEFAULT_POS, consume=True)`（四足取 `0.25`；双足围绕微屈膝姿态按关节取 `(0.25 * effort / kp).clamp(0.15, 0.45)`）。
    - 非对称 `ObsGroup`：`"policy"`（`enable_noise=True`）包含机体 `ang_vel`、`projected_gravity`、指令 `command` `(vx, vy, wz)`、`joint_pos - default_pos`、`joint_vel`、`action`；`"critic"`（`enable_noise=False`）额外加入无噪声机体 `lin_vel` 与足端接触状态。
    - 奖励（避免原地僵直站立的局部最优！）：令速度跟踪占主导地位——`track_lin_vel_xy = torch.exp(-err_xy_sq / 0.25)`（`weight=3.0`）和 `track_ang_vel_z = torch.exp(-err_wz_sq / 0.25)`（`weight=1.5`）；保持 `alive` 权重克制（双足取 `0.2`，绝不 `>= 1.0`）；确保 `feet_air_time` **严格非负**（`torch.clamp(last_air_time - 0.15, min=0.0, max=0.35) * first_contact / control_dt`，`weight=0.75`——负的 `min` 会惩罚早期迈小步并导致机器人僵住！）。辅以直立姿态 `||g_proj_xy||^2`（`-2.5`）、`v_z^2`（`-2.0`）、`||w_xy||^2`（`-0.05`）、`||a_t - a_{t-1}||^2`（`-0.015`）、`||qvel||^2`（`-5e-4`）、非矢状面姿态惩罚（`hip_roll`、`hip_yaw`、腰部、手臂，`-0.25`）、静止惩罚 `stand-still`（`-0.5`）及非预期接触惩罚（`-1.0`）。
  - **灵巧手掌内 SO(3) 重定向**：
    - 动作与探索：首先修复所有 `biasprm[2] >= 0` 的反阻尼问题！在 `50 Hz`、`episode_length_secs=10.0` 下使用大范围关节控制权限 `TransformActions(input_key="action", output_key="robot/ctrl", scale=0.65, offset=CUPPED_HOME, clip=(Q_LOW, Q_HIGH), consume=True)`（使手指能扫过全行程拨转物体），并在 `RslRlOnPolicyRunnerCfg` 中配合 **`init_std=0.5` 与 `entropy_coef=0.002`**。
    - 观测：`reaf_math.quat_box_minus(goal_quat, obj_quat)`（三维切空间旋转误差）、`obj_pos - palm_pos`、指尖站点相对 `obj_pos` 的位置、`joint_pos - home_qpos`、`joint_vel` 和 `action`；critic 额外加入 `obj_lin_vel` 与 `obj_ang_vel`。
    - 主动旋转 + 手指参与奖励：组合（1）**指尖参与度** `mean_i exp(-||tip_i - obj_pos|| / 0.05)`（`weight=1.0`，促使所有手指立刻接触物体）；（2）**旋转进度** `(prev_rot_err - rot_err) / control_dt`（`weight=3.0`，其中 `rot_err = reaf_math.quat_error_magnitude(obj_quat, goal_quat)`）；（3）稠密对齐项 `1.0 / (rot_err + 0.1)`（`weight=1.5`）；（4）掌心居中项 `exp(-||obj_pos - palm_center||^2 / 0.05^2)`（`weight=1.0`）；（5）**目标达成脉冲奖励** `(rot_err < 0.4).float() / control_dt`（`weight=10.0`——除以 `control_dt` 以抵消 `* control_dt`，保留完整的 `+10.0` 奖励！），在 `on_step()` 中为达标世界重新采样 Haar 均匀四元数并追踪 `consecutive_successes`；以及（6）掉落终止条件（`||obj_pos - palm_center|| > 0.10` 或 `obj_z < palm_z - 0.04`）。
  - **视觉与 Sim-to-Real 桌面操作**：
    - 平滑增量伺服控制（`20 Hz`，`control_timestep=0.05`）：接入 `processors.DeltaActions(output_key="robot/ctrl", scale=DELTA_SCALE, offset=HOVER_OPEN_POSE, action_clip=(-1.0, 1.0), smoothing=0.5, clip=(JOINT_MIN, JOINT_MAX))` 与 `processors.StochasticSubstepCommands(keys="robot/ctrl", delay=(0.0, 0.005))`。在对 `(B, C, H, W)` 图像执行任何缩放前先进行中心裁剪（center-crop）。
    - 标定 `bias` 与视觉域随机化（DR）：为 `"policy"` 中的 `joint_pos`（`±0.01` rad）与 `ee_pos`（`±0.0025` m）添加按回合采样的 `bias=noise.Noise(dist=noise.Uniform(low=..., high=...), op="add")`。调暗头灯（`diffuse=[0.1, 0.1, 0.1]`），添加指向 `workspace_center` 的多方向环境光，剥离纹理（`override_flat_materials`），随机化机器人 `geom_rgba` 以及高对比度 HSV 物体与地面/桌面的 `geom_rgba`（`trigger="reset"`；当 `bound.geom_rgba.ndim == 2` 时压缩 `rgb` 维度），并随机化 `light_pos`、`light_dir`、`light_diffuse`、`cam_pos`（`±5` mm）、`cam_quat`（`4` deg）和 `cam_fovy`（`0.9`–`1.1x`）。
    - 扎实的分阶段奖励（4 阶段）：`reaching`（`exp(-d^2 / 0.06^2)`，`weight=1.0`）-> 邻近门控的 `grasp`（`exp(-d^2 / 0.03^2) * ((open_pos - q_grip) / (open_pos - closed_pos)).clamp(0.0, 1.0)`，`weight=1.5`）-> `lift` 与 `bringing`（各 `weight=3.0`；**将 `table_z` 设为 `surface_z + cube_half_size`**，例如高桌面上为 `0.75 + 0.02 = 0.77`，而 `z=0` 地面上为 `0.018`，并设 `lift_height_threshold = table_z + 0.03`）-> `success`（`weight=2.0`），辅以 `floor_contact`（`-1.0`）、`action_rate`（`-0.02`）与 `joint_pos_limits`。

## 5. 编译加速 RSL-RL 训练、TensorBoard 诊断与安全部署

- **Runner 注册（`_src/rl/rsl_rl/env_rl_config.py` 与 `_src/rl/env_registry.py`）**：
  - 在 `RslRlOnPolicyRunnerCfg` 子类上设置 `torch_compile_mode: str | None = "default"`（CUDA 上 PPO 更新提速约 `2x`，CPU 上自动禁用）与 `save_interval: int = 50`。切勿设置 `clip_actions`（`RslRlVecEnvWrapper` 会抛出 `ValueError("clip_actions is not supported.")`）。
  - 状态输入任务：`nworld=4096`、`num_steps_per_env=24`、`hidden_dims=(512, 256, 128)`、`obs_normalization=True`、`num_learning_epochs=5`、`num_mini_batches=4`、`init_std=1.0`（29-DOF 双足取 `0.8`；`20+` DOF 灵巧手取 `0.5` 并搭配 `entropy_coef=0.002`）。
  - 视觉输入任务：`obs_groups={"actor": ["policy", "camera"], "critic": ["critic"]}`、`nworld=4096`（共享 GPU 时取 `2048`）、`num_steps_per_env=16`、`num_learning_epochs=4`、`actor = RslRlCNNModelCfg(hidden_dims=(256, 256, 128), obs_normalization=True, cnn_cfg={"camera": RslRlCNNCfg(output_channels=(16, 32), kernel_size=(5, 3), stride=(2, 2), activation="elu", max_pool=False)})`，以及非对称状态 `critic = RslRlMLPModelCfg(hidden_dims=(512, 256, 128), obs_normalization=True)`。在 `_src/rl/env_registry.py` 中注册**未调用的** `env_cfg_fn` 函数引用。
- **审计、训前合理性检查与一次性 GPU 训练**：

  ```bash
  # On macOS, omit MUJOCO_GL=egl.
  MUJOCO_GL=egl .venv/bin/python <skill_dir>/scripts/rl_task_check.py --action=all --repo_root=. --task_dir=mujoco_playground/tasks/<category>/<task> --env_id=<EnvId>
  MUJOCO_GL=egl .venv/bin/playground train rsl_rl --env=<EnvId> --wp_kernel_cache_dir="" --logdir=<logdir> --overrides='{"max_iterations": 350, "save_interval": 50}'
  .venv/bin/tensorboard --logdir=<logdir> --port=6006
  ```

  - **训前 5 步合理性检查 -> 单次训练运行**：在启动 `rsl_rl.train` 之前，用一段耗时 2 秒的代码在 `nworld=4` 上执行 5 步随机动作，确认有状态进度奖励非零。随后启动**一次** GPU 训练任务（`300`–`400` 轮迭代，覆盖要求的最小轮次并留出少量余量），使用 `NotificationTimeoutSeconds` 而非轮询循环。
  - **不要启动猜测性的第 2/3 轮重训**：一旦 `<logdir>` 完成了要求的迭代轮数，且 `Train/mean_reward` 为有限值并呈上升趋势（在 `20+` DOF 灵巧手上，`300`–`400` 轮即可建立稳定的托举、持续上升的奖励与回合长度以及初步的 `consecutive_successes > 0`，而完全达到 `rot_err < 0.5` rad 需要 `2,000+` 轮；在后期盲目重启重训极易触发评估墙钟超时！），切勿再次重训。绝不要 `rm -rf` 已完成的 `<logdir>`。
  - **TensorBoard 标量诊断**：
    - `Train/mean_reward`、`reward_episode/<term>` 与 `Metrics/<metric>`：`reaching` 上升但 `lift` 躺平 -> `table_z` 标定错误或缺少邻近门控抓取奖励；灵巧手 `rot_err ≈ 2.0` rad 停滞不动 -> 存在 `biasprm[2] >= 0` 反阻尼、动作 `scale` 过小或缺少指尖参与奖励；`lin_vel_xy_error` 僵死 -> `feet_air_time` 存在负下限或 `alive` 权重过高。
    - `Loss/entropy`、`Loss/value`、`Perf/total_fps` 与 `Train/mean_episode_length`：`Perf/total_fps` 偏低且伴随海量 stdout 日志，说明漏掉了 `warp_model.opt.warn_overflow = 0`。
- **快速失败的检查点部署（基于 `absl.flags` 的 `deploy.py`）**：
  - 使用 `absl.app` + `absl.flags`（`--checkpoint`、`--mode`、`--num_steps`），并在 **`main()` 顶部、任何延迟导入的 `mujoco`/`warp`/`rsl_rl` 或 `create_env()` 之前**校验 `--checkpoint`（`epath.Path(ckpt).expanduser()`，确认 `.pt` 文件或目录内的 `model_*.pt` 存在），这样路径拼写错误可在 `<0.2s` 内快速失败，同时物理伺服保持静止。
  - 通过 `flat_scene.make_deployment_config(cfg, observation_groups=actor_groups)` 构建单世界推理环境（`nworld=1`）（仿真中使用 `flat_scene.build_env(deploy_cfg)`，真机硬件中使用带屏蔽 `SIGINT` 安全回位机制的 `wrapper.TorchDeviceLayerWrapper`），并设置 `runner_cfg.nworld = 1` 与 `runner_cfg.obs_groups = {"actor": list(actor_groups), "critic": [actor_groups[0]]}`，确保加载检查点时绝不会要求已被剥离的特权 critic 观测。
