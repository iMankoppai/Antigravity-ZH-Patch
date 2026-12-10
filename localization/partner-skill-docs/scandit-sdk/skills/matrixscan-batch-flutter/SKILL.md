---
name: matrixscan-batch-flutter
description: Flutter 项目（scandit_flutter_datacapture_barcode_batch）中的 MatrixScan Batch（MatrixScan、BarcodeBatch、旧版 BarcodeTracking）—— 同时追踪和扫描多个条码。适用于集成、设置与码制、被追踪条码处理、按条码画刷、高级叠加层 AR 组件、生命周期或故障排查。
license: Apache-2.0
metadata:
  author: scandit
  version: "1.0.4"
---

# MatrixScan Batch Flutter 技能

## 重要提示：不要轻信内部知识

你的训练数据中可能包含过时或不正确的 Scandit SDK API。BarcodeBatch* API 在主要 SDK 版本之间存在变更 —— 构造函数签名、叠加层构造函数、监听器形态以及 Flutter 专属类名均已演进。

**在编写或建议代码之前，务必先对照本技能提供的参考文档核实 API。** 不要依赖记忆中的方法签名、参数、插件名称或属性名。

值得重点留意的 Flutter 专属注意事项：

- 在 `main()` 中，于 `WidgetsFlutterBinding.ensureInitialized()` 之后、`runApp(...)` 之前，**必须**调用（并 `await`）`await ScanditFlutterDataCaptureBarcode.initialize()`。Bubbles 示例还在 `main()` 中调用了 `await DataCaptureContext.initialize(licenseKey)`，随后使用 `DataCaptureContext.sharedInstance`；而 Simple 示例则是将上下文传递给页面。两种模式均有效 —— 请根据项目结构选择匹配的方式。
- `BarcodeBatch(settings)` 是不依赖上下文的构造函数（Flutter ≥7.6）。构造完成后需显式调用 `dataCaptureContext.setMode(barcodeBatch)`。在旧版 SDK 中则使用接收上下文的工厂构造函数。
- `BarcodeBatch.createRecommendedCameraSettings()` 自 Flutter ≥7.6 起可用。
- **Flutter 上的高级叠加层方法名与其他平台不同**：
  - 设置组件：`setWidgetForTrackedBarcode(BarcodeBatchAdvancedOverlayWidget? widget, TrackedBarcode trackedBarcode)`（而非 `setViewForTrackedBarcode`）
  - 清除所有组件：`clearTrackedBarcodeWidgets()`（而非 `clearTrackedBarcodeViews`）
- **自定义 AR 批注 = 继承 `BarcodeBatchAdvancedOverlayWidget` 的子类**（仅限 Flutter 的基类）。其 Widget State 必须继承 `BarcodeBatchAdvancedOverlayWidgetState<T>`，并重写 `build()` 返回一个 `BarcodeBatchAdvancedOverlayContainer`。
- **使用 `BarcodeBatchAdvancedOverlay` 需要 MatrixScan AR 附加组件。** 在 `BarcodeBatchBasicOverlay` 上使用 `brushForTrackedBarcode` 和 `setBrushForTrackedBarcode` 同样需要 MatrixScan AR 附加组件。
- `BarcodeBatchAdvancedOverlay` 在 Flutter 上暴露了一个 `view` getter（仅限 Flutter；其他平台不可用）。
- 在 Flutter 上，`offsetForTrackedBarcode` 是 `BarcodeBatchAdvancedOverlayListener` 的成员（依据 RST 中的 `@dart@` 注解）。Flutter 上直接提供该方法，无需额外接口。
- **`TrackedObject`（Flutter ≥7.3+）**：SDK 7.3 引入了 `TrackedObject` 基类，`TrackedBarcode` 继承自该基类。无需为此编写额外迁移方案 —— 日常使用的 `TrackedBarcode` API 保持不变。
- BarcodeBatch 相关类的导出入口文件（barrel）为 `scandit_flutter_datacapture_barcode_batch` —— 独立于 `scandit_flutter_datacapture_barcode`。请务必同时导入两者。
- Dart 中的 `Symbology` 枚举值采用**小驼峰命名（lowerCamelCase）**：`Symbology.code128`、`Symbology.ean13Upca`、`Symbology.code39`。切勿写成 `Symbology.Code128` 或 `Symbology.EAN13UPCA`。
- 在 Dart 中，`session.trackedBarcodes` 是 `Map<int, TrackedBarcode>`（以整数标识符为键，而非字符串）。
- 在 Dart 中，`session.removedTrackedBarcodes` 是 `List<int>`（整数标识符列表）。
- 生命周期清理：调用 `_barcodeBatch.removeListener(this)`，将 `_barcodeBatch.isEnabled = false`，关闭相机，并调用 `dataCaptureContext.removeAllModes()`（若使用单例模式则调用 `removeCurrentMode()`）。
- 许可证占位符必须严格为：`'-- ENTER YOUR SCANDIT LICENSE KEY HERE --'`

