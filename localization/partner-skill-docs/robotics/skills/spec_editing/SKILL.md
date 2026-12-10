---
name: mujoco-spec-editing
description: >-
  使用 MjSpec（Python 中的 `mujoco.MjSpec` 与 C++ 中的 `mjSpec`）进行 MuJoCo 程序化模型构建、编辑与调优：
  涵盖刚体、几何体、关节、站点、相机、带前缀命名空间的子模型挂载、执行器（位置伺服、力矩电机、速度驱动、trntype）、
  基线 option/default 覆盖（implicitfast、椭圆摩擦锥、solref、solimp、armature、damping）、碰撞位掩码
  （contype、conaffinity）、摩擦（condim）、默认类（MjsDefault）、程序化网格、元素删除与 spec 重编译
  （spec.recompile）。仅用于编写或调优 MuJoCo MJCF/MjSpec 模型、添加刚体/几何体/执行器以及挂载子模型。
  请勿用于不使用 MuJoCo `MjSpec` 的自定义非 MuJoCo XML/场景图 API 设计，亦不用于可变形 flex/布料/线缆建模
  （mujoco-deformables）、仿真步进（mujoco-python）或渲染（mujoco-rendering）。
metadata:
  publisher: google
---

# MuJoCo Spec 编辑：构建与修改模型

> [!TIP]
>
> **官方 MuJoCo 文档（`doc/*.rst`）：** 在 MuJoCo 源码检出目录中可直接阅读较短章节如
> [`../../programming/modeledit.rst`](../../programming/modeledit.rst)（`.. _meOverview:`）与
> [`../../overview.rst`](../../overview.rst)；对于大型参考文件如
> [`../../modeling.rst`](../../modeling.rst)（`.. _ProceduralModeling:`、`.. _Mechanisms:`、`.. _CTuning:`）、
> [`../../XMLreference.rst`](../../XMLreference.rst)、[`../../python.rst`](../../python.rst)（`.. _PyModelEdit:`）以及
> [`../../APIreference/functions.rst`](../../APIreference/functions.rst)，请按字面锚点 `.. _Label:` 执行 grep 定位。若不在源码目录中，`pip install mujoco` 已离线内置相同的 `doc/*.rst` 目录树，位于 `pathlib.Path(mujoco.__file__).parent / 'doc'`；否则可访问 `https://mujoco.readthedocs.io/en/latest/<path>.html`（已发布页面用 `/en/stable/`；`functions.rst` 渲染在 `APIreference/APIfunctions.html` 内，Sphinx 锚点会将标签转为小写，例如 `.. _meOverview:` → `#meoverview`），代码仓库相对路径（`../../../`）则可于 `https://github.com/google-deepmind/mujoco/tree/main/` 下查阅。
>
> **相关技能：**
>
> -   [mujoco-deformables](../deformables/SKILL.md) —— 可变形 `<flexcomp>`、`<flex>` 与 `<skin>` 建模（1D 杆件、2D 布料/壳体、3D 有限元软体及附着约束）。
> -   [mujoco-python](../python/SKILL.md) —— 仿真生命周期、步进与诊断。
> -   [mujoco-rendering](../rendering/SKILL.md) —— 离屏图像渲染与相机配置。
> -   [mujoco-studio](../studio/SKILL.md) —— 交互式查看器与 Studio 插件。

## 1. 使用 MjSpec 进行程序化建模

`MjSpec` 是与 MJCF XML schema 一一对应的可变 C++/Python 数据结构，支持以编程方式构建和修改模型。

```python
import mujoco

spec = mujoco.MjSpec()

# Add a body with a freejoint and sphere geom
body = spec.worldbody.add_body(name='ball', pos=[0, 0, 1.0])
body.add_freejoint()
body.add_geom(type=mujoco.mjtGeom.mjGEOM_SPHERE, size=[0.1], rgba=[1, 0, 0, 1])

# Compile to MjModel
model = spec.compile()
```

在 C++ 中：
```cpp
#include <mujoco/mujoco.h>

mjSpec* spec = mj_makeSpec();
mjsBody* body = mjs_addBody(mjs_findBody(spec, "world"), nullptr);
body->pos[2] = 1.0;
mjs_addFreeJoint(body);
mjsGeom* geom = mjs_addGeom(body, nullptr);
geom->type = mjGEOM_SPHERE;
geom->size[0] = 0.1;

mjModel* model = mj_compile(spec, nullptr);
if (!model) printf("%s\n", mjs_getError(spec));
mj_deleteSpec(spec);
```

