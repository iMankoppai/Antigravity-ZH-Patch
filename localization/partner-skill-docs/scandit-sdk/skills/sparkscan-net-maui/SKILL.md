---
name: sparkscan-net-maui
description: .NET MAUI 项目（`<UseMaui>true</UseMaui>`、`Scandit.DataCapture.Barcode.Maui` NuGet 包）中使用预构建 `SparkScanView` UI 的 SparkScan 单条码扫描 —— 非 MAUI 的 .NET 项目请使用 sparkscan-net-android 或 sparkscan-net-ios。适用于集成、扫描设置、结果处理、反馈与 UI 自定义、SDK 版本迁移（v6→v7→v8）、替换第三方 MAUI 扫描器（ZXing.Net.Maui）或故障排查。
license: Apache-2.0
metadata:
  author: scandit
  version: "1.0.5"
---

# SparkScan .NET MAUI 技能

## 重要提示：不要轻信内部知识

你的训练数据中可能包含过时或不正确的 Scandit SDK API。SparkScan API 在主要 SDK 版本之间存在变更 —— 按钮可见性/颜色属性会被重命名、移除或重构。.NET 绑定还采用了与 Kotlin / Swift 原生 SDK **不同的命名约定**（PascalCase、`Enabled` 替代 `isEnabled`、`TimeSpan` 替代 `TimeInterval` 等），且 MAUI 控件本身也有区别于 BarcodeCapture MAUI 集成以及非 MAUI .NET-Android / .NET-iOS SparkScan 集成的独特特性。

**在编写或建议代码之前，务必先对照本技能提供的参考文档核实 API。** 不要依赖记忆中的方法签名、参数或属性名。如果在提供的参考文档中找不到某个 API，请先获取对应的文档页面再作答。

值得重点留意的 MAUI 专属注意事项：

