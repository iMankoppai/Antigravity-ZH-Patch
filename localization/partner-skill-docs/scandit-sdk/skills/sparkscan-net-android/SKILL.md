---
name: sparkscan-net-android
description: .NET for Android 项目（`net*-android` 目标框架、`Scandit.DataCapture.Barcode` NuGet 包，非 MAUI —— MAUI 应用请使用 sparkscan-net-maui）中使用预构建 `SparkScanView` UI 的 SparkScan 单条码扫描。适用于集成、扫描设置、结果处理、反馈自定义、生命周期接线、SDK 版本迁移（v6→v7→v8）、替换第三方扫描器（ZXing.Net）或故障排查。
license: Apache-2.0
metadata:
  author: scandit
  version: "1.0.4"
---

# SparkScan .NET for Android 技能

## 重要提示：不要轻信内部知识

你的训练数据中可能包含过时或不正确的 Scandit SDK API。SparkScan API 在主要 SDK 版本之间存在变更 —— 按钮可见性/颜色属性会被重命名、移除或重构。.NET 绑定还采用了与 Kotlin/Java 原生 SDK **不同的命名约定**（PascalCase、`Enabled` 替代 `isEnabled`、`TimeSpan` 替代 `TimeInterval` 等），且少数命名选择也与其余 .NET API 有所区别。

**在编写或建议代码之前，务必先对照本技能提供的参考文档核实 API。** 不要依赖记忆中的方法签名、参数或属性名。如果在提供的参考文档中找不到某个 API，请先获取对应的文档页面再作答。

值得重点留意的 .NET for Android 专属注意事项：

- 本技能面向**非 MAUI** 的 .NET for Android 工作负载（项目中为 `<TargetFramework>net10.0-android</TargetFramework>`，不包含 `<UseMaui>` 标志）。对于 MAUI 应用，请改用 `sparkscan-net-maui` 技能。
- **`SparkScan` 和 `SparkScanSettings` 使用普通的 `new` 构造函数，而非 `Create(...)` 工厂方法。** 这与其余 .NET API（`BarcodeCapture.Create(...)`、`BarcodeCaptureSettings.Create()`、`DataCaptureView.Create(...)`）有所不同。标准写法为 `var settings = new SparkScanSettings(); var sparkScan = new SparkScan(settings);` —— 编写 `SparkScan.Create(...)` 或 `SparkScanSettings.Create()` 会导致编译错误。`DataCaptureContext.ForLicenseKey(key)` 仍采用工厂形式（它位于 Core，而非 Spark）。
- **`SparkScanView.Create(parent, context, sparkScan, settings)` 是一个工厂方法**（与 `SparkScan` 本身不同）。`parent` 参数必须是 `SparkScanCoordinatorLayout` 才能确保各元素正确定位 —— 虽然绑定层支持传入任意 `ViewGroup`，但官方示例使用 `SparkScanCoordinatorLayout`，你也应如此。
- **`SparkScanCoordinatorLayout` 在 XML 中声明，而非 C# 中。** 它位于 `Scandit.DataCapture.Barcode.Spark.UI.Platform.Android`，在 Activity 布局中以 `<com.scandit.datacapture.barcode.spark.ui.SparkScanCoordinatorLayout … />` 引用，并通过 `FindViewById<SparkScanCoordinatorLayout>(Resource.Id.spark_scan_coordinator)` 获取。
- 视图上的生命周期方法为 `sparkScanView.OnPause()` / `sparkScanView.OnResume()` —— 它们**并非** Activity 的 `OnPause`/`OnResume`。请将 Activity 的调用转发给它们：`protected override void OnPause() { base.OnPause(); this.sparkScanView.OnPause(); }`。
- .NET 的 `ISparkScanListener` **仅有两个**方法：`OnBarcodeScanned(SparkScan, SparkScanSession, IFrameData?)` 和 `OnSessionUpdated(SparkScan, SparkScanSession, IFrameData?)`。**不存在 `OnObservationStarted` / `OnObservationStopped` 方法**（不像 `IBarcodeCaptureListener` 那样）。接口中根本未声明它们，尝试实现它们会引发接口成员不匹配问题。
- 在地道 C# 代码中，优先使用**事件 API**（`sparkScan.BarcodeScanned += handler`）而非监听器接口 —— 官方 .NET Android SparkScan 示例即采用该方式。事件处理程序会接收包含 `Session`、`FrameData` 和 `SparkScan` 的 `SparkScanEventArgs`。
- 码制名称采用 C# PascalCase 命名：`Symbology.Ean13Upca`、`Symbology.Ean8`、`Symbology.Code128`、`Symbology.InterleavedTwoOfFive`、`Symbology.Qr`、`Symbology.DataMatrix`。它们**不是** Kotlin 的下划线风格（`EAN13_UPCA`）。
- 采集模式的启用属性为 `sparkScan.Enabled`（而非 `IsEnabled`）。
- `CodeDuplicateFilter` 类型为 `TimeSpan` —— **而非** `TimeInterval`（那是 Kotlin/Java 类型）。请使用 `TimeSpan.FromMilliseconds(500)`、`TimeSpan.FromSeconds(2.5)` 或 `TimeSpan.Zero`。`SparkScanSettings` **不**暴露 `CodeDuplicate.DefaultDuplicateFilter` / `ReportDataAndSymbologyOnlyOnce` 哨兵常量 —— 那些位于 `BarcodeCaptureSettings` 上，而非 SparkScan 上。对于 SparkScan，直接设置 `TimeSpan` 即可。
- 反馈通过 `ISparkScanFeedbackDelegate.GetFeedbackForBarcode(Barcode)` 交付，并通过 `sparkScanView.Feedback = this`（或任何实现了 `ISparkScanFeedbackDelegate` 的对象）赋值。委托返回 `null` 将回退至默认的成功反馈。
  - 成功反馈：`new SparkScanBarcodeSuccessFeedback()`（默认），或向参数更多的构造函数传入 `Color` / `Brush` / 内部 `Feedback`。
  - 错误反馈：`new SparkScanBarcodeErrorFeedback(message: "...", resumeCapturingDelay: TimeSpan.FromSeconds(30))`。视图会显示错误消息，触发按钮进入错误状态，延迟结束后恢复扫描。
