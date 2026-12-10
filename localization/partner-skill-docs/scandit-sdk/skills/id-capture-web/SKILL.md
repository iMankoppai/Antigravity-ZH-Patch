---
name: id-capture-web
description: Web/浏览器项目（`@scandit/web-datacapture-id`）中的 Scandit ID Capture —— 通过 MRZ、VIZ、PDF417 条码或移动证件扫描护照、驾照、身份证、居留许可和签证。适用于 TypeScript/JavaScript Web 应用中的集成、可接受证件与扫描器配置、CapturedId 结果处理、拒绝规则、AAMVA 核验、叠加层 UI 以及 SDK 版本迁移。
license: Apache-2.0
metadata:
  author: scandit
  version: "1.0.5"
---

# ID Capture Web（TypeScript/JavaScript）技能

## 关键提示：切勿依赖内部记忆

你的训练数据中可能包含过时或不准确的 Scandit ID Capture API。Web SDK API 在主要版本之间经历了显著变化，且 **Web SDK 与原生 iOS（Swift）、Android（Kotlin/Java）、.NET、Flutter 及 React Native SDK 存在极大差异**。从其他平台文档模式套用的代理会生成无法运行的代码。有两条 Web 专属核心事实贯穿始终：

1. **Web SDK 以异步优先。**几乎所有修改状态的调用都会返回 `Promise` 且必须使用 `await`——创建上下文、创建模式、启用/禁用、应用设置、添加叠加层皆是如此。模式与叠加层均没有同步构造函数。
2. **必须注册 ID 模块加载器。**创建 `DataCaptureContext` 时必须在 `moduleLoaders` 中传入 `idCaptureLoader({ enableVIZDocuments: true })`，否则 ID Capture 将无法工作。读取视觉检查区（VIZ，即证件上的印刷文字）需要 `enableVIZDocuments: true`；不开启该选项时仅支持条码/MRZ 扫描。

**在编写或建议代码之前，务必根据本包提供的参考资料与源码验证 API。**最常见的错误代码来源：

- **v6 API**——`supportedDocuments`（位掩码）、`supportedSides` 以及基于会话的回调均已被替换。切勿生成其中任何一项。
- **v7.0 时期 API**——`settings.scannerType = new FullDocumentScanner()` 已被替换；当前属性名为 `scanner`，并接收通过**选项对象**构造的 `IdCaptureScanner` 包装器：`settings.scanner = new IdCaptureScanner({ physicalDocument: new FullDocumentScanner() })`。
- **跨平台混用**——iOS 使用 `IdCapture(context:settings:)`，Android 使用 `IdCapture.forDataCaptureContext(...)`，.NET 使用 `IdCapture.Create(...)`。Web API 则是 **`await IdCapture.forContext(context, settings)`**。
- **`isEnabled`**——在 Web 上，读取需调用方法 `idCapture.isEnabled()`，设置需调用 **`await idCapture.setEnabled(true)`**。它**不是**可直接赋值的属性。
- **AAMVA 伪造条码核验**——与 iOS/Android 不同，Web SDK **没有 `rejectForgedAamvaBarcodes` 设置**。Web 上的 AAMVA 条码核验通过独立类 **`AamvaBarcodeVerifier`** 完成（`await AamvaBarcodeVerifier.create(context)`，然后 `await verifier.verify(capturedId)`）。数据一致性核验*则是*由设置驱动（`rejectInconsistentData = true`）。
- **图像是 base64 data-URL 字符串，而非原生位图。**`capturedId.images.face` / `.getFrame(IdSide.Front)` / `.getCroppedDocument(IdSide.Back)` 返回 `string | null`（`data:image/...` URL），可直接用于 `<img>` 的 `src`。只有通过 `settings.setShouldPassImageTypeToResult(IdImageType.Face, true)` 开启后才会被填充。

### 禁用 API（常见幻觉——切勿生成）

