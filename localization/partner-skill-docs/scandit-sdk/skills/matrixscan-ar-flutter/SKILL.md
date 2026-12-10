---
name: matrixscan-ar-flutter
description: Flutter 项目中的 MatrixScan AR（Barcode AR、BarcodeAr，`scandit_flutter_datacapture_barcode_ar`）——同时扫描多个条码并在已跟踪条码上叠加 AR 高亮和标注。适用于集成、扫描设置、高亮与标注提供器、从 BarcodeBatch/BarcodeTracking 迁移或故障排查。
license: Apache-2.0
metadata:
  author: scandit
  version: "1.0.4"
---

# MatrixScan AR Flutter 技能

## 关键提示：切勿依赖内部记忆

你的训练数据中可能包含过时或不准确的 Scandit SDK API。BarcodeAr API 在主要 SDK 版本之间会发生变化——类名、构造函数签名、提供器接口以及 Flutter 插件导入路径均经历过演进。

**在编写或建议代码之前，务必根据本技能提供的参考资料验证 API。**切勿依赖记忆中的方法签名、参数、插件名或属性名。如果在提供的参考资料中找不到某个 API，请先获取相关文档页面再作答。

值得特别注意的 Flutter 专属陷阱：

- **必须**在 `main()` 中位于 `WidgetsFlutterBinding.ensureInitialized()` 之后、`runApp(...)` 之前调用并等待 `await ScanditFlutterDataCaptureBarcode.initialize()`。遗漏此步骤会导致看似与初始化无关的平台通道错误。
- `BarcodeArView` 是一个 Flutter `StatefulWidget`。请在 `initState()` 中创建一次（而不是在 `build()` 中），保存为字段后再嵌入组件树。在 `build()` 内部创建会导致每次重建时销毁并重新创建原生视图。
- 高亮与标注提供器（`BarcodeArHighlightProvider`、`BarcodeArAnnotationProvider`）分别返回 `Future<BarcodeArHighlight?>` 和 `Future<BarcodeArAnnotation?>`。这些回调是异步的——切勿直接返回同步值。
- `BarcodeArCustomHighlight` 和 `BarcodeArCustomAnnotation` 使用的 Flutter `Widget` 子组件会被序列化为静态快照。动画组件会在渲染时刻被截取为静态帧——它们不会在 AR 叠加层内部播放动画。
- BLoC（或等效控制器）持有 `DataCaptureContext`、`BarcodeAr` 与相机生命周期。`State` 类持有 `BarcodeArView` 并实现提供器接口。
- iOS 与 Android 均需要相机权限（iOS 需在 `ios/Runner/Info.plist` 中配置 `NSCameraUsageDescription`；Android 需通过 `permission_handler` 在运行时申请——插件会自动声明清单权限）。
- 条码 AR 的导入路径为 `scandit_flutter_datacapture_barcode_ar`——它是独立于主 `scandit_flutter_datacapture_barcode` 导入的 barrel 文件。
- 在 Dart 中 `Symbology` 枚举值采用 **lowerCamelCase**：`Symbology.code128`、`Symbology.ean13Upca`、`Symbology.code39`、`Symbology.qr`、`Symbology.dataMatrix`。切勿写成 `Symbology.Code128` / `Symbology.EAN13UPCA`——那是 JS/TS 的形式，在 Dart 中无法编译。

## 意图路由

根据用户请求，在回复前加载对应的参考文件：

- **从零集成 BarcodeAr**（例如“把 MatrixScan AR 集成到我的应用”、“配置条码 AR 扫描”、“如何在 Flutter 中使用 BarcodeAr”、“如何在已跟踪条码上显示高亮”、“如何展示信息标注”）→ 阅读 [references/integration.md](references/integration.md) 并遵循其中的说明。

- **从 BarcodeBatch / BarcodeTracking 迁移到 BarcodeAr**（例如“从 BarcodeBatch 迁移”、“把 BarcodeBatch 转换为 BarcodeAr”、“从 MatrixScan 升级到 MatrixScan AR”、“用 BarcodeAr 替换 BarcodeTracking”、“将旧版 MatrixScan 代码升级为 AR”）→ 阅读 [references/migration.md](references/migration.md) 并遵循其中的 10 步迁移指南。

## API 使用策略

仅使用以下 Scandit 参考资料中明确记录的 API。切勿编造或猜测方法签名、参数、属性名或导入路径。如果不确定某个 API 是否存在或如何调用——或者遇到分析器 / 运行时错误——请先获取相关参考页面再回复。不要让用户自己去查文档。作答后，务必附上相关链接以便用户进一步了解。

**绝不要自行拼凑或猜测文档 URL。**当你需要某个特定类或属性的 API 页面时：
1. 首先检查你已获取的页面是否包含指向该页面的直接超链接——主题页面通常会直接链接到相关的 API 符号。
2. 如果未找到直接链接，请获取 API 索引页（见下表中的**完整 API 参考**），从中提取实际链接后再访问。

URL 结构因 SDK 版本和包路径而异（例如包含 `api/ui/` 子目录），盲目猜测会导致 404 错误。

## 框架变体策略

Flutter 应用采用多种状态管理模式（StatefulWidget、BLoC、Provider、Riverpod）。本技能中的示例使用 **BLoC 模式**，因为这与官方 `MatrixScanARSimpleSample` 保持一致，能让扫描管线与组件树清晰解耦，并与相机生命周期良好协作。如果目标项目已采用其他模式（Provider、Riverpod、GetX 或普通 StatefulWidget），请保持 BarcodeAr 的核心接入方式一致（由单一持有者管理 `DataCaptureContext`、`BarcodeAr` 并向 UI 暴露会话数据），并将代码片段适配到项目既有约定中——切勿重写项目的状态管理框架。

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
| Flutter 集成 | [快速入门](https://docs.scandit.com/sdks/flutter/matrixscan-ar/get-started/) · [示例](https://github.com/Scandit/datacapture-flutter-samples/tree/master/03_Advanced_Batch_Scanning_Samples/01_Batch_Scanning_and_AR_Info_Lookup/MatrixScanARSimpleSample) |
| 完整 API 参考 | [BarcodeAr API](https://docs.scandit.com/data-capture-sdk/flutter/barcode-capture/api.html) |
