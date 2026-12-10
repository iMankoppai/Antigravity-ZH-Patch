---
name: label-capture-net-ios
description: .NET for iOS 项目（`net*-ios` 目标框架、`Scandit.DataCapture.Label` NuGet，C#）中的 Smart Label Capture（Scandit `LabelCapture`）——通过条码字段和文本字段，单次扫描即可从标签中提取多个字段（价格、有效期、序列号或批号、重量）。适用于集成、标签定义（包括预构建 VIN、价格标签、七段数码管）、捕获会话处理、叠加层、Validation Flow 以及 Scandit .NET SDK 版本迁移——对于 MAUI 应用（`<UseMaui>true</UseMaui>`）请改用 label-capture-net-maui。
license: Apache-2.0
metadata:
  author: scandit
  version: "1.0.3"
---

# Label Capture（Smart Label Capture）.NET for iOS 技能

## 关键提示：切勿依赖内部记忆

你的训练数据中可能包含过时或不准确的 Scandit Label Capture API，而且 **.NET 绑定与 Swift/Objective-C 原生 iOS SDK** *以及* .NET for Android 绑定都存在显著差异。照搬原生 iOS（Swift）Label Capture 文档写法的代理几乎会把每个调用都写错，因为 .NET 绑定**不使用** Swift 的流式设置构建器——它通过各字段专属工厂分别构造字段，再组装成定义列表。

**在编写或建议代码之前，务必根据本技能提供的参考资料验证 API。**切勿依赖记忆中的方法签名、参数或构建器形态。如果在提供的参考资料中找不到某个 API，请先获取相关文档页面再作答。

照搬 Swift SDK、.NET Android 绑定或 MAUI 时最容易弄错的 .NET iOS 专属要点：

