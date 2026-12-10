---
name: id-capture-ios
description: 原生 iOS Swift 项目（UIKit 或 SwiftUI）中的 Scandit ID Capture（`IdCapture`）——在 iOS 上通过 MRZ、VIZ、PDF417 条码或移动证件扫描护照、驾照、身份证、居留许可、医保卡和签证。适用于 Swift、UIKit 或 SwiftUI iOS 应用中的集成、可接受证件与扫描器配置、CapturedId 结果处理、拒绝规则、AAMVA 核验、匿名化、叠加层 UI、相机生命周期以及 Scandit iOS SDK 版本迁移。
license: Apache-2.0
metadata:
  author: scandit
  version: "1.0.4"
---

# ID Capture iOS（Swift/UIKit）技能

## 关键提示：切勿依赖内部记忆

你的训练数据中可能包含过时或不准确的 Scandit ID Capture API。iOS Swift API 在主要版本之间经历了大幅变更，且**原生 iOS SDK 与 Android（Kotlin/Java）、.NET、Flutter 及 React Native SDK 存在显著差异**。直接照搬其他平台文档的写法会产生无法编译的代码。

**在编写或建议代码之前，务必根据本技能提供的参考资料验证 API。**最常见的错误代码来源：

- **v6 API**——`supportedDocuments`（如 `.idCardVIZ`/`.dlVIZ` 这类位掩码枚举）、`supportedSides` 以及基于会话的回调（`didCaptureIn session:frameData:`）均已在 v7 中被替换。切勿生成其中任何一项。
- **v7.x API**——`settings.scannerType = FullDocumentScanner()` 已在 v8 中被替换；当前属性名为 `scanner`，并接收 `IdCaptureScanner` 包装器：`settings.scanner = IdCaptureScanner(physicalDocument: FullDocumentScanner())`。
- **ObjC 前缀**——Objective-C SDK 的所有类型都带有 `SDC` 前缀（`SDCIdCapture`、`SDCCapturedId` 等）。这些前缀在 Swift 中**不会**出现。切勿在 Swift 代码中生成 `SDCIdCapture`、`SDCIdCaptureSettings` 等。
- **跨平台混用**——Android 使用 `IdCapture.forDataCaptureContext(...)`，.NET 使用 `IdCapture.Create(...)`，Flutter 使用不同的构建方式。Swift API 则是 `IdCapture(context:settings:)`。
- **独立校验器类**——原生 iOS SDK 中不存在 `AamvaBarcodeVerifier` 和 `DataConsistencyVerifier`。核验由设置驱动：设置 `rejectForgedAamvaBarcodes = true` / `rejectInconsistentData = true` 并读取 `capturedId.verificationResult`。
- **NFC**——原生 iOS 存在 `NfcScanner`，但**不在本技能覆盖范围内**。若用户询问 NFC，请引导其查阅官方文档。

### 禁用 API（常见幻觉——切勿生成）

| 切勿这样写 | 应改用 |
|---|---|
| `IdCapture.Create(context, settings)` / `IdCapture.forDataCaptureContext(...)` | `IdCapture(context: context, settings: settings)` |
| `settings.supportedDocuments = [.idCardVIZ, .dlVIZ, ...]` | `settings.acceptedDocuments = [IdCard(region: .any), ...]` |
| `settings.supportedSides = .frontOnly` | `settings.scanner = IdCaptureScanner(physicalDocument: SingleSideScanner(...))` |
| `settings.scannerType = FullDocumentScanner()`（v7 API） | `settings.scanner = IdCaptureScanner(physicalDocument: FullDocumentScanner())` |
| `new AamvaBarcodeVerifier(...)` / `AamvaBarcodeVerifier.Create(...)` | `settings.rejectForgedAamvaBarcodes = true` + 读取 `capturedId.verificationResult.aamvaBarcodeVerification` |
| `new DataConsistencyVerifier(...)` | `settings.rejectInconsistentData = true` + 读取 `capturedId.verificationResult.dataConsistency` |
| `capturedId.barcodeResult` | `capturedId.barcode` |
| `capturedId.Images` / `capturedId.VerificationResult`（PascalCase，.NET 风格） | `capturedId.images` / `capturedId.verificationResult`（camelCase） |
| 在 Swift 中使用 `SDCIdCapture` / `SDCCapturedId` / 任何 `SDC` 前缀类型 | `IdCapture` / `CapturedId`（Swift 中无前缀） |
| `DataCaptureContext.ForLicenseKey(...)`（.NET）或 `DataCaptureContext.forLicenseKey(...)`（Android） | `DataCaptureContext.initialize(licenseKey: "...")`，然后使用 `DataCaptureContext.shared` |