## 2. 构建层级结构：刚体、几何体、关节与站点

### 添加元素

```python
body = spec.worldbody.add_body(name='arm', pos=[0, 0, 0.5])

# Geom with capsule shape
geom = body.add_geom(
    name='arm_geom',
    type=mujoco.mjtGeom.mjGEOM_CAPSULE,
    size=[0.05, 0.25],
    rgba=[0.2, 0.6, 1.0, 1.0],
)

# Hinge joint
joint = body.add_joint(
    name='shoulder',
    type=mujoco.mjtJoint.mjJNT_HINGE,
    axis=[0, 1, 0],
    range=[-1.57, 1.57],
)

# Sensor site and camera
site = body.add_site(name='grip_site', pos=[0, 0, 0.25])
cam = body.add_camera(name='tool_cam', pos=[0, -0.5, 0.25], xyaxes=[1, 0, 0, 0, 0, 1])
```

### 几何体尺寸参数参考

| 几何体类型 | `size` 参数语义 |
| :--- | :--- |
| `mjGEOM_SPHERE` | `[radius]` |
| `mjGEOM_CAPSULE` | `[radius, half_length]`（使用 `fromto` 时为 `[radius]`） |
| `mjGEOM_CYLINDER` | `[radius, half_length]`（使用 `fromto` 时为 `[radius]`） |
| `mjGEOM_BOX` | `[half_x, half_y, half_z]` |
| `mjGEOM_ELLIPSOID`| `[radius_x, radius_y, radius_z]` |
| `mjGEOM_PLANE` | `[half_x, half_y, grid_spacing]` |

> [!WARNING]
>
> 为胶囊（capsule）或圆柱（cylinder）指定 `fromto=[x1, y1, z1, x2, y2, z2]` 时，`size` 仅接受**一个值**（`[radius]`）；长度由端点自动计算。

### 姿态关键字

同一时间仅能使用**一种**姿态表示方式：
-   `quat=[w, x, y, z]`（原生表示）
-   `euler=[a1, a2, a3]`（旋转顺序由 `spec.compiler.eulerseq` 决定，默认 `'xyz'`）
-   `axisangle=[x, y, z, angle]`
-   `xyaxes=[x_x, x_y, x_z, y_x, y_y, y_z]`
-   `zaxis=[x, y, z]`

除非将 `spec.compiler.degree = False`，否则 `euler` 与 `axisangle` 中的角度单位均为度（参见 [modeling.rst](../../modeling.rst) `.. _COrientation:` 与 [XMLreference.rst](../../XMLreference.rst) `.. _body-geom:`）。

## 3. 子模型组合与挂载

通过带前缀命名空间的子 spec 挂载实现模块化模型组合（参见 [programming/modeledit.rst](../../programming/modeledit.rst)，`.. _meAttachment:` 与 `.. _meAttributeMerging:`）：

```python
parent = mujoco.MjSpec()
child = mujoco.MjSpec()

child_body = child.worldbody.add_body(name='gripper')
child_body.add_geom(size=[0.05], type=mujoco.mjtGeom.mjGEOM_SPHERE)

# Attach child spec to a mount site on the parent
mount_site = parent.worldbody.add_site(name='mount', pos=[0, 0, 1.0])
parent.attach(child, site=mount_site, prefix='gripper_')
# Child body is renamed to 'gripper_gripper' in parent
```

### 跨子模型等式约束

当需要连接来自两个不同子 spec 的刚体（例如双臂系统）时，先将两个子 spec 都挂载到共同父 spec 下，再在父 spec 上声明约束：

```python
left_mount = parent.worldbody.add_frame(pos=[0, 0.3, 0])
right_mount = parent.worldbody.add_frame(pos=[0, -0.3, 0])
parent.attach(arm1_spec, frame=left_mount, prefix='left_')
parent.attach(arm2_spec, frame=right_mount, prefix='right_')

eq = parent.add_equality(
    type=mujoco.mjtEq.mjEQ_CONNECT,
    objtype=mujoco.mjtObj.mjOBJ_BODY,
    name1='left_hand',
    name2='right_hand',
)
eq.data[0:3] = [0, 0, 0]  # connect anchor, in name1's body frame
```

> [!NOTE]
>
> `attach()` 必须传入 `frame=` 或 `site=` 两者之一；两者均省略将抛出 `ValueError`。

