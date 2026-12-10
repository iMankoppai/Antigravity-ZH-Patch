---
name: id-capture-flutter
description: Flutter 项目中的 Scandit ID Capture（`IdCapture`）——通过 MRZ、VIZ、条码或移动证件扫描护照、驾照、身份证、居留许可和签证。适用于集成、可接受证件与扫描器配置、提取字段结果处理、匿名化、附加组件能力（作废证件检测、欧盟驾照背面解码、AAMVA 条码核验）以及 SDK 版本迁移。
license: Apache-2.0
metadata:
  author: scandit
  version: "1.0.4"
---

# ID Capture Flutter 技能

## 关键提示：切勿依赖内部记忆

你的训练数据中可能包含过时或不准确的 Scandit ID Capture API。ID Capture API 在 **v7 → v8 边界进行了重构**（`IdCaptureScanner` 被改造为包装 `physicalDocumentScanner` / `mobileDocumentScanner` 的结构，独立的 `AamvaBarcodeVerifier` 被移除并改为设置标志，同时新增了多项核验 API）。Flutter 插件接口（包名、插件初始化、组件生命周期）也有别于 iOS、Android、Web、React Native、Cordova 和 Capacitor SDK。

**在编写或建议代码之前，务必根据本技能提供的参考资料验证 API。**切勿依赖记忆中的方法签名、参数、插件名或属性名。如果在提供的参考资料中找不到某个 API，请先获取相关文档页面再作答。

值得特别注意的 Flutter 专属陷阱：

- **调用任何 Scandit API 前必须初始化 ID 插件。**在 `main()` 中（`WidgetsFlutterBinding.ensureInitialized()` 之后、`runApp` 之前）调用 `await ScanditFlutterDataCaptureId.initialize();`。初始化 ID 插件会自动一并初始化核心插件——你**不需要**额外调用 core 的 `initialize()`。跳过此步骤会导致难以排查的运行时/MethodChannel 崩溃。
- **在 Flutter 的 ID Capture 中使用 `DataCaptureContext.forLicenseKey(licenseKey)` 创建上下文**（与官方 `IdCaptureSimpleSample` 一致）。不要使用 `DataCaptureContext.initialize(...)`。
- **Flutter 上的监听器方法名采用 iOS 风格：**`didCaptureId(IdCapture, CapturedId)` 和 `didRejectId(IdCapture, CapturedId?, RejectionReason)`。Flutter 上不存在 `onIdCaptured` 或 Web 风格回调。
- **设置采用列表驱动，而非位掩码。**使用证件对象（`Passport(IdCaptureRegion.any)`、`DriverLicense(...)`、`IdCard(...)` 等）配置 `settings.acceptedDocuments`（以及可选的 `settings.rejectedDocuments`）并设置 `settings.scanner`。旧版 `supportedDocuments` / `IdDocumentType` 位掩码 API 已在 v6 → v7 边界被移除——切勿使用。此外，扫描器属性在 v7 → v8 边界由 `scannerType` 更名为 `scanner` 并改造为包装器（详见 [references/migration.md](references/migration.md)）。
- **三项能力附加组件虽为独立包，但均由基础模块的设置标志驱动**（`rejectVoidedIds`、`decodeBackOfEuropeanDrivingLicense`、`rejectForgedAamvaBarcodes`）。详见 [references/supplementary-modules.md](references/supplementary-modules.md)。v8 的 Flutter SDK 中**不存在独立的 `AamvaBarcodeVerifier` 类**。
- iOS 与 Android 均需要相机权限（iOS 需在 `ios/Runner/Info.plist` 中配置 `NSCameraUsageDescription`；Android 已由插件声明清单权限，需配合 `permission_handler` 包在运行时请求）。

### 禁用 API（常见幻觉——切勿生成）

以下写法在真实 Flutter 包上无法编译通过，请改用右侧写法：

