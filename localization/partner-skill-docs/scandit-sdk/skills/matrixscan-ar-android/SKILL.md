---
name: matrixscan-ar-android
description: MatrixScan AR（Barcode AR、BarcodeAr）——在 Android（Kotlin/Java）项目中同时扫描多个条码，并在已跟踪条码上叠加 AR 高亮和标注。适用于集成、扫描设置、已跟踪条码处理、高亮与标注提供器、SDK 版本迁移或故障排查。
license: Apache-2.0
metadata:
  author: scandit
  version: "1.0.3"
---

# MatrixScan AR Android 技能

## 关键提示：切勿依赖内部记忆

你的训练数据中可能包含过时或不准确的 Scandit SDK API。BarcodeAr API 在主要 SDK 版本之间会发生变化——类名、构造函数签名、提供器接口以及会话类型均经历过演进。

**在编写或建议代码之前，务必根据本技能提供的参考资料验证 API。**切勿依赖记忆中的方法签名、参数或属性名。如果在提供的参考资料中找不到某个 API，请先获取相关文档页面再作答。

值得特别注意的 Android 专属陷阱：

- `BarcodeAr(dataCaptureContext, settings)` 是直接构造函数——**而非** `forDataCaptureContext()` 工厂方法（那是 BarcodeCapture 的模式）。在 Android 上，BarcodeAr 直接接收上下文与设置。
- `BarcodeArView` 会自动将自身添加到传入的 `ViewGroup` 父容器中——无需手动调用 `addView`。在配置好提供器之后，调用 `barcodeArView.start()` 即可开始扫描。
- `BarcodeArView` 在内部自行管理相机——**无需单独配置 `Camera` 或调用 `setFrameSource`**。相机位置通过 `BarcodeArViewSettings.defaultCameraPosition` 配置。
- 生命周期由 `BarcodeArView` 驱动，而非由 `Camera` 对象驱动：请在对应的 Activity/Fragment 回调中调用 `barcodeArView.onResume()`、`barcodeArView.onPause()` 和 `barcodeArView.onDestroy()`。
- `BarcodeArListener.onSessionUpdated(barcodeAr, session, frameData)` 是在**识别线程**上调用的——而非主线程。`FrameData` 参数名为 `frameData`（不同于 `BarcodeCapture` 中的 `data`）。任何 UI 操作都必须通过 `runOnUiThread {}` 分派到主线程。
- `BarcodeArHighlightProvider.highlightForBarcode` 和 `BarcodeArAnnotationProvider.annotationForBarcode` 在**主线程**上被调用。它们的结果通过回调交付——调用 `callback.onData(highlight)` 或 `callback.onData(annotation)`（传 `null` 可隐藏该元素）。高亮与标注构造函数均将 `Context` 作为第一个参数（例如 `BarcodeArRectangleHighlight(context, barcode)`）。
- Android 码制名称使用下划线：`Symbology.EAN13_UPCA`、`Symbology.CODE39`——而非驼峰命名。
- `BarcodeArSettings` 中默认禁用所有码制。仅启用应用所需的码制有助于提升跟踪性能。
- 开始扫描前必须在运行时请求 `CAMERA` 权限；仅在清单文件中声明是不够的。
- `BarcodeArFeedback` 位于 `com.scandit.datacapture.barcode.ar.feedback`——**而非** `ar.capture`。导入语句：`import com.scandit.datacapture.barcode.ar.feedback.BarcodeArFeedback`。
- `BarcodeArInfoAnnotationBodyComponent` 位于 `com.scandit.datacapture.barcode.ar.ui.annotations.info`——**而非** `ar.ui.annotations`。导入语句：`import com.scandit.datacapture.barcode.ar.ui.annotations.info.BarcodeArInfoAnnotationBodyComponent`。同一个 `info` 子包中还包含 `BarcodeArInfoAnnotationHeader`、`BarcodeArInfoAnnotationFooter`、`BarcodeArInfoAnnotationWidthPreset` 和 `BarcodeArInfoAnnotationAnchor`。

## 意图路由

根据用户请求，在回复前加载对应的参考文件：

- **从零集成 BarcodeAr**（例如“把 MatrixScan AR 集成到我的应用”、“配置条码 AR 扫描”、“如何在 Android 中使用 BarcodeAr”、“如何在已跟踪条码上显示高亮”、“如何展示信息标注”）→ 阅读 [references/integration.md](references/integration.md) 并遵循其中的说明。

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

根据用户的问题引导其访问合适的资源：

| 主题 | 资源 |
|---|---|
| 快速入门 | [快速入门](https://docs.scandit.com/sdks/android/matrixscan-ar/get-started/) · [示例](https://github.com/Scandit/datacapture-android-samples/tree/master/03_Advanced_Batch_Scanning_Samples/01_Batch_Scanning_and_AR_Info_Lookup) |
| 高级主题（自定义高亮、标注、点击交互、通知、过滤器） | [高级配置](https://docs.scandit.com/sdks/android/matrixscan-ar/advanced/) |
| 完整 API 参考 | [BarcodeAr API](https://docs.scandit.com/data-capture-sdk/android/barcode-capture/api.html) |