## 产品指导

- **仅接受业务真正需要的证件。**询问用户预期支持的证件类型与地区。不在 `acceptedDocuments` 中的证件会以 `RejectionReason.notAcceptedDocumentType` 被拒绝。
- **选择与所需数据匹配的扫描器。**询问用户是需要正反两面数据、仅特定区域还是手机展示的移动证件，然后据此选择 `FullDocumentScanner`、`SingleSideScanner` 或 `MobileDocumentScanner`。详情见 [references/advanced.md](references/advanced.md)。
- **不仅处理 `didCapture`，也要处理 `didReject`。**拒绝回调（`RejectionReason.timeout`、`.notAcceptedDocumentType`、`.documentExpired`、`.holderUnderage`、`.forgedAamvaBarcode`、`.inconsistentData` 等）是让用户知晓扫描未成功原因的关键途径。
- **与 BarcodeCapture 模式共存。**`IdCapture` 与 `BarcodeCapture` 可在同一个 `DataCaptureContext` 上共同运行（例如机场页面同时扫描登机牌条码和护照）。将两个模式挂载到同一个上下文（通过各自的 iOS 构造函数 `IdCapture(context:settings:)` / `BarcodeCapture(context:settings:)`），各自绑定监听器，并通过 `isEnabled` 切换启停即可——无需移除一个才能添加另一个。详见 [references/advanced.md](references/advanced.md)。
- **留意默认匿名化列表。**为满足地区合规要求，SDK 默认会对部分字段进行匿名化处理（例如德国身份证上的证件号）。如果某字段意外为 `nil`，请检查 `capturedId.anonymizedFields`。详见 [references/advanced.md](references/advanced.md)。
- **非 ID Capture 问题请交接至 `data-capture-sdk` 技能。**若用户询问 Barcode Capture、SparkScan、MatrixScan、Label Capture 或产品选型，请交由 `data-capture-sdk` 技能处理。

## 意图路由

根据用户请求，在回复前加载对应的参考文件：

- **从零集成 ID Capture，或任何关于证件选择、扫描器选型、拒绝规则、图像采集或结果读取（顶层字段或区域专属 `mrzResult`/`vizResult`/`barcode`）的问题** → 阅读 [references/integration.md](references/integration.md) 并遵循其中的说明。
- **USDL 核验（伪造条码、数据不一致、`frontReviewImage`）、匿名化、与 BarcodeCapture 共存、叠加层自定义或自定义反馈** → 阅读 [references/advanced.md](references/advanced.md) 并遵循其中的说明。
- **升级现有 ID Capture 集成的 Scandit iOS SDK 版本**（例如“从 6.x 迁移到 7”、“将 Scandit 更新到最新版本”、“我们用的是 7.x，升级包后构建报错”、代码中仍使用 `supportedDocuments` / `IdDocumentType` / `didCaptureIn session:`）→ 阅读 [references/migration.md](references/migration.md) 并遵循其中的说明。

## API 使用策略

仅使用以下 Scandit 参考资料中明确记录的 API。切勿编造或猜测方法签名、参数或属性名。如果不确定某个 API 是否存在或如何调用——或者遇到编译错误——请先获取相关文档页面再回复。不要让用户自己去查文档。作答后，务必附上相关链接以便用户进一步了解。

**绝不要自行拼凑或猜测文档 URL。**请先获取索引页并跟随其中的链接。

## 许可证密钥

扫描功能需要 Scandit 许可证密钥。本技能对应的许可证产品为 `native`，许可证平台为 `ios`。

请按以下顺序处理——绝不要因为 MCP 而阻塞用户：

