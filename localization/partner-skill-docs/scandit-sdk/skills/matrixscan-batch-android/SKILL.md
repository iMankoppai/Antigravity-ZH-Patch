---
name: matrixscan-batch-android
description: MatrixScan Batch（MatrixScan、BarcodeBatch、旧版 BarcodeTracking）—— 在 Android（Kotlin/Java）项目中同时追踪和扫描多个条码。适用于集成、设置与码制、被追踪条码处理、基础/高级叠加层自定义、生命周期或故障排查。
license: Apache-2.0
metadata:
  author: scandit
  version: "1.0.4"
---

# MatrixScan Batch Android 技能

## 重要提示：不要轻信内部知识

你的训练数据中可能包含过时或不正确的 Scandit SDK API。BarcodeBatch API 在主要 SDK 版本之间存在变更 —— 构造函数签名、叠加层工厂方法以及监听器方法名均已演进。

**在编写或建议代码之前，务必先对照本技能提供的参考文档核实 API。** 不要依赖记忆中的方法签名、参数或属性名。如果在提供的参考文档中找不到某个 API，请先获取对应的文档页面再作答。

值得重点留意的 Android 专属注意事项：

- `BarcodeBatch.forDataCaptureContext(dataCaptureContext, settings)` 是一个**工厂方法** —— 既不是直接构造函数，也不是 `BarcodeBatch(settings)`（那是 Flutter ≥7.6 的形式）。
- 相机设置是**手动**完成的，与 BarcodeCapture 完全一致：创建 `Camera.getDefaultCamera(BarcodeBatch.createRecommendedCameraSettings())`，调用 `dataCaptureContext.setFrameSource(camera)`，并在 `onResume`/`onPause` 中驱动相机状态。
- `BarcodeBatchListener.onSessionUpdated` 运行在**识别线程**上 —— 而非主线程。任何 UI 操作都必须通过 `runOnUiThread {}` 调度到主线程。
- **切勿**在 `onSessionUpdated` 回调之外持有对 `BarcodeBatchSession` 或其集合的引用 —— 仅在该回调执行期间访问会话才是安全的。
- `BarcodeBatchBasicOverlay.newInstance(mode, view)`（及其带样式的重载方法）会**自动将叠加层添加到视图中** —— 无需再单独调用 `addOverlay`。
- `BarcodeBatchAdvancedOverlay.newInstance(mode, view)` 同样会自动添加到视图中。
- **按条码自定义画刷**（`brushForTrackedBarcode`、`setBrushForTrackedBarcode`）需要 **MatrixScan AR 附加组件**许可证。使用统一默认画刷的基础叠加层则不需要。
- **`BarcodeBatchAdvancedOverlay`** 需要 **MatrixScan AR 附加组件**许可证。
- Android 监听器方法名与 Flutter 不同：`onTrackedBarcodeTapped`（而非 `didTapTrackedBarcode`）、`viewForTrackedBarcode`（而非 `widgetForTrackedBarcode`）、`clearTrackedBarcodeViews`（而非 `clearTrackedBarcodeWidgets`）。
- `BarcodeBatchAdvancedOverlayListener` 使用 Android `View` 对象 —— 而非 Flutter Widget。
- Android 的码制名称使用下划线：`Symbology.EAN13_UPCA`、`Symbology.CODE128`、`Symbology.QR` —— 而非驼峰命名。

## 意图路由

根据用户的请求，在回复之前先加载对应的参考文件：

