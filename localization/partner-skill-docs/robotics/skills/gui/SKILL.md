---
name: mujoco-gui
description: >-
  面向 MuJoCo Studio 与 MuJoCo 查看器插件（C++ ux/ 组件与 Python ViewerPlugin build_gui 面板）的 Dear ImGui 与 ImPlot 用户界面设计指南：即时模式控件布局、多行控件/列对齐（Tables API）、工具提示长度与宽高比、build_gui 与 render 分离、ID 栈规则（## 标签消歧 vs ### 种子重置覆盖）、列表虚拟化（ImGuiListClipper）、主题配色与输入捕获（WantCaptureKeyboard）。仅在构建、对齐、样式化或调试 MuJoCo Studio UI、移动端/HUD 或响应式 Studio 布局，或在 MuJoCo Studio、MuJoCo 查看器插件及 MuJoCo/机器人仿真与控制工具中开发 Dear ImGui 控件和 ImPlot 图表时使用。切勿用于与 MuJoCo 或机器人无关的通用 C++/Python Dear ImGui / ImPlot / imgui_bundle 桌面应用，也不要用于 Studio 插件生命周期/消息通信（请改用 mujoco-studio）或核心物理步进（请改用 mujoco-python）。
metadata:
  publisher: google
---

# Dear ImGui 开发与架构指南

> [!TIP]
>
> **MuJoCo 官方文档（`doc/*.rst`）与相关技能：**
>
> -   [`../../studio/python_plugins.rst`](../../studio/python_plugins.rst)（`.. _StudioUiPlugins:`、`.. _StudioImGuiTips:`）与 [`../../studio/architecture.rst`](../../studio/architecture.rst)（`.. _StudioCppComponents:`）— 介绍 Dear ImGui 和 ImPlot 如何集成到 MuJoCo Studio、`UpdateEvent` 与 `BuildGuiEvent` 的区别，以及 C++（`ux/`）与 Python 控件的权衡。如果本地或 `pip install mujoco` 的 `pathlib.Path(mujoco.__file__).parent / 'doc'` 下存在这些简短的 `.rst` 章节，请直接阅读；或访问 `https://mujoco.readthedocs.io/en/latest/<path>.html`（正式发布后为 `/en/stable/`；Sphinx 锚点会将标签转为小写，例如 `#studioimguitips`）。
> -   [`../../programming/ui.rst`](../../programming/ui.rst)（`.. _UI:`）— 仅用于经典 `simulate.cc` 的旧版 `mjui` C 框架（不同于 Studio 的 Dear ImGui 技术栈）。
> -   [mujoco-studio](../studio/SKILL.md) — Studio 查看器启动器、解耦的仿真/查看器线程、插件、热重载以及 `WebViewer` 流式传输。

> [!NOTE]
>
> Dear ImGui 是一个即时模式（immediate-mode）GUI 框架，专为快速迭代、极低状态开销和高响应速度而设计。本指南记录了在 MuJoCo、其 Python 绑定以及 C++、Python 和 WebViewer 相关目标中编写可维护、高性能、可测试 UI 代码的最佳实践与约定。
>
> **同时适用于 C++ 与 Python**：所有架构准则、控件模式、Tables API 用法、ID 栈规则（`##` 与 `###`）及性能原则，无论编写原生 C++（`ImGui::`）还是 Python（`imgui.`）代码均同等适用。尽管示例片段常使用 Python 以求简洁易读，对应的即时模式概念、控件 API、ID 栈机制、clipper 用法及样式规则均与 C++ 一一对应。这些指南同时适用于核心 Dear ImGui 与扩展库（尤其是 ImPlot）。
>
> **全面采用 Dear ImGui（所有查看器共享部分放 C++ `studio/ux/`，仅限 Python 的部分放 Python — 不使用 HTML/JS 叠加层）**：必须在**每一个** Studio 查看器（桌面 C++ Studio、MuJoCo Live WASM 以及两种 Python 查看器）中共享的内置 Studio UI，应放在 `studio/ux/` 下的共享 C++ Dear ImGui 代码中。对于仅限 Python 的 UI（`NativeViewer` + `WebViewer`），请使用 Python Dear ImGui `ViewerPlugin`——这也是在移植到全查看器共享的 C++ `studio/ux/` 之前，借助 `--hot_reload` 快速迭代的极佳方式。切勿在 `WebViewer` 中用 HTML/CSS/JS 叠加层或平行的 JSON WebSocket UI 通道来替代或镜像 Dear ImGui 面板；`WebViewer` 会通过 `/ui` 流式传输 Dear ImGui 绘制列表，从而让内置面板与自定义 `ViewerPlugin` UI 在浏览器中以统一方式运行。

