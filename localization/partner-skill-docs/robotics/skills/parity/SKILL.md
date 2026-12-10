---
name: mujoco-parity
description: >-
  MuJoCo（CPU，float64）与加速后端（MJWarp CUDA、MJX JAX，float32）之间的跨引擎物理一致性（parity）对比：逐阶段 mj_forward 与 mjw.forward 隔离、归一化容差、刚性仿射执行器与病态质量矩阵（qM）的 float32 误差界、基于驱动力条件化的前向计算、按几何体对进行的顺序无关接触匹配、includemargin 接触过滤、批量单步评估以及 float32 扰动 CPU 推演基线。仅在将 MuJoCo CPU 物理与 MuJoCo MJWarp 或 MJX 后端进行一致性对比，或调试 MuJoCo 仿真到仿真（sim-to-sim）轨迹发散、接触缺失或力/qacc 偏差时使用。切勿用于非 MuJoCo C/C++/CUDA/JAX 物理或偏微分方程求解器的 float64 对 float32 一致性测试、通用 GPU 批处理配置（mujoco-accelerated）或纯 CPU 仿真（mujoco-python）。
metadata:
  publisher: google
---

# MuJoCo 一致性（Parity）：对比 CPU（C）与加速后端（MJWarp / MJX）物理引擎

> [!TIP]
>
> **MuJoCo 官方文档（`doc/*.rst`）：** 在 MuJoCo 代码检出目录中，可直接阅读较短章节，如 [`../../mjwarp/index.rst`](../../mjwarp/index.rst)（`.. _mjwDiff:`、`.. _mjwOverflow:`、`.. _mjwPairwise:`、`.. _mjwBoxBox:`）、[`../../mjx.rst`](../../mjx.rst)（`.. _MjxFeatureParity:`）和 [`../../programming/simulation.rst`](../../programming/simulation.rst)（`.. _siIntegrationState:`、`.. _siWarmstart:`）；对于 [`../../computation/index.rst`](../../computation/index.rst)（`.. _Pipeline:`、`.. _piStages:`）与 [`../../APIreference/functions.rst`](../../APIreference/functions.rst) 等大文件，请直接 grep 字面锚点 `.. _Label:`。在非检出环境中，同样的 `doc/*.rst` 目录树随 `pip install mujoco` 离线附带于 `pathlib.Path(mujoco.__file__).parent / 'doc'`；否则可访问 `https://mujoco.readthedocs.io/en/latest/<path>.html`（已发布页面使用 `/en/stable/`；`functions.rst` 渲染在 `APIreference/APIfunctions.html` 内，Sphinx 锚点会将标签转为小写，例如 `.. _mjwDiff:` → `#mjwdiff`）。
>
> **相关技能：**
>
> -   [mujoco-accelerated](../accelerated/SKILL.md) — 使用 MJWarp 和 MJX 进行 GPU/TPU 批量仿真。
> -   [mujoco-python](../python/SKILL.md) — CPU 仿真生命周期、状态访问与步进。

> [!IMPORTANT]
>
> 默认情况下，MuJoCo（C）以 `float64` 精度并配合动态缓冲区分配运行，而 MJWarp 和 MJX 则以 `float32` 精度并配合预分配的接触/约束缓冲区及 GPU 并行碰撞与求解器内核运行。若不考虑 `float32` 数值条件数、接触排序和缓冲区容量，直接对比原始多步轨迹会导致误报和根因误判。如需与 MJWarp/MJX 进行直接的 `float32` 对 `float32` 对比（或通过对比 `float32` CPU 与 `float64` CPU 来隔离纯精度影响），请使用单精度（`mjUSESINGLE`）编译 MuJoCo C 及其 Python 绑定：Bazel 使用 `--@mujoco//:single_precision`，CMake 使用 `-DCMAKE_C_FLAGS="-DmjUSESINGLE" -DCMAKE_CXX_FLAGS="-DmjUSESINGLE"`，并确认 `mujoco.MJTNUM_DTYPE == np.float32`。

## 1. 三级一致性诊断层级

富含接触的刚体动力学具有混沌特性：第 $k$ 步中一个 $10^{-7}$ 量级的 `float32` 差异，只要翻转了单个擦边接触（`dist ≈ includemargin`）或凸体碰撞见证点，就会导致两条轨迹在此后呈指数级发散——即便两个引擎本身毫无 Bug。务必按作用范围递增的三个层级诊断一致性：

