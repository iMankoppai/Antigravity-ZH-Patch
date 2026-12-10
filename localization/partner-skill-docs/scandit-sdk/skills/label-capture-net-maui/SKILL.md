---
name: label-capture-net-maui
description: .NET MAUI 项目（`<UseMaui>true</UseMaui>`、`Scandit.DataCapture.Label` NuGet）中的 Smart Label Capture（Scandit `LabelCapture`）——通过条码字段和文本字段，单次扫描即可从标签中提取多个字段（价格、有效期、序列号或批号、重量）。适用于集成、标签定义（预构建 VIN、价格标签、七段数码管）、捕获会话处理、MAUI 视图托管与生命周期、Validation Flow 以及 SDK 版本迁移——对于非 MAUI .NET 项目，请改用 `label-capture-net-android` 或 `label-capture-net-ios`。
license: Apache-2.0
metadata:
  author: scandit
  version: "1.0.3"
---

# Label Capture（Smart Label Capture）.NET MAUI 技能

## 关键提示：切勿依赖内部记忆

你的训练数据中可能包含过时或不准确的 Scandit Label Capture API，而且 **.NET 绑定与 Swift/Kotlin 原生 SDK 存在显著差异**。不仅如此，**MAUI 集成在 SDK 初始化方式、预览托管方式和监听器写法上都与非 MAUI 的 `label-capture-net-android` / `label-capture-net-ios` 技能不同**。照搬原生文档——甚至照搬单平台 .NET 技能——的代理都会把关键调用写错。

**在编写或建议代码之前，务必根据本技能提供的参考资料验证 API。**切勿依赖记忆中的方法签名、参数或构建器形态。如果在提供的参考资料中找不到某个 API，请先获取相关文档页面再作答。

照搬原生 SDK、单平台 .NET 技能或 MatrixScan/Barcode MAUI 技能时最容易弄错的要点：

