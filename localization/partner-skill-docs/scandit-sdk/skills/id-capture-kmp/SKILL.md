---
name: id-capture-kmp
description: Kotlin Multiplatform（KMP）/ Compose Multiplatform 项目（`com.kmp.datacapture.id.*`，面向 Android + iOS 的共享 commonMain）中的 Scandit ID Capture（`IdCapture`）——通过 MRZ、VIZ、PDF417 条码或移动证件扫描护照、驾照、身份证、居留许可和签证。适用于集成、可接受证件与扫描器配置、CapturedId 结果处理、拒绝规则、AAMVA 核验、匿名化和共享视图托管——非原生 Android 或原生 iOS 技能（它们的 API 不同）。
license: Apache-2.0
metadata:
  author: scandit
  version: "1.0.3"
---

# ID Capture Kotlin Multiplatform（KMP）技能

## 关键提示：切勿依赖内部记忆

你的训练数据极大概率**完全不包含 Scandit Kotlin Multiplatform SDK 的知识**——它是全新推出的；即便训练数据涉及 Scandit，覆盖的也只是原生 Android、iOS、Flutter、.NET 或 Web SDK，它们拥有不同的类型、工厂方法名和属性名。从上述任何平台模式套用到 KMP 上都会生成无法编译的代码。

**在编写或建议代码之前，务必根据本技能提供的参考资料验证 API。**最常见的错误代码来源：

- **包命名空间**——Kotlin 导入根包为 `com.kmp.datacapture.*`（`com.kmp.datacapture.core.*`、`com.kmp.datacapture.id.*`），**而非** `com.scandit.datacapture.*`（原生 Android/iOS 命名空间）。Gradle/Maven **坐标**则是 `com.scandit.datacapture.kmp:<artifact>:<version>`——与 Kotlin 包名不同。切勿混淆二者。
- **模式创建工厂**——KMP 使用 `IdCapture.forContext(dataCaptureContext, settings)`。这**不是**原生 Android 的 `IdCapture.forDataCaptureContext(...)`，不是 iOS 的 `IdCapture(context:settings:)` 初始化器，也不是 `.NET` 的 `IdCapture.Create(...)`。
- **设置构造器**——`IdCaptureSettings.idCaptureSettings()` 是伴生工厂函数，而非无参构造函数（KMP 上不存在 `IdCaptureSettings()`）。
- **扫描器属性名与形态**——属性名为 `settings.scannerType`（类型为 `IdCaptureScanner`），**而非** `settings.scanner`（原生 Android 的命名）。关键之处在于，KMP 上是**直接**赋值具体扫描器实例——`settings.scannerType = FullDocumentScanner()`——不存在像原生 Android 那样的包装器构造函数 `IdCaptureScanner(FullDocumentScanner())`。在 KMP 上，`FullDocumentScanner`、`SingleSideScanner` 和 `MobileDocumentScanner` 均直接继承自 `IdCaptureScanner`。
- **KMP 不支持实体 + 移动组合扫描器**——`scannerType` 仅持有一个扫描器值。与原生 Android 的 `IdCaptureScanner(physicalDocument:, mobileDocument:)` 组合构造函数不同，KMP 没有在同一个 `IdCaptureSettings` 中同时扫描实体证件和移动证件的文档化方式——每个设置对象只能选定一个 `scannerType`。如果用户要求同时扫描两者，请明确告知 KMP 不支持，而不要编造组合构造函数。
- **`SingleSideScanner` 在 KMP 上有第 4 个参数**——`SingleSideScanner(barcode: Boolean, machineReadableZone: Boolean, visualInspectionZone: Boolean, freeFormText: Boolean = false)`。其中 `freeFormText` 参数为 KMP 专属。
- **结果属性命名与原生 Android 存在差异**——使用 `capturedId.sexType`（`Sex` 枚举：`FEMALE` / `MALE` / `UNSPECIFIED`），而非 `capturedId.sex`。区域结果为 `capturedId.mrz` / `.viz` / `.barcode` / `.mobileDocument` / `.mobileDocumentOcr`——绝不是 `mrzResult`/`vizResult`/`barcodeResult`。
- **核验与作废检测由设置驱动，而非独立类**——不存在 `AamvaBarcodeVerifier`、`DataConsistencyVerifier` 或专用的“作废结果”类型。请设置 `settings.rejectForgedAamvaBarcodes` / `rejectInconsistentData` / `rejectVoidedIds`，然后读取 `capturedId.verificationResult`（AAMVA/一致性核验）或处理 `RejectionReason.DOCUMENT_VOIDED` 分支（作废检测）。
- **附加模块不提供任何 Kotlin API**——`id-aamva-barcode-verification`、`id-europe-driving-license` 和 `id-voided-detection` 仅是纯粹的 Gradle/SPM 依赖容器，用于解锁由基础 `id` 模块中已存在的 `IdCaptureSettings` 标志所控制的原生功能。切勿编造类似 `com.kmp.datacapture.idAamvaBarcodeVerification.SomeClass` 的导入——其中没有任何可导入的内容。
- **叠加层工厂**——`IdCaptureOverlay.withIdCapture(idCapture)` / `IdCaptureOverlay.withIdCaptureForView(idCapture, view)`。既不是 `.newInstance(...)`（原生 Android），也不是构造函数。
- **枚举命名风格**——全程采用 `UPPER_SNAKE_CASE`：`IdCaptureRegion.ANY`、`RejectionReason.DOCUMENT_EXPIRED`、`IdAnonymizationMode.FIELDS_AND_IMAGES`、`IdLayoutStyle.ROUNDED`——切勿使用 Swift 风格的 `.any` / `.documentExpired`。
- **NFC、反序列化以及部分其他原生专属接口完全不属于 KMP**——见文末“可用但未涵盖”一节。不要推荐这些功能，它们在该 SDK 中并不存在。