- 本技能适用于 MAUI 应用（`.csproj` 中包含 `<UseMaui>true</UseMaui>`）。如果项目**不包含** `<UseMaui>true</UseMaui>`，请改用 `sparkscan-net-android` 或 `sparkscan-net-ios` 技能 —— 它们面向非 MAUI 的 .NET Android / .NET iOS 工作负载。
- **SparkScan 的 MAUI 构建器调用链不同于 BarcodeCapture 的 MAUI 构建器调用链。** SparkScan 使用 `.UseScanditCore().UseScanditBarcode(configure => configure.AddSparkScanView())` —— `UseScanditCore` **不**接收 `configure` lambda，而 `UseScanditBarcode` **必须**接收包含 `AddSparkScanView()` 的配置 lambda。这与 BarcodeCapture 构建器的形态**正好相反**（后者为 `.UseScanditCore(c => c.AddDataCaptureView()).UseScanditBarcode()`，即 Core 接收配置 lambda 而 Barcode 不接收）。切勿混用 —— 如果你在网上看到包含 `UseScanditCore(c => c.AddDataCaptureView()).UseScanditBarcode()` 的 BarcodeCapture MAUI 示例，该模式**仅适用于 BarcodeCapture**。对于 SparkScan，构建器调用行必须为 `.UseScanditCore().UseScanditBarcode(c => c.AddSparkScanView())`。如果同一应用中同时存在这两种模式，请交叉参考 BarcodeCapture MAUI 技能 —— 届时需要同时注册两者。
- **SparkScan 不需要 `AddDataCaptureView()`。** SparkScan 拥有自己预构建的 MAUI 处理程序（`<scandit:SparkScanView>`）—— 它不使用通用的 `<scandit:DataCaptureView>`。在仅使用 SparkScan 的项目中调用 `UseScanditCore(c => c.AddDataCaptureView())` 虽无害但多余；官方示例使用的是更简洁的 `UseScanditCore()`。
- **XAML 命名空间为 `clr-namespace:Scandit.DataCapture.Barcode.Spark.UI.Maui;assembly=ScanditBarcodeCaptureMaui`。** 注意：`assembly=ScanditBarcodeCaptureMaui`（程序集名中不含点号）—— NuGet 包名为 `Scandit.DataCapture.Barcode.Maui`，但其生成的程序集名称为 `ScanditBarcodeCaptureMaui`。直接复制包 ID 很容易写错。
- **`<scandit:SparkScanView>` 必须绑定三个可绑定属性：`DataCaptureContext`、`SparkScan`、`SparkScanViewSettings`。** 缺少其中任意一项都会导致预览黑屏且无法开始扫描。此外还提供用于 `ISparkScanFeedbackDelegate` 的可选 `Feedback` 可绑定属性。该 MAUI 控件是一个预构建的 `View`，**而非**通用的 `<scandit:DataCaptureView>` —— 使用 SparkScan 时无需额外配置相机预览、叠加层或上下文-视图接线。
- **SparkScan 控件的 MAUI 生命周期方法为 `OnAppearing()` / `OnDisappearing()` —— 调用在控件上，而不仅仅是页面上。** 请将页面的 `OnAppearing` / `OnDisappearing` 转发给 `this.SparkScanView.OnAppearing()` / `this.SparkScanView.OnDisappearing()`。这些是 SparkScan MAUI 控件的专属方法 —— 它们不存在于非 MAUI 的 dotnet.android / dotnet.ios 绑定中（后者分别使用 `OnPause`/`OnResume` 和 `PrepareScanning`/`StopScanning`）。
- **`SparkScan` 和 `SparkScanSettings` 使用普通的 `new` 构造函数，而非 `Create(...)` 工厂方法。** 这与其余 .NET API（`BarcodeCapture.Create(...)`、`BarcodeCaptureSettings.Create()`）有所不同。标准写法为 `var settings = new SparkScanSettings(); var sparkScan = new SparkScan(settings);` —— 编写 `SparkScan.Create(...)` 或 `SparkScanSettings.Create()` 会导致编译错误。`DataCaptureContext.ForLicenseKey(key)` 仍采用工厂形式（它位于 Core，而非 Spark）。
- .NET 的 `ISparkScanListener` **仅有两个**方法：`OnBarcodeScanned(SparkScan, SparkScanSession, IFrameData?)` 和 `OnSessionUpdated(SparkScan, SparkScanSession, IFrameData?)`。**不存在 `OnObservationStarted` / `OnObservationStopped` 方法**（不像 `IBarcodeCaptureListener` 那样）。
- 在地道 C# 代码中，优先使用**事件 API**（`sparkScan.BarcodeScanned += handler`）而非监听器接口。官方 MAUI SparkScan 示例在 ViewModel 上订阅了该事件。事件处理程序会接收包含 `Session`、`FrameData` 和 `SparkScan` 的 `SparkScanEventArgs`。
- 码制名称采用 C# PascalCase 命名：`Symbology.Ean13Upca`、`Symbology.Ean8`、`Symbology.Code128`、`Symbology.InterleavedTwoOfFive`、`Symbology.Qr`、`Symbology.DataMatrix`。
- 采集模式的启用属性为 `sparkScan.Enabled`（而非 `IsEnabled`）。
- `CodeDuplicateFilter`、`TriggerButtonCollapseTimeout`、`InactiveStateTimeout`、`SparkScanBarcodeErrorFeedback.resumeCapturingDelay` 类型均为 `TimeSpan` —— **而非** `TimeInterval`。`SparkScanSettings` **不**暴露 `CodeDuplicate.DefaultDuplicateFilter` / `ReportDataAndSymbologyOnlyOnce` 哨兵常量 —— 那些位于 `BarcodeCaptureSettings` 上。对于 SparkScan，直接设置 `TimeSpan` 即可。
- 反馈通过 `ISparkScanFeedbackDelegate.GetFeedbackForBarcode(Barcode)` 交付，并在页面后台代码中通过 `this.SparkScanView.Feedback = this`（其中 `this` 实现 `ISparkScanFeedbackDelegate`）赋值。委托返回 `null` 将回退至默认的成功反馈。
  - 成功反馈：`new SparkScanBarcodeSuccessFeedback()`（默认），或传入 `(Color)`、`(Color, Brush)` 或 `(Color, Brush, Feedback?)`。
  - 错误反馈：`new SparkScanBarcodeErrorFeedback(message: "...", resumeCapturingDelay: TimeSpan.FromSeconds(60))`。视图会显示错误消息，触发按钮进入错误状态，延迟结束后恢复扫描。
