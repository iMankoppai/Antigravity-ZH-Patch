---
name: matrixscan-ar-net-maui
description: .NET MAUI 项目（`Scandit.DataCapture.Barcode.Maui` NuGet 包、XAML BarcodeArView）中的 MatrixScan AR（Barcode AR、BarcodeAr）—— 借助 AR 高亮与批注同时扫描多个条码。非 MAUI 的 .NET 项目请使用 matrixscan-ar-net-android 或 matrixscan-ar-net-ios。适用于集成、设置、监听器/事件、高亮与批注提供程序、生命周期、SDK 版本迁移或故障排查。
license: Apache-2.0
metadata:
  author: scandit
  version: "1.0.4"
---

# MatrixScan AR .NET MAUI 技能

## 重要提示：不要轻信内部知识

你的训练数据中可能包含过时或不正确的 Scandit SDK API。`BarcodeAr` API 相对较新（最早在 7.2 版本中发布于 `dotnet.android` / `dotnet.ios`），而 **MAUI** 绑定是构建在其上的一层薄封装，将各目标框架（TFM）专属的 `BarcodeArView` 转化为 XAML 控件 —— 这改变了类的标识、命名空间、程序集名称、构造函数形态、生命周期钩子以及控件的接线方式。独立版 `matrixscan-ar-net-android` / `matrixscan-ar-net-ios` 技能中的模式在此并不总是能原样套用。

**在编写或建议代码之前，务必先对照本技能提供的参考文档核实 API。** 不要依赖记忆中的方法签名、参数或属性名。如果在提供的参考文档中找不到某个 API，请先获取对应的文档页面再作答。

值得重点留意的 MAUI 专属注意事项：

