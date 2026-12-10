---
name: mujoco-studio-sidecar
description: >-
  运行 MuJoCo Studio Web 边车守护进程（studiod daemon），将支持实时热重载的 MuJoCo 仿真
  流式传输到 Antigravity 辅助面板中。仅在使用 MuJoCo 或 mujoco_studio 启动 studiod、
  搭建 Studio 工作区（messages.py、sim_plugin.py、viewer_plugin.py、scene.xml）、
  检查 /_studio/status 或读取捕获的 SimHistory 帧时使用；需与 mujoco-studio 一同加载。
  请勿用于非 MuJoCo 仿真或通用 Web 查看器。
metadata:
  publisher: google
---

# MuJoCo Studio Web 边车工作流

本技能仅涵盖边车（sidecar）在 MuJoCo Studio 之上扩展的部分：`studiod` 守护进程、按用户隔离的会话文件与控制端点、脚手架工作区布局、保留状态的场景热重载，以及辅助面板中捕获帧的交接。关于 Studio 本身的一切内容均位于 MuJoCo 代码仓库的技能文档中，请配合本技能一同加载：

*   **`mujoco-studio`** —— **每当编写或编辑 `sim_plugin.py`、`viewer_plugin.py` 或 `messages.py` 时必须加载**：涵盖 `SimPlugin` / `ViewerPlugin`、`@messages.handler`、`Snapshot` vs `Event`、生命周期事件表、`viewer.extra_geoms`、插件热重载如何替换类及哪些状态得以保留，以及多线程注意事项。
*   **`mujoco-gui`** —— 用于 `viewer_plugin.py` 的 Dear ImGui / ImPlot 控件布局与提示气泡。
*   **`mujoco-python`** 与 **`mujoco-spec-editing`** —— `MjModel` / `MjData` 访问及在 `sim_plugin.py` 中构建程序化 `MjSpec` 场景。

上述四个 MuJoCo 技能以及 `mujoco-rendering`（离屏渲染）、`mujoco-accelerated`（MJX / MJWarp 批量仿真）和 `mujoco-parity`（CPU 与加速后端一致性校验）共计七个技能，均已直接打包在 Antigravity Marketplace 插件中（源自 MuJoCo 代码仓库的 `doc/skills/`）。如果你是从 GitHub 安装本插件（或本地安装的 `mujoco` 版本与打包版本不一致），可直接从已安装的 `mujoco` 包目录 `pathlib.Path(mujoco.__file__).parent / 'doc'` 读取技能及其链接的手册章节（`../../<path>.rst`，适用于 2026 年 11 月 5 日后构建的 wheel），或从 `https://github.com/google-deepmind/mujoco/tree/main/doc/skills` 安装。对于较旧的 wheel，相同文件位于 MuJoCo GitHub 代码仓库的 `doc/` 目录下对应的发布标签或与 `4.0.0.dev<N>` 的 `<N>` 匹配的 `PiperOrigin-RevId` 提交中。

## 1. 可见工作区目录布局

如果用户指定了编写仿真的目标位置（目录路径），**始终**尊重该路径并将其作为 `<workspace_dir>`。否则，将仿真源文件放置在**可见工作区目录**中（切勿放在 `/tmp` 或临时暂存目录），以便用户直接查看、编辑和提交文件：

```text
<workspace_dir>/
├── messages.py                # Shared @dataclass(frozen=True) Event / Snapshot classes
├── sim_plugin.py              # Simulation-thread SimPlugin: builds the MjSpec scene, runs controllers
├── viewer_plugin.py           # Viewer-thread Dear ImGui ViewerPlugin: UI controls for scene parameters
└── scene.xml                  # Only when the user asks for XML, or bakes the Python scene
```

运行时状态（`status.json`）与捕获的上下文快照（`latest_snapshot.json`）存放在 **`<workspace_dir>` 之外**的 `runtime_dir` 下（其 `status_file`、`snapshot_file` 和 `control_port` 记录在按用户隔离的会话文件 `${TMPDIR:-/tmp}/mujoco_studio_session_$(id -u).json` 中，注意去除 `TMPDIR` 末尾斜杠），以保持受版本控制的工作区整洁。

### 优先用 Python 构建场景

在 `sim_plugin.py` 中通过处理 `messages.LoadModelEvent` 来用 Python 构建新场景：构造 `MjSpec`、调用 `self.handle.set_model(spec)` 并返回 `True`；在 `HotReloadEvent` 中调用 `self.handle.reload()`（参见 `mujoco-studio` 的“Scenes Built in Python”章节）。将场景参数保存在仿真插件中，并由 `viewer_plugin.py` 中的 UI 控件驱动，这样用户就可以实时微调模型：每次改动都会原地重建场景。纯 XML 文件无法做到这一点，因为没有任何机制能把 UI 控件的值写回 XML。