### 禁用 API（常见幻觉——切勿生成）

| 切勿这样写 | 应改用 |
|---|---|
| `IdCapture.forDataCaptureContext(context, settings)`（原生 Android） / `IdCapture(context:settings:)`（iOS） / `IdCapture.Create(...)`（.NET） | `IdCapture.forContext(dataCaptureContext, settings)` |
| `IdCaptureSettings()`（裸构造函数） | `IdCaptureSettings.idCaptureSettings()` |
| `settings.scanner = IdCaptureScanner(FullDocumentScanner())`（原生 Android 包装器风格） | `settings.scannerType = FullDocumentScanner()` |
| `settings.scanner = IdCaptureScanner(physicalDocument = ..., mobileDocument = ...)`（组合扫描器） | KMP 上不可用 —— 仅选择单个 `scannerType` 值 |
| `IdCaptureOverlay.newInstance(idCapture, dataCaptureView)`（原生 Android） | `IdCaptureOverlay.withIdCaptureForView(idCapture, dataCaptureView)` 或 `IdCaptureOverlay.withIdCapture(idCapture)` |
| `capturedId.sex` | `capturedId.sexType`（`Sex` 枚举） |
| `capturedId.mrzResult` / `.vizResult` / `.barcodeResult` | `capturedId.mrz` / `.viz` / `.barcode` |
| `AamvaBarcodeVerifier(...)` / `DataConsistencyVerifier(...)` | `settings.rejectForgedAamvaBarcodes` / `settings.rejectInconsistentData`，然后读取 `capturedId.verificationResult` |
| `import com.kmp.datacapture.idAamvaBarcodeVerification.*` 或类似名称的附加组件导入 | 无需导入任何内容 —— 仅添加 Gradle/SPM 依赖，然后使用基础模块的 `IdCaptureSettings` 标志 |
| `IdCaptureRegion.Any` / `.us` / `RejectionReason.documentExpired`（驼峰命名） | `IdCaptureRegion.ANY` / `IdCaptureRegion.US` / `RejectionReason.DOCUMENT_EXPIRED` |
| 以 `DataCaptureContext.forLicenseKey(key)` 作为主要模式 | `DataCaptureContext.initialize("...")`（官方 KMP 示例采用的模式；`forLicenseKey` 虽存在但非规范示例写法） |
| `com.scandit.datacapture.id.*` 导入 | `com.kmp.datacapture.id.*`（Kotlin 包名与 Maven group 不同） |

