---
name: barcode-capture-android
description: 原生 Android（Kotlin/Java）项目中的 Scandit Barcode Capture（`BarcodeCapture`）——底层、完全可控的单条码扫描模式（BarcodeCapture + DataCaptureView + 叠加层），不包含预构建的 SparkScan UI。适用于集成、码制与扫描设置、结果处理、叠加层自定义、SDK 版本迁移（v6→v7→v8）、替换第三方扫描器（ZXing、ML Kit）或故障排查。
license: Apache-2.0
metadata:
  author: scandit
  version: "1.0.4"
---

# BarcodeCapture Android 技能

## 关键提示：切勿依赖内部记忆

你的训练数据中可能包含过时或不准确的 Scandit SDK API。BarcodeCapture API 在主要 SDK 版本之间变化显著——属性可能会被重命名、移除或重构。

**在编写或建议代码之前，务必根据本技能提供的参考资料验证 API。**切勿依赖记忆中的方法签名、参数或属性名。如果在提供的参考资料中找不到某个 API，请先获取相关文档页面再作答。

值得特别注意的 Android 专属陷阱：
- `Camera.getDefaultCamera(BarcodeCapture.createRecommendedCameraSettings())` 会将推荐的相机设置直接传入 `getDefaultCamera()` 调用中，无需再单独调用 `applySettings`。
- `codeDuplicateFilter` 的类型是 `TimeInterval`，而**不是** `Int` 或 `Double`。请使用 `TimeInterval.millis(500)`（导入 `com.scandit.datacapture.core.time.TimeInterval`）。写成 `codeDuplicateFilter = 0.5` 或 `codeDuplicateFilter = 500` 会导致类型错误。
- Android 上的监听器回调是 `onBarcodeScanned(barcodeCapture, session, data)`，而不是 `didScan`（那是 Flutter/iOS 的命名）。你还必须实现 `onSessionUpdated`、`onObservationStarted` 和 `onObservationStopped`。`FrameData` 参数名为 `data`，而非 `frameData`。
- `onBarcodeScanned` 是在后台线程上调用的。任何 UI 更新都必须通过 `runOnUiThread {}` 分派到主线程执行。
- 在 `onBarcodeScanned` 开头、执行任何处理之前先调用 `barcodeCapture.isEnabled = false`，以防重复扫描或竞态扫描。当应用准备好继续扫描时，再通过 `barcodeCapture.isEnabled = true` 重新启用。
- Android 的码制名称使用下划线：`Symbology.EAN13_UPCA`、`Symbology.CODE39`、`Symbology.INTERLEAVED_TWO_OF_FIVE`，而非驼峰命名。
- 在 `onPause()` 中关闭相机，并在 `onResume()` 中重新启用。应用处于后台时，相机不得保持开启状态。
- 首次扫描前必须在运行时请求 `CAMERA` 权限；仅在清单文件中声明是不够的。
- `DataCaptureView.newInstance(this, dataCaptureContext)` 用于创建相机预览组件。在 Activity 中将其传给 `setContentView(dataCaptureView)`；在 Fragment 中则以编程方式将其添加到视图层级中。

## 意图路由

根据用户请求，在回复前加载对应的参考文件：

- **从零集成 BarcodeCapture、配置设置、自定义反馈、添加取景器、处理扫描结果或在扫描后执行异步操作**（例如“把 BarcodeCapture 集成到我的应用”、“配置条码扫描”、“如何在 Android 中使用 BarcodeCapture”、“过滤重复扫描”、“关闭提示音”、“添加取景器”、“查询条码时暂停扫描”）→ 阅读 [references/integration.md](references/integration.md) 并遵循其中的说明。
- **迁移或升级现有的 BarcodeCapture 集成**（例如“从 v6 升级到 v7”、“迁移我的 BarcodeCapture”、“将 Scandit SDK 升级到 v8”、“SDK 版本之间有哪些变更”）→ 阅读 [references/migration.md](references/migration.md) 并遵循其中的说明。
- **使用 BarcodeCapture 替换第三方条码扫描器**（例如“用 BarcodeCapture 替换我的 ZXing 扫描器”、“从 ML Kit 条码扫描迁移到 Scandit”、“从 [library] 切换到 BarcodeCapture”）→ 阅读 [references/third-party-migration.md](references/third-party-migration.md) 并遵循其中的说明。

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
| 快速入门 | [快速入门](https://docs.scandit.com/sdks/android/barcode-capture/get-started/) · [示例](https://github.com/Scandit/datacapture-android-samples/tree/master/01_Single_Scanning_Samples/02_Barcode_Scanning_with_Low_Level_API/BarcodeCaptureSimpleSample) |
| 高级主题（自定义反馈、取景器、区域选择、扫描意图、复合码） | [高级配置](https://docs.scandit.com/sdks/android/barcode-capture/advanced/) |
| 主要 SDK 版本间迁移 | [6 → 7](https://docs.scandit.com/sdks/android/migrate-6-to-7/) · [7 → 8](https://docs.scandit.com/sdks/android/migrate-7-to-8/) |
| 完整 API 参考 | [BarcodeCapture API](https://docs.scandit.com/data-capture-sdk/android/barcode-capture/api.html) |