- 本技能面向带有 **`<UseMaui>true</UseMaui>`** 的 MAUI 应用。对于非 MAUI 的 .NET 项目，请改用 `label-capture-net-android`（面向 `net*-android`）或 `label-capture-net-ios`（面向 `net*-ios`）。那些技能通过原生 `UIViewController` / `Activity` 托管预览，方式完全不同。
- **只需四个 NuGet 包——且不存在 `Scandit.DataCapture.Label.Maui`。**请添加 `Scandit.DataCapture.Core`、`Scandit.DataCapture.Core.Maui`、`Scandit.DataCapture.Barcode` 和 `Scandit.DataCapture.Label`。与 MatrixScan/Barcode（拥有 `Barcode.Maui` 包和 `.UseScanditBarcode()` 构建器扩展）不同，**Label Capture 没有 `*.Maui` 包，也没有 MAUI 构建器扩展**——它复用来自 `Core.Maui` 的通用 `<scandit:DataCaptureView>`。文本识别器（有效期、价格、重量、自定义文本）已内置在 `Scandit.DataCapture.Label` 中——**没有**单独的 `label-text-models` 包。
- **初始化方式拆分且独特。**在 `MauiProgram.CreateMauiApp()` 中**直接调用 `ScanditLabelCapture.Initialize()`**（它会注册全部 Label 类型及条码字段构建器），并链式调用 **`.UseScanditCore(configure => configure.AddDataCaptureView())`**（负责调用 `ScanditCaptureCore.Initialize()` 并注册 `DataCaptureView` 处理器）。**不存在 `UseScanditLabel()`** 扩展，且使用 Label Capture 时**不需要**调用 `UseScanditBarcode()` 或 `ScanditBarcodeCapture.Initialize()`——`Symbology` 只是一个枚举，而标签的条码字段构建器由 `ScanditLabelCapture.Initialize()` 提供。**不要**在 `MainApplication.OnCreate` / `AppDelegate.FinishedLaunching` 中添加初始化调用；保持 MAUI 模板默认生成的代码（仅转发至 `MauiProgram.CreateMauiApp()`）即可。
- **不存在 `LabelCaptureSettings.builder()` 流式调用链。**原生模式 `LabelCaptureSettings.settings { ... }` / `builder().addLabel()...build()` 在 .NET 中**不存在**。相反，你需要：（1）通过各自工厂构建每个字段，（2）收集到 `List<LabelFieldDefinition>` 中，（3）调用 `LabelDefinition.Create(name, fields)`，（4）调用 `LabelCaptureSettings.Create(new List<LabelDefinition> { def })`。
- **每种字段类型均通过静态 `Builder()` 工厂构造，再调用 `.Build("field-name")`**：`CustomBarcode.Builder().SetSymbologies(IList<Symbology>).Build("Barcode")`、`ExpiryDateText.Builder().SetLabelDateFormat(...).Build("Expiry Date")`、`TotalPriceText.Builder().IsOptional(true).Build("Total Price")`、`CustomText.Builder().SetValueRegex("...").Build("Lot")`。共享构建器成员（`IsOptional(bool)`、`SetValueRegex(es)`、`SetNumberOfMandatoryInstances(int?)`）在所有字段构建器上均可用；`SetSymbology(ies)` 用于条码构建器；`SetAnchorRegex(es)` / `SetLocation(...)` 用于自定义字段。
- **`LabelCapture` 通过工厂方法创建，既不是 `new` 也不是 `forDataCaptureContext`**：`LabelCapture.Create(dataCaptureContext, settings)`。构造函数为私有。
- **码制名称为 C# PascalCase**：`Symbology.Ean13Upca`、`Symbology.Gs1DatabarExpanded`、`Symbology.Code128`、`Symbology.Code39`、`Symbology.Qr`、`Symbology.DataMatrix`。既不是 Kotlin 的下划线风格（`EAN13_UPCA`），也不是 Swift 的 camelCase（`.ean13UPCA`）。`Symbology` 位于 `Scandit.DataCapture.Barcode.Data`，且 `SetSymbologies` 接收 `IList<Symbology>`（如 `new List<Symbology> { ... }`）而非可变参数。
- **预览是通用的 `<scandit:DataCaptureView>` XAML 控件**，而非专用标签视图，其命名空间为 `xmlns:scandit="clr-namespace:Scandit.DataCapture.Core.UI.Maui;assembly=ScanditCaptureCoreMaui"`。**必须设置 `DataCaptureContext="{Binding DataCaptureContext}"`**——缺少该绑定时，即使代码能编译通过，预览也会呈现**黑屏/空白画面**。页面的 `BindingContext` 必须暴露 `DataCaptureContext` 属性；仅设置 `x:Name` 是不够的。
- **叠加层必须在平台处理器挂载之后创建。**订阅 `dataCaptureView.HandlerChanged`，在其中创建 `LabelCaptureBasicOverlay.Create(labelCapture)`（以及 validation-flow 叠加层），然后调用 `dataCaptureView.AddOverlay(overlay)`。在 `HandlerChanged` 触发前创建叠加层会静默失败——因为此时尚无原生视图。
- **监听器是实现 `ILabelCaptureListener` / `ILabelCaptureValidationFlowListener` 的普通 C# 类。**它们**不**继承自 `NSObject`（那是 iOS 技能）或 `Java.Lang.Object`（那是 Android 技能）——单份 MAUI 构建同时服务双端，因此无需平台基类。
- **`OnSessionUpdated` 运行在后台线程**——按名称读取字段，捕获后设置 `labelCapture.Enabled = false`，并通过 **`MainThread.BeginInvokeOnMainThread(...)`** / `MainThread.InvokeOnMainThreadAsync(...)`（而非 Android 的 `RunOnUiThread` 或 iOS 的 `DispatchQueue.MainQueue`）分派 UI 工作。
- **相机由你自行管理，通常通过 DI 注入。**`Core.Maui` 提供了 `builder.Services.AddDataCaptureContext(licenseKey)` 和 `builder.Services.AddCamera(c => { c.Position = CameraPosition.WorldFacing; c.Settings = LabelCapture.RecommendedCameraSettings; })`。注入生成的 `DataCaptureContext` / `Camera`，调用 `dataCaptureContext.SetFrameSourceAsync(camera)`，再在页面生命周期内调用 `camera.SwitchToDesiredStateAsync(FrameSourceState.On / .Off)`。`RecommendedCameraSettings` 是一个**静态属性**。（对于极小型应用，非 DI 形式的 `DataCaptureContext.ForLicenseKey(key)` + `Camera.GetDefaultCamera(...)` 也同样可行。）
- **MAUI 页面生命周期为 `OnAppearing` / `OnDisappearing`**，通常委托给 ViewModel 的 `ResumeAsync` / `SleepAsync`。在恢复路径中开启相机前请求 `Permissions.Camera`；在页面消失时禁用模式并停止相机。
- **在 MAUI 中*确实*需要调用 Validation Flow 的 `OnResume()` / `OnPause()`**（在 `ResumeAsync` / `SleepAsync` 中）。与纯 iOS 技能（要求不调用）不同，单份 MAUI 构建面向双端：这两个方法在 Android 上执行实际工作，在 iOS 上是无害的空操作，因此 MAUI 示例会调用它们。此外，在 iOS 18+ 上针对 Validation Flow 手动输入键盘还需要一个仅限 iOS 的 `KeyboardAutoManagerScroll.Disconnect()` 变通处理（见 [references/validation-flow.md](references/validation-flow.md)）。
- **通过 `LabelField` 读取字段值**：`field.Name`、`field.Barcode?.Data`（`Barcode?`）、`field.Text`（`string?`）、`field.Date`（`LabelDate?`）。用户在 Validation Flow 中手动输入的字段即使属于条码字段也会通过 `field.Text` 返回——请读取 `Barcode?.Data ?? Text`。按传给 `.Build("...")` 的精确 `Name` 匹配字段。（`LabelField.ValueType` 在原生绑定中仅限 iOS——切勿在跨平台 MAUI 代码中依赖它。）
- **相机权限与平台配置**：iOS 需要在 `Platforms/iOS/Info.plist` 中配置 `NSCameraUsageDescription` 且 `SupportedOSPlatformVersion` ≥ `15.0`；Android 需要 `android.permission.CAMERA`（MAUI 的 `Permissions.Camera` 会自动添加，也可手动添加到 `AndroidManifest.xml`），且 **`SupportedOSPlatformVersion` ≥ `24`**（MAUI 模板默认为 `21`，会导致与 Scandit Android AAR 构建冲突）。

