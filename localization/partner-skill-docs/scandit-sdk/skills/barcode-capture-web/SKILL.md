---
name: barcode-capture-web
description: Web/浏览器（TypeScript/JavaScript）项目中的 Scandit Barcode Capture（`BarcodeCapture`）——不含预构建 SparkScan UI 的底层、完全可控单条码扫描模式（BarcodeCapture + DataCaptureView + 叠加层）；非 Cordova 或 Capacitor 混合插件。适用于集成、扫描设置、结果处理、叠加层与取景器自定义、Scandit Web SDK 版本迁移（v6→v7→v8）或故障排查。
license: Apache-2.0
metadata:
  author: scandit
  version: "1.0.5"
---

# BarcodeCapture Web 技能

## 关键提示：切勿依赖内部记忆

你的训练数据中可能包含过时或不准确的 Scandit SDK API。BarcodeCapture Web API 在主要 SDK 版本之间变化显著——方法被重命名、异步模式发生变更，且上下文初始化在 v8 中已重新设计。

**在编写或建议代码之前，务必根据本技能提供的参考资料验证 API。**切勿依赖记忆中的方法签名、异步模式或导入路径。如果在提供的参考资料中找不到某个 API，请先获取相关文档页面再作答。

值得特别注意的 Web 专属陷阱：
- `DataCaptureContext.forLicenseKey()` 必须使用 `await` 等待——它是异步的，且会设置 `DataCaptureContext.sharedInstance`。不要捕获其返回值，后续应始终使用 `DataCaptureContext.sharedInstance`。
- `BarcodeCapture.forContext(context, settings)` 是异步的——务必使用 `await`。
- `DataCaptureView.forContext(context)` 是异步的——务必使用 `await`。
- `BarcodeCaptureOverlay.withBarcodeCaptureForView(barcodeCapture, view)` 是异步的——务必使用 `await`。
- `barcodeCapture.setEnabled(false/true)` 是异步的——在 `didScan` 中执行处理前请先 `await` 它以防止重复扫描。
- 监听器回调名称为 `didScan`——**不是** `onBarcodeScanned`（那是 Android 的命名）。
- 在 Web 上 `codeDuplicateFilter` 是以**毫秒为单位的数字**（例如 `500`）——而非像 Android 那样的 `TimeInterval` 对象。
- `BarcodeCapture.recommendedCameraSettings` 是一个**静态属性**，而非方法调用。
- 传递给 `view.connectToElement()` 的 DOM 元素必须具备明确的尺寸和定位——零尺寸或未定位的元素无法渲染相机预览。
- 使用 `context.frameSource.switchToDesiredState(FrameSourceState.On)` 开启相机，使用 `FrameSourceState.Off` 关闭相机。不要自行添加 `visibilitychange` 事件处理器：`DataCaptureView` 已内置在页面隐藏时停止相机、页面再次可见时恢复相机的逻辑，额外添加处理器会与 SDK 自身逻辑产生竞态。
- 通过 CDN 加载 SDK 时，请在所有 URL（包括 import map 与 `libraryLocation`）中锁定同一个精确版本（例如 `@8.6.1`）。使用浮动的 `@8` 可能导致 JavaScript 与引擎解析到不同版本，从而导致启动失败。
- 在 `await DataCaptureContext.forLicenseKey()` 之前启动 `BrowserHelper.checkMultithreadingSupport()`（来自 `@scandit/web-datacapture-core`），且不要 `await` 它，使两者并行执行，确保初始化流程不会因检测而阻塞。当其解析为 `false` 时，除非用户明确要求以单线程模式运行，否则请显示多线程提示弹窗：从 `references/integration.md` 中的 `multithreading-warning` 辅助模块导入 `showMultithreadingWarning`，无需额外页面标记。在 React 中，请通过组件状态渲染同一弹窗，而不要导入该辅助模块。该弹窗在每次页面加载时最多显示一次，并遵循“本次会话不再显示”复选框的设置。COEP `credentialless` 并不代表要求以单线程运行：Safari 不支持该策略，因此在该浏览器中仍会显示此弹窗。
- `DataCaptureContext.forLicenseKey()` 是幂等的，重复调用是安全的。`dispose()` 会释放上下文、其引擎与相机：调用 `dispose()` 后若需再次扫描，必须重新调用 `forLicenseKey()`。

## 意图路由

根据用户请求，在回复前加载对应的参考文件：

