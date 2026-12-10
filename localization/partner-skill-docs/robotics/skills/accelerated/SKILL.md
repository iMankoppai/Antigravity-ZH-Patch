---
name: mujoco-accelerated
description: >-
  基于 MJX（JAX 中的 mujoco.mjx）与 MJWarp（CUDA 中的 mujoco_warp）的 MuJoCo GPU 与 TPU 批量仿真：
  涵盖并行 rollout（jax.vmap）、轨迹扫描（jax.lax.scan）、可微性、设备内存迁移（put_model、put_data）、
  静态接触容量配置（max_contact_points、max_geom_pairs、nconmax、njmax）、float32 精度与 XLA 编译缓存。
  仅用于 MuJoCo MJX 或 MJWarp 的 GPU/TPU 批量 rollout、RL 环境与可微 MuJoCo 物理仿真。
  请勿用于未导入 `mujoco.mjx` 或 `mujoco_warp` 的自定义非 MuJoCo JAX/CUDA Warp 仿真
  （例如自定义 2D 游戏、分子动力学、轨道力学、DEM 颗粒求解器或浅水 PDE），亦不用于 CPU 仿真（mujoco-python）、
  跨引擎一致性调试（mujoco-parity）、渲染（mujoco-rendering）或 GUI（mujoco-gui）。
metadata:
  publisher: google
---

# MuJoCo 加速计算：MJX 与 MJWarp GPU 后端

> [!TIP]
>
> **官方 MuJoCo 文档（`doc/*.rst`）：** 在 MuJoCo 源码检出目录中可直接阅读
> [`../../mjx.rst`](../../mjx.rst)（`.. _Mjx:`、`.. _MjxWarp:`、`.. _MjxJAX:`）、[`../../mjx_api.rst`](../../mjx_api.rst)、[`../../mjwarp/index.rst`](../../mjwarp/index.rst)（`.. _MJW:`）与 [`../../mjwarp/api.rst`](../../mjwarp/api.rst)（`.. _Label:` grep 主要留给 `python.rst` 这类超大文件）。若不在源码目录中，`pip install mujoco` 已离线内置相同的 `doc/*.rst` 目录树，位于 `pathlib.Path(mujoco.__file__).parent / 'doc'`；否则可访问 `https://mujoco.readthedocs.io/en/latest/<path>.html`（已发布页面用 `/en/stable/`；Sphinx 锚点会将标签转为小写，例如 `.. _PyBatch:` → `#pybatch`），代码仓库相对路径（`../../../`）则可于 `https://github.com/google-deepmind/mujoco/tree/main/` 下查阅。
>
> **相关技能：**
>
> -   [mujoco-python](../python/SKILL.md) —— CPU 物理仿真、运动学与完整求解器套件。
> -   [mujoco-parity](../parity/SKILL.md) —— CPU MuJoCo 与 MJWarp/MJX 之间的跨引擎物理一致性核验（`forward` 隔离、接触匹配与 `float32` 基线 rollout）。
> -   [mujoco-studio](../studio/SKILL.md) —— 交互式仿真与 Studio 查看器插件。
> -   [mujoco-deformables](../deformables/SKILL.md) —— Flex/软体建模以及 CPU 与 MJWarp GPU 基准对比区间（`references/mjwarp.md`）。

> [!IMPORTANT]
>
> MJX 与 MJWarp 均为**仅限 Python** 的加速后端。标准 CPU 仿真通过 `import mujoco` 以全精度 `float64` 运行。

## 1. 后端对比：C++ vs MJX-JAX vs MJX-Warp vs MJWarp

| 特性 | C++ 引擎（默认） | MJX-JAX (`impl='jax'`) | MJX-Warp (`impl='warp'`) | MJWarp (CUDA) |
| :--- | :--- | :--- | :--- | :--- |
| **导入方式** | `import mujoco`（`mujoco.batch`、`mujoco.rollout`） | `from mujoco import mjx` | `from mujoco import mjx` | `import mujoco_warp as mjw` |
| **硬件** | CPU | CPU / GPU / TPU | NVIDIA GPU | NVIDIA GPU |
| **精度** | float64 | float32 | float32 | float32 |
| **可微性** | ❌ 否 | ✅ 是（JAX 梯度） | ❌ 否 | ❌ 否 |
| **批量步进** | ✅ `mujoco.batch.Batch` 与 `mujoco.rollout`（CPU 线程） | ✅ `jax.vmap` | ✅ `jax.vmap`（CUDA 内核） | ✅ 原生 CUDA 批量 |
| **求解器** | Newton、CG、PGS、**noslip** | Newton、CG | Newton、CG | Newton、CG |
| **约束岛** | ✅ 是 | ❌ 否 | ✅ 是 | ✅ 是 |
| **引擎插件** | 所有引擎插件 | ❌ 否 | 仅 SDF 插件 | 仅 SDF 插件 |