| 切勿这样写 | 应改用 |
|---|---|
| `IdCapture.forContext(context, settings)` | `IdCapture(settings)`，然后 `context.setMode(idCapture)` |
| `IdCaptureOverlay.withIdCapture(...)` / `.withIdCaptureForView(...)` | `IdCaptureOverlay(idCapture)`，然后 `captureView.addOverlay(overlay)` |
| `IdDocumentType` 枚举 / `settings.supportedDocuments` / `settings.scannerType` | `settings.acceptedDocuments`（证件类）+ `settings.scanner = IdCaptureScanner(physicalDocumentScanner: ...)` |
| `capturedId.documentType` | `capturedId.document?.documentType`（`IdCaptureDocumentType`）或 `capturedId.isPassport()` / `isDriverLicense()` / … |
| `capturedId.isVisa()` | `capturedId.isVisaIcao()` / `capturedId.isVisaLetter()` |
| `capturedId.images.croppedDocument` | `capturedId.images.getCroppedDocument(IdSide.front)`（以及 `.face`、`.frame`、`getFrame(IdSide.front)`） |
| 对 `IdImages` 结果调用 `image.buffer` / `image.bytes` / `Image.memory(image…)` | 返回值本身已经是 Flutter 的 `Image` 组件——直接渲染到组件树中即可 |
| `AamvaBarcodeVerifier`（类） | `settings.rejectForgedAamvaBarcodes = true` + `capturedId.verificationResult.aamvaBarcodeVerification` |
| `DrivingLicenseCategory.categoryCode` | `DrivingLicenseCategory.code`（加上 `dateOfIssue` / `dateOfExpiry`） |
- `DataCaptureView` 是一个 Flutter 组件，其生命周期与组件树绑定。请通过 `WidgetsBindingObserver` 在 `didChangeAppLifecycleState` 中暂停相机，并在离开页面时清理监听器、禁用模式。

## 产品指导

每当用户进行设计决策（而不仅是咨询 API）时，请应用以下规则。

- **仅接受业务真正需要的证件。**收窄 `acceptedDocuments` 列表（例如仅 `DriverLicense(IdCaptureRegion.us)`）比对所有证件类型使用 `IdCaptureRegion.any` 更快、更准确。在默认“全部接受”之前，先询问用户预期需要支持的证件与地区。
- **选择与所需数据匹配的扫描器。**`FullDocumentScanner()` 会自动读取正反两面（适合大多数身份证/驾照场景）。`SingleSideScanner(barcode, machineReadableZone, visualInspectionZone)` 仅读取你启用的单面区域——当你只需要美国驾照背面的 PDF417 条码或护照的 MRZ 时使用。对于移动驾照 / mDL，请使用 `MobileDocumentScanner`。
- **不仅处理 `didCaptureId`，也要处理 `didRejectId`。**拒绝回调（`RejectionReason.timeout`、`notAcceptedDocumentType`、`documentExpired`、`documentVoided`、`forgedAamvaBarcode` 等）是用户知晓扫描失败原因的关键途径。生产级集成必须向用户呈现相应提示。
- **如果不需要全部字段，默认启用匿名化。**`IdCaptureSettings.anonymizationMode` 与按字段匿名化可在不主动选择开启的情况下，将受监管数据（如证件图像、敏感字段）排除在结果之外。推荐仅保留满足业务场景所需的最小数据集。
- **非 ID Capture 问题请交接至 `data-capture-sdk` 技能。**若用户询问其他 Scandit 产品（Barcode Capture、SparkScan、MatrixScan、Label Capture 等）或产品选型，请交由 `data-capture-sdk` 技能处理，切勿猜测。

## 意图路由

根据用户请求，在回复前加载对应的参考文件：

- **从零集成 ID Capture**（例如“在我的应用中添加证件扫描”、“扫描护照/驾照”、“读取 MRZ”、“提取持证人姓名和出生日期”）→ 阅读 [references/integration.md](references/integration.md) 并遵循其中的说明。
- **三项附加组件能力之一**（“拒绝作废/注销的证件”、“检测打孔/作废驾照”、“解码欧盟驾照背面”、“读取准驾车型类别”、“核验 AAMVA 条码 / 检测伪造美国驾照”）或**数据一致性核验**（“拒绝印刷信息与 MRZ/条码不符的证件”、“检测篡改证件”、“交叉比对 VIZ 与条码”）→ 阅读 [references/supplementary-modules.md](references/supplementary-modules.md)。
- **迁移或升级现有的 ID Capture 集成**（“将 ID Capture 升级到最新 SDK”、“从 v7 迁移到 v8”、“我的 `supportedDocuments` 代码无法编译了”、“`AamvaBarcodeVerifier` 不见了”、“ID Capture 各版本之间有哪些变化”）→ 阅读 [references/migration.md](references/migration.md)。
- **状态管理或路由生命周期**（“如何配合 BLoC 使用？”、“Riverpod / AsyncNotifier 配置”、“push 新页面时相机没有暂停”、“`RouteAware` / `RouteObserver`”、“GoRouter 与 ID Capture”、“应该把 IdCapture 放在 Provider / ChangeNotifier 里吗？”）→ 阅读 [references/framework-recipes.md](references/framework-recipes.md)。Scandit 核心代码与 [references/integration.md](references/integration.md) 保持一致，该文件仅涵盖 BLoC / Riverpod / 路由观察者的胶水代码。

