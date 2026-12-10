---
name: so101-bringup
description: >-
  指导实体 SO-101 6-DOF 机械臂从环境搭建到 Hello World 挥手的完整启动流程：LeRobot 环境检查与
  轻量级 Feetech SDK 回退（阶段 0）、机械臂发现与 STS3215 关节标定（阶段 1）、可选相机发现（阶段 2），
  以及 Hello World 挥手冒烟测试（阶段 3）。仅在配置、标定、检查或操作实体 SO-101 机械臂时使用。
  请勿用于非 SO-101 摄像头、CNC 或 3D 打印机任务。
metadata:
  publisher: google
---

# SO-101 硬件启动与配置

启动一台 **SO-101 从臂（follower arm）**（`so101_follower`，6 个 Feetech STS3215 舵机）以及可选的工作空间相机：

1.  **阶段 0 —— 环境检查与搭建**：
    -   **LeRobot 优先**：检查当前激活的 Python 环境中是否已可导入 `lerobot`（`SO101Follower`）与 `cv2`。如果 LeRobot 已安装（例如按照 LeRobot 入门指南安装过），直接原生使用它（`SO101Follower`、`lerobot-calibrate`、`lerobot-setup-motors`、`RobotKinematics` 与 `HF_LEROBOT_HOME`）。
    -   **若尚未安装**：可安装 `lerobot[feetech,kinematics]`（加 `--prefer-binary`；最新版 `lerobot` 需要 Python `>= 3.12`，而 `v0.4.x` 支持 `3.10–3.11`）以获得完整遥操作/数据集/策略工作流；**或者**在 Python `< 3.12` 或需要快速完成硬件点亮时，使用与 LeRobot 兼容的轻量级快速启动栈（`feetech-servo-sdk`、`pyserial`、`numpy`、用于相机的 `opencv-python`，以及用于 FK/IK 的 `placo`，同样加 `--prefer-binary`）。
    -   对于 FK/IK（`so101_new_calib.urdf`），复用本地已有副本，或从 `https://github.com/TheRobotStudio/SO-ARM100` 稀疏检出 `Simulation/SO101`。

2.  **阶段 1 —— 机械臂发现与关节标定（断力矩状态）**：
    -   **仅限全新 DIY 套件**：如果舵机是出厂未配置的全新散件（默认全为出厂 `ID 1`），须先运行 `lerobot-setup-motors --robot.type=so101_follower --robot.port=<port>` 分配 ID `1–6`。
    -   **只读检查与复用标定**：运行内置的 [`calibrate.py`](scripts/calibrate.py) `--check`（跨平台 USB 串口探测，在 `Torque_Enable = 0` 下直连 Feetech 总线检查），验证全部 6 个 STS3215 舵机（`IDs 1–6`，波特率 `1,000,000`）正常响应且供电电压健康，校验板载 EEPROM 标定数据并将其同步至 LeRobot 标定缓存（`$HF_LEROBOT_HOME` 或 `~/.cache/huggingface/lerobot`），同时记录机械臂自然放松时的 `rest_pose`。
    -   **手动标定（仅在未标定或用户明确要求时执行）**：保持断力矩（Torque OFF），将标定命令交给用户在自己的交互式终端中运行：已安装 LeRobot 时运行 `lerobot-calibrate --robot.type=so101_follower --robot.port=<port> --robot.id=<id>`，否则运行 `python3 scripts/calibrate.py --port <port> --robot-id <id>`（两者写入完全一致的 STS3215 EEPROM 寄存器与 LeRobot JSON 缓存）：
        1.  将机械臂扶至各关节行程中点，按 `Enter`。
        2.  依次将全部 6 个关节扫过完整最小到最大行程，按 `Enter` 保存。
        3.  在通电运动前，将机械臂端正居中地放回折叠静息位。
    -   **行程异常提醒**：若任一关节的标定行程落在标称 URDF 行程（`220°, 200°, 194°, 190°, 320°, 110°`）的 `~70%–130%` 范围之外，给出非阻塞提醒（过窄可能说明未扫完行程，过宽可能意味着过零回卷或舵盘打滑）。

