---
name: barcode-capture-net-maui
description: .NET MAUI 项目（`<UseMaui>true</UseMaui>`、`Scandit.DataCapture.Barcode.Maui` NuGet）中的 Scandit BarcodeCapture —— 在 MAUI 页面中使用自定义 `<scandit:DataCaptureView>` XAML 控件与叠加层的底层、完全可控条码扫描模式，不含预构建 SparkScan UI（如需 SparkScan 请使用 sparkscan-net-maui）；非 MAUI .NET 项目请使用 barcode-capture-net-android 或 barcode-capture-net-ios。适用于集成、扫描设置、结果处理、生命周期接入、SDK 版本迁移（v6→v7→v8）、替换 ZXing.Net.Maui 或故障排查。
license: Apache-2.0
metadata:
  author: scandit
  version: "1.0.5"
---

# BarcodeCapture .NET MAUI 技能

## 关键提示：切勿依赖内部记忆

你的训练数据中可能包含过时或不准确的 Scandit SDK API。BarcodeCapture API 在主要 SDK 版本之间变化显著——属性可能被重命名、移除或重构。.NET MAUI 绑定在常规 .NET API 之上增加了平台专属的生命周期与处理器（handler）注意事项，因此独立的 `barcode-capture-net-android` / `barcode-capture-net-ios` 技能中的模式并不总是适用。

**在编写或建议代码之前，务必根据本技能提供的参考资料验证 API。**切勿依赖记忆中的方法签名、参数或属性名。如果在提供的参考资料中找不到某个 API，请先获取相关文档页面再作答。

值得特别注意的 MAUI 专属陷阱：

- 本技能面向带有 `<UseMaui>true</UseMaui>` 的 MAUI 应用。对于非 MAUI 的 .NET 项目，请改用 `barcode-capture-net-android` 或 `barcode-capture-net-ios`。
- **编辑 `.csproj` 之前先从 NuGet 获取 SDK 版本。**使用 WebFetch 访问 `https://www.nuget.org/packages/Scandit.DataCapture.Barcode.Maui/`，读取页面上的最新**稳定**版本（跳过 `-beta.*` / `-preview.*` / `-rc.*` 后缀）。切勿猜测——训练数据中的版本已过时，若锁定的版本未发布，`dotnet restore` 会报 `NU1103` 失败。四个包必须使用相同的版本号。
- **Android 的 `SupportedOSPlatformVersion` 必须 ≥ `24`。**MAUI 模板默认为 `21`，低于 Scandit Android AAR 的最低要求，会导致构建失败并报错 `uses-sdk:minSdkVersion 21 cannot be smaller than version 24 declared in library`。集成时请将 `.csproj` 中的该值提升至 `24.0`（或更高）。
- 必需的 NuGet 包：`Scandit.DataCapture.Core`、`Scandit.DataCapture.Core.Maui`、`Scandit.DataCapture.Barcode`、`Scandit.DataCapture.Barcode.Maui`。四个包缺一不可——Core/Barcode 提供平台绑定，Core.Maui/Barcode.Maui 提供 MAUI 构建器扩展与处理器。
- `MauiProgram.cs` 的构建器调用链有**固定要求**，且顺序至关重要：
  ```csharp
  builder
      .UseMauiApp<App>()
      .UseScanditCore(configure => configure.AddDataCaptureView())
      .UseScanditBarcode();
  ```
  `UseScanditBarcode()` **不接受内部 configure 委托**——BarcodeCapture 本身没有 MAUI 处理器，该调用仅用于执行 `ScanditBarcodeCapture.Initialize()`。**切勿**写成 `UseScanditBarcode(configure => configure.AddBarcodeCaptureView())`——该方法并不存在。
