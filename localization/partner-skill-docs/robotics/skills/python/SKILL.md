---
name: mujoco-python
description: >-
  MuJoCo Python（`import mujoco`）仿真生命周期（MjSpec、MjModel、MjData）、步进（mj_step、
  mj_step1、mj_step2、mj_forward）、命名访问（data.body、model.geom）、bind()、多线程 CPU
  批量仿真（mujoco.batch.Batch、mujoco.rollout）、优化与系统辨识（mujoco.minimize、
  mujoco.sysid、mjd_transitionFD）、接触/触觉传感器、sensordata、关键帧重置、积分器、mju_ 空间数学
  （四元数、位姿）及能量诊断。仅用于 MuJoCo Python 物理仿真、MjModel/MjData 状态访问、MuJoCo CPU
  批处理、步进循环及 MuJoCo 传感器/系统辨识。请勿用于不使用 `mujoco` 的自定义 Python/NumPy/C++ ODE
  或刚体仿真器、自定义有限差分系统辨识或通用空间数学，亦不用于 spec 编辑（mujoco-spec-editing）、
  可变形 flex/布料/线缆建模（mujoco-deformables）、渲染（mujoco-rendering）、GPU/TPU
  （mujoco-accelerated）、一致性校验（mujoco-parity）或 GUI/查看器（mujoco-gui、mujoco-studio）。
metadata:
  publisher: google
---

# MuJoCo Python：仿真、传感器与空间数学

> [!TIP]
>
> **官方 MuJoCo 文档（`doc/*.rst`）：** 在 MuJoCo 源码检出目录中可直接阅读较短章节如
> [`../../programming/simulation.rst`](../../programming/simulation.rst)（`.. _Simulation:`）与
> [`../../overview.rst`](../../overview.rst)；对于大型参考文件如
> [`../../python.rst`](../../python.rst)（`.. _PyStructs:`、`.. _PyNamed:`、`.. _PyBatch:`、`.. _PySysid:`）、
> [`../../modeling.rst`](../../modeling.rst)（`.. _CTuning:`）、
> [`../../computation/index.rst`](../../computation/index.rst)（`.. _Pipeline:`、`.. _geIntegrators:`、`.. _geChoosingTimestepIntegrator:`）、
> [`../../XMLreference.rst`](../../XMLreference.rst) 与
> [`../../APIreference/functions.rst`](../../APIreference/functions.rst)，请按字面锚点 `.. _Label:` 执行 grep 定位。若不在源码目录中，`pip install mujoco` 已离线内置相同的 `doc/*.rst` 目录树，位于 `pathlib.Path(mujoco.__file__).parent / 'doc'`；否则可访问 `https://mujoco.readthedocs.io/en/latest/<path>.html`（已发布页面用 `/en/stable/`；`functions.rst` 渲染在 `APIreference/APIfunctions.html` 内，Sphinx 锚点会将标签转为小写，例如 `.. _PyBatch:` → `#pybatch`），代码仓库相对路径（`../../../`、`python/*.ipynb`）则可于 `https://github.com/google-deepmind/mujoco/tree/main/` 下查阅。
>
> **相关技能：**
>
> -   [mujoco-spec-editing](../spec_editing/SKILL.md) —— 使用 `MjSpec` 进行程序化模型编辑与场景组合。
> -   [mujoco-deformables](../deformables/SKILL.md) —— 可变形 `<flexcomp>`、`<flex>` 与 `<skin>` 建模（杆件、布料与 3D 有限元软体）。
> -   [mujoco-rendering](../rendering/SKILL.md) —— 离屏图像渲染、相机、深度与分割。
> -   [mujoco-accelerated](../accelerated/SKILL.md) —— 基于 MJX（JAX）与 MJWarp（CUDA）的 GPU/TPU 物理仿真。
> -   [mujoco-parity](../parity/SKILL.md) —— 与 MJWarp 和 MJX 的跨引擎物理一致性对比。
> -   [mujoco-studio](../studio/SKILL.md) —— 交互式查看器、Studio 查看器应用与插件架构。

