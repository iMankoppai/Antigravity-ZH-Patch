---
name: mujoco-studio
description: >-
  在 Python 和 C++ 中构建与启动交互式 MuJoCo Studio 查看器与插件，涵盖解耦的仿真/查看器线程、Snapshot 与 Event 消息通信、生命周期事件、WebViewer 浏览器流式传输以及 Python 热重载。仅在为 MuJoCo MjModel/MjData/MjSpec 仿真启动 MuJoCo Studio 查看器（mujoco_studio.launch_web、launch_native、launch_passive、LaunchStudio）、编写 MuJoCo Studio Python ViewerPlugin/SimPlugin 或 C++ RegisterPlugin（mjPLUGIN_LIB_INIT）扩展、同步 MuJoCo 仿真/查看器状态（ViewerHandle.sync、@messages.handler）、热重载插件/模型（HotReloadEvent）、配置 WebViewer WASM 流式传输、修改 Studio 内置 UI、WebViewer 前端/服务器或相机/触控输入控制，或调试 Studio 日志时使用。切勿用于非 MuJoCo 仿真或未使用 MuJoCo 的通用 Web 查看器/边车程序，也不要用于 Dear ImGui/ImPlot 布局（mujoco-gui）、核心步进（mujoco-python）或无头渲染（mujoco-rendering）。
metadata:
  publisher: google
---

# MuJoCo Studio：交互式仿真、UI 与插件架构

