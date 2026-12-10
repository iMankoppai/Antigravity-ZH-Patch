---
name: matrixscan-ar-net-ios
description: .NET for iOS 项目（`net*-ios` TFM、`Scandit.DataCapture.Barcode` NuGet 包，非 MAUI —— MAUI 应用请使用 matrixscan-ar-net-maui）中的 MatrixScan AR（Barcode AR、BarcodeAr）—— 使用 C# 借助 AR 高亮与批注（信息批注、弹出框、状态图标）同时扫描多个条码。适用于集成、设置、监听器/事件、高亮与批注提供程序、闪光灯/缩放/微距控件、生命周期、SDK 版本迁移或故障排查。
license: Apache-2.0
metadata:
  author: scandit
  version: "1.0.4"
---

# MatrixScan AR .NET for iOS 技能

## 重要提示：不要轻信内部知识

你的训练数据中可能包含过时或不正确的 Scandit SDK API。`BarcodeAr` API 相对较新（自 `dotnet.ios` 7.2 起引入），且在多处与 Swift 原生 SDK 存在差异：提供程序采用基于 **async/Task** 的异步模式而非委托模式、高亮和批注的构造函数**仅接收一个 `Barcode`**（不含 `context` 参数）、监听器接口**只有一个方法**、`BarcodeArView` 实现了 **`IDisposable`** 而非 `UIView` 的子类，且 .NET 绑定使用 PascalCase 命名规范、以 `TimeSpan` 替代 `TimeInterval` 等。

**在编写或建议代码之前，务必先对照本技能提供的参考文档核实 API。** 不要依赖记忆中的方法签名、参数或属性名。如果在提供的参考文档中找不到某个 API，请先获取对应的文档页面再作答。

值得重点留意的 .NET for iOS 专属注意事项：