| 层级 | 方法 | 隔离目标 | 适用场景 |
| :--- | :--- | :--- | :--- |
| **1. 单状态前向计算**（`mj_forward` vs `mjw.forward`） | 将相同状态打包为多个世界（`nworld = len(states)`）分别运行两个引擎，按流水线顺序对比中间 `Data` 字段 | 精确定位偏差起源的流水线阶段（运动学、肌腱、质量矩阵、执行器、平滑动力学、碰撞或约束求解器）及具体模型元素 | 首选单元测试与根因诊断工具 |
| **2. 批量单步轨迹**（`mj_step` vs `mjw.step`） | 记录一条长度为 $T$ 的参考 CPU 轨迹，随后以所有 $T$ 个步前状态并行执行**单步** MJWarp（`nworld = T`） | 防止误差随时间累积；第 $t$ 步的尖峰直接指向状态 $t$ 的动力学或接触偏差，而非早期漂移 | 在真实推演中定位状态相关的 Bug（如特定接触构型） |
| **3. 带 Float32 基线的开环推演** | 从 $t=0$ 以相同控制量同时推进两套引擎，并伴随一条**施加 float32 扰动的 CPU 影子推演** | 区分真正的一致性 Bug（MJWarp 在无歧义步上先于 `float32` CPU 基线发散）与良性的混沌发散 | 评估强化学习策略或控制器的端到端推演时域保真度 |

---

## 2. 运行前缓冲区配置、溢出检测与状态同步

### 1. 将 `nconmax` 和 `njmax` 设为 CPU 峰值的 $2\times$

当 MJWarp 超出 `nconmax`/`naconmax` 或 `njmax` 时，多余的接触或约束行会被静默丢弃，表现得与碰撞漏检或求解器失败毫无二致。请将容量至少设为待评估状态中 CPU 峰值计数（`d.ncon`、`d.nefc`）的**两倍**，使 MJWarp 产生的额外接触能够作为接触不匹配被捕获，而非被缓冲区溢出截断：

```python
from typing import Optional, Sequence
import mujoco
import mujoco_warp as mjw
import numpy as np
import warp as wp

MIN_NCONMAX = 64
MIN_NJMAX = 256


def capacities(
    mjds: Sequence[mujoco.MjData],
    nconmax: Optional[int] = None,
    njmax: Optional[int] = None,
) -> tuple[int, int]:
  if nconmax is None:
    nconmax = max(MIN_NCONMAX, 2 * max(d.ncon for d in mjds))
  if njmax is None:
    njmax = max(MIN_NJMAX, 2 * max(d.nefc for d in mjds))
  return nconmax, njmax


def check_overflow(d: mjw.Data) -> None:
  nacon = int(d.nacon.numpy()[0])
  if nacon > d.naconmax:
    raise RuntimeError(
        f"MJWarp contact overflow ({nacon} > naconmax {d.naconmax}); "
        "increase nconmax."
    )
  nefc = int(d.nefc.numpy().max())
  if nefc > d.njmax:
    raise RuntimeError(
        f"MJWarp constraint overflow ({nefc} > njmax {d.njmax}); "
        "increase njmax."
    )
  buf_mask = ~(mjw.OverflowType.ITERATIONS | mjw.OverflowType.LS_ITERATIONS)
  overflow = int(np.bitwise_or.reduce(d.overflow.numpy()) & buf_mask)
  if overflow:
    raise RuntimeError(
        f"MJWarp buffer overflow: {mjw.OverflowType(overflow)!r}"
    )
```

### 2. 同步完整仿真状态（`set_states`）

只复制 `qpos` 和 `qvel` 会导致执行器激活状态、动捕（mocap）位姿、外加力旋量、等式约束开关、延迟历史缓冲区以及求解器热启动值处于不同步状态。特别是除非设置了 `mjDSBL_WARMSTART`，否则 MJWarp 会直接从 `qacc_warmstart` 初始化求解器（而 CPU MuJoCo 会将 `qacc_warmstart` 与 `qacc_smooth` 做比较）。请结合 `mjSTATE_INTEGRATION` 使用 `mujoco.mj_getState` 与 `mjw.set_state`，将完整的积分状态复制到各个世界：

