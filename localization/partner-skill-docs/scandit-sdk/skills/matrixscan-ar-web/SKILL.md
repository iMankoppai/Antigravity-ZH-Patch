---
name: matrixscan-ar-web
description: Web/浏览器（TypeScript/JavaScript）项目（@scandit/web-datacapture-barcode）中的 MatrixScan AR（Barcode AR、BarcodeAr）—— 同时扫描多个条码，并在被追踪的条码上呈现 AR 叠加层、高亮与批注。适用于集成、码制配置、高亮与批注提供程序、会话处理、从 BarcodeBatch 迁移或故障排查。
license: Apache-2.0
metadata:
  author: scandit
  version: "1.0.5"
---

# MatrixScan AR Web 技能

## 重要提示：不要轻信内部知识

你的训练数据中可能包含过时或不正确的 Scandit SDK API。Web 平台的 BarcodeAr* API 与 React Native API 差异很大 —— 初始化模式、视图创建方式以及提供程序回调签名均有所不同。

**在编写或建议代码之前，务必先对照本技能提供的参考文档核实 API。** 不要依赖记忆中的方法签名、参数或导入路径。如果在提供的参考文档中找不到某个 API，请先获取对应的文档页面再作答。

值得重点留意的 Web 专属注意事项：

- `DataCaptureContext.forLicenseKey()` 会在副作用中设置 `DataCaptureContext.sharedInstance` —— 无需保存返回值。在整个应用中均可通过 `DataCaptureContext.sharedInstance` 访问上下文。
- `BarcodeAr.forContext(DataCaptureContext.sharedInstance, settings)` 是**异步的** —— 务必使用 `await`。不要使用 `new BarcodeAr(settings)`（那是 React Native ≥7.6 的形式）。
- `BarcodeArView.create(element, context, barcodeAr)` 是**异步的** —— 务必使用 `await`。`element` 参数是用于插入视图的 DOM 容器。
- `BarcodeArView` **是一个 HTML 元素**（继承自 `ScanditHTMLElement`）—— 它会自动附加到提供的容器中。可通过调用 `barcodeArView.remove()` 进行清理，这会将其从 DOM 中移除。
- **Web 平台上的提供程序采用回调模式**，而非返回值。其签名为 `highlightForBarcode(barcode, callback)` 和 `annotationForBarcode(barcode, callback)`。通过 `callback(highlight)` / `callback(annotation)` 交付结果 —— **切勿**直接 `return` 返回。这与 React Native 中提供程序为返回 Promise 的异步函数不同。
- 必须**显式**调用 `await barcodeArView.start()` —— 视图在 `create()` 之后不会自动启动。
- `ScanditIconBuilder.build()` 返回 `Promise<ScanditIcon>` —— Web 平台上的图标构造是**异步的**。请使用 `new ScanditIconBuilder().withIcon(ScanditIconType.Checkmark).build()` —— 不存在静态 `forType()` 方法，且不存在 `ScanditIconType.Info`。完整枚举（31 个值）位于 [references/integration.md](references/integration.md)。
- `BarcodeArResponsiveAnnotation.threshold` 是一个**静态属性** —— 务必在调用 `BarcodeArResponsiveAnnotation.create(barcode, closeUp, far)` **之前**设置它。
- **`BarcodeArView` 在内部管理相机。** 切勿手动设置 `Camera`、`context.setFrameSource` 或 `switchToDesiredState` —— 这种模式属于 BarcodeBatch，而非 BarcodeAr。
- **不需要 `DataCaptureView`。** 对于 MatrixScan AR，`BarcodeArView.create()` 完全替代了 `DataCaptureView`。
- 模块加载器是 `barcodeCaptureLoader()`（来自 `@scandit/web-datacapture-barcode`）—— 没有专门针对 BarcodeAr 的加载器。
- **自定义高亮/批注元素**必须作为继承自 `HTMLElement` 的 Web Components 实现 `BarcodeArHighlight` / `BarcodeArAnnotation`。它们必须具备 `position: absolute`、`will-change: transform`，并实现 SDK 每帧调用的 `updatePosition(point, transformOrigin, rotationAngle)`。添加 `[hidden] { display: none }` 以配合 SDK 进行可见性管理。使用 `if (!customElements.get(tag))` 保护，通过 `customElements.define` 仅注册一次。
- `session.addedTrackedBarcodes` 返回的是 `Record<string, TrackedBarcode>`（字典对象），**而非**数组 —— 请使用 `Object.values(session.addedTrackedBarcodes)` 进行遍历。`session.allTrackedBarcodes` 同理。
- **必须启用多线程。** 设置 `Cross-Origin-Opener-Policy: same-origin` 和 `Cross-Origin-Embedder-Policy: require-corp`（即便 SDK 来自 jsDelivr CDN 也需要）；不要推荐使用 `credentialless`。缺少这些响应头时，SDK 会回退到单线程模式，速度太慢无法支撑 AR 追踪。在页面代码中，于 `await DataCaptureContext.forLicenseKey()` 之前启动 `BrowserHelper.checkMultithreadingSupport()`（来自 `@scandit/web-datacapture-core`）且不要 `await` 它，让二者并行执行，确保初始化过程永远不会等待该检查。当其解析为 `false` 时，除非用户要求以单线程运行，否则应显示多线程提示对话框：从 references/integration.md 中的 `multithreading-warning` 辅助模块导入 `showMultithreadingWarning`，该模块无需任何页面标记。在 React 中，请通过组件状态渲染同一对话框，而不是导入该辅助模块。该对话框每次页面加载最多显示一次，并遵循“本次会话不再显示”复选框的设置。COEP `credentialless` 并非要求单线程运行：Safari 不支持它，因此在 Safari 上仍会显示该对话框。
- 从 CDN 加载 SDK 时，请在每个 URL（import map 和 `libraryLocation`）中固定同一个确切版本号（例如 `@8.6.1`）。浮动版本 `@8` 可能导致 JavaScript 与引擎解析到不同的发布版本，从而破坏启动流程。
- 不要添加 `visibilitychange` 事件处理程序：视图已经会在页面隐藏时停止相机，并在页面重新可见时恢复相机。
- `DataCaptureContext.forLicenseKey()` 是幂等的，因此再次调用它是安全的。在 `context.dispose()` 之后，需再次调用 `forLicenseKey()` 并重新设置 `BarcodeAr` 和 `BarcodeArView`，然后再调用 `start()`：单独调用 `start()` 无法重启已释放的上下文。

