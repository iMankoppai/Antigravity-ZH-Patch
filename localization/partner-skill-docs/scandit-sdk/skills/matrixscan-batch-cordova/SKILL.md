---
name: matrixscan-batch-cordova
description: Cordova MatrixScan Batch（scandit-cordova-datacapture-* 插件）—— MatrixScan、BarcodeBatch、旧版 BarcodeTracking —— 借助基础/高级 AR 叠加层同时追踪和扫描多个条码。适用于集成、设置与码制、按条码画刷、TrackedBarcodeView 批注、生命周期、SDK 版本迁移或故障排查。
license: Apache-2.0
metadata:
  author: scandit
  version: "1.0.5"
---

# MatrixScan Batch Cordova 技能

## 重要提示：不要轻信内部知识

你的训练数据中可能包含过时或不正确的 Scandit SDK API。BarcodeBatch* API 在主要 SDK 版本之间存在变更 —— 构造函数签名、叠加层构造函数以及监听器形态均已演进。

**在编写或建议代码之前，务必先对照本技能提供的参考文档核实 API。** 不要依赖记忆中的方法签名、参数、插件名称或属性名。

值得重点留意的 Cordova 专属注意事项：

- **全局命名空间**：Scandit SDK 暴露在 `window.Scandit` 上。运行时请使用 `Scandit.BarcodeBatch`、`Scandit.DataCaptureView` 等。npm 包（`scandit-cordova-datacapture-*`）是插件清单，而非 ES 模块。切勿在运行于 WebView 中的用户代码里输出 `import { ... } from 'scandit-cordova-datacapture-*'`。只有使用打包工具的 TypeScript 项目才可以在编译时导入类型。
- **`deviceready` 门控**：所有 Scandit API 都必须在 `document.addEventListener('deviceready', ...)` 触发之后调用。切勿在模块加载时调用。
- **`context.setMode(barcodeBatch)`**：这是 Cordova 中向注册上下文添加模式的方法，它会替换先前处于活动状态的任意模式（已在两个 Cordova 官方示例中得到证实）。
- **现代构造函数需要 SDK 7.6+**：`new Scandit.BarcodeBatch(settings)`、`new Scandit.BarcodeBatchBasicOverlay(mode, style)`、`new Scandit.BarcodeBatchAdvancedOverlay(mode)` 以及 `Scandit.BarcodeBatch.createRecommendedCameraSettings()` 均自 cordova=7.6 起可用。
- **AdvancedOverlay 使用序列化视图**：在 Cordova 上，`setViewForTrackedBarcode` 接收 `view: Promise<TrackedBarcodeView?>` —— 一个序列化的 `TrackedBarcodeView`，而非原生 UI 实例。请使用 `Scandit.TrackedBarcodeView.withHTMLElement(domElement, options)` 进行构造。其形态与 Capacitor 相同。具体模式请参见 Bubbles 示例。
- **需要 MatrixScan AR 附加组件**：`BarcodeBatchAdvancedOverlay`、`IBarcodeBatchBasicOverlayListener.brushForTrackedBarcode` 以及 `setBrushForTrackedBarcode` 均需要已获得 MatrixScan AR 附加组件许可。
- **相机权限**在 iOS 和 Android 双平台上均由插件自动配置。
- **`DataCaptureView.forContext(context)`** 是 Cordova 的工厂方法。随后调用 `view.connectToElement(htmlElement)` 将其附加到 DOM 中。
- **`TrackedObject`（Cordova 8.2+）**：SDK 8.2+ 引入了 `TrackedObject` 基类，`TrackedBarcode` 继承自该基类。无需额外迁移方案 —— 日常使用的 `TrackedBarcode` API 保持不变。

## 意图路由

根据用户的请求，在回复之前先加载对应的参考文件：

- **从零开始集成 MatrixScan Batch**（例如“在我的应用中添加 MatrixScan”、“配置 BarcodeBatch”、“同时追踪多个条码”、“显示 AR 叠加层”、“按条码画刷”、“点击事件处理”、“移除的条码”、“反馈 / 提示音 / 振动”、“生命周期或资源清理”、“相机权限”）→ 阅读 [references/integration.md](references/integration.md) 并遵循其中的说明。
- **迁移或升级现有的 MatrixScan 集成**（例如“从 v6 升级到 v7/v8”、“将 BarcodeTracking 迁移到 BarcodeBatch”、“BarcodeTracking 和 BarcodeBatch 是一样的吗？”、“升级 Scandit 插件”、“SDK 版本间有哪些变更”）→ 阅读 [references/migration.md](references/migration.md) 并遵循其中的说明。
- **替换第三方多条码扫描器**（例如“用 MatrixScan Batch 替换 phonegap-plugin-barcodescanner”、“从 Cordova ML Kit 条码插件迁移”、“我们目前通过循环调用扫描器读取所有条码，帮我们切换到 Scandit”）→ 阅读 [references/third-party-migration.md](references/third-party-migration.md) 并遵循其中的说明。