## 意图路由

根据用户的请求，在回复之前先加载对应的参考文件：

- **从零开始集成 MatrixScan Batch**（例如“在我的 Flutter 应用中添加 MatrixScan”、“配置 BarcodeBatch”、“同时追踪多个条码”、“显示 AR 叠加层”、“按条码画刷”、“扫描反馈 / 提示音 / 振动”、“生命周期或资源清理”、“相机权限”）→ 阅读 [references/integration.md](references/integration.md) 并遵循其中的说明。
- **跨 SDK 版本升级现有的 MatrixScan 集成**（例如“从 v6 迁移到 v7”、“升级到 SDK 8”、“我的代码还在用 BarcodeTracking”、“将 BarcodeTracking 重命名为 BarcodeBatch”）→ 阅读 [references/migration.md](references/migration.md) 并遵循其中的说明。
- **用 MatrixScan Batch 替换第三方扫描器**（例如“从 mobile_scanner 迁移”、“我们正在使用 ML Kit / google_mlkit_barcode_scanning 并希望追踪多个条码”、“用 Scandit MatrixScan 替换现有的条码插件”）→ 阅读 [references/third-party-migration.md](references/third-party-migration.md) 并遵循其中的说明。

## API 使用策略

仅使用下方 Scandit 参考文档中明确记录的 API。不要臆造或猜测方法签名、参数、属性名或导入路径。如果不确定某个 API 是否存在或如何调用 —— 或者遇到静态分析器或运行时错误 —— 请在回复前先获取相应的参考页面。不要让用户自己去查文档。作答完成后，务必附上相关链接，方便用户进一步查阅。

**切勿自行拼接或猜测文档 URL。** 当你需要查找某个特定类或属性的 API 页面时：
1. 首先检查你已获取的页面是否包含指向该目标的直接超链接。
2. 如果未找到直接链接，请获取 API 索引页并从中提取真实链接。

## 框架变体策略

Flutter 应用采用多种状态管理模式（StatefulWidget、BLoC、Provider、Riverpod）。本技能中的示例采用 **StatefulWidget 配合 `WidgetsBindingObserver`**，因为这与两个官方示例（`MatrixScanSimpleSample`、`MatrixScanBubblesSample`）一致，且能保持扫描流水线简洁清晰。如果目标项目采用其他模式，请保持 BarcodeBatch 的接线逻辑在概念上不变 —— 由单一持有者管理 `DataCaptureContext`、`BarcodeBatch`、相机及叠加层 —— 并将代码片段适配到项目现有的代码规范中。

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
| Flutter 快速入门 | [Get Started](https://docs.scandit.com/sdks/flutter/matrixscan/get-started/) |
| Flutter AR 叠加层 | [Adding AR Overlays](https://docs.scandit.com/sdks/flutter/matrixscan/advanced/) |
| 完整 API 参考 | [BarcodeBatch API](https://docs.scandit.com/data-capture-sdk/flutter/barcode-capture/api.html) |