- `GetFeedbackForBarcode(Barcode)` 在**后台线程**上被调用。请提前（在 `OnCreate` 中）构建好反馈对象并直接返回 —— 不要在委托内部向 UI 线程调度。
- `SparkScan.BarcodeScanned`（及 `ISparkScanListener.OnBarcodeScanned`）同样运行在**后台线程**上。任何 UI 更新都必须通过 `RunOnUiThread(() => { … })` 调度。
- **SDK 8.0+ 需要显式初始化。** 创建 `Android.App.Application` 的子类，添加 `[Application]` 特性，并在运行任何 Scandit 代码之前，在 `OnCreate()` 中调用 `ScanditCaptureCore.Initialize()` 和 `ScanditBarcodeCapture.Initialize()`。如果不执行此操作，由于 SDK 的 DI 容器中没有注册项，首次调用 `new SparkScan(...)` / `SparkScanView.Create(...)` 时应用会在启动阶段崩溃。**6.x / 7.x 版本不需要此步骤。** 完整的 `MainApplication.cs` 模板请参见 [references/integration.md](references/integration.md)。
- 所需的 NuGet 包为 `Scandit.DataCapture.Core` 和 `Scandit.DataCapture.Barcode`。此处不需要单独的 `*.Maui` 包 —— 那些仅适用于 MAUI 项目。**不要根据训练数据猜测版本号** —— 在固定版本之前，先通过 `WebFetch` 从 `https://www.nuget.org/packages/Scandit.DataCapture.Barcode/` 获取最新稳定版。臆造不存在的版本号（例如在仅发布了 `8.4.0` 时填写 `8.13.0`）会导致 `dotnet restore` 失败并报错 `Unable to find package Scandit.DataCapture.Core with version (>= …)`。完整流程请参见 [references/integration.md](references/integration.md) 第 0 步。
- **Android 的 `SupportedOSPlatformVersion` 必须 ≥ `24`。** 请在 `.csproj` 中设置该值。低于此值会导致构建失败，报错 `uses-sdk:minSdkVersion 21 cannot be smaller than version 24 declared in library`。
- **不要在 `AndroidManifest.xml` 中为带有 `[Activity]` 特性的类声明 `<activity>` 元素。** `[Activity(MainLauncher = true, ...)]` 特性是 .NET for Android 中的标准注册机制 —— 构建过程会使用由 .NET 派生的 Java 类名将正确命名的条目合并到最终清单中。手动添加 `<activity android:name=".MainActivity">` 会基于 `<ApplicationId>` 解析，从而与生成的类名**不匹配**，导致启动时抛出 `ClassNotFoundException: Didn't find class ... .MainActivity`。只在清单中添加本技能明确要求的元素（`<uses-feature>`、`<uses-permission>`）—— Activity 交由特性处理。
- 运行时相机权限辅助类（`CameraPermissionActivity`）继承自 `AppCompatActivity`，因此 `.csproj` 中必须包含 `Xamarin.AndroidX.AppCompat`。固定版本时，请选择包含 Xamarin 补丁修订号在内的最高可用版本（例如 `1.7.0.5`，而非单纯的 `1.7.0`）—— `.X` 后缀代表 Xamarin 绑定级别的更新，包含关键的传递依赖修复。
- **Activity 必须使用 `Theme.AppCompat` 或其派生主题。** 由于 Activity 继承自 `AppCompatActivity`，请在 `[Activity]` 特性上设置 `Theme = "@style/Theme.AppCompat.Light.NoActionBar"`（或在清单的 `<application>` 上设置 `android:theme=...`）。否则，`SetContentView` 会在启动时抛出 `IllegalStateException: You need to use a Theme.AppCompat theme (or descendant) with this activity`。`dotnet new android` 模板的默认主题**并非**基于 AppCompat，因此必须显式设置。
- 硬件触发器支持：`SparkScanView.HardwareTriggerSupported` 是一个**静态属性**（仅限 Android），在 Android API 28+ 上返回 `true`。通过 `viewSettings.HardwareTriggerEnabled = true` 启用硬件触发器；通过 `viewSettings.HardwareTriggerKeyCode`（同样仅限 Android，可空）设置自定义键码。
- `SparkScanScanningModeDefault` 和 `SparkScanScanningModeTarget` 均通过 `new` 构造，且都接收 `(SparkScanScanningBehavior, SparkScanPreviewBehavior)`。.NET 绑定中没有无参构造函数；Swift 的无参 `SparkScanScanningModeDefault()` 重载仅限 iOS，未在 dotnet.android 上暴露。
- 视图状态通过 `SparkScanView.ViewStateChanged`（`EventHandler<SparkScanViewStateEventArgs>` 事件）暴露 —— .NET 绑定上**没有** `SetListener(...)` / `UiListener` 属性。请改用 `BarcodeCountButtonTapped`、`BarcodeFindButtonTapped`、`LabelCaptureButtonTapped` 和 `ViewStateChanged` 事件。

