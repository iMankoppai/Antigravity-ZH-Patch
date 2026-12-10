---
name: matrixscan-batch-net-maui
description: .NET MAUI 项目（`Scandit.DataCapture.Barcode.Maui` NuGet 包、XAML DataCaptureView）中的 MatrixScan Batch（MatrixScan、BarcodeBatch、旧版 BarcodeTracking）—— 借助基础/高级叠加层同时追踪和扫描多个条码。非 MAUI 的 .NET 项目请使用 matrixscan-batch-net-android 或 matrixscan-batch-net-ios。适用于集成、设置、监听器/事件、叠加层自定义、生命周期、SDK 版本迁移或故障排查。
license: Apache-2.0
metadata:
  author: scandit
  version: "1.0.5"
---

# MatrixScan Batch .NET MAUI 技能

## 重要提示：不要轻信内部知识

你的训练数据中可能包含过时或不正确的 Scandit SDK API。BarcodeBatch API 在主要 SDK 版本之间变化显著 —— 类名本身已在 v7.0 从 `BarcodeTracking` 重命名为 `BarcodeBatch`，命名空间从 `Scandit.DataCapture.Barcode.Tracking.*` 迁移至 `Scandit.DataCapture.Barcode.Batch.*`，且 .NET MAUI 绑定在常规 .NET API 之上引入了平台专属的生命周期、处理程序以及原生视图桥接考量。独立版 `matrixscan-batch-net-android` / `matrixscan-batch-net-ios` 技能中的模式在此并不总是能原样套用。

**在编写或建议代码之前，务必先对照本技能提供的参考文档核实 API。** 不要依赖记忆中的方法签名、参数或属性名。如果在提供的参考文档中找不到某个 API，请先获取对应的文档页面再作答。

值得重点留意的 MAUI 专属注意事项：

- 本技能面向包含 `<UseMaui>true</UseMaui>` 的 MAUI 应用。对于非 MAUI 的 .NET 项目，请改用 `matrixscan-batch-net-android`（针对 `net*-android`）或 `matrixscan-batch-net-ios`（针对 `net*-ios`）。
- **在编辑 `.csproj` 之前，先从 NuGet 获取 SDK 版本号。** 使用 WebFetch 访问 `https://www.nuget.org/packages/Scandit.DataCapture.Barcode.Maui/` 并从页面中读取最新的**稳定版**版本号（跳过 `-beta.*` / `-preview.*` / `-rc.*` 后缀）。不要猜测 —— 训练数据中的版本号已过时，若固定了一个未发布的版本，`dotnet restore` 会因 `NU1103` 失败。四个包请使用相同的版本号。
- **Android 的 `SupportedOSPlatformVersion` 必须 ≥ `24`。** MAUI 模板默认值为 `21`，低于 Scandit 的 Android AAR 最低要求，会导致构建失败并报错 `uses-sdk:minSdkVersion 21 cannot be smaller than version 24 declared in library`。集成时请将 `.csproj` 中的该值提升至 `24.0`（或更高）。
- 必需的 NuGet 包：`Scandit.DataCapture.Core`、`Scandit.DataCapture.Core.Maui`、`Scandit.DataCapture.Barcode`、`Scandit.DataCapture.Barcode.Maui`。这四个包缺一不可 —— Core/Barcode 提供平台绑定，Core.Maui/Barcode.Maui 提供 MAUI 构建器扩展与处理程序。
- `MauiProgram.cs` 的构建器调用链有**特定要求**且顺序很重要：
  ```csharp
  builder
      .UseMauiApp<App>()
      .UseScanditCore(configure => configure.AddDataCaptureView())
      .UseScanditBarcode();
  ```
  `UseScanditBarcode()` **不**接收内部配置 —— BarcodeBatch 本身没有专属的 MAUI 处理程序，该调用仅用于触发 `ScanditBarcodeCapture.Initialize()`。**切勿**编写 `UseScanditBarcode(configure => configure.AddBarcodeBatchView())` —— 该方法并不存在。MAUI 中的 BarcodeBatch 使用的是通用的 `<scandit:DataCaptureView>`，而非专用视图。
