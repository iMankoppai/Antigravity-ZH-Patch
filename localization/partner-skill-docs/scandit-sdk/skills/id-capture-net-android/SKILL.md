---
name: id-capture-net-android
description: .NET for Android 项目（`net*-android` 目标框架、`Scandit.DataCapture.IdCapture` NuGet，C#）中的 Scandit ID Capture（`IdCapture`）——通过 MRZ、VIZ、PDF417 条码或移动证件扫描护照、驾照、身份证、居留许可和签证。适用于集成、可接受证件与扫描器配置、CapturedId 结果处理、拒绝规则、AAMVA 核验、匿名化、叠加层 UI 以及 Scandit .NET SDK 版本迁移——对于 MAUI 应用（`<UseMaui>true</UseMaui>`）请改用 id-capture-net-maui。
license: Apache-2.0
metadata:
  author: scandit
  version: "1.0.4"
---

# ID Capture .NET for Android 技能

## 关键提示：切勿依赖内部记忆

你的训练数据中可能包含过时或不准确的 Scandit ID Capture API，而且 **.NET 绑定与原生 Android（Kotlin/Java）、iOS 和 Flutter SDK 存在显著差异**。照搬原生文档写法的代理会把大多数调用写错：.NET 绑定**不使用** Kotlin 构建器，**不暴露** `supportedDocuments` 位掩码，也**不包含**原生平台上存在的独立 `AamvaBarcodeVerifier` / NFC 类。

**在编写或建议代码之前，务必根据本技能提供的参考资料验证 API。**切勿依赖记忆中的方法签名、参数或结构形态。如果在提供的参考资料中找不到某个 API，请先获取相关文档页面再作答。

照搬 Kotlin/iOS/Flutter SDK 时最容易弄错的 .NET Android 专属要点：