## 4. 删除与动态修改元素

### 删除元素

将元素对象传给 `spec.delete()`；删除一个刚体会连同其子树一并移除：

```python
spec.delete(spec.body('unwanted_body'))
spec.delete(spec.geom('old_geom'))
spec.delete(spec.joint('redundant_joint'))
spec.delete(spec.actuator('motor'))
```

### 保留状态的重编译

在运行时修改模型结构时，使用 `spec.recompile` 以保留现有物理状态：

```python
# Add new tool to robot
spec.worldbody.add_geom(name='tool_tip', size=[0.02], type=mujoco.mjtGeom.mjGEOM_SPHERE)

# Recompile keeping positions/velocities intact
model, data = spec.recompile(model, data)
```

## 5. 执行器与伺服驱动

务必显式设置传动类型（`trntype`）：

```python
# 1. Torque Motor
motor = spec.add_actuator(
    name='torque_actuator',
    target='shoulder',
    trntype=mujoco.mjtTrn.mjTRN_JOINT,
)
motor.set_to_motor()

# 2. Stiff Position Servo (Recommended for position control)
servo = spec.add_actuator(
    name='pos_servo',
    target='shoulder',
    trntype=mujoco.mjtTrn.mjTRN_JOINT,
)
servo.set_to_position(kp=200.0, dampratio=1.0)  # Pair with implicitfast (kv defaults to 0)
servo.forcelimited = True
servo.forcerange = [-50.0, 50.0]     # Peak torque in Nm
servo.ctrllimited = True
servo.ctrlrange = [-1.57, 1.57]      # Target angle in radians

# 3. Velocity Actuator
vel = spec.add_actuator(
    name='vel_driver',
    target='wheel_joint',
    trntype=mujoco.mjtTrn.mjTRN_JOINT,
)
vel.set_to_velocity(kv=10.0)
```

> [!CAUTION]
>
> 辅助方法 `set_to_position()` 与 `set_to_motor()` 仅配置增益，**不会**设置传动类型。你必须始终显式指定 `trntype=mujoco.mjtTrn.mjTRN_JOINT`（或其他有效传动类型）。参见 [modeling.rst](../../modeling.rst)（`.. _CActuators:`、`.. _CActShortcuts:`）与 [XMLreference.rst](../../XMLreference.rst)（`.. _actuator:`）。

## 6. 默认类（继承与样式复用）

默认类（`MjsDefault`）提供级联的属性与样式继承机制（参见 [modeling.rst](../../modeling.rst) `.. _CDefault:` 与 [programming/modeledit.rst](../../programming/modeledit.rst) `.. _meDefault:`）：

```python
# Create child class under root 'main' class
main_class = spec.default
rubber = spec.add_default('rubber', main_class)
rubber.geom.friction = [1.5, 0.01, 0.001]
rubber.geom.density = 1200.0

# Assign class at creation
body.add_geom(rubber, name='tire', type=mujoco.mjtGeom.mjGEOM_CYLINDER, size=[0.1, 0.05])

# Assign class post-creation (must pass MjsDefault object, NOT a string)
other_geom.classname = rubber
```

### 基线调优覆盖（`<option>` 与根 `<default>`）

部分内部默认值（`Euler`、`impratio=1` 的 `pyramidal` 摩擦锥、较软的 `solref="0.02 1"`、零关节 `armature`/`damping`）仅出于向后兼容而保留，并非面向新机器人模型的最佳配置。建议在项目开头统一覆盖它们（完整原理及按优先级排序的参数指南见 [modeling.rst](../../modeling.rst) `.. _CTuning:`、`.. _CTuningDefaults:`、`.. _CTuningGlobal:`、`.. _CTuningModel:`）：

```python
spec.option.integrator = mujoco.mjtIntegrator.mjINT_IMPLICITFAST  # DISCRETE for flex elasticity
spec.option.cone = mujoco.mjtCone.mjCONE_ELLIPTIC
spec.option.impratio = 10.0

spec.default.geom.solref = [0.005, 1.0]                 # Keep solref[0] >= 2 * timestep
spec.default.joint.armature = 0.01                      # Reflected rotor inertia (I_rotor * N^2)
spec.default.joint.damping = 0.1                        # Implicit in M + h*D at zero solver cost
```

保持默认 `solimp`：提高 `solimp[0]`（例如到 `0.95`）可将静置穿透与蠕变减半，但会增加求解器迭代开销，因此仅应在调整完 `solref` 与椭圆摩擦锥之后再考虑。