Studio 以模块化交互式可视化技术栈取代了旧版 `simulate` 工具：UI 基于 [Dear ImGui](https://github.com/ocornut/imgui) 和 ImPlot，渲染基于 Google Filament（支持 Vulkan、OpenGL、Metal 和 WebGL 后端的 PBR 渲染），并通过 `WebViewer`（WASM）提供开箱即用的浏览器流式传输。其默认界面 **Studio Viewer App** 围绕可组合的 **Studio 插件** 构建，使团队能够在环境搭建（如 Gymnasium 或机器人套件）、资产检查/加载工具以及智能体监控/控制工作流之间共享组件。

> [!TIP]
>
> **MuJoCo 官方文档（`doc/*.rst`）：** 详细的 Studio 架构、生命周期表以及 C++/Web 文档位于 [`../../studio/`](../../studio/index.rst)——当本地存在或在 `pip install mujoco` 的 `pathlib.Path(mujoco.__file__).parent / 'doc'` 目录下可用时，请直接阅读这些简短的 `.rst` 章节（`.. _Label:` grep 检索留给 `XMLreference.rst` 这类大文件），或访问 `https://mujoco.readthedocs.io/en/latest/studio/<page>.html`（正式发布后为 `/en/stable/`；Sphinx 锚点会将标签转为小写，例如 `#studiodiffsync`）。
>
> **相关技能：**
>
> -   [mujoco-gui](../gui/SKILL.md) — Dear ImGui 与 ImPlot 控件布局、Tables API 对齐、`##` 与 `###` ID 以及 `ImGuiListClipper`。
> -   [mujoco-python](../python/SKILL.md) — 核心仿真生命周期（`MjSpec` -> `MjModel` -> `MjData`）、按名称访问和空间数学。
> -   [mujoco-spec-editing](../spec_editing/SKILL.md) — 程序化 `MjSpec` 建模、附着（attachments）及运行时重编译。
> -   [mujoco-rendering](../rendering/SKILL.md) — 无头离屏 RGB、深度与语义分割渲染。

## 官方 Studio 文档（按需加载）

本文不重复抄录参考表格；当你的任务涉及以下领域时，请阅读对应的 `.rst` 章节：

-   **[studio/index.rst](../../studio/index.rst)**（`.. _Studio:`、`.. _StudioQuickStart:`、`.. _StudioComparison:`）— 概述、CLI 快速上手，以及 `NativeViewer`、`WebViewer`、C++ Studio、MuJoCo Live 与旧版 `simulate` / `mujoco.viewer` 的特性对比。
-   **[studio/architecture.rst](../../studio/architecture.rst)**（`.. _StudioThreads:`、`.. _StudioCppComponents:`、`.. _StudioMessaging:`、`.. _StudioSnapshotsVsEvents:`）— Python 与 C++ 中的仿真/查看器线程拆分、何时在 C++（`ux/`）而非 Python 中实现重型或可移植至 WASM 的控件（GIL 释放、MuJoCo Live 与 `WebViewer`），以及 `Snapshot` 与 `Event` 通道语义。
-   **[studio/native_viewers.rst](../../studio/native_viewers.rst)**（`.. _StudioApp:`、`.. _StudioPythonNative:`、`.. _StudioLaunchers:`、`.. _StudioExecutionModes:`、`.. _StudioBackends:`）— 预构建独立桌面应用（macOS 上的 `MuJoCoStudio.app`、Windows 上的 `bin\mujoco_studio.exe`、Linux 上的 `bin/mujoco_studio`）与 Python `NativeViewer`（以及何时共享自定义组件应放在绑定至 Python 的 C++ 中）、`launch_native` / `launch_web` / `launch_passive`、阻塞式 `.run(...)` 与非阻塞式 `.launch(...)`，以及 `ViewerConfig.gfx` 模式（`opengl`、`vulkan`、`opengl_headless`、`opengl_software`、`vulkan_software`、`web`）。
-   **[studio/web_viewers.rst](../../studio/web_viewers.rst)**（`.. _StudioLive:`、`.. _StudioWebViewer:`、`.. _StudioBrowserSandboxing:`）— MuJoCo Live（`?model=github:...`）、`WebViewer` 的 `/ui` + `/model` + `/state` + `/drop` 数据流、Controller 与 Spectator 角色、COOP/COEP + `localhost`/HTTPS 的 `SharedArrayBuffer` 规则（`ssh -L 8080:localhost:8080`），以及跨 WASM 和连续 Python 会话的持久化 C++ 全局/静态状态。
-   **[studio/python_plugins.rst](../../studio/python_plugins.rst)**（`.. _StudioViewerPlugins:`、`.. _StudioSceneOverlays:`、`.. _StudioImGuiTips:`、`.. _StudioSplitPlugins:`、`.. _StudioLifecycle:`、`.. _StudioDiffSync:`、`.. _StudioPriorities:`、`.. _StudioHotReload:`）— 编写 `ViewerPlugin` 与 `SimPlugin` 扩展、`viewer.extra_geoms`（`MjvGeom`）与 `mujoco.mjrf`、完整的 Viewer 与 Sim 生命周期事件表（包括 `HotReloadEvent`）、`send_if_changes` 差分同步、处理器优先级以及 `--hot_reload`。
-   **[studio/cpp.rst](../../studio/cpp.rst)**（`.. _StudioCppLauncher:`、`.. _StudioCppPlugins:`、`.. _StudioLiveCpp:`）— C++ `LaunchStudio`、`LauncherConfig`、`GuiPlugin` / `ScenePlugin` / `ModelPlugin` / `KeyHandlerPlugin` / `SpecEditorPlugin` 回调、`mjPLUGIN_LIB_INIT` 与显式 `RegisterPlugin`，以及 Emscripten WASM 构建。

## 1. 架构与线程模型

### Studio 与旧版 `simulate` 对比

| 特性 | 旧版 `simulate` / `mujoco.viewer` | Studio（`mujoco.studio`） |
| :--- | :--- | :--- |
| **GUI 与绘图** | 固定的 `mjui` 面板与 `mjr_figure` | **Dear ImGui** 与 **ImPlot** |
| **渲染后端** | 经典 OpenGL（`mjrContext`） | **Filament** PBR（Vulkan、OpenGL、Metal、WebGL） |
| **Web 与远程** | 无 | **WebViewer**（通过 HTTP/WS 流式传输 ImGui UI + 状态）与 **MuJoCo Live**（WASM） |
| **可扩展性** | 硬编码的面板与快捷键 | Python 与 C++ **插件架构** |
| **线程与同步** | 带锁共享 `model`/`data` | Python 与桌面 C++：解耦的仿真/查看器线程；WASM（`MuJoCo Live`）：单线程 |

### 共享 UI、输入与 `WebViewer` 通信契约

在修改 Studio 的内置 UI、Web 前端或交互控制（而不仅仅是编写外部插件）时，必须遵守三条架构不变量：

-   **将 UI 保持在 Dear ImGui 中（全查看器共享放 C++ `studio/ux/`，仅限 Python 放 Python）**：必须在**每一个** Studio 查看器（桌面 C++ Studio、MuJoCo Live / `live.mujoco.org`、`mujoco.org` 以及两种 Python 查看器）中共享的内置 UI，必须存放在 `studio/ux/` 下的共享 C++ Dear ImGui 组件中（原生编译、通过 `mujoco.studio.ux` 绑定至 Python，并编译为 WebAssembly）。如果某个 UI 仅需支持 Python 查看器（`NativeViewer` 和 `WebViewer`），可以写成 Python Dear ImGui `ViewerPlugin`——这也方便你在移植到 C++ `studio/ux/` 供全部查看器共享之前，利用 `--hot_reload` 快速迭代（注意 `viewer.py --plugins=...` 总是会在最前面加入 `studio_app.App()`，因此若要在保留热重载的同时替换默认布局，请向 `launch_web.run` 或 `launch_passive.run` 传入 `ViewerConfig(hot_reload='all')` 和 `plugins=[MyAppPlugin(), *studio_app.SIM_PLUGINS]`，且插件类需定义在可导入模块中，而不是 `__main__`）。当调用方省略 `studio_app.App` 时，保持 `NativeViewer` 和 `WebViewer` 的 UI 中立性——切勿在查看器内部自动挂载可选 UI 插件或覆盖 `model.vis.scale` 默认值。**切勿**构建仅适用于 `WebViewer` 的 HTML/CSS/JS 叠加层来替代或复制 Dear ImGui 面板；它们会与桌面 Studio 和 MuJoCo Live 产生分叉、制造第二套需要维护的 UI，还会掩盖自定义 Python `ViewerPlugin` UI。
-   **将 UI 保持在 `/ui` 通道（仅针对 3D 场景数据扩展 `/state` 或 HTTP）**：`WebViewer` 通过 `/ui` 流式传输差分压缩的 Dear ImGui 绘制列表，使内置面板与自定义 Python `ViewerPlugin` 无需编写任何 Web 专属代码即可在浏览器中渲染。当浏览器的 3D 渲染器需要新的场景或仿真数据（例如批量仿真状态或单世界模型覆盖）时，可以扩展 `/state` 或 HTTP 端点，但**切勿**新增平行的 JSON WebSocket 端点来镜像 `studio_app.App` UI 状态或从 JavaScript 驱动 HTML 控件。
-   **共享的 C/C++ 输入、相机与内置可视化（`studio/hal/`、`studio/ux/`、核心 C）**：鼠标、键盘、触控手势（`SDL_FINGER*`）及相机过渡逻辑属于共享 C++（`studio/hal/window.cc`、`studio/ux/camera_control.*`、`studio/ux/interaction.*`），而非仅用于 `WebViewer` 的 JS 触控转鼠标翻译层或 `studio/app/plugins.py` 中的 Python 专用辅助函数；内置可视化模式（例如新的坐标系）属于核心 C MuJoCo（`mjtFrame` / `mjvOption`），而非每帧通过 Python `viewer.extra_geoms` 绘制，以保证桌面 Studio、MuJoCo Live 与 Python 的行为完全一致。

### 解耦的仿真与查看器线程（Python）

`viewer_protocol.py` 和 `viewer_handle.py` 通过非阻塞消息端点将仿真执行与渲染及 UI 解耦：

```text
┌────────────────────────────────────────────────────────┐
│              Simulation Thread (Caller)                │
│  - Owns MjModel and MjData                             │
│  - Runs physics loop, RL policies, or MPC planners     │
│  - Executes SimPlugin instances (e.g. StepControl)     │
│  - Drives simulation via handle.sync()                 │
└────────────────────────────────────────────────────────┘
                        ▲
                        │   Queued Events & Snapshots
                        │ (SimEndpoint <-> ViewerEndpoint)
                        ▼
┌────────────────────────────────────────────────────────┐
│              Viewer Thread (or Web Client)             │
│  - Owns Window, Renderer, Camera, VisOptions, Perturb  │
│  - Owns local copy of MjModel and MjData for rendering │
│  - Executes ViewerPlugin instances (studio_app, UI)    │
│  - Dispatches lifecycle events (UpdateEvent, BuildGuiEvent) │
└────────────────────────────────────────────────────────┘
```

-   **基于优先级的插件系统（`plugin.py`、`plugin_registry.py`）**：`plugin_registry.PluginRegistry` 会自动发现 `@messages.handler` 方法并按优先级顺序分发消息。启动器接收单个 `plugins=[...]` 列表，并按基类对实例进行划分：
    -   **`plugin.SimPlugin`**：运行在仿真线程上，在 `SimInitEvent` 时自动缓存 `self.handle`，负责物理步进、重置、扰动、模型重载及策略更新。
    -   **`plugin.ViewerPlugin`**：运行在查看器线程上，在 `ViewerInitEvent` 时自动缓存 `self.viewer`，负责视觉更新、渲染叠加层及 Dear ImGui 构建。
-   **规范示例（`python/mujoco/sample/studio/`）**：
    -   `python/mujoco/studio/viewer.py` — 标准 Studio 查看器（`studio_app.App`）；通过 `viewer.py --model=<file> --plugins=a.py,b.py` 运行（会实例化这些文件中定义的每一个 `ViewerPlugin`/`SimPlugin`）。
    -   `python/mujoco/sample/studio/ghost.py` — `GhostRenderer`，演示在 `UpdateEvent` 中注入瞬态 `extra_geoms` 并在 `BuildGuiEvent` 中构建 ImGui 控件（`viewer.py --model=... --plugins=python/mujoco/sample/studio/ghost.py`）。
    -   `python/mujoco/sample/studio/implot.py` — `BodyInspector`，演示实时 ImGui + ImPlot 绘图（`viewer.py --model=... --plugins=python/mujoco/sample/studio/implot.py`）。
    -   `python/mujoco/sample/studio/custom_sim_loop.py` — 通过 `handle.sync(model, data)` 自行掌控步进与节拍循环的外部脚本。
    -   `python/mujoco/sample/studio/python_scene.py` — `MyScene` 与 `MySceneGui`，演示在 Python 中构建并搭配 UI 的热重载场景（使用 `--plugins=python/mujoco/sample/studio/python_scene.py` 运行 `viewer.py --hot_reload=all`）。

## 2. 启动 Python 查看器

Studio 提供三个共享相同 `.run(...)` 和 `.launch(...)` 接口的启动模块：

1.  **`launch_web.run`**（`python/mujoco/studio/launch_web.py`）— **推荐默认方式。** 在后台守护线程中启动 `WebViewer`，**零宿主机图形依赖**（无需 X11/Wayland 显示服务器或宿主机 Filament 库）：物理仿真与无头 Dear ImGui 布局运行在宿主机上，UI 绘制命令与仿真状态通过 WebSocket 流式传输到浏览器 WASM 客户端。非常适合远程工作站、容器和无头服务器。
2.  **`launch_native.run`**（`python/mujoco/studio/launch_native.py`）— 使用原生 Filament 图形后端（Vulkan 或 OpenGL）打开本地桌面窗口。
3.  **`launch_passive.run`**（`python/mujoco/studio/launch_passive.py`）— 检查 `config.gfx` 并委派给 `launch_web`（`config.gfx in ('web', 'webgl')`）或 `launch_native`。除非需要通过 `config.gfx` 在运行时动态切换，否则请直接使用 `launch_web` 或 `launch_native`。

### 阻塞式运行器（`.run`）

支持传入 `model_path=...`（由 `ViewerHandle` 在仿真线程中通过 `LoadModelEvent` 加载，并设置 `handle.model_path` 使 **Reload** 功能生效），或传入内存中的 `model=...`（可选 `data=...`，通过 `handle.set_model` 发布）。`studio_app.SIM_PLUGINS` 打包了 `step_control.StepControl()` 和 `sim_history.SimHistory()`：

```python
from mujoco.studio import app as studio_app
from mujoco.studio import launch_web  # Or launch_native / launch_passive
from mujoco.studio import viewer_protocol

config = viewer_protocol.ViewerConfig(title='Studio')

launch_web.run(
    config,
    model_path=model_path,  # Or model=model, data=data for an in-memory model.
    plugins=[
        studio_app.App(),
        *studio_app.SIM_PLUGINS,
    ],
)
```

> [!WARNING]
>
> **步进与节拍控制由插件负责。** `studio_app.SIM_PLUGINS` 包含 `step_control.StepControl()`（按实时节拍推进 CPU 步进）和 `sim_history.SimHistory()`（历史回放拖动）。如果没有 `StepControl()`（或你自定义的 `StepEvent` 插件），`handle.sync()` **不会**推进物理仿真也不会休眠——紧凑的 `while handle.is_running(): handle.sync(...)` 循环会以 100% CPU 空转。当替换 `StepControl()` 时（例如用于 GPU 推演、自定义强化学习循环，或通过不调用 `mj_step` 但主动节流的 `NullSimulation` 插件构建纯非物理网格/资产查看器），请单独传入所需插件并显式管理循环节拍。

### 非阻塞式启动器（`launch_web.launch`、`launch_native.launch`、`launch_passive.launch`）

仅当你将查看器附加到不愿反转为 `StepEvent` 插件的外部循环时（例如现有的强化学习训练循环、轨迹回放脚本或测试），才使用 `.launch(...)`：

```python
with launch_web.launch(
    config,
    plugins=[
        studio_app.App(),
        *studio_app.SIM_PLUGINS,
    ],
) as handle:
  while handle.is_running():
    # Mutate model.opt or data in step-event handlers, NOT here (see §5.2).
    model, data = handle.sync(model, data)
```

若希望改为在调用方循环中直接步进并控制节拍，请省略 `StepControl()`，并在 `model, data = handle.sync(model, data)` 之后执行步进（参见 `python/mujoco/sample/studio/custom_sim_loop.py`）。


## 3. 插件与消息通信核心概念

`messages.py` 中的所有跨线程通信都使用两个通道基类（按约定自定义类以 `*Snapshot` 或 `*Event` 结尾）：

-   **`Snapshot`（有损，最新覆盖）**：替换同类型尚未读取的旧值；适用于只关心最新值的连续状态或完整控制配置（例如 `StateSnapshot`、`StepControlSnapshot`、`MjOptionSnapshot`）。
-   **`Event`（无损 FIFO 队列）**：保证按序且恰好投递一次；适用于不可相互覆盖的离散操作、重载和独立编辑（例如 `ModelEvent`、`StateEvent`、`ResetEvent`、`SingleStepEvent`、`RequestPauseEvent`）。

插件通过 `@messages.handler` 订阅消息：

```python
from mujoco.studio import messages
from mujoco.studio import plugin

class MyPlugin(plugin.ViewerPlugin):
  @messages.handler
  def on_build_gui(self, event: messages.BuildGuiEvent) -> bool | None:
    # Build Dear ImGui widgets here (self.viewer is cached automatically).
    return False  # Return True ONLY to consume and block lower-priority handlers.
```

-   **优先使用 `Pre*`/`Post*` 生命周期事件，而非 `messages.Priority`**：直接用不带参数的 `@messages.handler` 订阅匹配你意图的阶段事件，而不是去微调 `ModelEvent` 或 `StepEvent` 的优先级：
    -   **模型加载/重载之后**：订阅 `PostModelEvent`（此时 `model` 和 `data` 已就位且已运行 `mj_forward`）。
    -   **仿真步进阶段**：`PreStepEvent`（写入控制量、施加外力或调用 `handle.set_model`）、`StepEvent`（仅限物理步进器）、`PostStepEvent`（观察/记录步进后的状态）。
    -   **查看器帧阶段**：`UpdateEvent`（视觉状态、`extra_geoms`、GUI 数据准备、`viewer.upload_image`）、`BuildGuiEvent`（仅限 Dear ImGui / ImPlot 提交）。
-   **处理器返回值**：返回 `False` 或 `None` 以让下游处理器继续接收消息；仅在需要消费该事件并阻止继续传播时返回 `True`。**绝不要在 `ExitEvent` 处理器中返回 `True`**——清理流程必须触达每一个已注册的插件。

关于双向 `send_if_changes` 同步、按时间顺序排列的完整 Viewer 与 Simulation 生命周期事件目录、`viewer.extra_geoms` 3D 叠加层以及 `messages.Priority` 级别，请阅读 [studio/python_plugins.rst](../../studio/python_plugins.rst)（`.. _StudioSceneOverlays:`、`.. _StudioLifecycle:`、`.. _StudioDiffSync:`、`.. _StudioPriorities:`）。

### 在 Python 中构建场景（`LoadModelEvent` + `handle.set_model()`）

如果某个仿真插件处理 `LoadModelEvent`、调用 `self.handle.set_model(spec)` 并返回 `True`，即由它提供模型；同时处理 `HotReloadEvent`（`if self in event.plugins: self.handle.reload()`），即可在保存文件时原地重建场景。将其与一个 `ViewerPlugin`（放在同一文件即可）配对，通过 ImGui 控件向其发送 `Event` 或 `Snapshot`，并使用 `viewer.py --plugins=my_scene.py --hot_reload=all` 运行。相关契约——`LoadModelEvent` 何时派发、处理器如何响应、`event.path`、Reload、错误处理与热重载——均记录在 `messages.LoadModelEvent` 中；API 详见 `ViewerHandle.set_model` 和 `ViewerHandle.reload`，而 `python/mujoco/sample/studio/python_scene.py` 则是一个搭配 UI 的完整可运行场景示例。要让插件支持热重载，须将其定义在普通模块中而非 `__main__`；不要将你自己的处理器命名为 `_sim_plugin_on_*` / `_viewer_plugin_on_*`（这些是基类的处理器）。插件必须在启动时注册：实时编码时，预先声明一个空的 `SimPlugin` 和 `ViewerPlugin` 桩类，再逐步扩展它们。

> [!IMPORTANT]
>
> **在模型原本所在之处编辑它。** 一个场景要么是模型文件（`--model=scene.xml`：直接编辑 XML，配合 `--hot_reload=all` 或 `model` 或点击 Reload 按钮，即可连同其 `<include>` 和资产一起重新加载），要么是 Python 插件（编辑 `.py` 文件）。不要仅仅为了用 `MjSpec.from_file` 加载现有 XML 并在 Python 里打补丁而写一个 `LoadModelEvent` 插件：这样会让模型分散在两处，且直接修改 XML 时不会触发热重载。当用户要求修改模型，但不清楚用户是想直接改 XML 文件还是改成 Python 场景（例如在运行时通过 UI 驱动某个参数）时，先询问再决定。
>
> **面向 XML 场景的 UI 控件只是临时脚手架。** 目前没有框架能把 UI 中的值直接写回 XML 文件，且 `MjSpec.to_xml()` 并非原地保存（它会重新生成整个文件，丢失注释、排版和 `<include>`）。当用户正在处理 XML 场景并要求为部分参数添加 UI 控件时，请如实告知并建议采用如下工作流：
>
> 1.  **搭建脚手架（Scaffold）**：编写一个 `LoadModelEvent` 仿真插件，自行保存 XML 路径、将文件加载为 spec（`mujoco.MjSpec.from_file(path)`）、应用参数（`spec.body('torso').pos = ...`）并通过 `self.handle.set_model(spec, watch=[path])` 发布，再搭配一个发送参数值的 `ViewerPlugin`（类似 `sample/studio/python_scene.py`）。Reload 和热重载传入的 `event.path` 为空，因此此处不要写 `if event.path: return False` 守卫。使用 `--hot_reload=all` 运行以在查看器运行期间持续迭代插件；此时保存 XML、其 `<include>` 或资产都会像保存插件一样触发场景重建。
> 2.  **调参（Tune）**：在 UI 中调试；参数值暂时保存在插件中。
> 3.  **固化（Bake）**：用户满意后，将最终数值手动写回 XML（原地编辑属性，保留 `<include>` 和注释），删除脚手架插件，并单独重新加载该 XML 以确认效果一致。
>
> 如果这些参数需要长期保持动态可调，该场景就应彻底迁移到 Python（完全用代码构建 `MjSpec`，不再维护 XML）；如果 XML 本来就是生成的且不在意格式，可用 `spec.to_xml()` 替代第 3 步。用户问起时简要说明即可，不要提前过度设计更复杂的方案。

### C++ Studio 插件与 `LaunchStudio`

在 C++（`studio/ux/plugin.h`、`studio/launcher.h`）中，插件是按值拷贝注册到 `mujoco::studio::RegisterPlugin(...)` 的 POD 回调结构体（`GuiPlugin`、`ScenePlugin`、`ModelPlugin`、`KeyHandlerPlugin`、`SpecEditorPlugin`）（自定义状态应存放在 `void* data` 中，切勿通过继承扩展；详见 [studio/cpp.rst](../../studio/cpp.rst) 的 `.. _StudioCppPlugins:`）：

```cpp
static float gain = 1.0f;
// Or call RegisterPlugin(p) before LaunchStudio(argc, argv, cfg):
mjPLUGIN_LIB_INIT(telemetry_plugin) {
  mujoco::studio::GuiPlugin p{
      .active = true, .name = "Telemetry", .data = &gain};
  p.update = [](mujoco::studio::GuiPlugin* self) {
    ImGui::SliderFloat("Gain", static_cast<float*>(self->data), 0.0f, 10.0f);
  };
  mujoco::studio::RegisterPlugin(p);
}
```

## 4. 实时热重载迭代与自动化日志检查

### 启用 `--hot_reload` 时的实时迭代工作流

当用户在开启 `--hot_reload` 的情况下运行 Studio（见 [studio/python_plugins.rst](../../studio/python_plugins.rst) 的 `.. _StudioHotReload:`）并提出修改需求时，应以**最短视觉反馈时间**为优化目标，而非前置批量验证：

-   **不要把插件放在 `__main__` 中**：Python 的 `__main__` 入口脚本无法被 `--hot_reload` 替换。始终将 `ViewerPlugin` 和 `SimPlugin` 类（以及程序化 `MjSpec` 辅助函数）放在独立的可导入 `.py` 模块中。若现有脚本把插件内联定义在 `__main__` 中，请询问用户是否将其拆分出来以启用热重载。
-   **立即编辑可重载文件并推迟测试**：第一时间保存对受监视插件 `.py` 或模型文件的修改，让实时查看器在下一帧立即刷新。将测试套件、全量重新编译和耗时的静态检查推迟到交互式迭代结束（或修改了不可热重载的文件）之后再执行。
-   **以小步增量交付**：将多部分 UI 或场景改动拆分为小而自包含的增量依次保存，让用户能实时引导布局或行为方向。
-   **重载时仅替换插件类本身**：热重载会原地执行 `plugin.__class__ = new_cls` 而不重新调用 `__init__`，插件持有的任何辅助对象（例如状态 dataclass）仍保持其*旧*类——因此在实时实例上调用该辅助对象新增的方法或属性会抛出 `AttributeError`。应对方式为：要么将新状态以**类级默认值**直接声明在插件自身上（例如 `gain: float = 1.0`），要么处理 `messages.HotReloadEvent`（`if self in event.plugins:`）并根据旧字段重建辅助对象。
-   **保持 `Begin`/`End` 与 `Push*`/`Pop*` 成对平衡**：帧末若缺失 `End()`、`PopStyleVar()` 或 `PopStyleColor()`，Dear ImGui 会触发断言并中止整个查看器进程，而不仅仅是该插件。
-   **善用错误隔离并紧扣任务**：语法错误、导入错误、模型编译错误和处理器异常都会保留上一次可用状态而不会导致会话崩溃——如果某次编辑破坏了隔离并导致查看器崩溃，请追踪并修复该漏洞；偏离用户请求的功能前务必先征求同意。

### 程序化宿主机与浏览器控制台检查

-   **宿主机日志**：引擎警告/消息、Python `logging`、`warnings.warn` 及未捕获线程异常均会被捕获到 Studio Console（`ux.console_gui`）。脚本和测试可通过 `ux.get_console_lines()` 与 `ux.get_console_counts()` 以编程方式检查捕获的宿主机日志。
-   **浏览器日志（`WebViewer` / `MuJoCo Live`）**：客户端 WebGL、WASM 或 WebSocket 错误仅出现在浏览器开发者控制台中。可用时通过 `chrome-devtools` MCP（`list_console_messages`）检查，或使用 `--remote-debugging-port=9222` 启动无头 Chrome 并订阅 CDP 的 `Runtime.consoleAPICalled` 与 `Runtime.exceptionThrown`。

## 5. 高频踩坑指南

1.  **严守线程边界并保持 `ViewerHandle` 精简**：在 Python 中，仿真线程绝不能读取或修改查看器对象（`viewer.camera`、`viewer.vis_options`、查看器侧模型/数据副本），查看器线程也绝不能在处理入站事件与发送请求之外直接修改仿真状态；务必通过 `handle.send_to_viewer(...)` 和 `viewer.send_to_sim(...)` 通信，否则直接并发访问会导致数据竞争和渲染异常。切勿在 `UpdateEvent` 或 `BuildGuiEvent` 中执行文件/网络 I/O 或 `MjSpec` 编译等阻塞操作（会阻塞 `WebViewer` 心跳并触发断连横幅）。保持 `ViewerHandle` 精简（仅负责 `sync()`、消息分发、模型/数据生命周期）——将领域仿真逻辑放入 `SimPlugin` 子类（`StepControl`、`SimHistory`），不要向 `viewer_handle.py` 添加 `ux` 或 `sim` 导入。
2.  **保持 `run_sim_loop` 样板纯净并在步进处理器中修改状态**：保持 `viewer_handle.run_sim_loop(handle)`（`while handle.is_running(): handle.sync()`）不含临时业务逻辑；将自定义行为（自定义步进、扰动力、传感器日志、强化学习重置）放入订阅了 `SimInitEvent`、`PostModelEvent`、`PreStepEvent`、`StepEvent`、`PostStepEvent` 或自定义消息的 `SimPlugin` 中，或向仿真线程派发 `Event`。`sync()` 仅检测在 `PreStepEvent` / `StepEvent` / `PostStepEvent` 内部对 `model.opt` 所做的修改（在外层循环中做的修改不会被发送，且会被查看器的下一次快照覆盖；结构性模型修改需调用 `handle.set_model(new_model, path=handle.model_path)`），而且 `sync()` 会在 `PreStepEvent` 之前应用来自查看器的重置、滑块编辑和扰动（会覆盖外层循环设置的控制量/外力）。在自行持有 `(model, data)` 的 `.launch(...)` 循环中，务必重新绑定 `model, data = handle.sync(model, data)`，防止重载（`LoadModelEvent` 或 `handle.set_model()`）后循环仍在步进过期模型。
3.  **对 MuJoCo NumPy 视图调用 `.copy()`**：MuJoCo 数组绑定返回的是指向可变 C 缓冲区的视图；跨时间步记录历史数据（如位置轨迹、欧拉角）时必须复制：

    ```python
    # Avoid: view updates in place, so all history entries alias latest state
    self.history.append(app.data.xpos[body_id])

    # Good: stores an independent snapshot
    self.history.append(app.data.xpos[body_id].copy())
    ```

4.  **远程 `WebViewer` 需要 `localhost` 或 HTTPS（`SharedArrayBuffer`）**：通过明文 `http://<remote-ip>:<port>` 打开远程 `WebViewer` 会禁用 `SharedArrayBuffer` 并阻塞 WASM pthreads 初始化。请使用 `ssh -L 8080:localhost:8080` 建立隧道并打开 `http://localhost:8080`，切勿将 `WebViewer` 直接暴露在不受信任的网络中（见 [studio/web_viewers.rst](../../studio/web_viewers.rst) 的 `.. _StudioBrowserSandboxing:`）。
5.  **使用 `-c opt` 编译并运行**：编译和运行 Studio 目标时务必带上 `-c opt`，确保物理步进、Filament 渲染和 WebViewer WebSocket 流式传输在开启编译器优化的情况下执行。
