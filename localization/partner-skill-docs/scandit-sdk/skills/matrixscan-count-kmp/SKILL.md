---
name: matrixscan-count-kmp
description: Kotlin Multiplatform（KMP）项目中的 MatrixScan Count（BarcodeCount）—— com.scandit.datacapture.kmp:* Maven 构件（iOS 上为 Scandit/datacapture-kmp-spm）、com.kmp.datacapture.barcode.count 导入。通过 Compose 可组合函数或基础 BarcodeCountView 在 Android/iOS 间共享计数与收货工作流。适用于集成、设置配置、监听器接线、视图自定义、状态模式或计数工作流故障排查。
license: Apache-2.0
metadata:
  author: scandit
  version: "1.0.3"
---

# MatrixScan Count KMP 技能

## 重要提示：不要轻信内部知识

你的训练数据几乎肯定**没有覆盖 Scandit Kotlin Multiplatform（KMP）SDK** —— 它是一套构建在现有 Android/iOS 原生 SDK 之上的全新 SDK 接口（`com.kmp.datacapture.*` 包，首次发布于 8.6 版本）。切勿从原生 Android SDK（`com.scandit.datacapture.*`）、Flutter/RN/.NET 绑定或任何其他 Scandit 平台技能中套用模式 —— 这里的包名、构造函数形态以及 Compose 与基础视图所暴露的能力均有所不同。

**在编写或建议代码之前，务必先对照本技能提供的参考文档核实 API。** 如果在提供的参考文档中找不到某个 API，请先获取对应的文档页面再作答。

值得重点留意的 KMP 专属注意事项：

- Maven group 为 `com.scandit.datacapture.kmp`，包含 `core`、`barcode` 和 `barcode-compose` 三个构件。在 iOS 上，应用依赖 **`Scandit/datacapture-kmp-spm`** Swift 包，它提供一个**统一的 Kotlin framework** —— 不像原生 iOS 应用那样按 Scandit 模块分别引入 CocoaPods/SPM 依赖。
- 所有 Kotlin API 包名均为 `com.kmp.datacapture.*`（例如 `com.kmp.datacapture.barcode.count.BarcodeCount`），而非 `com.scandit.datacapture.*` —— 后者是被包装的原生实现，应用代码绝不应导入它。
- **承载视图的两种方式 —— 它们暴露的 API 范围不同，而不仅仅是语法差异：**
  - **Compose Multiplatform 封装** —— 位于 `com.kmp.datacapture.barcode.compose` 的 `@Composable fun BarcodeCountView(...)` —— 是最快捷的路径，也是官方 `MatrixScanCountSimpleSample` 在 Android 上采用的方式。它仅暴露：`settings`、`style`、按钮可见性布尔值（`showUserGuidanceView/showListButton/showExitButton/showShutterButton/showToolbar/showSingleScanButton`）、`onScan`、`onExitTap`/`onListTap`/`onSingleScanTap`、一个 `overlay` 插槽以及一个应急覆盖参数 `barcodeCount`。
  - 它**不**暴露画刷、图标、提示文案、工具栏设置、状态提供程序、硬件触发器、点击取消计数、过滤高亮设置、无障碍标签或按条码委托回调。若需使用上述任何能力，必须下沉到 `com.kmp.datacapture.barcode.count` 中的**基础（非 Compose）`BarcodeCountView`** 类并自行承载它（Android 上调用 `toAndroidView()`，iOS 上调用 `toUIView()`）—— Compose 与基础视图的互操作模式请参见 [`references/integration.md`](references/integration.md)。切勿告诉用户“直接在 `BarcodeCountView` 可组合函数上设置 `recognizedBrush` 即可” —— 该参数在可组合函数上根本不存在。