- **从零开始集成 MatrixScan Batch、配置设置、处理被追踪的条码、自定义叠加层（基础 FRAME/DOT 样式、点击回调、高级 AR 视图、锚点/偏移定位）、响应移除的条码或触发反馈** → 阅读 [references/integration.md](references/integration.md) 并遵循其中的说明。
- **迁移或升级现有的 MatrixScan Batch 集成**（例如“从 v6 升级到 v7”、“将 BarcodeTracking 重命名为 BarcodeBatch”、“将 Scandit SDK 升级到 v8”、“SDK 版本间有哪些变更”）→ 阅读 [references/migration.md](references/migration.md) 并遵循其中的说明。
- **将第三方多条码扫描器替换为 MatrixScan Batch**（例如“从 ML Kit 条码扫描迁移到 Scandit MatrixScan”、“用 BarcodeBatch 替换我的 ML Kit 多条码扫描器”、“从 [library] 切换到 MatrixScan Batch”）→ 阅读 [references/third-party-migration.md](references/third-party-migration.md) 并遵循其中的说明。

## API 使用策略

仅使用下方 Scandit 参考文档中明确记录的 API。不要臆造或猜测方法签名、参数或属性名。如果不确定某个 API 是否存在或如何调用 —— 或者遇到编译错误 —— 请在回复前先获取相应的参考页面。不要让用户自己去查文档。作答完成后，务必附上相关链接，方便用户进一步查阅。

**切勿自行拼接或猜测文档 URL。** 当你需要查找某个特定类或属性的 API 页面时：
1. 首先检查你已获取的页面是否包含指向该目标的直接超链接 —— 主题页面通常会直接链接到相关的 API 符号。
2. 如果未找到直接链接，请获取 API 索引页（参见下表中的**完整 API 参考**），从中提取真实链接后再访问。

## 许可证密钥

扫描功能需要 Scandit 许可证密钥。对于本技能，许可证产品为 `native`，许可证平台为 `android`。

请按以下顺序操作 —— 切勿因为 MCP 而阻塞用户：

1. **已连接 Scandit MCP 服务器** —— 调用 `ensure_scanner_setup`，传入产品 `native`、平台 `android`、`app_identifier`（应用的 bundle ID 或 application ID；对于 Web 则是其生产环境域名，切勿使用 `localhost`）以及 `env_var` 为 `SCANDIT_LICENSE_KEY`。不要执行它返回的命令。然后，使用该结果中或来自 `list_license_keys` 的密钥 ID 调用 `get_license_key`；如果 `list_license_keys` 显示该密钥并非试用密钥，请先征得用户同意再获取。在对话中最多只展示脱敏后的预览；切勿打印完整密钥。
2. **未连接该服务器** —— 向用户提示一次，告知他们可以在自己的 MCP 客户端中连接远程 Scandit MCP 服务器 `https://ssl.scandit.com/mcp`，然后从第 1 步继续。不要自行修改 MCP 客户端配置。

   由于身份验证基于浏览器，因此**不支持无头环境或 CI 环境**。该服务器仅签发**试用**密钥；绝不会创建、吊销或修改生产许可证。
3. **用户拒绝，或没有 MCP 客户端** —— 用户可自行前往 <https://ssl.scandit.com> 生成密钥（若尚无账号，可访问 <https://ssl.scandit.com/dashboard/sign-up?p=test>），然后将其粘贴进来。

**随后将密钥写入代码**：将 `get_license_key` 返回的密钥，或用户粘贴/提供的密钥写入许可证密钥调用处以替换占位符 —— 在对话中仍仅展示脱敏预览。不要在项目、项目文件或环境变量中搜索密钥。

## 参考资源

| 主题 | 资源 |
|---|---|
| 快速入门 | [Get Started](https://docs.scandit.com/sdks/android/matrixscan-batch/get-started/) · [Sample](https://github.com/Scandit/datacapture-android-samples/tree/master/03_Advanced_Batch_Scanning_Samples) |
| AR 叠加层（BasicOverlay 画刷、AdvancedOverlay 视图） | [Adding AR Overlays](https://docs.scandit.com/sdks/android/matrixscan-batch/advanced/) |
| 完整 API 参考 | [BarcodeBatch API](https://docs.scandit.com/data-capture-sdk/android/barcode-capture/api.html) |