- `GetFeedbackForBarcode(Barcode)` 在**后台线程**上被调用。请一次性构建反馈对象（在页面构造函数或 `OnAppearing` 中）并返回缓存实例。
- `SparkScan.BarcodeScanned`（及 `ISparkScanListener.OnBarcodeScanned`）同样运行在**后台线程**上。UI 更新请通过 `MainThread.BeginInvokeOnMainThread(() => { … })` 调度。**不存在 `MainThread.StartTimer`** —— `StartTimer` 位于 `IDispatcher` 上（`Dispatcher.StartTimer(...)` / `Application.Current.Dispatcher.StartTimer(...)`）。
- **必须引入四个 NuGet 包：** `Scandit.DataCapture.Core`、`Scandit.DataCapture.Core.Maui`、`Scandit.DataCapture.Barcode`、`Scandit.DataCapture.Barcode.Maui`。四个包必须固定为**相同**版本号。请从 `https://www.nuget.org/packages/Scandit.DataCapture.Barcode.Maui/` 获取最新稳定版本号 —— 跳过 `-beta` / `-preview` / `-rc` 后缀。训练数据中的版本号已过时。
- **Android 的 `SupportedOSPlatformVersion` 必须 ≥ `24.0`** —— MAUI 模板默认值为 `21.0`，会因为 Scandit Android AAR 的 `minSdkVersion=24` 而构建失败。iOS 最低版本为 `15.0`（与 MAUI 模板默认值一致）。
- **`Platforms/iOS/Info.plist` 中的 iOS `NSCameraUsageDescription` 是必需的。** 缺少它会导致应用在首次访问相机时崩溃。Android 依赖 `Permissions.Camera`（构建时检测到请求该权限会自动添加清单条目），你也可以显式将 `<uses-permission android:name="android.permission.CAMERA" />` 添加到 `Platforms/Android/AndroidManifest.xml` 中。
- MAUI 示例**不**直接调用 `ScanditCaptureCore.Initialize()` / `ScanditBarcodeCapture.Initialize()` —— `UseScanditCore()` 和 `UseScanditBarcode(...)` 会在构建器链中代为调用。切勿在构建器之外再向 `MainApplication.cs` / `AppDelegate.cs` 添加单独的 `Initialize()` 调用 —— 这在 MAUI 中是多余的。
- **MAUI 单文件 `Platforms/Android/MainApplication.cs` 和 `Platforms/iOS/AppDelegate.cs` 只是调用 `MauiProgram.CreateMauiApp()` 的标准 MAUI 垫片。** 切勿重写它们的 `OnCreate` / `FinishedLaunching` 来执行手动 Scandit 初始化 —— 那是非 MAUI 的模式。
- `SparkScanScanningModeDefault` 和 `SparkScanScanningModeTarget` 均通过 `new` 构造，且都接收 `(SparkScanScanningBehavior, SparkScanPreviewBehavior)`。没有无参构造函数。
- 视图状态通过 `SparkScanView.ViewStateChanged`（`EventHandler<SparkScanViewStateEventArgs>` 事件）暴露 —— 请使用 `BarcodeCountButtonTapped`、`BarcodeFindButtonTapped`、`LabelCaptureButtonTapped` 和 `ViewStateChanged` 事件。
- 硬件触发器：`SparkScanViewSettings.HardwareTriggerEnabled` 在 MAUI 中跨平台可用，但仅在 Android 上生效。`HardwareTriggerKeyCode` 在 .NET 绑定中**仅限 Android** —— 它被包裹在 `#if __ANDROID__` 中，对跨平台 MAUI 代码不可见。在跨平台代码中，只需设置 `HardwareTriggerEnabled` 并依赖默认键码即可。

