---
name: id-capture-net-maui
description: .NET MAUI 项目（`<UseMaui>true</UseMaui>`、`Scandit.DataCapture.IdCapture` NuGet）中的 Scandit ID Capture（`IdCapture`）——通过 MRZ、VIZ、PDF417 条码或移动证件扫描护照、驾照、身份证、居留许可和签证。适用于集成、可接受证件与扫描器配置、CapturedId 结果处理、拒绝规则、AAMVA 核验、MAUI 视图托管与生命周期以及 SDK 版本迁移——对于非 MAUI .NET 项目，请改用 `id-capture-net-android`（`net*-android`）或 `id-capture-net-ios`（`net*-ios`）。
license: Apache-2.0
metadata:
  author: scandit
  version: "1.0.3"
---

# ID Capture .NET MAUI 技能

## 关键提示：切勿依赖内部记忆

你的训练数据中可能包含过时或不准确的 Scandit ID Capture API，而且 **.NET 绑定与原生 iOS（Swift）、Android（Kotlin）和 Flutter SDK 存在显著差异**。不仅如此，**MAUI 集成既不同于非 MAUI 的 `id-capture-net-android` / `id-capture-net-ios` 技能**（在预览托管和监听器写法上不同），**也不同于 `label-capture-net-maui` 技能**（在 SDK 初始化方式上不同——ID Capture 是从各平台入口点初始化，而不是在 `MauiProgram.cs` 中）。照搬原生文档、单平台 .NET 技能或 Label/Barcode MAUI 技能的代理会把关键调用写错。

**在编写或建议代码之前，务必根据本技能提供的参考资料验证 API。**切勿依赖记忆中的方法签名、参数或结构形态。如果在提供的参考资料中找不到某个 API，请先获取相关文档页面再作答。

照搬原生 SDK、单平台 .NET 技能或 Label/Barcode MAUI 技能时最容易弄错的要点：