## 7. 碰撞与摩擦调优

### 碰撞过滤位掩码

两个几何体发生碰撞当且仅当满足：
`(g1.contype & g2.conaffinity) || (g2.contype & g1.conaffinity)`

```python
# Visual-only geom: never collides; set mass=0 if omitting <inertial> so it
# does not add water-density (1000 kg/m^3) mass (inertiagrouprange defaults to "0 5")
body.add_geom(size=[0.1], contype=0, conaffinity=0, group=1, mass=0)

# Team A collides only with Team B
geom_a = body.add_geom(size=[0.1], contype=1, conaffinity=2)
geom_b = body.add_geom(size=[0.1], contype=2, conaffinity=1)
```

### 接触维度（`condim`）与摩擦

| `condim` | 生效的摩擦分量 | 使用的摩擦系数索引 |
| :--- | :--- | :--- |
| 1 | 仅法向力（无摩擦） | — |
| 3 | 切向滑动摩擦 | `friction[0]` |
| 4 | 切向 + 扭转（绕法向旋转） | `friction[0:2]` |
| 6 | 切向 + 扭转 + 滚动 | `friction[0:3]` |

```python
# High-friction contact for grasping
finger.add_geom(
    type=mujoco.mjtGeom.mjGEOM_CAPSULE,
    size=[0.01, 0.03],
    condim=4,
    friction=[1.2, 0.02, 0.0001],
)
```

关于接触柔软度、求解器阻抗/参考参数调优（`solref`、`solimp`、`priority`/混合规则），以及为何父子刚体几何默认跳过碰撞，请阅读 [modeling.rst](../../modeling.rst)（`.. _CTuning:`、`.. _CTuningModel:`、`.. _CSolver:`、`.. _CContact:`）与 [overview.rst](../../overview.rst)（`.. _SurprisingCollisions:`、`.. _Soft:`、`.. _Units:`）。

## 8. 程序化网格、材质与传感器

### 程序化网格

```python
vertices = np.array([[0, 0, 0], [1, 0, 0], [0, 1, 0], [0, 0, 1]], dtype=np.float32)
faces = np.array([[0, 2, 1], [0, 1, 3], [0, 3, 2], [1, 2, 3]], dtype=np.int32)
mesh = spec.add_mesh(name='tetra', uservert=vertices.flatten(), userface=faces.flatten())
body.add_geom(type=mujoco.mjtGeom.mjGEOM_MESH, meshname='tetra')
```

凹碰撞网格会自动被替换为其凸包（除非使用 SDF 插件）；优先使用基本几何体（`sphere`、`capsule`、`box`、`cylinder`）以获得更高速度与更平滑的法向量，或离线用 `CoACD` 或 `mjfit` 对非凸资产执行凸分解（参见 [computation/index.rst](../../computation/index.rst)，`.. _coChecking:` 与 `.. _coDecomposition:`）。

### 程序化传感器

```python
# IMU Accelerometer and Gyroscope
spec.add_sensor(name='torso_acc', type=mujoco.mjtSensor.mjSENS_ACCELEROMETER,
                objtype=mujoco.mjtObj.mjOBJ_SITE, objname='imu_site')
spec.add_sensor(name='torso_gyro', type=mujoco.mjtSensor.mjSENS_GYRO,
                objtype=mujoco.mjtObj.mjOBJ_SITE, objname='imu_site')
```

## 9. 常见坑点与最佳实践

1.  **非零几何尺寸**：半径或半边长为零的几何体会立即导致编译报错。
2.  **`classname` 接受对象而非字符串**：`geom.classname = 'rubber'` 会抛出 `TypeError`，必须传入 `MjsDefault` 实例：`geom.classname = rubber`。
3.  **务必重新赋值 `recompile()` 的返回值**：`spec.recompile(m, d)` 会返回新分配的模型与数据实例，必须重新绑定：`m, d = spec.recompile(m, d)`（见 [programming/modeledit.rst](../../programming/modeledit.rst) `.. _meRecompilation:`）。
4.  **优先声明高接触“枢纽（hub）”刚体（逆向 Cholesky 填充优化）**：当一个带自由度的运动刚体（例如受驱动的托盘、筛网、容器或机器人基座）与大量彼此独立的散落物体接触时，应将枢纽刚体声明在独立物体**之前**，使 `mju_cholFactorSparse` 能以零填充的 $O(N)$ 复杂度分解箭头形质量/Hessian 矩阵，而非 $O(N^3)$。`worldbody` 上的静态几何体自由度为 0，不受此影响——完整推导见 [modeling.rst](../../modeling.rst)（`.. _CBodyOrdering:`）。
5.  **绝不要为未固定（unpinned）`<flexcomp>` 的父刚体添加关节（含 `<freejoint/>`）**（`dof="2d"` 或 `"radial"` 除外）。所有 `<flexcomp>`、`<pin>` 与 `<elasticity>` 规则请参阅 [mujoco-deformables](../deformables/SKILL.md)。