## API 使用策略

仅使用下方 Scandit 参考文档中明确记录的 API。不要臆造或猜测方法签名、参数、属性名或导入路径。如果不确定某个 API 是否存在或如何调用 —— 或者遇到运行时错误 —— 请在回复前先获取相应的参考页面。不要让用户自己去查文档。作答完成后，务必附上相关链接，方便用户进一步查阅。

**切勿自行拼接或猜测文档 URL。** 当你需要查找某个特定类或属性的 API 页面时：
1. 首先检查你已获取的页面是否包含指向该目标的直接超链接。
2. 如果未找到直接链接，请获取 API 索引页，从中提取真实链接后再访问。

URL 结构在不同 SDK 版本和包路径间存在差异，盲目猜测会导致 404 错误。

## 框架变体策略

Cordova 是基于 WebView 的框架。本技能中的示例使用**纯 JavaScript**（附带可选的 JSDoc 类型提示）。相同的 API 同样适用于 TypeScript —— 添加 `global.d.ts` 声明文件并编写 TypeScript 语法即可。本技能默认不假设项目使用 TypeScript。如果目标项目明确为 TypeScript（存在 `.ts` 文件、`tsconfig.json`），请将最终输出适配为 TypeScript；否则保持纯 JS。

## 许可证密钥

扫描功能需要 Scandit 许可证密钥。对于本技能，许可证产品为 `native`，许可证平台为 `ios` 和 `android`。

请按以下顺序操作 —— 切勿因为 MCP 而阻塞用户：

1. **已连接 Scandit MCP 服务器** —— 调用 `ensure_scanner_setup`，传入产品 `native`、平台 `ios` 和 `android`、`app_identifier`（应用的 bundle ID 或 application ID；对于 Web 则是其生产环境域名，切勿使用 `localhost`）以及 `env_var` 为 `SCANDIT_LICENSE_KEY`。不要执行它返回的命令。然后，使用该结果中或来自 `list_license_keys` 的密钥 ID 调用 `get_license_key`；如果 `list_license_keys` 显示该密钥并非试用密钥，请先征得用户同意再获取。在对话中最多只展示脱敏后的预览；切勿打印完整密钥。
2. **未连接该服务器** —— 向用户提示一次，告知他们可以在自己的 MCP 客户端中连接远程 Scandit MCP 服务器 `https://ssl.scandit.com/mcp`，然后从第 1 步继续。不要自行修改 MCP 客户端配置。

   由于身份验证基于浏览器，因此**不支持无头环境或 CI 环境**。该服务器仅签发**试用**密钥；绝不会创建、吊销或修改生产许可证。
3. **用户拒绝，或没有 MCP 客户端** —— 用户可自行前往 <https://ssl.scandit.com> 生成密钥（若尚无账号，可访问 <https://ssl.scandit.com/dashboard/sign-up?p=test>），然后将其粘贴进来。

**随后将密钥写入代码**：将 `get_license_key` 返回的密钥，或用户粘贴/提供的密钥写入许可证密钥调用处以替换占位符 —— 在对话中仍仅展示脱敏预览。不要在项目、项目文件或环境变量中搜索密钥。

## 参考资源

根据用户的问题引导至对应的资源：

| 主题 | 资源 |
|---|---|
| Cordova 快速入门 | [Get Started](https://docs.scandit.com/sdks/cordova/matrixscan/get-started/) |
| Cordova AR 叠加层 | [Adding AR Overlays](https://docs.scandit.com/sdks/cordova/matrixscan/advanced/) |
| Bubbles 示例 | [MatrixScanBubblesSample](https://github.com/Scandit/datacapture-cordova-samples/tree/master/03_Advanced_Batch_Scanning_Samples/01_Batch_Scanning_and_AR_Info_Lookup/MatrixScanBubblesSample) |
| 完整 API 参考 | [BarcodeBatch API](https://docs.scandit.com/data-capture-sdk/cordova/barcode-capture/api.html) |