```python
def copy_data(mjm: mujoco.MjModel, src: mujoco.MjData) -> mujoco.MjData:
  dst = mujoco.MjData(mjm)
  mujoco.mj_copyData(dst, mjm, src)
  return dst


def set_states(
    mjm: mujoco.MjModel,
    m: mjw.Model,
    d: mjw.Data,
    states: Sequence[mujoco.MjData],
) -> None:
  """Copies the full integration state of each CPU MjData into the corresponding MJWarp world."""
  if len(states) != d.nworld:
    raise ValueError(f"Got {len(states)} states for {d.nworld} worlds.")
  sig = int(mujoco.mjtState.mjSTATE_INTEGRATION)
  size = mujoco.mj_stateSize(mjm, sig)
  mj_states = np.empty((len(states), size))
  for i, s in enumerate(states):
    mujoco.mj_getState(mjm, s, mj_states[i], sig)
  mjw.set_state(m, d, wp.array(mj_states, dtype=float), sig)


def put_batched(
    mjm: mujoco.MjModel,
    mjds: Sequence[mujoco.MjData],
    nconmax: Optional[int] = None,
    njmax: Optional[int] = None,
) -> tuple[mjw.Model, mjw.Data]:
  nconmax, njmax = capacities(mjds, nconmax, njmax)
  m = mjw.put_model(mjm)
  d = mjw.put_data(mjm, mjds[0], nworld=len(mjds), nconmax=nconmax, njmax=njmax)
  set_states(mjm, m, d, mjds)
  return m, d
```

---

## 3. 逐阶段 `forward` 隔离与条件数误差界

### 1. 流水线阶段顺序与基线容差

`mj_forward` 的每个阶段都为下一阶段提供输入。务必按照拓扑流水线顺序检查误差——**第一个**归一化误差 $> 1$ 的阶段就是根本原因：

| 流水线阶段 | `Data` 字段 | 默认 `atol` | 默认 `rtol` | 说明 |
| :--- | :--- | :--- | :--- | :--- |
| **1. 运动学（Kinematics）** | `xpos`, `xquat`, `site_xpos`, `subtree_com` | `1e-5` | `1e-4` | 正向运动学（`mj_kinematics`、`mj_comPos`） |
| **2. 肌腱与长度（Tendons & Lengths）** | `ten_length`, `actuator_length` | `1e-5` | `1e-4` | 空间/固定肌腱及传动长度 |
| **3. 质量矩阵（Mass Matrix）** | `M` | `1e-8` | `1e-5` | CSR 下三角（`mjm.M_rownnz`、`mjm.M_colind`）；叠加 CRB 尺度误差界 |
| **4. 速度与力（Velocity & Forces）** | `actuator_force`, `qfrc_actuator`, `qfrc_bias`, `qfrc_passive` | `1e-3` | `1e-3` | RNE 偏置力、被动弹簧/阻尼、仿射执行器；叠加刚性执行器误差界 |
| **5. 平滑动力学（Smooth Dynamics）** | `qfrc_smooth`, `qacc_smooth` | `1e-3`, `1e-2` | `1e-3` | 无约束合力与 $M^{-1} q_{\text{frc,smooth}}$；基于驱动力条件化后的 CPU `MjData` 进行对比 |
| **6. 约束动力学（Constraint Dynamics）** | `qfrc_constraint`, `qacc` | `1e-1` | `1e-2` | 迭代求解器输出（CG/Newton 在 `opt.tolerance` 处停止）；基于驱动力条件化后的 CPU `MjData` 进行对比 |

归一化误差定义为：

```text
err = |mujoco - warp| / (atol + rtol * |mujoco| + extra_atol)
```

取值 $\le 1.0$ 表示在容差范围内。

### 2. 常见陷阱 1：刚性仿射执行器与驱动力条件化

高增益位置伺服或肌腱伺服（例如 $k_p \sim 10^4\text{--}10^6$）通过大数相减计算驱动力：$f = (g_0 + g_1 L + g_2 \dot{L}) u + (b_0 + b_1 L + b_2 \dot{L})$。对 $L$（`actuator_length`）或 $\dot{L}$（`actuator_velocity`）的 `float32` 舍入会被 $g$ 和 $b$ 放大，产生量级为 $O(\epsilon_{32} (|g| |u| + |b|))$、超过 `1e-3` 的合理力差。当这些力作用于轻质量自由度（如手指）时，会在下游的 `qacc_smooth`、`qfrc_constraint` 和 `qacc` 中引发巨大差异，伪装成质量矩阵或约束求解器 Bug。

**两步修正方案：**
1. 为 `actuator_force` 和 `qfrc_actuator` 添加逐分量的 `float32` 舍入界（`actuator_rounding_atol`）。
2. 检查下游字段（`qfrc_smooth`、`qacc_smooth`、`qfrc_constraint`、`qacc`）时，**以 MJWarp 的执行器力对 CPU 参考进行条件化**：将 `warp_qfrc_actuator - mjd.qfrc_actuator` 加到 `mjd.qfrc_applied` 中并重新运行 `mj_forward`：