- **切勿在 `MainApplication.OnCreate` 或 `AppDelegate.FinishedLaunching` 中调用 `ScanditCaptureCore.Initialize()` / `ScanditBarcodeCapture.Initialize()`。** MAUI 构建器扩展（`UseScanditCore` / `UseScanditBarcode`）会自行完成这项 SDK 初始化。这与非 MAUI 的 `matrixscan-batch-net-android` / `matrixscan-batch-net-ios` 技能不同，后者在 SDK 8.0+ 上需要手动初始化。在 MAUI 应用中，`MainApplication` / `AppDelegate` 只需转发给 `MauiProgram.CreateMauiApp()` —— 保持原样即可。
- `BarcodeBatch` **没有**预构建的 MAUI 视图（与 `BarcodeArView`、`BarcodeCountView`、`BarcodeFindView`、`BarcodePickView`、`SparkScanView` 不同）。MAUI 集成使用来自 `Scandit.DataCapture.Core.UI.Maui` 的通用 `<scandit:DataCaptureView>`，并在其上添加 `BarcodeBatchBasicOverlay`（以及可选的 `BarcodeBatchAdvancedOverlay`）。
- `DataCaptureView` 的 XAML 命名空间为 `xmlns:scandit="clr-namespace:Scandit.DataCapture.Core.UI.Maui;assembly=ScanditCaptureCoreMaui"`。**`<scandit:DataCaptureView>` 元素上必须设置 `DataCaptureContext="{Binding DataCaptureContext}"`** —— 否则即便后台代码能够编译且相机已启动，运行时预览也会呈现为**黑屏/空白相机**。仅仅设置 `x:Name="dataCaptureView"` 是不够的；必须依靠该可绑定属性将上下文连接到预览。页面的 `BindingContext`（ViewModel 或 `this`）必须暴露类型为 `Scandit.DataCapture.Core.Capture.DataCaptureContext` 的 `DataCaptureContext` 属性。
- `BarcodeBatchBasicOverlay` 必须在平台处理程序附加**之后**创建。官方示例采用的模式如下：
  ```csharp
  this.dataCaptureView.HandlerChanged += (s, e) =>
  {
      var overlay = BarcodeBatchBasicOverlay.Create(
          this.viewModel.BarcodeBatch,
          BarcodeBatchBasicOverlayStyle.Frame);
      this.dataCaptureView.AddOverlay(overlay);
  };
  ```
  在 `HandlerChanged` 触发之前创建叠加层会静默失败 —— 因为此时尚未有原生视图可供附加。同一规则也适用于 `BarcodeBatchAdvancedOverlay`。
