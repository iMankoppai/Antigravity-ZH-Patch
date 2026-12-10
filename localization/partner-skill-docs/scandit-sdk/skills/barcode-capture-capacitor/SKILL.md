---
name: barcode-capture-capacitor
description: Capacitor —— 在 Capacitor（Ionic）混合应用中通过 Scandit Capacitor 插件（`ScanditCaptureCorePlugin`）使用 Scandit Barcode Capture（`BarcodeCapture`），即不含预构建 SparkScan UI 的底层、完全可控单条码扫描模式（BarcodeCapture + DataCaptureView + BarcodeCaptureOverlay），而非仅限浏览器的 Web SDK。适用于集成、码制设置、结果处理、取景器与反馈自定义、SDK 版本迁移、替换第三方扫描器（@capacitor-mlkit/barcode-scanning）或故障排查。
license: Apache-2.0
metadata:
  author: scandit
  version: "1.0.5"
---

# BarcodeCapture Capacitor 技能

## 关键提示：切勿依赖内部记忆

你的训练数据中可能包含过时或不准确的 Scandit SDK API。BarcodeCapture API 在主要 SDK 版本之间会发生变化——属性可能被重命名、移除或重构，同时 Capacitor 插件接口（导入方式、插件初始化、原生同步步骤）也一直在演进。

**在编写或建议代码之前，务必根据本技能提供的参考资料验证 API。**切勿依赖记忆中的方法签名、参数、插件名或属性名。如果在提供的参考资料中找不到某个 API，请先获取相关文档页面再作答。

值得特别注意的 Capacitor 专属陷阱：
- **必须**在调用任何其他 Scandit API（包括构造 `DataCaptureContext`）之前调用并等待 `ScanditCaptureCorePlugin.initializePlugins()`。遗漏此步骤会导致看似与初始化无关的运行时错误。
- 每次变更插件版本后都必须运行 `npx cap sync`，将原生产物同步到 iOS/Android 项目。跳过此步骤会导致运行时 Web 与原生版本不匹配。
- BarcodeCapture 会渲染到一个通过 `view.connectToElement(...)` 连接到 DOM 元素的 `DataCaptureView` 中。视图本身是原生叠加层，但由 DOM 容器决定其大小和位置。必须创建 `BarcodeCaptureOverlay` 并添加到视图中，才能可视化呈现已识别的条码。
- 相机是一个独立组件：通过 `Camera.default`（或 `Camera.withSettings(BarcodeCapture.createRecommendedCameraSettings())`）获取，经 `context.setFrameSource(camera)` 设置，再通过 `camera.switchToDesiredState(FrameSourceState.On)` 启动。
- **处理扫描结果时禁用模式**：在 Capacitor 上，`didScan` 回调会阻塞后续帧的处理。如果你在 `didScan` 中执行任何耗时工作（数据库查询、页面导航、网络请求），请先设置 `barcodeCapture.isEnabled = false`，完成工作后再重新启用。这是 Capacitor 平台上明确记录的行为特性。
- BarcodeCapture 仅在**原生平台**（iOS、Android）上渲染。如果你的应用同时面向 Capacitor 的 Web 构建目标，请使用 `Capacitor.isNativePlatform()` 对初始化代码加以保护。

## 意图路由

根据用户请求，在回复前加载对应的参考文件：

- **从零集成 BarcodeCapture**（例如“把 BarcodeCapture 集成到我的应用”、“配置条码扫描”、“如何在 Capacitor 中使用 BarcodeCapture”、“挂载叠加层”、“管理相机生命周期”）→ 阅读 [references/integration.md](references/integration.md) 并遵循其中的说明。
- **迁移或升级现有的 BarcodeCapture 集成**（例如“从 v6 升级到 v7”、“迁移我的 BarcodeCapture”、“将 Scandit 插件升级到 v8”、“SDK 版本之间有哪些变更”）→ 阅读 [references/migration.md](references/migration.md) 并遵循其中的说明。
- **替换第三方扫描器**（例如“从 @capacitor-mlkit/barcode-scanning / ML Kit 切换到 Scandit”、“用 BarcodeCapture 替换 BarcodeScanner.startScan 和 barcodesScanned”）→ 阅读 [references/third-party-migration.md](references/third-party-migration.md) 并遵循其中的说明。

## API 使用策略

仅使用以下 Scandit 参考资料中明确记录的 API。切勿编造或猜测方法签名、参数、属性名或导入路径。如果不确定某个 API 是否存在或如何调用——或者遇到 TypeScript / 运行时错误——请先获取相关参考页面再回复。不要让用户自己去查文档。作答后，务必附上相关链接以便用户进一步了解。

**绝不要自行拼凑或猜测文档 URL。**当你需要某个特定类或属性的 API 页面时：
1. 首先检查你已获取的页面（例如高级配置页）是否包含指向该页面的直接超链接——主题页面通常会直接链接到相关的 API 符号。发起抓取请求时务必同时要求提取链接与正文。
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
| Capacitor 集成 | [快速入门](https://docs.scandit.com/sdks/capacitor/barcode-capture/get-started/) · [示例](https://github.com/Scandit/datacapture-capacitor-samples) |
| 高级主题（自定义反馈、取景器、区域选择、扫描意图） | [高级配置](https://docs.scandit.com/sdks/capacitor/barcode-capture/advanced/) |
| 主要 SDK 版本间迁移 | [6 → 7](https://docs.scandit.com/sdks/capacitor/migrate-6-to-7/) · [7 → 8](https://docs.scandit.com/sdks/capacitor/migrate-7-to-8/) |
| 完整 API 参考 | [BarcodeCapture API](https://docs.scandit.com/data-capture-sdk/capacitor/barcode-capture/api.html) |
