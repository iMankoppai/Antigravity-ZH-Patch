---
name: matrixscan-count-net-ios
description: .NET for iOS 项目（net*-ios、Scandit.DataCapture.Barcode NuGet 包，非 MAUI）中的 MatrixScan Count（BarcodeCount）—— 在 UIViewController 中借助 BarcodeCountView 批量计数/收货条码，支持采集/收货清单、空间映射以及显式管理的相机。MAUI 应用请使用 matrixscan-count-net-maui。适用于集成、设置配置、结果处理、UI 自定义、SDK 版本迁移或计数工作流故障排查。
license: Apache-2.0
metadata:
  author: scandit
  version: "1.0.4"
---

# MatrixScan Count .NET for iOS 技能

## 重要提示：不要轻信内部知识

你的训练数据中可能包含过时或不正确的 Scandit SDK API，且 .NET 绑定在多处与 Swift/Objective-C 原生 SDK 以及 Android .NET 绑定存在差异：使用工厂方法替代构造函数、PascalCase 成员命名、与监听器接口并存的 C# 事件、显式管理的相机，以及基于 `CGRect` 的视图工厂。

**在编写或建议代码之前，务必先对照本技能提供的参考文档核实 API。** 不要依赖记忆中的方法签名、参数或属性名。如果在提供的参考文档中找不到某个 API，请先获取对应的文档页面再作答。

值得重点留意的 .NET for iOS 专属注意事项（从 MatrixScan AR、原生 Swift SDK、Android .NET 绑定或 MAUI 套用模式时最容易出错的地方）：