> [!CAUTION]
>
> -   **绝不要使用 `mj_name2id`、`model.name2id` 或原始整数索引**（如 `data.qpos[0]`、`data.xpos[body_id]`）按名称查找元素。务必改用**命名访问**（`data.body('name').xpos`）或 **`bind()`**。
> -   **切勿使用 dm_control / PyMJCF 查找语法。** `model.find('body', 'name')`、`.find_body()` 和 `physics.named` 在 MuJoCo 3.x 中**不存在**。请在 `MjSpec`、`MjModel` 与 `MjData` 上直接使用访问器：`.body('name')`、`.geom('name')` 等。

## 1. 编译生命周期：MjSpec → MjModel → MjData

MuJoCo 模型遵循三阶段生命周期：

```text
MjSpec  ──spec.compile()──▶  MjModel  ──MjData(model)──▶  MjData
  │                             │                            │
  │  (mutable blueprint)        │  (compiled, mostly frozen) │ (simulation state)
  │                             │                            │
  └── spec.recompile(m, d) ─────┴────────────────────────────┘
```

1.  **`MjSpec`**：定义仿真元素与层级结构的可变数据结构。
2.  **`MjModel`**：编译后的优化物理模型，包含常量与预计算参数。结构性修改需要重新编译。
3.  **`MjData`**：动态仿真状态（位置、速度、力、接触以及诊断缓冲区）。

### Python 生命周期

```python
import mujoco

# 1. Build or load spec
spec = mujoco.MjSpec()
body = spec.worldbody.add_body(name='pendulum', pos=[0, 0, 1])
body.add_geom(type=mujoco.mjtGeom.mjGEOM_SPHERE, size=[0.1])
body.add_joint(name='hinge', type=mujoco.mjtJoint.mjJNT_HINGE, axis=[0, 1, 0])

# 2. Compile to model and instantiate data
model = spec.compile()
data = mujoco.MjData(model)
mujoco.mj_forward(model, data)

# 3. Dynamic recompilation (preserves existing state)
body2 = spec.worldbody.add_body(name='ball2', pos=[1, 0, 1])
body2.add_geom(size=[0.1])
body2.add_freejoint()
model, data = spec.recompile(model, data)  # Always reassign return values
```

### C++ 生命周期

```cpp
#include <mujoco/mujoco.h>

// 1. Create or load spec (or: mj_parseXML(filename, nullptr, error, sizeof(error)))
mjSpec* spec = mj_makeSpec();
mjsBody* world = mjs_findBody(spec, "world");
mjsBody* body = mjs_addBody(world, nullptr);
mjsGeom* geom = mjs_addGeom(body, nullptr);
geom->type = mjGEOM_SPHERE;
geom->size[0] = 0.1;

// 2. Compile to model and create data
mjModel* model = mj_compile(spec, nullptr);
if (!model) {
  printf("%s\n", mjs_getError(spec));
}
mjData* data = mj_makeData(model);

// 3. Step or evaluate
mj_forward(model, data);

// 4. Clean up allocated resources
mj_deleteData(data);
mj_deleteModel(model);
mj_deleteSpec(spec);
```

### 加载与序列化

```python
# Direct model loading from file or string
model = mujoco.MjModel.from_xml_path('model.xml')
model = mujoco.MjModel.from_xml_string(xml_str)
model = mujoco.MjModel.from_binary_path('model.mjb')  # Precompiled binary format

# Loading mutable spec from file or string
spec = mujoco.MjSpec.from_file('model.xml')
spec = mujoco.MjSpec.from_string(xml_str)

# Serialization
xml_string = spec.to_xml()
spec.encode('model.xml', model)
```

