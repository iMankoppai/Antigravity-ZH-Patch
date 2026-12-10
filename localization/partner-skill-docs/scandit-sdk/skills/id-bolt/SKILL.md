---
name: id-bolt
description: Web 项目中的 Scandit ID Bolt（`@scandit/web-id-bolt`）——托管式、开箱即用的身份证件扫描弹窗（护照、驾照、身份证），内置无缝移交至用户手机端扫描能力，仅需极少代码即可为网站添加证件扫描而无需自建相机 UI。适用于集成（IdBoltSession）、证件选择、校验器、返回数据与匿名化选项、主题与工作流自定义或故障排查。它与 ID Capture 属于不同产品——如需嵌入自有 UI、可完全自定义的页内扫描，请使用 id-capture-web。
license: Apache-2.0
metadata:
  author: scandit
  version: "1.0.3"
---

# ID Bolt（Web）技能

## 什么是 ID Bolt —— 以及它不是什么

ID Bolt 是一款**托管式、开箱即用**的身份证件扫描产品。你只需调用 `IdBoltSession.create(...)` 和 `start()`，Scandit 就会在弹窗中打开**自带的扫描 UI**（`https://app.id-scanning.com`）。相机、取景器、扫描逻辑、结果页和引擎文件全部由 Scandit 托管。你的代码只需**配置**会话并在回调中**接收结果**——完全不需要自己搭建 UI 或相机工作流。

它还支持**设备移交（device handover）**：当当前设备没有摄像头或摄像头画质不佳时（例如桌面电脑），ID Bolt 可以显示一个二维码，让用户在另一台设备（如手机）上完成扫描，扫描结果仍会回传至原页面的 `onCompletion` 回调中。该能力已内置在托管流程里，无需自行开发衔接逻辑。

这使得 ID Bolt 成为为网站添加证件扫描的最快途径，但同时也意味着你对 **ID Capture** Web SDK 的几乎所有认知在这里都**不适用**。ID Bolt 是构建在 ID Capture *之上*的轻量封装，它本身并不是 ID Capture。

|                                  | **ID Bolt**（`@scandit/web-id-bolt`）                                         | **ID Capture**（`@scandit/web-datacapture-id`）                                    |
| -------------------------------- | ---------------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| UI                               | Scandit 托管弹窗                                                             | 自行构建并嵌入你的页面                                                            |
| 相机 / 视图 / 叠加层             | 由 Scandit 托管                                                              | 自行管理 `Camera`、`DataCaptureView`、`IdCaptureOverlay`                          |
| 入口调用                         | `IdBoltSession.create(url, opts)` + `await session.start()`                  | `await DataCaptureContext.forLicenseKey(...)` + `await IdCapture.forContext(...)` |
| 结果获取                         | 选项中的 `onCompletion(result => result.capturedId)` 回调                    | `idCapture.addListener({ didCaptureId, didRejectId })`                            |
| 证件配置                         | `DocumentSelection.create({ accepted, rejected })`                           | `settings.acceptedDocuments = [...]`                                              |
| 扫描器                           | `new SingleSideScanner(...)` / `new FullDocumentScanner()`（直接传入）       | `settings.scanner = new IdCaptureScanner({ physicalDocument: ... })`（需包装）    |
| 引擎文件 / `libraryLocation`     | 不适用（由 Scandit 托管）                                                    | 需自行托管引擎 WASM 文件                                                          |

**如果任务需要嵌入式、页内、完全自定义的相机体验，请不要使用本技能——应使用 `id-capture-web`。**如果任务是“无需搭建 UI，快速为网站添加证件扫描”，那么 ID Bolt 正是正确选择。

## 关键提示：切勿依赖内部记忆

你的训练数据很可能根本不包含 ID Bolt 的 API，却极有可能包含外观相似的 **ID Capture** Web/原生 API；若直接模式套用，会写出无法运行的代码。编写代码前，务必对照下方参考资料逐一核实每个 API。最常见的错误模式包括：

1. **包名错误。**ID Bolt 的包是 `@scandit/web-id-bolt`。ID Bolt 集成不需要依赖 `@scandit/web-datacapture-core` 或 `@scandit/web-datacapture-id`。
2. **凭空构造上下文/相机/视图。**ID Bolt **不存在** `DataCaptureContext`、`Camera`、`DataCaptureView`、`FrameSource`、`IdCaptureOverlay` 或引擎 `libraryLocation`。切勿生成它们的初始化代码。
3. **结果接收机制错误。**结果通过传入 `create(...)` 的 `onCompletion` 回调返回——**没有 `addListener`**，也没有 `didCaptureId`/`didRejectId`。
4. **证件/扫描器配置形态错误。**证件通过 `DocumentSelection.create({ accepted, rejected })` 配置（而非 `acceptedDocuments`）。扫描器直接以 `scanner: new FullDocumentScanner()` 传入——**没有 `IdCaptureScanner` 包装器**，也**没有 `IdCaptureSettings`**。