## 意图路由

根据用户请求，在回复前加载对应的参考文件：

- **从零集成 Label Capture、定义标签（字段、码制、正则、可选与必填）、创建模式、配置 `MauiProgram.cs`、托管 `<scandit:DataCaptureView>` + `LabelCaptureBasicOverlay`、管理相机生命周期、处理捕获标签、自定义反馈或画刷、使用预构建定义（VIN / 价格标签 / 七段数码管）、使用语义条码字段（序列号 / 料号 / IMEI）、添加高级（AR / 自定义视图）叠加层，或启用 BETA 云端 Adaptive Recognition 回退 / Receipt Scanning**（例如“把 Smart Label Capture 集成到我的 MAUI 应用”、“在 MAUI 中从价格标签扫描条码和有效期”、“读取总价字段”、“读取硬盘标签上的序列号和料号”、“扫描 IMEI”、“使用现成的价格/VIN/七段数码管标签”、“在有效期上方绘制 AR 徽章”、“端侧识别失败时启用云端回退”、“扫描整张收据”、“添加 Label Capture 后我的 MAUI 预览黑屏了”）→ 阅读 [references/integration.md](references/integration.md) 并遵循其中的说明。
- **启用或自定义 Validation Flow**（例如“添加引导式校验流程供用户复核并修正字段”、“允许用户手动输入未扫出的字段”、“自定义 validation flow 提示文本 / 按钮标签”、“iOS 上键盘遮挡输入框”）→ 阅读 [references/validation-flow.md](references/validation-flow.md) 并遵循其中的说明。

## API 使用策略

仅使用以下 Scandit 参考资料中明确记录的 API。切勿编造或猜测方法签名、参数、构建器形态或属性名。如果不确定某个 API 是否存在或如何调用——或者遇到编译错误——请先获取相关参考页面再回复。不要让用户自己去查文档。作答后，务必附上相关链接以便用户进一步了解。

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