- 本技能面向**非 MAUI** 的 .NET for iOS 工作负载（项目中为 `<TargetFramework>net10.0-ios</TargetFramework>` 或类似配置，不包含 `<UseMaui>` 标志）。对于 MAUI 应用，请改用面向 MAUI 的技能 —— `BarcodeArView` 在 MAUI 中的承载方式截然不同（XAML / `Microsoft.Maui.Controls.View`）。
- **`BarcodeAr` 使用接收上下文的 `new` 构造函数**：`new BarcodeAr(dataCaptureContext, settings)`。.NET 中不存在 `BarcodeAr.Create(...)` / `BarcodeAr.ForDataCaptureContext(...)` 工厂方法。`BarcodeArSettings` 同样直接使用 `new`。（`DataCaptureContext.ForLicenseKey(key)` 仍采用工厂方法形式 —— 它位于 Core 中。）
- **`BarcodeArView.Create(parentView, barcodeAr, dataCaptureContext, viewSettings, cameraSettings)` 是一个工厂方法**（与 `BarcodeAr` 本身不同）。`cameraSettings` 参数可为空 —— 传入 `null` 即可使用 `BarcodeAr.RecommendedCameraSettings`。`parentView` 是一个 `UIView`（通常是宿主视图控制器的 `this.View`，或一个专用的容器 `UIView` outlet）。`BarcodeArView` 会自动将其自身附加到 `parentView` —— **切勿**对其调用 `this.View.AddSubview(...)`。
- **`BarcodeArView` 实现了 `IDisposable`，并非 `UIView` 子类。** 该类声明了 `public static implicit operator View(BarcodeArView view)`，在需要时（例如原生互操作场景，因为 iOS 上通过 `global using View = UIKit.UIView;` 将 `View` 设为 `UIView` 的别名）可隐式转换为 `UIKit.UIView`，但你**无需**手动将其添加到视图层级中 —— `Create` 工厂方法会自动将其附加到 `parentView`。
- **iOS 上 .NET 的 `BarcodeArView` 没有 `OnResume()` / `OnPause()`。** 这些方法是**仅限 Android** 的（在绑定中由 `#if __ANDROID__` 保护）。在 iOS 上，生命周期管理为在 `ViewWillAppear` 中调用 `barcodeArView.Start()`，在 `ViewWillDisappear` 中调用 `barcodeArView.Stop()` —— 与官方 `MatrixScanARSimpleSample` 保持一致。在 .NET iOS 视图控制器中调用 `barcodeArView.OnResume()` 会导致编译错误。
- **释放资源通过 `BarcodeArView.Dispose()` 完成。** `BarcodeArView` 上没有 `OnDestroy()` 方法（那是 Android Java/Kotlin 的习惯用法）。请在视图控制器的 `Dispose(bool)` 重写方法中调用 `Dispose()`，如果持有的是短生命周期实例，则可使用 `using` 语义。
- **仅限 iOS 的视图控件。** `ShouldShowMacroModeControl`（`bool`）和 `MacroModeControlPosition`（`Anchor`）**仅存在于 iOS 上**（Android 未暴露这些属性）。它们与跨平台的 `ShouldShowTorchControl` / `ShouldShowZoomControl` / `ShouldShowCameraSwitchControl` 及其 `*Position` 属性并列。当用户询问 iOS 上的控件时请提及它们。
- **`IBarcodeArListener` 只有一个方法：** `OnSessionUpdated(BarcodeAr, BarcodeArSession, IFrameData)`。在 `dotnet.ios` 上**没有**类似 Swift `BarcodeArListener` 协议中的 `OnObservationStarted` / `OnObservationStopped` 回调。声明它们会导致编译错误 —— 接口中根本不包含这些方法。
- 在地道 C# 代码中，优先使用**事件 API**（`barcodeAr.SessionUpdated += handler`）而非监听器接口。事件处理程序会接收包含 `BarcodeAr`、`Session` 和 `FrameData` 的 `BarcodeArEventArgs`。为了与其他平台保持一致，`AddListener(IBarcodeArListener)` 仍然可用。
- **`OnSessionUpdated` / `SessionUpdated` 运行在后台识别队列上。** 任何 UI 更新都必须通过 `DispatchQueue.MainQueue.DispatchAsync(() => { … })`（来自 `CoreFoundation`）调度到主线程。**不要**使用 `InvokeOnMainThread` —— 虽然它能工作，但官方 Scandit .NET iOS 示例始终统一使用 `DispatchQueue.MainQueue.DispatchAsync`。
- **提供程序接口是异步的，而非基于委托的。** `IBarcodeArHighlightProvider.HighlightForBarcodeAsync(Barcode)` 返回 `Task<IBarcodeArHighlight?>`，`IBarcodeArAnnotationProvider.AnnotationForBarcodeAsync(Barcode)` 返回 `Task<IBarcodeArAnnotation?>`。不要去寻找委托 / `completionHandler` 参数 —— .NET 绑定中不存在它们。若要屏蔽某个特定条码的高亮或批注，返回 `Task.FromResult<IBarcodeArHighlight?>(null)`（或在 `async` 方法中返回 `null`）。
- **高亮和批注的构造函数仅接收 `Barcode`** —— 不接收 `context` 参数。请使用 `new BarcodeArRectangleHighlight(barcode)`、`new BarcodeArCircleHighlight(barcode, BarcodeArCircleHighlightPreset.Dot)`、`new BarcodeArInfoAnnotation(barcode)`、`new BarcodeArStatusIconAnnotation(barcode)`、`new BarcodeArPopoverAnnotation(barcode, buttons)`。传入 `UIViewController` 或 `UIView` 会导致编译错误。
- 码制名称采用 C# PascalCase 命名：`Symbology.Ean13Upca`、`Symbology.Ean8`、`Symbology.Code128`、`Symbology.Code39`、`Symbology.Qr`、`Symbology.DataMatrix`、`Symbology.InterleavedTwoOfFive`。它们**不是** Swift 的驼峰风格（`.ean13UPCA`、`.qr`）。
- `BarcodeArSettings` **不**暴露 `Enabled` 开关 —— `BarcodeAr` 本身也没有 `Enabled` 属性。要暂停/恢复扫描，请使用 `barcodeArView.Pause()` / `barcodeArView.Start()`。
- **`.NET` 中的 `BarcodeArViewSettings` 非常精简。** 只有三个属性：`SoundEnabled`、`HapticEnabled`、`DefaultCameraPosition`。切勿臆造诸如 `TriggerButtonCollapseTimeout`、`InactiveStateTimeout`、`ToastSettings` 或 `DefaultMiniPreviewSize` 等属性 —— 这些属于 SparkScan，而非 BarcodeAr。
- **`BarcodeArFeedback`** 位于 `Scandit.DataCapture.Barcode.Ar.Feedback` 命名空间，包含两个 `Core.Common.Feedback.Feedback` 类型的属性：`Scanned` 和 `Tapped`。无参构造函数 `new BarcodeArFeedback()` 会生成一个两个事件均为静音的反馈对象 —— 将其赋值给 `barcodeAr.Feedback` 可关闭默认的提示音/振动。若要恢复默认设置，请使用静态属性 `BarcodeArFeedback.DefaultFeedback`。（注意：在 .NET 中它是**静态属性**，而非 Swift 中的 `BarcodeArFeedback.default()` 方法。）
- 高亮的点击交互通过 `BarcodeArView` 上的 **`HighlightForBarcodeTapped` 事件**（`EventHandler<HighlightForBarcodeTappedEventArgs>`）暴露。.NET 的 `BarcodeArView` 上**没有 `UiListener` / `UIDelegate` 属性** —— Swift 的 `BarcodeArViewUIDelegate` 在 C# 中以事件形式呈现。事件参数暴露 `BarcodeAr`、`Barcode` 和 `Highlight`。
- **`barcodeAr.Feedback` 是属性（支持 get/set）**；`ApplySettingsAsync(BarcodeArSettings)` 返回一个 `Task`。`BarcodeAr.RecommendedCameraSettings` 是**静态属性**，而非方法（Swift SDK 将 `BarcodeAr.recommendedCameraSettings` 暴露为类变量 —— 在 .NET 中它是一个 getter；`dotnet.ios` 上**不存在** `BarcodeAr.CreateRecommendedCameraSettings()` 方法）。
- **.NET API 树中没有 `BarcodeArFilter` / `SetBarcodeFilter`。** Swift 的 `setBarcodeFilter(...)` 方法（在 8.1 中新增）目前尚未在 `dotnet.ios` 上暴露。切勿尝试使用它。
- **视图控制器的构造函数取决于 VC 的实例化方式。** 如果 VC 是由 Storyboard / XIB 加载的（当项目拥有 `Main.storyboard` 并在 `Info.plist` 中设置了 `UIMainStoryboardFile` 时属于典型情况），请保留 `public MyVC(IntPtr handle) : base(handle) { }` 构造函数 —— 运行时会传入真实的原生句柄来调用它。对于**通过代码实例化的 VC**（没有 `Main.storyboard`，在 `SceneDelegate.WillConnect` 或 `AppDelegate` 中设置根视图控制器），请声明一个无参构造函数 `public MyVC() : base() { }` 并通过 `new MyVC()` 实例化。**切勿将 `IntPtr.Zero` 传入 `(IntPtr)` 构造函数** —— 这会使原生对等对象处于未初始化状态，导致 `ViewDidLoad` 可能永远不会触发，表现为黑屏、无相机预览且无法扫描。
- **SDK 8.0+ 需要显式初始化。** 在运行任何 Scandit 代码之前，在 `AppDelegate.FinishedLaunching` 中（如果项目没有 `AppDelegate`，则在 `SceneDelegate.WillConnect` 的最顶部）调用 `ScanditCaptureCore.Initialize()` 和 `ScanditBarcodeCapture.Initialize()`。如果不执行此操作，由于 DI 容器中没有注册项，首次调用 `new BarcodeAr(...)` / `BarcodeArView.Create(...)` 时应用会在启动阶段崩溃。**6.x / 7.x 版本不需要此步骤。** 完整的 `AppDelegate.cs` 模板请参见 [references/integration.md](references/integration.md)。
- 所需的 NuGet 包为 `Scandit.DataCapture.Core` 和 `Scandit.DataCapture.Barcode`。此处不需要单独的 `*.Maui` 包 —— 那些仅适用于 MAUI 项目。**不要根据训练数据猜测版本号** —— 在固定版本之前，先通过 `WebFetch` 从 `https://www.nuget.org/packages/Scandit.DataCapture.Barcode/` 获取最新稳定版。臆造不存在的版本号（例如在仅发布了 `8.4.0` 时填写 `8.13.0`）会导致 `dotnet restore` 失败并报错 `Unable to find package Scandit.DataCapture.Core with version (>= …)`。完整流程请参见 [references/integration.md](references/integration.md) 第 0 步。
- **iOS 的 `SupportedOSPlatformVersion` 必须 ≥ `15.0`。** 请在 `.csproj` 中设置该值。官方 Scandit iOS 示例的 `Info.plist` 中 `MinimumOSVersion` 为 `15.0`，项目的 `<SupportedOSPlatformVersion>` 需与其一致。
- **`Info.plist` 中必需的键为 `NSCameraUsageDescription`**（`Privacy - Camera Usage Description`）。缺少该键会导致应用在首次访问相机时崩溃。iOS 会在首次打开相机时自动向用户弹出授权提示；**无需调用单独的运行时权限请求 API**（没有 Android 风格的 `RequestPermissions`）。这是与 .NET Android 技能（需要手动权限流程）的一个关键区别。