> [!CAUTION]
>
> `mujoco.load_model_from_path` 在 MuJoCo 3.x 中**不存在**。请使用 `mujoco.MjModel.from_xml_path(path)` 或 `mujoco.MjSpec.from_file(path)`。如需开箱即用的模型，请查阅 `../../../model/`（`humanoid/humanoid.xml`、`tendon_arm/arm26.xml`、`car/car.xml`）、`../../../test/engine/testdata/` 以及 MuJoCo Menagerie（[models.rst](../../models.rst)，`.. _Menagerie:`）。

## 2. 状态访问：命名访问与 `bind()`

### 1. 命名访问（位于 `MjModel` 与 `MjData` 上）

在 Python 中，通过调用元素类型访问器并传入元素名称来访问元素：

```python
# Reading state
torso_pos = data.body('torso').xpos      # NumPy view (3,)
knee_angle = data.joint('knee').qpos     # Shape depends on joint type
ball_size = model.geom('ball').size      # NumPy view (3,)

# Writing controls and state
data.actuator('motor').ctrl = 1.0        # Writable view
data.joint('knee').qpos = 0.5
```

支持的元素访问器：`body`、`geom`、`joint`（别名 `jnt`）、`site`、`camera`（别名 `cam`）、`light`、`mesh`、`skin`、`texture`（别名 `tex`）、`material`（别名 `mat`）、`pair`、`equality`（别名 `eq`）、`tendon`（别名 `ten`）、`actuator`、`sensor`、`numeric`、`text`、`tuple`、`keyframe`（别名 `key`）。

> [!WARNING]
>
> **命名访问返回的是视图（view），而非拷贝（copy）。** 在仿真循环中推进仿真会原地修改数组内容。若需记录日志或保存历史，**务必调用 `.copy()`**：
>
> ```python
> # ❌ WRONG — all history items will point to the same final state
> history.append(data.body('torso').xpos)
>
> # ✅ RIGHT — records distinct coordinates
> history.append(data.body('torso').xpos.copy())
> ```

### 2. `bind()`（将 `MjSpec` 元素桥接至 `MjModel` / `MjData`）

当使用 `MjSpec` 程序化构建模型时，使用 `bind()` 将 spec 元素句柄直接映射到编译后的数据：

```python
geom = spec.worldbody.add_geom(name='ball', size=[0.1])
joint = spec.worldbody.add_joint(name='hinge', type=mujoco.mjtJoint.mjJNT_HINGE)
model = spec.compile()
data = mujoco.MjData(model)

# Read through bind
radius = model.bind(geom).size[0]
ball_pos = data.bind(geom).xpos

# Write through bind — always use .set()
data.bind(joint).set('qpos', 0.5)

# Bind lists of spec elements in batch
joints = [spec.joint('j1'), spec.joint('j2')]
joint_angles = data.bind(joints).qpos
```

## 3. 仿真步进与执行管线

### 步进管线（`mj_step` vs `mj_step1` / `mj_step2`）

-   **`mj_step(model, data)`**：将仿真向前推进一个时间步（`model.opt.timestep`），在单次调用中依次完成运动学、受力、碰撞约束、加速度计算与数值积分。
-   **拆分步进（`mj_step1` + `mj_step2`）**：适用于自定义控制力或外力计算依赖于当前运动学状态的场景：

```python
# 1. Advance position kinematics and sensor computations
mujoco.mj_step1(model, data)

# 2. Apply control torques or external forces based on current kinematics
data.ctrl[:] = compute_feedback_control(data.qpos, data.qvel)
data.qfrc_applied[:] = compute_external_forces(data)

# 3. Complete dynamic acceleration and integration
mujoco.mj_step2(model, data)
```

### 传感器与运动学初始化（`mj_forward`）

在 $t=0$ 时刻读取传感器或位置前，应调用 `mj_forward()` 而非 `mj_step()`。`mj_forward` 会基于当前状态计算运动学与传感器输出，**而不会推进仿真时间**：

```python
# ✅ RIGHT — initialize sensors and kinematics at t=0
mujoco.mj_forward(model, data)
initial_obs = data.sensordata.copy()

# Advance physics
for _ in range(num_steps):
  mujoco.mj_step(model, data)
```