## 产品指导

- **这是共享代码 SDK——绝大部分逻辑应放在 `commonMain`。**`DataCaptureContext`、`IdCaptureSettings`、`IdCapture`、`IdCaptureListener` 以及 `DataCaptureView` 的配置都位于 `commonMain` 的共享 `ScreenModel`/ViewModel 类中。只有薄薄一层宿主代码（嵌入原生视图、驱动生命周期事件）在 `androidApp` 与 `iosApp` 之间有所区别。
- **仅接受业务真正需要的证件。**询问所需证件类型与地区。不在 `acceptedDocuments` 中的证件会以 `RejectionReason.NOT_ACCEPTED_DOCUMENT_TYPE` 被拒绝。
- **选择与所需数据匹配的扫描器。**`FullDocumentScanner()` 用于双面/全区域，`SingleSideScanner(...)` 用于特定区域，`MobileDocumentScanner(...)` 用于 mDL/ISO 18013-5。详见 [`references/integration.md`](references/integration.md)。
- **不仅处理 `onIdCaptured`，也要处理 `onIdRejected`。**针对不同 `RejectionReason` 向用户展示明确提示。
- **两个监听器回调在原生侧均可能在非主线程运行**——请参照 [`references/integration.md`](references/integration.md) 中与官方示例一致的共享 `StateFlow`/`ScreenModel` 模式分派影响 UI 的状态变更，切勿直接在回调中修改 UI 状态。
- **AAMVA 核验、欧盟驾照背面解码和作废证件检测各自都需要额外添加 Gradle/SPM 依赖**（位于基础 `id` 产物之外）——附加模块纯粹用于链接原生检测库，Kotlin API 完全位于基础的 `IdCaptureSettings`/`CapturedId` 上。忘记添加附加依赖会导致设置标志在运行时不生效。
- **iOS 以单个汇总 SPM 包（`Scandit/datacapture-kmp-spm`）发布**——请选择包含 `id`（及你使用的任何附加组件）的单一变体；一个应用只能链接一个 Scandit KMP Kotlin 框架。
- **非 ID Capture 问题请交接至相应技能。**如果用户询问 KMP 上的 Barcode Capture、SparkScan、MatrixScan 或 Label Capture，或询问原生 Android/iOS 的 ID Capture，请转交对应的技能处理。

## 意图路由

根据用户请求，加载 [`references/integration.md`](references/integration.md) 并遵循其中的说明。内容涵盖：

- 前置条件（Gradle/SPM 依赖、许可证密钥、相机权限）
- 最小集成（共享 `DataCaptureContext` → `IdCaptureSettings` → `IdCapture` → `DataCaptureView`/`IdCaptureOverlay` → Android/iOS 宿主接入）
- 扫描器类型与可接受/拒绝证件
- 结果处理（`CapturedId`）与拒绝处理（`RejectionReason`）
- 反馈与叠加层自定义
- AAMVA/USDL 核验与数据一致性检查（`id-aamva-barcode-verification` 附加组件）
- 欧盟驾照背面解码（`id-europe-driving-license` 附加组件）
- 作废证件检测（`id-voided-detection` 附加组件）
- Compose Multiplatform 的 `IdCaptureView` 可组合函数（`id-compose` 模块）
- 生命周期与销毁清理
- 平台专属常见陷阱

本技能仅涵盖集成——由于 KMP SDK 没有需要迁移的旧主版本，因此不提供单独的迁移指南。

## API 使用策略