仅当用户明确要求 XML 或带来了现成场景文件时，才改用 XML 场景。直接编辑该 XML 文件，保存即触发热重载。如果用户随后希望为其中部分参数添加 UI 控件，请遵循 `mujoco-studio` 中的“搭建、调参、烘焙”工作流。

机器人模型及其他资产（例如来自 MuJoCo Menagerie 的机器人）保留在各自独立的文件中，并不等同于整个场景：在 `sim_plugin.py` 中用 `mujoco.MjSpec.from_file(...)` 加载并挂载到 Python 场景，再将这些文件传给 `self.handle.set_model(spec, watch=[...])`，这样编辑资产文件时同样会触发场景重建。

### 场景定型后主动询问是否烘焙（Bake）

一旦用户不再迭代 Python 场景，询问一次是继续保留在 Python 中，还是烘焙为 `scene.xml`（便于分享或供仅支持 XML 的工具读取）；未经询问切勿擅自烘焙。初始面板自带的 **Bake to scene.xml** 按钮会在 `sim_plugin.py` 同级写出 `spec.to_xml()` 并从此改展该文件；由于 `event.path` 已非空，仿真插件会返回 `False` 主动让权。烘焙后应移除或精简 `sim_plugin.py` 中的场景构建代码，因为其中的控件已不再修改场景。

## 2. 启动由智能体控制的 Studio 守护进程

### 前置依赖：`mujoco>=4.0.1`（`mujoco.studio`）

`mujoco.studio` 及其 Web 查看器（`mujoco-studio-wasm`）随 PyPI 上的 `mujoco>=4.0.1` 一同发布（支持 Linux、macOS 和 Windows，需 Python 3.11+）。除非特定工作区的启动技能提供了内置二进制文件，否则在启动 `studiod.py` 前务必核验 `mujoco.studio`：

1.  检查 `<venv>`（若存在 `<workspace_dir>/.venv` 则优先使用，否则使用 `~/.venvs/mujoco-studio`，Windows 上为 `~\.venvs\mujoco-studio`）中是否已可导入 `mujoco.studio` 与 `mujoco_studio_wasm`：

    ```bash
    # POSIX (Linux / macOS):
    <venv>/bin/python -c "import mujoco.studio, mujoco_studio_wasm"
    # Windows (PowerShell / cmd):
    <venv>\Scripts\python.exe -c "import mujoco.studio, mujoco_studio_wasm"
    ```

2.  若缺少 `mujoco.studio` 或 `mujoco_studio_wasm`，将 `mujoco>=4.0.1` 安装至虚拟环境——已有 `<workspace_dir>/.venv` 则直接复用，否则使用 `python3 -m venv`（Windows 上为 `python -m venv`）或 `uv venv` 在 `<workspace_dir>` 之外创建 `~/.venvs/mujoco-studio`，以保持受版本控制的仿真目录整洁，且不触碰受 PEP 668 保护的系统 Python（在沙盒环境中请求网络访问 / `BypassSandbox: true`）：

    ```bash
    pip install --upgrade "mujoco>=4.0.1"
    # or with uv:
    uv pip install --upgrade "mujoco>=4.0.1"
    ```

> [!CAUTION]
> **切勿桥接 `mujoco.experimental.studio`（3.x wheel），也绝不可在 `.pth` / `sitecustomize` 启动钩子中导入 `mujoco` 或 `glfw`。**
> 不要从旧索引或镜像回退安装 3.x 版 `mujoco` wheel，也绝不要在 `.pth` 文件或 `sitecustomize.py` 中写导入 `mujoco` 或 `glfw` 的 `import ...` 语句。在未设置 `MUJOCO_GL` 的 Linux 上，`import mujoco` 会调用 `glfw.library._glfw_get_version()`，并在导入阶段派生 `subprocess.Popen([sys.executable, '-c', ...])`；`.pth` 启动钩子会在每个派生子进程运行 `-c` 前再次执行，形成无限递归的进程链，瞬间耗尽全部系统内存与交换空间。

### 会话发现与守护进程启动

跨 Linux、macOS 和 Windows 可移植地解析当前激活的会话文件路径：

*   POSIX（`Linux` / `macOS`）：
    ```bash
    SESSION_DIR="${TMPDIR:-/tmp}"
    SESSION_FILE="${SESSION_DIR%/}/mujoco_studio_session_$(id -u).json"
    ```
*   跨平台（含 Windows `PowerShell` / `cmd` / `Git Bash`）：
    ```bash
    python -c "import sys; sys.path.insert(0, r'<skill_dir>/scripts'); from studiod import discovery; print(discovery.default_session_paths()[0])"
    ```