```python
FLOAT32_ROUNDING_FACTOR = 8.0
ACTUATION_DOWNSTREAM_FIELDS = frozenset(
    {"qfrc_smooth", "qacc_smooth", "qfrc_constraint", "qacc"}
)


def actuator_rounding_atol(
    mjm: mujoco.MjModel, mjd: mujoco.MjData
) -> dict[str, np.ndarray]:
  """Returns float32 rounding bounds for actuator_force and qfrc_actuator."""
  if not mjm.nu or (mjm.opt.disableflags & mujoco.mjtDisableBit.mjDSBL_ACTUATION):
    return {}
  eps = float(np.finfo(np.float32).eps)
  length, velocity = mjd.actuator_length, mjd.actuator_velocity
  gain, bias = mjm.actuator_gainprm, mjm.actuator_biasprm
  gaintype, biastype = mjm.actuator_gaintype, mjm.actuator_biastype

  ctrl = mjd.ctrl.copy()
  if not (mjm.opt.disableflags & mujoco.mjtDisableBit.mjDSBL_CLAMPCTRL):
    limited = mjm.actuator_ctrllimited.astype(bool)
    ctrl[limited] = np.clip(
        ctrl[limited],
        mjm.actuator_ctrlrange[limited, 0],
        mjm.actuator_ctrlrange[limited, 1],
    )
  act_input = np.abs(ctrl)
  stateful = mjm.actuator_actnum > 0
  if np.any(stateful):
    act_ind = mjm.actuator_actadr[stateful] + mjm.actuator_actnum[stateful] - 1
    act = mjd.act[act_ind].copy()
    act_lim = mjm.actuator_actlimited[stateful].astype(bool)
    act[act_lim] = np.clip(
        act[act_lim],
        mjm.actuator_actrange[stateful][act_lim, 0],
        mjm.actuator_actrange[stateful][act_lim, 1],
    )
    act_input[stateful] = np.abs(act)

  gain_terms = np.abs(gain[:, 0]) + np.where(
      gaintype == mujoco.mjtGain.mjGAIN_AFFINE,
      np.abs(gain[:, 1] * length) + np.abs(gain[:, 2] * velocity),
      0.0,
  )
  bias_terms = np.where(
      biastype == mujoco.mjtBias.mjBIAS_AFFINE,
      np.abs(bias[:, 0])
      + np.abs(bias[:, 1] * length)
      + np.abs(bias[:, 2] * velocity),
      0.0,
  )
  affine = np.isin(
      gaintype,
      [int(mujoco.mjtGain.mjGAIN_FIXED), int(mujoco.mjtGain.mjGAIN_AFFINE)],
  ) & np.isin(
      biastype,
      [int(mujoco.mjtBias.mjBIAS_NONE), int(mujoco.mjtBias.mjBIAS_AFFINE)],
  )
  force_atol = np.where(
      affine,
      FLOAT32_ROUNDING_FACTOR * eps * (gain_terms * act_input + bias_terms),
      0.0,
  )

  moment = np.zeros((mjm.nu, mjm.nv))
  mujoco.mju_sparse2dense(
      moment,
      mjd.actuator_moment,
      mjd.moment_rownnz,
      mjd.moment_rowadr,
      mjd.moment_colind,
  )
  return {
      "actuator_force": force_atol,
      "qfrc_actuator": np.abs(moment).T @ force_atol,
  }


def actuation_conditioned(
    mjm: mujoco.MjModel, mjd: mujoco.MjData, warp_qfrc_actuator: np.ndarray
) -> mujoco.MjData:
  """Re-runs CPU mj_forward using MJWarp's qfrc_actuator to isolate downstream stages."""
  conditioned = copy_data(mjm, mjd)
  conditioned.qfrc_applied += (
      np.asarray(warp_qfrc_actuator, dtype=np.float64) - mjd.qfrc_actuator
  )
  mujoco.mj_forward(mjm, conditioned)
  return conditioned
```

### 3. 常见陷阱 2：病态质量矩阵（`M`）与平行轴相消

`M[i, j] = cdof_i' crb_b cdof_j` 会累加相对于运动学树根子树质心表达的复合刚体惯量（`crb`）。对于远离根节点的轻质远端刚体（例如人形机器人的手部/手指），平行轴项 $m |r|^2$ 远大于最终得到的 `M` 元素，且求解 $M x = f$ 会将 `float32` 舍入误差按 $|M^{-1}|$ 放大：