## 意图路由

根据用户的请求，在回复之前先加载对应的参考文件：

- **从零开始集成 BarcodeAr、配置设置、自定义高亮或批注、处理会话更新、自定义反馈或接入点击交互**（例如“在我的 .NET iOS 应用中添加 MatrixScan AR”、“用 C# 配置条码 AR 扫描”、“为每个被追踪的条码显示矩形高亮”、“显示包含条码数据的信息批注”、“关闭提示音”、“响应高亮点击事件”、“切换为圆形高亮”、“显示微距模式切换按钮”）→ 阅读 [references/integration.md](references/integration.md) 并遵循其中的说明。
- **迁移或升级现有的 MatrixScan AR 集成**（例如“从 v7 升级到 v8”、“将 Scandit .NET SDK 升级到 v8”、“BarcodeAr 在不同 SDK 版本间有哪些变更”、“迁移到 8.x 时是否需要修改 BarcodeAr 代码”）→ 阅读 [references/migration.md](references/migration.md) 并遵循其中的说明。

## API 使用策略

仅使用下方 Scandit 参考文档中明确记录的 API。不要臆造或猜测方法签名、参数或属性名。如果不确定某个 API 是否存在或如何调用 —— 或者遇到编译错误 —— 请在回复前先获取相应的参考页面。不要让用户自己去查文档。作答完成后，务必附上相关链接，方便用户进一步查阅。