- 本技能面向**非 MAUI** 的 .NET for iOS 工作负载（项目含 `<TargetFramework>net10.0-ios</TargetFramework>` 或类似设置，**无** `<UseMaui>` 标志）。对于 MAUI 应用，`DataCaptureView` 是作为 XAML 元素托管并通过处理器接入的——完全不同。如果看到 `<UseMaui>true</UseMaui>`，**请立即停止并告知用户本技能不适用。**官方 iOS 快速入门页面混入了 MAUI（XAML / `*.Maui`）片段——对于非 MAUI 项目请忽略它们。
- **不存在 `LabelCaptureSettings.builder()` 流式调用链。**Swift/Kotlin 模式 `LabelCaptureSettings.settings { ... }` / `builder().addLabel()...buildFluent(...).build()` 在 .NET 中**不存在**。在 .NET 中你应当：（1）用各字段自身工厂构造每个字段，（2）收集到 `List<LabelFieldDefinition>` 中，（3）调用 `LabelDefinition.Create(name, fields)`，（4）调用 `LabelCaptureSettings.Create(new List<LabelDefinition> { def })`。
- **每种字段类型均通过静态 `Builder()` 工厂构造，再调用 `.Build("field-name")`**：`CustomBarcode.Builder().SetSymbologies(IList<Symbology>).Build("Barcode")`、`ExpiryDateText.Builder().SetLabelDateFormat(...).Build("Expiry Date")`、`TotalPriceText.Builder().IsOptional(true).Build("Total Price")`、`CustomText.Builder().SetValueRegex("...").Build("Lot")`。该构建器为共享泛型构建器，因此 `IsOptional(bool)`、`SetValueRegex(es)`、`SetNumberOfMandatoryInstances(int?)` 在所有字段构建器上均可用；`SetSymbology(ies)` 用于条码构建器；`SetAnchorRegex(es)` / `SetLocation(...)` 用于自定义字段。
- **`LabelCapture` 通过工厂方法创建，既不是 `new` 也不是 `forDataCaptureContext`**：`LabelCapture.Create(dataCaptureContext, settings)`。构造函数为私有。
- **在 iOS 上，`DataCaptureView.Create(DataCaptureContext, CGRect frame)` 接收 `CGRect` 作为第二个参数**——通常传入 `this.View!.Bounds`。这与 .NET Android 绑定**正好相反**（Android 的 `DataCaptureView.Create(context)` 仅接收上下文）。返回的视图**本身就是**一个 `UIKit.UIView`（隐式转换），因此请自行通过 `this.View.AddSubview(dataCaptureView)` 添加，并通常设置 `AutoresizingMask = FlexibleWidth | FlexibleHeight`。这里没有 `container.AddView(...)`（那是 Android）。
- **码制名称为 C# PascalCase**：`Symbology.Ean13Upca`、`Symbology.Gs1DatabarExpanded`、`Symbology.Code128`、`Symbology.Code39`、`Symbology.Qr`、`Symbology.DataMatrix`。它们**不是** Swift 的 `.ean13UPCA` / `.code128` 风格。`Symbology` 位于 `Scandit.DataCapture.Barcode.Data`。
- **`SetSymbologies` 接收 `IList<Symbology>`**（例如 `new List<Symbology> { ... }`），而非可变参数。单个码制请使用 `SetSymbology(Symbology)`。
- **只需三个 NuGet 包，无单独文本模型包。**`Scandit.DataCapture.Core`、`Scandit.DataCapture.Barcode` 和 `Scandit.DataCapture.Label`。文本字段（有效期、价格、重量、自定义文本）已打包在 `Scandit.DataCapture.Label` 中——不像原生 iOS 那样存在单独的 `label-text-models` 产物。（由于 `Symbology` 和条码字段类型位于 `Barcode` 包中，因此 `Barcode` 始终必需。）**不要**添加任何 `*.Maui` 包。
- **SDK 8.0+ 需要在 `AppDelegate.FinishedLaunching`（`application:didFinishLaunchingWithOptions:`）中进行显式初始化，并调用三个初始化器**：在构造任何 Scandit 类型之前调用 `ScanditCaptureCore.Initialize()`、`ScanditBarcodeCapture.Initialize()` **以及 `ScanditLabelCapture.Initialize()`**。遗漏 Label 初始化器会导致首次调用 `LabelCapture.Create(...)` 时崩溃。Label Capture 自 **8.2** 起才在 `dotnet.ios` 上提供，因此该初始化步骤始终适用。
- **由你自行管理相机，视图并不拥有它。**调用 `Camera.GetDefaultCamera(LabelCapture.RecommendedCameraSettings)`、`dataCaptureContext.SetFrameSourceAsync(camera)`，随后在 `UIViewController` 生命周期内调用 `camera.SwitchToDesiredStateAsync(FrameSourceState.On / .Standby / .Off)`。`RecommendedCameraSettings` 是 `LabelCapture` 上的**静态属性**，而非方法。iOS 还额外提供 `FrameSourceState.Standby`（用于应用内页面跳转的轻量暂停，保持相机预热），区别于退后台时使用的 `.Off`。
- **iOS 生命周期基于 `UIViewController`，而非 Android Activity。**在 `ViewWillAppear`/`ViewWillDisappear` 中切换相机和 `labelCapture.Enabled`。保持 `ViewDidLoad` **同步执行**（异步相机配置以即发即弃方式启动）——`async void ViewDidLoad` 会在首个 `await` 处直接返回给 UIKit，导致 `ViewWillAppear` 在模式和相机尚未构造完成前就运行。
- **`ILabelCaptureListener.OnSessionUpdated(LabelCapture, LabelCaptureSession, IFrameData)`** 是结果回调（另含可选的 `OnObservationStarted` / `OnObservationStopped`）。符合 C# 习惯的替代方案是 **`labelCapture.SessionUpdated` 事件**（`EventHandler<LabelCaptureEventArgs>`）。`OnSessionUpdated` 运行在**后台线程**——请使用 **`UIApplication.SharedApplication.InvokeOnMainThread(...)`** 或 **`DispatchQueue.MainQueue.DispatchAsync(...)`**（**而非** Android 的 `RunOnUiThread`）将 UI 工作分派到主线程，并在成功捕获后设置 `labelCapture.Enabled = false` 以防重复捕获同一标签。监听器实现必须继承自 **`NSObject`**（而非 Android 的 `Java.Lang.Object`）。
- **通过 `LabelField` 读取字段值**：`field.Name`、`field.Barcode?.Data`（`Barcode?`）、`field.Text`（`string?`）、`field.Date`（含 `Year`/`Month`/`Day` 整数及 `*String` 访问器的 `LabelDate?`）。iOS 上额外提供了一个 .NET Android 所没有的 **`field.ValueType`（`LabelFieldValueType`：`Date`/`Price`/`Weight`/`Text`/`Numeric`）**。按传给 `.Build("...")` 的精确 `Name` 匹配字段。`CapturedLabel` 暴露 `Fields`、`Name`、`Complete`、`TrackingId`。`LabelCaptureSession.CapturedLabels` 类型为 `IList<CapturedLabel>`。
- **`LabelCaptureFeedback` 仅暴露单个 `Success` 槽位**（`Core.Common.Feedback.Feedback`）以及静态**属性** `LabelCaptureFeedback.Default`。自定义写法：`var fb = LabelCaptureFeedback.Default; fb.Success = new Feedback(Vibration.DefaultVibration, null); labelCapture.Feedback = fb;`。
- **相机权限由 iOS 通过 `Info.plist` 中的 `NSCameraUsageDescription` 键自动处理。**系统会在相机首次开启时弹出权限请求。此处**没有**运行时权限辅助类（那是 Android 绑定的 `CameraPermissionActivity`）。若缺少 `NSCameraUsageDescription`，相机启动时应用会崩溃。
- **`.csproj` 中的 iOS `SupportedOSPlatformVersion` 必须 ≥ `15.0`**（Scandit iOS 框架的最低部署目标）；对应的 `MinimumOSVersion` 需配置在 `Info.plist` 中。

