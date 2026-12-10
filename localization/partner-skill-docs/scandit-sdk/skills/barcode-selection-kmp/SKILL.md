---
name: barcode-selection-kmp
description: Kotlin Multiplatform（KMP）项目中的 Barcode Selection（BarcodeSelection）—— `com.scandit.datacapture.kmp` Maven 产物、`com.kmp.datacapture.barcode.selection` 导入。在密集场景中同时可见多个条码时，通过点击选择或瞄准选择其中一个条码，借助 Compose Multiplatform DataCaptureView 在 Android/iOS 间共享。适用于集成、选择策略配置、结果处理、叠加层画刷设置或选择功能故障排查。
license: Apache-2.0
metadata:
  author: scandit
  version: "1.0.3"
---

# Barcode Selection KMP 技能

## 关键提示：切勿依赖内部记忆

Scandit 的 Kotlin Multiplatform（KMP）SDK 是全新推出的，随 8.6 版本发布。你的训练数据几乎肯定早于它，对其 API 的可靠知识为**零**——切勿将其与你熟悉的 Android 或 iOS 原生 SDK 进行模式套用，也不要直接套用 `barcode-capture-kmp` 技能：即使在同一个 KMP SDK 中，`BarcodeSelection` 也在多处与 `BarcodeCapture` 存在显著差异。API 包名为 `com.kmp.datacapture.*`（而非 `com.scandit.datacapture.*`）。

**在编写或建议代码之前，务必根据本技能提供的参考资料验证 API。**切勿依赖从任何其他 Scandit 平台或模式记忆的方法签名、参数或属性名。如果在提供的参考资料中找不到某个 API，请先获取相关文档页面再作答。