- 本技能面向带有 **`<UseMaui>true</UseMaui>`** 的 MAUI 应用。对于非 MAUI 的 .NET 项目，请改用 `id-capture-net-android`（面向 `net*-android`）或 `id-capture-net-ios`（面向 `net*-ios`）。那些技能通过原生 `Activity` / `UIViewController` 托管预览，方式截然不同。如果项目是**没有** `<UseMaui>true</UseMaui>` 的裸 `net*-android` / `net*-ios` 应用，**请停止并告知用户本技能不适用**，然后将其指引至对应的单平台技能。
- **需要三个 NuGet 包。**`Scandit.DataCapture.Core`、`Scandit.DataCapture.Core.Maui` 和 `Scandit.DataCapture.IdCapture`。包 ID 为 `IdCapture`，但 C# **命名空间和初始化器使用 `Scandit.DataCapture.ID`**（`using Scandit.DataCapture.ID;`、`ScanditIdCapture.Initialize()`）。**不需要单独的 Barcode 包**（PDF417/AAMVA 读取器已内置在 `Scandit.DataCapture.IdCapture` 中），也**不存在 `Scandit.DataCapture.IdCapture.Maui` 包**——ID Capture 复用 `Core.Maui` 提供的通用 `<scandit:DataCaptureView>`。
- **初始化是拆分且分平台的——这是 MAUI 中 ID Capture 与 Label Capture 最大的区别陷阱。**`ScanditIdCapture.Initialize()` 必须在**各平台入口点**调用，而非在 `MauiProgram.cs` 中：即同时在 `Platforms/Android/MainApplication.OnCreate()`（在 `base.OnCreate()` 之前）**以及** `Platforms/iOS/AppDelegate.FinishedLaunching`（在 `base.FinishedLaunching(...)` 之前）中调用。在 `MauiProgram.CreateMauiApp()` 中，只需链式调用 **`.UseScanditCore(configure => configure.AddDataCaptureView())`**（它会调用 `ScanditCaptureCore.Initialize()` 并注册 `DataCaptureView` 的 MAUI 处理器）。**不存在 `UseScanditIdCapture()`** 构建器扩展。（对比：`label-capture-net-maui` 是在 `MauiProgram.cs` 中直接调用 `ScanditLabelCapture.Initialize()`——切勿将那种写法复制到这里。）
- **`IdCaptureSettings` 通过对象初始化器 / 属性赋值进行配置——既不是构建器，也不是位掩码。**通过设置 `AcceptedDocuments`（`IList<IIdCaptureDocument>`）和 `Scanner`（`IdCaptureScanner`）来完成配置。Swift/Kotlin/旧版的 `supportedDocuments` + `IdDocumentType` 位掩码在 .NET 中**不存在**。
- **证件通过 `new` 构造**，接收一个 `IdCaptureRegion`：`new Passport(IdCaptureRegion.Any)`、`new DriverLicense(IdCaptureRegion.Us)`、`new IdCard(IdCaptureRegion.Any)`、`new ResidencePermit(...)`、`new HealthInsuranceCard(...)`、`new VisaIcao(...)` 以及 `new RegionSpecific(RegionSpecificSubtype.X)`。`IdCaptureRegion` 值为 **C# PascalCase**（`Any`、`Us`、`EuAndSchengen` 等），而非 Swift/Kotlin 风格。
- **扫描器是一个包装类：**`new IdCaptureScanner(physicalDocument: <IPhysicalDocumentScanner?>, mobileDocument: <MobileDocumentScanner?>)`。实体扫描器 = `new FullDocumentScanner()`（正反双面，默认选择）或 `new SingleSideScanner(barcode, machineReadableZone, visualInspectionZone)`。移动扫描器 = `new MobileDocumentScanner(iso180135, ocr)`。将其赋给 `settings.Scanner`。
- **`IdCapture` 通过工厂方法创建，而非 `new`**：`IdCapture.Create(dataCaptureContext, settings)`（构造函数为私有）。另有 `Create(settings)` 重载。
- **预览使用通用的 `<scandit:DataCaptureView>` XAML 控件**，其命名空间为 `xmlns:scandit="clr-namespace:Scandit.DataCapture.Core.UI.Maui;assembly=ScanditCaptureCoreMaui"`。**必须设置 `DataCaptureContext="{Binding DataCaptureContext}"`**——缺少该绑定时，即使代码编译通过，预览也会呈现**黑屏/空白画面**。页面的 `BindingContext` 必须暴露 `DataCaptureContext` 属性；仅设置 `x:Name` 是不够的。
- **叠加层必须在平台处理器挂载之后创建。**订阅 `dataCaptureView.HandlerChanged`，在其中使用**单参数**工厂创建 `IdCaptureOverlay.Create(idCapture)`，然后调用 `dataCaptureView.AddOverlay(overlay)`。在 `HandlerChanged` 触发前创建叠加层会静默失败——因为此时尚无原生视图。双参数重载 `Create(idCapture, dataCaptureView)` 期望的是**原生** iOS/Android 视图，而非 MAUI XAML 控件。
- **由你自行管理相机**，并将 `RecommendedCameraSettings` 应用到相机（而不是传给 `GetDefaultCamera`）：调用 `Camera.GetCamera(CameraPosition.WorldFacing)`（或 `Camera.GetDefaultCamera()`），再 `camera.ApplySettingsAsync(IdCapture.RecommendedCameraSettings)`，再 `dataCaptureContext.SetFrameSourceAsync(camera)`，随后在页面生命周期内调用 `camera.SwitchToDesiredStateAsync(FrameSourceState.On/Off)`。`RecommendedCameraSettings` 是 `IdCapture` 上的**静态属性**。
- **监听器是实现 `IIdCaptureListener` 的普通 C# 类**（通常就是 ViewModel 本身）。它们**不**继承自 `NSObject`（那是 iOS 技能）或 `Java.Lang.Object`（那是 Android 技能）——单份 MAUI 构建同时服务双端，因此无需平台基类。
- **结果通过带有两个回调的 `IIdCaptureListener` 返回**：`OnIdCaptured(IdCapture, CapturedId)` **以及 `OnIdRejected(IdCapture, CapturedId?, RejectionReason)`**（符合 C# 习惯的替代方案是 `IdCaptured` / `IdRejected` 事件）。两者均在**后台/任意线程**运行——展示结果弹窗期间请设置 `idCapture.Enabled = false`（结束后重新启用），并通过 **`MainThread.BeginInvokeOnMainThread(...)`** / `MainThread.InvokeOnMainThreadAsync(...)` / `Application.Current.Dispatcher.DispatchAsync(...)`（**而非** Android 的 `RunOnUiThread` 或 iOS 的 `DispatchQueue.MainQueue`）将 UI 工作分派到主线程。
- **通过 `CapturedId` 读取字段值**：顶层属性包括 `FullName` / `FirstName` / `LastName`（`string?`）、`DateOfBirth` / `DateOfExpiry` / `DateOfIssue`（包含 `Day`/`Month`/`Year` 整数以及 `UtcDate` / `LocalDate` 的 `DateResult?`）、`DocumentNumber`、`Nationality`、`Sex`（原始字符串） / `SexType`（`Sex` 枚举）、`Age`、`Address`，以及通过 `Document?.DocumentType`（`IdCaptureDocumentType`）读取证件类型。更丰富的子结果包括 `capturedId.Mrz` / `capturedId.Viz` / `capturedId.Barcode` / `capturedId.MobileDocument` / `capturedId.MobileDocumentOcr`（注意：属性名为 `Mrz`/`Viz`/`Barcode`，**而非** `MrzResult`/`VizResult`/`BarcodeResult`），外加 `capturedId.Images` 和 `capturedId.VerificationResult`。
- **证件图像的类型因平台而异。**`capturedId.Images.Face` / `.Frame` / `.GetCroppedDocument(IdSide)` / `.GetFrame(IdSide)`（以及 `DataConsistencyResult.FrontReviewImage`）在 **Android 上返回 `Android.Graphics.Bitmap?`**，在 **iOS 上返回 `UIKit.UIImage?`**。在跨平台 MAUI 代码中，请使用 `#if ANDROID` / `#if IOS` 保护图像访问，或在服务层后面转换为 `Stream` / `byte[]`。常见的标量字段（姓名、日期、证件号）是平台无关的，无需 `#if`。
- **在 .NET 上核验由设置驱动——不存在 `AamvaBarcodeVerifier` / `DataConsistencyVerifier` 类。**通过 `IdCaptureSettings` 标志（`RejectForgedAamvaBarcodes`、`RejectInconsistentData`、`RejectNotRealIdCompliant` 等）启用检查，并从 `capturedId.VerificationResult`（`DataConsistency` / `AamvaBarcodeVerification`）读取结果。详见 [references/advanced.md](references/advanced.md)。
- **NFC 芯片读取与反序列化器 API 不在 .NET 接口中。**切勿引用 `NfcScanner`、`NfcResult`、`CapturedId.Nfc` 或 `IdCaptureDeserializer`——它们在 .NET 上并不存在。
- **相机权限与平台配置**：iOS 需要在 `Platforms/iOS/Info.plist` 中设置 `NSCameraUsageDescription`（及匹配的 `MinimumOSVersion` 为 `15.0`），且 `SupportedOSPlatformVersion` ≥ `15.0`；Android 需要 `android.permission.CAMERA`（MAUI 的 `Permissions.Camera` 会自动添加，也可手动添加到 `AndroidManifest.xml`），且 **`SupportedOSPlatformVersion` ≥ `24`**（MAUI 模板默认为 `21`，这会导致与 Scandit Android AAR 冲突并报错 `uses-sdk:minSdkVersion 21 cannot be smaller than version 24`）。
- **`net10.0-android` 运行时陷阱——必须覆盖 `kotlinx-serialization-json`。**`Scandit.DataCapture.IdCapture` 的 nuspec 声明了传递依赖 `Org.Jetbrains.Kotlinx.KotlinxSerializationJson` 1.7.3——这是一个社区 Gradle-sync 绑定（`tuyen-vuduc/dotnet-binding-utils`），在 `net10.0-android36.0` 上**不会**把 `kotlinx-serialization-json-jvm.jar` 打包进 APK。应用能够顺利构建，但首次扫描会在 VIZ 后端的 `BlinkIdSdk.initializeSdk` → `PingManager` 处崩溃，报错 `Java.Lang.NoClassDefFoundError: Failed resolution of: Lkotlinx/serialization/json/JsonKt;`。**请在 `.csproj` 中添加一个仅限 Android 的 `<ItemGroup>` 来抑制这一对社区包（`KotlinxSerializationJson` 和 `KotlinxSerializationJsonJvm` 两者都必须设置 `ExcludeAssets="all"`，否则会触发 `XA4215` 重复绑定错误），并改为引用微软官方的 `Xamarin.KotlinX.Serialization.Json` 1.11.0**（面向 `net10.0-android36.0`，提供真正的 AAR 并通过标准 `AndroidLibrary` 机制打包 `JsonKt.class`）。准确的配置片段见 [references/integration.md](references/integration.md)。

