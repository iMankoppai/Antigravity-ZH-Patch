---
name: id-capture-android
description: 原生 Android（Kotlin 或 Java）项目中的 Scandit ID Capture（`IdCapture`）——通过 MRZ、VIZ、PDF417 条码或移动证件扫描护照、驾照、身份证、居留许可、医保卡和签证。适用于集成、可接受证件与扫描器配置、CapturedId 结果处理、拒绝规则、AAMVA 核验、匿名化、叠加层 UI、相机生命周期以及 Scandit Android SDK 版本迁移。
license: Apache-2.0
metadata:
  author: scandit
  version: "1.0.4"
---

# ID Capture Android（Kotlin/Java）技能

## 关键提示：切勿依赖内部记忆

你的训练数据中可能包含过时或不准确的 Scandit ID Capture API。Android API 在主要版本之间经历了大幅变更，且**原生 Android SDK（Kotlin/Java）与 iOS（Swift）、.NET、Flutter 及 React Native SDK 存在显著差异**。直接照搬其他平台文档的写法会产生无法编译的代码。

**在编写或建议代码之前，务必根据本技能提供的参考资料验证 API。**最常见的错误代码来源：

- **v6 API**——`supportedDocuments`（如 `ID_CARD_VIZ`/`DL_VIZ` 这类 `IdDocumentType` 位掩码）、`supportedSides` 以及基于会话的回调（`onIdCaptured(idCapture, session, frameData)`）均已在 v7 中被替换。切勿生成其中任何一项。
- **v7.x API**——`settings.scannerType = FullDocumentScanner()` 已在 v8 中被替换；当前属性名为 `scanner`，并接收 `IdCaptureScanner` 包装器：`settings.scanner = IdCaptureScanner(FullDocumentScanner())`。
- **跨平台混用**——iOS 使用 `IdCapture(context:settings:)`，.NET 使用 `IdCapture.Create(...)`，Flutter 使用不同的构建方式。Android API 则是静态工厂 `IdCapture.forDataCaptureContext(context, settings)`。
- **区域结果属性名**——在 Android 上区域结果为 `capturedId.mrz`、`capturedId.viz`、`capturedId.barcode`（以及 `capturedId.mobileDocument`）——**不是** `mrzResult` / `vizResult` / `barcodeResult`（那是 iOS/.NET 风格的命名）。
- **枚举命名风格**——Android 枚举使用 `UPPER_SNAKE_CASE`：`IdCaptureRegion.ANY`、`IdCaptureRegion.EU_AND_SCHENGEN`、`RejectionReason.DOCUMENT_EXPIRED`、`IdAnonymizationMode.FIELDS_AND_IMAGES`，而非 Swift 的 `.any` / `.documentExpired` 驼峰命名。
- **独立校验器类**——这里不使用 `AamvaBarcodeVerifier` / `DataConsistencyVerifier`。核验由设置驱动：设置 `rejectForgedAamvaBarcodes = true` / `rejectInconsistentData = true` 并读取 `capturedId.verificationResult`。
- **图像返回开关**——Android 使用 `settings.setShouldPassImageTypeToResult(IdImageType.FACE, true)`，而非 iOS 的 `setIncludeImage(_:for:)`。
- **NFC**——原生 Android 支持 NFC 芯片读取，但**不在本技能覆盖范围内**。若用户询问 NFC，请引导其查阅官方文档。

### 禁用 API（常见幻觉——切勿生成）

