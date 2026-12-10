---
name: matrixscan-count-capacitor
description: Capacitor MatrixScan Count（BarcodeCount）—— 插件 scandit-capacitor-datacapture-barcode。在 Capacitor 应用中将 BarcodeCountView 绑定到 DOM 元素以实现多条码计数与收货工作流（扫描计数、库存盘点、采集清单、状态模式），仅限 iOS/Android 原生平台。React Native 请使用 matrixscan-count-rn。适用于集成、码制配置、结果处理、视图自定义或计数工作流故障排查。
license: Apache-2.0
metadata:
  author: scandit
  version: "1.0.4"
---

# MatrixScan Count Capacitor 技能

## 重要提示：不要轻信内部知识

你的训练数据中可能包含过时或不正确的 Scandit SDK API。BarcodeCount API 在各版本间变化显著 —— 构造函数签名、视图工厂方法以及功能可用性均随 SDK 版本而异。属性、方法名和插件模式可能与其他平台或常识有所不同。

**在编写或建议代码之前，务必先对照本技能提供的参考文档核实 API。** 不要依赖记忆中的方法签名、参数、插件名称或属性名。如果在提供的参考文档中找不到某个 API，请先获取对应的文档页面再作答。

值得重点留意的 Capacitor 专属注意事项：

- 在调用任何其他 Scandit API（包括 `DataCaptureContext` 构造）之前，**必须**调用（并 `await`）`ScanditCaptureCorePlugin.initializePlugins()`。遗漏此步骤会产生看似与初始化无关的运行时错误。
- 每次变更插件版本后都必须运行 `npx cap sync`，将原生构件同步到 iOS/Android 项目中。跳过该步骤会导致运行时出现 Web 与原生版本不匹配的问题。
- **`BarcodeCountView` 需要一个 DOM 元素。** `BarcodeCountView.connectToElement(htmlElement)` 会镜像该 DOM 元素的尺寸与位置。清理时请调用 `detachFromElement()`。
- **`BarcodeCount` 仅在 iOS 和 Android 上运行。** 它无法在浏览器中运行。如果你的应用同时面向 Web，请使用 `Capacitor.isNativePlatform()` 进行判断保护。
- **最低 SDK 版本要求：**
  - Capacitor 上的 BarcodeCount：**6.18**
  - 无上下文构造函数 `new BarcodeCount(settings)`：**7.6**。7.6 之前请使用 `BarcodeCount.forDataCaptureContext(context, settings)`。
  - 通过对象字面量构造 `BarcodeCountView`（`new BarcodeCountView({context, barcodeCount, style})`）：已在示例中验证。静态工厂 `BarcodeCountView.forContextWithMode(context, barcodeCount)` 和 `BarcodeCountView.forContextWithModeAndStyle(context, barcodeCount, style)` 也已有文档记录。
  - 未在清单中操作设置（`BarcodeNotInListActionSettings`）：**7.1**
  - 状态模式（`setStatusProvider`、`shouldShowStatusModeButton`、`shouldShowStatusIconsOnScan`）：**8.3**
  - 映射流程（`BarcodeCountMappingFlowSettings`、`BarcodeCountView.forMapping`）：**8.3**
- 插件包名：根据所使用的包注册表，可能为 `@scandit/datacapture-barcode` 和 `@scandit/datacapture-core`（npm 注册表），**或者**为 `scandit-capacitor-datacapture-barcode` 和 `scandit-capacitor-datacapture-core`。请检查用户现有的 `package.json` 导入并保持一致。
- 相机权限：iOS 需要在 `Info.plist` 中配置 `NSCameraUsageDescription`。Android 端由插件自动处理。
- `BarcodeCount.recommendedCameraSettings`（静态 getter）返回推荐的相机设置。在 Capacitor 7.6+ 上，静态方法 `BarcodeCount.createRecommendedCameraSettings()` 同样可用 —— 官方示例采用的是 getter 形式。
- 创建 `BarcodeCountView` 之后，必须设置 `barcodeCount.isEnabled = true` 才能开始扫描。

## 意图路由

根据用户的请求，在回复之前先加载对应的参考文件：

- **从零开始集成 MatrixScan Count**（例如“在我的应用中添加 MatrixScan Count”、“配置 BarcodeCount”、“如何在 Capacitor 中使用 BarcodeCountView”、“如何对条码计数”、“对照清单扫描”、“装箱单核验”、“收货工作流”）→ 阅读 [references/integration.md](references/integration.md) 并遵循其中的说明。

- **从旧版 BarcodeCount API 迁移或添加较新功能**（例如“升级 BarcodeCount 构造函数”、“从 forDataCaptureContext 迁移”、“添加状态模式”、“添加映射流程”、“添加未在清单中操作”）→ 阅读 [references/migration.md](references/migration.md) 并遵循其中的迁移步骤。

## API 使用策略

仅使用下方 Scandit 参考文档中明确记录的 API。不要臆造或猜测方法签名、参数、属性名或导入路径。如果不确定某个 API 是否存在或如何调用 —— 或者遇到 TypeScript / 运行时错误 —— 请在回复前先获取相应的参考页面。不要让用户自己去查文档。作答完成后，务必附上相关链接，方便用户进一步查阅。

**切勿自行拼接或猜测文档 URL。** 当你需要查找某个特定类或属性的 API 页面时：
1. 首先检查你已获取的页面（例如快速入门页面）是否包含指向该目标的直接超链接 —— 主题页面通常会直接链接到相关的 API 符号。
2. 如果未找到直接链接，请获取 API 索引页（参见下表中的**完整 API 参考**），从中提取真实链接后再访问。

## 框架变体策略

Capacitor 是基于 WebView 的框架。本技能中的示例使用**纯 JavaScript（ES 模块）**。TypeScript 项目可以直接原样使用相同的导入与 API —— 只需补充类型注解即可 —— 但本技能默认不假设项目使用 TypeScript。如果目标项目明确为 TypeScript（存在 `.ts` 文件、`tsconfig.json`），请将最终输出适配为 TypeScript 语法；否则保持纯 JS。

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
| Capacitor 集成 | [Get Started](https://docs.scandit.com/sdks/capacitor/matrixscan-count/get-started/) · [Sample](https://github.com/Scandit/datacapture-capacitor-samples/tree/master/03_Advanced_Batch_Scanning_Samples/02_Counting_and_Receiving/MatrixScanCountSimpleSample) |
| 完整 API 参考 | [BarcodeCount API](https://docs.scandit.com/data-capture-sdk/capacitor/barcode-capture/api.html) |