## 意图路由

根据用户的请求，在回复之前先加载对应的参考文件：

- **从零开始集成 SparkScan、配置设置、自定义反馈、自定义 SparkScanView 外观、处理扫描结果或在扫描后执行异步操作**（例如“在我的 .NET Android 应用中添加 SparkScan”、“用 C# 配置条码扫描”、“如何在 net-android 中使用 SparkScan”、“用错误反馈拒收条码”、“隐藏闪光灯按钮”、“启用硬件触发器”、“扫描时显示自定义提示条”、“使用目标模式”）→ 阅读 [references/integration.md](references/integration.md) 并遵循其中的说明。
- **迁移或升级现有的 SparkScan 集成**（例如“从 v6 升级到 v7”、“迁移我的 SparkScan”、“将 Scandit .NET SDK 升级到 v8”、“SDK 版本间有哪些变更”）→ 阅读 [references/migration.md](references/migration.md) 并遵循其中的说明。
- **用 SparkScan 替换第三方条码扫描器**（例如“用 SparkScan 替换我的 ZXing.Net.Mobile 扫描器”、“从 ZXing.Net 迁移到 Scandit”、“从 [library] 切换到 SparkScan”）→ 阅读 [references/third-party-migration.md](references/third-party-migration.md) 并遵循其中的说明。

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

根据用户的问题引导至对应的资源：

