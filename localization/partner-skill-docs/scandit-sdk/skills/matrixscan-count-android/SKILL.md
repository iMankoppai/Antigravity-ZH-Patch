---
name: matrixscan-count-android
description: 原生 Android 项目（Kotlin/Java、`com.scandit.datacapture:barcode`）中的 MatrixScan Count（BarcodeCount）—— 在 Activity 或 Fragment 中借助 BarcodeCountView UI 批量计数与收货条码，支持对照预期/收货清单扫描、聚类、状态模式以及显式管理的相机。适用于集成、设置与码制配置、结果处理、UI 自定义或计数工作流故障排查。
license: Apache-2.0
metadata:
  author: scandit
  version: "0.1.3"
---

# MatrixScan Count Android 技能

## 重要提示：不要轻信内部知识

你的训练数据中可能包含过时或不正确的 Scandit SDK API。MatrixScan Count API 在不同 SDK 版本间历经演进 —— 类、属性和工厂方法可能已重命名或重构，且 Android API 在具体细节上与 iOS 存在差异（工厂方法、监听器名称、视图构造方式）。

**在编写或建议代码之前，务必先对照本技能提供的参考文档核实 API。** 不要依赖记忆中的方法签名、参数或属性名。如果在提供的参考文档中找不到某个 API，请先获取对应的文档页面再作答。

最常见的错误是误以为视图拥有相机：在 MatrixScan Count 中，**`BarcodeCountView` 并不拥有或管理相机** —— 你必须显式创建并驱动相机（`Camera.getDefaultCamera(...)`、应用 `BarcodeCount.createRecommendedCameraSettings()`、调用 `dataCaptureContext.setFrameSource(...)`，并在 `onResume`/`onPause` 中切换相机状态）。详见 [references/integration.md](references/integration.md)（Camera 章节）。（这与 MatrixScan AR 中的 `BarcodeArView` 不同，后者*确实*在内部管理相机 —— 切勿把那个习惯带到这里。）

值得重点留意的 Android 专属注意事项：