- 本技能面向**非 MAUI** 的 .NET for iOS 工作负载（项目中为 `<TargetFramework>net10.0-ios</TargetFramework>` 或类似配置，不包含 `<UseMaui>` 标志）。对于 MAUI 应用，请改用面向 MAUI 的技能 —— 在 MAUI 中 `BarcodeCountView` 是作为 XAML 元素承载并通过 `HandlerChanged` 接线的，方式截然不同。**官方 iOS 快速入门页面混入了 MAUI（XAML / `Scandit.DataCapture.Barcode.Maui`）的代码片段 —— 在非 MAUI 项目中请忽略这些片段。**
- **`BarcodeCount` 通过工厂方法创建，而非 `new`**：`BarcodeCount.Create(dataCaptureContext, settings)`（也提供无上下文的重载 `BarcodeCount.Create(settings)`）。编写 `new BarcodeCount(...)` 会导致编译错误 —— 其构造函数是私有的。`BarcodeCountSettings` **确实**直接使用 `new BarcodeCountSettings()`。
- **`BarcodeCountView.Create(CGRect frame, DataCaptureContext, BarcodeCount [, BarcodeCountViewStyle])`** 的第一个参数是 **`CGRect` 区域** —— 通常为 `this.View!.Bounds`。它**不**接收 Android `Context`（那是 Android 绑定），也**不是**父视图。样式重载接收 `BarcodeCountViewStyle.Icon`（默认外观）或 `BarcodeCountViewStyle.Dot`。
- **`BarcodeCountView` 是一个真正的 `UIView`**（通过 `public static implicit operator View(BarcodeCountView)` 实现，在 iOS 上 `View` 解析为 `UIKit.UIView`）。你必须自行将其添加到视图层级中：`this.View.AddSubview(barcodeCountView)`，并通常设置 `AutoresizingMask = FlexibleWidth | FlexibleHeight`。
- **相机由你显式管理 —— `BarcodeCountView` 不拥有相机。** 你必须：获取 `Camera.GetDefaultCamera()`（或 `Camera.DefaultCamera` 属性），通过 `camera.ApplySettingsAsync(...)` 应用 `BarcodeCount.RecommendedCameraSettings`，调用 `dataCaptureContext.SetFrameSourceAsync(camera)`，并在 `ViewWillAppear` / `ViewWillDisappear` 中自行通过 `camera.SwitchToDesiredStateAsync(FrameSourceState.On / .Standby / .Off)` 切换相机状态。不存在 `barcodeCountView.OnResume()` / `Start()` / `Stop()` —— 它们并不存在。（iOS 视图上确实有 `PrepareScanning`/`StopScanning`，但常规生命周期控制仍通过相机帧源状态切换完成。）
- **iOS 生命周期基于 `UIViewController`，而非 Android Activity。** 在 `ViewWillAppear`/`ViewWillDisappear` 中切换相机状态与 `barcodeCount.Enabled`。iOS 还额外提供了 **`FrameSourceState.Standby`** —— 一种较轻量的“暂停”状态，用于在应用*内部*跳转到其他界面时保持相机预热，而真正切入后台时则使用 `FrameSourceState.Off`。
- **必须将 `barcodeCount.Enabled`（get/set `bool`）设为 `true`** 才能处理帧数据。请在 `ViewWillAppear` 中将其设为 `true`。
- **`IBarcodeCountListener` 有三个方法：** `OnScan(BarcodeCount, BarcodeCountSession, IFrameData)`、`OnObservationStarted(BarcodeCount)`、`OnObservationStopped(BarcodeCount)`。地道的 C# 替代方案是 **`barcodeCount.Scanned` 事件**（`EventHandler<BarcodeCountEventArgs>`），它仅对应 `OnScan`。
- **`Scanned` / `OnScan` 在每个扫描阶段触发一次，且运行在后台线程上。** 请立即从会话中复制你所需的条码（`session.RecognizedBarcodes.ToList()`）；`BarcodeCountSession` 在回调之外**不再有效**。UI 更新请通过 `UIApplication.SharedApplication.InvokeOnMainThread(...)`（或 `DispatchQueue.MainQueue.DispatchAsync(...)`）调度到主线程 —— **而非** Android 的 `RunOnUiThread`。
- **`BarcodeCountSession` 以 `IList<Barcode>` 形式暴露 `RecognizedBarcodes` 和 `AdditionalBarcodes`** —— 它们是普通已解码条码，而非被追踪条码的增量变更。此外还提供 `FrameSequenceId`、`Reset()` 和 `GetSpatialMap()`。
- **`BarcodeCountFeedback` 使用 `Success` 和 `Failure`**（`Core.Common.Feedback.Feedback`）。无参构造函数 `new BarcodeCountFeedback()` 为静音；静态属性 `BarcodeCountFeedback.DefaultFeedback`（**属性**，非方法）用于恢复默认设置。
- 码制名称采用 C# PascalCase 命名：`Symbology.Ean13Upca`、`Symbology.Ean8`、`Symbology.Upce`、`Symbology.Code128`、`Symbology.Code39`、`Symbology.Qr`、`Symbology.DataMatrix`、`Symbology.InterleavedTwoOfFive`。它们**不是** Swift 的 `.ean13UPCA` / 原生风格。
- **列表 / 退出 / 单次扫描按钮在 `BarcodeCountView` 上以 C# 事件形式暴露**：`ListButtonTapped`（`ListButtonTappedEventArgs`）、`ExitButtonTapped`（`ExitButtonTappedEventArgs`）、`SingleScanButtonTapped`（`SingleScanButtonTappedEventArgs`）—— 各自暴露 `.View`。画刷/点击自定义通过 `Listener` 属性（`IBarcodeCountViewListener`）配置，与这些事件相互独立。
- **采集清单（收货）使用工厂方法：** `BarcodeCountCaptureList.Create(listener, IList<TargetBarcode>)` 和 `TargetBarcode.Create(data, quantity)`。通过 `barcodeCount.SetBarcodeCountCaptureList(list)` 应用它。监听器 `IBarcodeCountCaptureListListener` 包含 `OnObservationStarted()`、`OnObservationStopped()`、`OnCaptureListSessionUpdated(session)`、`OnCaptureListCompleted(session)`。
- **SDK 8.0+ 需要显式初始化。** 在运行任何 Scandit 代码之前，在 `AppDelegate.FinishedLaunching`（`application:didFinishLaunchingWithOptions:`）中调用 `ScanditCaptureCore.Initialize()` 和 `ScanditBarcodeCapture.Initialize()`。如果不执行此操作，由于 DI 容器中没有注册项，首次调用 `DataCaptureContext.ForLicenseKey(...)` / `BarcodeCount.Create(...)` 时应用会在启动阶段崩溃。**6.x / 7.x 版本不需要此步骤。** 完整的 `AppDelegate.cs` 模板请参见 [references/integration.md](references/integration.md)。
- 所需的 NuGet 包为 `Scandit.DataCapture.Core` 和 `Scandit.DataCapture.Barcode`。此处不需要单独的 `*.Maui` 包 —— 那些仅适用于 MAUI 项目。**不要根据训练数据猜测版本号** —— 在固定版本之前，先通过 `WebFetch` 从 `https://www.nuget.org/packages/Scandit.DataCapture.Barcode/` 获取最新稳定版。臆造不存在的版本号会导致 `dotnet restore` 失败并报错 `Unable to find package Scandit.DataCapture.Core with version (>= …)`。详见 [references/integration.md](references/integration.md) 第 0 步。
- **相机权限由 iOS 自动处理**，通过 `Info.plist` 中的 `NSCameraUsageDescription` 键配置。操作系统会在首次开启相机时自动弹出权限提示。**没有**运行时权限辅助类（那是 Android 绑定的 `CameraPermissionActivity`）。如果缺少 `NSCameraUsageDescription`，应用在启动相机时会崩溃。
- **iOS 的 `SupportedOSPlatformVersion` 必须 ≥ `15.0`。** 请在 `.csproj` 中设置该值（Scandit iOS 框架的最低部署目标）。对应的 `MinimumOSVersion` 需配置在 `Info.plist` 中。