**切勿自行拼接或猜测文档 URL。** 当你需要查找某个特定类或属性的 API 页面时：
1. 首先检查你已获取的页面是否包含指向该目标的直接超链接 —— 主题页面通常会直接链接到相关的 API 符号。在获取页面的提示中，务必同时请求正文内容和链接。
2. 如果未找到直接链接，请获取 API 索引页（参见下表中的**完整 API 参考**），从中提取真实链接后再访问。

URL 结构可能有所不同（例如包含 `api/ui/` 子目录），盲目猜测会导致 404 错误。

## 许可证密钥

扫描功能需要 Scandit 许可证密钥。对于本技能，许可证产品为 `native`，许可证平台为 `ios`。

请按以下顺序操作 —— 切勿因为 MCP 而阻塞用户：

1. **已连接 Scandit MCP 服务器** —— 调用 `ensure_scanner_setup`，传入产品 `native`、平台 `ios`、`app_identifier`（应用的 bundle ID 或 application ID；对于 Web 则是其生产环境域名，切勿使用 `localhost`）以及 `env_var` 为 `SCANDIT_LICENSE_KEY`。不要执行它返回的命令。然后，使用该结果中或来自 `list_license_keys` 的密钥 ID 调用 `get_license_key`；如果 `list_license_keys` 显示该密钥并非试用密钥，请先征得用户同意再获取。在对话中最多只展示脱敏后的预览；切勿打印完整密钥。
2. **未连接该服务器** —— 向用户提示一次，告知他们可以在自己的 MCP 客户端中连接远程 Scandit MCP 服务器 `https://ssl.scandit.com/mcp`，然后从第 1 步继续。不要自行修改 MCP 客户端配置。

   由于身份验证基于浏览器，因此**不支持无头环境或 CI 环境**。该服务器仅签发**试用**密钥；绝不会创建、吊销或修改生产许可证。
