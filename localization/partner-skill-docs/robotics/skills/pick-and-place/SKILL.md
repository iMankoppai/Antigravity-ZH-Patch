---
name: pick-and-place
description: >-
  跨构型机器人抓取与放置指南及夹爪/腕部辅助函数，适用于仿真或实体硬件上的抓取、移动、旋转、堆叠、
  装箱或放置物体。在编写或调试机器人操作任务时使用。请勿用于纯机器人启动配置、非操作导航或非机器人任务。
metadata:
  publisher: google
---

# 抓取与放置（[`grasp_helpers.py`](scripts/grasp_helpers.py)）

将 [`grasp_helpers.py`](scripts/grasp_helpers.py)（`numpy`）与 [`physical_robot_safety.md`](../../rules/physical_robot_safety.md)、[`workspace-calibration`](../workspace-calibration/SKILL.md)、[`rgb-object-localization`](../rgb-object-localization/SKILL.md)、[`visual-servoing`](../visual-servoing/SKILL.md) 以及 [`motion-planning`](../motion-planning/SKILL.md)（当扫描路径附近存在障碍物或墙壁时）组合使用。只要 `surface_z` 或腕部手眼标定尚未缓存，务必先阅读 [`workspace-calibration`](../workspace-calibration/SKILL.md) 并导入 [`calibration.py`](../workspace-calibration/scripts/calibration.py)（`probe_surface_z`、`fit_wrist_jacobian`、`jacobian_step_xy`）——**绝不可手写临时 Z 轴探测逻辑**。

1. **实时感知与预定位可移动放置目标**：
   - 在同一个可重复运行的脚本中保持机器人、相机与 IK 句柄处于活跃状态——除非明确给定了固定坐标，否则**绝不可硬编码**之前探测得到的物体或目标 `(x, y)`。
   - **在抓取之前**，趁夹爪为空且无遮挡时，先定位所有可移动的放置目标（杯子、杯垫、堆叠底座、料箱）。
   - 当目标在视野内时优先使用腕部相机闭环对准（通过 `roi_mask` 屏蔽画面边缘与底座杂物）；当目标可能落在腕部相机视野之外时，叠加顶视相机粗定位引导。
2. **区分 `z_top` 与 `z_grasp` —— 顶抓时夹爪应降落到底**：
   - 将 `z_top = surface_z + visible_height` 用于 3D 射线-平面定位；绝不可把 `z_top` 当作夹爪的 `z_grasp` 传入（那样夹爪会在半空中抓空）。
   - 进行顶视平行夹爪抓取时，**务必一直下降到支撑平面**（柔顺臂用 `surface_z_cmd`，刚性臂用 `surface_z + 1–2 mm`），除非物体高度超过指垫或带有凸缘——这样才能最大化指垫接触面积。如果物体放在垫高的托盘、书本或杯垫上而非标定的桌面上，应使用该支撑表面的高度或深度。有关侧抓、边缘抓、吸盘抓或靠墙分离抓取，请参阅 [`references/grasp_modes.md`](references/grasp_modes.md)。
3. **`0°` 垂直顶抓俯仰角、腕部限位与轻柔闭合**：
   - **只要 IK 可达，顶抓务必保持 `0°` 垂直俯仰角：** 哪怕倾斜 `10–15°`，也会让一侧指尖顶在桌面而另一侧悬在半空，导致抓空或扫飞物体。
   - 在悬停高度将夹爪闭合方向对齐到物体的窄边（垂直于长轴），通过 `plan_wrist_yaw(...)` 检查腕部旋转限位（`±π` 预绕或中点倒手重抓），对于紧贴墙面的物体先轻推至开阔空间再抓取。
   - **导入 [`grasp_helpers.py`](scripts/grasp_helpers.py)** 而不要手写夹持循环：调用 `close_until_contact(...)`（极性无关的接触堵转至 `g_hold`，对细杆物体保持较小的 `tol_frac`）并用 `verify_grasp(...)` 执行两次验证（**闭合后**与**抬升后**）；一旦 `grasped` 为 `False`，**立即中止并重试**，绝不要带着空爪继续搬运。
4. **放置、垂直撤退与重试上限**：
   - 垂直下降至放置高度，轻柔松爪，**务必先垂直向上撤退**，最后拍一张紧凑的 `.jpg` 确认物体稳妥落位。
   - 重试次数上限为 `<= 3`（每次重试均须清空旧帧并重新实时定位）。
