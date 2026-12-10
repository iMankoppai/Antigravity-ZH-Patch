---
name: matrixscan-count-cordova
description: Cordova MatrixScan Count（BarcodeCount）—— 插件 scandit-cordova-datacapture-barcode。在 Cordova 应用中通过 BarcodeCountView 实现计数与收货工作流（扫描计数、库存盘点、对照采集清单扫描、状态模式、点击取消计数）。Capacitor 请使用 matrixscan-count-capacitor。适用于集成、码制配置、视图自定义、结果处理、SDK 版本迁移或计数工作流故障排查。
license: Apache-2.0
metadata:
  author: scandit
  version: "1.0.4"
---

# MatrixScan Count Cordova 技能

## 重要提示：不要轻信内部知识

你的训练数据中可能包含过时或不正确的 Scandit SDK API。BarcodeCount Cordova API 在不同 SDK 版本间变化显著。关键里程碑如下：

- **Cordova 6.24**：BarcodeCount 首次在 Cordova 上可用。
- **Cordova 7.6**：引入无上下文构造函数 `new Scandit.BarcodeCount(settings)`；现在通过 `context.addMode(barcodeCount)` 进行接线。
- **Cordova 7.1**：`BarcodeCountNotInListActionSettings` 可用。
- **Cordova 8.3**：`BarcodeCountStatusProvider`、`shouldShowStatusModeButton`、`textForBarcodesNotInListDetectedHint`、`textForClusteringGestureHint`、`textForScreenCleanedUpHint`、`disableModeWhenCaptureListCompleted`、`ClusteringMode` 可用。
- **过滤 / 唯一码 / 附加条码 / 重置**：`BarcodeCountSettings.filterSettings`（`BarcodeFilterSettings` —— `excludedSymbologies`、`excludedCodesRegex`）、`expectsOnlyUniqueBarcodes`、`setAdditionalBarcodes` / `clearAdditionalBarcodes` 以及 `reset()` 在 Cordova 上均可用。

**在编写或建议代码之前，务必先对照本技能提供的参考文档核实 API。** 不要依赖记忆中的方法签名、参数或属性名。如果在提供的参考文档中找不到某个 API，请先获取对应的文档页面再作答。

> **来源说明**：目前没有公开的 Cordova MatrixScan Count 示例项目。本集成参考依据内部 DebugApp（`frameworks/cordova/debugapp/src/pages/BarcodeCount.tsx` 与 `frameworks/cordova/debugapp/src/hooks/modes/useBarcodeCount.ts`）以及 Cordova 插件源码（`frameworks/cordova/scandit-cordova-datacapture-barcode/www/ts/src/BarcodeCountView.ts`）编写。

## Cordova 专属注意事项

- **全局命名空间**：Scandit SDK 暴露在 `window.Scandit` 上。运行时请使用 `Scandit.BarcodeCount`、`Scandit.BarcodeCountView` 等。npm 包（`scandit-cordova-datacapture-*`）是插件清单，而非 ES 模块。切勿在运行于 WebView 中的用户代码里输出 `import { ... } from 'scandit-cordova-datacapture-*'`。只有使用 Webpack/打包工具的 TypeScript 项目才可以在编译时导入类型。
- **`deviceready` 门控**：所有 Scandit API 都必须在 `document.addEventListener('deviceready', ...)` 触发之后调用。切勿在模块加载时调用。
- **插件安装**：两个插件均为必需：
  ```bash
  cordova plugin add scandit-cordova-datacapture-core
  cordova plugin add scandit-cordova-datacapture-barcode
  ```
  任何插件变更后，请运行 `cordova prepare`。
- **不支持 Web 平台**：Cordova 上的 BarcodeCount 需要 iOS 或 Android，不支持 Web 平台。
- **`BarcodeCountView` 采用 DOM 叠加模型**：原生视图会调整尺寸与位置以镜像指定的 HTML 元素。附加 API（已对照插件源码核实）如下：
  - `barcodeCountView.connectToElement(htmlElement)` —— 同步调用，无需 `await`（内部为异步，但公开签名为 `void`）。
  - `barcodeCountView.detachFromElement()` —— 同步 `void`。在销毁清理时调用。
  - `barcodeCountView.setFrame(rect, isUnderContent)` —— 使用 `Rect` 手动定位，返回 `Promise<void>`。仅在**未**使用 `connectToElement` 时使用。
  - `barcodeCountView.show()` / `barcodeCountView.hide()` —— 返回 `Promise<void>`。仅配合 `setFrame` 使用；如果已附加了元素则调用会抛出异常。
- **构造函数模式（≥7.6）**：使用 `new Scandit.BarcodeCount(settings)` 后接 `context.addMode(barcodeCount)`。旧版 `BarcodeCount.forDataCaptureContext(context, settings)` 会自动绑定上下文；新构造函数不会。
- **相机**：使用 `Scandit.BarcodeCount.createRecommendedCameraSettings()`（≥7.6 Cordova）。通过 `Scandit.Camera.withSettings(cameraSettings)` 获取相机，通过 `context.setFrameSource(camera)` 设置帧源，并通过 `camera.switchToDesiredState(Scandit.FrameSourceState.On/Off)` 切换状态。
- **许可证占位符**：务必使用精确字符串 `'-- ENTER YOUR SCANDIT LICENSE KEY HERE --'`。

## 意图路由

根据用户的请求，在回复之前先加载对应的参考文件：

- **从零开始集成 MatrixScan Count**（例如“在我的应用中添加 MatrixScan Count”、“在 Cordova 中配置 BarcodeCount”、“如何扫描商品清单”、“如何显示计数视图”、“如何自定义工具栏或提示语”、“如何使用点击取消计数”、“如何启用状态模式”）→ 阅读 [references/integration.md](references/integration.md) 并遵循其中的说明。

- **从旧版 BarcodeCount 构造函数模式迁移**（例如“从 BarcodeCount.forDataCaptureContext 迁移”、“更新为新构造函数”、“采用状态模式”、“为现有代码添加未在清单中操作设置”）→ 阅读 [references/migration.md](references/migration.md) 并遵循其中的迁移指南。

## API 使用策略

仅使用下方 Scandit 参考文档中明确记录的 API。不要臆造或猜测方法签名、参数、属性名或导入路径。如果不确定某个 API 是否存在或如何调用 —— 或者遇到运行时错误 —— 请在回复前先获取相应的参考页面。不要让用户自己去查文档。作答完成后，务必附上相关链接，方便用户进一步查阅。

**切勿自行拼接或猜测文档 URL。** 当你需要查找某个特定类或属性的 API 页面时：
1. 首先检查你已获取的页面是否包含指向该目标的直接超链接。
2. 如果未找到直接链接，请获取 API 索引页，从中提取真实链接后再访问。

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
| Cordova 集成 | [Get Started](https://docs.scandit.com/sdks/cordova/matrixscan-count/get-started/) |
| 完整 API 参考 | [BarcodeCount API](https://docs.scandit.com/data-capture-sdk/cordova/barcode-capture/api.html) |