Scandit 按底层 TFM（`dotnet.android` 和 `dotnet.ios`）分别发布 .NET API 参考文档。对于 MAUI 项目，这两个页面均适用——两者的 Label Capture API 接口完全一致，但少数平台说明（例如仅限 iOS 的 `LabelField.ValueType`）按 TFM 分别记录。

| 主题 | 资源 |
|---|---|
| 快速入门（Android 目标） | [快速入门（.NET for Android）](https://docs.scandit.com/sdks/net/android/label-capture/get-started/) |
| 快速入门（iOS 目标） | [快速入门（.NET for iOS）](https://docs.scandit.com/sdks/net/ios/label-capture/get-started/) |
| 标签定义（字段、正则、预设） | [Android](https://docs.scandit.com/sdks/net/android/label-capture/label-definitions/) · [iOS](https://docs.scandit.com/sdks/net/ios/label-capture/label-definitions/) |
| 高级主题（Validation Flow、自适应识别、高级叠加层） | [Android](https://docs.scandit.com/sdks/net/android/label-capture/advanced/) · [iOS](https://docs.scandit.com/sdks/net/ios/label-capture/advanced/) |
| 完整 API 参考 | [Label Capture API（.NET Android）](https://docs.scandit.com/data-capture-sdk/dotnet.android/label-capture/api.html) · [Label Capture API（.NET iOS）](https://docs.scandit.com/data-capture-sdk/dotnet.ios/label-capture/api.html) |

## 本技能涵盖的 API 范围

参考资料涵盖官方 RST 文档（`docs/source/label-capture/api/**`）中标注 `:available: dotnet.android` 和/或 `:available: dotnet.ios` 的所有类。Label Capture 自 **8.1** 起支持 `dotnet.android`，自 **8.2** 起支持 `dotnet.ios`（少数符号自 **8.2** 起）——当前所有稳定版本均支持 MAUI。

- **`LabelCapture`** — 静态方法 `Create(DataCaptureContext?, LabelCaptureSettings)`、`Context`（只读）、`Enabled`（读/写——设为 `true` 以处理帧，捕获后设为 `false`）、`ApplySettingsAsync(LabelCaptureSettings)` → `Task`、`AddListener` / `RemoveListener(ILabelCaptureListener)`、静态属性 `RecommendedCameraSettings`、`Feedback`（读/写）、`event EventHandler<LabelCaptureEventArgs> SessionUpdated`、`Dispose()`。
- **`LabelCaptureSettings`** — 静态方法 `Create(IList<LabelDefinition>)`、`LocationSelection`（读/写，`ILocationSelection?`）、`GetSymbologySettings(Symbology)`、`SetProperty`/`GetProperty`/`GetProperty<T>`/`TryGetProperty<T>`、`Dispose`。**无设置构建器。**
- **`LabelCaptureSession`** — `CapturedLabels`（`IList<CapturedLabel>`）、`FrameSequenceId`（`long`）、`LastProcessedFrameId`（`int`）。
- **`ILabelCaptureListener`** — `OnSessionUpdated(LabelCapture, LabelCaptureSession, IFrameData)`，可选的 `OnObservationStarted(LabelCapture)` / `OnObservationStopped(LabelCapture)`。在 MAUI 中实现类为**普通 C# 类**（不继承 `NSObject` / `Java.Lang.Object`）。
- **`LabelCaptureEventArgs`** — `Mode`、`Session`、`FrameData`。
- **`LabelDefinition`** — 静态方法 `Create(string name, IList<LabelFieldDefinition>)`；预构建 `CreateVinLabelDefinition(name)`、`CreatePriceCaptureDefinition(name)`、`CreateSevenSegmentDisplayLabelDefinition(name)`；`Name`、`Fields`、`AdaptiveRecognitionMode`（读/写）、`HiddenProperties`。
- **`LabelDefinitionBuilder`** — `AddCustomBarcode`/`AddSerialNumberBarcode`/`AddPartNumberBarcode`/`AddImeiOneBarcode`/`AddImeiTwoBarcode`/`AddCustomText`/`AddExpiryDateText`/`AddPackingDateText`/`AddDateText`/`AddTotalPriceText`/`AddUnitPriceText`/`AddWeightText`、`AdaptiveRecognition(AdaptiveRecognitionMode)`、`SetHiddenProperty/Properties`、`Build(name)`。（直接将列表传给 `LabelDefinition.Create` 的替代方案。）
- **字段类型**，每个均带静态 `Builder()` 返回流式构建器以及 `Build(string name)`：
  - 条码字段：`CustomBarcode`（`SetSymbologies(IList<Symbology>)` / `SetSymbology(Symbology)`、`SetAnchorRegex(es)`、`SetLocation(...)`）、`SerialNumberBarcode`、`PartNumberBarcode`、`ImeiOneBarcode`、`ImeiTwoBarcode`（预设码制/正则）。
  - 文本字段：`CustomText`（`SetValueRegex(es)`、`SetAnchorRegex(es)`、`SetLocation(...)`）、`ExpiryDateText` / `PackingDateText` / `DateText`（`SetLabelDateFormat(LabelDateFormat)`）、`TotalPriceText`、`UnitPriceText`、`WeightText`。
  - 共享构建器成员（全部可用）：`IsOptional(bool)`、`SetValueRegex(string)` / `SetValueRegexes(IList<string>)`、`SetNumberOfMandatoryInstances(int?)`、`SetHiddenProperty/Properties`。
- **`CapturedLabel`** — `Fields`（`IReadOnlyList<LabelField>`）、`Name`、`Complete`（`bool`）、`PredictedBounds`（`Quadrilateral`）、`DeltaTimeToPrediction`、`TrackingId`（`int`）。
- **`LabelField`** — `Name`、`Type`（`LabelFieldType`：`Barcode`/`Text`/`Unknown`）、`State`（`LabelFieldState`：`Captured`/`Predicted`/`Unknown`）、`Required`（`bool`）、`Barcode`（`Barcode?`）、`Text`（`string?`）、`Date`（`LabelDate?`）、`PredictedLocation`（`Quadrilateral`）。（`ValueType` / `LabelFieldValueType` 仅限 iOS——避免在跨平台 MAUI 代码中使用。）
- **`LabelDate`** — `Year`/`Month`/`Day`（`int?`）、`DayString`/`MonthString`/`YearString`。**`LabelDateFormat`** — `new LabelDateFormat(LabelDateComponentFormat, bool acceptPartialDates)`、`ComponentFormat`、`AcceptPartialDates`。**`LabelDateComponentFormat`** 枚举（分量顺序，如 `MDY`/`DMY`/`YMD`）。
- **`LabelCaptureBasicOverlay`** — 静态方法 `Create(LabelCapture)` / `Create(LabelCapture, DataCaptureView?)`；`Listener`（`ILabelCaptureBasicOverlayListener?`）；`SetBrushForField`/`SetBrushForLabel`；`PredictedFieldBrush`/`CapturedFieldBrush`/`LabelBrush`（读/写）+ 静态 `Default*Brush`；`GetFieldBrush`/`SetFieldBrush(LabelFieldState, Brush?)`；`ShouldShowScanAreaGuides`；`Viewfinder`（`IViewfinder?`）；`Dispose`。在 MAUI 中请使用单参数 `Create(labelCapture)`，并在 `HandlerChanged` 中通过 `dataCaptureView.AddOverlay(overlay)` 挂载。
- **`ILabelCaptureBasicOverlayListener`** — `BrushForField(overlay, field, label)`、`BrushForLabel(overlay, label)`、`OnLabelTapped(overlay, label)`。
- **Validation Flow**（见 [references/validation-flow.md](references/validation-flow.md)）：`LabelCaptureValidationFlowOverlay`（静态 `Create(LabelCapture, DataCaptureView?)`、`Listener`、`ApplySettings`、`OnResume`/`OnPause`、`ShouldHandleKeyboardInsetsInternally`）、`LabelCaptureValidationFlowSettings`（静态 `Create()`、提示/按钮文本属性、`SetPlaceholderText`/`GetPlaceholderText`）、`ILabelCaptureValidationFlowListener`（`OnValidationFlowLabelCaptured(IList<LabelField>)`、`OnManualInputSubmitted`、`OnValidationFlowResultUpdate`）、`LabelResultUpdateType`。
- **`LabelCaptureFeedback`** — 静态属性 `Default`、`Success`（`Core.Common.Feedback.Feedback`）、`Dispose`。
- **`AdaptiveRecognitionMode`** 枚举 — 控制标签定义的云端识别行为（默认 `Off`）。
- **MAUI 专属粘合层**：`ScanditLabelCapture.Initialize()`、`MauiAppBuilder.UseScanditCore(configure => configure.AddDataCaptureView())`、`builder.Services.AddDataCaptureContext(licenseKey)`、`builder.Services.AddCamera(configure => …)`、`<scandit:DataCaptureView>` XAML 控件、`dataCaptureView.HandlerChanged`、`dataCaptureView.AddOverlay(overlay)`、MAUI `Permissions.Camera`、`MainThread.BeginInvokeOnMainThread`。

### 高级主题（在 [references/integration.md](references/integration.md) 中简要涵盖——完整接口请拉取高级配置页面）

以下均为真实符号。[references/integration.md](references/integration.md) 现已包含相关简短章节；切勿编造超出该处记录的签名——如需各平台或 Beta 细节，请拉取高级配置页面：

- **Advanced Overlay（标签上方的任意原生视图）：**`LabelCaptureAdvancedOverlay`、`ILabelCaptureAdvancedOverlayListener`。在 MAUI 中监听器返回**原生**视图（`Android.Views.View` / `UIKit.UIView`），因此需要采用 `partial` 类拆分 + `ToPlatform(...)` 模式（与 MAUI 中的 MatrixScan AR 叠加层相同）。详见 [references/integration.md](references/integration.md) → *Advanced overlay*。
- **Adaptive Recognition —— 云端回退（BETA）：**按标签定义通过 `LabelDefinition.AdaptiveRecognitionMode = AdaptiveRecognitionMode.Auto`（默认 `Off`）启用。处于 Beta 阶段，必须在订阅中开启。详见 [references/integration.md](references/integration.md) → *Adaptive Recognition*。
- **Receipt Scanning（BETA）：**采用不同模式 —— `LabelCaptureAdaptiveRecognitionOverlay`、`ILabelCaptureAdaptiveRecognitionListener`、结果类型 `ReceiptScanningResult` / `ReceiptScanningLineItem`。处于 Beta 阶段且仅限云端；编写代码前请对照 API 参考核实精确的 .NET 方法/属性名。详见 [references/integration.md](references/integration.md) → *Receipt Scanning*。
- **`LabelFieldLocation` / `LabelFieldLocationType`** —— 配合自定义字段构建器的 `SetLocation(...)` 使用。

### MAUI 与单平台 / Barcode-MAUI 的差异（切勿混用）

- **包与初始化**：Label MAUI = 4 个包（`Core`、`Core.Maui`、`Barcode`、`Label`），**无 `Label.Maui`**，**无 `UseScanditLabel()`**。初始化 = **直接**调用 `ScanditLabelCapture.Initialize()` + `.UseScanditCore(c => c.AddDataCaptureView())`。（Barcode MAUI 使用 `Barcode.Maui` 包和 `.UseScanditBarcode()`；非 MAUI 技能则在 `MainApplication`/`AppDelegate` 中调用 `ScanditCaptureCore.Initialize()` + `ScanditBarcodeCapture.Initialize()` + `ScanditLabelCapture.Initialize()`。）
- **视图托管**：MAUI 使用 `<scandit:DataCaptureView>` XAML + 在 `HandlerChanged` 中添加叠加层。（iOS 为 `DataCaptureView.Create(context, CGRect)` + `AddSubview`；Android 为 `DataCaptureView.Create(context)` + `container.AddView`。）
- **监听器基类**：MAUI 为普通类；iOS 为 `NSObject`；Android 为 `Java.Lang.Object`。
- **主线程分派**：MAUI 为 `MainThread.BeginInvokeOnMainThread`；iOS 为 `DispatchQueue.MainQueue` / `InvokeOnMainThread`；Android 为 `RunOnUiThread`。
- **Validation Flow 生命周期**：MAUI **需要调用** `overlay.OnResume()` / `OnPause()`（Android 上执行实际逻辑，iOS 上为空操作）。纯 iOS 技能要求不调用，但在单份 MAUI 构建中需要调用。
