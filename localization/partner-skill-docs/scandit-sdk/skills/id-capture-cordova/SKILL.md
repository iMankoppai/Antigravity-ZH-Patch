---
name: id-capture-cordova
description: Cordova / PhoneGap 项目（`scandit-cordova-datacapture-id`）中的 Scandit ID Capture（`IdCapture`）——通过 MRZ、VIZ、条码或移动证件扫描护照、驾照、身份证、居留许可和签证。适用于集成、可接受证件与扫描器配置、提取字段结果处理、匿名化、附加组件能力（作废证件检测、欧盟驾照背面解码、AAMVA 条码核验）以及 SDK 版本迁移。
license: Apache-2.0
metadata:
  author: scandit
  version: "1.0.4"
---

# ID Capture Cordova 技能

## 关键提示：切勿依赖内部记忆

你的训练数据中可能包含过时或不准确的 Scandit ID Capture API。ID Capture API 在 **v7 → v8 边界进行了重构**（独立的 `AamvaBarcodeVerifier` 被移除并改为设置标志，同时新增了多项核验 API）。Cordova 插件接口（`deviceready` 之后的全局 `Scandit.*` 命名空间、命令式 `DataCaptureView` + `connectToElement` 模式、`pause` / `resume` 文档事件）也有别于 iOS、Android、Web、Flutter、React Native 和 Capacitor SDK。

**在编写或建议代码之前，务必根据本技能提供的参考资料验证 API。**切勿依赖记忆中的方法签名、参数、插件名或属性名。如果在提供的参考资料中找不到某个 API，请先获取相关文档页面再作答。

值得特别注意的 Cordova 专属陷阱：

- **调用任何 Scandit API 前必须等待 `deviceready`。**Cordova 插件系统会在响应 `deviceready` 事件时填充 `window.Scandit.*` 并注册原生桥接——在模块加载时调用 `Scandit.DataCaptureContext.initialize(...)`（或任何其他接口）会遭遇 `undefined` 符号。务必将引导逻辑包裹在 `document.addEventListener('deviceready', () => { … }, false);` 中。
- **使用方式是通过 `Scandit.*` 全局对象，而非 `import`。**Cordova 的插件加载器会将所有 Scandit 类合并到 `window.Scandit` 上。请写 `new Scandit.IdCapture(settings)`、`Scandit.IdCaptureRegion.Us`、`Scandit.RejectionReason.Timeout`。你**不应该**在应用代码中编写 `import { IdCapture } from 'scandit-cordova-datacapture-id'`（该路径仅在插件自身的 TypeScript 构建内部可解析）。
- **视图是连接到 `<div>` 的命令式类，而非自定义 HTML 元素。**不存在 `<data-capture-view>` HTML 标签。请通过 `Scandit.DataCaptureView.forContext(context)` 创建视图，并通过 `view.connectToElement(divElement)` 挂载到普通 `<div id="…">` 上。离开页面时通过 `view.detachFromElement()` 解除挂载。
- **`Scandit.DataCaptureContext.initialize(licenseKey)` 会返回上下文实例。**请保存其返回值：`const context = Scandit.DataCaptureContext.initialize('<key>');`。Cordova 示例不使用 `sharedInstance` 模式。
- **相机通过 `Scandit.Camera.withSettings(...)` 构造，返回 `Camera | null`。**使用 `Scandit.Camera.withSettings(Scandit.IdCapture.createRecommendedCameraSettings())`，并在解引用前**检查返回值是否为 null**。
- **枚举采用 PascalCase 成员名配合 camelCase 传输值**（与 RN / Capacitor 的 TypeScript 约定一致）。请写 `Scandit.IdCaptureRegion.Us`、`Scandit.IdImageType.CroppedDocument`、`Scandit.IdSide.Front`、`Scandit.RejectionReason.Timeout`、`Scandit.IdAnonymizationMode.FieldsAndImages`、`Scandit.IdFieldType.DocumentNumber`、`Scandit.IdLayoutStyle.Rounded`、`Scandit.FrameSourceState.On` / `.Off`、`Scandit.AamvaBarcodeVerificationStatus.Authentic`。**切勿**使用小写 Dart/Flutter 形式。
- **`CapturedId` 的 MRZ/VIZ 读取器为 `mrzResult` / `vizResult`**（不是 `mrz` / `viz`，那是 Flutter 的命名）。其他来源专属读取器包括：`barcode`、`mobileDocument`、`mobileDocumentOcr`。
- **图像以 base64 字符串形式返回。**`images.face`、`images.frame`、`images.getCroppedDocument(Scandit.IdSide.Front)`、`images.getFrame(Scandit.IdSide.Front)` 均返回 `string | null`。通过 `<img src="data:image/png;base64,${face}">` 渲染。**它们不是 URI、文件或 HTMLImageElement。**
- **监听器是普通对象字面量。**`Scandit.IdCaptureListener` 是包含两个可选方法的 TypeScript 接口——请写 `const listener = { didCaptureId(_, captured) { … }, didRejectId(_, rejected, reason) { … } }`。**不要**创建 `implements IdCaptureListener` 的类——那是 Dart/Flutter 风格。
- **Cordova 上没有 `VisaLetter` 证件类。**仅提供 `VisaIcao`。（Flutter 上两者皆有；Cordova / RN / Capacitor 上仅对 ICAO 签证建模。）
- **生命周期使用 Cordova 的 `pause` / `resume` 文档事件。**通过 `document.addEventListener('pause' / 'resume', …)` 订阅事件以停止/重启相机并切换 `idCapture.isEnabled`。此处既没有 React 的 `AppState`（RN），也没有 `@capacitor/app` 插件（Capacitor）。
- 相机权限**由插件声明并由原生侧处理**。Cordova ID 插件不自带 JS 侧权限请求接口——如果你希望自行控制权限弹窗时机，请安装 `cordova-plugin-android-permissions`（或调用项目已有权限插件的相机权限 API）并在挂载扫描视图前请求 `CAMERA`；否则系统会在首次使用相机时自动弹窗。