- `BarcodeCount.forDataCaptureContext(dataCaptureContext, settings)` 是创建该模式的**静态工厂** —— **不是** `BarcodeCount(...)` 构造函数，也**不是** `forContext(...)`。
- `BarcodeCountView` 通过**静态工厂 `BarcodeCountView.newInstance(context, dataCaptureContext, barcodeCount)`** 创建 —— 而非构造函数。它还提供接收 `BarcodeCountViewStyle`（`ICON` / `DOT`）的重载以及接收 `DataCaptureView` 的重载。该视图**不会**自动添加到视图层级中 —— 请手动调用 `addView(...)`。
- 推荐的相机设置来自**静态方法** `BarcodeCount.createRecommendedCameraSettings()` —— 而非像 iOS 那样的 `recommendedCameraSettings` 属性。
- 收集扫描结果的回调是 `BarcodeCountListener.onScan(barcodeCount, session, data)`（`FrameData` 参数名为 `data`）。它在**内部识别线程**上被调用 —— 操作 UI 或应用状态之前，请通过 `runOnUiThread {}` 调度到主线程。`onSessionUpdated` / `onObservationStarted` / `onObservationStopped` 是可选的默认方法。
- 列表/退出/单次扫描按钮事件由 **`BarcodeCountViewUiListener`**（`barcodeCountView.uiListener`）派发；按条码画刷/图标以及条码点击回调则由**独立的 `BarcodeCountViewListener`**（`barcodeCountView.listener`）派发。优先使用 `onListButtonTapped(view, snapshot)` / `onExitButtonTapped(view, snapshot)` 重载 —— 其中 `snapshot` 是可空的 `BarcodeCountSessionSnapshot?`（其 `recognizedBarcodes` 等属性提供了点击时刻的计数结果；请使用 `snapshot?.…` 访问）。单参数 `(view)` 形式**已废弃**。
- 码制名称采用全大写加下划线：`Symbology.EAN13_UPCA`、`Symbology.QR`（而非 `QR_CODE`）、`Symbology.CODE128`。使用 `settings.setSymbologyEnabled(symbology, true)` 启用单个码制，或使用 `settings.enableSymbologies(set)` 启用一组码制。默认禁用所有码制。
- 高亮外观按样式进行自定义：在默认的 **Icon 样式**上自定义**图标**（`iconForRecognizedBarcode` 返回 `BarcodeCountIcon`，或调用 `setIconForRecognizedBarcode`）；在 **Dot 样式**上自定义 **`Brush`**（`recognizedBrush` / `brushForRecognizedBarcode`）。`Brush(fillColor, strokeColor, strokeWidth)` 接收 **Android 颜色整数值**和一个 `Float` 宽度。`BarcodeCountIcon` 包装了一个通过 `ScanditIconBuilder`（位于 `core.ui.icon`）构建的 `ScanditIcon`。
- 硬件触发器接收一个**键码**：`barcodeCountView.enableHardwareTrigger(keyCode)`（例如 `KeyEvent.KEYCODE_VOLUME_DOWN`）—— 而非布尔值。
- `BarcodeCountSettings.filterSettings` 是**只读的** —— 请就地修改返回的 `BarcodeFilterSettings`，不要赋值新的对象。
- `barcodeCount.beginClusterEditing()` 返回一个**可空的** `BarcodeClusterEditor?`。
- 按钮文案设置器是**方法，而非属性**：`barcodeCountView.setNextGroupButtonText("…")`、`setRedoButtonText("…")`、`setTextForClusteringGestureHint("…")`、`setTextForTapToUncountHint("…")` —— 请调用它们，而不是直接赋值。（布尔值/枚举如 `shouldShowTorchControl`、`groupScanningEnabled`、`expectedNumberOfBarcodesPerCluster` **才是** Kotlin 属性。）
- 状态模式通过 `BarcodeCountStatusItem.create(trackedBarcode, status)` 使用固定的 **`BarcodeCountStatus`** 枚举（`EXPIRED`、`FRAGILE`、`LOW_STOCK` 等）。
- 开始扫描前必须在运行时请求 `CAMERA` 权限；仅在清单中声明是不够的。SDK 要求 `minSdk` 为 24+。
- 请严格按照 [references/integration.md](references/integration.md) 中 **Package paths** 表里的准确包路径导入类 —— 有几个类很容易写错位置（`TrackedBarcode` 位于 `barcode.batch.data`，`BarcodeCountFeedback` 位于 `barcode.count.feedback`，`Feedback` 位于 `core.common.feedback`）。读取条码负载数据的方式为 `trackedBarcode.barcode.data` —— `TrackedBarcode` 本身没有 `data` 属性。

Android 上不支持**扫描预览**（即 iOS 的 `scanPreviewEnabled` 流程）—— `BarcodeCountSettings` 上不存在 `scanPreviewEnabled`；切勿臆造它，如被问及请明确说明。分组扫描、按条码高亮图标以及聚类预期数量状态均受支持并已收录在参考文档中。

## 适用范围

本技能聚焦于 **MatrixScan Count 计数工作流**：`DataCaptureContext`、`BarcodeCount` 模式、`BarcodeCountSettings`（码制、单码制微调、`expectsOnlyUniqueBarcodes`、聚类、过滤）、`BarcodeCountView`（支持 Icon / Dot 样式的内置 AR 计数 UI）、显式管理的相机帧源与生命周期、用于收集已扫条码的 `BarcodeCountListener`、列表 / 退出 / 单次扫描按钮回调（`BarcodeCountViewUiListener`）、反馈、控件可见性、自定义 AR 高亮（Icon 样式上的按条码**图标**或 Dot 样式上的**画刷**）、状态模式、聚类（含预期数量状态）、分组扫描，以及对照预期/收货清单扫描（`BarcodeCountCaptureList` + `TargetBarcode`）。

同时涵盖：**过滤**（仅统计场景中的部分条码）、**硬件触发器**，以及跨后台切换保留上一批次结果（`setAdditionalBarcodes`）—— 参见 `integration.md` 中的 Advanced configurations 章节。