| 切勿这样写                                                                       | 应改用                                                                                |
| ---------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| `new IdCapture(context, settings)`                                                 | `await IdCapture.forContext(context, settings)`                                            |
| `IdCapture.forDataCaptureContext(...)` / `IdCapture.Create(...)`                   | `await IdCapture.forContext(context, settings)`                                            |
| `idCapture.isEnabled = true` / `idCapture.enabled = true`                          | `await idCapture.setEnabled(true)`（读取用 `idCapture.isEnabled()`）                       |
| `settings.supportedDocuments = [...]` / `settings.supportedSides = ...`（v6）      | `settings.acceptedDocuments = [...]` + `settings.scanner = new IdCaptureScanner({...})`    |
| `settings.scannerType = new FullDocumentScanner()`（v7）                           | `settings.scanner = new IdCaptureScanner({ physicalDocument: new FullDocumentScanner() })` |
| `new IdCaptureScanner(new FullDocumentScanner())`（位置参数）                      | `new IdCaptureScanner({ physicalDocument: new FullDocumentScanner() })`（选项对象）        |
| `new IdCaptureOverlay(idCapture, view)`                                            | `await IdCaptureOverlay.withIdCaptureForView(idCapture, view)`                             |
| `settings.rejectForgedAamvaBarcodes = true`                                        | `const v = await AamvaBarcodeVerifier.create(context); await v.verify(capturedId)`         |
| `capturedId.barcodeResult`                                                         | `capturedId.barcode`                                                                       |
| `capturedId.images.croppedDocument(side)` / 将 `capturedId.images.face()` 当作方法 | `capturedId.images.getCroppedDocument(IdSide.Front)` / `capturedId.images.face`（getter）  |
| `DataCaptureContext.initialize(licenseKey)`（iOS） / 同步调用 `forLicenseKey(...)` | `await DataCaptureContext.forLicenseKey(key, { moduleLoaders: [idCaptureLoader({...})] })` |
| 创建上下文时未在 `moduleLoaders` 中包含 `idCaptureLoader(...)`                     | 务必包含 `idCaptureLoader({ enableVIZDocuments: true })`                                   |
| `SDCIdCapture` / `SDCCapturedId` / 任何 `SDC` 前缀类型                             | `IdCapture` / `CapturedId`（无前缀；从 `@scandit/web-datacapture-id` 导入）                |
| `Camera.default` / `camera.switch(toDesiredState:)`                                | `Camera.pickBestGuess()` / `await camera.switchToDesiredState(FrameSourceState.On)`        |

## 意图路由

根据用户请求，在回复前选择正确的处理路径：

- **无需自建相机 UI 的托管、开箱即用证件扫描**（例如“用尽可能少的代码给网站添加身份证/护照扫描”、“使用托管/弹窗式证件扫描器”、“不写相机 UI 实现证件扫描”，或项目使用了 `@scandit/web-id-bolt`）→ 这是 **ID Bolt**（基于 ID Capture 的托管封装），而非页内 ID Capture SDK。请交接至 `id-bolt` 技能。
- **关于其他 Scandit 产品或扫描模式的问题**（例如 Barcode Capture、SparkScan、MatrixScan、Label Capture 或产品选型）→ 交接至 `data-capture-sdk` 技能。切勿凭记忆回答其他采集模式的问题。
- **从零集成 ID Capture、配置证件/扫描器/拒绝规则、读取结果、自定义叠加层或核验**（例如“在浏览器中扫描护照”、“拒绝过期证件”、“展示人脸照片”）→ 使用下方的产品指导与最小集成模板，并依据参考资料核实每一个 API。
- **纯 HTML 页面、无打包工具或通过 CDN 加载 SDK**（例如“在静态页面上扫描证件”、“使用 import map”）→ 阅读 [references/cdn.md](references/cdn.md) 获取 import map、`libraryLocation` 和响应头配置，然后套用最小集成模板。
- **迁移或升级现有的 ID Capture 集成**（例如“从 v6 升级到 v7”、“把我的 ID Capture 迁移到 v8”、“升级 Scandit Web SDK”、“SDK 版本之间有哪些变更”）→ 阅读 [references/migration.md](references/migration.md) 并遵循其中的说明。

## 产品指导