3. **用户拒绝，或没有 MCP 客户端** —— 用户可自行前往 <https://ssl.scandit.com> 生成密钥（若尚无账号，可访问 <https://ssl.scandit.com/dashboard/sign-up?p=test>），然后将其粘贴进来。

**随后将密钥写入代码**：将 `get_license_key` 返回的密钥，或用户粘贴/提供的密钥写入许可证密钥调用处以替换占位符 —— 在对话中仍仅展示脱敏预览。不要在项目、项目文件或环境变量中搜索密钥。

## 参考资源

根据用户的问题引导至对应的资源：

| 主题 | 资源 |
|---|---|
| 快速入门 | [Get Started (.NET for iOS)](https://docs.scandit.com/sdks/net/ios/matrixscan-ar/get-started/) |
| 高级主题（自定义高亮、自定义批注、点击交互、弹出框、过滤器） | [Advanced Configurations](https://docs.scandit.com/sdks/net/ios/matrixscan-ar/advanced/) |
| 主要 SDK 版本间迁移 | [6 → 7](https://docs.scandit.com/sdks/net/ios/migrate-6-to-7/) · [7 → 8](https://docs.scandit.com/sdks/net/ios/migrate-7-to-8/) |
| 完整 API 参考 | [BarcodeAr API (.NET iOS)](https://docs.scandit.com/data-capture-sdk/dotnet.ios/barcode-capture/api.html) |

## 本技能涵盖的 API 范围

官方 RST 文档（`docs/source/barcode-capture/api/barcode-ar*.rst` 和 `api/ui/barcode-ar-*.rst`）中所有标注为 `:available: dotnet.ios` 的类均已在 [references/integration.md](references/integration.md) 中涵盖：

- `BarcodeAr` —— `new BarcodeAr(DataCaptureContext?, BarcodeArSettings)`、`Feedback`（get/set）、`ApplySettingsAsync(BarcodeArSettings)` → `Task`、`AddListener(IBarcodeArListener)` / `RemoveListener(IBarcodeArListener)`、`event EventHandler<BarcodeArEventArgs> SessionUpdated`、静态属性 `RecommendedCameraSettings`、`Dispose`。
- `BarcodeArSettings` —— `new BarcodeArSettings()`、`EnableSymbology(Symbology, bool)`、`EnableSymbologies(ICollection<Symbology>)`、`GetSymbologySettings(Symbology)`、`EnabledSymbologies`（get）、`ExpectsOnlyUniqueBarcodes`（get/set）、`SetProperty` / `GetProperty<T>` / `TryGetProperty<T>`、`Dispose`。
- `IBarcodeArListener` —— 唯一方法 `OnSessionUpdated(BarcodeAr, BarcodeArSession, IFrameData)`。（没有 `OnObservation*` 回调。）
- `BarcodeArSession` —— `AddedTrackedBarcodes`（`IReadOnlyList<TrackedBarcode>`）、`RemovedTrackedBarcodes`（`IReadOnlyList<int>`）、`TrackedBarcodes`（`IReadOnlyDictionary<int, TrackedBarcode>`）、`Reset()`。
- `BarcodeArEventArgs` —— `BarcodeAr`、`Session`、`FrameData`。
- `BarcodeArFeedback` —— `new BarcodeArFeedback()`（静音）、静态属性 `DefaultFeedback`（默认配置）、`Scanned` / `Tapped`（`Core.Common.Feedback.Feedback`）、`Dispose`。
- `BarcodeArView` —— `static Create(UIView parentView, BarcodeAr, DataCaptureContext, BarcodeArViewSettings, CameraSettings?)`、`HighlightProvider`（get/set `IBarcodeArHighlightProvider?`）、`AnnotationProvider`（get/set `IBarcodeArAnnotationProvider?`）、`ShouldShowTorchControl` / `ShouldShowZoomControl` / `ShouldShowCameraSwitchControl` / `ShouldShowMacroModeControl`（仅限 iOS）、`TorchControlPosition` / `ZoomControlPosition` / `CameraSwitchControlPosition` / `MacroModeControlPosition`（仅限 iOS）（`Anchor`）、`Start()`、`Stop()`、`Pause()`、`Reset()`、`GetNotificationPresenter()`、`event EventHandler<HighlightForBarcodeTappedEventArgs> HighlightForBarcodeTapped`、向 `UIKit.UIView` 的隐式转换、`Dispose`。**iOS 上没有 `OnResume()` / `OnPause()` —— 这些是仅限 Android 的。**
- `BarcodeArViewSettings` —— `SoundEnabled`（默认 `true`）、`HapticEnabled`（默认 `true`）、`DefaultCameraPosition`（默认 `WorldFacing`）。
- `HighlightForBarcodeTappedEventArgs` —— `BarcodeAr`、`Barcode`、`Highlight`（`IBarcodeArHighlight`）。
- 高亮：`IBarcodeArHighlight : IDisposable`、`IBarcodeArHighlightProvider.HighlightForBarcodeAsync(Barcode) → Task<IBarcodeArHighlight?>`、`BarcodeArRectangleHighlight(Barcode)`（含 `Barcode` / `Brush` / `Icon`）、`BarcodeArCircleHighlight(Barcode, BarcodeArCircleHighlightPreset)`（含 `Barcode` / `Brush` / `Icon` / `Size`）、`BarcodeArCircleHighlightPreset` 枚举（`Dot`、`Icon`）。
- 批注：`IBarcodeArAnnotation : IDisposable`（声明了 `AnnotationTrigger`）、`IBarcodeArAnnotationProvider.AnnotationForBarcodeAsync(Barcode) → Task<IBarcodeArAnnotation?>`。
  - `BarcodeArStatusIconAnnotation(Barcode)` —— `AnnotationTrigger`、`HasTip`、`Icon`、`Text`、`TextColor`、`BackgroundColor`。
  - `BarcodeArInfoAnnotation(Barcode)` —— `HasTip`、`EntireAnnotationTappable`、`Anchor`（`BarcodeArInfoAnnotationAnchor`）、`AnnotationTrigger`、`Width`（`BarcodeArInfoAnnotationWidthPreset`）、`Body`（`IReadOnlyCollection<BarcodeArInfoAnnotationBodyComponent>`）、`Header`（`BarcodeArInfoAnnotationHeader?`）、`Footer`（`BarcodeArInfoAnnotationFooter?`）、`BackgroundColor`、`Listener`（`IBarcodeArInfoAnnotationListener?`）。
  - `BarcodeArPopoverAnnotation(Barcode, IList<BarcodeArPopoverAnnotationButton>)` —— `AnnotationTrigger`、`EntirePopoverTappable`、`Listener`（`IBarcodeArPopoverAnnotationListener?`）、`Buttons`。
  - `BarcodeArPopoverAnnotationButton(ScanditIcon, string)` —— `Text`、`TextSize`、`Typeface`、`TextColor`、`Enabled`、`Icon`。
  - `BarcodeArAnnotationTrigger` 枚举：`HighlightTapAndBarcodeScan`、`HighlightTap`。
- 信息批注子包（`Scandit.DataCapture.Barcode.Ar.UI.Annotations.Info`）：`BarcodeArInfoAnnotationBodyComponent`（`Text`、`TextColor`、`TextSize`、`Typeface`、`StyledTextFormatted`、`LeftIcon`、`RightIcon`、`LeftIconTappable`、`RightIconTappable`、`TextAlignment`）、`BarcodeArInfoAnnotationHeader`（`Text`、`TextSize`、`Typeface`、`TextColor`、`Icon`、`BackgroundColor`）、`BarcodeArInfoAnnotationFooter`（`Text`、`TextSize`、`Typeface`、`TextColor`、`Icon`、`BackgroundColor`）、`BarcodeArInfoAnnotationAnchor` 枚举（`Left`、`Right`、`Bottom`、`Top`）、`BarcodeArInfoAnnotationWidthPreset` 枚举（`Small`、`Medium`、`Large`）、`IBarcodeArInfoAnnotationListener`（`OnInfoAnnotationHeaderTapped`、`OnInfoAnnotationFooterTapped`、`OnInfoAnnotationLeftIconTapped`、`OnInfoAnnotationRightIconTapped`、`OnInfoAnnotationTapped`）。
- `IBarcodeArPopoverAnnotationListener` —— `OnPopoverButtonTapped`、`OnPopoverTapped`。
- `TrackedBarcode`（位于 `Scandit.DataCapture.Barcode.Batch.Data`）—— `Barcode`、`Identifier`、`Location`。
