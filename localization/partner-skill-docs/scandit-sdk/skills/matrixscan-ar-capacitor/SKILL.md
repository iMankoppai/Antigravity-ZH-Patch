---
name: matrixscan-ar-capacitor
description: Capacitor MatrixScan AR（Barcode AR、BarcodeAr）——在 Capacitor iOS/Android 应用（非纯 Web 同级版本）中通过挂载到 DOM 元素的 BarcodeArView 同时扫描多个条码并叠加 AR 高亮和标注。适用于集成、码制配置、高亮与标注提供器、会话处理、从 BarcodeBatch/BarcodeTracking 迁移或故障排查。
license: Apache-2.0
metadata:
  author: scandit
  version: "1.0.4"
---

# MatrixScan AR Capacitor 技能

## 关键提示：切勿依赖内部记忆

你的训练数据中可能包含过时或不准确的 Scandit SDK API。BarcodeAr API 在 Capacitor 8.2 中全新推出——此前在 Capacitor 上没有历史版本可供参照。属性、构造函数签名、提供器接口和视图挂载模式可能与其他平台或常规认知有所不同。

**在编写或建议代码之前，务必根据本技能提供的参考资料验证 API。**切勿依赖记忆中的方法签名、参数、插件名或属性名。如果在提供的参考资料中找不到某个 API，请先获取相关文档页面再作答。

值得特别注意的 Capacitor 专属陷阱：

- **必须**在调用任何其他 Scandit API（包括构造 `DataCaptureContext`）之前调用并等待 `ScanditCaptureCorePlugin.initializePlugins()`。遗漏此步骤会导致看似与初始化无关的运行时错误。
- 每次变更插件版本后都必须运行 `npx cap sync`，将原生产物同步到 iOS/Android 项目。跳过此步骤会导致运行时 Web 与原生版本不匹配。
- **`BarcodeArView` 需要一个 DOM 元素。**与 SparkScan 不同，`BarcodeArView` 并非浮动原生叠加层，而是映射某个 DOM 元素的尺寸和位置。你必须调用 `await barcodeArView.connectToElement(element)` 将其挂载到 HTML 中的 `<div id="barcode-ar-view">` 容器。
- **Capacitor 上 BarcodeAr 的最低 SDK 版本为 8.2。**该平台上没有 v6 或 v7 的历史版本可供迁移。
- `BarcodeAr` 通过 `new BarcodeAr(settings)` 构造——上下文经由 `BarcodeArView` 单独关联，而非传入模式构造函数。
- 相机通过 `BarcodeAr.createRecommendedCameraSettings()`、`Camera.withSettings(cameraSettings)` 和 `context.setFrameSource(camera)` 显式配置——运行起来之后，`BarcodeArView` 会接管相机生命周期。
- `highlightProvider` 和 `annotationProvider` 是包含异步方法的普通对象，直接作为属性设置在 `BarcodeArView` 实例上。
- iOS 需要在 `Info.plist` 中配置 `NSCameraUsageDescription`。Android 会自动处理相机权限。

## 意图路由

根据用户请求，在回复前加载对应的参考文件：

- **从零集成 MatrixScan AR**（例如“把 MatrixScan AR 集成到我的应用”、“配置 Barcode AR”、“如何在 Capacitor 中使用 BarcodeArView”、“如何显示标注”、“如何高亮条码”）→ 阅读 [references/integration.md](references/integration.md) 并遵循其中的说明。

- **从 BarcodeBatch / BarcodeTracking 迁移到 BarcodeAr**（例如“迁移我的 BarcodeBatch 代码”、“用 BarcodeAr 替换 BarcodeTracking”、“从 MatrixScan 升级到 BarcodeAr”，目标文件导入了 `BarcodeBatch`、`BarcodeBatchBasicOverlay`、`BarcodeBatchAdvancedOverlay`、`TrackedBarcodeView`，或包含传入 BarcodeBatch 实例的 `context.setMode(`）→ 阅读 [references/migration.md](references/migration.md) 并遵循其中的 10 步迁移流程。

## API 使用策略

仅使用以下 Scandit 参考资料中明确记录的 API。切勿编造或猜测方法签名、参数、属性名或导入路径。如果不确定某个 API 是否存在或如何调用——或者遇到 TypeScript / 运行时错误——请先获取相关参考页面再回复。不要让用户自己去查文档。作答后，务必附上相关链接以便用户进一步了解。

**绝不要自行拼凑或猜测文档 URL。**当你需要某个特定类或属性的 API 页面时：
1. 首先检查你已获取的页面（例如快速入门页）是否包含指向该页面的直接超链接——主题页面通常会直接链接到相关的 API 符号。发起抓取请求时务必同时要求提取链接与正文。
2. 如果未找到直接链接，请获取 API 索引页（见下表中的**完整 API 参考**），从中提取实际链接后再访问。

URL 结构因 SDK 版本和插件路径而异（例如包含 `api/ui/` 子目录），盲目猜测会导致 404 错误。

## 框架变体策略

Capacitor 是基于 WebView 的框架。本技能中的示例使用**纯 JavaScript（ES 模块）**。TypeScript 项目可以直接照搬相同的导入和 API（只需补充类型即可），但本技能默认不假设项目为 TypeScript。如果目标项目明显使用 TypeScript（存在 `.ts` 文件、`tsconfig.json`），请将最终输出适配为 TypeScript 语法；否则保持纯 JS。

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
| Capacitor 集成 | [快速入门](https://docs.scandit.com/sdks/capacitor/matrixscan-ar/get-started/) · [示例](https://github.com/Scandit/datacapture-capacitor-samples/tree/master/03_Advanced_Batch_Scanning_Samples/01_Batch_Scanning_and_AR_Info_Lookup/MatrixScanARSimpleSample) |
| 完整 API 参考 | [BarcodeAr API](https://docs.scandit.com/data-capture-sdk/capacitor/barcode-capture/api.html) |