- **仅接受业务真正需要的证件。**询问用户预期支持的证件类型与地区。不在 `acceptedDocuments` 中的证件会以 `RejectionReason.NotAcceptedDocumentType` 被拒绝。
- **选择与所需数据匹配的扫描器。**询问用户是需要正反双面全区域、仅单个区域（条码 / MRZ / VIZ）还是手机展示的移动证件——据此选择 `FullDocumentScanner`、`SingleSideScanner(barcode, machineReadableZone, visualInspectionZone)` 或 `MobileDocumentScanner`。`SingleSideScanner` 接收按位置排列的布尔参数以选择要读取的区域。
- **`enableVIZDocuments`。**读取印刷 VIZ（以及大多数全证件扫描）需要 `idCaptureLoader({ enableVIZDocuments: true })` 及具备 VIZ 授权的许可证。若许可证缺少 VIZ 授权，加载时会抛出 `IdCaptureErrorCode.InvalidLicenseKeyForVIZProcessing`。仅条码 / 仅 MRZ 流程可在不开启此项的情况下运行。
- **不仅处理 `didCaptureId`，也要处理 `didRejectId`。**拒绝回调（`Timeout`、`NotAcceptedDocumentType`、`DocumentExpired`、`DocumentVoided`、`HolderUnderage`、`InconsistentData`、`SingleImageNotRecognized` 等）是用户知晓扫描失败原因的关键途径。`SingleImageNotRecognized` 为 Web 专属（单张图像上传流程），通常需要调用 `idCapture.reset()`。
- **处理结果时禁用模式。**官方示例均在 `didCaptureId`/`didRejectId` 开头执行 `await idCapture.setEnabled(false)`，待用户关闭结果界面后再重新启用。请保持同样做法。
- **处理 `didFailWithError` 以应对可恢复故障。**当收到 `IdCaptureErrorCode.RecoveredAfterFailure` 时，提示用户并调用 `idCapture.reset()` 以便其从正面重新开始。
- **使用 Localization API 定制叠加层提示文案。**`IdCaptureOverlay.setFrontSideTextHint(...)` 等方法已废弃。请通过 `Localization.getInstance().update({ "id.idCaptureOverlay.scanFrontSideHint": "..." })` 自定义提示文案。
- **将非 ID Capture 问题转交对应技能。**有关 Barcode Capture、SparkScan、MatrixScan、Label Capture 或产品选型，请交接至 `data-capture-sdk` 技能——本技能仅涵盖 ID Capture。

## 最小集成形态

前置条件：使用项目的包管理器安装相同版本的 `@scandit/web-datacapture-core` 和 `@scandit/web-datacapture-id`，并托管 SDK 引擎文件使 `libraryLocation` 能够正确解析它们（官方示例将其复制到 `library/engine/`；自托管项目通常使用 `sdc-lib`）。许可证密钥获取方式见下方**许可证密钥**一节。

不使用打包工具的页面请参照 [references/cdn.md](references/cdn.md) 加载 SDK。

通过 CDN 加载 SDK 时，请在所有 URL（import map 和 `libraryLocation`）中锁定同一个精确版本（例如 `@8.6.1`）。使用浮动的 `@8` 可能导致 JavaScript 与引擎解析到不同版本，从而导致启动失败。

以下是 `web/samples/02_ID_Scanning_Samples/` 下所有示例共用的标准骨架。以此作为基础，按任务需求调整证件、扫描器和监听器：

```ts
import {
  Camera,
  CameraSwitchControl,
  DataCaptureContext,
  DataCaptureView,
  FrameSourceState,
} from "@scandit/web-datacapture-core";
import {
  IdCapture,
  IdCaptureSettings,
  IdCaptureScanner,
  IdCaptureOverlay,
  FullDocumentScanner,
  IdCard,
  Passport,
  DriverLicense,
  Region,
  IdImageType,
  RejectionReason,
  idCaptureLoader,
  type CapturedId,
} from "@scandit/web-datacapture-id";

const view = new DataCaptureView();
view.connectToElement(document.getElementById("data-capture-view")!);
view.showProgressBar();

const context = await DataCaptureContext.forLicenseKey(LICENSE_KEY, {
  libraryLocation: new URL("library/engine/", document.baseURI).toString(),
  moduleLoaders: [idCaptureLoader({ enableVIZDocuments: true })],
});
view.hideProgressBar();

const camera = Camera.pickBestGuess();
await camera.applySettings(IdCapture.recommendedCameraSettings);
await context.setFrameSource(camera);
await view.setContext(context);
view.addControl(new CameraSwitchControl());

const settings = new IdCaptureSettings();
settings.scanner = new IdCaptureScanner({ physicalDocument: new FullDocumentScanner() });
settings.acceptedDocuments = [new IdCard(Region.Any), new Passport(Region.Any), new DriverLicense(Region.Any)];
settings.setShouldPassImageTypeToResult(IdImageType.Face, true);

const idCapture = await IdCapture.forContext(context, settings);
idCapture.addListener({
  didCaptureId: async (capturedId: CapturedId) => {
    await idCapture.setEnabled(false);
    // read capturedId.fullName, capturedId.dateOfBirth, capturedId.images.face, ...
  },
  didRejectId: async (_capturedId: CapturedId, reason: RejectionReason) => {
    await idCapture.setEnabled(false);
    // surface a message based on `reason`
  },
});
await IdCaptureOverlay.withIdCaptureForView(idCapture, view);

await idCapture.setEnabled(false); // keep disabled until the camera is on
await camera.switchToDesiredState(FrameSourceState.On);
await idCapture.setEnabled(true);
```

## API 使用策略