每个用户同时仅运行一个活跃守护进程：为另一个工作区启动新进程会自动关闭前一个进程，且所有 MuJoCo Studio 面板（无论在哪个对话中）都连接到当前守护进程。启动前先通过 shell 命令检查 `$SESSION_FILE`（及其 `status_file`，或在 POSIX 上用 `curl --noproxy '*'`、Windows 上用 `curl.exe --noproxy "*"` 查询 `http://127.0.0.1:<control_port>/_studio/status`）；如果已有对应所需 `<workspace_dir>` 的守护进程在运行，直接复用即可。检查 `$SESSION_FILE` 或 `<workspace_dir>` 外部的 `runtime_dir` 路径时，优先使用 shell 命令而非受限于工作区的文件读取工具。

使用安装了 `mujoco.studio` 的 Python 解释器以后台守护进程方式启动（`IsDaemon: true`；若处于沙盒中则传入 `BypassSandbox: true`，以免隔离与边车的环回 IPC），并显式传入 `<workspace_dir>`（只要用户指定了目录，务必采用该目录）：

```bash
<python_with_mujoco_studio> <skill_dir>/scripts/studiod.py --workspace_dir=<workspace_dir>
```

当 `<workspace_dir>` 中尚无场景 XML 或插件文件时，`studiod` 会自动生成初始 `messages.py`、`sim_plugin.py` 和 `viewer_plugin.py`（从 `scripts/studiod/templates/` 复制）：一个纯 Python 构建的玩具掉落场景，带随机种子、掉落高度与玩具尺寸面板控件，以及一键烘焙按钮。在没有 `scene.xml` 时，`studiod` 启动时派发 `LoadModelEvent(path='')`，由仿真插件构建场景；若存在场景 XML，则传入该路径并加载文件。

在回复中包含边车胶囊链接，方便用户一键打开交互式 3D 查看器：

```markdown
[MuJoCo Studio](sidecar://robotics/mujoco_studio/)
```

## 3. 进程内实时热重载

`studiod` 运行 Studio 时默认开启模型（`model`）与工作区插件（`sim_plugin.py`、`viewer_plugin.py` 以及 `<workspace_dir>` 内的本地辅助模块如 `messages.py`）的 `--hot_reload`，并额外提供跨重载的命名状态保留。编辑 `<workspace_dir>` 中的文件后**切勿**重启守护进程：

*   **Python 场景与模型重载** —— 保存会在 `HotReloadEvent` 中调用 `self.handle.reload()` 的 Python 场景 `SimPlugin`（或其导入的本地辅助模块）时会自动重建 `MjSpec`；保存传给 `self.handle.set_model(spec, watch=...)` 的任意资产文件，或在 XML 场景下保存 `scene.xml` 及其 `<include>` 文件时亦然。在每次 `LoadModelEvent` -> `PostModelEvent` 周期中，`studiod` 会自动保留兼容的命名关节 `qpos` 与 `qvel`、执行器 `ctrl` 以及仿真时间 `time`，从而微调几何或控制器代码时不会重置当前姿态。
*   **插件与 `messages.py`** —— 依赖 Studio 原生 `--hot_reload`：在活跃实例上原地替换插件类并派发 `messages.HotReloadEvent`。关于替换后哪些内容得以保留的细则（类级别默认值、辅助对象沿用旧类、保持 `Begin`/`End` 与 `Push*`/`Pop*` 成对平衡）详见 `mujoco-studio` 技能的“Live Hot-Reload Iteration”章节，请严格遵循。

每次编辑文件后，通过 shell 命令检查 `$SESSION_FILE` 指向的 `status_file`（即便在断网沙盒中同样适用），或运行 `curl --noproxy '*' -s http://127.0.0.1:<control_port>/_studio/status`（沙盒中加 `BypassSandbox: true`），确认 `scene`、`messages`、`sim_plugin` 和 `viewer_plugin` 均为 `"ok": true`。重载失败时会保留上一个可用版本的代码，并在此处汇报完整堆栈回溯。对于需要重启才能生效的改动（例如重命名插件类），Studio 仅会打印日志，完成后须重启守护进程。

## 4. 读取用户交互与时间轴回溯物理上下文

当用户拖动 `SimHistory` 时间轴、在 3D 视口中选中或扰动刚体，或点击 **Simulation -> Capture Frame for Agent Context**（并可选在边车提示条中点击 **Send to Agent Chat**）时，可通过 shell 命令查看 `$SESSION_FILE` 中的 `snapshot_file`，或查询 `curl --noproxy '*' -s http://127.0.0.1:<control_port>/_studio/context`。

如需随时以编程方式从运行中的守护进程抓取最新快照，从 `$SESSION_FILE` 读取 `control_port` 并调用（使用 `curl` 时传入 `--noproxy '*'`，沙盒中加 `BypassSandbox: true`）：

*   `GET http://127.0.0.1:<control_port>/_studio/context?fresh=1`
*   `POST http://127.0.0.1:<control_port>/_studio/context/capture`，请求体为 `{"note": "..."}`