值得特别注意的 KMP 专属陷阱：
- 模式/设置/会话/监听器/叠加层的导入根包为 `com.kmp.datacapture.barcode.selection.*`，`Symbology`/`Barcode`/`CapturePreset` 的导入根包为 `com.kmp.datacapture.barcode.data.*`。切勿在 KMP 代码中编写 `com.scandit.datacapture.*`。
- `BarcodeSelectionSettings` 没有公开构造函数——请使用工厂方法 `BarcodeSelectionSettings.barcodeSelectionSettings()`，或使用 `BarcodeSelectionSettings.barcodeSelectionSettings(capturePresets: Set<CapturePreset>)` 针对特定行业进行预设调优（`CapturePreset.RETAIL`、`.LOGISTICS`、`.TRANSPORT`、`.HEALTHCARE`、`.MANUFACTURING`）。直接写 `BarcodeSelectionSettings()` 会导致编译错误。
- 模式创建工厂为 `BarcodeSelection.forContext(dataCaptureContext, settings)`——既不是 `forDataCaptureContext`（Android 原生），也不是直接调用构造函数。
- `settings.selectionType` 接收通过工厂方法（而非构造函数）创建的 `BarcodeSelectionType`：`BarcodeSelectionTapSelection.tapSelection()` 或 `BarcodeSelectionAimerSelection.aimerSelection()`。默认为点击选择（tap selection）。
- 运行时在“点击选择（Tap-to-Select）”和“瞄准选择（Aim-to-Select）”之间切换**无需**重新创建 `BarcodeSelection`：修改 `settings.selectionType` 并调用 `barcodeSelection.applySettings(settings)` 即可（在 KMP 上是同步调用——与某些其他平台不同，此处没有异步/返回 `Task` 的重载）。
- 瞄准选择拥有自身的 `selectionStrategy`（`BarcodeSelectionAutoSelectionStrategy()`——在算法识别出意图后自动选中；或 `BarcodeSelectionManualSelectionStrategy()`——需要瞄准加点击/调用 `selectAimedBarcode()`，默认为手动）以及自身的 `aimerBehavior`（`BarcodeSelectionAimerBehavior.TOGGLE_SELECTION` / `.REPEAT_SELECTION`，默认为 `REPEAT_SELECTION`）。点击选择则拥有 `freezeBehavior`（`BarcodeSelectionFreezeBehavior.MANUAL` / `.MANUAL_AND_AUTOMATIC`）与 `tapBehavior`（`BarcodeSelectionTapBehavior.TOGGLE_SELECTION` / `.REPEAT_SELECTION`）。
- 监听器接口为 `BarcodeSelectionListener`，其中 `onSelectionUpdated(barcodeSelection, session, frameData)` 和 `onSessionUpdated(barcodeSelection, session, frameData)` 是必须实现的两个方法（`onObservationStarted`/`onObservationStopped` 具有空默认实现，可按需覆写）。注意参数类型为 `frameData: FrameData?`——它是**可空的**（当相机冻结且选择状态发生变化时其值为 `null`），这与 `BarcodeCaptureListener` 的非空 `data: FrameData` 不同。
- 从 `session.newlySelectedBarcodes` / `session.newlyUnselectedBarcodes` 读取新选中/新取消选中的条码（两者均为 `List<Barcode>`，而非像 `BarcodeCapture` 的 `newlyRecognizedBarcode` 那样是单个可空条码）。使用 `session.getCount(barcode)` 读取某个条码被选中的次数（适用于 `BarcodeSelectionTapBehavior.REPEAT_SELECTION` / `BarcodeSelectionAimerBehavior.REPEAT_SELECTION`，此时重复选择会递增计数而非取消选择）。
- `BarcodeSelection.createRecommendedCameraSettings()` 是 `BarcodeSelection` 自身的伴生函数（形态与 `BarcodeCapture` 一致）。
- `barcodeSelection.freezeCamera()` / `barcodeSelection.unfreezeCamera()` 用于冻结/恢复实时预览，方便用户在不移动画面的情况下仔细点击多个条码；`barcodeSelection.selectUnselectedBarcodes()` 会选中当前所有已跟踪的条码；`barcodeSelection.selectAimedBarcode()` 仅用于**手动**瞄准选择；`barcodeSelection.reset()` 用于清空选择历史（计数），不影响启用状态或相机状态。
- `BarcodeSelectionBasicOverlay` 有两个工厂方法：`withBarcodeSelectionForView(barcodeSelection, view)`（绑定到特定 `DataCaptureView` 并自动将自身添加到视图）以及 `withBarcodeSelection(barcodeSelection)`（不绑定视图，用于 Compose 可组合函数的声明式 `overlays` 列表）。
- 该叠加层暴露了**四个**画刷属性，而非一个：`trackedBrush`（已识别但尚未选中/瞄准的条码）、`aimedBrush`（当前瞄准的条码，仅瞄准模式）、`selectingBrush`（正在选中的瞬态样式）以及 `selectedBrush`（当前已选中的条码）。可通过 `BarcodeSelectionBasicOverlay.defaultTrackedBrushForStyle(style)` / `defaultAimedBrushForStyle(style)` / `defaultSelectedBrushForStyle(style)` / `defaultSelectingBrushForStyle(style)` 获取样式默认值，其中 `style` 为 `BarcodeSelectionBasicOverlayStyle.FRAME`（默认）或 `.DOT`。
- 叠加层的 `viewfinder` 属性是**只读**的（`val`，而非 `var`）——与 `BarcodeCaptureOverlay.viewfinder` 不同，你不能为其赋值其他 `Viewfinder` 实例。它仅在 `selectionType` 为 `BarcodeSelectionAimerSelection` 时可见。请通过叠加层自带的提示文案/画刷设置方法进行样式定制，而非替换取景器。
- `barcodeSelection.setFeedback(soundEnabled: Boolean, vibrationEnabled: Boolean)` 是面向常见场景的 KMP 便捷方法；如需更精细的控制，请将 `BarcodeSelectionFeedback` 实例赋给 `barcodeSelection.feedback`（其 `selection: Feedback` 属性保存实际的声音/震动配置）。
- 与其他所有 KMP 模式一样，构建相机预览视图（`DataCaptureView`）在**构造签名上存在平台差异**：Android 的构造函数接收 `(context: android.content.Context, dataCaptureContext: DataCaptureContext?)`；iOS 的构造函数仅接收 `(dataCaptureContext: DataCaptureContext?)`。共享的 `commonMain` 代码无法直接构造 `DataCaptureView`——必须由各平台宿主分别构造后传递给共享的 `setup` 函数。
- 嵌入原生视图的方式：Android 在 Compose `AndroidView` 工厂中使用 `view.toAndroidView(): View`；iOS 在 `UIViewRepresentable` 中使用 `view.toUIView(): UIView`。它们是*唯一*受支持的桥接方法——切勿在应用代码中调用 `toNative()`（设为 `public` 仅因 Kotlin 的 `internal` 无法跨越 KMP SDK 的多个模块）。
- 销毁顺序至关重要，且没有 `onDestroy`：`barcodeSelection.isEnabled = false` → `barcodeSelection.removeListener(this)` → `dataCaptureContext.removeMode(barcodeSelection)` → `camera?.switchToDesiredState(FrameSourceState.OFF)`。跳过 `removeMode` 会使该模式在页面切换后仍挂载在共享上下文上。
- `BarcodeSelection` 要求许可证包含 MatrixScan 附加组件授权（依据平台无关 API 文档）。如果用户的许可证缺少该授权，`BarcodeSelection` 将无法工作——这是许可证授权问题，而非代码缺陷。
- 许可证密钥占位符必须严格为 `-- ENTER YOUR SCANDIT LICENSE KEY HERE --`（与官方示例一致）。请使用此精确字符串，不要换成其他占位符。
- 在 Compose Multiplatform 上，`BarcodeSelection` **没有专用的 `-compose` 可组合函数**。请使用基础 `core-compose` 的 `DataCaptureView` 可组合函数并传入 `overlays = listOf(overlay)`——不要寻找 `BarcodeSelectionView` 可组合函数，它并不存在。
- Compose 中的叠加层实例必须使用 `remember` 缓存。`core-compose` 的 `DataCaptureView` 可组合函数会在每次重组时按内容/引用相等性对 `overlays` 做差异比对；如果在每次重组时内联新建 `BarcodeSelectionBasicOverlay`，会导致持续的移除与重新添加抖动（产生肉眼可见的闪烁）。
- 在 Android 上启动相机之前，必须在运行时请求 `CAMERA` 权限（仅在清单中声明是不够的）。在 iOS 上，`Info.plist` 中的 `NSCameraUsageDescription` 会在首次使用相机时自动触发系统权限弹窗。