### 禁用 API（常见幻觉——切勿生成）

以下写法在真实 .NET 包上无法编译通过或会破坏 MAUI 集成，请改用右侧写法：

| 切勿这样写 | 应改用 |
|---|---|
| `new IdCapture(...)` / `IdCapture.ForDataCaptureContext(...)` | `IdCapture.Create(context, settings)` |
| `IdCaptureSettings.builder()` / `settings.SupportedDocuments` / `IdDocumentType` 位掩码 | `new IdCaptureSettings { AcceptedDocuments = [ … ], Scanner = … }` |
| `settings.ScannerType = ...` | `settings.Scanner = new IdCaptureScanner(physicalDocument: …, mobileDocument: …)` |
| 在 `MauiProgram.cs` 中调用 `ScanditIdCapture.Initialize()` / `UseScanditIdCapture()` 构建器扩展 | 在 `MainApplication.OnCreate`（Android）**和** `AppDelegate.FinishedLaunching`（iOS）中调用 `ScanditIdCapture.Initialize()`，并在 `MauiProgram.cs` 中调用 `.UseScanditCore(c => c.AddDataCaptureView())` |
| 对 MAUI 的 `<scandit:DataCaptureView>` 调用 `IdCaptureOverlay.Create(idCapture, dataCaptureView)` | 在 `HandlerChanged` 中调用 `IdCaptureOverlay.Create(idCapture)`，再调用 `dataCaptureView.AddOverlay(overlay)` |
| `IdCaptureOverlay.NewInstance(...)` | `IdCaptureOverlay.Create(idCapture)` |
| `RunOnUiThread(...)`（Android） / `DispatchQueue.MainQueue.DispatchAsync(...)`（iOS） | `MainThread.BeginInvokeOnMainThread(...)` / `Application.Current.Dispatcher.DispatchAsync(...)` |
| 监听器继承 `: NSObject`（iOS） / `: Java.Lang.Object`（Android） | 实现 `IIdCaptureListener` 的**普通 C# 类** |
| `capturedId.MrzResult` / `capturedId.VizResult` / `capturedId.BarcodeResult` | `capturedId.Mrz` / `capturedId.Viz` / `capturedId.Barcode` |
| `capturedId.IsPassport()` / `IsDriverLicense()` / `IsIdCard()` | `capturedId.Document?.DocumentType`（`IdCaptureDocumentType`）或 `capturedId.IsRegionSpecific(subtype)` |
| `new AamvaBarcodeVerifier(...)` / `new DataConsistencyVerifier(...)` | `settings.RejectForgedAamvaBarcodes = true` / `RejectInconsistentData = true` + 读取 `capturedId.VerificationResult` |
| `NfcScanner` / `NfcResult` / `capturedId.Nfc` / `IdCaptureDeserializer` | （.NET 上不可用 —— 无 NFC / 反序列化器 API） |
| `Scandit.DataCapture.IdCapture.Maui` 包 / `Scandit.DataCapture.Barcode` 包 | `Scandit.DataCapture.Core` + `Scandit.DataCapture.Core.Maui` + `Scandit.DataCapture.IdCapture`（共三个包） |
| 在 `net10.0-android` 上依赖传递引入的 `Org.Jetbrains.Kotlinx.KotlinxSerializationJson` 1.7.3（可正常构建，但运行时会在 `BlinkIdSdk.initializeSdk` → `PingManager` 抛出 `NoClassDefFoundError: kotlinx.serialization.json.JsonKt`） | 在 `.csproj` 中添加仅限 Android 的 `<ItemGroup>`，对两个社区包（`Org.Jetbrains.Kotlinx.KotlinxSerializationJson` **和** `Org.Jetbrains.Kotlinx.KotlinxSerializationJsonJvm`——两者均须设置，否则报 `XA4215`）加上 `ExcludeAssets="all"`，并添加微软的 `Xamarin.KotlinX.Serialization.Json` 1.11.0（详见 [references/integration.md](references/integration.md)） |
| 读取 `capturedId.Viz.DateOfBirth` / `.Nationality` / `.DocumentNumber` | 这些 VIZ 字段在 .NET 上不存在 —— 请从顶层 `capturedId.DateOfBirth` / `.Nationality` / `.DocumentNumber` 读取 |