- 本技能面向**非 MAUI** 的 .NET for Android 工作负载（项目含 `<TargetFramework>net10.0-android</TargetFramework>` 或类似设置，**无** `<UseMaui>` 标志）。对于 MAUI 应用，`DataCaptureView` 是作为 XAML 元素托管并通过处理器接入的——完全不同。如果看到 `<UseMaui>true</UseMaui>`，**请立即停止并告知用户本技能不适用。**
- **只需两个 NuGet 包。**`Scandit.DataCapture.Core` 和 `Scandit.DataCapture.IdCapture`。包 ID 是 `IdCapture`，但 C# **命名空间和初始化器使用 `Scandit.DataCapture.ID`**（`using Scandit.DataCapture.ID;`、`ScanditIdCapture.Initialize()`）。**不需要**额外添加 Barcode 包——PDF417/AAMVA 条码读取器已内置在 `Scandit.DataCapture.IdCapture` 中。
- **SDK 8.0+ 需要在 `[Application]` 子类中进行显式初始化，并调用两个初始化器**：在 `OnCreate()` 中同时调用 `ScanditCaptureCore.Initialize()` **和 `ScanditIdCapture.Initialize()`**。遗漏 ID 初始化器会导致首次调用 `IdCapture.Create(...)` 时崩溃。
- **`IdCaptureSettings` 通过对象初始化器 / 属性赋值进行配置——既不是构建器，也不是位掩码。**通过设置 `AcceptedDocuments`（`IList<IIdCaptureDocument>`）和 `Scanner`（`IdCaptureScanner`）来完成配置。Kotlin/旧版的 `supportedDocuments` + `IdDocumentType` 位掩码在 .NET 中**不存在**。
- **证件通过 `new` 构造**，接收一个 `IdCaptureRegion`：`new Passport(IdCaptureRegion.Any)`、`new DriverLicense(IdCaptureRegion.Us)`、`new IdCard(IdCaptureRegion.Any)`、`new ResidencePermit(...)`、`new HealthInsuranceCard(...)`、`new VisaIcao(...)` 以及 `new RegionSpecific(RegionSpecificSubtype.X)`。`IdCaptureRegion` 值为 **C# PascalCase**（`Any`、`Us`、`EuAndSchengen` 等），而非 Kotlin 的下划线风格。
- **扫描器是一个包装类：**`new IdCaptureScanner(physicalDocument: <IPhysicalDocumentScanner?>, mobileDocument: <MobileDocumentScanner?>)`。实体扫描器 = `new FullDocumentScanner()`（正反双面，默认选择）或 `new SingleSideScanner(barcode, machineReadableZone, visualInspectionZone)`。移动扫描器 = `new MobileDocumentScanner(iso180135, ocr)`。将其赋给 `settings.Scanner`。
- **`IdCapture` 通过工厂方法创建，而非 `new`**：`IdCapture.Create(dataCaptureContext, settings)`（构造函数为私有）。另有 `Create(settings)` 重载。
- **由你自行管理相机**，并将 `RecommendedCameraSettings` 应用到相机（而不是传给 `GetDefaultCamera`）：调用 `Camera.GetDefaultCamera()`，再 `camera.ApplySettingsAsync(IdCapture.RecommendedCameraSettings)`，再 `dataCaptureContext.SetFrameSourceAsync(camera)`，随后在生命周期内调用 `camera.SwitchToDesiredStateAsync(FrameSourceState.On/Off)`。`RecommendedCameraSettings` 是 `IdCapture` 上的**静态属性**。
- **视图是通用的 `DataCaptureView`；叠加层为 `IdCaptureOverlay.Create(idCapture, dataCaptureView)`**（双参数工厂方法，会自动挂载——与其他某些模式不同）。之后可按需设置 `overlay.IdLayoutStyle = IdLayoutStyle.Square`。
- **结果通过带有两个回调的 `IIdCaptureListener` 返回**：`OnIdCaptured(IdCapture, CapturedId)` **以及 `OnIdRejected(IdCapture, CapturedId?, RejectionReason)`**（符合 C# 习惯的替代方案是 `IdCaptured` / `IdRejected` 事件）。两者均在**后台/任意线程**运行——请将 UI 工作分派到主线程（`view.Post(...)` 或 `RunOnUiThread(...)`），在展示结果弹窗期间设置 `idCapture.Enabled = false`，结束后再重新启用。
- **通过 `CapturedId` 读取字段值**：顶层属性包括 `FullName` / `FirstName` / `LastName`（`string?`）、`DateOfBirth` / `DateOfExpiry` / `DateOfIssue`（包含 `Day`/`Month`/`Year` 整数以及 `UtcDate` / `LocalDate` 的 `DateResult?`）、`DocumentNumber`、`Nationality`、`Sex`（原始字符串） / `SexType`（`Sex` 枚举）、`Age`、`Address`，以及通过 `Document?.DocumentType`（`IdCaptureDocumentType`）读取证件类型。更丰富的子结果包括 `capturedId.Mrz` / `capturedId.Viz` / `capturedId.Barcode` / `capturedId.MobileDocument` / `capturedId.MobileDocumentOcr`（注意：属性名为 `Mrz`/`Viz`/`Barcode`，**而非** `MrzResult`/`VizResult`/`BarcodeResult`），外加 `capturedId.Images` 和 `capturedId.VerificationResult`。
- **在 .NET 上核验由设置驱动——不存在 `AamvaBarcodeVerifier` / `DataConsistencyVerifier` 类。**通过 `IdCaptureSettings` 标志（`RejectForgedAamvaBarcodes`、`RejectInconsistentData`、`RejectNotRealIdCompliant` 等）启用检查，并从 `capturedId.VerificationResult`（`DataConsistency` / `AamvaBarcodeVerification`）读取结果。详见 [references/advanced.md](references/advanced.md)。
- **NFC 芯片读取与反序列化器 API 不在 .NET 接口中。**切勿引用 `NfcScanner`、`NfcResult`、`CapturedId.Nfc` 或 `IdCaptureDeserializer`——它们在 .NET Android 上并不存在。
- **Android 的 `SupportedOSPlatformVersion` 必须 ≥ `24`**；Activity 必须使用 `Theme.AppCompat` 派生主题（`CameraPermissionActivity` 辅助类继承自 `AppCompatActivity`）；且**切勿**在 `AndroidManifest.xml` 中为带有 `[Activity]` 特性的类声明 `<activity>`。这些 Android 基础配置与所有 Scandit .NET Android 应用一致——详见 [references/integration.md](references/integration.md)。