1. **已连接 Scandit MCP 服务器**——调用 `ensure_scanner_setup`，传入产品 `native`、平台 `ios`、`app_identifier`（应用的 bundle id 或 application id；Web 应用则填生产域名，切勿填 `localhost`）以及 `env_var` 为 `SCANDIT_LICENSE_KEY`。不要执行它返回的命令。然后用该结果或 `list_license_keys` 中的密钥 ID 调用 `get_license_key`；如果 `list_license_keys` 显示该密钥不是试用密钥，请先征求用户同意再获取。聊天中最多只显示脱敏后的预览，绝不要输出完整密钥。
2. **尚未连接**——仅提醒用户一次，告知他们可以在其 MCP 客户端中连接远程 Scandit MCP 服务器 `https://ssl.scandit.com/mcp`，然后从第 1 步继续。不要自行修改 MCP 客户端配置。

   由于认证基于浏览器，因此**不支持无头环境或 CI 环境**。该服务器仅签发**试用**密钥，绝不会创建、吊销或修改生产许可证。
3. **用户拒绝或没有 MCP 客户端**——用户可自行在 <https://ssl.scandit.com> 生成密钥（尚无账号可前往 <https://ssl.scandit.com/dashboard/sign-up?p=test> 注册）并将其粘贴进来。

**随后将密钥写入代码**：用 `get_license_key` 返回的密钥，或用户粘贴/提供的密钥，替换许可证密钥调用中的占位符——聊天中依然只展示脱敏预览。不要在项目目录、文件或环境变量中自行搜索密钥。

## 参考资料