- 本技能面向包含 `<UseMaui>true</UseMaui>` 的 MAUI 应用。对于非 MAUI 的 .NET 项目，请改用 `matrixscan-ar-net-android`（针对 `net*-android`）或 `matrixscan-ar-net-ios`（针对 `net*-ios`）。MAUI 的 `BarcodeArView` 是一个完全不同的类（`Scandit.DataCapture.Barcode.Ar.UI.Maui.BarcodeArView`，继承自 `Microsoft.Maui.Controls.View`），具备可绑定属性且没有 `Create(parentView, ...)` 工厂方法 —— 照搬单平台 TFM 技能的模式在此无法通过编译。
- **在编辑 `.csproj` 之前，先从 NuGet 获取 SDK 版本号。** 使用 WebFetch 访问 `https://www.nuget.org/packages/Scandit.DataCapture.Barcode.Maui/` 并从页面中读取最新的**稳定版**版本号（跳过 `-beta.*` / `-preview.*` / `-rc.*` 后缀）。不要猜测 —— 训练数据中的版本号已过时，若固定了一个未发布的版本，`dotnet restore` 会因 `NU1103` 失败。四个包请使用相同的版本号。
- **Android 的 `SupportedOSPlatformVersion` 必须 ≥ `24`。** MAUI 模板默认值为 `21`，低于 Scandit 的 Android AAR 最低要求，会导致构建失败并报错 `uses-sdk:minSdkVersion 21 cannot be smaller than version 24 declared in library`。集成时请将 `.csproj` 中的该值提升至 `24.0`。iOS 最低版本为 `15.0`（与 MAUI 模板默认值一致）。
- 必需的 NuGet 包：`Scandit.DataCapture.Core`、`Scandit.DataCapture.Core.Maui`、`Scandit.DataCapture.Barcode`、`Scandit.DataCapture.Barcode.Maui`。这四个包缺一不可 —— Core/Barcode 提供平台绑定，Core.Maui/Barcode.Maui 提供 MAUI 构建器扩展与处理程序。
- **BarcodeAr 在 `MauiProgram.cs` 中的构建器调用链为 `.UseScanditCore().UseScanditBarcode(configure => configure.AddBarcodeArView())`。** `UseScanditCore()` **不**接收配置 lambda —— BarcodeAr 拥有自己专属的 MAUI 控件（`<scandit:BarcodeArView>`），它**不**使用通用的 `<scandit:DataCaptureView>`。`UseScanditBarcode(c => c.AddBarcodeArView())` **必须**包含内部配置并调用 `AddBarcodeArView()` 以注册 MAUI 处理程序。这与 SparkScan 的形态一致，而与 BarcodeBatch 不同（BarcodeBatch 的 MAUI 集成使用 `.UseScanditCore(c => c.AddDataCaptureView()).UseScanditBarcode()`，因为 BarcodeBatch 没有专属的 MAUI 视图）。切勿混淆这两种模式。
- **`<scandit:BarcodeArView>` 是一个 MAUI `View`（XAML 控件），而非 `IDisposable`。** **MAUI 中不存在 `BarcodeArView.Create(parentView, barcodeAr, dataCaptureContext, settings, cameraSettings)` 工厂方法** —— 该签名属于各平台 TFM 的 `Scandit.DataCapture.Barcode.Ar.UI` 命名空间。MAUI 控件位于 `Scandit.DataCapture.Barcode.Ar.UI.Maui` 并在 XAML 中声明；请通过可绑定属性（`DataCaptureContext`、`BarcodeAr`、`BarcodeArViewSettings`、可选的 `CameraSettings`、`HighlightProvider`、`AnnotationProvider`）进行绑定。在 MAUI 后台代码中编写 `BarcodeArView.Create(...)` 会导致编译错误。
- **`BarcodeArView` 的 XAML 命名空间为 `clr-namespace:Scandit.DataCapture.Barcode.Ar.UI.Maui;assembly=ScanditBarcodeCaptureMaui`。** 注意 `assembly=ScanditBarcodeCaptureMaui` —— 程序集名称中不含点号，尽管 NuGet 包 ID（`Scandit.DataCapture.Barcode.Maui`）包含点号。直接复制粘贴包 ID 很容易写错。
- **`DataCaptureContext`、`BarcodeAr` 和 `BarcodeArViewSettings` 都是 `<scandit:BarcodeArView>` 上的必填可绑定属性。** 如果未同时绑定这三项，即便后台代码能够编译且 `dotnet build` 无报错，运行时预览也会呈现黑屏/空白。仅仅设置 `x:Name="barcodeArView"` 是不够的；必须依靠这些可绑定属性才能将模式和上下文连接到控件。页面的 `BindingContext`（ViewModel 或 `this`）必须暴露类型匹配的 `DataCaptureContext`、`BarcodeAr` 和 `BarcodeArViewSettings` 属性。
- **`BarcodeArView` 上用于上下文 / 模式 / 设置 / 相机的可绑定属性均为 `BindingMode.OneTime`。** 请通过 XAML 或构造函数重载（`new BarcodeArView(context, barcodeAr, settings)` / `new BarcodeArView(context, barcodeAr, settings, cameraSettings)`）一次性设置它们。初始绑定之后再尝试修改它们不会产生任何效果 —— 底层平台视图是基于初始值构造的，不会被重建。
- **无需在 `MainApplication.OnCreate` 或 `AppDelegate.FinishedLaunching` 中手动调用 `ScanditCaptureCore.Initialize()` / `ScanditBarcodeCapture.Initialize()`。** MAUI 构建器扩展（`UseScanditCore` / `UseScanditBarcode`）会自动调用这些初始化方法。这与非 MAUI 的 `matrixscan-ar-net-android` / `matrixscan-ar-net-ios` 技能不同，后者在 SDK 8.0+ 上需要手动初始化。在 MAUI 应用中，`MainApplication` / `AppDelegate` 只需转发给 `MauiProgram.CreateMauiApp()` —— 保持 MAUI 模板默认生成的内容即可。
- **MAUI 的生命周期方法为 `OnAppearing` / `OnDisappearing` —— 且你必须同时向 `BarcodeArView` 转发 `OnResume`/`OnPause` *和* `Start`/`Stop`。** 标准模式为：`OnAppearing` → `barcodeArView.OnResume(); barcodeArView.Start();`，`OnDisappearing` → `barcodeArView.Stop(); barcodeArView.OnPause();`。`OnResume()` / `OnPause()` 方法在 MAUI 处理程序的命令映射器内部受 `#if __ANDROID__` 保护 —— 它们在 iOS 上按设计为**空操作（no-op）**，因此同一套代码在双平台上都是安全的。反之，`Start()` / `Stop()` 在 iOS 上对于相机生命周期是必需的。若只调用其中一对，将会在其中一个平台上静默失效。
- **`BarcodeArView` 会在处理程序附加之前对命令进行排队。** 该 MAUI 控件内部维护了一个 `ConcurrentQueue<PendingCommand>` 和一个 `volatile bool isHandlerReady` 标志 —— 在处理程序连接之前调用 `Start()`、`Stop()`、`Pause()`、`Reset()`、`OnResume()` 或 `OnPause()` 是**安全**的：命令会被放入队列并在 `HandlerReady` 时重放。这与单平台 TFM 技能相反，在后者中，在视图进入 resumed 状态前调用 `Start()` 属于空操作。如果你需要显式等待处理程序就绪，可以订阅公开的 `HandlerReady` 事件，但对于常规由 `OnAppearing` 驱动的流程并不需要。
- **`ShouldShowMacroModeControl` 和 `MacroModeControlPosition` 未暴露在跨平台的 MAUI `BarcodeArView` 上。** 它们存在于 iOS 原生的 `BarcodeArViewMauiWrapper` 中（透传到底层的 `UI.BarcodeArView`），但 MAUI 控件类并未将它们暴露为可绑定属性。**切勿在 MAUI XAML 或 MAUI 代码中建议使用它们** —— 跨平台代码中不存在 `<scandit:BarcodeArView ShouldShowMacroModeControl="True" />`，也没有可见的 `barcodeArView.ShouldShowMacroModeControl = true` getter/setter。如果用户确实需要在 iOS 上提供微距模式开关，需要编写分平台辅助代码（使用分部类或自定义处理程序映射）—— 即便如此，如果微距功能是硬性需求，`matrixscan-ar-net-ios` 技能会是更合适的选择。
- **`IBarcodeArListener` 只有一个方法：** `OnSessionUpdated(BarcodeAr, BarcodeArSession, IFrameData)`。它**没有**像 Kotlin/Swift 的 `BarcodeArListener` 接口那样的 `OnObservationStarted` / `OnObservationStopped` 回调。声明它们会导致编译错误 —— 接口中根本不包含这些方法。
- 在地道 C# 代码中，优先使用**事件 API**（`barcodeAr.SessionUpdated += handler`）而非监听器接口。事件处理程序会接收包含 `BarcodeAr`、`Session` 和 `FrameData` 的 `BarcodeArEventArgs`。为了与其他平台保持一致，`AddListener(IBarcodeArListener)` 仍然可用。
- **`OnSessionUpdated` / `SessionUpdated` 在双平台上均运行在后台识别线程上。** 任何 UI 更新都必须通过 `MainThread.BeginInvokeOnMainThread(() => …)` 或 `MainThread.InvokeOnMainThreadAsync(...)` 调度 —— 不要使用 `RunOnUiThread`（仅限 Android），也不要使用 `DispatchQueue.MainQueue.DispatchAsync`（仅限 iOS）。
- **提供程序接口是异步的，而非基于回调的。** `IBarcodeArHighlightProvider.HighlightForBarcodeAsync(Barcode)` 返回 `Task<IBarcodeArHighlight?>`，`IBarcodeArAnnotationProvider.AnnotationForBarcodeAsync(Barcode)` 返回 `Task<IBarcodeArAnnotation?>`。不要去寻找 `Callback` 参数或 `callback.OnData(...)` 方法 —— .NET 绑定中不存在它们。若要屏蔽某个特定条码的高亮或批注，返回 `Task.FromResult<IBarcodeArHighlight?>(null)`（或在 `async` 方法中返回 `null`）。
- **提供程序的 setter 为 `BindingMode.TwoWay`**，可在任意时刻赋值（不同于 `OneTime` 的上下文/模式/设置属性）。你既可以在 XAML 中通过 ViewModel 的 `{Binding HighlightProvider}` 绑定，也可以在后台代码中通过 `this.BarcodeArView.HighlightProvider = …` 命令式赋值。两种模式均受支持。
- **高亮和批注的构造函数仅接收 `Barcode`** —— 不接收 `Context` / `UIView` 参数。请使用 `new BarcodeArRectangleHighlight(barcode)`、`new BarcodeArCircleHighlight(barcode, BarcodeArCircleHighlightPreset.Dot)`、`new BarcodeArInfoAnnotation(barcode)`、`new BarcodeArStatusIconAnnotation(barcode)`、`new BarcodeArPopoverAnnotation(barcode, buttons)`。传入 `Context` / `UIViewController` 会导致编译错误。
- 码制名称采用 C# PascalCase 命名：`Symbology.Ean13Upca`、`Symbology.Ean8`、`Symbology.Code128`、`Symbology.Code39`、`Symbology.Qr`、`Symbology.DataMatrix`、`Symbology.InterleavedTwoOfFive`。它们既**不是** Kotlin 的下划线风格（`EAN13_UPCA`），也**不是** Swift 的驼峰风格（`.ean13UPCA`）。
- `BarcodeArSettings` **不**暴露 `Enabled` 开关 —— `BarcodeAr` 本身也没有 `Enabled` 属性。要暂停/恢复追踪，请使用 `barcodeArView.Pause()` / `barcodeArView.Start()`。
- **`.NET` 中的 `BarcodeArViewSettings` 非常精简。** 只有三个属性：`SoundEnabled`（默认 `true`）、`HapticEnabled`（默认 `true`）、`DefaultCameraPosition`（默认 `WorldFacing`）。切勿臆造诸如 `TriggerButtonCollapseTimeout`、`InactiveStateTimeout`、`ToastSettings` 或 `DefaultMiniPreviewSize` 等属性 —— 这些属于 SparkScan，而非 BarcodeAr。
- **`BarcodeArFeedback`** 位于 `Scandit.DataCapture.Barcode.Ar.Feedback` 命名空间，包含两个 `Core.Common.Feedback.Feedback` 类型的属性：`Scanned` 和 `Tapped`。无参构造函数 `new BarcodeArFeedback()` 会生成一个两个事件均为静音的反馈对象 —— 将其赋值给 `barcodeAr.Feedback` 可关闭默认的提示音/振动。若要恢复默认设置，请使用静态属性 `BarcodeArFeedback.DefaultFeedback`。（注意：在 .NET 中它是**静态属性**，而非 Kotlin 中的 `BarcodeArFeedback.defaultFeedback()` 方法或 Swift 中的 `BarcodeArFeedback.default()` 方法。）
- 高亮的点击交互通过 MAUI `BarcodeArView` 上的 **`HighlightForBarcodeTapped` 事件**（`EventHandler<HighlightForBarcodeTappedEventArgs>`）暴露。.NET 的 `BarcodeArView` 上**没有 `UiListener` / `UIDelegate` 属性** —— 原生的 `BarcodeArViewUiListener` / `BarcodeArViewUIDelegate` 在 C# 中以事件形式呈现。事件参数暴露 `BarcodeAr`、`Barcode` 和 `Highlight`。事件订阅在 MAUI 控件内部由 `#if __ANDROID__ || __IOS__` 保护 —— 在不受支持的 TFM 上，`add`/`remove` 访问器为静默空操作，因此在跨平台代码中订阅始终可安全通过编译。
- **`barcodeAr.Feedback` 是属性（支持 get/set）**；`ApplySettingsAsync(BarcodeArSettings)` 返回一个 `Task`。`BarcodeAr.RecommendedCameraSettings` 是**静态属性**，而非方法（Kotlin SDK 暴露的是 `BarcodeAr.createRecommendedCameraSettings()` —— 在 .NET 中它是一个 getter）。
- **.NET API 树中没有 `BarcodeArFilter` / `SetBarcodeFilter`。** Kotlin/iOS 的 `setBarcodeFilter(...)` 方法（在 8.1 中新增）目前尚未在 `dotnet.android` / `dotnet.ios`（因此也未在 MAUI）上暴露。切勿尝试使用它。
- **相机权限：** 使用 `await Permissions.CheckStatusAsync<Permissions.Camera>()` 和 `await Permissions.RequestAsync<Permissions.Camera>()`。MAUI 的权限系统会在双平台上处理 `Permissions.Camera` —— 但在 iOS 上项目仍需在 `Platforms/iOS/Info.plist` 中设置 `NSCameraUsageDescription` 字符串。在 Android 上，当构建时检测到请求了 `Permissions.Camera`，MAUI 会自动添加 `android.permission.CAMERA`（也可以将其显式添加到 `Platforms/Android/AndroidManifest.xml` 中）。**MAUI 中没有需要复制的 `CameraPermissionActivity` 辅助类** —— 那是非 MAUI 的 .NET Android 模式。