```python
def mass_matrix_scale(mjm: mujoco.MjModel, mjd: mujoco.MjData) -> np.ndarray:
  """Magnitude of spatial inertia terms summed into each entry of M."""
  cinert = np.abs(mjd.cinert)
  inertia = np.zeros((mjm.nbody, 6, 6))
  for k, (r, c) in enumerate(((0, 0), (1, 1), (2, 2), (0, 1), (0, 2), (1, 2))):
    inertia[:, r, c] = inertia[:, c, r] = cinert[:, k]
  mc = cinert[:, 6:9]
  skew = np.zeros((mjm.nbody, 3, 3))
  skew[:, 0, 1] = skew[:, 1, 0] = mc[:, 2]
  skew[:, 0, 2] = skew[:, 2, 0] = mc[:, 1]
  skew[:, 1, 2] = skew[:, 2, 1] = mc[:, 0]
  inertia[:, :3, 3:] = skew
  inertia[:, 3:, :3] = skew
  inertia[:, 3:, 3:] = cinert[:, 9, None, None] * np.eye(3)

  for b in range(mjm.nbody - 1, 0, -1):
    inertia[mjm.body_parentid[b]] += inertia[b]

  cdof = np.abs(mjd.cdof)
  scale = np.zeros((mjm.nv, mjm.nv))
  for i in range(mjm.nv):
    crb_cdof = inertia[mjm.dof_bodyid[i]] @ cdof[i]
    j = i
    while j >= 0:
      scale[i, j] = scale[j, i] = cdof[j] @ crb_cdof
      j = mjm.dof_parentid[j]
  scale[np.diag_indices(mjm.nv)] += mjm.dof_armature
  return scale


def mass_rounding_atol(
    mjm: mujoco.MjModel, mjd: mujoco.MjData
) -> dict[str, np.ndarray]:
  """Componentwise float32 forward-error bounds for M, qacc_smooth, and qacc."""
  if not mjm.nv:
    return {}
  eps = float(np.finfo(np.float32).eps)
  mass = np.zeros((mjm.nv, mjm.nv))
  mujoco.mj_fullM(mjm, mjd, mass)
  scale = mass_matrix_scale(mjm, mjd)
  abs_inv = np.abs(np.linalg.inv(mass))

  def bound(x: np.ndarray, f: np.ndarray) -> np.ndarray:
    return FLOAT32_ROUNDING_FACTOR * eps * (abs_inv @ (scale @ np.abs(x) + f))

  rows = np.repeat(np.arange(mjm.nv), mjm.M_rownnz)
  return {
      "M": FLOAT32_ROUNDING_FACTOR * eps * scale[rows, mjm.M_colind],
      "qacc_smooth": bound(mjd.qacc_smooth, np.abs(mjd.qfrc_smooth)),
      "qacc": bound(
          mjd.qacc, np.abs(mjd.qfrc_smooth) + np.abs(mjd.qfrc_constraint)
      ),
  }
```

### 4. 完整的批量 `forward_errors` 实现方案

```python
DEFAULT_FORWARD_TOLERANCES = {
    "xpos": (1e-5, 1e-4),
    "xquat": (1e-5, 1e-4),
    "site_xpos": (1e-5, 1e-4),
    "subtree_com": (1e-5, 1e-4),
    "ten_length": (1e-5, 1e-4),
    "actuator_length": (1e-5, 1e-4),
    "M": (1e-8, 1e-5),
    "actuator_force": (1e-3, 1e-3),
    "qfrc_actuator": (1e-3, 1e-3),
    "qfrc_bias": (1e-3, 1e-3),
    "qfrc_passive": (1e-3, 1e-3),
    "qfrc_smooth": (1e-3, 1e-3),
    "qacc_smooth": (1e-2, 1e-3),
    "qfrc_constraint": (1e-1, 1e-2),
    "qacc": (1e-1, 1e-2),
}


def forward_errors(
    mjm: mujoco.MjModel,
    states: Sequence[mujoco.MjData],
    tolerances: dict[str, tuple[float, float]] = DEFAULT_FORWARD_TOLERANCES,
) -> dict[str, dict[str, object]]:
  mjds = [copy_data(mjm, s) for s in states]
  for mjd in mjds:
    mujoco.mj_forward(mjm, mjd)

  m, d = put_batched(mjm, mjds)
  mjw.forward(m, d)
  check_overflow(d)
  warp_fields = {
      k: getattr(d, k).numpy() for k in set(tolerances) | {"qfrc_actuator"}
  }

  worst = {k: {"error": 0.0, "state": 0, "index": ()} for k in tolerances}
  for i, mjd in enumerate(mjds):
    mjd_cond = actuation_conditioned(mjm, mjd, warp_fields["qfrc_actuator"][i])
    extra = actuator_rounding_atol(mjm, mjd) | mass_rounding_atol(mjm, mjd_cond)
    for name, (atol, rtol) in tolerances.items():
      ref_data = mjd_cond if name in ACTUATION_DOWNSTREAM_FIELDS else mjd
      ref = np.asarray(getattr(ref_data, name), dtype=np.float64)
      if ref.size == 0:
        continue
      act = np.asarray(warp_fields[name][i], dtype=np.float64).reshape(ref.shape)
      if name == "xquat":
        sign = np.where(np.sum(ref * act, axis=-1, keepdims=True) < 0, -1.0, 1.0)
        act = act * sign
      norm = np.abs(ref - act) / (atol + rtol * np.abs(ref) + extra.get(name, 0.0))
      idx = np.unravel_index(np.argmax(norm), ref.shape)
      if float(norm[idx]) > worst[name]["error"]:
        worst[name] = {
            "error": float(norm[idx]),
            "state": i,
            "index": tuple(int(j) for j in idx),
            "mujoco": float(ref[idx]),
            "warp": float(act[idx]),
        }
  return worst
```