## 1. 命名约定：`build_gui` 与 `render` / `draw`

ImGui 代码并不直接向屏幕渲染像素。相反，调用 ImGui 函数是在构建并记录**绘制命令列表（draw command lists）**（顶点缓冲、索引缓冲、裁剪矩形和纹理引用），这些命令列表会在帧流水线后续阶段（通过 OpenGL、Vulkan 或 WebGL/WebViewer）被处理、光栅化并渲染。

-   **使用 `build_gui()` 或 `build_xxx_gui()`**（Python 中）或 `BuildGui()` / `BuildXxxGui()`（C++ 中）命名所有提交 ImGui 控件的函数与方法（例如 `build_control_panel_gui()`、`BuildControlPanelGui()`）。
-   **避免对 UI 布局函数使用 `render()` 或 `draw()`**。将 `render` / `draw` 严格保留给底层图形后端操作（例如 `ImGui_ImplOpenGL3_RenderDrawData`）。

```python
# Good: Accurately describes building the frame's UI hierarchy
def build_gui(self) -> None:
  self.build_header_gui()
  self.build_table_gui()

# Avoid: Suggests immediate rasterization/rendering
def draw_ui(self):
  ...
```

## 2. 将 GUI 与应用逻辑解耦

GUI 代码必须严格专注于用户布局、展示与输入转发。GUI 的唯一职责是把底层逻辑胶合起来，而且这一胶合层应尽可能薄。切勿将业务逻辑、网络/RPC 查询、文件操作或仿真步进直接混入帧构建函数中。

-   **极薄胶合层**：GUI 组件只应将用户输入绑定到底层库调用，并展示当前状态。
-   **独立逻辑库**：核心业务逻辑应置于独立库或模块中（例如 `inspector_lib.py` 与 `inspector_gui.py` 分离）。
-   **异步执行**：耗时操作（RPC、子进程、大规模搜索）必须在工作线程/任务上运行，GUI 代码仅读取缓存状态或进度标志。
-   **可测试性**：解耦后的库可通过标准单元测试充分验证，无需激活 ImGui 上下文或窗口。

## 3. 自定义控件：即时模式纯函数

自定义控件应保持为轻量的即时模式纯函数：

-   **纯粹即时模式**：通过参数传入输入，返回输出或变更元组（例如 `changed, new_val = dial_widget(...)`）。避免笨重的有状态框架抽象。
-   **避免控件内部持久化状态**：在控件内部跨帧保存状态会增加维护负担并限制其在任意上下文中的复用性。尽可能保持控件无状态；如果状态必不可少，将其保存在父级应用状态中，而非控件内部。
-   **UX 定制与辅助库**：在能提升体验时，鼓励编写定制视觉控件（如旋钮、仪表）。不要引入庞大的外部依赖，而是将小巧聚焦的代码片段（必须为 MIT 协议）拷贝并重构为干净的即时模式函数。在 MuJoCo 中，共享自定义 ImGui 控件功能位于 Studio UX 模块的 `imgui_widgets.h`/`cc` 文件中。
-   **测试引擎就绪**：使用 Dear ImGui Test Engine 钩子/宏暴露交互端点与边界框，使自动化测试驱动能够与自定义控件交互。
-   **实现前先核查上游与变更日志**：在从零编写新的自定义控件、布局行为或功能之前：
    -   查看 `docking` 分支的最新上游变更日志 https://github.com/ocornut/imgui/blob/docking/docs/CHANGELOG.txt，对照 MuJoCo 中内置（vendored）版本检查已有哪些变化。
    -   检索 Dear ImGui GitHub issues（https://github.com/ocornut/imgui/issues）和 Wiki（https://github.com/ocornut/imgui/wiki），查看是否已有现成方案、标准片段或相关讨论。
    -   **对比本地与上游（更新依赖）**：通常应同时检查本地检出的代码与 GitHub 最新代码。如果所需特性、控件或错误修复已存在于较新的上游版本中，更新内置依赖往往比在应用代码中维护自定义变通方案更干净。