完整特性一致性及求解器/碰撞细节请参阅 [mjx.rst](../../mjx.rst)（`.. _MjxWarp:`、`.. _MjxJAX:`、`.. _MjxFeatureParity:`）与 [mjwarp/index.rst](../../mjwarp/index.rst)（`.. _mjwDiff:`）。若需在不依赖 JAX 或 CUDA 的条件下进行多线程 CPU 批量仿真（支持 `float64`、`noslip`/`PGS` 以及全部引擎插件），可使用有状态的 `mujoco.batch.Batch`（适用于交互式 RL 步进、子集重置与逐仿真域随机化，见 [python.rst](../../python.rst) `.. _PyBatch:`）或无状态的 `mujoco.rollout`（见 `.. _PyRollout:` 及 [programming/simulation.rst](../../programming/simulation.rst) `.. _siBatch:`）。

## 2. MJX 工作流（JAX）

MJX 将 MuJoCo 数据结构转换为不可变的 JAX pytree，在 GPU 与 TPU 上原生运行。

```python
import mujoco
from mujoco import mjx

# 1. Load CPU model and data
model = mujoco.MjModel.from_xml_path('scene.xml')
data = mujoco.MjData(model)

# 2. Transfer to device (GPU/TPU)
mjx_model = mjx.put_model(model)
mjx_data = mjx.put_data(model, data)

# 3. Step on device (functional paradigm returns new data)
mjx_data = mjx.step(mjx_model, mjx_data)

# 4. Copy data back to host CPU
mjx.get_data_into(data, model, mjx_data)
print(data.body('torso').xpos)
```

在 NVIDIA GPU 上且无需 JAX 自动微分时，可向 `mjx.put_model(model, impl='warp')` 与 `mjx.make_data(model, impl='warp', naconmax=..., njmax=...)`（需安装 `pip install mujoco-mjx[warp]`）传入 `impl='warp'`，在 JAX（`jax.jit` / `jax.vmap`）内直接调用 MJWarp 的 CUDA 接触/约束内核；使用 `Data.where(...)` 执行按世界的条件重置，并阅读 [mjx.rst](../../mjx.rst)（`.. _MjxWarp:`、`.. _MjxWarpGraphModes:`、`.. _MjxPerformanceWarp:`）了解 CUDA 图模式与批量渲染。

## 3. 高吞吐 Rollout：`jax.vmap` 与 `jax.lax.scan`

### 并行批处理（`jax.vmap`）

```python
import jax
from mujoco import mjx

# Vectorize step over batch dimension (model unbatched, data batched)
batched_step = jax.vmap(mjx.step, in_axes=(None, 0))

# JIT-compile for maximum device throughput
batched_step_jit = jax.jit(batched_step)
batch_data = batched_step_jit(mjx_model, batch_data)
```

### 多步轨迹 Rollout（`jax.lax.scan`）

在 RL 环境步进中，通过 `scan` 扫描时间步以避开 Python 循环开销：

```python
def rollout(model: mjx.Model, init_data: mjx.Data, ctrl_sequence: jax.Array):
  def step_fn(d, ctrl):
    d = d.replace(ctrl=ctrl)
    d = mjx.step(model, d)
    return d, (d.qpos, d.sensordata)

  final_data, trajectory = jax.lax.scan(step_fn, init_data, ctrl_sequence)
  return final_data, trajectory
```

## 4. 静态接触与约束缓冲配置

JAX 要求静态数组形状，因此接触与约束缓冲区在创建设备数据时就已固定尺寸，而非按步动态分配。

### MJX（默认 JAX 实现）