仅使用下方 Scandit 参考资料中明确记录或在 [`references/integration.md`](references/integration.md) 中已验证的 API。切勿编造或猜测方法签名、参数或属性名。如果不确定某个 API 是否存在或如何调用——或者遇到编译错误——请先获取相关文档页面再回复。不要让用户自己去查文档。作答后，务必附上相关链接以便用户进一步了解。

**绝不要自行拼凑或猜测文档 URL。**当你需要某个特定类或属性的 API 页面时：
1. 首先检查你已获取的页面是否包含指向该页面的直接超链接。
2. 如果未找到直接链接，请获取快速入门 / 高级配置页面（见下方参考资料表），提取实际链接后再访问。

URL 结构各有差异，盲目猜测会导致 404 错误。

## 许可证密钥

扫描功能需要 Scandit 许可证密钥。本技能对应的许可证产品为 `native`，许可证平台为 `ios` 和 `android`。

请按以下顺序处理——绝不要因为 MCP 而阻塞用户：

1. **已连接 Scandit MCP 服务器**——调用 `ensure_scanner_setup`，传入产品 `native`、平台 `ios` 和 `android`、`app_identifier`（应用的 bundle id 或 application id；Web 应用则填生产域名，切勿填 `localhost`）以及 `env_var` 为 `SCANDIT_LICENSE_KEY`。不要执行它返回的命令。然后用该结果或 `list_license_keys` 中的密钥 ID 调用 `get_license_key`；如果 `list_license_keys` 显示该密钥不是试用密钥，请先征求用户同意再获取。聊天中最多只显示脱敏后的预览，绝不要输出完整密钥。
2. **尚未连接**——仅提醒用户一次，告知他们可以在其 MCP 客户端中连接远程 Scandit MCP 服务器 `https://ssl.scandit.com/mcp`，然后从第 1 步继续。不要自行修改 MCP 客户端配置。

   由于认证基于浏览器，因此**不支持无头环境或 CI 环境**。该服务器仅签发**试用**密钥，绝不会创建、吊销或修改生产许可证。
3. **用户拒绝或没有 MCP 客户端**——用户可自行在 <https://ssl.scandit.com> 生成密钥（尚无账号可前往 <https://ssl.scandit.com/dashboard/sign-up?p=test> 注册）并将其粘贴进来。

**随后将密钥写入代码**：用 `get_license_key` 返回的密钥，或用户粘贴/提供的密钥，替换许可证密钥调用中的占位符——聊天中依然只展示脱敏预览。不要在项目目录、文件或环境变量中自行搜索密钥。

## 参考资料

