---
name: matrixscan-batch-web
description: Web/浏览器（TypeScript/JavaScript）项目（@scandit/web-datacapture-barcode）中的 MatrixScan Batch（MatrixScan、BarcodeBatch、旧版 BarcodeTracking）—— 同时追踪和扫描多个条码。适用于集成、设置与码制、按条码画刷、HTML 元素 AR 叠加层、手动反馈、生命周期、SDK 版本迁移或故障排查。
license: Apache-2.0
metadata:
  author: scandit
  version: "1.0.7"
---

# MatrixScan Batch Web 技能

## 重要提示：不要轻信内部知识

你的训练数据中可能包含过时或不正确的 Scandit SDK API。BarcodeBatch Web API 在主要 SDK 版本之间存在变更 —— 构造函数签名、叠加层工厂名称、异步模式以及初始化方式均已演进。

**在编写或建议代码之前，务必先对照本技能提供的参考文档核实 API。** 不要依赖记忆中的方法签名、参数或导入路径。如果在提供的参考文档中找不到某个 API，请先获取对应的文档页面再作答。

值得重点留意的 Web 专属注意事项：

- `BarcodeBatch.forContext(context, settings)` 是**异步的** —— 务必使用 `await`。不要使用 `new BarcodeBatch(settings)`（那是 React Native ≥7.6 的形式）。
- `barcodeBatch.setEnabled(true/false)` 是**异步的** —— 务必使用 `await`。
- `BarcodeBatchBasicOverlay.withBarcodeBatchForView(barcodeBatch, view)` 和 `BarcodeBatchBasicOverlay.withBarcodeBatchForViewWithStyle(barcodeBatch, view, style)` 是**异步**工厂方法 —— 务必使用 `await`。不存在隐式叠加层。
- `BarcodeBatchAdvancedOverlay.withBarcodeBatchForView(barcodeBatch, view)` 是**异步的** —— 务必使用 `await`。
- `BarcodeBatchAdvancedOverlay` 上的 `setAnchorForTrackedBarcode` 和 `setOffsetForTrackedBarcode` 是**同步的**（返回 `void`）—— 切勿对其使用 `await`。
- `BarcodeBatchAdvancedOverlay` 上的 `clearTrackedBarcodeViews()` 同样是**同步的**（返回 `void`）。
- `BarcodeBatch.recommendedCameraSettings` 是一个**静态属性**，而非方法调用。
- 模块加载器是 `barcodeCaptureLoader()`（来自 `@scandit/web-datacapture-barcode`）—— 没有单独的 `barcodeBatchLoader`。BarcodeCapture 和 BarcodeBatch 共用同一个加载器。
- **BarcodeBatch 必须启用多线程。** 缺少 `Cross-Origin-Opener-Policy: same-origin` 和 `Cross-Origin-Embedder-Policy: require-corp` 响应头时，SDK 会回退到单线程模式，批量追踪的速度会慢到无法使用。当 SDK 来自 jsDelivr CDN 时，`require-corp` 同样有效；不要推荐使用 `credentialless`。在页面代码中，于 `await DataCaptureContext.forLicenseKey()` 之前启动 `BrowserHelper.checkMultithreadingSupport()`（来自 `@scandit/web-datacapture-core`）且不要 `await` 它，让二者并行执行，确保初始化过程永远不会等待该检查。当其解析为 `false` 时，除非用户要求以单线程运行，否则应显示多线程提示对话框：从 references/integration.md 中的 `multithreading-warning` 辅助模块导入 `showMultithreadingWarning`，该模块无需任何页面标记。在 React 中，请通过组件状态渲染同一对话框，而不是导入该辅助模块。该对话框每次页面加载最多显示一次，并遵循“本次会话不再显示”复选框的设置。COEP `credentialless` 并非要求单线程运行：Safari 不支持它，因此在 Safari 上仍会显示该对话框。
- **Web 上的 AR 视图使用普通 HTML 元素** —— `TrackedBarcodeView.withHTMLElement(element, options)` 返回 `Promise<TrackedBarcodeView>`。将该 Promise 直接传给 `setViewForTrackedBarcode` 或从 `viewForTrackedBarcode` 返回即可 —— 二者均接受 Promise。这**不是**子类化模式。
- `session.removedTrackedBarcodes` 返回 `string[]`（序列化为字符串的标识符）—— 与 `TrackedBarcode.identifier`（类型为 `number`）比较时，请使用 `Number.parseInt(id, 10)`。
- 可以在初始化上下文之前创建 `DataCaptureView`：`new DataCaptureView()` → `connectToElement(element)` → `await view.setContext(context)`。这样便可在 SDK 加载期间显示进度条。另一种方式 `await DataCaptureView.forContext(context)` 同样有效。
- 传入 `view.connectToElement()` 的 DOM 元素必须具有明确的尺寸以及已设置的 `position`（例如 `fixed` 或 `absolute`）—— 零尺寸或未定位的容器将无法渲染相机预览。
- 使用 `await context.frameSource?.switchToDesiredState(FrameSourceState.On)` 开启相机，使用 `FrameSourceState.Off` 关闭相机。不要添加 `visibilitychange` 事件处理程序：`DataCaptureView` 已经会在页面隐藏时停止相机并在页面重新可见时恢复，再添加一个处理程序会与 SDK 自身的逻辑产生竞态。
- 从 CDN 加载 SDK 时，请在每个 URL（import map 和 `libraryLocation`）中固定同一个确切版本号（例如 `@8.6.1`）。浮动版本 `@8` 可能导致 JavaScript 与引擎解析到不同的发布版本，从而破坏启动流程。
- `DataCaptureContext.forLicenseKey()` 是幂等的，因此再次调用它是安全的。请使用 `DataCaptureContext.sharedInstance`，而不要自行缓存上下文。`dispose()` 会释放上下文、引擎和相机：调用之后若要再次扫描，请重新调用 `forLicenseKey()`。