接触缓冲区是**根据模型**而非 `data.ncon` 分配尺寸的：经过 `contype`/`conaffinity`、`exclude` 和 `pair` 过滤后，每对可能发生碰撞的几何体都会分配固定数量的接触槽位，这就是为什么大型场景会产生庞大的 `efc_*` 数组并导致编译缓慢。如果 CPU `MjData` 中已有的接触数超出该容量，`put_data` 会抛出 `ValueError`。此模式下 `mjx.put_data` 的 `njmax` 参数会被忽略。

如需缩小缓冲区，可在 MJCF 中使用自定义 numeric 项设限：

```xml
<custom>
  <!-- keep only the N closest geom pairs (bounding spheres) per geom-type pair -->
  <numeric name="max_geom_pairs" data="16"/>
  <!-- keep only the N deepest contacts per condim group -->
  <numeric name="max_contact_points" data="32"/>
</custom>
```

同时应借助 `contype`/`conaffinity` 与 `<exclude>` 削减候选几何对数量，并优先采用基本几何体而非网格。

### MJWarp（及 `mjx.put_data(..., impl='warp')`）

缓冲区大小通过显式参数指定；省略时回退至根据模型推导的默认值：

-   `nconmax`：每个世界的接触数上限（MJWarp `put_data`/`make_data`）。
-   `naconmax`：所有世界的总接触数上限。
-   `njmax`：**每个世界**的约束行数（`efc`）硬上限。

若输入 `MjData` 超出任一容量，`put_data` 会直接报错。步进过程中超出的接触/约束会被丢弃、打印警告，并置位按世界记录的 `d.overflow` 位掩码（`mjw.OverflowType`），因此请按峰值场景预留容量。

## 5. MJX 命名访问与 `bind()`

MJX 通过 `bind()` 在 JAX 数组之上提供声明式命名访问：

```python
spec = mujoco.MjSpec.from_file('model.xml')
model = spec.compile()
data = mujoco.MjData(model)

mx = mjx.put_model(model)
dx = mjx.put_data(model, data)

# Read body positions from JAX device arrays
torso_pos = dx.bind(mx, spec.body('torso')).xpos

# Functional update of control inputs
dx = dx.bind(mx, spec.actuators).set('ctrl', [1.0, 0.5])
```

## 6. MJWarp 指南（NVIDIA CUDA）

MJWarp（`mujoco_warp`）是一款不依赖 JAX 的 CUDA 原生仿真器，专为在 NVIDIA 硬件上实现极致批处理吞吐而优化：

```python
import mujoco
import mujoco_warp as mjw

model = mujoco.MjModel.from_xml_path('scene.xml')
data = mujoco.MjData(model)

# Transfer to CUDA: one model, nworld copies of the data
mjw_model = mjw.put_model(model)
mjw_data = mjw.put_data(model, data, nworld=4096, nconmax=64, njmax=256)
# or allocate fresh: mjw.make_data(model, nworld=4096, nconmax=64, njmax=256)

# Advance all 4096 environments in parallel (in place)
mjw.step(mjw_model, mjw_data)

# Fields are Warp arrays with a leading world dimension
qpos = mjw_data.qpos.numpy()  # (4096, nq)

# Copy one world back to CPU MjData
mjw.get_data_into(data, model, mjw_data, world_id=0)
```

## 7. 特性一致性、调优与常见坑点

在选择碰撞体、求解器或调优吞吐量时，请直接查阅 RST 手册中权威的特性一致性与性能章节，而不要依赖静态特性快照：

-   **支持的几何体、求解器及与 CPU MuJoCo 的差异**：参见 [mjx.rst](../../mjx.rst)（`.. _MjxFeatureParity:`、`.. _MjxSharpBits:`）和 [mjwarp/index.rst](../../mjwarp/index.rst)（`.. _mjwDiff:`、`.. _mjwPairwise:`、`.. _mjwBoxBox:`）。特别注意：`noslip` 与 `PGS` 求解器仅支持 CPU，且 MJX-JAX 采用整体求解而无约束岛拆分。
-   **性能调优、CUDA 图与域随机化**：参见 [mjx.rst](../../mjx.rst)（`.. _MjxPerformance:`、`.. _MjxPerformanceJAX:`、`.. _MjxPerformanceWarp:`）、[mjwarp/index.rst](../../mjwarp/index.rst)（`.. _mjwPerf:`、`.. _mjwGC:`、`.. _mjwOverflow:`、`.. _mjwBatch:`），以及 [modeling.rst](../../modeling.rst)（`.. _CTuning:`、`.. _CTuningGlobal:`、`.. _CTuningModel:`）中关于时间步长、求解器/迭代次数、摩擦锥及基本体 vs. 网格碰撞权衡的通用说明。