## 4. 禁用过时函数与内部头文件

ImGui 维护稳定的公共 API 并清晰记录弃用项：

-   **禁用过时函数**：在构建与框架升级时始终定义 `IMGUI_DISABLE_OBSOLETE_FUNCTIONS`（以及 `IMGUI_DISABLE_OBSOLETE_KEYIO`），防止已弃用模式滞留在代码库中。
-   **公共 API 稳定性**：依赖官方公共 API（`imgui.h`）。除非实现基础后端扩展，否则避免在应用和工具代码中包含内部头文件（`imgui_internal.h`）。

## 5. 性能与虚拟化：`ImGuiListClipper`

渲染可能包含大量条目的列表、表格或日志视图（例如 100+ 刚体、仿真轨迹、日志缓冲区）时：

-   **务必使用 `ImGuiListClipper` / `imgui.ListClipper` 进行虚拟化**：若不裁剪，ImGui 会为列表中的每一项生成顶点和文本布局，即便它们处于屏幕之外。在远程流式传输后端（`WebViewer`）中，未裁剪的表格会直接打满 WebSocket 流。在 C++ 中使用 `ImGuiListClipper clipper; clipper.Begin(...)`；在 Python 中使用 `clipper = imgui.ListClipper(); clipper.Begin(...)`。
-   **Clipper 用法**：clipper 会计算可见范围，仅提交当前处于视口内的条目。

```python
if imgui.BeginTable('ItemsTable', 1):
  clipper = imgui.ListClipper()
  clipper.Begin(len(items))
  while clipper.Step():
    for i in range(clipper.DisplayStart, clipper.DisplayEnd):
      imgui.TableNextRow()
      imgui.TableNextColumn()
      imgui.TextUnformatted(items[i].name)
  imgui.EndTable()
```

-   **内存与生命周期（`imgui.TextUnformatted`）**：显示长文本或只读文本字符串时使用 `imgui.TextUnformatted`，以避免 Python 绑定中的字符串拷贝和格式化开销。

## 6. 运行时 ID、ID 栈与测试自动化（`##` 与 `###`）

Dear ImGui 通过将控件标签文本与当前 ID 栈种子进行哈希（`ImGuiWindow::GetID` 调用 `imgui.cpp` 中的 `ImHashStr`）来标识控件。理解字符串操作符 `##` 和 `###` 对于避免 ID 冲突、在动态标签变化时维持状态以及编写可自动化测试的 UI 至关重要。

### 技术机制：`##` 与 `###`

这两个操作符均依赖 Dear ImGui 内部的文本渲染和哈希例程：

-   **显示边界（`FindRenderedTextEnd`）**：文本渲染在首次遇到 `##` 时停止。由于 `###` 也以 `##` 开头，**跟在 `##` 或 `###` 之后的任何字符都对用户隐藏**。
-   **隐藏消歧符（`##`）**：
    -   `ImHashStr` 会对**整个字符串**（`"Label##Suffix"`）进行哈希，同时包含可见标签和隐藏后缀。
    -   **用途**：在同一 ID 作用域内区分共享相同可见标签的多个控件（例如多个 “Delete” 按钮或重复行条目）。
    -   **为何 `Selectable(f'{body_name}##body_row_{i}')` 使用 `##`**：可见标签为 `body_name`，但列表中可能存在重名刚体或重复条目。追加 `##body_row_{i}` 会对完整字符串 `"{body_name}##body_row_{i}"` 求哈希，在屏幕上仅显示 `body_name` 的同时生成唯一 ID。（或者在循环渲染行时使用 `imgui.PushID(i)` / `imgui.PopID()` 包裹。）若此处改用 `###`，`body_name` 将被彻底从哈希中丢弃。