- `BarcodeCapture` **没有**预构建的 MAUI 视图（与 `BarcodeArView`、`BarcodeCountView`、`BarcodeFindView`、`BarcodePickView`、`SparkScanView` 不同）。MAUI 集成使用来自 `Scandit.DataCapture.Core.UI.Maui` 的通用 `<scandit:DataCaptureView>`，并在其上添加 `BarcodeCaptureOverlay`。
- `DataCaptureView` 的 XAML 命名空间为 `xmlns:scandit="clr-namespace:Scandit.DataCapture.Core.UI.Maui;assembly=ScanditCaptureCoreMaui"`。**`<scandit:DataCaptureView>` 元素上必须设置 `DataCaptureContext="{Binding DataCaptureContext}"`**——缺少该绑定时，即使后台代码能正常编译且相机已启动，预览在运行时也会呈现**黑屏/空白画面**。仅设置 `x:Name="dataCaptureView"` 是不够的；正是该可绑定属性将上下文连接到预览视图。页面的 `BindingContext`（ViewModel 或 `this`）必须暴露一个类型为 `Scandit.DataCapture.Core.Capture.DataCaptureContext` 的 `DataCaptureContext` 属性。
- `BarcodeCaptureOverlay` 必须在平台处理器挂载**之后**创建。官方示例使用的模式如下：
  ```csharp
  this.dataCaptureView.HandlerChanged += (s, e) =>
  {
      var overlay = BarcodeCaptureOverlay.Create(this.viewModel.BarcodeCapture);
      this.dataCaptureView.AddOverlay(overlay);
  };
  ```
  在 `HandlerChanged` 触发前创建叠加层会静默失败——因为此时尚不存在可挂载的原生视图。
- MAUI 页面生命周期：`OnAppearing` → 启动相机；`OnDisappearing` → 停止相机。官方示例将其封装为 ViewModel 中的 `ResumeAsync` / `SleepAsync` 模式。
- UI 线程分派使用 `MainThread.BeginInvokeOnMainThread(() => …)`——而非 `RunOnUiThread`（Android 专属）或 `DispatchQueue.MainQueue.DispatchAsync`（iOS 专属）。该分派包装器是跨平台的。
- **`MainThread.StartTimer` 并不存在。**`StartTimer` 是 `IDispatcher` 上的扩展方法。若要在延迟后重新启用扫描，请在 `MainThread.BeginInvokeOnMainThread(async () => …)` lambda 内使用 `await Task.Delay(...)`，或调用 `Dispatcher.StartTimer(...)` / `Application.Current.Dispatcher.StartTimer(...)`。详见 [references/integration.md](references/integration.md) 中的“延迟后重新启用”一节。
- 相机权限：使用 `await Permissions.CheckStatusAsync<Permissions.Camera>()` 和 `await Permissions.RequestAsync<Permissions.Camera>()`。MAUI 的权限系统也会处理底层的 `AndroidManifest` / `Info.plist` 条目——但在 iOS 上项目仍需在 `Info.plist` 中设置 `NSCameraUsageDescription` 字符串。在 Android 上，当请求 `Permissions.Camera` 时，MAUI 会在构建时自动添加 `android.permission.CAMERA`（也可以显式添加到 `Platforms/Android/AndroidManifest.xml`）。
- .NET API 使用 **PascalCase 工厂方法**：`BarcodeCapture.Create(context, settings)`、`BarcodeCaptureSettings.Create()`、`BarcodeCaptureOverlay.Create(barcodeCapture, view)` 或 `BarcodeCaptureOverlay.Create(barcodeCapture)`、`DataCaptureContext.ForLicenseKey(key)`、`Camera.GetCamera(CameraPosition.WorldFacing)` 或 `Camera.GetDefaultCamera()`。
- 码制名称采用 C# PascalCase：`Symbology.Ean13Upca`、`Symbology.Ean8`、`Symbology.Code128`、`Symbology.InterleavedTwoOfFive`、`Symbology.Qr`、`Symbology.DataMatrix`。
- 采集模式的启用属性为 `barcodeCapture.Enabled`（不是 `IsEnabled` 或 `isEnabled`）。
- `CodeDuplicateFilter` 的类型是 `TimeSpan`，而**不是** `TimeInterval`。请使用 `CodeDuplicate.DefaultDuplicateFilter`、`CodeDuplicate.ReportDataAndSymbologyOnlyOnce`、`TimeSpan.FromMilliseconds(500)`、`TimeSpan.FromSeconds(2.5)` 或 `TimeSpan.Zero`。
- `BarcodeCapture.RecommendedCameraSettings` 是一个静态**属性**，通过 `camera.ApplySettingsAsync(BarcodeCapture.RecommendedCameraSettings)` 应用。
- 官方 MAUI 示例接入的是事件风格 API（`barcodeCapture.BarcodeScanned += handler`）。在 MAUI ViewModel 代码中优先使用该方式——它更符合 C# 惯用法。如果用户更偏好 `IBarcodeCaptureListener` 接口，同样可以正常工作。
- **向用户展示扫描结果**：调用 `await this.DisplayAlertAsync(title, message, "OK")`——方法名**以 `Async` 结尾**。不带 `Async` 的 `DisplayAlert(string, string, string)` 重载在 MAUI 9 中已废弃并产生 `CS0618` 警告；由于两个重载均可编译，复用 MAUI 9 之前的代码片段时很容易忽略该废弃警告。优先使用此方式（或官方示例使用的 `IMessageService` 包装器），而非在页面上自造 `Label`/`VerticalStackLayout`。等待弹窗关闭的过程会自然阻塞流程，是重新启用扫描（`barcodeCapture.Enabled = true`）的理想时机。内联模式与可注入 `IMessageService` 模式均见 [references/integration.md](references/integration.md) 中的“向用户展示扫描结果”一节。
- iOS 帧数据释放说明：当 MAUI 应用运行在 iOS 上时，如果项目使用 `IBarcodeCaptureListener` 接口，仍应在 `OnBarcodeScanned` 内调用 `frameData.Dispose()`。官方示例使用事件 API，且由于事件参数的生命周期由 SDK 管理而未在其中显式释放帧数据——如果需要在事件处理器内手动释放，请放在 `try`/`finally` 块中，以免抛出异常导致帧数据未被释放。