## API 使用策略

仅使用以下 Scandit 参考资料中明确记录的 API。切勿编造或猜测方法签名、参数、属性名或导入路径。如果不确定某个 API 是否存在或如何调用——或者遇到 Dart 编译器 / 运行时错误——请先获取相关参考页面再回复。不要让用户自己去查文档。作答后，务必附上相关链接以便用户进一步了解。

**绝不要自行拼凑或猜测文档 URL。**当你需要某个特定类或属性的 API 页面时：

1. 首先检查你已获取的页面是否包含指向该页面的直接超链接——主题页面通常会直接链接到相关的 API 符号。发起抓取请求时务必同时要求提取链接与正文。
2. 如果未找到直接链接，请获取 API 索引页（见下表中的**完整 API 参考**），从中提取实际链接后再访问。

URL 结构因 SDK 版本和包路径而异，盲目猜测会导致 404 错误。

## 框架变体策略

[references/integration.md](references/integration.md) 中的示例采用 **StatefulWidget + WidgetsBindingObserver**，与官方 `IdCaptureSimpleSample` 一致。如果项目使用 BLoC（对应 `IdCaptureExtendedSample`）、Riverpod 或路由观察者 / GoRouter，请参阅 [references/framework-recipes.md](references/framework-recipes.md)——Scandit 调用本身保持不变，变化的只是状态管理框架与路由感知生命周期。不要仅为使用 ID Capture 而引入新的状态管理库。

示例采用 **Dart**（健全空安全）。ID 插件要求 Flutter `>=3.22.0` 且 Dart `>=3.4.0`。

## 许可证密钥

扫描功能需要 Scandit 许可证密钥。本技能对应的许可证产品为 `native`，许可证平台为 `ios` 和 `android`。

请按以下顺序处理——绝不要因为 MCP 而阻塞用户：

1. **已连接 Scandit MCP 服务器**——调用 `ensure_scanner_setup`，传入产品 `native`、平台 `ios` 和 `android`、`app_identifier`（应用的 bundle id 或 application id；Web 应用则填生产域名，切勿填 `localhost`）以及 `env_var` 为 `SCANDIT_LICENSE_KEY`。不要执行它返回的命令。然后用该结果或 `list_license_keys` 中的密钥 ID 调用 `get_license_key`；如果 `list_license_keys` 显示该密钥不是试用密钥，请先征求用户同意再获取。聊天中最多只显示脱敏后的预览，绝不要输出完整密钥。
2. **尚未连接**——仅提醒用户一次，告知他们可以在其 MCP 客户端中连接远程 Scandit MCP 服务器 `https://ssl.scandit.com/mcp`，然后从第 1 步继续。不要自行修改 MCP 客户端配置。

   由于认证基于浏览器，因此**不支持无头环境或 CI 环境**。该服务器仅签发**试用**密钥，绝不会创建、吊销或修改生产许可证。
3. **用户拒绝或没有 MCP 客户端**——用户可自行在 <https://ssl.scandit.com> 生成密钥（尚无账号可前往 <https://ssl.scandit.com/dashboard/sign-up?p=test> 注册）并将其粘贴进来。

**随后将密钥写入代码**：用 `get_license_key` 返回的密钥，或用户粘贴/提供的密钥，替换许可证密钥调用中的占位符——聊天中依然只展示脱敏预览。不要在项目目录、文件或环境变量中自行搜索密钥。

## 参考资料

根据用户的问题引导其访问合适的资源：

| 主题 | 资源 |
|---|---|
| Flutter 集成 | [快速入门](https://docs.scandit.com/sdks/flutter/id-capture/get-started/) · [示例（IdCaptureSimpleSample）](https://github.com/Scandit/datacapture-flutter-samples/tree/master/02_ID_Scanning_Samples/IdCaptureSimpleSample) |
| 高级主题（匿名化、核验、扫描器、叠加层） | [高级配置](https://docs.scandit.com/sdks/flutter/id-capture/advanced/) |
| 主要 SDK 版本间迁移 | [7 → 8](https://docs.scandit.com/sdks/flutter/migrate-7-to-8/) |
| 完整 API 参考 | [ID Capture API](https://docs.scandit.com/data-capture-sdk/flutter/id-capture/api.html) |