## 意图路由

根据用户的请求，在回复之前先加载对应的参考文件：

- **从零开始集成 SparkScan、配置设置、自定义反馈、自定义 SparkScanView 外观、处理扫描结果、MVVM 接线或在扫描后执行异步操作**（例如“在我的 MAUI 应用中添加 SparkScan”、“在 MAUI 中配置条码扫描”、“如何在 net-maui 中使用 SparkScan”、“用错误反馈拒收条码”、“隐藏闪光灯按钮”、“扫描时显示自定义提示条”、“使用目标模式”、“将 SparkScan 绑定到我的 ViewModel”）→ 阅读 [references/integration.md](references/integration.md) 并遵循其中的说明。
- **迁移或升级现有的 SparkScan MAUI 集成**（例如“从 v6 升级到 v7”、“迁移我的 MAUI SparkScan”、“将 Scandit .NET SDK 升级到 v8”、“SDK 版本间有哪些变更”）→ 阅读 [references/migration.md](references/migration.md) 并遵循其中的说明。
- **在 MAUI 中用 SparkScan 替换第三方条码扫描器**（例如“用 SparkScan 替换我的 ZXing.Net.Maui 扫描器”、“从 BarcodeScanning.Native.Maui 迁移到 Scandit”、“在 MAUI 中从 [library] 切换到 SparkScan”）→ 阅读 [references/third-party-migration.md](references/third-party-migration.md) 并遵循其中的说明。

## API 使用策略

仅使用下方 Scandit 参考文档中明确记录的 API。不要臆造或猜测方法签名、参数或属性名。如果不确定某个 API 是否存在或如何调用 —— 或者遇到编译错误 —— 请在回复前先获取相应的参考页面。不要让用户自己去查文档。作答完成后，务必附上相关链接，方便用户进一步查阅。