---

## 4. 顺序无关的接触匹配与歧义接触判定

### 1. 为何 `d.contact` 不能按索引逐一对比

1. **非确定性的 GPU 排序**：并行宽阶段/窄阶段线程的原子接触槽分配会打乱接触索引顺序。
2. **几何体对方向**：几何体 $A$ 与 $B$ 之间的接触可能存为 `(g1, g2)` 或 `(g2, g1)`（法线取反）。请将几何体对规范化为 `(min(g1, g2), max(g1, g2))`。
3. **MJWarp 仅传感器接触槽**：MJWarp 的主碰撞流水线会为参与碰撞传感器（`distance`、`normal`、`fromto`）的几何体对写入接触条目，即便它们在物理上并未发生碰撞。请用 `ContactType.CONSTRAINT | ContactType.PASSIVE` 掩码过滤 `d.contact.type`，并切片至 `nacon = min(int(d.nacon.numpy()[0]), d.naconmax)` 以筛选有效物理接触。
4. **贴近阈值的接触（`includemargin`）**：距离落在 `includemargin`（`margin - gap`）± `dist_tolerance`（`1e-5` m）内的接触，在 `float32` 与 `float64` 下完全可能合法地落在阈值两侧，必须在两端都予以排除。

```python
import collections
from mujoco_warp._src.types import ContactType

DEFAULT_CONTACT_DIST_TOLERANCE = 1e-5
EXPORTED_CONTACT_TYPES = ContactType.CONSTRAINT | ContactType.PASSIVE


def _contact_counts(
    geoms: np.ndarray,
    dists: np.ndarray,
    includemargins: np.ndarray,
    dist_tolerance: float,
) -> collections.Counter[tuple[int, int]]:
  counts = collections.Counter()
  for geom, dist, margin in zip(geoms, dists, includemargins):
    if abs(dist - margin) <= dist_tolerance:
      continue
    counts[(int(min(geom)), int(max(geom)))] += 1
  return counts


def contact_mismatches(
    mjd: mujoco.MjData,
    d: mjw.Data,
    world: int = 0,
    dist_tolerance: float = DEFAULT_CONTACT_DIST_TOLERANCE,
) -> dict[tuple[int, int], tuple[int, int]]:
  """Returns {(g1, g2): (mj_count, warp_count)} for geom pairs whose contact counts differ."""
  mj_c = mjd.contact
  mj_counts = _contact_counts(
      mj_c.geom, mj_c.dist, mj_c.includemargin, dist_tolerance
  )

  nacon = min(int(d.nacon.numpy()[0]), d.naconmax)
  exported = (d.contact.type.numpy()[:nacon] & EXPORTED_CONTACT_TYPES) != 0
  worldid = d.contact.worldid.numpy()[:nacon][exported]
  w = worldid == world
  warp_counts = _contact_counts(
      d.contact.geom.numpy()[:nacon][exported][w],
      d.contact.dist.numpy()[:nacon][exported][w],
      d.contact.includemargin.numpy()[:nacon][exported][w],
      dist_tolerance,
  )
  return {
      pair: (mj_counts[pair], warp_counts[pair])
      for pair in sorted(mj_counts.keys() | warp_counts.keys())
      if mj_counts[pair] != warp_counts[pair]
  }
```

### 2. 检测 Float32 歧义接触状态（`contacts_ambiguous`）

