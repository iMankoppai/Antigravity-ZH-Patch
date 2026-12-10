---
name: sparkscan-kmp
description: 使用 Scandit 的 KMP SDK（`com.kmp.datacapture.*` 导入）在 Kotlin Multiplatform（KMP）和 Compose Multiplatform 项目中实现带预构建扫描 UI 的 SparkScan 单条码扫描。适用于集成、扫描设置、结果处理、反馈与 UI 自定义、在共享代码中嵌入 `SparkScanView` 或故障排查。
license: Apache-2.0
metadata:
  author: scandit
  version: "1.0.3"
---

# SparkScan KMP 技能

## 重要提示：不要轻信内部知识

Scandit 的 Kotlin Multiplatform（KMP）SDK 是全新发布的，自 8.6 版本起推出。你的训练数据几乎肯定早于它发布的时间，且对其 API **毫无**可靠了解 —— 切勿拿你熟悉的 Android 原生或 iOS 原生 SparkScan SDK 去套用模式。KMP API 的包名为 `com.kmp.datacapture.*`（`com.scandit.datacapture.kmp` 仅仅是 **Maven group id**，绝不是 Kotlin 导入路径），其形态在若干关键点上与两个原生 SDK 均存在差异（见下文）。

**在编写或建议代码之前，务必先对照本技能提供的参考文档核实 API。** 不要依赖记忆中来自其他任何 Scandit 平台的方法签名、参数或属性名。如果在提供的参考文档中找不到某个 API，请先获取对应的文档页面再作答。

值得重点留意的 KMP 专属注意事项：