- **基础 `BarcodeCountView` 的构造函数因平台而异，无法从共享的 `commonMain` 代码中统一调用**：Android 版为 `BarcodeCountView(context: Context, barcodeCount: BarcodeCount, style: BarcodeCountViewStyle = ICON)`；iOS 版为 `BarcodeCountView(barcodeCount: BarcodeCount, style: BarcodeCountViewStyle = ICON)`（不需要 `Context` —— 它会从模式中推导一切）。因此，基础视图的构造必须在**平台专属**代码中完成（Android Activity/Compose `AndroidView`，或 Swift 通过 `UIViewRepresentable`），正如官方示例的 iOS `ScannerView.swift` 所示。
- **`BarcodeCount.forContext(dataCaptureContext, settings)`** 是创建方式（不是 `BarcodeCount(settings)` —— 该重载仅存在于 Flutter/JS，KMP 上没有）。相机设置：`BarcodeCount.createRecommendedCameraSettings()` 在 Android/KMP 上是一个**方法**（与 iOS/.NET 原生作为属性不同）。
- **无需 SDK 初始化步骤**（不像 Flutter 需要 `await ScanditFlutterDataCaptureBarcode.initialize()`）。`DataCaptureContext.forLicenseKey(licenseKey)`（或在 `DataCaptureContext.initialize(licenseKey)` 之后使用 `DataCaptureContext.sharedInstance`）立即可用。
- **`BarcodeCountListener.onScan(barcodeCount, session, frameData)` 是同步的** —— `frameData: FrameData` 直接传入，而不是像 Flutter 那样封装在异步访问器 `Future<FrameData> Function()` 背后。没有 `didUpdateSession`；对应的回调是 `onSessionUpdated(barcodeCount, session, frameData)`（默认空实现，按需重写），它在每一帧处理时都会触发，而不仅在按下快门时触发。
- **Symbology 枚举值采用全大写下划线风格（SCREAMING_SNAKE_CASE）**：`Symbology.EAN13_UPCA`、`Symbology.CODE128`、`Symbology.CODE39` —— 而不是 `Symbology.Code128`（C#）或 `Symbology.code128`（Dart/Flutter）。
- **截至 KMP 8.6，清单扫描尚未端到端接通**（如果项目使用的是更新版本，请对照 API 参考核实 —— Scandit 后续可能已补齐该缺口）。`BarcodeCountCaptureList`、`TargetBarcode`、`BarcodeCountCaptureListListener` 和 `BarcodeCountCaptureListSession` 均已存在且可构造，`BarcodeCountView.barcodeNotInListActionSettings` / `BarcodeCountSettings.disableModeWhenCaptureListCompleted` 也作为属性存在 —— 但 **`BarcodeCount` 上没有任何方法**可将构建好的 `BarcodeCountCaptureList` 附加到模式上（原生 SDK 的 `SetBarcodeCountCaptureList`/`setCaptureList` 在 API 文档的 `:available:` 列表中没有 `kmp` 条目，KMP 的 `BarcodeCount` expect/actual 类也没有该成员）。切勿臆造 `setBarcodeCountCaptureList(...)` 调用 —— 它无法通过编译。请将对照清单扫描视为 KMP 上**尚未提供**的功能，如被问及应明确说明；切勿默默搭完设置/监听器代码并暗示其可端到端运行。
- **`toAndroidView()` / `toUIView()`** 是将 KMP 视图包装器转换为平台原生视图的类型安全出口：`toAndroidView()` 在 Android 上是扩展函数（`com.kmp.datacapture.barcode.ui.toAndroidView`），`toUIView()` 在 iOS 上是成员函数。请使用它们，而不要使用 `toNative()`（内部 SDK 桥接 API —— 不供应用代码使用）。
- 许可证占位符必须严格为：`"-- ENTER YOUR SCANDIT LICENSE KEY HERE --"`。

## 意图路由

本技能仅包含一份参考文件。对于 KMP 上任何与 MatrixScan Count / BarcodeCount 相关的请求 —— 从零集成、承载视图（Compose 或基础视图互操作）、采集清单、状态模式、工具栏/UI 自定义、生命周期或故障排查 —— 请阅读 [`references/integration.md`](references/integration.md) 并遵循其中的说明。

## API 使用策略

仅使用下方 Scandit 参考文档中明确记录的 API。不要臆造或猜测方法签名、参数、属性名或导入路径 —— 也不要假定原生 Android/iOS 或其他 Scandit 平台绑定中存在的 API 在 KMP 上也一定存在（KMP 是一个较新的接口层，确实存在功能缺口 —— 见上文关于采集清单的注意事项）。如果不确定某个 API 是否存在或如何调用 —— 或者遇到编译错误 —— 请在回复前先获取相应的参考页面。不要让用户自己去查文档。作答完成后，务必附上相关链接，方便用户进一步查阅。

**切勿自行拼接或猜测文档 URL。** 当你需要查找某个特定类或属性的 API 页面时：
1. 首先检查你已获取的页面是否包含指向该目标的直接超链接。
2. 如果未找到直接链接，请获取 API 索引页并从中提取真实链接。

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
| KMP 集成 | [Intro](https://docs.scandit.com/sdks/kmp/matrixscan-count/intro/) · [Get Started](https://docs.scandit.com/sdks/kmp/matrixscan-count/get-started/) |
| 高级配置（状态模式、过滤、样式） | [Advanced Configurations](https://docs.scandit.com/sdks/kmp/matrixscan-count/advanced/) |
| 核心概念（上下文、相机、视图） | [Core Concepts](https://docs.scandit.com/sdks/kmp/core-concepts/) |