## 意图路由

根据用户的请求，在回复之前先加载对应的参考文件：

- **从零开始集成 BarcodeAr、配置设置、自定义高亮或批注、处理会话更新、自定义反馈或接入点击交互**（例如“在我的 MAUI 应用中添加 MatrixScan AR”、“在 .NET MAUI 中配置条码 AR 扫描”、“在 MAUI 中为每个被追踪的条码显示矩形高亮”、“在 MAUI 中显示包含条码数据的信息批注”、“在 MAUI BarcodeAr 中关闭提示音”、“在 MAUI 中响应高亮点击事件”、“在 MAUI 中切换为圆形高亮”、“添加 BarcodeArView 后我的 MAUI 预览黑屏”）→ 阅读 [references/integration.md](references/integration.md) 并遵循其中的说明。
- **高级 AR 主题 —— 带操作按钮的弹出框批注、批注上的监听器接口（信息批注页眉/页脚/正文点击、弹出框按钮点击）、在 `BarcodeArFeedback` 上组合自定义 `Feedback` 对象（振动 + 声音），以及按批注点击路由**（例如“在 MAUI 中点击条码时显示包含三个操作按钮的弹出框”、“在 MAUI 中处理信息批注右侧图标的点击事件”、“在 MAUI 中点击条码时播放自定义提示音”、“我需要在 MAUI 中使用弹出框批注监听器”）→ 在阅读 `integration.md` 之后阅读 [references/advanced.md](references/advanced.md)。
- **迁移或升级现有的 MatrixScan AR MAUI 集成**（例如“从 v7 升级到 v8”、“将 Scandit .NET MAUI SDK 升级到 v8”、“MAUI 中 BarcodeAr 在不同 SDK 版本间有哪些变更”、“迁移到 8.x 时是否需要修改 BarcodeAr MAUI 代码”）→ 阅读 [references/migration.md](references/migration.md) 并遵循其中的说明。