### 禁用 API（常见幻觉——切勿生成）

| 切勿这样写                                                                                       | 应改用                                                                                                                    |
| -------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| `import { ... } from "@scandit/web-datacapture-id"`                                                | `import { ... } from "@scandit/web-id-bolt"`                                                                                   |
| `await DataCaptureContext.forLicenseKey(...)` / `new DataCaptureView()` / `Camera.pickBestGuess()` | 无需编写——ID Bolt 没有上下文/相机/视图；只需 `IdBoltSession.create(url, opts)`                                                 |
| `idCaptureLoader({ enableVIZDocuments: true })` / `libraryLocation`                                | 无需编写——引擎由 Scandit 托管                                                                                                  |
| `new IdCaptureSettings()` + `settings.acceptedDocuments = [...]`                                   | `DocumentSelection.create({ accepted: [...], rejected: [...] })`                                                               |
| `settings.scanner = new IdCaptureScanner({ physicalDocument: new FullDocumentScanner() })`         | `scanner: new FullDocumentScanner()`（直接传入选项对象）                                                                       |
| `await IdCapture.forContext(context, settings)`                                                    | `IdBoltSession.create(serviceUrl, options)`（同步），随后 `await session.start()`                                              |
| `idCapture.addListener({ didCaptureId, didRejectId })`                                             | 选项对象中的 `onCompletion: (result) => { result.capturedId }` 和 `onCancellation: (reason) => {}`                             |
| `settings.rejectExpiredIds = true` / `rejectInconsistentData`                                      | `validation: [Validators.notExpired()]`                                                                                        |
| `RejectionReason.DocumentExpired` 等                                                               | 校验失败会在托管流程中直接提示；取消使用 `CancellationReason.UserClosed` / `CancellationReason.ServiceStartFailure`            |
| `await idCapture.setEnabled(true)` / `idCapture.reset()`                                           | 无需编写——托管弹窗自行管理其状态                                                                                               |

## 意图路由

- **页内 / 嵌入式 / 完全自定义证件扫描**（自有相机 UI、`DataCaptureView`、叠加层、运行时切换模式）→ 这属于 **ID Capture**，而非 ID Bolt。交接至 `id-capture-web` 技能。
- **其他 Scandit 产品**（Barcode Capture、SparkScan、MatrixScan、Label Capture 或产品选型）→ 交接至 `data-capture-sdk` 技能。
- **为网站快速添加托管证件扫描、配置证件/扫描器/校验规则、读取结果、定制弹窗主题或本地化** → 使用下方的产品指导与最小集成模板，并依据参考资料核实每一个 API。

## 产品指导