### 关键帧重置与状态恢复

使用关键帧可靠地重置系统构型：

```python
# Python: reset to named keyframe
key_id = model.key('home').id
mujoco.mj_resetDataKeyframe(model, data, key_id)
mujoco.mj_forward(model, data)  # Recompute kinematics and sensors
```

在 C++ 中：
```cpp
int key_id = mj_name2id(m, mjOBJ_KEY, "home");
if (key_id >= 0) {
  mj_resetDataKeyframe(m, d, key_id);
  mj_forward(m, d);
}
```

### 积分器与数值稳定性

通过 `model.opt.integrator` 配置（完整方程与时间步长/积分器选型说明见 [computation/index.rst](../../computation/index.rst) `.. _geIntegrators:` 与 `.. _geChoosingTimestepIntegrator:`、[modeling.rst](../../modeling.rst) `.. _CTuningGlobal:` 及 [XMLreference.rst](../../XMLreference.rst) `.. _option-integrator:`）：

-   `mjINT_IMPLICITFAST`（**推荐**）：速度隐式积分（阻尼、`kv`、流体阻力、自由体陀螺力），通过对称 Cholesky 分解实现，开销接近欧拉法。
-   `mjINT_IMPLICIT`：进一步包含非对称科里奥利/向心速度导数（LU 分解），适用于高速旋转的多连杆链。
-   `mjINT_EULER`（历史默认）：半隐式欧拉法，仅对关节阻尼隐式处理。
-   `mjINT_RK4`：四阶龙格-库塔法（每步 4 次求值），适用于平滑、能量守恒系统。
-   `mjINT_DISCRETE`（试行中的候选替代积分器）：同时对*位置*项隐式处理（刚性弹簧、位置伺服 `kp`、`<flex>` `<elasticity>` 及其与接触的耦合；`implicit`/`implicitfast` 仅对速度隐式——见 [`mujoco-deformables`](../deformables/SKILL.md)）。

## 4. 接触与力感知：声明式传感器

### 为何不应将 `data.contact` 直接用于观测

`data.contact` 是一个变长缓冲区，其长度和排序每一步都会随活跃碰撞对变化：

```python
# ❌ WRONG — variable size and non-deterministic order break ML policies
for c in data.contact:
  if c.geom1 == target_id:
    force = ...
```

### 声明式接触传感器

`<contact>` 传感器（见 [XMLreference.rst](../../XMLreference.rst)，`.. _sensor-contact:`）以声明式方式过滤接触、归约至固定数量的槽位，并将确定性向量直接写入 `data.sensordata`：

```xml
<sensor>
  <!-- Detect contacts between gripper and object: fixed 3 slots -->
  <contact name="grip_contact"
           body1="gripper" body2="object"
           num="3" data="found force normal"
           reduce="maxforce"/>

  <!-- Net wrench on an entire body -->
  <contact name="object_net"
           body1="object"
           data="force torque"
           reduce="netforce"/>
</sensor>
```

在 Python 中读取接触传感器：
```python
contact_data = data.sensor('grip_contact').data  # Always fixed length
```

### 用于标量法向力的触觉传感器（Touch Sensors）

对于标量表面接触力（例如指尖），使用挂载到站点的 `touch` 传感器（[XMLreference.rst](../../XMLreference.rst)，`.. _sensor-touch:`）。确保站点尺寸足够包络对应的几何体：

```python
site = body.add_site(name='fingertip', pos=[0, 0, 0.05], size=[0.02])
spec.add_sensor(
    name='touch_sensor',
    type=mujoco.mjtSensor.mjSENS_TOUCH,
    objname=site.name,
    objtype=mujoco.mjtObj.mjOBJ_SITE,
)
```

## 5. 空间数学（`mju_` 库）

MuJoCo 在 C++ 和 Python 中均于 `mju_` 命名空间下提供了高度优化的空间数学函数库。