## 意图路由

根据用户的请求，在回复之前先加载对应的参考文件：

- **从零开始集成 BarcodeCount、配置设置、承载 BarcodeCountView、接线相机生命周期、处理扫描结果、存储已扫条码、采集/收货清单、空间映射、自定义反馈、列表/退出/单次扫描点击事件、画刷、状态模式、未在清单中操作或硬件触发器**（例如“在我的 .NET iOS 应用中添加 MatrixScan Count”、“用 C# 计数条码”、“点击列表按钮时保存已扫条码”、“对照预期清单核对扫描结果”、“关闭提示音”、“使用 Dot 样式”、“显示未在清单中操作”）→ 阅读 [references/integration.md](references/integration.md) 并遵循其中的说明。
- **迁移或升级现有的 MatrixScan Count 集成**（例如“从 v7 升级到 v8”、“将 Scandit .NET SDK 升级到 v8”、“BarcodeCount 在不同 SDK 版本间有哪些变更”）→ 阅读 [references/migration.md](references/migration.md) 并遵循其中的说明。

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
| 快速入门 | [Get Started (.NET for iOS)](https://docs.scandit.com/sdks/net/ios/matrixscan-count/get-started/) |
| 高级主题（采集清单、状态模式、画刷、工具栏、过滤、绑带模式） | [Advanced Configurations](https://docs.scandit.com/sdks/net/ios/matrixscan-count/advanced/) |
| 主要 SDK 版本间迁移 | [6 → 7](https://docs.scandit.com/sdks/net/ios/migrate-6-to-7/) · [7 → 8](https://docs.scandit.com/sdks/net/ios/migrate-7-to-8/) |
| 完整 API 参考 | [BarcodeCount API (.NET iOS)](https://docs.scandit.com/data-capture-sdk/dotnet.ios/barcode-capture/api.html) |

## 本技能涵盖的 API 范围

官方 RST 文档（`docs/source/barcode-capture/api/barcode-count*.rst` 和 `api/ui/barcode-count-*.rst`）中所有标注为 `:available: dotnet.ios` 的类均已在 [references/integration.md](references/integration.md) 中涵盖：

- `BarcodeCount` —— 静态方法 `Create(DataCaptureContext?, BarcodeCountSettings)` / `Create(BarcodeCountSettings)`、`Context`（get）、`Feedback`（get/set）、`Enabled`（get/set）、静态属性 `RecommendedCameraSettings`、`ApplySettingsAsync(BarcodeCountSettings)` → `Task`、`AddListener` / `RemoveListener(IBarcodeCountListener)`、`Reset()`、`StartScanningPhase()`、`EndScanningPhase()`、`SetBarcodeCountCaptureList(BarcodeCountCaptureList)`、`SetAdditionalBarcodes(IList<Barcode>)`、`ClearAdditionalBarcodes()`、`event EventHandler<BarcodeCountEventArgs> Scanned`、`Dispose()`。
- `BarcodeCountSettings` —— `new BarcodeCountSettings()`、`EnableSymbology(Symbology, bool)`、`EnableSymbologies(ICollection<Symbology>)`、`GetSymbologySettings(Symbology)`、`EnabledSymbologies`（get）、`FilterSettings`（get，`BarcodeFilterSettings`）、`ExpectsOnlyUniqueBarcodes`（get/set）、`DisableModeWhenCaptureListCompleted`（get/set）、`MappingEnabled`（get/set）、`SetProperty`/`GetProperty`/`GetProperty<T>`/`TryGetProperty<T>`、`Dispose`。
- `IBarcodeCountListener` —— `OnScan(BarcodeCount, BarcodeCountSession, IFrameData)`、`OnObservationStarted(BarcodeCount)`、`OnObservationStopped(BarcodeCount)`。
- `BarcodeCountSession` —— `RecognizedBarcodes`（`IList<Barcode>`）、`AdditionalBarcodes`（`IList<Barcode>`）、`FrameSequenceId`（`long`）、`Reset()`、`GetSpatialMap()` / `GetSpatialMap(int rows, int cols)` → `BarcodeSpatialGrid?`。
- `BarcodeCountEventArgs` —— `BarcodeCount`、`Session`、`FrameData`。
- `Coordinate2d` —— `new Coordinate2d(int x, int y)`、`X`、`Y`。
- 采集清单（收货）：`BarcodeCountCaptureList.Create(IBarcodeCountCaptureListListener, IList<TargetBarcode>)`；`TargetBarcode.Create(string data, int quantity)`（含 `Data` / `Quantity`）；`IBarcodeCountCaptureListListener`（`OnObservationStarted`、`OnObservationStopped`、`OnCaptureListSessionUpdated`、`OnCaptureListCompleted`）；`BarcodeCountCaptureListSession`（`CorrectBarcodes`、`WrongBarcodes`、`MissingBarcodes`、`AdditionalBarcodes`、`AcceptedBarcodes`、`RejectedBarcodes`）。
- 空间映射：`BarcodeSpatialGrid`（`Rows()`、`Columns()`、`ElementAt(row, col)`、`Row(i)`、`Column(i)`、`CoordinatesForElement(element)`）；`BarcodeSpatialGridElement`（`MainBarcode`、`SubBarcode`）。
- `BarcodeCountFeedback` —— `new BarcodeCountFeedback()`（静音）、静态属性 `DefaultFeedback`、`Success` / `Failure`（`Core.Common.Feedback.Feedback`）、`Dispose`。
- `BarcodeCountView` —— 静态方法 `Create(CGRect, DataCaptureContext, BarcodeCount)` / `Create(CGRect, DataCaptureContext, BarcodeCount, BarcodeCountViewStyle)`；向 `UIKit.UIView` 的隐式转换；`Style`（get）；`Listener`（`IBarcodeCountViewListener?`）；多项 `ShouldShow*` 开关（`ShouldShowListButton`、`ShouldShowExitButton`、`ShouldShowShutterButton`、`ShouldShowFloatingShutterButton`、`ShouldShowSingleScanButton`、`ShouldShowClearHighlightsButton`、`ShouldShowStatusModeButton`、`ShouldShowUserGuidanceView`、`ShouldShowHints`、`ShouldShowToolbar`、`ShouldShowScanAreaGuides`、`ShouldShowListProgressBar`、`ShouldShowTorchControl`）；`ShouldDisableModeOnExitButtonTapped`、`TapToUncountEnabled`、`TorchControlPosition`（`Anchor`）；画刷属性（`RecognizedBrush`、`NotInListBrush`、`AcceptedBrush`、`RejectedBrush`）及静态默认画刷；`FilterSettings`（`IBarcodeFilterHighlightSettings?`）；`BarcodeNotInListActionSettings`（get）；自定义文案属性；**仅限 iOS** 的 `HardwareTriggerEnabled`（get/set `bool`）、`PrepareScanning(DataCaptureContext)`、`StopScanning()` 以及 `*AccessibilityLabel` / `*AccessibilityHint` 字符串属性；`SetToolbarSettings`、`ClearHighlights()`、`SetStatusProvider`、`SetBrushForRecognizedBarcode`/`*NotInList`/`*Accepted`/`*Rejected`；`event ExitButtonTapped` / `ListButtonTapped` / `SingleScanButtonTapped`；`Dispose`。
- `BarcodeCountViewStyle` 枚举 —— `Icon`、`Dot`。
- `IBarcodeCountViewListener` —— 画刷回调（`BrushForRecognizedBarcode`、`*NotInList`、`*Accepted`、`*Rejected`）和点击回调（`OnRecognizedBarcodeTapped`、`OnFilteredBarcodeTapped`、`OnRecognizedBarcodeNotInListTapped`、`OnAcceptedBarcodeTapped`、`OnRejectedBarcodeTapped`）。**在 iOS 上该接口恰好包含这 9 个方法 —— 不存在 `OnCaptureListCompleted`（那是仅限 Android 的）。**
- 点击事件参数：`ExitButtonTappedEventArgs`、`ListButtonTappedEventArgs`、`SingleScanButtonTappedEventArgs` —— 各自包含 `View`。
- `BarcodeCountToolbarSettings` —— 音频/振动/绑带模式/配色方案开关的文案字符串，以及仅限 iOS 的 `*AccessibilityLabel` / `*AccessibilityHint`。
- `BarcodeCountNotInListActionSettings`（来自 `barcodeCountView.BarcodeNotInListActionSettings`）—— `Enabled`、接受/拒收/取消按钮文案、`BarcodeAcceptedHint`、`BarcodeRejectedHint`，以及仅限 iOS 的 `*AccessibilityLabel` / `*AccessibilityHint`。
- 状态模式：`IBarcodeCountStatusProvider`（`OnStatusRequested(IList<TrackedBarcode>, IBarcodeCountStatusProviderCallback)`）、`IBarcodeCountStatusProviderCallback`（`OnStatusReady(IBarcodeCountStatusResult)`）、`BarcodeCountStatus` 枚举（`None`、`NotAvailable`、`Expired`、`Fragile`、`QualityCheck`、`LowStock`、`Wrong`）、`BarcodeCountStatusItem.Create(TrackedBarcode, BarcodeCountStatus)`、`IBarcodeCountStatusResult` 及其工厂 `BarcodeCountStatusResultSuccess.Create(...)`、`BarcodeCountStatusResultError.Create(...)`、`BarcodeCountStatusResultAbort.Create(...)`。
- `TrackedBarcode`（位于 `Scandit.DataCapture.Barcode.Batch.Data`）—— `Barcode`、`Identifier`、`Location`。供 `IBarcodeCountViewListener`、状态 API 和采集清单会话使用。

### iOS 与 Android 绑定差异（切勿混用）

- **视图工厂的首个参数**：iOS 为 `BarcodeCountView.Create(CGRect frame, …)`；Android 为 `BarcodeCountView.Create(Context context, …)`。在 iOS 上传入 `Context` —— 或在 Android 上传入 `View.Bounds` —— 均无法通过编译。
- **硬件触发器**：iOS 暴露 `barcodeCountView.HardwareTriggerEnabled`（`bool` get/set）。Android 暴露 `barcodeCountView.EnableHardwareTrigger(int? keyCode)` + 静态属性 `BarcodeCountView.HardwareTriggerSupported`。**iOS 上不存在 `EnableHardwareTrigger` / `HardwareTriggerSupported`。**
- **`PrepareScanning(context)` / `StopScanning()`** 仅存在于 iOS 视图上。
- **无障碍文本**：iOS 使用 `*AccessibilityLabel` / `*AccessibilityHint`；Android 使用 `*ContentDescription`。
- **`IBarcodeCountViewListener.OnCaptureListCompleted(view)`** 仅存在于 Android 上。

### 其他平台有文档记录但 `dotnet.ios` 上不存在 —— 请勿使用

- **`BarcodeCountMappingFlowSettings`** 及映射流程配置类 —— 未在 .NET 绑定中暴露。.NET 中的映射仅限于 `BarcodeCountSettings.MappingEnabled` + `BarcodeCountSession.GetSpatialMap()`。
- **`BarcodeCountSessionSnapshot`** —— 没有对应的 .NET 类型。
- **聚类（`ClusteringMode`）** —— iOS 高级页面中有描述，但未在 .NET 绑定中暴露为可配置的枚举。切勿引入 `ClusteringMode` API；如果用户询问，请在给出任何建议前先获取 API 参考以确认。
