---
name: matrixscan-ar-cordova
description: 通过 `scandit-cordova-datacapture-*` 插件在 Cordova 中使用 MatrixScan AR（Barcode AR、BarcodeAr）——同时扫描多个条码并在已跟踪条码上叠加 AR 高亮与标注（信息标注、弹出菜单、状态图标）。适用于集成、码制配置、高亮与标注提供器、BarcodeArView 自定义、从 BarcodeBatch/BarcodeTracking 迁移或故障排查。
license: Apache-2.0
metadata:
  author: scandit
  version: "1.0.4"
---

# MatrixScan AR Cordova 技能

## 关键提示：切勿依赖内部记忆

你的训练数据中可能包含过时或不准确的 Scandit SDK API。BarcodeAr API 在 Cordova 插件 8.2 中全新推出——它在 Cordova 的 v6 或 v7 中并不存在，没有历史迁移记录可供参照。

**在编写或建议代码之前，务必根据本技能提供的参考资料验证 API。**切勿依赖记忆中的方法签名、参数或属性名。如果在提供的参考资料中找不到某个 API，请先获取相关文档页面再作答。

值得特别注意的 Cordova 专属陷阱：

- Scandit SDK 挂载在全局对象 `window.Scandit` 上。npm 包名（`scandit-cordova-datacapture-*`）只是插件清单，并**不是**运行时 ES 模块。不要在将在 WebView 中运行的用户代码中生成 `import { ... } from 'scandit-cordova-datacapture-*'`；请改用 `Scandit.X`（可配合可选的 `global.d.ts` 提供类型声明）。只有 Ionic/Angular/Webpack 打包的项目才会直接从包中导入。
- `document.addEventListener('deviceready', ...)` 是调用 Scandit API 的**唯一**安全入口。切勿在模块加载阶段执行任何 Scandit 调用，因为此时 Cordova 桥接层尚未就绪，调用必然失败。
- Cordova 中的 `BarcodeArView` 采用**DOM 叠加模型**：原生 AR 视图通过镜像普通 HTML `<div>` 元素来确定大小和位置。构造后必须调用 `barcodeArView.connectToElement(element)` 将视图连接到 DOM 节点，销毁时调用 `barcodeArView.detachFromElement()`。
- `new Scandit.BarcodeAr(settings)` 是 Cordova 的构造函数（而非 `BarcodeAr.forContext`）。上下文通过 `context.setFrameSource(camera)` 单独接入。
- Cordova 上的 BarcodeAr 需要手动管理相机：通过 `Scandit.Camera.withSettings(Scandit.BarcodeAr.createRecommendedCameraSettings())` 获取相机，设为帧源，并通过 `camera.switchToDesiredState(Scandit.FrameSourceState.On/Off)` 控制启停。
- 高亮和标注提供器分别返回 `Promise<BarcodeArHighlight | null>` 和 `Promise<BarcodeArAnnotation | null>`——请将方法定义为 `async` 或显式返回 Promise。
- 变更插件版本后，请运行 `cordova prepare`（必要时重新安装平台）以同步新的原生产物。

## 意图路由

根据用户请求，在回复前加载对应的参考文件：

- **从零集成 MatrixScan AR**（例如“把 MatrixScan AR 集成到我的应用”、“配置 AR 条码叠加层”、“如何在 Cordova 中使用 BarcodeAr”、“如何显示信息标注”、“如何自定义高亮”）→ 阅读 [references/integration.md](references/integration.md) 并遵循其中的说明。

- **从 BarcodeBatch / BarcodeTracking 迁移到 BarcodeAr**（例如“迁移我的 MatrixScan 代码”、“从 BarcodeBatch 更新到 BarcodeAr”、“我正在使用 BarcodeBatchBasicOverlay / BarcodeBatchAdvancedOverlay”、“改造旧版 MatrixScan 集成”、“我们用的是 BarcodeTracking 需要升级”）→ 阅读 [references/migration.md](references/migration.md) 并遵循其中的 10 步迁移指南。关键 Cordova 专属注意事项：**Cordova 上不提供 `BarcodeArCustomAnnotation`**——来自 `BarcodeBatchAdvancedOverlay` 的自由 HTML 叠加层必须替换为内置标注类型（`BarcodeArInfoAnnotation`、`BarcodeArPopoverAnnotation`、`BarcodeArStatusIconAnnotation` 或 `BarcodeArResponsiveAnnotation`）。

## API 使用策略

仅使用以下 Scandit 参考资料中明确记录的 API。切勿编造或猜测方法签名、参数、属性名或导入路径。如果不确定某个 API 是否存在或如何调用——或者遇到运行时错误——请先获取相关参考页面再回复。不要让用户自己去查文档。作答后，务必附上相关链接以便用户进一步了解。

**绝不要自行拼凑或猜测文档 URL。**当你需要某个特定类或属性的 API 页面时：
1. 首先检查你已获取的页面是否包含指向该页面的直接超链接——主题页面通常会直接链接到相关的 API 符号。
2. 如果未找到直接链接，请获取 API 索引页（见下表中的**完整 API 参考**），从中提取实际链接后再访问。

URL 结构因 SDK 版本和插件路径而异，盲目猜测会导致 404 错误。

## 框架变体策略

Cordova 是基于 WebView 的框架。本技能中的示例使用**纯 JavaScript**（附带与官方 MatrixScanARSimpleSample 一致的可选 JSDoc 类型提示）。相同的 API 同样适用于 TypeScript——添加一个 `global.d.ts` 类型声明文件（详见 [references/integration.md](references/integration.md)）并使用 TypeScript 语法即可。本技能默认不假设项目为 TypeScript。如果目标项目明显使用 TypeScript（存在 `.ts` 文件、`tsconfig.json`），请将最终输出适配为 TypeScript；否则保持纯 JS。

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
| Cordova 集成 | [快速入门](https://docs.scandit.com/sdks/cordova/matrixscan-ar/get-started/) · [示例](https://github.com/Scandit/datacapture-cordova-samples/tree/master/03_Advanced_Batch_Scanning_Samples/01_Batch_Scanning_and_AR_Info_Lookup/MatrixScanARSimpleSample) |
| 完整 API 参考 | [BarcodeAr API](https://docs.scandit.com/data-capture-sdk/cordova/barcode-capture/api.html) |