> [!IMPORTANT]
>
> MuJoCo 四元数采用**标量在前（scalar-first）**：`[w, x, y, z]`。而 SciPy 与 ROS 采用**标量在后（scalar-last）**：`[x, y, z, w]`。转换时务必重排分量：
>
> ```python
> # MuJoCo -> SciPy/ROS
> scipy_quat = mj_quat[[1, 2, 3, 0]]
>
> # SciPy/ROS -> MuJoCo
> mj_quat = scipy_quat[[3, 0, 1, 2]]
> ```

### 四元数运算

```python
res = np.zeros(3)
mujoco.mju_rotVecQuat(res, vec, quat)         # Rotate vector by quaternion

quat = np.zeros(4)
mujoco.mju_mat2Quat(quat, mat9)               # Flat (9,) rotation matrix → quaternion
mujoco.mju_quat2Mat(mat9, quat)               # Quaternion → flat (9,) matrix
mujoco.mju_axisAngle2Quat(quat, axis, angle)  # Axis-angle → quaternion
mujoco.mju_euler2Quat(quat, euler, 'xyz')     # Euler angles → quaternion
mujoco.mju_mulQuat(res_q, q1, q2)             # Compose quaternions (q1 * q2)
mujoco.mju_negQuat(res_q, quat)               # Quaternion conjugate (inverse)
mujoco.mju_quatZ2Vec(quat, vec)               # Quaternion rotating Z-axis to vector
```

### 位姿运算

```python
# Compose poses (pos1/quat1 then pos2/quat2)
mujoco.mju_mulPose(pos_res, quat_res, pos1, quat1, pos2, quat2)

# Invert pose
mujoco.mju_negPose(pos_res, quat_res, pos, quat)

# Transform 3D point by pose
mujoco.mju_trnVecPose(res, pos, quat, vec)
```

## 6. 能量与诊断

MuJoCo 可持续计算总机械能以诊断仿真稳定性：

```python
# Enable energy monitoring
model.opt.enableflags |= mujoco.mjtEnableBit.mjENBL_ENERGY

mujoco.mj_step(model, data)
potential_energy = data.energy[0]
kinetic_energy = data.energy[1]
total_energy = potential_energy + kinetic_energy
```

在无驱动、无外力、无阻尼的被动系统中，`total_energy` 必须保持恒定。能量持续增长意味着数值积分不稳定（需要减小时间步长；若由大阻尼或其他速度相关力引发，则应启用 `implicitfast`）。在通过调硬接触来掩盖不稳定之前，先在 Studio/`simulate` 中暂停于 `t = 0` 检查初始穿透、视觉/碰撞几何不匹配、凹碰撞网格被替换为凸包（`.. _coChecking:`）、不合理的 CAD/URDF 惯量盒，以及角度/弧度单位错配（`compiler/angle` 默认为 `"degree"`）。关于按优先级排序的速度-保真度调优、发散诊断、非 SI 单位失误（毫米/克网格）、约束岛休眠、推测性 CCD 或流体阻力，请阅读 [modeling.rst](../../modeling.rst)（`.. _CTuning:`、`.. _CTuningDefaults:`、`.. _CTuningGlobal:`、`.. _CTuningModel:`）、[overview.rst](../../overview.rst)（`.. _Clarifications:`、`.. _Divergence:`、`.. _Units:`、`.. _Soft:`）、[computation/index.rst](../../computation/index.rst)（`.. _Solver:`、`.. _Sleeping:`）、[programming/simulation.rst](../../programming/simulation.rst)（`.. _siSleep:`）、[computation/speculative.rst](../../computation/speculative.rst) 与 [computation/fluid.rst](../../computation/fluid.rst)。

## 7. CPU 批处理（`mujoco.batch` 与 `mujoco.rollout`）、优化与计算后端

### 有状态多线程 CPU 批处理（`mujoco.batch.Batch`）