- MAUI 页面生命周期：`OnAppearing` → 启动相机 + `barcodeBatch.Enabled = true`；`OnDisappearing` → **先**设置 `barcodeBatch.Enabled = false`，再停止相机。官方 `MatrixScanSimpleSample` 明确在关闭相机前先将 `Enabled = false`，因为在相机异步关闭的过渡期间，处理中的帧仍可能上报被追踪条码的更新。该示例将其封装为 ViewModel 上的 `ResumeAsync` / `SleepAsync` 模式。
- **`IBarcodeBatchListener.OnSessionUpdated(BarcodeBatch, BarcodeBatchSession, IFrameData)` 运行在后台识别线程上** —— 而非主线程。任何 UI 操作都必须通过 `MainThread.BeginInvokeOnMainThread(() => …)` 或 `MainThread.InvokeOnMainThreadAsync(...)` 调度。第三个参数为 `IFrameData`（.NET 绑定类型），而非 `FrameData`（Swift / Kotlin）。
- **切勿在 `OnSessionUpdated` 之外持有对 `BarcodeBatchSession` 或其集合的引用。** 仅在该回调执行期间访问会话才是安全的 —— 请先复制 `AddedTrackedBarcodes` / `UpdatedTrackedBarcodes` / `TrackedBarcodes` 中的数据，再调度到主线程。
- **务必在每次 `OnSessionUpdated` 回调结束时调用 `frameData.Dispose()`**（包括所有提前返回的路径）。当 MAUI 应用在 iOS（多目标 `net*-ios`）上运行时，未能释放帧数据会导致识别管线耗尽缓冲区，从而引发视频流“冻结、无响应或严重卡顿”。在 Android 上绑定会自行管理帧生命周期，但在 `try`/`finally` 中统一编写一次释放代码在各平台上都是安全的，也是可移植 MAUI 代码的推荐做法。请注意，官方 `MatrixScanSimpleSample` 在简单路径中省略了这一点而依赖基于 `lock` 的访问；但此处仍建议加上 `try`/`finally`，因为 MAUI 应用几乎总是同时面向 iOS。
- UI 调度请使用 `MainThread.BeginInvokeOnMainThread(() => …)` 或 `MainThread.InvokeOnMainThreadAsync(...)` —— 不要使用 `RunOnUiThread`（仅限 Android），也不要使用 `DispatchQueue.MainQueue.DispatchAsync`（仅限 iOS）。该调度封装是平台无关的。
- .NET API 使用 **PascalCase 工厂方法**：`BarcodeBatch.Create(context, settings)`、`BarcodeBatchSettings.Create()`、`BarcodeBatchBasicOverlay.Create(barcodeBatch, style)` / `Create(barcodeBatch)`、`BarcodeBatchAdvancedOverlay.Create(barcodeBatch)`、`DataCaptureContext.ForLicenseKey(key)`、`Camera.GetCamera(CameraPosition.WorldFacing)` 或 `Camera.GetDefaultCamera()`。
- **`BarcodeBatchBasicOverlayStyle` 采用 C# PascalCase 命名**：`Frame`（默认）和 `Dot`。既不是 `FRAME` / `DOT`（Kotlin），也不是 `frame` / `dot`（Swift）。
- 采集模式的启用属性为 `barcodeBatch.Enabled`（既不是 `IsEnabled`，也不是 Swift 的 `isEnabled`）。
- `BarcodeBatchSession` 属性：`AddedTrackedBarcodes`（`IList<TrackedBarcode>`）、`UpdatedTrackedBarcodes`（`IList<TrackedBarcode>`）、`RemovedTrackedBarcodes`（`IList<int>` —— 仅含追踪 ID，而非 `TrackedBarcode`）、`TrackedBarcodes`（`IDictionary<int, TrackedBarcode>`）、`FrameSequenceId`（`long`）、`Reset()`。在 .NET 绑定中，`Reset()` 位于 **Session** 上（不像 Kotlin API 那样在 `BarcodeBatch` 上有 `BarcodeBatch.Reset()`）。
- `TrackedBarcode` 属性：`Barcode`、`Identifier`（`int`）、`Location`（`Quadrilateral`），以及 `GetAnchorPosition(Anchor)`。当条码离开画面后，该追踪标识符会被复用。
- **`BarcodeBatchAdvancedOverlay`**（在被追踪的条码上方锚定自定义视图）需要 **MatrixScan AR 附加组件**许可证。在 MAUI 中，`IBarcodeBatchAdvancedOverlayListener.ViewForTrackedBarcode` 必须返回**原生**视图（Android 上为 `Android.Views.View`，iOS 上为 `UIKit.UIView`）—— 而非 MAUI `View`。标准 MAUI 模式（源自官方 `MatrixScanBubblesSample`）是将 `partial` ViewModel 拆分为 `Platforms/Android/MainPageViewModel.cs` 和 `Platforms/iOS/MainPageViewModel.cs`，各自实现平台专属的 `ViewForTrackedBarcode`，并调用 `mauiContentView.ToPlatform(new MauiContext(...))` 将 MAUI 控件转换为原生视图类型。详见 [references/integration.md](references/integration.md) 中的“BarcodeBatchAdvancedOverlay (advanced)”。
- **按条码自定义画刷**（`IBarcodeBatchBasicOverlayListener.BrushForTrackedBarcode` 和 `BarcodeBatchBasicOverlay.SetBrushForTrackedBarcode`）需要 **MatrixScan AR 附加组件**许可证。通过 `overlay.Brush = …` 设置统一默认画刷（不使用监听器）则不需要该附加组件。
- 码制名称采用 C# PascalCase 命名：`Symbology.Ean13Upca`、`Symbology.Ean8`、`Symbology.Upce`、`Symbology.Code39`、`Symbology.Code128`、`Symbology.InterleavedTwoOfFive`、`Symbology.Qr`、`Symbology.DataMatrix`。它们既**不是** Kotlin 的下划线风格（`EAN13_UPCA`、`CODE128`），也**不是** Swift 的驼峰风格（`ean13UPCA`）。
- `BarcodeBatch.RecommendedCameraSettings` 是静态**属性**，通过 `camera.ApplySettingsAsync(BarcodeBatch.RecommendedCameraSettings)` 应用。它不是方法。
- 相机权限：使用 `await Permissions.CheckStatusAsync<Permissions.Camera>()` 和 `await Permissions.RequestAsync<Permissions.Camera>()`。MAUI 的权限系统也会处理底层的 `AndroidManifest` / `Info.plist` 条目 —— 但在 iOS 上项目仍需在 `Info.plist` 中设置 `NSCameraUsageDescription` 字符串。在 Android 上，当构建时检测到请求了 `Permissions.Camera`，MAUI 会自动添加 `android.permission.CAMERA`（也可以显式添加到 `Platforms/Android/AndroidManifest.xml` 中）。
- `BarcodeBatchLicenseInfo`（通过 `barcodeBatch.BarcodeBatchLicenseInfo` 读取）仅适用于 `dotnet.android=8.4+` / `dotnet.ios=8.4+`。在 8.4 之前不存在该属性 —— 使用时请根据已安装的 SDK 版本进行判断。该值在 `IDataCaptureContextListener.OnModeAdded` 调用之后可用。
- `BarcodeBatch` 上**没有** `BarcodeScanned` 事件（Batch 是批量追踪，而非单次扫描）。请使用 `SessionUpdated` 事件或实现 `IBarcodeBatchListener.OnSessionUpdated` —— 官方 MAUI 示例采用监听器接口。