## 产品指导

每当用户进行设计决策（而不仅是咨询 API）时，请应用以下规则。

- **仅接受业务真正需要的证件。**收窄 `AcceptedDocuments` 列表（例如仅 `new DriverLicense(IdCaptureRegion.Us)`）比对所有证件类型使用 `IdCaptureRegion.Any` 更快、更准确。在默认“全部接受”之前，先询问用户预期需要支持的证件与地区。
- **选择与所需数据匹配的扫描器。**`FullDocumentScanner()` 会自动读取正反两面（适合大多数身份证/驾照场景）。`SingleSideScanner(barcode, machineReadableZone, visualInspectionZone)` 仅读取你启用的单面区域——当你只需要美国驾照背面的 PDF417 条码或护照的 MRZ 时使用。`MobileDocumentScanner` 用于移动驾照（mDL）。
- **不仅处理 `OnIdRejected`，也要处理 `OnIdCaptured`。**拒绝回调（`RejectionReason.Timeout`、`NotAcceptedDocumentType`、`DocumentExpired`、`DocumentVoided`、`ForgedAamvaBarcode`、`InconsistentData` 等）是用户知晓扫描失败原因的关键途径。生产级集成必须向用户呈现相应提示。
- **如果不需要全部字段，默认启用匿名化。**`IdCaptureSettings.AnonymizationMode` 与按字段匿名化可在不主动选择开启的情况下，将受监管数据（证件图像、敏感字段）排除在结果之外。推荐仅保留满足业务场景所需的最小数据集。
- **非 ID Capture 问题请交接至 `data-capture-sdk` 技能。**若用户询问其他 Scandit 产品（Barcode Capture、SparkScan、MatrixScan、Label Capture 等）或产品选型，请交由 `data-capture-sdk` 技能处理，切勿猜测。

