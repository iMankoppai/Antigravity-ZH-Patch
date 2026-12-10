---
name: matrixscan-count-net-maui
description: .NET MAUI 项目（<UseMaui>true</UseMaui>、Scandit.DataCapture.Barcode.Maui NuGet 包）中的 MatrixScan Count（BarcodeCount）—— 借助 BarcodeCountView XAML 控件与采集/收货清单实现计数/收货工作流。非 MAUI 的 .NET 项目请使用 matrixscan-count-net-android 或 matrixscan-count-net-ios。适用于集成、XAML 与构建器链配置、结果处理、UI 自定义、SDK 版本迁移或计数工作流故障排查。
license: Apache-2.0
metadata:
  author: scandit
  version: "1.0.4"
---

# MatrixScan Count .NET MAUI 技能

## 重要提示：不要轻信内部知识

你的训练数据中可能包含过时或不正确的 Scandit SDK API。.NET 绑定与 Kotlin/Java 和 Swift 原生 SDK 存在差异（使用工厂方法替代构造函数、PascalCase 成员命名、与监听器接口并存的 C# 事件），而 .NET MAUI 集成又在此基础上引入了自身专属的处理程序/XAML/生命周期考量。独立版 `matrixscan-count-net-android` / `matrixscan-count-net-ios` 技能中的模式在此并不总是能原样套用 —— 且 MAUI 的 `BarcodeCountView` 接线方式与非 MAUI 原生视图**截然不同**。

**在编写或建议代码之前，务必先对照本技能提供的参考文档核实 API。** 不要依赖记忆中的方法签名、参数或属性名。如果在提供的参考文档中找不到某个 API，请先获取对应的文档页面再作答。

值得重点留意的 MAUI 专属注意事项（从 MatrixScan Batch、SparkScan 或原生 Android/iOS Count 技能套用模式时最容易出错的地方）：

