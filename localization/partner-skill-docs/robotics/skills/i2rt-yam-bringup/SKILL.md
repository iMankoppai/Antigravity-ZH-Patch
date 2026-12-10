---
name: i2rt-yam-bringup
description: >-
  检查并安装 I2RT YAM SDK（i2rt），配置 Linux socketcan 或 macOS gs_usb CAN 总线以启动 I2RT YAM 机械臂，
  并提供挥手冒烟测试（wave.py）。仅在启动或编程实体/仿真 I2RT YAM 机械臂前，或受托在 I2RT YAM 机器人上
  执行挥手动作时使用。请勿用于非 YAM 的 CAN 总线调试（如汽车 OBD-II 或工业 PLC CAN 网络）或非机器人任务。
metadata:
  publisher: google
---

# I2RT YAM SDK 与 CAN 总线启动配置

在运行 YAM 机器人代码前，确保官方 I2RT YAM Python SDK（`i2rt`）与宿主机 CAN 传输层均已就绪（`i2rt` 通过 `python-can` 以 1 Mbps CAN 驱动实体 YAM 达妙电机；仅 `get_yam_robot(..., sim=True)` 可在无 CAN 环境下运行）：

1. **SDK 检查与安装**：
   - 执行检查：`python3 -c "from i2rt.robots.utils import ArmType, GripperType; print('i2rt ready')"`。
   - 如有条件，优先使用 Python >= 3.10（`uv venv --python 3.11` 或 `python3.11`/`3.12`）；在仅有 Python 3.9 的宿主机上，安装 wheel 依赖时传入 `--prefer-binary`（锁定 `mink<1.0`，若 macOS 缺少 Homebrew `libusb` 则补充 `libusb-package`），安装 `i2rt` 时传入 `--ignore-requires-python --no-deps --no-build-isolation`，防止 `pip` 尝试耗时极长的 `mujoco`/`scipy` 源码编译或因 Python `>=3.10` 元数据报错。
   - 如果尚未安装（`i2rt` 未上架 PyPI），克隆仓库 `git clone https://github.com/i2rt-robotics/i2rt.git` 并运行 `pip install -e ./i2rt`（如果 `pyproject.toml` 版本锁定与宿主机 Python 冲突，则改用 `pip install --no-deps --no-build-isolation -e ./i2rt` 并手动安装 `numpy mujoco mink ruckig python-can pyyaml portal crcmod-plus dm-env`）。

2. **实机 CAN 总线启动（Linux `socketcan` vs. macOS [`macos_can.py`](scripts/macos_can.py)）**：
   - **Linux**：以 1 Mbps 拉起 `socketcan`（`sudo ip link set can0 up type can bitrate 1000000`），并向 `get_yam_robot` 传入 `channel="can0"`。
   - **macOS（Apple Silicon 与 Intel）**：`i2rt` 的 `get_yam_robot` 和 `run_startup_checks` 要求 `channel` 中包含 `"can"` 并硬编码了 `bustype="socketcan"`，而 macOS 并不具备 `socketcan`；此外，`python-can` 内置的 `GsUsbBus` 会调用 `detach_kernel_driver(0)`（无 `sudo` 时报 `Access denied`）及 `dev.reset()`（存在未读 TX 回显时会卡死 `gs_usb` STM32 的 `EP 0x81` 端点）。
   - 在 macOS 上，确保已安装 `libusb` 与 `gs-usb`（针对 candleLight / CANable / I2RT USB-CAN 适配器执行 `brew install libusb && pip install gs-usb pyusb`），并在调用 `get_yam_robot(channel="can0", ...)` 之前调用一次内置 [`macos_can.py`](scripts/macos_can.py) 中的 `install_mac_can()`：
     - 在 Linux 上为安全空操作；在隔离的 `venv`/`conda` 环境中无需 `DYLD_LIBRARY_PATH`，即可在 `/opt/homebrew/lib`、`/usr/local/lib` 和 `/opt/local/lib` 中自动定位 `libusb-1.0.dylib`。
     - 在单臂或双臂 `gs_usb` 适配器间确定性映射 `"can0"`、`"can1"`……，不调用 `detach_kernel_driver` 或 `dev.reset()`，自动过滤 TX 回显（`echo_id != GS_USB_NONE_ECHO_ID`）、排空 `clean_error` 突发包、运行不依赖电机的静默 `GS_CAN_MODE_LOOP_BACK` 健康检查（仅在 `EP 0x81` 卡死时触发 DFU 自动恢复），同时支持 PCAN（`interface="pcan"`）或 SLCAN（`interface="slcan", backend_channel="/dev/cu.usbmodem..."`）。


3. **YAM 速度限制与硬件安全退出**（遵循 [`physical_robot_safety.md`](../../rules/physical_robot_safety.md)）：
   - **速度限制**：**默认 `0.75 rad/s` / 硬上限 `1.50 rad/s`**（采用平滑加减速斜坡，参见 [`wave.py`](scripts/wave.py)）。
   - **YAM 特有故障模式**：`robot.close()` 会立即将所有达妙电机力矩清零；持续数秒的 GIL/阻塞停顿会触发达妙 `0xD LOST_COMM` 看门狗掉线；7 号电机（夹爪）在长时间静止夹持下过温会导致整个 `i2rt` CAN 线程崩溃；切勿在 `zero_gravity_mode=True` 模式下将机械臂停放在高举位置。当 USB 相机与 `gs_usb` CAN 适配器共用同一个 USB 集线器时，务必请求低帧率 `MJPG`（例如 `640x480`、`10–15 fps`）或将相机挪至独立的 USB 根端口——未压缩的 UVC 视频流会挤占批量 CAN 读取带宽，导致运动中途整条电机链掉线。
   - **标准会话管理模式**（捕获 `SIGTERM` → 在 `finally:` 中从实时 `get_joint_pos()` 以 `<= 0.50 rad/s` 平滑斜坡回到 `Q_HOME`，最后调用 `robot.close()`）：

     ```python
     from contextlib import contextmanager
     import signal, sys, time
     import numpy as np

     @contextmanager
     def yam_session(robot, q_home, park_vel_rad_s=0.50, dt_s=0.01):
       prev = signal.signal(
           signal.SIGTERM, lambda *_: sys.exit(128 + signal.SIGTERM)
       )
       try:
         yield robot
       finally:
         try:
           q0 = np.asarray(robot.get_joint_pos(), dtype=np.float64)
           q1 = q0.copy()
           q1[:len(q_home)] = q_home
           dq = float(np.max(np.abs(q1[:6] - q0[:6])))
           dur = max(0.5, 0.5 * np.pi * dq / park_vel_rad_s)
           for u in np.linspace(0.0, 1.0, max(2, int(dur / dt_s)) + 1):
             s = 0.5 * (1.0 - np.cos(np.pi * u))
             robot.command_joint_pos(q0 + s * (q1 - q0))
             time.sleep(dt_s)
         finally:
           robot.close()
           signal.signal(signal.SIGTERM, prev)

     with yam_session(robot, Q_HOME) as arm:
       # Motor heartbeat is live: fast control (<50 ms/step) in this process
       # only; run heavy encoding/VLM in a separate process or after this block.
       ...
     ```

4. **启动挥手验证任务（[`wave.md`](references/tasks/wave.md)、[`wave.py`](scripts/wave.py)）**：
   - 运行 [`wave.py`](scripts/wave.py)（离线仿真加 `--sim`，实机加 `--channel can0`）执行自由空间挥手冒烟测试；关键帧与命令行参数请参阅 [`references/tasks/wave.md`](references/tasks/wave.md)。