## 意图路由

根据用户请求，在回复前加载对应的参考文件：

- **从零集成 Label Capture、定义标签（字段、码制、正则、可选与必填）、创建模式、托管 `DataCaptureView` + `LabelCaptureBasicOverlay`、接入相机生命周期、处理捕获标签、自定义反馈或画刷，或使用预构建定义（VIN / 价格标签 / 七段数码管）**（例如“把 Smart Label Capture 集成到我的 .NET iOS 应用”、“用 C# 从价格标签扫描条码和有效期”、“读取总价字段”、“使用推荐的相机设置”）→ 阅读 [references/integration.md](references/integration.md) 并遵循其中的说明。
- **启用或自定义 Validation Flow**（例如“添加引导式校验流程供用户复核并修正字段”、“允许用户手动输入未扫出的字段”、“自定义 validation flow 提示文本 / 按钮标签”）→ 阅读 [references/validation-flow.md](references/validation-flow.md) 并遵循其中的说明。
- **自定义叠加层外观（按字段/按标签画刷、点击处理）、使用高级叠加层在标签上方添加自定义原生视图（AR）、启用 Adaptive Recognition 云端回退（Beta）或 Receipt Scanning（Beta）**（例如“给条码高亮和有效期设置不同颜色”、“在临期日期下方显示警告视图”、“添加云端回退 / ARE”、“扫描收据”）→ 阅读 [references/advanced-overlays.md](references/advanced-overlays.md) 并遵循其中的说明。Adaptive Recognition 和 Receipt Scanning 均为 **Beta** 功能且受订阅授权限制——务必向用户明确提示。

## API 使用策略

仅使用以下 Scandit 参考资料中明确记录的 API。切勿编造或猜测方法签名、参数、构建器形态或属性名。如果不确定某个 API 是否存在或如何调用——或者遇到编译错误——请先获取相关参考页面再回复。不要让用户自己去查文档。作答后，务必附上相关链接以便用户进一步了解。

**绝不要自行拼凑或猜测文档 URL。**当你需要某个特定类或属性的 API 页面时：
1. 首先检查你已获取的页面是否包含指向该页面的直接超链接——主题页面通常会直接链接到相关的 API 符号。发起抓取请求时务必同时要求提取链接与正文。
2. 如果未找到直接链接，请获取 API 索引页（见下表中的**完整 API 参考**），从中提取实际链接后再访问。