## 意图路由

根据用户请求，在回复前加载对应的参考文件：

- **从零集成 BarcodeCapture、配置设置、自定义反馈、添加取景器、处理扫描结果或在扫描后执行异步操作**（例如“把 BarcodeCapture 集成到我的 MAUI 应用”、“在 MAUI 中配置条码扫描”、“如何在 MAUI 中使用 Scandit BarcodeCapture”、“过滤重复扫描”、“关闭提示音”、“添加取景器”、“查询条码时暂停扫描”、“在 MAUI 中应在何处创建 BarcodeCaptureOverlay”）→ 阅读 [references/integration.md](references/integration.md) 并遵循其中的说明。
- **迁移或升级现有的 BarcodeCapture 集成**（例如“从 v6 升级到 v7”、“迁移我的 BarcodeCapture”、“将 Scandit .NET MAUI SDK 升级到 v8”、“SDK 版本之间有哪些变更”）→ 阅读 [references/migration.md](references/migration.md) 并遵循其中的说明。
- **使用 BarcodeCapture 替换第三方条码扫描器**（例如“用 BarcodeCapture 替换我的 ZXing.Net.Maui 扫描器”、“从 BarcodeScanning.Native.Maui 迁移到 Scandit”、“从 [library] 切换到 BarcodeCapture”）→ 阅读 [references/third-party-migration.md](references/third-party-migration.md) 并遵循其中的说明。

## API 使用策略

仅使用以下 Scandit 参考资料中明确记录的 API。切勿编造或猜测方法签名、参数或属性名。如果不确定某个 API 是否存在或如何调用——或者遇到编译错误——请先获取相关参考页面再回复。不要让用户自己去查文档。作答后，务必附上相关链接以便用户进一步了解。

**绝不要自行拼凑或猜测文档 URL。**当你需要某个特定类或属性的 API 页面时：
1. 首先检查你已获取的页面是否包含指向该页面的直接超链接——主题页面通常会直接链接到相关的 API 符号。发起抓取请求时务必同时要求提取链接与正文。
2. 如果未找到直接链接，请获取 API 索引页（见下表中的**完整 API 参考**），从中提取实际链接后再访问。

