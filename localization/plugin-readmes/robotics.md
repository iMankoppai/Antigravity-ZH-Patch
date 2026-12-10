# 机器人技术（Robotics）

## 推动触手可及的机器人技术

Robotics 插件将前沿的空间推理、多模态感知和代码生成能力直接引入实时机器人控制闭环。你的智能体编写控制器，在 [MuJoCo](https://mujoco.org) 仿真环境中进行测试，并将同一套代码部署到真实的机械臂上运行。你也可以在没有机器人硬件的情况下仅在仿真环境中工作。这让闭环控制、硬件快速调试启动（bring-up）以及持续运行的机器人应用变得足够迅速且经济实惠，可满足日常使用需求。

<p align="center">
  <img src="assets/infographic.png" alt="Robotics 插件闭环：启动调试、感知、规划、执行与验证，在 MuJoCo 仿真与真实机器人上运行同一套控制器" width="100%" />
</p>

## 示例

### 饼干工厂

一台 I2RT YAM Pro 机械臂将移动传送带上的饼干分拣到两个盒子中。

仿真环境（MuJoCo） | 真实机器人
:-----------------: | :--------:
<img src="assets/cookie_factory_sim.gif" alt="MuJoCo 仿真中的饼干分拣" width="420" /> | <img src="assets/cookie_factory_real.gif" alt="真实 I2RT YAM Pro 机械臂上的饼干分拣" width="420" />

## 示例提示词

### 仅限仿真（无需机器人硬件）

*   *“在 MuJoCo 中生成一个鹈鹕骑自行车的仿真场景。”*
*   *“使用 LeRobot SO-101 机械臂创建一个 MuJoCo 杂货分拣任务。在台面上散布不同形状和大小的日用杂货，让机器人将它们分拣到指定料箱中，同时不要压碎易碎品或碰倒任何物品。加入随机化布局，并向我展示几条成功轨迹示例。”*
*   *“在 MuJoCo 中构建一个逼真的咖啡店场景，包含双臂 Franka Research 3 机器人、意式咖啡机、杯子和出餐台。编写程序让机器人抓起空杯，放到咖啡出口下方，并将制作好的饮品端到托盘上。所有物体的移动都必须由机器人接触驱动。”*
*   *“在仿真中根据这些照片搭建我的实验环境：一台 YAM Pro 机械臂、一条移动传送带、两种饼干和两个盒子。用 YAM Pro 机械臂从移动的传送带上拾取每块饼干并放入对应的盒子中。进行多轮测试并给我看一段视频。”*

### 真实机器人

*   *“启动我的真实 SO-101 机械臂，用它从桌上拾取蓝色记号笔，并录制视频。”*
*   *“启动我的真实 YAM 机械臂，让它挥手打招呼，并录制视频。”*
*   *“启动我的真实 YAM 机械臂，让它将笔深入放进高盒子内部数英寸，且不要碰到盒壁，并录制视频。”*

## 真实机器人安全须知

> [!WARNING]
> 运动中的机器人可能造成人身伤害和设备损坏。请始终守在机器人旁，保持工作空间畅通，并确保断电装置触手可及。你对机器人的安全操作负全部责任。

## 了解更多

你可以在 [deepmind.google/models/gemini-robotics](https://deepmind.google/models/gemini-robotics/) 了解有关 Gemini Robotics 的更多信息及演示案例。欢迎在 [GitHub Discussions](https://github.com/google-deepmind/robotics-antigravity-plugin/discussions) 中分享你的案例，并与其他开发者交流。

## 许可协议

Copyright 2026 Google LLC。依据 [Apache License 2.0](https://www.apache.org/licenses/LICENSE-2.0) 许可发布。部分技能会在运行时下载第三方软件和机器人模型，或调用第三方服务（如 Gemini API）。这些内容均由其各自所有者依据自身条款授予许可。