## API 使用策略

仅使用下方 Scandit 参考文档中明确记录的 API。不要臆造或猜测方法签名、参数或属性名。如果不确定某个 API 是否存在或如何调用 —— 或者遇到编译错误 —— 请在回复前先获取相应的参考页面。不要让用户自己去查文档。作答完成后，务必附上相关链接，方便用户进一步查阅。

**切勿自行拼接或猜测文档 URL。** 当你需要查找某个特定类或属性的 API 页面时：
1. 首先检查你已获取的页面是否包含指向该目标的直接超链接 —— 主题页面通常会直接链接到相关的 API 符号。在获取页面的提示中，务必同时请求正文内容和链接。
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
| 快速入门（Android 目标） | [Get Started (.NET for Android)](https://docs.scandit.com/sdks/net/android/matrixscan-ar/get-started/) |
| 快速入门（iOS 目标） | [Get Started (.NET for iOS)](https://docs.scandit.com/sdks/net/ios/matrixscan-ar/get-started/) |
| 高级主题（自定义高亮、自定义批注、点击交互、弹出框、过滤器） | [Android Advanced Configurations](https://docs.scandit.com/sdks/net/android/matrixscan-ar/advanced/) · [iOS Advanced Configurations](https://docs.scandit.com/sdks/net/ios/matrixscan-ar/advanced/) |
| 主要 SDK 版本间迁移 | Android：[7 → 8](https://docs.scandit.com/sdks/net/android/migrate-7-to-8/) · iOS：[7 → 8](https://docs.scandit.com/sdks/net/ios/migrate-7-to-8/) |
| 完整 API 参考 | [BarcodeAr API (.NET Android)](https://docs.scandit.com/data-capture-sdk/dotnet.android/barcode-capture/api.html) · [BarcodeAr API (.NET iOS)](https://docs.scandit.com/data-capture-sdk/dotnet.ios/barcode-capture/api.html) |

> Scandit 按底层目标框架（`dotnet.android` 和 `dotnet.ios`）分别发布 .NET API 参考。对于 MAUI 项目，这两份页面均适用 —— 跨平台的 `BarcodeAr` / `BarcodeArSettings` / 提供程序 / 高亮 / 批注 API 在二者之间完全一致，但平台特定说明记录在各自的 TFM 页面中。MAUI 专属的 API（`Scandit.DataCapture.Barcode.Ar.UI.Maui.BarcodeArView` XAML 控件、`UseScanditBarcode(c => c.AddBarcodeArView())` 构建器扩展以及 `OnAppearing`/`OnDisappearing` 生命周期钩子）并未收录在分 TFM 的 API 参考中 —— 它们仅在本技能的 [references/integration.md](references/integration.md) 中涵盖。

## 本技能涵盖的 API 范围

在编写或审查代码之前，请先阅读 [references/integration.md](references/integration.md) 末尾的“API surface this skill covers”章节。其中列出了本技能涵盖的每一个类与成员、其他平台文档中有记载但此处不存在的 API，以及各平台之间的绑定差异。切勿输出既不在该章节中也不在官方 API 参考中的 API。