| 切勿这样写 | 应改用                                                                                                  |
|---|--------------------------------------------------------------------------------------------------------------|
| `IdCapture(context, settings)`（iOS） / `IdCapture.Create(...)`（.NET） / `new IdCapture(...)` | `IdCapture.forDataCaptureContext(context, settings)`                                                         |
| `settings.supportedDocuments = [...]` / `IdDocumentType` 位掩码 | `settings.acceptedDocuments = listOf(IdCard(IdCaptureRegion.ANY), ...)`                                      |
| `settings.supportedSides = ...` | `settings.scanner = IdCaptureScanner(SingleSideScanner(...))`                                                |
| `settings.scannerType = FullDocumentScanner()`（v7 API） | `settings.scanner = IdCaptureScanner(FullDocumentScanner())`                                                 |
| `settings.setIncludeImage(true, ...)`（iOS） | `settings.setShouldPassImageTypeToResult(IdImageType.CROPPED_DOCUMENT, true)`                                |
| `IdCaptureRegion.Any` / `.us` / `RejectionReason.documentExpired`（驼峰/帕斯卡命名） | `IdCaptureRegion.ANY` / `IdCaptureRegion.US` / `RejectionReason.DOCUMENT_EXPIRED`（全大写下划线）              |
| `AamvaBarcodeVerifier(...)` / `AamvaBarcodeVerifier.create(...)` | `settings.rejectForgedAamvaBarcodes = true` + 读取 `capturedId.verificationResult?.aamvaBarcodeVerification` |
| `DataConsistencyVerifier(...)` | `settings.rejectInconsistentData = true` + 读取 `capturedId.verificationResult?.dataConsistency`             |
| `capturedId.mrzResult` / `capturedId.vizResult` / `capturedId.barcodeResult` | `capturedId.mrz` / `capturedId.viz` / `capturedId.barcode`                                                   |
| `DataCaptureContext.initialize(licenseKey:)`（iOS） / `.ForLicenseKey(...)`（.NET） | `DataCaptureContext.forLicenseKey("...")`                                                                    |
| `IdCaptureOverlay(idCapture, view)`（iOS 风格构造函数） | `IdCaptureOverlay.newInstance(idCapture, dataCaptureView)`                                                   |

## 产品指导

- **仅接受业务真正需要的证件。**询问用户预期支持的证件类型与地区。不在 `acceptedDocuments` 中的证件会以 `RejectionReason.NOT_ACCEPTED_DOCUMENT_TYPE` 被拒绝。精确收窄列表（例如仅 `DriverLicense(IdCaptureRegion.US)`）比在所有证件类型上使用 `IdCaptureRegion.ANY` 更快、更准确。
- **选择与所需数据匹配的扫描器。**询问用户是需要正反两面数据、仅特定区域还是手机展示的移动证件，然后据此选择 `FullDocumentScanner`、`SingleSideScanner` 或 `MobileDocumentScanner`。详情见 [references/advanced.md](references/advanced.md)。
- **不仅处理 `onIdCaptured`，也要处理 `onIdRejected`。**拒绝回调（`RejectionReason.TIMEOUT`、`.NOT_ACCEPTED_DOCUMENT_TYPE`、`.DOCUMENT_EXPIRED`、`.HOLDER_UNDERAGE`、`.FORGED_AAMVA_BARCODE`、`.INCONSISTENT_DATA` 等）是让用户知晓扫描未成功原因的关键途径。
- **回调运行在后台线程。**`onIdCaptured` 与 `onIdRejected` 均在非主线程触发——所有 UI 操作必须通过 `runOnUiThread {}`（Activity）或提交到主线程 `Handler` 执行。在回调开头处理结果时设置 `idCapture.isEnabled = false`，待用户准备好继续扫描后再重新启用。
- **与 BarcodeCapture 模式共存。**`IdCapture` 与 `BarcodeCapture` 可在同一个 `DataCaptureContext` 上共同运行（例如机场页面同时扫描登机牌条码和护照）。分别使用各自的 `forDataCaptureContext` 工厂创建模式并绑定各自监听器，通过 `isEnabled` 切换启停即可——无需移除一个才能添加另一个。详见 [references/advanced.md](references/advanced.md)。
- **留意默认匿名化列表。**为满足地区合规要求，SDK 默认会对部分字段进行匿名化处理（例如德国身份证上的证件号）。如果某字段意外为 `null`，请检查 `capturedId.anonymizedFields`。详见 [references/advanced.md](references/advanced.md)。
- **非 ID Capture 问题请交接至 `data-capture-sdk` 技能。**若用户询问 Barcode Capture、SparkScan、MatrixScan、Label Capture 或产品选型，请交由 `data-capture-sdk` 技能处理。

## 意图路由

根据用户请求，在回复前加载对应的参考文件：

- **从零集成 ID Capture，或任何关于证件选择、扫描器选型、拒绝规则、图像采集或结果读取（顶层字段或区域专属 `mrz`/`viz`/`barcode`）的问题** → 阅读 [references/integration.md](references/integration.md) 并遵循其中的说明。
- **USDL 核验（伪造条码、数据不一致、`frontReviewImage`）、匿名化、作废证件检测、欧盟驾照背面解码、与 BarcodeCapture 共存、移动证件（mDL）、叠加层自定义或自定义反馈** → 阅读 [references/advanced.md](references/advanced.md) 并遵循其中的说明。
- **升级现有 ID Capture 集成的 Scandit Android SDK 版本**（例如“从 6.x 迁移到 7”、“将 Scandit 更新到最新版本”、“我们用的是 7.x，升级依赖后构建报错”、代码中仍使用 `supportedDocuments` / `IdDocumentType` / `onIdCaptured(idCapture, session, frameData)`）→ 阅读 [references/migration.md](references/migration.md) 并遵循其中的说明。