## 意图路由

根据用户的请求，在回复之前先加载对应的参考文件：

- **从零开始集成 MatrixScan AR**（例如“在我的 Web 应用中添加 MatrixScan AR”、“配置 BarcodeAr”、“在条码上显示 AR 高亮”、“显示信息批注”、“如何在 Web 上使用 BarcodeArView”、“生命周期或资源清理”）→ 阅读 [references/integration.md](references/integration.md) 并遵循其中的说明。
- **从 BarcodeBatch / BarcodeTracking 迁移到 BarcodeAr**（例如“从 BarcodeBatch 迁移到 BarcodeAr”、“将 MatrixScan Batch 转换为 MatrixScan AR”、“用 BarcodeAr 替换 BarcodeTracking”）→ 阅读 [references/migration.md](references/migration.md) 并遵循其中的说明。

## API 使用策略

仅使用下方 Scandit 参考文档中明确记录的 API。不要臆造或猜测方法签名、参数、属性名或导入路径。如果不确定某个 API 是否存在或如何调用 —— 或者遇到编译错误 —— 请在回复前先获取相应的参考页面。不要让用户自己去查文档。作答完成后，务必附上相关链接，方便用户进一步查阅。

**切勿自行拼接或猜测文档 URL。** 当你需要查找某个特定类或属性的 API 页面时：
1. 首先检查你已获取的页面是否包含指向该目标的直接超链接 —— 主题页面通常会直接链接到相关的 API 符号。
2. 如果未找到直接链接，请获取 API 索引页（参见下表中的**完整 API 参考**），从中提取真实链接后再访问。

URL 结构在不同 SDK 版本间存在差异，盲目猜测会导致 404 错误。

## 许可证密钥

扫描功能需要 Scandit 许可证密钥。对于本技能，许可证产品为 `sdk`，许可证平台为 `webassembly`。

请按以下顺序操作 —— 切勿因为 MCP 而阻塞用户：

1. **已连接 Scandit MCP 服务器** —— 调用 `ensure_scanner_setup`，传入产品 `sdk`、平台 `webassembly`、`app_identifier`（应用的 bundle ID 或 application ID；对于 Web 则是其生产环境域名，切勿使用 `localhost`）以及 `env_var` 为 `SCANDIT_LICENSE_KEY`。不要执行它返回的命令。然后，使用该结果中或来自 `list_license_keys` 的密钥 ID 调用 `get_license_key`；如果 `list_license_keys` 显示该密钥并非试用密钥，请先征得用户同意再获取。在对话中最多只展示脱敏后的预览；切勿打印完整密钥。
2. **未连接该服务器** —— 向用户提示一次，告知他们可以在自己的 MCP 客户端中连接远程 Scandit MCP 服务器 `https://ssl.scandit.com/mcp`，然后从第 1 步继续。不要自行修改 MCP 客户端配置。

   由于身份验证基于浏览器，因此**不支持无头环境或 CI 环境**。该服务器仅签发**试用**密钥；绝不会创建、吊销或修改生产许可证。
3. **用户拒绝，或没有 MCP 客户端** —— 用户可自行前往 <https://ssl.scandit.com> 生成密钥（若尚无账号，可访问 <https://ssl.scandit.com/dashboard/sign-up?p=test>），然后将其粘贴进来。

**随后将密钥写入代码**：将 `get_license_key` 返回的密钥，或用户粘贴/提供的密钥写入许可证密钥调用处以替换占位符 —— 在对话中仍仅展示脱敏预览。不要在项目、项目文件或环境变量中搜索密钥。

## 参考资源

根据用户的问题引导至对应的资源：

| 主题 | 资源 |
|---|---|
| 快速入门 | [Get Started](https://docs.scandit.com/sdks/web/matrixscan-ar/get-started/) · [Simple Sample](https://github.com/Scandit/datacapture-web-samples/tree/master/03_Advanced_Batch_Scanning_Samples/01_Batch_Scanning_and_AR_Info_Lookup/MatrixScanARSimpleSample) |
| 多线程 / COOP+COEP 响应头 | [Improve Runtime Performance](https://docs.scandit.com/sdks/web/matrixscan/get-started/#improve-runtime-performance-by-enabling-browser-multithreading) |
| 完整 API 参考 | [BarcodeAr API](https://docs.scandit.com/data-capture-sdk/web/barcode-capture/api.html) |