URL 结构可能会有所不同（例如包含 `api/ui/` 子目录），盲目猜测会导致 404 错误。

## 许可证密钥

扫描功能需要 Scandit 许可证密钥。本技能对应的许可证产品为 `native`，许可证平台为 `ios`。

请按以下顺序处理——绝不要因为 MCP 而阻塞用户：

1. **已连接 Scandit MCP 服务器**——调用 `ensure_scanner_setup`，传入产品 `native`、平台 `ios`、`app_identifier`（应用的 bundle id 或 application id；Web 应用则填生产域名，切勿填 `localhost`）以及 `env_var` 为 `SCANDIT_LICENSE_KEY`。不要执行它返回的命令。然后用该结果或 `list_license_keys` 中的密钥 ID 调用 `get_license_key`；如果 `list_license_keys` 显示该密钥不是试用密钥，请先征求用户同意再获取。聊天中最多只显示脱敏后的预览，绝不要输出完整密钥。
2. **尚未连接**——仅提醒用户一次，告知他们可以在其 MCP 客户端中连接远程 Scandit MCP 服务器 `https://ssl.scandit.com/mcp`，然后从第 1 步继续。不要自行修改 MCP 客户端配置。

   由于认证基于浏览器，因此**不支持无头环境或 CI 环境**。该服务器仅签发**试用**密钥，绝不会创建、吊销或修改生产许可证。
3. **用户拒绝或没有 MCP 客户端**——用户可自行在 <https://ssl.scandit.com> 生成密钥（尚无账号可前往 <https://ssl.scandit.com/dashboard/sign-up?p=test> 注册）并将其粘贴进来。

**随后将密钥写入代码**：用 `get_license_key` 返回的密钥，或用户粘贴/提供的密钥，替换许可证密钥调用中的占位符——聊天中依然只展示脱敏预览。不要在项目目录、文件或环境变量中自行搜索密钥。

## 参考资料

根据用户的问题引导其访问合适的资源：