## 10. 参考模型与核心资料

### 参考 MJCF 模型与测试夹具

在从零编写复杂机构或专用元素前，先查阅现有模型：

-   **内置展示模型（`../../../model/`，或在线访问 https://github.com/google-deepmind/mujoco/tree/main/model）**：`model/humanoid/`、`model/tendon_arm/arm26.xml`、`model/car/car.xml`、`model/slider_crank/slider_crank.xml`、`model/flex/`（线缆、布料、软体，见 [mujoco-deformables](../deformables/SKILL.md)）、`model/replicate/`（`newton_cradle.xml`、`particle.xml`、`bunnies.xml`）、`model/plugin/`（执行器、传感器、SDF）、`model/tactile/`、`model/adhesion/`、`model/sleep/`、`model/speculative/` 及 `model/plastic/`。
-   **MuJoCo Menagerie（[models.rst](../../models.rst)，`.. _Menagerie:`）**：生产级机器人模型库（Franka Panda/FR3、UR5e/UR10e、Unitree G1/H1/Go2、Spot、Barkour、Shadow Hand、Robotiq 2F-85、ALOHA 2、Skydio X2、Flybody），位于 https://github.com/google-deepmind/mujoco_menagerie。
-   **最小测试夹具（`../../../test/**/testdata/`，或在线访问 https://github.com/google-deepmind/mujoco/tree/main/test）**：聚焦单一特性的精简 XML，位于 `test/user/testdata/`（`MjSpec` 与编译器）、`test/xml/testdata/`（`parent.xml` / `child.xml` 挂载示例、OpenUSD）以及 `test/engine/testdata/`（`collisions.xml`、`connect.xml`、`equality_site.xml`、`catenary.xml`）。

### 文档

-   [MjSpec 与程序化模型编辑](../../programming/modeledit.rst)（`.. _meOverview:`、`.. _meAttachment:`、`.. _meAttributeMerging:`、`.. _meDefault:`、`.. _meRecompilation:`）
-   [Python 模型编辑与 OpenUSD 绑定](../../python.rst)（`.. _PyModelEdit:`、`.. _PyEditConvenience:`、`.. _PyMJCF:`、`.. _PyUSDexport:`）与 [OpenUSD 指南](../../OpenUSD/index.rst)
-   [MJCF 建模指南](../../modeling.rst)（`.. _CDefault:`、`.. _COrientation:`、`.. _CSolver:`、`.. _CContact:`、`.. _CBodyOrdering:`、`.. _CActuators:`、`.. _CDeformable:`、`.. _CTuning:`、`.. _CTuningDefaults:`、`.. _CTuningGlobal:`、`.. _CTuningModel:`）与 [建模陷阱及单位说明](../../overview.rst)（`.. _Clarifications:`、`.. _Units:`、`.. _SurprisingCollisions:`、`.. _Soft:`）
-   [MJCF XML Schema 参考](../../XMLreference.rst)（`.. _body-geom:`、`.. _body-joint:`、`.. _actuator:`、`.. _equality:`、`.. _body-flexcomp:`、`.. _replicate:`）
-   [引擎插件与资源提供者](../../programming/extension.rst)（`.. _exExtension:`、`.. _exSDF:`）
-   [C 模型编辑 API 函数](../../APIreference/functions.rst)（`.. _Parseandcompile:`、`.. _Attachment:`、`.. _AddTreeElements:`、`.. _AddNonTreeElements:`）

### 源码与 Notebook 示例

-   `python/mjspec.ipynb`（`MjSpec` 教程与 `dm_control` `PyMJCF` 重实现；见 [python.rst](../../python.rst)，`.. _PyMJCF:`）、[MjSpec 测试](../../../python/mujoco/specs_test.py) 及 [C++ 编译示例](../../programming/samples.rst)（`.. _saCompile:`）