### 高频坑点

1.  **Float32 精度**：GPU 后端运行在单精度（`float32`）下。刚性系统可能出现数值漂移或 NaN 错误，可通过增大 `model.opt.iterations` 或减小 `model.opt.timestep` 加以缓解。将 `float32` GPU 物理与 CPU MuJoCo 进行对比时，请参阅 [`mujoco-parity`](../parity/SKILL.md)。
2.  **MJX 中的不可变性**：`mjx.Data` 是 JAX pytree，原地赋值会报错，请使用 `.replace()`：
    ```python
    mjx_data = mjx_data.replace(qpos=new_qpos)
    ```
3.  **编译缓存**：启用持久化 XLA 缓存以避免启动时反复长时间重编译：
    ```python
    import jax
    jax.config.update('jax_compilation_cache_dir', '/tmp/jax_cache')
    ```

## 8. 核心参考资料

### 文档

-   [MJX 指南（`MJX-JAX` 与 `MJX-Warp`）](../../mjx.rst)（`.. _Mjx:`、`.. _MjxWarp:`、`.. _MjxJAX:`、`.. _MjxFeatureParity:`、`.. _MjxPerformance:`、`.. _MjxSharpBits:`）及 [MJX API 参考](../../mjx_api.rst)
-   [MuJoCo Warp (MJWarp) 指南](../../mjwarp/index.rst)（`.. _MJW:`、`.. _MJW_Usage:`、`.. _mjwPerf:`、`.. _mjwOverflow:`、`.. _mjwBatch:`、`.. _mjwDiff:`）及 [MJWarp API 参考](../../mjwarp/api.rst)
-   [Python 绑定（`mujoco.batch` 与 `mujoco.rollout`）](../../python.rst)（`.. _PyNamed:`、`.. _PyBatch:`、`.. _PyRollout:`）、[模型调优指南](../../modeling.rst)（`.. _CTuning:`）及 [MuJoCo Menagerie](../../models.rst)（`.. _Menagerie:`）

### Notebook、模型与 RL 生态

-   **教程与测试**：[mjx.rst](../../mjx.rst)、[MJX 支持测试](../../../mjx/mujoco/mjx/_src/support_test.py)、[人形机器人模型](../../../model/humanoid/humanoid.xml) 及 [基准测试模型](../../../test/benchmark/testdata/100_humanoids_chol.xml)
-   **RL 与仿真生态**（见 [mjwarp/index.rst](../../mjwarp/index.rst)，`.. _mjwFAQ:`）：
    -   [MuJoCo Playground](https://playground.mujoco.org)（[`google-deepmind/mujoco_playground`](https://github.com/google-deepmind/mujoco_playground)）—— 基于 MuJoCo、`mujoco_warp` 与 [`reaf-sim`](https://reaf-sim.readthedocs.io) 的 PyTorch sim-to-real 机器人工作流（RL、遥操作、系统辨识、VLM 操作；并在 `rss2025/` 中提供 JAX/MJX RL 环境）。
    -   [`reaf-sim`](https://reaf-sim.readthedocs.io)（[`google-deepmind/reaf-sim`](https://github.com/google-deepmind/reaf-sim)）—— 将 `DeviceLayer` 与 `TaskLayer` 解耦的 PyTorch 环境编写库。
    -   [MuJoCo Warp（`google-deepmind/mujoco_warp`）](https://github.com/google-deepmind/mujoco_warp) —— 独立的 `mujoco_warp` 代码仓库（含 `notebooks/tutorial.ipynb`、性能基准与 Warp 内核）。
    -   [MuJoCo MPC（`google-deepmind/mujoco_mpc`）](https://github.com/google-deepmind/mujoco_mpc) —— 实时模型预测控制与 MJX 规划基线。