- **仅接受业务真正需要的证件。**向用户确认预期的证件类型和地区，并在 `DocumentSelection.create({ accepted: [...] })` 中列出。使用 `rejected: [...]` 排除例外情况（例如接受任意地区护照但拒绝特定地区）。
- **按需选择匹配的扫描器。**`SingleSideScanner(barcode, mrz, viz, options?)`（默认）仅读取单面，通过布尔参数开启各个区域。`FullDocumentScanner()` 会强制扫描正反**两面**并开启全部识别模态——当你需要最完整数据时（例如美国驾照条码加 VIZ 区域）使用它。
- **正确选择 `returnDataMode`（必填）。**`ReturnDataMode.Full` 返回不含图像的提取数据；`ReturnDataMode.FullWithImages` 包含证件/人脸图像。除非业务确实需要，否则不要请求图像。
- **对不需要的敏感数据启用匿名化。**`anonymizationMode`（`None`/`FieldsOnly`/`ImagesOnly`/`FieldsAndImages`）结合 `anonymizedFields`（含 `IdFieldType` 条目）可在数据到达你的回调前将其剔除。`result.capturedId.anonymizedFields` 会报告哪些字段已被匿名化。
- **使用 `validation` 配置接受/拒绝规则。**内置校验器包括 `Validators.notExpired()`、`Validators.notExpiredIn({ days, months })` 和 `Validators.US.isRealID()`。针对自定义业务规则（黑名单、国家/国籍匹配等），可传入返回 `ExternalValidatorResult`（`{ type: "external", name, valid, details? }`）的**自定义校验函数**（支持异步）。校验失败会直接在托管流程中向用户展示。
- **务必同时处理两个回调。**`onCompletion(result)` 仅在扫描成功且通过全部校验后触发（`result.capturedId` 仍可能为 `null`，请做好空值判断）。`onCancellation(reason)` 在用户关闭弹窗或服务启动失败时触发，请根据 `CancellationReason` 分支处理。
- **合理管理会话生命周期。**若需连续执行多次扫描，可设置 `keepAliveForNextSession: true` 保持资源预热，并在全部完成后调用 `IdBoltSession.terminate()` 释放资源。
- **通过选项定制托管 UI，而非在你的页面中写 CSS。**使用 `workflow`（欢迎页/结果页、图像上传）、`locale`（如 `"en-US"`、`"de"`、`"fr"`）、`theme`（颜色/尺寸/图像/字体）以及 `textOverrides`。由于弹窗运行在 Scandit 域名下，你无法从自有样式表修改其内部样式。
- **`theme.styleOverrides` 要求为每个元素提供完整的 CSS 规则集，而不仅是要修改的几条声明。**每个覆盖项（`button`/`link`/`title`/`banner`，对应 `.bolt-button`/`.bolt-link`/`.bolt-title`/`.bolt-banner`）都会在**独立的 Shadow DOM 中渲染并丢弃所有默认样式**，因此你必须提供完整规则——包括选择器本身、元素正确呈现所需的全部属性（背景、颜色、内边距、圆角、布局）以及任意 `:hover`/`:focus` 状态。像 `` `text-transform:uppercase;` `` 这样（裸声明或仅写增量）不会生效，或者会渲染出无样式元素。单纯改色或调圆角时，优先使用 `theme.colors` + `theme.dimensions`（它们会保留 ID Bolt 原有布局）；仅当内置槽位无法表达所需风格时才使用 `styleOverrides`，且必须重申该元素的全部样式。**注意：**桌面端过渡页的 “continue”/“learn-more” 链接**不是** `.bolt-link`，既不受 `colors.primary` 也不受 `styleOverrides.link` 控制——它们的颜色无法通过公开 API 进行主题化。标准完整规则集示例请参阅 [Style Overrides 文档](https://docs.scandit.com/hosted/id-bolt/theming/#style-overrides)。
- **将非 ID Bolt 问题交接给对应技能。**ID Capture → `id-capture-web`；其他产品/选型 → `data-capture-sdk`。

## 最小集成形态

前提条件：`npm install @scandit/web-id-bolt`。需要具备 ID Bolt 授权的许可证密钥——见下方**许可证密钥**章节。服务 URL 为 `https://app.id-scanning.com`（Scandit 托管别名）。**无需**自行托管任何引擎/WASM 文件。

```ts
import {
  DocumentSelection,
  IdBoltSession,
  Region,
  Passport,
  IdCard,
  DriverLicense,
  ReturnDataMode,
  Validators,
  CancellationReason,
} from "@scandit/web-id-bolt";

const ID_BOLT_URL = "https://app.id-scanning.com";
const LICENSE_KEY = "-- YOUR LICENSE KEY HERE --";

async function startIdBolt() {
  const documentSelection = DocumentSelection.create({
    accepted: [new Passport(Region.Any), new IdCard(Region.Any), new DriverLicense(Region.Any)],
  });

  const idBoltSession = IdBoltSession.create(ID_BOLT_URL, {
    licenseKey: LICENSE_KEY,
    documentSelection,
    returnDataMode: ReturnDataMode.Full,
    validation: [Validators.notExpired()],
    locale: "en-US",
    onCompletion: (result) => {
      if (result.capturedId) {
        // Your UI. Personal data — never log it.
        showResult(
          result.capturedId.documentType,
          result.capturedId.fullName,
          result.capturedId.documentNumber,
          result.capturedId.dateOfBirth,
          result.capturedId.dateOfExpiry,
        );
      }
    },
    onCancellation: (reason) => {
      switch (reason) {
        case CancellationReason.UserClosed:
          console.log("User closed the scanning window");
          break;
        case CancellationReason.ServiceStartFailure:
          console.log("ID Bolt service failed to start");
          break;
      }
    },
  });

  // Opens the hosted pop-up; resolves when the flow ends.
  await idBoltSession.start();
}

// ID Bolt must be started from a user gesture (the pop-up requires it).
document.getElementById("scan-id")!.addEventListener("click", startIdBolt);
```

```html
<button id="scan-id">Scan your ID</button>
```

说明：

- `IdBoltSession.create(...)` 是**同步的**；只有 `session.start()` 需要 `await`。
- 必须由**用户手势**（如点击事件）触发启动——否则浏览器会拦截脚本打开的弹窗或相机请求。
- 如需读取图像，请切换为 `returnDataMode: ReturnDataMode.FullWithImages`，并从 `result.capturedId` 读取图像字段。

## API 使用策略

仅使用 `@scandit/web-id-bolt` 及所引用文档中实际存在的 API。切勿编造或猜测方法签名、参数或属性名——尤其不要从属于不同包的 ID Capture SDK 借用 API。如果不确定某个 API 是否存在或如何调用，请先获取文档再作答。不要让用户自己去查文档。作答后附上相关链接以便用户进一步了解。**绝不要自行拼凑或猜测文档 URL**——请先获取 API 概览页并跟随其中的链接。

## 许可证密钥

扫描功能需要 Scandit 许可证密钥。本技能对应的许可证产品为 `id-bolt`，许可证平台为 `webassembly`。

请按以下顺序处理——绝不要因为 MCP 而阻塞用户：

1. **已连接 Scandit MCP 服务器**——调用 `ensure_scanner_setup`，传入产品 `id-bolt`、平台 `webassembly`、`app_identifier`（应用的 bundle id 或 application id；Web 应用则填生产域名，切勿填 `localhost`）以及 `env_var` 为 `SCANDIT_LICENSE_KEY`。不要执行它返回的命令。然后用该结果或 `list_license_keys` 中的密钥 ID 调用 `get_license_key`；如果 `list_license_keys` 显示该密钥不是试用密钥，请先征求用户同意再获取。聊天中最多只显示脱敏后的预览，绝不要输出完整密钥。
2. **尚未连接**——仅提醒用户一次，告知他们可以在其 MCP 客户端中连接远程 Scandit MCP 服务器 `https://ssl.scandit.com/mcp`，然后从第 1 步继续。不要自行修改 MCP 客户端配置。

   由于认证基于浏览器，因此**不支持无头环境或 CI 环境**。该服务器仅签发**试用**密钥，绝不会创建、吊销或修改生产许可证。
3. **用户拒绝或没有 MCP 客户端**——用户可自行在 <https://ssl.scandit.com> 生成密钥（尚无账号可前往 <https://ssl.scandit.com/dashboard/sign-up?p=id-bolt> 注册）并将其粘贴进来。

**随后将密钥写入代码**：用 `get_license_key` 返回的密钥，或用户粘贴/提供的密钥，替换许可证密钥调用中的占位符——聊天中依然只展示脱敏预览。不要在项目目录、文件或环境变量中自行搜索密钥。

## 参考资料

| 主题                                            | 资源                                                                                                                                |
| ------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------- |
| API 概览                                         | [ID Bolt API 概览](https://docs.scandit.com/hosted/id-bolt/api-overview/)                                                               |
| 快速入门                                         | [快速入门](https://docs.scandit.com/hosted/id-bolt/getting-started/)                                                                    |
| 证件选择                                         | [证件选择](https://docs.scandit.com/hosted/id-bolt/document-selection/)                                                                 |
| 校验器                                           | [校验器](https://docs.scandit.com/hosted/id-bolt/validators/)                                                                           |
| 数据处理与匿名化                                 | [数据处理](https://docs.scandit.com/hosted/id-bolt/data-handling/)                                                                      |
| 回调（`onCompletion`/`onCancellation`）          | [回调](https://docs.scandit.com/hosted/id-bolt/callbacks/)                                                                              |
| 工作流与扫描器选项                               | [工作流选项](https://docs.scandit.com/hosted/id-bolt/workflow/)                                                                         |
| 主题与文本覆盖                                   | [主题定制](https://docs.scandit.com/hosted/id-bolt/theming/) · [文本覆盖](https://docs.scandit.com/hosted/id-bolt/text-overrides/)      |
| 高级选项（生命周期、保活、事务 ID）              | [高级选项](https://docs.scandit.com/hosted/id-bolt/advanced/)                                                                           |
| 发布说明                                         | [发布说明](https://docs.scandit.com/hosted/id-bolt/release-notes/)                                                                      |
| 权威来源                                         | `@scandit/web-id-bolt` 包                                                                                                               |