### 禁用 API（常见幻觉——切勿生成）

以下写法在真实 .NET 包上无法编译通过，请改用右侧写法：

| 切勿这样写 | 应改用 |
|---|---|
| `new IdCapture(...)` / `IdCapture.ForDataCaptureContext(...)` | `IdCapture.Create(context, settings)` |
| `IdCaptureSettings.builder()` / `settings.SupportedDocuments` / `IdDocumentType` 位掩码 | `new IdCaptureSettings { AcceptedDocuments = [ … ], Scanner = … }` |
| `settings.ScannerType = ...` | `settings.Scanner = new IdCaptureScanner(physicalDocument: …, mobileDocument: …)` |
| `IdCaptureOverlay.NewInstance(...)` | `IdCaptureOverlay.Create(idCapture, dataCaptureView)` |
| `capturedId.MrzResult` / `capturedId.VizResult` / `capturedId.BarcodeResult` | `capturedId.Mrz` / `capturedId.Viz` / `capturedId.Barcode` |
| `capturedId.IsPassport()` / `IsDriverLicense()` / `IsIdCard()` | `capturedId.Document?.DocumentType`（`IdCaptureDocumentType`）或 `capturedId.IsRegionSpecific(subtype)` |
| `new AamvaBarcodeVerifier(...)` / `AamvaBarcodeVerifier.Create(...)` | `settings.RejectForgedAamvaBarcodes = true` + 读取 `capturedId.VerificationResult.AamvaBarcodeVerification` |
| `new DataConsistencyVerifier(...)` | `settings.RejectInconsistentData = true` + 读取 `capturedId.VerificationResult.DataConsistency` |
| `NfcScanner` / `NfcResult` / `capturedId.Nfc` | （.NET Android 上不可用 —— 无 NFC API） |
| `capturedId.VisaDetails` / `PassportType` / `MobileDocumentDataElement` | （.NET Android 上不可用） |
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

- **从零集成 ID Capture、配置可接受证件与扫描器、创建模式、托管 `DataCaptureView` + `IdCaptureOverlay`、接入相机生命周期、处理已捕获/被拒绝证件，以及读取常见 `CapturedId` 字段**（例如“为我的 .NET Android 应用添加护照/驾照扫描”、“在 C# 中读取持证人姓名和出生日期”、“扫描身份证并显示证件号”）→ 阅读 [references/integration.md](references/integration.md) 并遵循其中的说明。
- **调优扫描器（单面/移动证件）、拒绝规则（过期/作废/未成年/即将过期/伪造 AAMVA/数据不一致）、数据一致性与 AAMVA 核验、匿名化、读取丰富子结果（MRZ / VIZ / PDF417 条码 / 移动证件 / 图像 / 驾照详情）或自定义叠加层**（例如“拒绝过期证件”、“仅读取美国驾照背面条码”、“核验 AAMVA 条码并检测伪造”、“匿名化证件图像”、“读取完整 MRZ”、“更改取景器样式”）→ 阅读 [references/advanced.md](references/advanced.md) 并遵循其中的说明。
- **升级现有 ID Capture 集成的 Scandit .NET SDK 版本**（例如“将 ID Capture 从 6.x 迁移到 7”、“将 Scandit 更新到最新版本”、“我们用的是 7.x，升级包后构建失败”、“从旧版 `SupportedDocuments` API 迁移”、代码中仍使用 `SupportedDocuments` / `IdDocumentType` / `SupportedSides`，或升级 8.x 后应用启动崩溃）→ 阅读 [references/migration.md](references/migration.md) 并遵循其中的说明。ID Capture 在 `dotnet.android` 上自 6.16 起提供；6→7 是会破坏编译的证件/扫描器重构，而 7→8 需要添加显式 SDK 初始化。

## API 使用策略