## API 使用策略

仅使用以下 Scandit 参考资料中明确记录的 API。切勿编造或猜测方法签名、参数或属性名。如果不确定某个 API 是否存在或如何调用——或者遇到编译错误——请先获取相关参考页面再回复。不要让用户自己去查文档。作答后，务必附上相关链接以便用户进一步了解。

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

| 主题 | 资源 |
|---|---|
| 快速入门（Android） | [快速入门（Android）](https://docs.scandit.com/sdks/android/id-capture/get-started/) |
| 高级主题 | [高级配置（Android）](https://docs.scandit.com/sdks/android/id-capture/advanced/) |
| SDK 版本迁移 | [references/migration.md](references/migration.md) · [迁移 6→7](https://docs.scandit.com/sdks/android/migrate-6-to-7/) · [迁移 7→8](https://docs.scandit.com/sdks/android/migrate-7-to-8/) |
| 完整 API 参考 | [ID Capture API（Android）](https://docs.scandit.com/data-capture-sdk/android/id-capture/api.html) |

## 本技能涵盖的 API 范围

涵盖原生 Android SDK 上的所有可用类。现代证件/扫描器 API（`acceptedDocuments`、`IdCaptureScanner`、`FullDocumentScanner`）引入于 **7.0**；拒绝标志与核验结果模型引入于 **7.6/8.0**。本技能面向当前 **8.x** 稳定版。

- **`IdCapture`** — 静态方法 `IdCapture.forDataCaptureContext(context: DataCaptureContext, settings: IdCaptureSettings)`；`isEnabled`（读/写）；`addListener(IdCaptureListener)` / `removeListener(...)`；静态方法 `createRecommendedCameraSettings()`；`feedback`（`IdCaptureFeedback`）；`reset()`；`applySettings(settings)`。
- **`IdCaptureSettings`** — `IdCaptureSettings()`；属性：`scanner`（`IdCaptureScanner`）、`acceptedDocuments` / `rejectedDocuments`（`List<IdCaptureDocument>`）、`rejectVoidedIds`、`rejectExpiredIds`、`rejectIdsExpiringIn`（`Duration?`）、`rejectNotRealIdCompliant`、`rejectForgedAamvaBarcodes`、`rejectInconsistentData`、`rejectHolderBelowAge`（`Int?`）、`decodeBackOfEuropeanDrivingLicense`、`anonymizationMode`（`IdAnonymizationMode`）、`anonymizeDefaultFields`；方法：`setShouldPassImageTypeToResult(IdImageType, Boolean)`、`addAnonymizedField(document, IdFieldType)`。
- **`IdCaptureScanner`** — `IdCaptureScanner(physicalDocument: PhysicalDocumentScanner?)` 及 `IdCaptureScanner(physicalDocument:, mobileDocument:)`。
- **实体证件扫描器**：`FullDocumentScanner()` —— 双面全区域；`SingleSideScanner(barcode: Boolean, machineReadableZone: Boolean, visualInspectionZone: Boolean)` —— 单面指定区域。
- **`MobileDocumentScanner`** — `MobileDocumentScanner(iso180135: Boolean, ocr: Boolean)`（另有 `MobileDocumentScanner()` 及 `elementsToRetain` 重载）。`iso180135` 使用 ISO 18013-5 二维码 + 蓝牙交接；`ocr` 读取另一台设备屏幕上展示的移动证件。
- **证件类型**（`IdCaptureDocument`，属性 `region` + `documentType`）：`IdCard(IdCaptureRegion)`、`DriverLicense(IdCaptureRegion)`、`Passport(IdCaptureRegion)`、`VisaIcao(IdCaptureRegion)`、`ResidencePermit(IdCaptureRegion)`、`HealthInsuranceCard(IdCaptureRegion)`、`RegionSpecific(RegionSpecificSubtype)`。
- **`IdCaptureRegion`** 枚举 — `ANY`、`EU_AND_SCHENGEN` 以及约 250 个地区值（`US`、`UK`、`UAE`、`GERMANY` 等），全部采用 `UPPER_SNAKE_CASE`。
- **`IdCaptureListener`** — `onIdCaptured(mode: IdCapture, id: CapturedId)`、`onIdRejected(mode: IdCapture, id: CapturedId?, reason: RejectionReason)`。（以上为 SDK 的接口参数名，亦用于官方示例；Kotlin 允许在覆写时重命名。）
- **`CapturedId`** — `fullName` / `firstName` / `lastName`（`String?`）、`sex` / `sexType`、`dateOfBirth` / `dateOfExpiry` / `dateOfIssue`（`DateResult?`）、`nationality`、`address`、`age`（`Int?`）、`isExpired`、`document`（`IdCaptureDocument?`）、`issuingCountry`（`IdCaptureRegion`）、`documentNumber` / `documentAdditionalNumber`、`viz` / `mrz` / `barcode` / `mobileDocument`（`VizResult?`/`MrzResult?`/`BarcodeResult?`/`MobileDocumentResult?`）、`images`（`IdImages`）、`verificationResult`（`VerificationResult?` —— 可空）、`anonymizedFields`。
- **`DateResult`** — `day` / `month`（`Int?`）、`year`（`Int`）、`localDate` / `utcDate`（`java.util.Date`）。
- **`IdImages`** — `face`（`Bitmap?`）、`frame`（`Bitmap?`）、`getCroppedDocument(side: IdSide)`（`Bitmap?`）。
- **`VerificationResult`** — `dataConsistency`（`DataConsistencyResult?`）、`aamvaBarcodeVerification`（`AamvaBarcodeVerificationResult?`）。
- **`DataConsistencyResult`** — `allChecksPassed`、`frontReviewImage`（`Bitmap?`）。
- **`AamvaBarcodeVerificationResult`** — `status`（`AamvaBarcodeVerificationStatus`：`AUTHENTIC` / `LIKELY_FORGED` / `FORGED`）。
- **`IdCaptureOverlay`** — `IdCaptureOverlay.newInstance(idCapture, dataCaptureView)`；`idLayoutStyle`（`IdLayoutStyle`：`ROUNDED` / `SQUARE`）、`idLayoutLineStyle`（`IdLayoutLineStyle`：`BOLD` / `LIGHT`）、`showTextHints`、`setFrontSideTextHint(...)` / `setBackSideTextHint(...)`、`capturedBrush` / `localizedBrush` / `rejectedBrush`。
- **`IdCaptureFeedback`** — `IdCaptureFeedback()`；`idCaptured` / `idRejected`（`Feedback`）；静态方法 `defaultFeedback()`。
- **`DataCaptureContext`** — `DataCaptureContext.forLicenseKey("...")`；`setFrameSource(camera)`；`removeCurrentMode()` / `removeAllModes()`。
- **`Camera`** — `Camera.getDefaultCamera(IdCapture.createRecommendedCameraSettings())`；`switchToDesiredState(FrameSourceState.ON / OFF)`。
- **`DataCaptureView`** — `DataCaptureView.newInstance(context, dataCaptureContext)`。
- **`RejectionReason`** 枚举 — `NOT_ACCEPTED_DOCUMENT_TYPE`、`INVALID_FORMAT`、`DOCUMENT_VOIDED`、`TIMEOUT`、`SINGLE_IMAGE_NOT_RECOGNIZED`、`DOCUMENT_EXPIRED`、`DOCUMENT_EXPIRES_SOON`、`NOT_REAL_ID_COMPLIANT`、`HOLDER_UNDERAGE`、`FORGED_AAMVA_BARCODE`、`INCONSISTENT_DATA`。
- **`IdAnonymizationMode`** 枚举 — `NONE`、`FIELDS_ONLY`、`IMAGES_ONLY`、`FIELDS_AND_IMAGES`。
- **`IdImageType`** 枚举 — `FACE`、`CROPPED_DOCUMENT`、`FRAME`。
- **`IdSide`** 枚举 — `FRONT`、`BACK`。

### 原生 Android 上可用但本技能未涵盖的内容

- **NFC** 芯片读取 —— 仅限原生 Android；请查阅官方文档。
- **反序列化器**（`IdCaptureDeserializer`）—— 原生 Android 上可用，但不属于本技能范围。