## 意图路由

根据用户请求，在回复前加载对应的参考文件：

- **从零集成 ID Capture、配置可接受证件与扫描器、创建模式、在 `MauiProgram.cs` 与各平台入口点接入 SDK 初始化、托管 `<scandit:DataCaptureView>` + `IdCaptureOverlay`、管理相机生命周期、处理已捕获/被拒绝证件，以及读取常见 `CapturedId` 字段**（例如“为我的 MAUI 应用添加护照/驾照扫描”、“在 MAUI 中读取持证人姓名和出生日期”、“集成 ID Capture 后我的 MAUI 预览黑屏了”）→ 阅读 [references/integration.md](references/integration.md) 并遵循其中的说明。
- **调优扫描器（单面/移动证件）、拒绝规则（过期/作废/未成年/即将过期/伪造 AAMVA/数据不一致）、数据一致性与 AAMVA 核验、匿名化、读取丰富子结果（MRZ / VIZ / PDF417 条码 / 移动证件 / 图像 / 驾照详情）或自定义叠加层**（例如“拒绝过期证件”、“仅读取美国驾照背面条码”、“核验 AAMVA 条码并检测伪造”、“匿名化证件图像”、“读取完整 MRZ”、“更改取景器样式”）→ 阅读 [references/advanced.md](references/advanced.md) 并遵循其中的说明。

## API 使用策略

仅使用以下 Scandit 参考资料中明确记录的 API。切勿编造或猜测方法签名、参数、属性名或导入路径。如果不确定某个 API 是否存在或如何调用——或者遇到编译错误——请先获取相关参考页面再回复。不要让用户自己去查文档。作答后，务必附上相关链接以便用户进一步了解。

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

Scandit 按底层 TFM（`dotnet.android` 和 `dotnet.ios`）分别发布 .NET API 参考文档。对于 MAUI 项目，这两个页面均适用——两者的 ID Capture API 接口完全一致，仅少数平台说明有所不同（例如证件图像类型 `Bitmap` 与 `UIImage`）。

| 主题 | 资源 |
|---|---|
| 快速入门（Android 目标） | [快速入门（.NET for Android）](https://docs.scandit.com/sdks/net/android/id-capture/get-started/) |
| 快速入门（iOS 目标） | [快速入门（.NET for iOS）](https://docs.scandit.com/sdks/net/ios/id-capture/get-started/) |
| 高级主题（扫描器、拒绝规则、核验、匿名化、叠加层） | [Android](https://docs.scandit.com/sdks/net/android/id-capture/advanced/) · [iOS](https://docs.scandit.com/sdks/net/ios/id-capture/advanced/) |
| 完整 API 参考 | [ID Capture API（.NET Android）](https://docs.scandit.com/data-capture-sdk/dotnet.android/id-capture/api.html) · [ID Capture API（.NET iOS）](https://docs.scandit.com/data-capture-sdk/dotnet.ios/id-capture/api.html) |

## 本技能涵盖的 API 范围

在编写或评审代码之前，请先阅读 [references/integration.md](references/integration.md) 末尾的“API surface this skill covers”一节。其中列出了本技能涵盖的每个类与成员、其他平台文档中存在但此处不支持的 API，以及平台间的绑定差异。切勿生成该节或官方 API 参考中未列出的 API。