仅使用以下 Scandit 参考资料中明确记录的 API。切勿编造或猜测方法签名、参数、属性名或导入路径。如果不确定某个 API 是否存在或如何调用——或者遇到编译错误——请先获取相关参考页面再回复。不要让用户自己去查文档。作答后，务必附上相关链接以便用户进一步了解。

**绝不要自行拼凑或猜测文档 URL。**当你需要某个特定类或属性的 API 页面时：
1. 首先检查你已获取的页面是否包含指向该页面的直接超链接——主题页面通常会直接链接到相关的 API 符号。发起抓取请求时务必同时要求提取链接与正文。
2. 如果未找到直接链接，请获取 API 索引页（见下表中的**完整 API 参考**），从中提取实际链接后再访问。

URL 结构可能会有所不同（例如包含 `api/ui/` 子目录），盲目猜测会导致 404 错误。

## 许可证密钥

扫描功能需要 Scandit 许可证密钥。本技能对应的许可证产品为 `native`，许可证平台为 `android`。

请按以下顺序处理——绝不要因为 MCP 而阻塞用户：

1. **已连接 Scandit MCP 服务器**——调用 `ensure_scanner_setup`，传入产品 `native`、平台 `android`、`app_identifier`（应用的 bundle id 或 application id；Web 应用则填生产域名，切勿填 `localhost`）以及 `env_var` 为 `SCANDIT_LICENSE_KEY`。不要执行它返回的命令。然后用该结果或 `list_license_keys` 中的密钥 ID 调用 `get_license_key`；如果 `list_license_keys` 显示该密钥不是试用密钥，请先征求用户同意再获取。聊天中最多只显示脱敏后的预览，绝不要输出完整密钥。
2. **尚未连接**——仅提醒用户一次，告知他们可以在其 MCP 客户端中连接远程 Scandit MCP 服务器 `https://ssl.scandit.com/mcp`，然后从第 1 步继续。不要自行修改 MCP 客户端配置。

   由于认证基于浏览器，因此**不支持无头环境或 CI 环境**。该服务器仅签发**试用**密钥，绝不会创建、吊销或修改生产许可证。
3. **用户拒绝或没有 MCP 客户端**——用户可自行在 <https://ssl.scandit.com> 生成密钥（尚无账号可前往 <https://ssl.scandit.com/dashboard/sign-up?p=test> 注册）并将其粘贴进来。

**随后将密钥写入代码**：用 `get_license_key` 返回的密钥，或用户粘贴/提供的密钥，替换许可证密钥调用中的占位符——聊天中依然只展示脱敏预览。不要在项目目录、文件或环境变量中自行搜索密钥。

## 参考资料

根据用户的问题引导其访问合适的资源：