若需在 CPU 上借助原生 C++ 线程池（释放 GIL、与串行 `MjData` 步进逐位一致，且支持所有 CPU 求解器与插件）执行向量化 RL 步进、闭环控制、子集重置及逐仿真域随机化，请使用 `mujoco.batch.Batch`（[python.rst](../../python.rst) `.. _PyBatch:`，封装了 [APIreference/functions.rst](../../APIreference/functions.rst) `.. _Batchedsimulation:` 中的 C `mjb_*`）：

```python
from mujoco import batch

# Pass persistent=True if the model uses sleep, IPC, or stateful plugins
b = batch.Batch(model, nsim=1024, nthread=8)
qpos, ctrl, xpos = b.bind('qpos'), b.bind('ctrl'), b.bind('xpos')

# Named views slice (nsim, ...) and expand per-sim model fields
hinge_qpos = b.joint('hinge').qpos           # (1024, 1)
b.body('pendulum').mass = per_sim_masses     # Domain randomization
b.set_const()                                # Recompute derived model constants

for _ in range(1000):
  ctrl[:] = policy(qpos, xpos)
  b.step()                                   # Or b.step(ids=active_ids)
```

### 无状态轨迹 Rollout、优化与系统辨识

-   **开环轨迹 rollout（`mujoco.rollout`）**：在单次调用中从 `initial_state` 推进固定控制序列 `(nbatch, nstep, ncontrol)` 时，使用 `mujoco.rollout.rollout`（[python.rst](../../python.rst) `.. _PyRollout:` 与 `python/rollout.ipynb`）或 `b.rollout(...)`。
-   **有限差分导数与 LQR（`mjd_transitionFD`）**：使用 `mujoco.mjd_transitionFD` 计算线性化 $A, B, C, D$ 状态转移矩阵（[APIreference/functions.rst](../../APIreference/functions.rst) `.. _Derivatives-api:` 与 `python/LQR.ipynb`）。
-   **非线性最小二乘与系统辨识（`mujoco.minimize`、`mujoco.sysid`）**：使用 `mujoco.minimize.least_squares`（[python.rst](../../python.rst) `.. _PyMinimize:` 与 `python/least_squares.ipynb`）进行盒约束 QP 优化（`mju_boxQP`）；使用 `mujoco.sysid`（安装 `pip install mujoco[sysid]`；见 [python.rst](../../python.rst) `.. _PySysid:`、[modeling.rst](../../modeling.rst) `.. _CTuningSysid:`、`python/mujoco/sysid/README.md` 与 `python/mujoco/sysid/sysid.ipynb`）在批量 rollout 上针对硬件日志拟合惯量、摩擦/阻尼、执行器增益和延迟。

### 计算后端对比

| 特性 | C++ 引擎（默认） | MJX (JAX) | MJWarp (CUDA) |
| :--- | :--- | :--- | :--- |
| **导入方式** | `import mujoco`（`mujoco.batch`、`mujoco.rollout`） | `from mujoco import mjx` | `import mujoco_warp as mjw` |
| **主要用途** | 实时控制、交互工具、CPU 批量 RL/MPC、全求解器支持 | 可微物理、大批量 RL | 超高吞吐批量 rollout |
| **硬件** | CPU（单线程或多线程） | GPU / TPU | NVIDIA GPU |
| **精度** | float64（或通过 `-DmjUSESINGLE` / `--@mujoco//:single_precision` 启用 float32） | float32 | float32 |
| **求解器** | Newton、CG、PGS、noslip | Newton、CG | Newton、CG |
| **引擎插件** | 全部插件 | 不支持 | 仅 SDF 插件 |

关于 GPU/TPU 执行模式（以及 `mujoco_playground` 和 `reaf-sim` 等 RL 框架），请参阅 [`mujoco-accelerated`](../accelerated/SKILL.md)；关于跨引擎物理对比，请参阅 [`mujoco-parity`](../parity/SKILL.md)。

## 8. 常见坑点与最佳实践