- **从零集成 BarcodeCapture、配置设置、自定义反馈或叠加层、添加取景器、处理扫描结果或在扫描后执行异步操作**（例如“把 BarcodeCapture 集成到我的应用”、“配置条码扫描”、“如何在 Web 中使用 BarcodeCapture”、“过滤重复扫描”、“关闭提示音”、“添加取景器”、“查询条码时暂停扫描”）→ 阅读 [references/integration.md](references/integration.md) 并遵循其中的说明。
- **迁移或升级现有的 BarcodeCapture 集成**（例如“从 v6 升级到 v7”、“迁移我的 BarcodeCapture”、“将 Scandit SDK 升级到 v8”、“SDK 版本之间有哪些变更”）→ 阅读 [references/migration.md](references/migration.md) 并遵循其中的说明。

## API 使用策略

仅使用以下 Scandit 参考资料中明确记录的 API。切勿编造或猜测方法签名、参数或属性名。如果不确定某个 API 是否存在或如何调用——或者遇到编译错误——请先获取相关参考页面再回复。不要让用户自己去查文档。作答后，务必附上相关链接以便用户进一步了解。

**绝不要自行拼凑或猜测文档 URL。**当你需要某个特定类或属性的 API 页面时：
1. 首先检查你已获取的页面是否包含指向该页面的直接超链接——主题页面通常会直接链接到相关的 API 符号。发起抓取请求时务必同时要求提取链接与正文。
2. 如果未找到直接链接，请获取 API 索引页（见下表中的**完整 API 参考**），从中提取实际链接后再访问。

URL 结构可能会有所不同（例如包含 `api/ui/` 子目录），盲目猜测会导致 404 错误。

## 许可证密钥

扫描功能需要 Scandit 许可证密钥。本技能对应的许可证产品为 `sdk`，许可证平台为 `webassembly`。

请按以下顺序处理——绝不要因为 MCP 而阻塞用户：

1. **已连接 Scandit MCP 服务器**——调用 `ensure_scanner_setup`，传入产品 `sdk`、平台 `webassembly`、`app_identifier`（应用的 bundle id 或 application id；Web 应用则填生产域名，切勿填 `localhost`）以及 `env_var` 为 `SCANDIT_LICENSE_KEY`。不要执行它返回的命令。然后用该结果或 `list_license_keys` 中的密钥 ID 调用 `get_license_key`；如果 `list_license_keys` 显示该密钥不是试用密钥，请先征求用户同意再获取。聊天中最多只显示脱敏后的预览，绝不要输出完整密钥。
2. **尚未连接**——仅提醒用户一次，告知他们可以在其 MCP 客户端中连接远程 Scandit MCP 服务器 `https://ssl.scandit.com/mcp`，然后从第 1 步继续。不要自行修改 MCP 客户端配置。

   由于认证基于浏览器，因此**不支持无头环境或 CI 环境**。该服务器仅签发**试用**密钥，绝不会创建、吊销或修改生产许可证。
3. **用户拒绝或没有 MCP 客户端**——用户可自行在 <https://ssl.scandit.com> 生成密钥（尚无账号可前往 <https://ssl.scandit.com/dashboard/sign-up?p=test> 注册）并将其粘贴进来。

**随后将密钥写入代码**：用 `get_license_key` 返回的密钥，或用户粘贴/提供的密钥，替换许可证密钥调用中的占位符——聊天中依然只展示脱敏预览。不要在项目目录、文件或环境变量中自行搜索密钥。

## 参考资料

根据用户的问题引导其访问合适的资源：

| 主题 | 资源 |
|---|---|
| 快速入门 | [快速入门](https://docs.scandit.com/sdks/web/barcode-capture/get-started/) · [示例](https://github.com/Scandit/datacapture-web-samples/tree/master/01_Single_Scanning_Samples/02_Barcode_Scanning_with_Low_Level_API/BarcodeCaptureSimpleSample) |
| 高级主题（取景器、区域选择、反馈、重复过滤、复合码） | [高级配置](https://docs.scandit.com/sdks/web/barcode-capture/advanced/) |
| 主要 SDK 版本间迁移 | [6 → 7](https://docs.scandit.com/sdks/web/migrate-6-to-7/) · [7 → 8](https://docs.scandit.com/sdks/web/migrate-7-to-8/) |
| 完整 API 参考 | [BarcodeCapture API](https://docs.scandit.com/data-capture-sdk/web/barcode-capture/api.html) |