## 意图路由

根据用户请求，在回复前加载对应的参考文件：

- **从零集成 BarcodeSelection、在点击选择与瞄准选择之间做选型、配置选择策略、处理选择结果及单条码计数、冻结/解冻相机、自定义叠加层画刷、接入 Compose Multiplatform 视图或排查选择行为问题**（例如“把 BarcodeSelection 集成到我的 KMP 应用”、“让用户点击选择条码”、“切换到瞄准选择”、“这个条码被选中了多少次”、“选择时冻结相机”、“在 Compose Multiplatform 中使用 BarcodeSelection”）→ 阅读 [`references/integration.md`](references/integration.md) 并遵循其中的说明。

## API 使用策略

仅使用以下 Scandit 参考资料中明确记录的 API。切勿编造或猜测方法签名、参数或属性名——也绝不要在未核实 KMP `BarcodeSelection` 是否同样适用的情况下，直接从 `BarcodeCapture` 或 Android/iOS 原生 SDK 套用签名。如果不确定某个 API 是否存在或如何调用——或者遇到编译错误——请先获取相关参考页面再回复。不要让用户自己去查文档。作答后，务必附上相关链接以便用户进一步了解。

**绝不要自行拼凑或猜测文档 URL。**当你需要某个特定类或属性的 API 页面时：
1. 首先检查你已获取的页面是否包含指向该页面的直接超链接——主题页面通常会直接链接到相关的 API 符号。发起抓取请求时务必同时要求提取链接与正文。
2. 如果未找到直接链接，请获取 API 索引页（见下表中的**完整 API 参考**），从中提取实际链接后再访问。

URL 结构可能会有所不同，盲目猜测会导致 404 错误。

## 许可证密钥

扫描功能需要 Scandit 许可证密钥。本技能对应的许可证产品为 `native`，许可证平台为 `ios` 和 `android`。

请按以下顺序处理——绝不要因为 MCP 而阻塞用户：

1. **已连接 Scandit MCP 服务器**——调用 `ensure_scanner_setup`，传入产品 `native`、平台 `ios` 和 `android`、`app_identifier`（应用的 bundle id 或 application id；Web 应用则填生产域名，切勿填 `localhost`）以及 `env_var` 为 `SCANDIT_LICENSE_KEY`。不要执行它返回的命令。然后用该结果或 `list_license_keys` 中的密钥 ID 调用 `get_license_key`；如果 `list_license_keys` 显示该密钥不是试用密钥，请先征求用户同意再获取。聊天中最多只显示脱敏后的预览，绝不要输出完整密钥。
2. **尚未连接**——仅提醒用户一次，告知他们可以在其 MCP 客户端中连接远程 Scandit MCP 服务器 `https://ssl.scandit.com/mcp`，然后从第 1 步继续。不要自行修改 MCP 客户端配置。

   由于认证基于浏览器，因此**不支持无头环境或 CI 环境**。该服务器仅签发**试用**密钥，绝不会创建、吊销或修改生产许可证。
3. **用户拒绝或没有 MCP 客户端**——用户可自行在 <https://ssl.scandit.com> 生成密钥（尚无账号可前往 <https://ssl.scandit.com/dashboard/sign-up?p=test> 注册）并将其粘贴进来。

**随后将密钥写入代码**：用 `get_license_key` 返回的密钥，或用户粘贴/提供的密钥，替换许可证密钥调用中的占位符——聊天中依然只展示脱敏预览。不要在项目目录、文件或环境变量中自行搜索密钥。

## 参考资料

根据用户的问题引导其访问合适的资源：

| 主题 | 资源 |
|---|---|
| 快速入门 | [简介](https://docs.scandit.com/sdks/kmp/barcode-selection/intro/) · [快速入门](https://docs.scandit.com/sdks/kmp/barcode-selection/get-started/) · [`references/integration.md`](references/integration.md) |
| Compose Multiplatform | [核心概念](https://docs.scandit.com/sdks/kmp/core-concepts/) |
| 核心概念（上下文、相机、视图） | [核心概念](https://docs.scandit.com/sdks/kmp/core-concepts/) |