- 本技能面向包含 `<UseMaui>true</UseMaui>` 的 MAUI 应用。对于非 MAUI 的 .NET 项目，请改用 `matrixscan-count-net-android`（针对 `net*-android`）或 `matrixscan-count-net-ios`（针对 `net*-ios`）—— 在那些项目中视图是以原生方式承载的（添加到 `FrameLayout` / `UIView`），与 MAUI XAML 控件完全不同。
- **BarcodeCount 的 MAUI 构建器调用链为 `.UseScanditCore().UseScanditBarcode(configure => configure.AddBarcodeCountView())`。** `UseScanditCore` **不**接收 lambda；`UseScanditBarcode` **必须**接收包含 `AddBarcodeCountView()` 的 lambda。这与 **SparkScan 的形态相同**（`AddSparkScanView`），与 BarcodeBatch / BarcodeCapture 的调用链**正好相反**（后者为 `.UseScanditCore(c => c.AddDataCaptureView()).UseScanditBarcode()`）。**切勿**为 BarcodeCount 编写 `AddDataCaptureView()` —— 它拥有自己的预构建 MAUI 处理程序，且**不**使用通用的 `<scandit:DataCaptureView>`。
- **XAML 命名空间为 `clr-namespace:Scandit.DataCapture.Barcode.Count.UI.Maui;assembly=ScanditBarcodeCaptureMaui`。** 注意 `assembly=ScanditBarcodeCaptureMaui`（不含点号）—— NuGet 包名为 `Scandit.DataCapture.Barcode.Maui`，但其生成的程序集名称为 `ScanditBarcodeCaptureMaui`。该控件为 `<scandit:BarcodeCountView>`，区别于 SparkScan 的 `<scandit:SparkScanView>` 和通用的 `<scandit:DataCaptureView>`。
- **`<scandit:BarcodeCountView>` 必须绑定两个属性：`DataCaptureContext` 和 `BarcodeCount`。** 二者均为 `OneTime` 可绑定属性 —— 请将它们绑定到 ViewModel 属性（`DataCaptureContext="{Binding DataCaptureContext}"`、`BarcodeCount="{Binding BarcodeCount}"`）。缺少其中任意一项都会导致预览黑屏且无法开始计数。仅设置 `x:Name` 并**不会**完成接线。
- **视图样式属性为 `ViewStyle`，而非 `Style`，且其默认值为 `Dot`。** 在 XAML 中请写 `ViewStyle="Icon"`（或 `ViewStyle="Dot"`）。`Style` 是 MAUI `VisualElement` 的标准属性，设置它对计数 UI 没有任何作用。`ViewStyle` 是 `OneTime` 属性 —— 请在创建时通过 XAML 设置，不要在后续代码中修改。
- **相机由你自己管理 —— `BarcodeCountView` 不拥有相机。** 这是与 MAUI 中 SparkScan 的最大区别（在 SparkScan 中，`SparkScanView` 通过 `OnAppearing()`/`OnDisappearing()` 驱动相机）。对于 BarcodeCount，你必须：获取 `Camera.GetDefaultCamera(BarcodeCount.RecommendedCameraSettings)`、调用 `dataCaptureContext.SetFrameSourceAsync(camera)`，并在页面的 `OnAppearing` / `OnDisappearing` 中通过 `camera.SwitchToDesiredStateAsync(FrameSourceState.On/Off)` 切换相机状态。MAUI 的 `BarcodeCountView` **没有** `OnAppearing()`/`OnDisappearing()`/`StartScanning()` 方法 —— 切勿调用它们（那些属于 SparkScanView）。
- **必须将 `barcodeCount.Enabled`（get/set `bool`）设为 `true`** 才能处理帧数据。恢复时将其设为 `true`，暂停时（可选）设为 `false`。
- **`BarcodeCount` 通过工厂方法创建，而非 `new`**：`BarcodeCount.Create(dataCaptureContext, settings)`（也提供无上下文的重载 `BarcodeCount.Create(settings)`）。编写 `new BarcodeCount(...)` 会导致编译错误 —— 其构造函数是私有的。`BarcodeCountSettings` **确实**直接使用 `new BarcodeCountSettings()`。
- **列表 / 退出 / 单次扫描按钮事件位于 MAUI `BarcodeCountView` 上，但仅在原生处理程序附加之后才会触发。** 请在 `dataCaptureView.HandlerChanged`（或 `HandlerReady`）处理程序中订阅它们，与官方 `MatrixScanCountSimpleSample` 保持一致 —— 在处理程序尚不存在的构造函数中订阅会静默失效。这些事件分别是 `ListButtonTapped`（`ListButtonTappedEventArgs`）、`ExitButtonTapped`（`ExitButtonTappedEventArgs`）和 `SingleScanButtonTapped`（`SingleScanButtonTappedEventArgs`）；它们的事件参数类型位于**非 MAUI** 命名空间 `Scandit.DataCapture.Barcode.Count.UI` 中。
- **`IBarcodeCountListener` 有三个方法：** `OnScan(BarcodeCount, BarcodeCountSession, IFrameData)`、`OnObservationStarted(BarcodeCount)`、`OnObservationStopped(BarcodeCount)`。地道的 C# 替代方案是 **`barcodeCount.Scanned` 事件**（`EventHandler<BarcodeCountEventArgs>`），它仅对应 `OnScan`。官方 MAUI 示例在 ViewModel 上订阅了 `Scanned` 事件。
- **`Scanned` / `OnScan` 在每个扫描阶段触发一次，且运行在后台线程上。** 请立即从会话中复制你所需的条码（`session.RecognizedBarcodes.ToList()` / `[.. session.RecognizedBarcodes]`）；`BarcodeCountSession` 在回调之外**不再有效**。UI 更新请通过 `MainThread.BeginInvokeOnMainThread(...)` 调度 —— 不要使用 `RunOnUiThread`（仅限 Android），也不要使用 `DispatchQueue.MainQueue`（仅限 iOS）。
- **`BarcodeCountSession` 以 `IList<Barcode>` 形式暴露 `RecognizedBarcodes` 和 `AdditionalBarcodes`** —— 它们是普通已解码条码，而非被追踪条码的增量变更。该会话上没有 `AddedTrackedBarcodes` / `RemovedTrackedBarcodes`（那些属于 Batch 会话）。此外还提供 `FrameSequenceId`、`Reset()` 和 `GetSpatialMap()`。
- **`BarcodeCountFeedback` 使用 `Success` 和 `Failure`**（`Core.Common.Feedback.Feedback`）。无参构造函数 `new BarcodeCountFeedback()` 为静音；静态属性 `BarcodeCountFeedback.DefaultFeedback`（**属性**，非方法）用于恢复默认设置。
- 码制名称采用 C# PascalCase 命名：`Symbology.Ean13Upca`、`Symbology.Ean8`、`Symbology.Upce`、`Symbology.Code128`、`Symbology.Code39`、`Symbology.Qr`、`Symbology.DataMatrix`、`Symbology.InterleavedTwoOfFive`。它们既不是 Kotlin 的下划线风格（`EAN13_UPCA`），也不是 Swift 的驼峰风格（`ean13UPCA`）。
- **采集清单（收货）使用工厂方法：** `BarcodeCountCaptureList.Create(listener, IList<TargetBarcode>)` 和 `TargetBarcode.Create(data, quantity)`。通过 `barcodeCount.SetBarcodeCountCaptureList(list)` 应用它。监听器 `IBarcodeCountCaptureListListener` 包含 `OnObservationStarted()`、`OnObservationStopped()`、`OnCaptureListSessionUpdated(session)`、`OnCaptureListCompleted(session)`。
- **无需手动调用 `ScanditCaptureCore.Initialize()` / `ScanditBarcodeCapture.Initialize()`。** MAUI 构建器扩展（`UseScanditCore` / `UseScanditBarcode`）会自行完成 SDK 8.0+ 的初始化。这与非 MAUI 的 `matrixscan-count-net-android` / `matrixscan-count-net-ios` 技能不同，后者在 SDK 8.0+ 上需要手动初始化。在 MAUI 应用中，`MainApplication` / `AppDelegate` 只需转发给 `MauiProgram.CreateMauiApp()` —— 保持 MAUI 模板默认生成的内容即可。
- 必需的 NuGet 包：`Scandit.DataCapture.Core`、`Scandit.DataCapture.Core.Maui`、`Scandit.DataCapture.Barcode`、`Scandit.DataCapture.Barcode.Maui`。四个包缺一不可 —— Core/Barcode 提供平台绑定，Core.Maui/Barcode.Maui 提供 MAUI 构建器扩展与处理程序。**不要猜测版本号** —— 请通过 `WebFetch` 从 `https://www.nuget.org/packages/Scandit.DataCapture.Barcode.Maui/` 获取最新稳定版，并为四个包使用相同的版本号。
- **Android 的 `SupportedOSPlatformVersion` 必须 ≥ `24`。** MAUI 模板默认值为 `21`，低于 Scandit 的 Android AAR 最低要求，会导致构建失败并报错 `uses-sdk:minSdkVersion 21 cannot be smaller than version 24 declared in library`。请将 `.csproj` 中的该值提升至 `24.0`（或更高）。iOS 最低版本为 `15.0`（与 MAUI 模板默认值一致）。
- **`Platforms/iOS/Info.plist` 中的 iOS `NSCameraUsageDescription` 是必需的** —— 缺少它会导致应用在首次访问相机时崩溃。在 Android 上，当构建时检测到请求了 MAUI 的 `Permissions.Camera`，系统会自动添加 `android.permission.CAMERA`（也可将其显式添加到 `Platforms/Android/AndroidManifest.xml` 中）。