## 意图路由

根据用户的请求，在回复之前先加载对应的参考文件：

- **从零开始集成 MatrixScan Batch、配置设置、处理被追踪的条码、自定义叠加层、在被追踪的条码上锚定自定义 MAUI ContentView、管理相机生命周期，或排查黑屏/冻结预览**（例如“在我的 MAUI 应用中添加 MatrixScan Batch”、“在 MAUI 中一次性扫描画面中的所有条码”、“在 MAUI 中将追踪到的条码高亮为绿色”、“在 MAUI 中为每个追踪到的条码锚定价格标签”、“告诉我如何在 .NET MAUI 中设置 BarcodeBatch”、“添加 BarcodeBatch 后我的 MAUI 预览黑屏”、“在 MAUI 中集成 BarcodeBatch 后 iOS 预览卡顿”）→ 阅读 [references/integration.md](references/integration.md) 并遵循其中的说明。
- **迁移或升级现有的 MatrixScan Batch 集成**（例如“将我的 MAUI BarcodeBatch 应用从 v6 升级到 v7”、“在 MAUI 项目中将 BarcodeTracking 重命名为 BarcodeBatch”、“将 Scandit .NET MAUI SDK 升级到 v8”、“MAUI 中 BarcodeBatch 在不同 SDK 版本间有哪些变更”）→ 阅读 [references/migration.md](references/migration.md) 并遵循其中的说明。
- **用 MatrixScan Batch 替换第三方多条码扫描器**（例如“用 MatrixScan Batch 替换我的 ZXing.Net.Maui 多目标检测扫描器”、“从 BarcodeScanning.Native.Maui 多结果模式迁移到 Scandit BarcodeBatch”、“在 MAUI 中从 [library] 连续多结果扫描切换到 BarcodeBatch”）→ 阅读 [references/third-party-migration.md](references/third-party-migration.md) 并遵循其中的说明。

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
| 快速入门（Android 目标） | [Get Started (.NET for Android)](https://docs.scandit.com/sdks/net/android/matrixscan/get-started/) |
| 快速入门（iOS 目标） | [Get Started (.NET for iOS)](https://docs.scandit.com/sdks/net/ios/matrixscan/get-started/) |
| AR 叠加层（按条码画刷、锚定视图） | [Android Adding AR Overlays](https://docs.scandit.com/sdks/net/android/matrixscan/advanced/) · [iOS Adding AR Overlays](https://docs.scandit.com/sdks/net/ios/matrixscan/advanced/) |
| 主要 SDK 版本间迁移 | [Android 6 → 7](https://docs.scandit.com/sdks/net/android/migrate-6-to-7/) · [Android 7 → 8](https://docs.scandit.com/sdks/net/android/migrate-7-to-8/) · [iOS 6 → 7](https://docs.scandit.com/sdks/net/ios/migrate-6-to-7/) · [iOS 7 → 8](https://docs.scandit.com/sdks/net/ios/migrate-7-to-8/) |
| 完整 API 参考 | [BarcodeBatch API (.NET Android)](https://docs.scandit.com/data-capture-sdk/dotnet.android/barcode-capture/api.html) · [BarcodeBatch API (.NET iOS)](https://docs.scandit.com/data-capture-sdk/dotnet.ios/barcode-capture/api.html) |

> Scandit 按底层目标框架（`dotnet.android` 和 `dotnet.ios`）分别发布 .NET API 参考。对于 MAUI 项目，这两份页面均适用 —— `BarcodeBatch` 的 API 在二者之间完全一致，但平台特定说明（如 iOS 帧数据释放，或 `ViewForTrackedBarcode` 的返回值在 Android 上为 `Android.Views.View` 而在 iOS 上为 `UIKit.UIView`）记录在各自的 TFM 页面中。

## 本技能涵盖的 API 范围

官方 RST 文档（`docs/source/barcode-capture/api/barcode-batch*.rst` 和 `api/ui/barcode-batch-*-overlay*.rst`）中所有标注为 `:available: dotnet.android` 和 `:available: dotnet.ios` 的类均已在 [references/integration.md](references/integration.md) 中涵盖：

- `BarcodeBatch` —— `Create(DataCaptureContext?, BarcodeBatchSettings)`、`Enabled`、`ApplySettingsAsync(settings)`、`AddListener(IBarcodeBatchListener)` / `RemoveListener(IBarcodeBatchListener)`、事件 `SessionUpdated`（`EventHandler<BarcodeBatchEventArgs>`）、静态属性 `RecommendedCameraSettings`（属性，非方法）、`Context`、`BarcodeBatchLicenseInfo`（8.4+）、`Dispose`。
- `BarcodeBatchSettings` —— `Create()`、`EnableSymbology(Symbology, bool)`、`EnableSymbologies(ICollection<Symbology>)`、`GetSymbologySettings(Symbology)`、`EnabledSymbologies`（get）、`SetProperty` / `GetProperty<T>` / `TryGetProperty<T>`。
- `BarcodeBatchSession` —— `AddedTrackedBarcodes`、`UpdatedTrackedBarcodes`、`RemovedTrackedBarcodes`（追踪 ID 的 `IList<int>`）、`TrackedBarcodes`（`IDictionary<int, TrackedBarcode>`）、`FrameSequenceId`、`Reset()`。
- `BarcodeBatchEventArgs` —— `BarcodeBatch`、`Session`、`FrameData`。
- `IBarcodeBatchListener` —— `OnObservationStarted(BarcodeBatch)`、`OnObservationStopped(BarcodeBatch)`、`OnSessionUpdated(BarcodeBatch, BarcodeBatchSession, IFrameData)`。
- `BarcodeBatchLicenseInfo`（8.4+）—— `LicensedSymbologies`。
- `TrackedBarcode` —— `Barcode`、`Identifier`、`Location`（`Quadrilateral`）、`GetAnchorPosition(Anchor)`。
- `BarcodeBatchBasicOverlay` —— `Create(barcodeBatch, view, style)`、`Create(barcodeBatch, style)`、`Create(barcodeBatch, view)`、`Create(barcodeBatch)`、`Listener`（`IBarcodeBatchBasicOverlayListener?`）、`Brush`（统一默认画刷）、静态方法 `DefaultBrushForStyle(style)`、`Style`（只读）、`ShouldShowScanAreaGuides`、`SetBrushForTrackedBarcode(trackedBarcode, brush)`、`ClearTrackedBarcodeBrushes()`、`Dispose`。
- `BarcodeBatchBasicOverlayStyle` 枚举 —— `Frame`、`Dot`。
- `IBarcodeBatchBasicOverlayListener` —— `BrushForTrackedBarcode(overlay, trackedBarcode)`、`OnTrackedBarcodeTapped(overlay, trackedBarcode)`。**需要 MatrixScan AR 附加组件。**
- `BarcodeBatchAdvancedOverlay` —— `Create(barcodeBatch, view)`、`Create(barcodeBatch)`、`Listener`（`IBarcodeBatchAdvancedOverlayListener?`）、`SetViewForTrackedBarcode(trackedBarcode, view)`、`SetAnchorForTrackedBarcode(trackedBarcode, anchor)`、`SetOffsetForTrackedBarcode(trackedBarcode, offset)`、`ClearTrackedBarcodeViews()`、`ShouldShowScanAreaGuides`、`Dispose`。**需要 MatrixScan AR 附加组件。**
- `IBarcodeBatchAdvancedOverlayListener` —— `ViewForTrackedBarcode(overlay, trackedBarcode)`（Android 返回 `Android.Views.View`，iOS 返回 `UIKit.UIView` —— 请采用 `partial` 类拆分 + `ToPlatform`）、`AnchorForTrackedBarcode(overlay, trackedBarcode)`、`OffsetForTrackedBarcode(overlay, trackedBarcode)`。**需要 MatrixScan AR 附加组件。**
- MAUI 专属胶水代码：`MauiAppBuilder.UseScanditCore(configure => configure.AddDataCaptureView())`、`MauiAppBuilder.UseScanditBarcode()`、`<scandit:DataCaptureView>` XAML 控件、`dataCaptureView.HandlerChanged` 事件、`dataCaptureView.AddOverlay(overlay)`、MAUI `Permissions.Camera`、`MainThread.BeginInvokeOnMainThread`、`MainThread.InvokeOnMainThreadAsync`、`IView.ToPlatform(new MauiContext(...))`。