| 主题 | 资源 |
|---|---|
| 快速入门 | [快速入门（.NET for iOS）](https://docs.scandit.com/sdks/net/ios/label-capture/get-started/) |
| 标签定义（字段、正则、预设） | [标签定义](https://docs.scandit.com/sdks/net/ios/label-capture/label-definitions/) |
| 高级主题（Validation Flow、自适应识别、高级叠加层） | [高级配置](https://docs.scandit.com/sdks/net/ios/label-capture/advanced/) |
| 完整 API 参考 | [Label Capture API（.NET iOS）](https://docs.scandit.com/data-capture-sdk/dotnet.ios/label-capture/api.html) |

## 本技能涵盖的 API 范围

参考资料涵盖官方 RST 文档（`docs/source/label-capture/api/**`）中标注 `:available: dotnet.ios` 的所有类。Label Capture 自 **8.2** 起在 `dotnet.ios` 上可用。

- **`LabelCapture`** — 静态方法 `Create(DataCaptureContext?, LabelCaptureSettings)`、`Context`（只读）、`Enabled`（读/写——设为 `true` 以处理帧，捕获后设为 `false`）、`ApplySettingsAsync(LabelCaptureSettings)` → `Task`、`AddListener` / `RemoveListener(ILabelCaptureListener)`、静态属性 `RecommendedCameraSettings`、`Feedback`（读/写）、`event EventHandler<LabelCaptureEventArgs> SessionUpdated`、`Dispose()`。
- **`LabelCaptureSettings`** — 静态方法 `Create(IList<LabelDefinition>)`、`LocationSelection`（读/写，`ILocationSelection?`）、`GetSymbologySettings(Symbology)`、`SetProperty`/`GetProperty`/`GetProperty<T>`/`TryGetProperty<T>`、`Dispose`。**无设置构建器。**
- **`LabelCaptureSession`** — `CapturedLabels`（`IList<CapturedLabel>`）、`FrameSequenceId`（`long`）、`LastProcessedFrameId`（`int`）。
- **`ILabelCaptureListener`** — `OnSessionUpdated(LabelCapture, LabelCaptureSession, IFrameData)`，可选的 `OnObservationStarted(LabelCapture)` / `OnObservationStopped(LabelCapture)`。实现类需继承自 `NSObject`。
- **`LabelCaptureEventArgs`** — `Mode`、`Session`、`FrameData`。
- **`LabelDefinition`** — 静态方法 `Create(string name, IList<LabelFieldDefinition>)`；预构建 `CreateVinLabelDefinition(name)`、`CreatePriceCaptureDefinition(name)`、`CreateSevenSegmentDisplayLabelDefinition(name)`；`Name`、`Fields`、`AdaptiveRecognitionMode`（读/写）、`HiddenProperties`。
- **`LabelDefinitionBuilder`** — `AddCustomBarcode`/`AddSerialNumberBarcode`/`AddPartNumberBarcode`/`AddImeiOneBarcode`/`AddImeiTwoBarcode`/`AddCustomText`/`AddExpiryDateText`/`AddPackingDateText`/`AddDateText`/`AddTotalPriceText`/`AddUnitPriceText`/`AddWeightText`、`AdaptiveRecognition(AdaptiveRecognitionMode)`、`SetHiddenProperty/Properties`、`Build(name)`。（直接将列表传给 `LabelDefinition.Create` 的替代方案。）
- **字段类型**，每个均带静态 `Builder()` 返回流式构建器以及 `Build(string name)`：
  - 条码字段：`CustomBarcode`（`SetSymbologies(IList<Symbology>)` / `SetSymbology(Symbology)`、`SetAnchorRegex(es)`、`SetLocation(...)`）、`SerialNumberBarcode`、`PartNumberBarcode`、`ImeiOneBarcode`、`ImeiTwoBarcode`（预设码制/正则）。
  - 文本字段：`CustomText`（`SetValueRegex(es)`、`SetAnchorRegex(es)`、`SetLocation(...)`）、`ExpiryDateText` / `PackingDateText` / `DateText`（`SetLabelDateFormat(LabelDateFormat)`）、`TotalPriceText`、`UnitPriceText`、`WeightText`。
  - 共享构建器成员（全部可用）：`IsOptional(bool)`、`SetValueRegex(string)` / `SetValueRegexes(IList<string>)`、`SetNumberOfMandatoryInstances(int?)`、`SetHiddenProperty/Properties`。
- **`CapturedLabel`** — `Fields`（`IReadOnlyList<LabelField>`）、`Name`、`Complete`（`bool`）、`PredictedBounds`（`Quadrilateral`）、`DeltaTimeToPrediction`、`TrackingId`（`int`）。
- **`LabelField`** — `Name`、`Type`（`LabelFieldType`：`Barcode`/`Text`/`Unknown`）、**`ValueType`（`LabelFieldValueType`：`Date`/`Price`/`Weight`/`Text`/`Numeric`，仅限 iOS）**、`State`（`LabelFieldState`：`Captured`/`Predicted`/`Unknown`）、`Required`（`bool`）、`Barcode`（`Barcode?`）、`Text`（`string?`）、`Date`（`LabelDate?`）、`PredictedLocation`（`Quadrilateral`）。
- **`LabelDate`** — `Year`/`Month`/`Day`（`int?`）、`DayString`/`MonthString`/`YearString`。**`LabelDateFormat`** — `new LabelDateFormat(LabelDateComponentFormat, bool acceptPartialDates)`、`ComponentFormat`、`AcceptPartialDates`。**`LabelDateComponentFormat`** 枚举（分量顺序，如 `MDY`/`DMY`/`YMD`）。
- **`LabelCaptureBasicOverlay`** — 静态方法 `Create(LabelCapture)` / `Create(LabelCapture, DataCaptureView?)`；`Listener`（`ILabelCaptureBasicOverlayListener?`）；`SetBrushForField`/`SetBrushForLabel`；`PredictedFieldBrush`/`CapturedFieldBrush`/`LabelBrush`（读/写）+ 静态 `Default*Brush`；`GetFieldBrush`/`SetFieldBrush(LabelFieldState, Brush?)`；`ShouldShowScanAreaGuides`；`Viewfinder`（`IViewfinder?`）；`Dispose`。
- **`ILabelCaptureBasicOverlayListener`** — `BrushForField(overlay, field, label)`、`BrushForLabel(overlay, label)`、`OnLabelTapped(overlay, label)`。
- **Validation Flow**（见 [references/validation-flow.md](references/validation-flow.md)）：`LabelCaptureValidationFlowOverlay`（静态 `Create(LabelCapture, DataCaptureView?)`、`Listener`、`ApplySettings`；`OnResume`/`OnPause` 和 `ShouldHandleKeyboardInsetsInternally` 虽存在但在 **iOS 上是仅限 Android 的空操作**）、`LabelCaptureValidationFlowSettings`（静态 `Create()`、提示/按钮文本属性、`SetPlaceholderText`/`GetPlaceholderText`）、`ILabelCaptureValidationFlowListener`（`OnValidationFlowLabelCaptured(IList<LabelField>)`、`OnManualInputSubmitted`、`OnValidationFlowResultUpdate`）、`LabelResultUpdateType`。
- **`LabelCaptureFeedback`** — 静态属性 `Default`、`Success`（`Core.Common.Feedback.Feedback`）、`Dispose`。
- **`AdaptiveRecognitionMode`** 枚举 — 控制标签定义的云端识别行为（默认 `Off`）。

### 高级主题（`dotnet.ios` 可用，但有意交由官方文档说明）

以下均为真实的 `dotnet.ios` 符号，但超出首次集成范围——切勿臆测其接口形态；若用户询问，请拉取 [高级配置](https://docs.scandit.com/sdks/net/ios/label-capture/advanced/) 页面：

- **Adaptive Recognition（云端备份）：**`LabelCaptureAdaptiveRecognitionOverlay`、`LabelCaptureAdaptiveRecognitionSettings`、`ILabelCaptureAdaptiveRecognitionListener`，以及结果类型 `AdaptiveRecognitionResult` / `AdaptiveRecognitionResultType` / `ReceiptScanningResult` / `ReceiptScanningLineItem`。按标签定义通过 `AdaptiveRecognitionMode` 启用。
- **Advanced Overlay（标签上方的任意原生视图）：**`LabelCaptureAdvancedOverlay`、`ILabelCaptureAdvancedOverlayListener`。
- **`LabelFieldLocation` / `LabelFieldLocationType`** —— 配合自定义字段构建器的 `SetLocation(...)` 使用，用于限定字段在标签上的预期位置。

### iOS 与 Android 绑定差异（切勿混用）

- **`DataCaptureView` 工厂**：iOS 为 `DataCaptureView.Create(context, CGRect frame)` + `this.View.AddSubview(view)`；Android 为 `DataCaptureView.Create(context)` + `container.AddView(view)`。在 iOS 上使用无参的 `Create(context)` 无法编译，且 `UIView` 上没有 `AddView`。
- **宿主与生命周期**：iOS 为 `UIViewController`（`ViewDidLoad`/`ViewWillAppear`/`ViewWillDisappear`）；Android 为 `Activity`（`OnCreate`/`OnResume`/`OnPause`）。iOS 上没有 `CameraPermissionActivity`——权限通过 `NSCameraUsageDescription` 自动处理。
- **SDK 初始化**：iOS 位于 `AppDelegate.FinishedLaunching`；Android 位于 `MainApplication.OnCreate`。
- **主线程分派**：iOS 为 `UIApplication.SharedApplication.InvokeOnMainThread(...)` / `DispatchQueue.MainQueue.DispatchAsync(...)`；Android 为 `RunOnUiThread(...)`。
- **监听器基类**：iOS 为 `NSObject`；Android 为 `Java.Lang.Object`。
- **`LabelField.ValueType`**（`LabelFieldValueType`）**仅限 iOS**——在 .NET Android 上不存在。
- **Validation Flow 生命周期**：`overlay.OnResume()` / `overlay.OnPause()` 与 `ShouldHandleKeyboardInsetsInternally` 为 **Android 专属**——在 iOS 上为空操作。在纯 iOS 集成中**切勿**调用它们。