3.  **阶段 2 —— 相机发现（可选）**：
    -   若仅运行无相机的裸臂则跳过此步。
    -   枚举操作系统相机并对每个相机快速抓拍一帧（等待 `~1 s` 待自动曝光稳定）。将系统相机名称与设备索引映射起来，以区分外接 USB 相机、笔记本内置摄像头或 macOS Continuity Camera，并标注各自角色（能看到夹爪的为 `wrist`，其余静止的为 `fixed`/`overhead`）。
    -   在 USB 2.0 总线上同时开启两个相机流时请求 `MJPG` 格式，避免挤爆总线带宽；每次机械臂运动结束后、读取感知或视觉伺服帧之前，先从 OpenCV 缓冲区清空几帧旧图。
    -   将发现的串口、标定文件路径、`rest_pose` 及相机索引保存到简洁的工作区配置文件（例如 `config/robot_config.json`）。

4.  **阶段 3 —— “Hello World”挥手冒烟测试（[`wave.py`](scripts/wave.py)）**：
    -   运行内置 [`wave.py`](scripts/wave.py)（离线演练加 `--dry-run`，实机加 `--port auto` 或 `--port <port>`；优先使用 LeRobot `SO101Follower` 并可无缝回退至 `feetech-servo-sdk`，速度上限 `1.00 rad/s`），经由无碰撞的预停泊位姿安全展开、做出大幅度对称招手并轻柔开合夹爪，最后平滑折叠回 `rest_pose` 并关闭力矩。
    -   若已配置相机，可在运动循环之外抓拍前/中/后三帧图像以可视化确认运动效果。
    -   如果因尚未安装 `lerobot` 而使用了轻量级回退方案，请在最终总结中说明标定数据已按 LeRobot 标准格式保存，并询问用户是否需要安装完整版 `lerobot`（约耗时 `5–10 min`）以开展遥操作、数据采集或策略训练工作流。

## SO-101 硬件、运动学与限位说明

-   **标定限位**：硬速度上限 `1.00 rad/s`（约 `57°/s`）；运动中保持在标定关节范围之内（留 `~5°` 裕量，离开与返回 `rest_pose` 时除外）；保持 STS3215 夹爪默认的力矩/电流限制。
-   **安全折叠与展开（防自碰撞）**：切勿从工作位姿直接折向紧收的 `rest_pose`（尤其是当 `wrist_flex` 靠近 `+70°` 时）。务必先经过一个宽敞的中间预停泊位姿（底座居中接近静息位，`wrist_roll ≈ 0°`、`shoulder_lift ≈ -48°`、`elbow_flex ≈ +48°`、`wrist_flex ≈ +20°`），再竖直向下折入 `rest_pose`——展开时同样先到达该位姿，再转动底座或扭转手腕。
-   **力矩与寄存器注意事项**：`SO101Follower.connect()` 会立即使能力矩——巡检时务必使用只读 Feetech 总线连接，且只要有人手扶机械臂就必须保持 `Torque_Enable = 0`。STS3215 的 `Present_Load` 采用 10 位符号-幅值编码（第 10 位为方向，需用掩码 `raw & 0x3FF` 提取负载幅值）。
-   **电机映射与基座坐标系符号**（`gripper_frame_link`，`+X` 向前、`+Y` 向左、`+Z` 向上）：
    1.  `shoulder_pan`（`+` 向右 / `-Y`，`-` 向左 / `+Y`）
    2.  `shoulder_lift`（`-` 向后折叠，`+` 向前/向下俯仰）
    3.  `elbow_flex`（`+` 向内折弯，`-` 向上/向外伸展）
    4.  `wrist_flex`（`+` 朝桌面下俯）
    5.  `wrist_roll`（夹爪滚转）
    6.  `gripper`（`0–100`，越大越张开；依据标定情况，物理闭合止点可能高于 `0%`，切勿盲目下发 `0%`）
-   **运动学特性**：始终将 IK 求解结果（`RobotKinematics` / `placo`）钳位至机械臂的实测标定关节边界（求解器仅施加更宽泛的通用 URDF 限位），并忽略加载 `so101_new_calib.urdf` 时在中立位姿打印的 6 条无害相邻连杆自碰撞警告。