| 主题 | 资源 |
|---|---|
| 快速入门（iOS） | [快速入门（iOS Swift）](https://docs.scandit.com/sdks/ios/id-capture/get-started/) |
| 高级主题 | [高级配置（iOS）](https://docs.scandit.com/sdks/ios/id-capture/advanced/) |
| SDK 版本迁移 | [references/migration.md](references/migration.md) · [迁移 6→7](https://docs.scandit.com/sdks/ios/migrate-6-to-7/) · [迁移 7→8](https://docs.scandit.com/sdks/ios/migrate-7-to-8/) |
| 完整 API 参考 | [ID Capture API（iOS）](https://docs.scandit.com/data-capture-sdk/ios/id-capture/api.html) |

## 本技能涵盖的 API 范围

涵盖原生 iOS SDK 上的所有可用类。现代证件/扫描器 API（`acceptedDocuments`、`IdCaptureScanner`、`FullDocumentScanner`）引入于 **7.0**；拒绝标志与核验结果模型引入于 **7.6/8.0**。本技能面向当前 **8.x** 稳定版。

- **`IdCapture`** — `IdCapture(context: DataCaptureContext, settings: IdCaptureSettings)`；`isEnabled`（读/写）；`addListener(_:)` / `removeListener(_:)`（`IdCaptureListener`）；`static recommendedCameraSettings`；`feedback`（`IdCaptureFeedback`）；`reset()`；`applySettings(_:)`。
- **`IdCaptureSettings`** — `IdCaptureSettings()`；属性：`scanner`（`IdCaptureScanner`）、`acceptedDocuments` / `rejectedDocuments`（`[any IdCaptureDocument]`）、`rejectVoidedIds`、`rejectExpiredIds`、`rejectIdsExpiringIn`（`Duration?`）、`rejectNotRealIdCompliant`、`rejectForgedAamvaBarcodes`、`rejectInconsistentData`、`rejectHolderBelowAge`（`Int?`）、`anonymizationMode`（`IdAnonymizationMode`）；方法：`setIncludeImage(_:for:)` / `includeImage(for:)`、`addAnonymizedField(_:forDocument:)`、`removeAnonymizedField(_:forDocument:)`。
- **`IdCaptureScanner`** — `IdCaptureScanner(physicalDocument: (any PhysicalDocumentScanner)?)` 及 `IdCaptureScanner(physicalDocument:mobileDocument:)`；属性 `physicalDocument` / `mobileDocument`。
- **实体证件扫描器**：`FullDocumentScanner()` —— 双面全区域；`SingleSideScanner(enablingBarcode:machineReadableZone:visualInspectionZone:)` —— 单面指定区域；属性 `barcode` / `machineReadableZone` / `visualInspectionZone`。
- **`MobileDocumentScanner`** — `MobileDocumentScanner(enablingIso180135:ocr:)`；属性 `iso180135` / `ocr`。`iso180135` 使用 ISO 18013-5 二维码 + 蓝牙交接；`ocr` 读取另一台设备屏幕上展示的移动证件。
- **证件类型**（`IdCaptureDocument` 协议，属性 `region: IdCaptureRegion` + `documentType: IdCaptureDocumentType`）：`IdCard(region:)`、`DriverLicense(region:)`、`Passport(region:)`、`VisaIcao(region:)`、`ResidencePermit(region:)`、`HealthInsuranceCard(region:)`、`RegionSpecific(subtype: RegionSpecificSubtype)`。
- **`IdCaptureRegion`** 枚举 — `.any`、`.euAndSchengen` 以及约 250 个地区值（`.us`、`.uk`、`.uae`、`.germany` 等）。
- **`IdCaptureListener`** 协议 — `idCapture(_:didCapture:)`（必需）、`idCapture(_:didReject:reason:)`（必需）。
- **`CapturedId`** — `fullName` / `firstName` / `lastName`（`String?`）、`sex` / `sexType`、`dateOfBirth` / `dateOfExpiry` / `dateOfIssue`（`DateResult?`）、`nationality` / `nationalityISO`、`address`、`age`（`Int?`）、`isExpired`、`document`（`(any IdCaptureDocument)?`）、`issuingCountry`（`IdCaptureRegion`）、`documentNumber` / `documentAdditionalNumber`、`vizResult` / `mrzResult` / `barcode` / `mobileDocumentResult` / `mobileDocumentOcrResult`、`images`（`IdImages`）、`verificationResult`（`VerificationResult`）、`usRealIdStatus`。
- **`DateResult`** — `day` / `month` / `year`（`Int`）。
- **`IdImages`** — `face`（`UIImage?`）、`frame`（`UIImage?`）、`croppedDocument(side:)`（`UIImage?`）。
- **`VerificationResult`** — `dataConsistency`（`DataConsistencyResult?`）、`aamvaBarcodeVerification`（`AamvaBarcodeVerificationResult?`）。
- **`DataConsistencyResult`** — `allChecksPassed`、`frontReviewImage`（`UIImage?`）。
- **`AamvaBarcodeVerificationResult`** — `status`（`AamvaBarcodeVerificationStatus`：`.authentic` / `.likelyForged` / `.forged`）。
- **`IdCaptureOverlay`** — `IdCaptureOverlay(idCapture:view:)`；`idLayoutStyle`（`IdLayoutStyle`：`.rounded` / `.square`）、`idLayoutLineStyle`（`IdLayoutLineStyle`：`.bold` / `.light`）、`showTextHints`、`textHintPosition`、`setFrontSideTextHint(_:)` / `setBackSideTextHint(_:)`、`capturedBrush` / `localizedBrush` / `rejectedBrush`。
- **`IdCaptureFeedback`** — `IdCaptureFeedback()`；`idCaptured` / `idRejected`（`Feedback`）；静态属性 `default`。
- **`DataCaptureContext`** — `DataCaptureContext.initialize(licenseKey:)` 后使用 `DataCaptureContext.shared`；`setFrameSource(_:completionHandler:)`；`removeCurrentMode()` / `removeAllModes()`。
- **`Camera`** — `Camera.default`；`switch(toDesiredState:)`（`.on` / `.off`）；`apply(_:)`。
- **`DataCaptureView`** — `DataCaptureView(context:frame:)`；`autoresizingMask`。
- **`RejectionReason`** 枚举 — `.notAcceptedDocumentType`、`.invalidFormat`、`.documentVoided`、`.timeout`、`.documentExpired`、`.documentExpiresSoon`、`.notRealIdCompliant`、`.holderUnderage`、`.forgedAamvaBarcode`、`.inconsistentData`。
- **`IdAnonymizationMode`** 枚举 — `.none`、`.fieldsOnly`、`.imagesOnly`、`.fieldsAndImages`。
- **`IdImageType`** 枚举 — `.face`、`.croppedDocument`、`.frame`。
- **`IdLayoutStyle`** / **`IdLayoutLineStyle`** / **`TextHintPosition`** — 叠加层外观枚举。

### 原生 iOS 上可用但本技能未涵盖的内容

- **NFC**（`NfcScanner`、`NfcScannerListener`）—— 仅限原生 iOS；由单独技能涵盖。
- **反序列化器**（`IdCaptureDeserializer`）—— 原生 iOS 上可用，但不属于本技能范围。