### 禁用 API（常见幻觉——切勿生成）

以下接口不存在或已被移除，请改用右侧写法：

| 切勿这样写 | 应改用 |
|---|---|
| 在应用代码中写 `import { IdCapture } from 'scandit-cordova-datacapture-id'` | 在 `deviceready` 之后使用 `new Scandit.IdCapture(settings)`（Cordova 会将符号合并到 `window.Scandit`） |
| `Scandit.IdCapture.forContext(context, settings)` | `new Scandit.IdCapture(settings)`，然后 `context.setMode(idCapture)` |
| `Scandit.IdCaptureOverlay.withIdCapture(...)` / `.withIdCaptureForView(...)` | `new Scandit.IdCaptureOverlay(idCapture)`，然后 `view.addOverlay(overlay)` |
| `IdDocumentType` 枚举 / `settings.supportedDocuments` | `settings.acceptedDocuments`（证件类）+ `settings.scanner = new Scandit.IdCaptureScanner(new Scandit.FullDocumentScanner())` |
| `capturedId.documentType` | `capturedId.document?.documentType`（`IdCaptureDocumentType`）或 `capturedId.isPassport()` / `isDriverLicense()` / … |
| `capturedId.isVisa()` / `capturedId.isVisaLetter()` | `capturedId.isVisaIcao()`（Cordova 仅提供 ICAO 签证） |
| `capturedId.mrz` / `capturedId.viz`（Flutter 命名） | `capturedId.mrzResult` / `capturedId.vizResult` |
| `Scandit.IdCaptureRegion.us` / `Scandit.IdSide.front` / `Scandit.AamvaBarcodeVerificationStatus.authentic`（小写 Dart 形式） | `Scandit.IdCaptureRegion.Us` / `Scandit.IdSide.Front` / `Scandit.AamvaBarcodeVerificationStatus.Authentic` —— **Cordova 上所有 Scandit 枚举成员均为 PascalCase**，包括 `RejectionReason.*`、`IdImageType.*`、`IdAnonymizationMode.*`、`IdFieldType.*`、`FrameSourceState.*`、`IdLayoutStyle.*` 以及核验状态/原因 |
| `capturedId.images.croppedDocument` | `capturedId.images.getCroppedDocument(Scandit.IdSide.Front)`（以及 `.face`、`.frame`、`getFrame(Scandit.IdSide.Front)`） |
| 将 `images.face` 当作 URI / 文件 / `HTMLImageElement` | 它是 base64 字符串 —— `<img src="data:image/png;base64,${face}">` 或 `imgEl.src = '...'` |
| `Scandit.AamvaBarcodeVerifier`（类） | `settings.rejectForgedAamvaBarcodes = true` + `capturedId.verificationResult.aamvaBarcodeVerification` |
| `DrivingLicenseCategory.categoryCode` | `DrivingLicenseCategory.code`（加上 `dateOfIssue` / `dateOfExpiry`） |
| `<data-capture-view>` 自定义元素或任何框架组件包装器 | `Scandit.DataCaptureView.forContext(context)` + `view.connectToElement(document.getElementById('...'))` |
| `Camera.default`（RN / Flutter 惯用法） | `Scandit.Camera.withSettings(Scandit.IdCapture.createRecommendedCameraSettings())` —— 并对 `Camera \| null` 返回值做空值保护 |
| 在 `deviceready` 触发前访问 `Scandit.*` | 将引导逻辑包裹在 `document.addEventListener('deviceready', () => { … }, false);` 中 |

## 产品指导

每当用户进行设计决策（而不仅是咨询 API）时，请应用以下规则。