仅使用本包（`@scandit/web-datacapture-id`）及所引用文档中实际存在的 API。切勿编造或猜测方法签名、参数或属性名。如果不确定某个 API 是否存在或如何调用，请先获取文档再作答。不要让用户自己去查文档。作答后附上相关链接以便用户进一步了解。**绝不要自行拼凑或猜测文档 URL**——请先获取索引页并跟随其中的链接。

## 许可证密钥

扫描功能需要 Scandit 许可证密钥。本技能对应的许可证产品为 `sdk`，许可证平台为 `webassembly`。

请按以下顺序处理——绝不要因为 MCP 而阻塞用户：

1. **已连接 Scandit MCP 服务器**——调用 `ensure_scanner_setup`，传入产品 `sdk`、平台 `webassembly`、`app_identifier`（应用的 bundle id 或 application id；Web 应用则填生产域名，切勿填 `localhost`）以及 `env_var` 为 `SCANDIT_LICENSE_KEY`。不要执行它返回的命令。然后用该结果或 `list_license_keys` 中的密钥 ID 调用 `get_license_key`；如果 `list_license_keys` 显示该密钥不是试用密钥，请先征求用户同意再获取。聊天中最多只显示脱敏后的预览，绝不要输出完整密钥。
2. **尚未连接**——仅提醒用户一次，告知他们可以在其 MCP 客户端中连接远程 Scandit MCP 服务器 `https://ssl.scandit.com/mcp`，然后从第 1 步继续。不要自行修改 MCP 客户端配置。

   由于认证基于浏览器，因此**不支持无头环境或 CI 环境**。该服务器仅签发**试用**密钥，绝不会创建、吊销或修改生产许可证。
3. **用户拒绝或没有 MCP 客户端**——用户可自行在 <https://ssl.scandit.com> 生成密钥（尚无账号可前往 <https://ssl.scandit.com/dashboard/sign-up?p=test> 注册）并将其粘贴进来。

**随后将密钥写入代码**：用 `get_license_key` 返回的密钥，或用户粘贴/提供的密钥，替换许可证密钥调用中的占位符——聊天中依然只展示脱敏预览。不要在项目目录、文件或环境变量中自行搜索密钥。

## 参考资料

| 主题                   | 资源                                                                                                                     |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| 快速入门（Web）        | [快速入门（Web）](https://docs.scandit.com/sdks/web/id-capture/get-started/)                                             |
| 高级配置               | [高级配置（Web）](https://docs.scandit.com/sdks/web/id-capture/advanced/)                                                |
| 主要 SDK 版本间迁移    | [6 → 7](https://docs.scandit.com/sdks/web/migrate-6-to-7/) · [7 → 8](https://docs.scandit.com/sdks/web/migrate-7-to-8/)  |
| 完整 API 参考          | [ID Capture API（Web）](https://docs.scandit.com/data-capture-sdk/web/id-capture/api.html)                               |
| 权威来源               | `@scandit/web-datacapture-id` 包                                                                                         |
| 示例                   | 见 [GitHub](https://github.com/Scandit/datacapture-web-samples)                                                          |

### 示例 → 场景映射

- **IdCaptureSimpleSample** —— 最小化完整证件扫描，接受 IdCard/Passport/DriverLicense，展示人脸照片。
- **IdCaptureExtendedSample** —— 通过 `SingleSideScanner(barcode, mrz, viz)` 在条码 / MRZ / VIZ 之间切换；运行时使用 `applySettings` 变更模式；本地化加载文案。
- **IdCaptureSettingsSample** —— 全量设置演练场；所有设置的 QA 参考。
- **IdCaptureUSDLVerificationSample** —— `rejectExpiredIds` + `rejectInconsistentData`，配合独立的 `AamvaBarcodeVerifier.create(context)` / `verify(capturedId)`；`DataConsistencyResult.frontReviewImage()`。
- **IdCaptureDriverOnboardingSample** —— 带 `notifyOnSideCapture = true` 的双面流程、`capturedId.isCapturingComplete`、`SingleImageUploader` 兜底、`IdSide` 图像访问。
- **IdCaptureShutterModeSample** —— `IdCaptureTrigger.ButtonTap`（点击快门扫描）、单张图像上传、图像预览复核。

### 本包中存在但本技能未涵盖的内容

- **云端 / 自由格式文本扫描**（`VisaLetter`、`SingleSideScanner` 的 `freeFormText`、`allowCloudScanning`）—— 部分为内部特性，使用前请对照源码与文档核实。目前仅限部分试点客户使用。
- **`Listener` 上的内部帧信号回调**（`didEncounterCaptureIssue`、`didChangeViewfinderHint`、`didUpdateIdOutline`）—— 标注为 `@internal`，请勿在客户代码中使用。