-   **ID 覆盖 / 种子重置（`###`）**：
    -   `ImHashStr` 会专门识别连续三个 `#` 字符（`###`）。遇到它时，会**将哈希种子重置**回初始种子（`crc = seed`），并**仅**对 `###` 之后的子串求哈希。前面所有可见文本都会从哈希中被彻底丢弃。
    -   **动态标签**：当可见文本跨帧变化时（例如 `f'Items ({count})###ItemCounterBtn'` 或动态变化的窗口标题），`###` 确保控件内部 ID 保持恒定，从而保留激活焦点、悬停状态、窗口停靠位置和折叠状态。
    -   **面向自动化的语义化名称**：对于纯图标按钮（例如 `f'{ICON_FA_PLAY}###PlayButton'`，其中 `ICON_FA_PLAY = '\uf04b'`），图标字形本身跨帧不变，即便不加 `###` 技术上也能产生稳定哈希。但如果不加 `###PlayButton`，所得 ID 将源自不透明的 Unicode 码点。使用 `###PlayButton` 会赋予其人类可读、具有明确语义的标识符，便于智能体驱动的 Dear ImGui Test Engine UI 自动化与计算机操控按名称（`"PlayButton"`）可靠地定位、检查和点击该控件。

> [!NOTE]
> Dear ImGui Test Engine 目前尚未随 MuJoCo 打包发布，但已规划支持，并计划提供录制式 UI 交互测试。

```python
# Icon glyph constant (e.g. FontAwesome play button unicode "\uf04b")
ICON_FA_PLAY = '\uf04b'

# Semantic ID override: The glyph is displayed, but the ID hashes only
# 'PlayButton'. Provides a meaningful identifier for test automation agents and
# tooling.
imgui.Button(f'{ICON_FA_PLAY}###PlayButton')

# Dynamic label with stable ID: Visible text changes with 'count', but the ID
# remains hashed from 'ItemCounterBtn', preserving focus, click, and hover
# state.
imgui.Button(f'Items ({count})###ItemCounterBtn')

# Disambiguated duplicate label: Visible text is 'body_name', but the ID hashes
# the full string '{body_name}##body_row_{i}' to prevent ID collisions across
# rows.
imgui.Selectable(f'{body_name}##body_row_{i}', is_selected)

# ID Scoping alternative: Using PushID / PopID for row loops instead of ##
# suffixes
imgui.PushID(i)
imgui.Selectable(body_name, is_selected)
imgui.PopID()
```

### 更多 ImGui 与 ImPlot 参考资料

查阅上游 Dear ImGui 与 ImPlot 源码及指南以获取权威细节与模式：