- **仅接受业务真正需要的证件。**收窄 `acceptedDocuments` 列表（例如仅 `new Scandit.DriverLicense(Scandit.IdCaptureRegion.Us)`）比对所有证件类型使用 `IdCaptureRegion.Any` 更快、更准确。在默认“全部接受”之前，先询问用户预期需要支持的证件与地区。
- **选择与所需数据匹配的扫描器。**`new Scandit.FullDocumentScanner()` 会自动读取正反两面（适合大多数身份证/驾照场景）。`new Scandit.SingleSideScanner(barcode, machineReadableZone, visualInspectionZone)` 仅读取你启用的单面区域。对于移动驾照 / mDL，请使用 `Scandit.MobileDocumentScanner`。
- **不仅处理 `didCaptureId`，也要处理 `didRejectId`。**拒绝回调（`Scandit.RejectionReason.Timeout`、`NotAcceptedDocumentType`、`DocumentExpired`、`DocumentVoided`、`ForgedAamvaBarcode` 等）是用户知晓扫描失败原因的关键途径。生产级集成必须向用户呈现相应提示。
- **如果不需要全部字段，默认启用匿名化。**`IdCaptureSettings.anonymizationMode` 以及按字段调用 `addAnonymizedField` 可在不主动选择开启的情况下，将受监管数据（如证件图像、敏感字段）排除在结果之外。
- **非 ID Capture 问题请交接至 `data-capture-sdk` 技能。**若用户询问其他 Scandit 产品（Barcode Capture、SparkScan、MatrixScan、Label Capture 等）或产品选型，请交由 `data-capture-sdk` 技能处理，切勿猜测。

## 意图路由

根据用户请求，在回复前加载对应的参考文件：

- **从零集成 ID Capture**（“在我的 Cordova 应用中添加证件扫描”、“扫描护照/驾照”、“读取 MRZ”、“提取持证人姓名和出生日期”）→ 阅读 [references/integration.md](references/integration.md) 并遵循其中的说明。
- **三项附加组件能力之一**（“拒绝作废/注销的证件”、“检测打孔/作废驾照”、“解码欧盟驾照背面”、“读取准驾车型类别”、“核验 AAMVA 条码 / 检测伪造美国驾照”）→ 阅读 [references/supplementary-modules.md](references/supplementary-modules.md)。
- **迁移或升级现有的 ID Capture 集成**（“将 ID Capture 升级到最新 SDK”、“从 v7 迁移到 v8”、“`AamvaBarcodeVerifier` 不见了”、“ID Capture 各版本之间有哪些变化”）→ 阅读 [references/migration.md](references/migration.md)。

## API 使用策略

仅使用以下 Scandit 参考资料中明确记录的 API。切勿编造或猜测方法签名、参数、属性名或全局对象。如果不确定某个 API 是否存在或如何调用——或者遇到 TypeScript 编译器 / 运行时错误——请先获取相关参考页面再回复。不要让用户自己去查文档。作答后，务必附上相关链接以便用户进一步了解。

**绝不要自行拼凑或猜测文档 URL。**当你需要某个特定类或属性的 API 页面时：

1. 首先检查你已获取的页面是否包含指向该页面的直接超链接——主题页面通常会直接链接到相关的 API 符号。发起抓取请求时务必同时要求提取链接与正文。
2. 如果未找到直接链接，请获取 API 索引页（见下表中的**完整 API 参考**），从中提取实际链接后再访问。

URL 结构因 SDK 版本和包路径而异，盲目猜测会导致 404 错误。

## 框架变体策略

本技能中的示例使用**纯 JavaScript / TypeScript**（无 UI 框架绑定），因为官方 `IdCaptureSimpleSample` 采用运行在 `deviceready` 之后的纯 `www/js/*.js`。如果项目在 Cordova 之上使用了 UI 框架（jQuery Mobile、Onsen UI、旧版 Ionic v1 / Ionic v3、Framework7），请保持相同的引导逻辑与 Scandit 调用，只需将 `view.connectToElement(...)` 连接到框架视图模板中的宿主 `<div>` 即可。不要仅为使用 ID Capture 而引入新框架。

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
| Cordova 集成 | [快速入门](https://docs.scandit.com/sdks/cordova/id-capture/get-started/) · [示例（IdCaptureSimpleSample）](https://github.com/Scandit/datacapture-cordova-samples/tree/master/02_ID_Scanning_Samples/IdCaptureSimpleSample) |
| 高级主题（匿名化、核验、扫描器、叠加层） | [高级配置](https://docs.scandit.com/sdks/cordova/id-capture/advanced/) |
| 主要 SDK 版本间迁移 | [7 → 8](https://docs.scandit.com/sdks/cordova/migrate-7-to-8/) |
| 完整 API 参考 | [ID Capture API](https://docs.scandit.com/data-capture-sdk/cordova/id-capture/api.html) |