超出范围：**料箱映射（tote mapping，MS Map）**未在本技能中涵盖，仅作指引提及。

## 意图路由

根据用户的请求，在回复之前先加载对应的参考文件：

- **搭建或调整 MatrixScan Count 计数流程**（例如“在我的应用中添加 MatrixScan Count”、“批量计数条码”、“点击列表按钮时保存已扫条码”、“静音提示音”、“使用 Dot 样式”、限制码制、显示/隐藏内置控件、过滤、硬件触发器）→ 阅读 [references/integration.md](references/integration.md) 并遵循其中的说明。如果项目中已经接入了 MatrixScan Count，请不要重新创建上下文、模式、视图、相机或生命周期 —— 先定位现有实现（搜索 `BarcodeCountView`，再搜索 `BarcodeCount`），仅修改用户要求的部分。
- **自定义 AR 高亮外观**（例如“更改高亮颜色”、“为每个条码使用自定义图标”、“根据条码数据着色”、“使用带自定义颜色的 Dot 样式”）→ 阅读 [references/highlights.md](references/highlights.md)。涵盖 Icon（默认）与 Dot 两种样式：在 Icon 样式下自定义**图标**（使用 `ScanditIconBuilder` 构建 `BarcodeCountIcon`，通过 `iconForRecognizedBarcode` / `setIconForRecognizedBarcode` 设置）；在 Dot 样式下自定义 **`Brush`**（`recognizedBrush`、`brushForRecognizedBarcode`、`setBrushForRecognizedBarcode`）。（响应点击事件位于 `integration.md`。）
- **对照已知预期条码清单进行扫描**（例如“对照货单 / 收货单扫描”、“核对扫描结果与预期清单”、“显示已找到数量的进度条”、“允许用户接受或拒收不在清单中的商品”）→ 阅读 [references/list-scanning.md](references/list-scanning.md)。涵盖 `BarcodeCountCaptureList.create` + `TargetBarcode.create`、`setBarcodeCountCaptureList`、`BarcodeCountCaptureListListener`（正确 / 错误 / 缺失 / 已接受 / 已拒收条码）、`disableModeWhenCaptureListCompleted`、进度条，以及未在清单中项的接受/拒收操作。
- **状态模式**（例如“为每个已计数条码标注状态”、“将商品标记为过期 / 低库存”、“为每个条码显示可供用户查看的状态图标”）→ 阅读 [references/status-mode.md](references/status-mode.md)。涵盖实现 `BarcodeCountStatusProvider` 并通过 `barcodeCountView.setStatusProvider(...)` 注册、`onStatusRequested(barcodes, callback)` 流程（基于 `BarcodeCountStatus` 枚举为每个条码构建 `BarcodeCountStatusItem`）、通过 `callback.onStatusReady(...)` 交付成功 / 错误 / 中止结果类型，以及 `shouldShowStatusModeButton` / `shouldShowStatusIconsOnScan`。
- **将条码分组为聚类**（例如“将多件装/托盘上的条码分组”、“启用聚类”、“允许用户手动分组已扫条码”、“标记数量不符的聚类”）→ 阅读 [references/clustering.md](references/clustering.md)。涵盖 `BarcodeCountSettings.clusteringMode`（`DISABLED` / `MANUAL` / `AUTO` / `AUTO_WITH_MANUAL_CORRECTION`）、预期数量检查（`expectedNumberOfBarcodesPerCluster` + `Cluster.expectationStatus` / `ClusterExpectationStatus`）、读取 `session.recognizedClusters`（`Cluster.barcodes`）、通过 `beginClusterEditing()` 进行编程编辑（`formCluster` / `dissolveCluster` / `endEditing`），以及 `brushForCluster` / `onClusterTapped` 监听器回调。
- **分组扫描**（例如“允许用户将计数拆分为多个组 / 按托盘分组”、“添加下一组 / 重做控件”、“启用分组扫描”）→ 阅读 [references/group-scanning.md](references/group-scanning.md)。涵盖 `BarcodeCountSettings.groupScanningEnabled`（添加“下一组 / 重做”控件）、结果仍通过常规 `BarcodeCountListener` 以扁平列表返回的事实（无分组结果回调），以及通过 `setNextGroupButtonText` / `setRedoButtonText` 自定义控件文案。