**切勿自行拼接或猜测文档 URL。** 当你需要查找某个特定类或属性的 API 页面时：
1. 首先检查你已获取的页面是否包含指向该目标的直接超链接 —— 主题页面通常会直接链接到相关的 API 符号。在获取页面的提示中，务必同时请求正文内容和链接。
2. 如果未找到直接链接，请获取 API 索引页（参见下表中的两个 TFM 对应的**完整 API 参考**），从中提取真实链接后再访问。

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
| 快速入门 | [Get Started (.NET MAUI)](https://docs.scandit.com/sdks/net/maui/sparkscan/get-started/) |
| 高级主题（自定义反馈、扫描模式、UI 自定义、提示消息） | [Advanced Configurations (.NET Android)](https://docs.scandit.com/sdks/net/android/sparkscan/advanced/) · [(.NET iOS)](https://docs.scandit.com/sdks/net/ios/sparkscan/advanced/) —— MAUI 共享两个 TFM |
| 主要 SDK 版本间迁移 | Android：[6 → 7](https://docs.scandit.com/sdks/net/android/migrate-6-to-7/) · [7 → 8](https://docs.scandit.com/sdks/net/android/migrate-7-to-8/) · iOS：[6 → 7](https://docs.scandit.com/sdks/net/ios/migrate-6-to-7/) · [7 → 8](https://docs.scandit.com/sdks/net/ios/migrate-7-to-8/) |
| 完整 API 参考 | [SparkScan API (.NET Android)](https://docs.scandit.com/data-capture-sdk/dotnet.android/barcode-capture/api.html) · [SparkScan API (.NET iOS)](https://docs.scandit.com/data-capture-sdk/dotnet.ios/barcode-capture/api.html) |

> MAUI 继承了各 TFM 专属的 .NET API。文档中没有单独的 “dotnet.maui” 过滤项 —— 请根据当前调试的目标框架选择 .NET Android 或 .NET iOS API 参考。MAUI 专属的 API 仅限于 XAML 控件、构建器扩展以及 `OnAppearing`/`OnDisappearing` 生命周期方法。

## 本技能涵盖的 API 范围

官方 RST 文档（`docs/source/barcode-capture/api/spark-scan*.rst` 和 `api/ui/spark-scan-*.rst`）中所有标注为 `:available: dotnet.android` 和/或 `:available: dotnet.ios` 的类，连同 MAUI 专属 API，均已在 [references/integration.md](references/integration.md) 中涵盖：

- **跨平台 Spark API**（与单平台 TFM 技能相同）：
  - `SparkScan` —— `new SparkScan()`、`new SparkScan(SparkScanSettings)`、`Enabled`、`ApplySettingsAsync`、`AddListener` / `RemoveListener`、事件 `BarcodeScanned` / `SessionUpdated`、`SparkScanLicenseInfo`、`Dispose`。
  - `SparkScanSettings` —— `new`、码制 API、`CodeDuplicateFilter`、`BatterySaving`、`ScanIntention`、属性包（property bag）。
  - `SparkScanSession` —— `NewlyRecognizedBarcode`、`FrameSequenceId`、`Reset()`。
  - `SparkScanEventArgs` —— `SparkScan`、`Session`、`FrameData`。
  - `ISparkScanListener` —— `OnBarcodeScanned`、`OnSessionUpdated`。
  - `SparkScanLicenseInfo` —— `LicensedSymbologies`。
  - 反馈：`SparkScanBarcodeFeedback`、`SparkScanBarcodeSuccessFeedback`、`SparkScanBarcodeErrorFeedback(message, resumeCapturingDelay, …)`、`ISparkScanFeedbackDelegate.GetFeedbackForBarcode(Barcode)`。
  - `SparkScanViewSettings` —— `TriggerButtonCollapseTimeout`、`DefaultScanningMode`、`DefaultTorchState`、`SoundEnabled`、`HapticEnabled`、`HoldToScanEnabled`、`HardwareTriggerEnabled`、`ZoomFactorOut`、`ZoomFactorIn`、`ToastSettings`、`VisualFeedbackEnabled`、`InactiveStateTimeout`、`DefaultCameraPosition`、`DefaultMiniPreviewSize`、`SmartSelectionCandidateBrush`。
  - `SparkScanToastSettings` —— `ToastEnabled`、`ToastBackgroundColor`、`ToastTextColor`，以及提示消息字符串。
  - `SparkScanViewState` 枚举、`SparkScanViewEventArgs`、`SparkScanViewStateEventArgs`。
  - `SparkScanMiniPreviewSize`、`SparkScanPreviewBehavior`、`SparkScanScanningBehavior` 枚举。
  - `ISparkScanScanningMode`、`SparkScanScanningModeDefault`、`SparkScanScanningModeTarget`。

- **MAUI 专属 API**（程序集 `ScanditBarcodeCaptureMaui`）：
  - `Scandit.DataCapture.Barcode.Maui.MauiAppBuilderExtensions.UseScanditBarcode(this MauiAppBuilder, Action<ConfigureBarcode>)` —— 配置 lambda 暴露 `AddSparkScanView()`。
  - `Scandit.DataCapture.Core.Maui.MauiAppBuilderExtensions.UseScanditCore(this MauiAppBuilder)` —— 仅使用 SparkScan 的应用无需配置 lambda。
  - `Scandit.DataCapture.Barcode.Spark.UI.Maui.SparkScanView` —— MAUI `View` 控件，具有可绑定属性 `DataCaptureContext`、`SparkScan`、`SparkScanViewSettings`、`Feedback`，实例方法 `OnAppearing()`、`OnDisappearing()`、`StartScanning()`、`PauseScanning()`、`ShowToast(string)`，以及继承自底层 SparkScan 视图的完整跨平台按钮可见性/颜色/图标属性与事件。