除贴近 `includemargin` 边界外，近乎平行表面（例如堆叠的立方体或网格）上的凸体碰撞（GJK/EPA）仅在 `mjm.opt.ccd_tolerance` 精度内良定义。若 CPU MuJoCo 自身在以下任一扰动下改变了接触数量，则该状态属于 `float32` 歧义状态：
- `float32` 状态舍入；
- 幅度为 `mjm.opt.ccd_tolerance` 的随机 `qpos` 扰动；
- 将 `mjm.opt.ccd_tolerance` 缩放 $10\times$ 或 $0.1\times$。

```python
def round_state_float32(mjm: mujoco.MjModel, d: mujoco.MjData) -> None:
  sig = int(mujoco.mjtState.mjSTATE_INTEGRATION)
  state = np.empty(mujoco.mj_stateSize(mjm, sig))
  mujoco.mj_getState(mjm, d, state, sig)
  mujoco.mj_setState(mjm, d, state.astype(np.float32), sig)


def contacts_ambiguous(
    mjm: mujoco.MjModel,
    state: mujoco.MjData,
    dist_tolerance: float = DEFAULT_CONTACT_DIST_TOLERANCE,
    num_perturbations: int = 2,
    seed: int = 0,
) -> bool:
  """Returns True if contact counts at `state` are sensitive to float32 / CCD tolerance."""

  def counts_at(qpos_delta=None):
    d = copy_data(mjm, state)
    if qpos_delta is not None:
      round_state_float32(mjm, d)
      mujoco.mj_integratePos(mjm, d.qpos, qpos_delta, 1.0)
    mujoco.mj_fwdPosition(mjm, d)
    c = d.contact
    near = bool(np.any(np.abs(c.dist - c.includemargin) <= dist_tolerance))
    return near, _contact_counts(
        c.geom, c.dist, c.includemargin, dist_tolerance
    )

  near, base_counts = counts_at()
  if near:
    return True
  rng = np.random.default_rng(seed)
  tol = mjm.opt.ccd_tolerance
  deltas = [np.zeros(mjm.nv)] + [
      rng.uniform(-tol, tol, mjm.nv) for _ in range(num_perturbations)
  ]
  if any(counts_at(dq)[1] != base_counts for dq in deltas):
    return True
  try:
    for factor in (10.0, 0.1):
      mjm.opt.ccd_tolerance = tol * factor
      if counts_at()[1] != base_counts:
        return True
    return False
  finally:
    mjm.opt.ccd_tolerance = tol
```

> [!NOTE]
>
> **已知碰撞器差异（Box-Box 与最大接触数）：** 默认情况下（启用 `NATIVECCD` 且 box-box margin 为零），MJWarp 会将 box-box 几何体对路由至通用凸体 GJK/EPA 碰撞器（最多 4 个接触点），而 CPU MuJoCo 始终使用专用的 `mjc_BoxBox` 原语碰撞器（最多 8 个接触点）。设置 `m.opt.disableflags |= mjw.DisableBit.NATIVECCD`（或 `<flag nativeccd="disable"/>`）可将 MJWarp 切换至原语 box-box 移植实现。

---

## 5. 批量单步一致性与 Float32 基线推演

### 1. 在 CPU 上模拟 Float32 动力学扰动

为定量确定给定模型上纯粹由 `float32` 算术造成的轨迹发散幅度，可运行一个影子 CPU `MjData`：将状态舍入为 `float32`，并注入一个与驱动及质量矩阵求解中单个 `float32` ULP 相当的随机广义力扰动 `dqfrc`：

```python
def float32_perturbation(
    mjm: mujoco.MjModel, d: mujoco.MjData, rng: np.random.Generator
) -> np.ndarray:
  atol = actuator_rounding_atol(mjm, d) | mass_rounding_atol(mjm, d)
  if "qacc" not in atol:
    return np.zeros(mjm.nv)
  mass = np.zeros((mjm.nv, mjm.nv))
  mujoco.mj_fullM(mjm, d, mass)
  dqfrc = mass @ (atol["qacc"] * rng.uniform(-1, 1, mjm.nv))
  if "qfrc_actuator" in atol:
    dqfrc += atol["qfrc_actuator"] * rng.uniform(-1, 1, mjm.nv)
  return dqfrc / FLOAT32_ROUNDING_FACTOR
```

### 2. 批量单步轨迹评估（`step_errors`）

将整条轨迹的全部 $T$ 个状态打包为 `nworld = T` 个世界并在单次 `mjw.step(m, d)` 调用中执行，可在一次 GPU 启动中评估整条推演的单步精度而不累积漂移：