1.  **计算输出字段为只读**：`data.xpos`、`data.xmat`、`data.xquat` 等属于输出缓冲区，切勿直接对其赋值；应修改输入（`data.qpos`、`data.ctrl`）后调用 `mj_forward()` 或 `mj_step()`。
2.  **禁止重名**：同一元素类型内的 spec 元素名称必须唯一。
3.  **姿态关键字互斥**：添加几何体、刚体或站点时，`quat`、`euler`、`axisangle`、`xyaxes`、`zaxis` 只能提供其中之一。
4.  **欧拉角顺序**：小写字母表示内旋（intrinsic，如 `'xyz'`），大写字母表示外旋（extrinsic，如 `'XYZ'`）。
5.  **坐标约定**：+Z 轴向上，重力默认为 `[0, 0, -9.81]`。
6.  **使用 `nstep` 重复控制**：调用 `mj_step(model, data, nstep=N)` 会在 `N` 步内保持同一控制量。需要动态闭环反馈控制时，应逐个时间步推进。

## 9. 核心参考资料

### 文档

-   [Python 绑定参考](../../python.rst)（`.. _PyNotebook:`、`.. _PyStructs:`、`.. _PyNamed:`、`.. _PyModelEdit:`、`.. _PyMJCF:`、`.. _PyRollout:`、`.. _PyBatch:`、`.. _PyMinimize:`、`.. _PySysid:`）
-   [模型调优与陷阱](../../modeling.rst)（`.. _CTuning:`、`.. _CTuningDefaults:`、`.. _CTuningGlobal:`、`.. _CTuningModel:`、`.. _CTuningSysid:`）与 [概览](../../overview.rst)（`.. _Clarifications:`、`.. _Divergence:`、`.. _Units:`、`.. _SurprisingCollisions:`、`.. _Soft:`）
-   [仿真循环、批处理与休眠](../../programming/simulation.rst)（`.. _siSimulation:`、`.. _siStateControl:`、`.. _siForward:`、`.. _siBatch:`、`.. _siDiagnostics:`、`.. _siSleep:`）
-   [计算管线、求解器与积分器](../../computation/index.rst)（`.. _geIntegrators:`、`.. _geChoosingTimestepIntegrator:`、`.. _geState:`、`.. _Solver:`、`.. _Sleeping:`、`.. _Pipeline:`）、[推测性 CCD](../../computation/speculative.rst) 与 [流体动力学](../../computation/fluid.rst)
-   [MuJoCo Menagerie 机器人模型库](../../models.rst)（`.. _Menagerie:`）与 [MJCF 传感器及选项参考](../../XMLreference.rst)（`.. _sensor-contact:`、`.. _sensor-touch:`、`.. _option-flag:`、`.. _keyframe:`）
-   [C API 函数参考](../../APIreference/functions.rst)（`.. _Mainsimulation:`、`.. _Batchedsimulation:`、`.. _Derivatives-api:`、`.. _Quaternions:`、`.. _Poses:`；在线渲染于 [`APIfunctions.rst`](../../APIreference/APIfunctions.rst)）与 [C API 类型与结构体](../../APIreference/APItypes.rst)（`.. _mjModel:`、`.. _mjData:`、`.. _mjtState:`）

### Notebook、模型与生态

-   **仓库内置 Notebook**：`python/tutorial.ipynb`、`python/mjspec.ipynb`、`python/rollout.ipynb`、`python/LQR.ipynb`、`python/least_squares.ipynb` 及 `python/mujoco/sysid/sysid.ipynb`
-   **源码与模型**：[Python 绑定测试](../../../python/mujoco/bindings_test.py)、[内置展示模型](../../../model/humanoid/humanoid.xml)、[C++ 示例](../../programming/samples.rst)（`.. _Sample:`）与 [C API 头文件](../../../include/mujoco/mujoco.h)
-   **下游控制与 RL 代码仓库**：[MuJoCo Playground](https://playground.mujoco.org)、[`reaf-sim`](https://reaf-sim.readthedocs.io)、[MuJoCo MPC（`mujoco_mpc`）](https://github.com/google-deepmind/mujoco_mpc) 与 [`dm_control`](https://github.com/google-deepmind/dm_control)