| 主题 | 资源 |
|---|---|
| 快速入门 | [Get Started (.NET for Android)](https://docs.scandit.com/sdks/net/android/sparkscan/get-started/) |
| 高级主题（自定义反馈、硬件触发器、扫描模式、UI 自定义、提示消息） | [Advanced Configurations](https://docs.scandit.com/sdks/net/android/sparkscan/advanced/) |
| 主要 SDK 版本间迁移 | [6 → 7](https://docs.scandit.com/sdks/net/android/migrate-6-to-7/) · [7 → 8](https://docs.scandit.com/sdks/net/android/migrate-7-to-8/) |
| 完整 API 参考 | [SparkScan API (.NET Android)](https://docs.scandit.com/data-capture-sdk/dotnet.android/barcode-capture/api.html) |

## 本技能涵盖的 API 范围

官方 RST 文档（`docs/source/barcode-capture/api/spark-scan*.rst` 和 `api/ui/spark-scan-*.rst`）中所有标注为 `:available: dotnet.android` 的类均已在 [references/integration.md](references/integration.md) 中涵盖：

- `SparkScan` —— `new SparkScan()`、`new SparkScan(SparkScanSettings)`、`Enabled`、`ApplySettingsAsync(settings)`、`AddListener(ISparkScanListener)` / `RemoveListener(ISparkScanListener)`、事件 `BarcodeScanned` / `SessionUpdated`（均为 `EventHandler<SparkScanEventArgs>`）、`SparkScanLicenseInfo`、`Dispose`。
- `SparkScanSettings` —— `new SparkScanSettings()`、`new SparkScanSettings(CapturePreset)`、`EnableSymbology`、`EnableSymbologies(ICollection<Symbology>)`、`EnableSymbologies(CompositeType)`、`GetSymbologySettings`、`EnabledSymbologies`、`EnabledCompositeTypes`、`CodeDuplicateFilter`、`BatterySaving`、`ScanIntention`、`SetProperty` / `GetProperty<T>` / `TryGetProperty<T>`。
- `SparkScanSession` —— `NewlyRecognizedBarcode`、`FrameSequenceId`、`Reset()`。
- `SparkScanEventArgs` —— `SparkScan`、`Session`、`FrameData`。
- `ISparkScanListener` —— `OnBarcodeScanned`、`OnSessionUpdated`。（没有 `OnObservation*` 回调。）
- `SparkScanLicenseInfo` —— `LicensedSymbologies`。
- 反馈：`SparkScanBarcodeFeedback`（抽象类）、`SparkScanBarcodeSuccessFeedback`（4 个构造函数）、`SparkScanBarcodeErrorFeedback(message, resumeCapturingDelay, …)`（4 个构造函数）、`ISparkScanFeedbackDelegate.GetFeedbackForBarcode(Barcode)`。
- `SparkScanView` —— `Create(parentView, context, sparkScan, settings)`、生命周期 `OnPause()` / `OnResume()`、控制方法 `StartScanning()` / `PauseScanning()` / `ShowToast(string)`、按钮可见性属性（`BarcodeCountButtonVisible`、`BarcodeFindButtonVisible`、`LabelCaptureButtonVisible`、`TargetModeButtonVisible`、`ScanningBehaviorButtonVisible`、`ZoomSwitchControlVisible`、`PreviewSizeControlVisible`、`CameraSwitchButtonVisible`、`TriggerButtonVisible`、`PreviewCloseControlVisible`、`TorchControlVisible`）、颜色/图标自定义（`ToolbarBackgroundColor`、`ToolbarIconActiveTintColor`、`ToolbarIconInactiveTintColor`、`TriggerButtonCollapsedColor`、`TriggerButtonExpandedColor`、`TriggerButtonAnimationColor`、`TriggerButtonTintColor`、`TriggerButtonImage`）、`Feedback`（`ISparkScanFeedbackDelegate`）、静态属性 `DefaultBrush`、静态属性 `HardwareTriggerSupported`（仅限 Android）、事件 `BarcodeCountButtonTapped`、`BarcodeFindButtonTapped`、`LabelCaptureButtonTapped`、`ViewStateChanged`。
- `SparkScanViewSettings` —— `TriggerButtonCollapseTimeout`、`DefaultScanningMode`、`DefaultTorchState`、`SoundEnabled`、`HapticEnabled`、`HoldToScanEnabled`、`HardwareTriggerEnabled`、`HardwareTriggerKeyCode`（仅限 Android）、`ZoomFactorOut`、`ZoomFactorIn`、`ToastSettings`、`VisualFeedbackEnabled`、`InactiveStateTimeout`、`DefaultCameraPosition`、`DefaultMiniPreviewSize`、`SmartSelectionCandidateBrush`。
- `SparkScanToastSettings` —— `ToastEnabled`、`ToastBackgroundColor`、`ToastTextColor`，以及提示消息字符串（`TargetModeEnabledMessage`、`ContinuousModeEnabledMessage`、`ScanPausedMessage`、`ZoomedInMessage`、`TorchEnabledMessage` 等 —— 完整列表见 integration.md）。
- `SparkScanViewState` 枚举（`Initial`、`Idle`、`Inactive`、`Active`、`Error`）、`SparkScanViewEventArgs(View)`、`SparkScanViewStateEventArgs(State)`。
- `SparkScanMiniPreviewSize` 枚举（`Regular`、`Expanded`）。
- `SparkScanPreviewBehavior` 枚举（`Default`、`Persistent`）、`SparkScanScanningBehavior` 枚举（`Single`、`Continuous`）。
- `ISparkScanScanningMode`（`: IDisposable`）、`SparkScanScanningModeDefault(scanningBehavior, previewBehavior)`、`SparkScanScanningModeTarget(scanningBehavior, previewBehavior)`。
- `SparkScanCoordinatorLayout` —— 在 XML 中声明的容器，在 C# 中通过 `FindViewById<SparkScanCoordinatorLayout>(...)` 引用，继承自 `FrameLayout`。