```python
def step_errors(
    mjm: mujoco.MjModel,
    initial_state: mujoco.MjData,
    ctrls: np.ndarray,
    seed: int = 0,
) -> dict[str, np.ndarray]:
  """Compares 1-step MJWarp vs CPU along a CPU trajectory of length len(ctrls)."""
  rng = np.random.default_rng(seed)
  mjd = copy_data(mjm, initial_state)
  mujoco.mj_forward(mjm, mjd)
  mjd_f32 = mujoco.MjData(mjm)

  nstep = len(ctrls)
  pre_states, post_states = [], []
  qvel_baseline = np.zeros(nstep)
  ambiguous = np.zeros(nstep, dtype=bool)

  for i, ctrl in enumerate(ctrls):
    mjd.ctrl[:] = ctrl
    ambiguous[i] = contacts_ambiguous(mjm, mjd)
    pre_states.append(copy_data(mjm, mjd))

    mujoco.mj_copyData(mjd_f32, mjm, mjd)
    round_state_float32(mjm, mjd_f32)
    mujoco.mj_forward(mjm, mjd_f32)
    mjd_f32.qfrc_applied[:] += float32_perturbation(mjm, mjd_f32, rng)
    mujoco.mj_step(mjm, mjd_f32)

    mujoco.mj_step(mjm, mjd)
    post_states.append(copy_data(mjm, mjd))
    qvel_baseline[i] = np.max(np.abs(mjd.qvel - mjd_f32.qvel), initial=0.0)

  nconmax, njmax = capacities(post_states)
  m, d = put_batched(mjm, pre_states, nconmax, njmax)
  mjw.step(m, d)
  check_overflow(d)

  qvel_mj = np.stack([s.qvel for s in post_states])
  qvel_diff = np.abs(qvel_mj - d.qvel.numpy())
  return {
      "qvel_err": np.max(qvel_diff, axis=1, initial=0.0),
      "qvel_baseline": qvel_baseline,
      "ambiguous": ambiguous,
  }
```

### 3. 开环推演对比（`rollout_errors`）

对比完整开环推演时，将 `qpos_err` / `qvel_err` 与 `qpos_baseline` / `qvel_baseline` 绘图或数值对比：
- 如果 `qvel_err` 始终与 `qvel_baseline` 相当（或仅在 `ambiguous[t]` 为 `True` 之后才开始增长），则该推演发散属于预期的 `float32` 轨迹敏感性。
- 如果在 `ambiguous[:t+1]` 全为 `False` 的情况下，第 $t$ 步出现 `qvel_err >> qvel_baseline`，请提取 `pre_states[t]` 并运行 `forward_errors(mjm, [pre_states[t]])` 和 `contact_mismatches`，精确定位导致 Bug 的阶段和模型元素。

### 4. 适配至 MJX（`mujoco.mjx`）

将 CPU MuJoCo 与 MJX（`from mujoco import mjx`）对比时，相同的状态条件化与容差原则同样适用：
- 将 `put_batched` + `mjw.forward(m, d)` 替换为 `mjx.put_model(mjm)`、`jax.vmap(lambda s: mjx.put_data(mjm, s))` 以及 `jax.jit(jax.vmap(mjx.forward, in_axes=(None, 0)))(mx, dx_batch)`。
- 在 MJX 的 JAX 后端中，所有候选几何体对接触槽都会静态存在于 `dx.contact` 中；有效接触满足 `dx.contact.dist < dx.contact.includemargin`（忽略落在 `includemargin` ± `dist_tolerance` 范围内的接触槽）。

---

## 6. 核心参考文档

-   [MJWarp 与 MuJoCo 差异及碰撞器](../../mjwarp/index.rst)（`.. _mjwDiff:`、`.. _mjwOverflow:`、`.. _mjwPairwise:`、`.. _mjwBoxBox:`）
-   [MJX 特性一致性与注意事项](../../mjx.rst)（`.. _MjxFeatureParity:`、`.. _MjxSharpBits:`）
-   [前向流水线阶段、驱动与求解器](../../computation/index.rst)（`.. _Pipeline:`、`.. _piStages:`、`.. _geActuation:`、`.. _Solver:`、`.. _Collision:`）
-   [积分状态（`mjSTATE_INTEGRATION`）与求解器热启动](../../programming/simulation.rst)（`.. _siIntegrationState:`、`.. _siWarmstart:`）
-   [C 前向计算子组件 API](../../APIreference/functions.rst)（`.. _Components:`、`.. _Subcomponents:`）