- 导入根路径为 `com.kmp.datacapture.*` —— 例如 `com.kmp.datacapture.barcode.spark.SparkScan`、`com.kmp.datacapture.core.capture.DataCaptureContext`。切勿在 KMP 代码中编写 `com.scandit.datacapture.*`。
- **`SparkScan(settings)` 是普通构造函数** —— 不同于其他 KMP 模式（例如 `BarcodeCapture.forContext(...)`、`BarcodeAr.forContext(...)`），SparkScan 没有 `forContext`/工厂函数。`SparkScan` 会像原生 SDK 一样隐式绑定到共享的 `DataCaptureContext`。
- `SparkScanSettings` 和 `SparkScanViewSettings` **没有公共构造函数** —— 请使用工厂方法 `SparkScanSettings.sparkScanSettings()`（或 `capturePresets` 重载）和 `SparkScanViewSettings.sparkScanViewSettings()`。编写 `SparkScanSettings()` 会导致编译错误。
- `SparkScanView` 的**构造签名因平台而异**：Android 的构造函数为 `SparkScanView(context: android.content.Context, dataCaptureContext: DataCaptureContext, sparkScan: SparkScan, settings: SparkScanViewSettings)`；iOS 的构造函数为 `SparkScanView(dataCaptureContext: DataCaptureContext, sparkScan: SparkScan, settings: SparkScanViewSettings)` —— **iOS 上没有 `Context` 参数**。共享的 `commonMain` 代码无法直接构造 `SparkScanView`；应由各平台宿主构造后再传递给共享代码（例如页面模型），以接入反馈委托与生命周期。
- 嵌入原生视图：Android 使用 `view.toAndroidView(): View`（导入 `com.kmp.datacapture.barcode.ui.toAndroidView`）放入 Compose `AndroidView` 工厂或普通 `ViewGroup` 中；iOS 使用 `view.toUIView(): UIView` 放入 `UIViewRepresentable` 中。它们是*唯一*受支持的桥接方法 —— 切勿在应用代码中调用 `toNative()`（它之所以公开仅因为 Kotlin 的 `internal` 无法跨越 KMP SDK 的多模块边界）。
- `SparkScanListener` 恰好需要实现两个方法：`onBarcodeScanned(sparkScan, session, frameData)` 和 `onSessionUpdated(sparkScan, session, frameData)` —— 二者均为必填（没有默认实现），且在 KMP 上 `frameData: FrameData` 是**非空的**（原生 Android 的 `data: FrameData?` 是可空的）。请从 `session.newlyRecognizedBarcode` 读取已扫描条码。
- `SparkScanFeedbackDelegate.getFeedbackForBarcode(barcode)` 返回 `SparkScanBarcodeFeedback?`。使用 `SparkScanBarcodeSuccessFeedback(...)` / `SparkScanBarcodeErrorFeedback(errorMessage, resumeCapturingDelay, ...)` 构建成功/错误反馈 —— 错误构造函数的消息参数名为 **`errorMessage`**（而非 `message`），且 `resumeCapturingDelay` 是以**毫秒为单位的普通 `Long`**（既不是 Android 原生的 `TimeInterval`，也不是 .NET 的 `TimeSpan`）。`feedbackDelegate` 是平台 `SparkScanView` 实例上的属性，而非 `SparkScanSettings` 上的属性。
- **KMP 上没有 `SparkScanScanningMode.Target`。** 原生 Android 中组合式的 “Target scanning mode” 类未被绑定。取而代之的是，`SparkScanViewSettings` 暴露了两个独立属性：`scanningBehavior: SparkScanScanningBehavior`（`SINGLE` / `CONTINUOUS`）和 `previewBehavior: SparkScanPreviewBehavior`（`DEFAULT` / `PERSISTENT`）。相应地，`SparkScanViewUiListener` 也没有 `onScanningModeChange` 回调 —— 切勿臆造。
- UI 外观开关（`triggerButtonVisible`、`torchControlVisible`、`toolbarBackgroundColor`、`triggerButtonCollapsedColor` 等）是已构造的 **`SparkScanView` 实例本身**上的 `var` 属性，而非 `SparkScanViewSettings` 上的属性 —— `SparkScanViewSettings` 仅配置构造时的行为（缩放、超时、声音/触觉、硬件触发器、提示条、迷你预览尺寸、相机位置、潜望镜模式、扫描/预览行为）。由于 Compose Multiplatform 的 `SparkScanView` 可组合函数自行负责视图构造，它直接将这些视图级开关作为参数暴露出来。
- 实现 `SparkScanListener` 的响应式替代方案：`sparkScan.recognizedBarcodes: Flow<Barcode>` 和 `sparkScan.sessionUpdates: Flow<SparkScanSession>`（位于同一 `com.kmp.datacapture.barcode.spark` 包）。收集任一 Flow 会注册一个监听器，取消收集则会移除它。每个收集器都会获得一个独立的监听器 —— 如果多个协程需要同一个数据流，请使用 `.shareIn(scope, SharingStarted.WhileSubscribed())` 共享单一上游监听器。
- Compose Multiplatform：`@Composable fun SparkScanView(...)`（来自 `barcode-compose` 模块）在进入组合时的最后一步自动开始扫描，并在销毁时停止扫描 —— 使用该可组合函数时，**切勿手动添加 `onResume()`/`onPause()`/`startScanning()`/`stopScanning()` 调用**；它会自动管理完整生命周期。请使用 `rememberSparkScan(context, settings)` 构建模式（`context` 默认为 `DataCaptureContext.sharedInstance`）。
- 不使用 Compose 可组合函数（即手动 `SparkScanView` 模式）时的销毁清理：在页面/模型销毁时按顺序执行 `sparkScan.removeListener(this)`，再执行 `dataCaptureContext.removeMode(sparkScan)`。这与标准示例的 `dispose()` 完全一致；不存在单独的 `onDestroy()`。
- 许可证密钥占位符必须严格为 `-- ENTER YOUR SCANDIT LICENSE KEY HERE --`（与标准示例一致）。请使用这一精确字符串，不要换成其他占位符。
- 在 iOS 上，分发通过 Swift Package Manager（`Scandit/datacapture-kmp-spm`，一个伞形 XCFramework）完成 —— 应用只需从该包中链接**一个** Kotlin framework 产品；请选择捆绑了 barcode 模块（SparkScan 所需）的变体。原生 Scandit XCFramework（core、barcode）会通过传递依赖自动解析 —— 切勿将其作为单独的 SPM 依赖重复添加。
- 在 Android 上开始扫描前必须在运行时请求 `CAMERA` 权限（仅在清单中声明是不够的）。在 iOS 上，`Info.plist` 中的 `NSCameraUsageDescription` 会在首次使用相机时自动触发系统权限提示。

## 意图路由