## 意图路由

根据用户的请求，在回复之前先加载对应的参考文件：

- **从零开始集成 MatrixScan Batch**（例如“在我的 Web 应用中添加 MatrixScan”、“配置 BarcodeBatch”、“同时追踪多个条码”、“在条码上显示 AR 叠加层”、“按条码设置画刷颜色”、“生命周期或资源清理”）→ 阅读 [references/integration.md](references/integration.md) 并遵循其中的说明。
- **迁移或升级现有的 MatrixScan Batch 集成**（例如“从 v6 升级到 v7”、“将 BarcodeTracking 迁移到 BarcodeBatch”、“将 Scandit SDK 升级到 v8”、“SDK 版本间有哪些变更”）→ 阅读 [references/migration.md](references/migration.md) 并遵循其中的说明。
- **用 MatrixScan Batch 替换第三方多条码扫描器**（例如“用 MatrixScan Batch 替换我的 ZXing-js / @zxing/library 连续扫描器”、“从 BrowserMultiFormatReader 多码扫描迁移到 BarcodeBatch”、“从 [web barcode library] 连续多结果扫描切换到 BarcodeBatch”）→ 阅读 [references/third-party-migration.md](references/third-party-migration.md) 并遵循其中的说明。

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
| 快速入门 | [Get Started](https://docs.scandit.com/sdks/web/matrixscan/get-started/) · [Simple Sample](https://github.com/Scandit/datacapture-web-samples/tree/master/03_Advanced_Batch_Scanning_Samples/01_Batch_Scanning_and_AR_Info_Lookup/MatrixScanSimpleSample) · [AR Bubbles Sample](https://github.com/Scandit/datacapture-web-samples/tree/master/03_Advanced_Batch_Scanning_Samples/01_Batch_Scanning_and_AR_Info_Lookup/MatrixScanBubblesSample) |
| 高级主题（AR 叠加层、画刷自定义） | [Adding AR Overlays](https://docs.scandit.com/sdks/web/matrixscan/advanced/) |
| 多线程 / COOP+COEP 响应头 | [Improve Runtime Performance](https://docs.scandit.com/sdks/web/matrixscan/get-started/#improve-runtime-performance-by-enabling-browser-multithreading) |
| 主要 SDK 版本间迁移 | [6 → 7](https://docs.scandit.com/sdks/web/migrate-6-to-7/) · [7 → 8](https://docs.scandit.com/sdks/web/migrate-7-to-8/) |
| 完整 API 参考 | [BarcodeBatch API](https://docs.scandit.com/data-capture-sdk/web/barcode-capture/api.html) |