## 意图路由

根据用户的请求，在回复之前先加载对应的参考文件：

- **从零开始集成 BarcodeCount、注册构建器调用链、声明 `<scandit:BarcodeCountView>`、配置设置、接线相机生命周期、处理扫描结果、存储已扫条码、采集/收货清单、空间映射、自定义反馈、列表/退出/单次扫描点击事件、画刷、状态模式、未在清单中操作或排查预览黑屏**（例如“在我的 MAUI 应用中添加 MatrixScan Count”、“在 .NET MAUI 中计数条码”、“点击列表按钮时保存已扫条码”、“在 MAUI 中对照预期清单核对扫描结果”、“关闭提示音”、“使用 Icon 样式”、“我的 MAUI 计数预览黑屏”）→ 阅读 [references/integration.md](references/integration.md) 并遵循其中的说明。
- **迁移或升级现有的 MatrixScan Count MAUI 集成**（例如“将我的 MAUI BarcodeCount 应用从 v7 升级到 v8”、“将 Scandit .NET MAUI SDK 升级到 v8”、“MAUI 中 BarcodeCount 在不同 SDK 版本间有哪些变更”）→ 阅读 [references/migration.md](references/migration.md) 并遵循其中的说明。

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
| 快速入门 | [Get Started (.NET MAUI)](https://docs.scandit.com/sdks/net/maui/matrixscan-count/get-started/) |
| 高级主题（采集清单、状态模式、画刷、工具栏、硬件触发器） | [Advanced (.NET Android)](https://docs.scandit.com/sdks/net/android/matrixscan-count/advanced/) · [(.NET iOS)](https://docs.scandit.com/sdks/net/ios/matrixscan-count/advanced/) —— MAUI 共享两个 TFM |
| 主要 SDK 版本间迁移 | Android：[6 → 7](https://docs.scandit.com/sdks/net/android/migrate-6-to-7/) · [7 → 8](https://docs.scandit.com/sdks/net/android/migrate-7-to-8/) · iOS：[6 → 7](https://docs.scandit.com/sdks/net/ios/migrate-6-to-7/) · [7 → 8](https://docs.scandit.com/sdks/net/ios/migrate-7-to-8/) |
| 完整 API 参考 | [BarcodeCount API (.NET Android)](https://docs.scandit.com/data-capture-sdk/dotnet.android/barcode-capture/api.html) · [BarcodeCount API (.NET iOS)](https://docs.scandit.com/data-capture-sdk/dotnet.ios/barcode-capture/api.html) |

> MAUI 继承了各 TFM 专属的 .NET API。文档中没有单独的 “dotnet.maui” 过滤项 —— 请根据当前调试的目标框架选择 .NET Android 或 .NET iOS API 参考。MAUI 专属的 API 仅限于 XAML 控件（`<scandit:BarcodeCountView>`）、构建器扩展以及 `HandlerChanged` 接线。跨平台的 `BarcodeCount` / `BarcodeCountSettings` / 会话 / 采集清单 / 反馈 API 在两个 TFM 间完全一致。

## 本技能涵盖的 API 范围

官方 RST 文档（`docs/source/barcode-capture/api/barcode-count*.rst` 和 `api/ui/barcode-count-*.rst`）中所有标注为 `:available: dotnet.android` 和/或 `:available: dotnet.ios` 的类，连同 MAUI 专属 API，均已在 [references/integration.md](references/integration.md) 中涵盖：

- **跨平台 Count API**（与单平台 TFM 技能相同）：
  - `BarcodeCount` —— 静态方法 `Create(DataCaptureContext?, BarcodeCountSettings)` / `Create(BarcodeCountSettings)`、`Context`（get）、`Feedback`（get/set）、`Enabled`（get/set）、静态属性 `RecommendedCameraSettings`、`ApplySettingsAsync(BarcodeCountSettings)` → `Task`、`AddListener` / `RemoveListener(IBarcodeCountListener)`、`Reset()`、`StartScanningPhase()`、`EndScanningPhase()`、`SetBarcodeCountCaptureList(BarcodeCountCaptureList)`、`SetAdditionalBarcodes(IList<Barcode>)`、`ClearAdditionalBarcodes()`、`event EventHandler<BarcodeCountEventArgs> Scanned`、`Dispose()`。
  - `BarcodeCountSettings` —— `new BarcodeCountSettings()`、`EnableSymbology(Symbology, bool)`、`EnableSymbologies(ICollection<Symbology>)`、`GetSymbologySettings(Symbology)`、`EnabledSymbologies`（get）、`FilterSettings`（get）、`ExpectsOnlyUniqueBarcodes`（get/set）、`DisableModeWhenCaptureListCompleted`（get/set）、`MappingEnabled`（get/set）、属性包（property bag）。
  - `IBarcodeCountListener` —— `OnScan`、`OnObservationStarted`、`OnObservationStopped`。
  - `BarcodeCountSession` —— `RecognizedBarcodes`（`IList<Barcode>`）、`AdditionalBarcodes`（`IList<Barcode>`）、`FrameSequenceId`（`long`）、`Reset()`、`GetSpatialMap()` / `GetSpatialMap(int, int)`。
  - `BarcodeCountEventArgs` —— `BarcodeCount`、`Session`、`FrameData`。
  - 采集清单（收货）：`BarcodeCountCaptureList.Create(IBarcodeCountCaptureListListener, IList<TargetBarcode>)`；`TargetBarcode.Create(string, int)`；`IBarcodeCountCaptureListListener`；`BarcodeCountCaptureListSession`（`CorrectBarcodes`、`WrongBarcodes`、`MissingBarcodes`、`AdditionalBarcodes`、`AcceptedBarcodes`、`RejectedBarcodes`）。
  - 空间映射：`BarcodeSpatialGrid`、`BarcodeSpatialGridElement`。
  - `BarcodeCountFeedback` —— `new BarcodeCountFeedback()`（静音）、静态属性 `DefaultFeedback`、`Success` / `Failure`。
  - 状态模式：`IBarcodeCountStatusProvider`、`IBarcodeCountStatusProviderCallback`、`BarcodeCountStatus` 枚举、`BarcodeCountStatusItem.Create(...)`、`BarcodeCountStatusResultSuccess/Error/Abort.Create(...)`。
  - `TrackedBarcode`（`Scandit.DataCapture.Barcode.Batch.Data`）—— 供 `IBarcodeCountViewListener`、状态 API 和采集清单会话使用。

- **MAUI 专属 API**（程序集 `ScanditBarcodeCaptureMaui`，命名空间 `Scandit.DataCapture.Barcode.Count.UI.Maui`）：
  - `MauiAppBuilderExtensions.UseScanditCore(this MauiAppBuilder)` —— 仅使用 Count 的应用无需传 lambda。
  - `MauiAppBuilderExtensions.UseScanditBarcode(this MauiAppBuilder, Action<ConfigureBarcode>)` —— lambda 暴露 `AddBarcodeCountView()`。
  - `Scandit.DataCapture.Barcode.Count.UI.Maui.BarcodeCountView` —— MAUI `View` 控件。可绑定属性：`DataCaptureContext`（OneTime）、`BarcodeCount`（OneTime）、`ViewStyle`（OneTime，默认 `Dot`），以及 `ShouldShowListButton` / `ShouldShowExitButton` / `ShouldShowShutterButton` / `ShouldShowFloatingShutterButton` / `ShouldShowSingleScanButton` / `ShouldShowClearHighlightsButton` / `ShouldShowStatusModeButton` / `ShouldShowUserGuidanceView` / `ShouldShowHints` / `ShouldShowToolbar` / `ShouldShowScanAreaGuides` / `ShouldShowListProgressBar` / `ShouldShowTorchControl`、`ShouldDisableModeOnExitButtonTapped`、`TapToUncountEnabled`、`TorchControlPosition`（`Anchor`）、`RecognizedBrush` / `NotInListBrush` / `AcceptedBrush` / `RejectedBrush`（以及静态 `Default*Brush`），以及大量无障碍 / 按钮文案的可绑定字符串属性。非可绑定成员：`Listener`（`IBarcodeCountViewListener?`）、`BarcodeNotInListActionSettings`（get）、`SetToolbarSettings`、`ClearHighlights()`、`SetStatusProvider`、`SetBrushForRecognizedBarcode`/`*NotInList`/`*Accepted`/`*Rejected`、`EnableHardwareTrigger(int?)` + 静态属性 `HardwareTriggerSupported`（仅限 Android）、`HardwareTriggerEnabled`（仅限 iOS）、事件 `ExitButtonTapped` / `ListButtonTapped` / `SingleScanButtonTapped`、`HandlerReady` / `ClearPendingCommands()`。
  - `BarcodeCountViewStyle` 枚举 —— `Icon`、`Dot`。
  - 事件参数（命名空间 `Scandit.DataCapture.Barcode.Count.UI`）：`ExitButtonTappedEventArgs`、`ListButtonTappedEventArgs`、`SingleScanButtonTappedEventArgs`。

### 其他平台有文档记录但 .NET 绑定中不存在 —— 请勿使用

- **`BarcodeCountMappingFlowSettings`** / 映射流程配置 —— 未在 .NET 绑定中暴露。.NET 中的映射仅限于 `BarcodeCountSettings.MappingEnabled` + `BarcodeCountSession.GetSpatialMap()`。
- **`BarcodeCountSessionSnapshot`** —— 没有对应的 .NET 类型。