| 主题 | 资源 |
|---|---|
| 快速入门 | [快速入门（.NET for Android）](https://docs.scandit.com/sdks/net/android/id-capture/get-started/) |
| 高级主题（扫描器、拒绝规则、核验、匿名化、叠加层） | [高级配置](https://docs.scandit.com/sdks/net/android/id-capture/advanced/) |
| 迁移 / 升级 SDK 版本（6→7、7→8） | [references/migration.md](references/migration.md) · [迁移 6→7](https://docs.scandit.com/sdks/net/android/migrate-6-to-7/) · [迁移 7→8](https://docs.scandit.com/sdks/net/android/migrate-7-to-8/) |
| 完整 API 参考 | [ID Capture API（.NET Android）](https://docs.scandit.com/data-capture-sdk/dotnet.android/id-capture/api.html) |

## 本技能涵盖的 API 范围

参考资料涵盖官方 RST 文档（`docs/source/id-capture/api/**`）中标注 `:available: dotnet.android` 的所有类。ID Capture 自 **6.16** 起支持 `dotnet.android`，但现代证件/扫描器 API（`AcceptedDocuments`、`IdCaptureScanner`、`FullDocumentScanner`）引入于 **7.0–8.0**，核验结果模型引入于 **8.0**——因此本技能面向当前 **8.x** 稳定版。

- **`IdCapture`**（`Scandit.DataCapture.ID.Capture`）— 静态方法 `Create(DataCaptureContext?, IdCaptureSettings)` / `Create(IdCaptureSettings)`；`Context`（只读）；`Enabled`（读/写——展示结果时设为 `false`，扫描时设为 `true`）；`ApplySettings(IdCaptureSettings)`；`AddListener` / `RemoveListener(IIdCaptureListener)`；静态属性 `RecommendedCameraSettings`；`Feedback`（读/写）；`Reset()`；`ExternalTransactionId`（读/写，8.0）；`event EventHandler<IdCapturedEventArgs> IdCaptured`；`event EventHandler<IdRejectedEventArgs> IdRejected`；`Dispose()`。
- **`IdCaptureSettings`** — `new IdCaptureSettings()` 后设置属性：`Scanner`（`IdCaptureScanner`）、`AcceptedDocuments` / `RejectedDocuments`（`IList<IIdCaptureDocument>`）、`RejectVoidedIds`、`RejectExpiredIds`、`RejectIdsExpiringIn`（`Duration?`）、`RejectNotRealIdCompliant`、`RejectForgedAamvaBarcodes`、`RejectInconsistentData`、`RejectHolderBelowAge`（`int?`）、`DecodeBackOfEuropeanDrivingLicense`、`AnonymizationMode`（`IdAnonymizationMode`）、`AnonymizeDefaultFields`；方法：`AddAnonymizedField(doc, IdFieldType)`、`Get/SetShouldPassImageTypeToResult(IdImageType, bool)`、`SetProperty`/`GetProperty`。**无构建器。**
- **`IdCaptureScanner`** — `new IdCaptureScanner(IPhysicalDocumentScanner? physicalDocument, MobileDocumentScanner? mobileDocument)`；`PhysicalDocument` / `MobileDocument`（只读）。
- **实体扫描器**（`IPhysicalDocumentScanner`）：`new FullDocumentScanner()`；`new SingleSideScanner(bool barcode, bool machineReadableZone, bool visualInspectionZone)`（属性 `Barcode`/`MachineReadableZone`/`VisualInspectionZone`）。
- **`MobileDocumentScanner`** — `new MobileDocumentScanner(bool iso180135, bool ocr)`；`Ocr`（只读）。（ISO 读取器绑定为 `GetIso180135`——很少读取。）
- **证件**（`IIdCaptureDocument`，属性 `Region` + `DocumentType`）：`new IdCard(IdCaptureRegion)`、`new DriverLicense(IdCaptureRegion)`、`new Passport(IdCaptureRegion)`、`new VisaIcao(IdCaptureRegion)`、`new ResidencePermit(IdCaptureRegion)`、`new HealthInsuranceCard(IdCaptureRegion)`、`new RegionSpecific(RegionSpecificSubtype)`（另暴露 `Subtype`）。
- **`IdCaptureRegion`** 枚举 — `Any`、`EuAndSchengen` 以及约 250 个 PascalCase 国家/地区值（`Us`、`Uk`、`Uae`、`Germany` 等）。
- **`IIdCaptureListener`** — `OnIdCaptured(IdCapture, CapturedId)`、`OnIdRejected(IdCapture, CapturedId?, RejectionReason)`。**`IdCapturedEventArgs`**（`IdCapture`、`CapturedId`） / **`IdRejectedEventArgs`**（`IdCapture`、`CapturedId?`、`Reason`）。
- **`CapturedId`**（`Scandit.DataCapture.ID.Data`）— `FirstName`/`LastName`/`FullName`、`Sex`/`SexType`、`DateOfBirth`/`DateOfExpiry`/`DateOfIssue`（`DateResult?`）、`Nationality`/`NationalityISO`、`Address`、`Age`（`int?`）、`Expired`（`bool?`）、`Document`（`IIdCaptureDocument?`）、`IssuingCountry`/`IssuingCountryIso`、`DocumentNumber`/`DocumentAdditionalNumber`、`Barcode`/`Mrz`/`Viz`/`MobileDocument`/`MobileDocumentOcr`（子结果）、`Images`（`IdImages`）、`VerificationResult`、`UsRealIdStatus`、`CitizenPassport`、`AnonymizedFields`；方法 `IsRegionSpecific(subtype)`、`IsAnonymized(field)`。
- **`DateResult`** — `Day`/`Month`/`Year`（`int`）、`LocalDate`/`UtcDate`（`DateTime`）。
- **子结果**：`MrzResult`、`VizResult`、`BarcodeResult`（丰富的 AAMVA 字段集）、`MobileDocumentResult`、`MobileDocumentOcrResult`、`DrivingLicenseDetails` / `DrivingLicenseCategory`、`ProfessionalDrivingPermit`、`VehicleRestriction` —— 完整字段列表见 [references/advanced.md](references/advanced.md) 及官方文档。
- **`IdImages`** — `Face`、`Frame`、`GetCroppedDocument(IdSide)`、`GetFrame(IdSide)`（在 Android 上均为 `Android.Graphics.Bitmap?`）。
- **`IdCaptureOverlay`**（`Scandit.DataCapture.ID.UI.Overlay`）— 静态方法 `Create(IdCapture, DataCaptureView?)` / `Create(IdCapture)`；`IdLayoutStyle`（`Rounded`/`Square`）、`IdLayoutLineStyle`（`Bold`/`Light`）、`TextHintPosition`、`ShowTextHints`、`CapturedBrush`/`LocalizedBrush`/`RejectedBrush` + 静态 `Default*Brush`；`SetFrontSideTextHint`/`SetBackSideTextHint`。
- **`IdCaptureFeedback`** — 静态属性 `DefaultFeedback`；`IdCaptured` / `IdRejected`（`Feedback`）。
- **核验**（`Scandit.DataCapture.ID.Verification`）— `VerificationResult`（`DataConsistency` / `AamvaBarcodeVerification`）、`DataConsistencyResult`（`AllChecksPassed`、`FailedChecks`/`PassedChecks`/`SkippedChecks` 为 `DataConsistencyCheck` 标志、`FrontReviewImage`）、`AamvaBarcodeVerificationResult`（`AllChecksPassed`、`Status`）、`AamvaBarcodeVerificationStatus`（`Authentic`/`LikelyForged`/`Forged`）。**无校验器类——由设置驱动。**
- **枚举**：`RejectionReason`、`IdCaptureDocumentType`、`RegionSpecificSubtype`、`IdSide`、`CapturedSides`、`Sex`、`UsRealIdStatus`、`IdAnonymizationMode`、`IdImageType`、`IdFieldType`。**`Duration`** —— `new Duration(days, months, years)`。

### 文档中有记录（面向其他平台）但 `dotnet.android` 不支持——切勿使用

- **NFC**（`NfcScanner`、`NfcResult`、`NfcScannerListener`、`CapturedId.Nfc`）—— 仅限 Android/iOS 原生；不在 .NET 接口中。
- **反序列化器**（`IdCaptureDeserializer`、`IIdCaptureDeserializerListener`）—— 仅限原生 Android。
- **独立的 `AamvaBarcodeVerifier`** —— 仅限 Web/Xamarin；在 .NET 上使用 `RejectForgedAamvaBarcodes` + `CapturedId.VerificationResult`。
- **`CapturedId.VisaDetails` / `VisaDetails` / `ApplicationStatus`、`PassportType`、`MobileDocumentDataElement` / `MobileDocumentScanner.ElementsToRetain`、`LocalizedOnlyId`、`BarcodeMetadata`、`IdCaptureTrigger`** —— 在 `dotnet.android` 上不可用。
- **`CapturedId.IsIdCard()` / `IsPassport()` / `IsDriverLicense()` / … 辅助方法** —— .NET 上不存在；请使用 `Document?.DocumentType`。
- **`VizResult` 上的大多数姓名/身份字段**（`Sex`、`DateOfBirth`、`Nationality`、`Address`、`DocumentNumber`、`DateOfExpiry`、`DateOfIssue`）—— `dotnet.android` 上不存在；请从顶层 `CapturedId` 读取。