| 主题 | 资源 |
|---|---|
| ID Capture 概览（KMP） | [简介](https://docs.scandit.com/sdks/kmp/id-capture/intro/) |
| 快速入门（KMP） | [快速入门](https://docs.scandit.com/sdks/kmp/id-capture/get-started/) |
| 完整集成指南 | [`references/integration.md`](references/integration.md) |
| 高级功能（扫描器模式、核验、Compose） | [高级配置](https://docs.scandit.com/sdks/kmp/id-capture/advanced/) |
| 支持的证件 | [支持的证件](https://docs.scandit.com/sdks/kmp/id-capture/supported-documents/) |
| 核心概念（上下文、相机、视图、Compose） | [核心概念](https://docs.scandit.com/sdks/kmp/core-concepts/) |

## 本技能涵盖的 API 范围

涵盖自 **8.6** 发布版本起的 KMP ID Capture 接口（下方所有类在 SDK 文档中均标注为 `kmp=8.6`）。后续版本在此基础上增量扩展而非替代——未列出的内容请查阅上述参考页面。

- **`IdCapture`** — `IdCapture.forContext(dataCaptureContext: DataCaptureContext?, settings: IdCaptureSettings): IdCapture`；`isEnabled: Boolean`；`dataCaptureContext: DataCaptureContext?`（只读）；`feedback: IdCaptureFeedback`；`externalTransactionId: String?`；`addListener(listener)` / `removeListener(listener)`；`applySettings(settings)`；`reset()`；静态方法 `createRecommendedCameraSettings(): CameraSettings`。
- **`IdCaptureSettings`** — 工厂 `IdCaptureSettings.idCaptureSettings()`；属性 `scannerType: IdCaptureScanner`、`acceptedDocuments` / `rejectedDocuments: List<IdCaptureDocument>`、`rejectExpiredIds`、`rejectIdsExpiringIn: Duration?`、`rejectVoidedIds`、`rejectHolderBelowAge: Int?`、`rejectionTimeoutSeconds: Int`、`rejectNotRealIdCompliant`、`rejectForgedAamvaBarcodes`、`rejectInconsistentData`、`decodeBackOfEuropeanDrivingLicense`、`anonymizationMode: IdAnonymizationMode`、`anonymizeDefaultFields`；方法 `setShouldPassImageTypeToResult(type, value)` / `getShouldPassImageTypeToResult(type)`、`addAnonymizedField(document, fieldType)` / `removeAnonymizedField(...)` / `clearAnonymizedFields()`。
- **`IdCaptureScanner`** — 三个扫描器类的基类。`FullDocumentScanner()` —— 无参，双面/全区域。`SingleSideScanner(barcode: Boolean = true, machineReadableZone: Boolean = true, visualInspectionZone: Boolean = true, freeFormText: Boolean = false)`。`MobileDocumentScanner(iso180135: Boolean = false, ocr: Boolean = false, elementsToRetain: Set<MobileDocumentDataElement> = emptySet())`（或 `MobileDocumentScanner.mobileDocumentScanner()`）。
- **证件类型**（`IdCaptureDocument`，均接收单个 `region: IdCaptureRegion`）：`IdCard`、`DriverLicense`、`Passport`、`VisaIcao`、`VisaLetter`、`ResidencePermit`、`HealthInsuranceCard`；`RegionSpecific(subtype: RegionSpecificSubtype)`。
- **`IdCaptureRegion`** 枚举 — `ANY`、`EU_AND_SCHENGEN` 以及约 250 个地区值（`US`、`UK`、`UAE` 等），全部采用 `UPPER_SNAKE_CASE`。
- **`IdCaptureListener`** — `onIdCaptured(mode: IdCapture, id: CapturedId)`、`onIdRejected(mode: IdCapture, id: CapturedId?, reason: RejectionReason)`。
- **`CapturedId`** — `fullName` / `firstName` / `lastName`（`String?`）、`sexType`（`Sex`）、`dateOfBirth` / `dateOfExpiry` / `dateOfIssue`（`DateResult?`）、`nationality`、`address`、`age`（`Int?`）、`isExpired: Boolean?`、`document`（`IdCaptureDocument?`）、`issuingCountry`（`IdCaptureRegion`）、`documentNumber` / `documentAdditionalNumber`、`usRealIdStatus`、`isCitizenPassport`、`viz` / `mrz` / `barcode` / `mobileDocument` / `mobileDocumentOcr`、`images`（`IdImages`）、`verificationResult`（`VerificationResult?`）、`anonymizedFields`（`Set<IdFieldType>`） / `isAnonymized(field)`，外加 `isIdCard()` / `isDriverLicense()` / `isPassport()` / `isVisaIcao()` / `isVisaLetter()` / `isResidencePermit()` / `isHealthInsuranceCard()` / `isRegionSpecific(subtype)`。
- **`DateResult`** — `day: Int?`、`month: Int?`、`year: Int`。
- **`IdImages`** — `face: CapturedImage?`（属性）、`frame: CapturedImage?`（属性，不区分正反面）及 `frame(side: IdSide): CapturedImage?`（函数，按正反面）、`croppedDocument(side: IdSide): CapturedImage?`。
- **`VerificationResult`** — `dataConsistency: DataConsistencyResult?`、`aamvaBarcodeVerification: AamvaBarcodeVerificationResult?`。
- **`DataConsistencyResult`** — `allChecksPassed: Boolean`、`passedChecks` / `skippedChecks` / `failedChecks: Set<DataConsistencyCheck>`、`frontReviewImage: CapturedImage?`。
- **`AamvaBarcodeVerificationResult`** — `allChecksPassed: Boolean`、`status: AamvaBarcodeVerificationStatus`（`AUTHENTIC` / `LIKELY_FORGED` / `FORGED`）。
- **`IdCaptureOverlay`** — `IdCaptureOverlay.withIdCapture(idCapture)` / `.withIdCaptureForView(idCapture, view)`；`idLayoutStyle`（`IdLayoutStyle`：默认 `ROUNDED` / `SQUARE`）、`idLayoutLineStyle`（`IdLayoutLineStyle`：默认 `LIGHT` / `BOLD`）、`textHintPosition`（`TextHintPosition`：`ABOVE_VIEWFINDER` / `BELOW_VIEWFINDER`）、`showTextHints`、`setFrontSideTextHint(text)` / `setBackSideTextHint(text)`、`capturedBrush` / `localizedBrush` / `rejectedBrush`（`Brush`）。
- **`IdCaptureFeedback`** — `IdCaptureFeedback()`；`idCaptured` / `idRejected`（`Feedback`）；静态方法 `defaultFeedback()`。
- **`DataCaptureContext`** — `DataCaptureContext.initialize(licenseKey, ...)`（另有 `forLicenseKey(...)` 及相关重载）；`setFrameSource(frameSource)`；`addMode(mode)` / `removeMode(mode)` / `removeCurrentMode()` / `removeAllModes()`；静态属性 `sharedInstance`。
- **`Camera`** — `Camera.getDefaultCamera(settings: CameraSettings): Camera?`（可空——部分设备无相机）；`switchToDesiredState(FrameSourceState.ON / OFF, callback)`。
- **`DataCaptureView`** — 按平台宿主创建；通过 [`references/integration.md`](references/integration.md) 展示的 `toAndroidView()` / `toUIView()` 扩展函数暴露给 UI 层；`addOverlay(overlay)`；`logoStyle`（`LogoStyle`）。
- **`RejectionReason`** 枚举 — `NOT_ACCEPTED_DOCUMENT_TYPE`、`INVALID_FORMAT`、`DOCUMENT_VOIDED`、`TIMEOUT`、`SINGLE_IMAGE_NOT_RECOGNIZED`、`DOCUMENT_EXPIRED`、`DOCUMENT_EXPIRES_SOON`、`NOT_REAL_ID_COMPLIANT`、`HOLDER_UNDERAGE`、`FORGED_AAMVA_BARCODE`、`INCONSISTENT_DATA`、`BLUETOOTH_COMMUNICATION_ERROR`、`BLUETOOTH_UNAVAILABLE`、`CLOUD_REQUEST_FAILED`。
- **`IdAnonymizationMode`** 枚举 — `NONE`、`FIELDS_ONLY`（默认）、`IMAGES_ONLY`、`FIELDS_AND_IMAGES`。
- **`IdImageType`** 枚举 — `FACE`、`CROPPED_DOCUMENT`、`FRAME`。**`IdSide`** 枚举 — `FRONT`、`BACK`。**`Sex`** 枚举 — `FEMALE`、`MALE`、`UNSPECIFIED`。
- **Compose Multiplatform**（`id-compose` 模块）—— `@Composable IdCaptureView(settings, modifier, overlayStyle, onCapture, onReject, ...)`。详见 [`references/integration.md`](references/integration.md)。

### KMP SDK 上存在或原生侧存在但本技能未涵盖的内容

- **NFC** 芯片读取 —— 不属于 KMP SDK（`nfc/nfc-scanner.rst` 和 `nfc/nfc-result.rst` 的平台列表中不含 `kmp`）。
- **`IdCaptureException`**、**`LocalizedOnlyId`**、**`PhysicalDocumentScanner`**（独立基类页，区别于上述具体扫描器）以及**反序列化 API**（`IdCaptureDeserializer` / `IdCaptureDeserializerListener`）——依据 SDK 文档的平台过滤器，均不适用于 KMP。