URL 结构可能会有所不同（例如包含 `api/ui/` 子目录），盲目猜测会导致 404 错误。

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
| 快速入门（Android 目标） | [快速入门（.NET for Android）](https://docs.scandit.com/sdks/net/android/barcode-capture/get-started/) |
| 快速入门（iOS 目标） | [快速入门（.NET for iOS）](https://docs.scandit.com/sdks/net/ios/barcode-capture/get-started/) |
| 高级主题（自定义反馈、取景器、区域选择、扫描意图、复合码） | [Android 高级配置](https://docs.scandit.com/sdks/net/android/barcode-capture/advanced/) · [iOS 高级配置](https://docs.scandit.com/sdks/net/ios/barcode-capture/advanced/) |
| 主要 SDK 版本间迁移 | [Android 6 → 7](https://docs.scandit.com/sdks/net/android/migrate-6-to-7/) · [Android 7 → 8](https://docs.scandit.com/sdks/net/android/migrate-7-to-8/) · [iOS 6 → 7](https://docs.scandit.com/sdks/net/ios/migrate-6-to-7/) · [iOS 7 → 8](https://docs.scandit.com/sdks/net/ios/migrate-7-to-8/) |
| 完整 API 参考 | [BarcodeCapture API（.NET Android）](https://docs.scandit.com/data-capture-sdk/dotnet.android/barcode-capture/api.html) · [BarcodeCapture API（.NET iOS）](https://docs.scandit.com/data-capture-sdk/dotnet.ios/barcode-capture/api.html) |

> Scandit 按底层 TFM（`dotnet.android` 和 `dotnet.ios`）分别发布 .NET API 参考文档。对于 MAUI 项目，这两个页面均适用——两者的 API 接口完全一致，但平台专属注意事项（如 iOS 帧数据释放）记录在各自 TFM 页面上。

## 本技能涵盖的 API 范围

官方 RST 文档中标注为 `:available: dotnet.android` 和 `:available: dotnet.ios` 的所有类均已在 [references/integration.md](references/integration.md) 中涵盖：

- `BarcodeCapture` — `Create(context, settings)`、`Create(settings)`、`Enabled`、`PointOfInterest`、`Feedback`、`BarcodeCaptureLicenseInfo`、`Context`、静态属性 `RecommendedCameraSettings`、`ApplySettingsAsync`、`AddListener` / `RemoveListener`、事件 `BarcodeScanned` / `SessionUpdated`。
- `BarcodeCaptureSettings` — `Create()`、`EnableSymbology`、`EnableSymbologies(ICollection<Symbology>)`、`EnableSymbologies(CompositeType)`、`GetSymbologySettings`、`EnabledSymbologies`、`EnabledCompositeTypes`、`CodeDuplicateFilter`、`LocationSelection`、`BatterySaving`、`ScanIntention`、`SetProperty` / `GetProperty<T>` / `TryGetProperty<T>`。
- `BarcodeCaptureFeedback` — 静态属性 `DefaultFeedback`、`Success`。
- `BarcodeCaptureSession` — `NewlyRecognizedBarcode`、`NewlyLocalizedBarcodes`、`FrameSequenceId`、`Reset()`。
- `IBarcodeCaptureListener` — `OnObservationStarted`、`OnObservationStopped`、`OnBarcodeScanned`、`OnSessionUpdated`。
- `BarcodeCaptureEventArgs` — `BarcodeCapture`、`Session`、`FrameData`。
- `BarcodeCaptureLicenseInfo` — `LicensedSymbologies`。
- `BarcodeCaptureOverlay` — `Create(barcodeCapture, view)`、`Create(barcodeCapture)`、`Brush`、静态属性 `DefaultBrush`、`Viewfinder`、`ShouldShowScanAreaGuides`、`SetProperty`。
- MAUI 专属粘合层：`MauiAppBuilder.UseScanditCore(configure => configure.AddDataCaptureView())`、`MauiAppBuilder.UseScanditBarcode()`、`<scandit:DataCaptureView>` XAML 控件、`dataCaptureView.HandlerChanged` 事件、`dataCaptureView.AddOverlay(overlay)`、MAUI `Permissions.Camera`、`MainThread.BeginInvokeOnMainThread`。