-   **Dear ImGui ID 栈与 API 指南**：`imgui.h`（约第 600 行）涵盖 ID 栈操作（`PushID`、`PopID`、`GetID`）和控件消歧规则。
-   **Dear ImGui 程序员指南与字符串哈希**：`imgui.cpp` 顶部包含完整的程序员指南；第 ~2470–2515 行包含 `ImHashStr`，记录了 `###` 种子重置逻辑。
-   **Dear ImGui FAQ**：Dear ImGui [FAQ](https://github.com/ocornut/imgui/blob/master/docs/FAQ.md) 包含专门章节解答 *"How can I have multiple widgets with the same label?"* 和 *"Why is my widget not reacting when I click on it?"*。
-   **交互式 ImGui 演示窗口**：`imgui_demo.cpp` 为每个控件、表格特性和 clipper 模式提供完整可运行的示例。在应用中调用 `imgui.ShowDemoWindow()` 即可交互式探索各项功能。
-   **ImPlot 头文件与 API 指南**：`implot.h` 记录了全部绘图 API、标志、样式属性及上下文管理。
-   **交互式 ImPlot 演示窗口**：`implot_demo.cpp` 包含丰富的交互式演示，涵盖折线图、散点图、柱状图、阴影图及实时滚动子图。调用 `implot.ShowDemoWindow()` 即可查看具体实现。

## 7. UI 设计与美学：网格对齐（Tables API）、工具提示与主题代价

高质量的 ImGui 工具需要在即时模式的简洁性与清晰的视觉结构、统一的样式之间取得平衡：

-   **网格对齐控件与表单行（优先使用 Tables API）**：
    -   当把控件排列成网格、键值检查器面板、参数表或多行控制栏，且要求标签、下拉框或滑块在垂直方向对齐并等宽时，**优先使用现代 Tables API**（`imgui.BeginTable`、`TableNextRow`、`TableNextColumn`）。
    -   避免使用陈旧或脆弱的对齐方式，如 `imgui.Columns()`（已过时）、在可变长度文本标签后连续调用 `SameLine()`（不同标签宽度会导致后续控件水平错位）、用 `SetNextItemWidth(px)` 硬编码像素宽度或插入空白占位间距。
    -   **表单与多控件对齐配方**：
        -   为无边框布局表格传入 `int(imgui.TableFlags.SizingStretchProp) | int(imgui.TableFlags.NoPadOuterX)`，使左右外边缘与周围非表格控件保持齐平。
        -   将文本标签放入 `imgui.TableColumnFlags.WidthFixed` 列（不显式指定宽度，让 ImGui 自动适配所有行中最宽的标签），并在 `TextUnformatted(...)` 之前调用 `imgui.AlignTextToFramePadding()`，使标签基线与带边框控件（`Combo`、`Slider`、`Input`）垂直居中对齐。
        -   将控件（`Combo`、`SliderInt`、`SliderFloat`、`InputFloat`）放入 `imgui.TableColumnFlags.WidthStretch` 列，配合隐藏 `##` 标签与 `imgui.SetNextItemWidth(-1)`，使该列中每个控件都从完全相同的 X 坐标起始并拉伸至完全相同的长度。如果滑块右侧还带有不同长度的尾随标签（例如 `'Quality'` 与 `'Overlay'`），请将这些尾随标签放进单独的 `WidthFixed` 列——直接对带可见标签的控件调用 `SetNextItemWidth(-1)` 会让控件框占满整列宽度并将标签裁切掉。

-   **工具提示长度与宽高比**：
    -   保持工具提示简洁——避免过长描述在视口上拉成一条极宽的单行横幅。
    -   由于 `SetTooltip` 和 `SetItemTooltip` 不会自动换行，请显式插入换行符（`\n`），使工具提示框呈现紧凑舒适的宽高比（每行约 25–40 字符，共 2–3 行），而非狭长的水平条。
    -   在自然的短语、分句或句子边界处断行（例如在主要操作说明与次要状态/上下文之间），让每一行单独读起来都清晰流畅。

-   **覆盖颜色与样式的代价（主题适配影响）**：
    -   Dear ImGui 全局管理配色方案与视觉度量（支持深色模式、浅色模式或自定义 Studio 主题）。语义颜色在 C++ 中通过 `ImGui::GetStyleColorVec4(...)` 查询，在 Python 中通过 `imgui.GetStyleColorVec4(...)` 查询。
    -   当自定义控件硬编码局部颜色或样式覆盖（通过 `imgui.PushStyleColor` 或 `imgui.PushStyleVar`）时，**这些值就会与全局主题默认值脱钩**。
    -   一旦应用或查看器切换主题（如在深色和浅色模式间切换）或更新全局样式度量，硬编码的局部覆盖既不会自适应，也无法通过全局默认值统一调整，常导致对比度难以辨认或视觉不协调。
    -   **准则**：依赖语义化的 ImGui 颜色令牌（`imgui.Col.Text`、`imgui.Col.FrameBg`、`imgui.Col.Button`、`imgui.Col.Header` 等），或基于 `imgui.GetStyleColorVec4(...)` 动态派生颜色，而不是硬编码静态十六进制/RGB 值。若局部覆盖确属必要，务必干净地弹出（`PopStyleColor` / `PopStyleVar`），并确保它在所有受支持主题下均清晰可读。

```python
# Good: Multi-row control bar with vertically aligned labels and equal-length
# dropdowns/sliders using a borderless layout table
flags = int(imgui.TableFlags.SizingStretchProp) | int(imgui.TableFlags.NoPadOuterX)
if imgui.BeginTable('##controls_layout', 4, flags):
  imgui.TableSetupColumn('Label', int(imgui.TableColumnFlags.WidthFixed))
  imgui.TableSetupColumn('Combo', int(imgui.TableColumnFlags.WidthStretch), 1.1)
  imgui.TableSetupColumn('Slider', int(imgui.TableColumnFlags.WidthStretch), 0.9)
  imgui.TableSetupColumn('TrailingLabel', int(imgui.TableColumnFlags.WidthFixed))

  imgui.TableNextRow()
  imgui.TableNextColumn()
  imgui.AlignTextToFramePadding()
  imgui.TextUnformatted('Format:')
  imgui.TableNextColumn()
  imgui.SetNextItemWidth(-1)
  _, fmt_idx = imgui.Combo('##format', fmt_idx, ['Lossless', 'Lossy'])
  imgui.TableNextColumn()
  imgui.SetNextItemWidth(-1)
  _, quality = imgui.SliderInt('##quality', quality, 1, 100)
  imgui.TableNextColumn()
  imgui.AlignTextToFramePadding()
  imgui.TextUnformatted('Quality')

  imgui.TableNextRow()
  imgui.TableNextColumn()
  imgui.AlignTextToFramePadding()
  imgui.TextUnformatted('Viewport:')
  imgui.TableNextColumn()
  imgui.SetNextItemWidth(-1)
  _, cam_idx = imgui.Combo('##camera', cam_idx, camera_names)
  imgui.TableNextColumn()
  imgui.SetNextItemWidth(-1)
  _, opacity = imgui.SliderFloat('##overlay', opacity, 0.0, 1.0)
  imgui.TableNextColumn()
  imgui.AlignTextToFramePadding()
  imgui.TextUnformatted('Overlay')

  imgui.EndTable()

# Avoid: Hardcoding colors detaches widgets from global themes
# (breaks dark/light modes)
# imgui.PushStyleColor(imgui.Col.Text, (0.1, 0.1, 0.1, 1.0))  # Unreadable in dark mode!

# Good: Rely on semantic theme colors from ImGui
text_color = imgui.GetStyleColorVec4(imgui.Col.Text)
```

## 8. 源码中 UI 字符串的可检索性

开发者与智能体经常在代码库中搜索屏幕上看到的文字，以定位对应功能的实现：

-   **单行静态字符串**：将用户可见的标签文本、按钮名称和标题保持在单行源码中，不要把短语拆分跨行书写。
-   **谨慎插值**：当单一连贯字符串或格式模板能让 UI 文本易于检索时，避免过度切分字符串或将前缀/后缀拆散到多个格式变量中。

## 9. Python 绑定

-   **薄绑定层（绑定中不写 GUI/应用逻辑）**：正如 GUI 胶合层不应包含繁重的应用逻辑，`pybind11` 绑定（例如 `ux.cc`）也必须保持为对 C++ 函数（例如 `ux/*.h` 与 `ux/*.cc`）的薄封装。切勿在 Python 绑定 lambda 中直接编写多控件 ImGui 布局或应用逻辑；请先在 C++ 中实现控件或辅助函数，再绑定该函数。
-   **按需添加（永不移除）**：仅当应用或插件确实需要并使用新的 ImGui 或 ImPlot 绑定时才向 Python 暴露；一经添加，不要移除。
-   **顺序对齐**：暴露新函数时，严格按照它们在上游 C++ 头文件中的出现顺序添加，以简化未来版本升级与差异比对。
-   **键盘捕获保护（`io.WantCaptureKeyboard`）**：实现键盘快捷键（如 Space 暂停、Backspace 重置）时，处理按键事件前务必检查 `not imgui.GetIO().WantCaptureKeyboard`。当文本输入框、过滤框或弹窗处于激活状态时，ImGui 会将 `WantCaptureKeyboard` 设为 `True`；忽略此标志会导致用户在输入框打字时误触发仿真操作。
-   **搜索框与弹窗初始焦点（`SetKeyboardFocusHere`）**：打开命令面板、过滤框或模态对话框时，在 `imgui.InputText` 或 `InputTextWithHint` 调用前紧邻调用 `imgui.SetKeyboardFocusHere()`，使输入框无需手动点击即可立即获得焦点。