根据用户的请求，在回复之前先加载对应的参考文件：

- **从零开始集成 SparkScan、配置码制、自定义反馈、处理扫描结果、接线 Compose Multiplatform 视图、自定义 SparkScan UI 或销毁集成**（例如“在我的 KMP 应用中添加 SparkScan”、“在共享模块中配置条码扫描”、“如何在 Compose Multiplatform 中使用 SparkScan”、“拒收条码并显示错误”、“启用连续扫描”、“隐藏触发按钮”）→ 阅读 [`references/integration.md`](references/integration.md) 并遵循其中的说明。

## API 使用策略

仅使用下方 Scandit 参考文档中明确记录的 API。不要臆造或猜测方法签名、参数或属性名 —— 绝不要在未核实 KMP 是否同样适用的情况下直接照搬 Android 原生或 iOS 原生 SDK 的签名。如果不确定某个 API 是否存在或如何调用 —— 或者遇到编译错误 —— 请在回复前先获取相应的参考页面。不要让用户自己去查文档。作答完成后，务必附上相关链接，方便用户进一步查阅。

**切勿自行拼接或猜测文档 URL。** 当你需要查找某个特定类或属性的 API 页面时：
1. 首先检查你已获取的页面（例如高级配置页面）是否包含指向该目标的直接超链接 —— 主题页面通常会直接链接到相关的 API 符号。在获取页面的提示中，务必同时请求正文内容和链接。
2. 如果未找到直接链接，请获取 API 索引页（参见下表中的**完整 API 参考**），从中提取真实链接后再访问。

URL 结构可能有所不同（例如包含 `api/ui/` 子目录），盲目猜测会导致 404 错误。

## 许可证密钥

扫描功能需要 Scandit 许可证密钥。对于本技能，许可证产品为 `native`，许可证平台为 `ios` 和 `android`。

请按以下顺序操作 —— 切勿因为 MCP 而阻塞用户：

1. **已连接 Scandit MCP 服务器** —— 调用 `ensure_scanner_setup`，传入产品 `native`、平台 `ios` 和 `android`、`app_identifier`（应用的 bundle ID 或 application ID；对于 Web 则是其生产环境域名，切勿使用 `localhost`）以及 `env_var` 为 `SCANDIT_LICENSE_KEY`。不要执行它返回的命令。然后，使用该结果中或来自 `list_license_keys` 的密钥 ID 调用 `get_license_key`；如果 `list_license_keys` 显示该密钥并非试用密钥，请先征得用户同意再获取。在对话中最多只展示脱敏后的预览；切勿打印完整密钥。
2. **未连接该服务器** —— 向用户提示一次，告知他们可以在自己的 MCP 客户端中连接远程 Scandit MCP 服务器 `https://ssl.scandit.com/mcp`，然后从第 1 步继续。不要自行修改 MCP 客户端配置。

   由于身份验证基于浏览器，因此**不支持无头环境或 CI 环境**。该服务器仅签发**试用**密钥；绝不会创建、吊销或修改生产许可证。
3. **用户拒绝，或没有 MCP 客户端** —— 用户可自行前往 <https://ssl.scandit.com> 生成密钥（若尚无账号，可访问 <https://ssl.scandit.com/dashboard/sign-up?p=test>），然后将其粘贴进来。

**随后将密钥写入代码**：将 `get_license_key` 返回的密钥，或用户粘贴/提供的密钥写入许可证密钥调用处以替换占位符 —— 在对话中仍仅展示脱敏预览。不要在项目、项目文件或环境变量中搜索密钥。

## 参考资源

根据用户的问题引导至对应的资源：

| 主题 | 资源 |
|---|---|
| 快速入门 | [Intro](https://docs.scandit.com/sdks/kmp/sparkscan/intro/) · [Get Started](https://docs.scandit.com/sdks/kmp/sparkscan/get-started/) |
| 高级主题（自定义反馈、扫描行为、UI 自定义） | [`references/integration.md`](references/integration.md) |
| Compose Multiplatform | [Core Concepts](https://docs.scandit.com/sdks/kmp/core-concepts/) |
| 核心概念（上下文、相机、视图） | [Core Concepts](https://docs.scandit.com/sdks/kmp/core-concepts/) |