## API 使用策略

仅使用下方 Scandit 参考文档中明确记录的 API。不要臆造或猜测方法签名、参数或属性名。如果不确定某个 API 是否存在或如何调用 —— 或者遇到编译错误 —— 请在回复前先获取相应的参考页面。不要让用户自己去查文档。作答完成后，务必附上相关链接，方便用户进一步查阅。

**切勿自行拼接或猜测文档 URL。** 当你需要查找某个特定类或属性的 API 页面时：
1. 首先检查你已获取的页面是否包含指向该目标的直接超链接 —— 主题页面通常会直接链接到相关的 API 符号。在获取页面的提示中，务必同时请求正文内容和链接。
2. 如果未找到直接链接，请获取 API 索引页（参见下表中的**完整 API 参考**），从中提取真实链接后再访问。

URL 结构可能有所不同（例如包含 `api/ui/` 子目录），盲目猜测会导致 404 错误。

## 许可证密钥

扫描功能需要 Scandit 许可证密钥。对于本技能，许可证产品为 `native`，许可证平台为 `android`。

请按以下顺序操作 —— 切勿因为 MCP 而阻塞用户：

1. **已连接 Scandit MCP 服务器** —— 调用 `ensure_scanner_setup`，传入产品 `native`、平台 `android`、`app_identifier`（应用的 bundle ID 或 application ID；对于 Web 则是其生产环境域名，切勿使用 `localhost`）以及 `env_var` 为 `SCANDIT_LICENSE_KEY`。不要执行它返回的命令。然后，使用该结果中或来自 `list_license_keys` 的密钥 ID 调用 `get_license_key`；如果 `list_license_keys` 显示该密钥并非试用密钥，请先征得用户同意再获取。在对话中最多只展示脱敏后的预览；切勿打印完整密钥。
2. **未连接该服务器** —— 向用户提示一次，告知他们可以在自己的 MCP 客户端中连接远程 Scandit MCP 服务器 `https://ssl.scandit.com/mcp`，然后从第 1 步继续。不要自行修改 MCP 客户端配置。

   由于身份验证基于浏览器，因此**不支持无头环境或 CI 环境**。该服务器仅签发**试用**密钥；绝不会创建、吊销或修改生产许可证。
3. **用户拒绝，或没有 MCP 客户端** —— 用户可自行前往 <https://ssl.scandit.com> 生成密钥（若尚无账号，可访问 <https://ssl.scandit.com/dashboard/sign-up?p=test>），然后将其粘贴进来。

**随后将密钥写入代码**：将 `get_license_key` 返回的密钥，或用户粘贴/提供的密钥写入许可证密钥调用处以替换占位符 —— 在对话中仍仅展示脱敏预览。不要在项目、项目文件或环境变量中搜索密钥。

## 参考资源

使用此表根据具体问题选择要获取的页面，并在回复中附上链接，方便用户进一步查阅。

| 主题 | 资源 |
|---|---|
| 快速入门 | [Get Started (Android)](https://docs.scandit.com/sdks/android/matrixscan-count/get-started/) · [Sample](https://github.com/Scandit/datacapture-android-samples/tree/master/03_Advanced_Batch_Scanning_Samples/02_Counting_and_Receiving/MatrixScanCountSimpleSample) |
| 高级配置（采集清单、状态模式、画刷、过滤、聚类） | [Advanced Configurations](https://docs.scandit.com/sdks/android/matrixscan-count/advanced/) |
| 概览 | [MatrixScan Count Intro](https://docs.scandit.com/sdks/android/matrixscan-count/intro/) |
| 完整 API 参考 | [Barcode (MatrixScan Count) API](https://docs.scandit.com/data-capture-sdk/android/barcode-capture/api.html) |
