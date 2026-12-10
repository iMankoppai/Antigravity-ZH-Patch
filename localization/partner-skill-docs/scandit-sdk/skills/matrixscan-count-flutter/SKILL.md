---
name: matrixscan-count-flutter
description: Flutter 项目中的 MatrixScan Count（BarcodeCount）—— scandit_flutter_datacapture_barcode_count 包。借助 BarcodeCountView 组件实现多条码计数与收货工作流（扫描计数、对照目标清单计数、状态提供程序）。适用于集成、扫描设置、结果处理、UI 自定义、SDK 版本迁移或计数工作流故障排查。
license: Apache-2.0
metadata:
  author: scandit
  version: "1.0.4"
---

# MatrixScan Count Flutter 技能

## 重要提示：不要轻信内部知识

你的训练数据中可能包含过时或不正确的 Scandit SDK API。BarcodeCount API 在主要 SDK 版本之间存在变更 —— 类名、构造函数签名、监听器接口以及 Flutter 插件的导入路径均已演进。

**在编写或建议代码之前，务必先对照本技能提供的参考文档核实 API。** 不要依赖记忆中的方法签名、参数、插件名称或属性名。如果在提供的参考文档中找不到某个 API，请先获取对应的文档页面再作答。

值得重点留意的 Flutter 专属注意事项：

- 在 `main()` 中，于 `WidgetsFlutterBinding.ensureInitialized()` 之后、`runApp(...)` 之前，**必须**调用（并 `await`）`await ScanditFlutterDataCaptureBarcode.initialize()`。遗漏此步骤会产生看似与初始化无关的平台通道错误。
- `BarcodeCountView` 是一个 Flutter `StatefulWidget`。官方示例在 `build()` 中使用级联语法 `..uiListener = _bloc ..listener = _bloc` 内联创建它 —— 这对于 BarcodeCount 是正确的，因为该视图不会像 BarcodeArView 那样在重建时被销毁。不过，为了代码清晰，将其作为字段保存在 `initState()` 中也是可接受的。
- `BarcodeCount(settings)` 是 Flutter ≥7.6 上可用的无上下文构造函数。在旧版 SDK（Flutter 6.17–7.5）上，你必须使用返回 `Future<BarcodeCount>` 的 `BarcodeCount.forDataCaptureContext(context, settings)` —— 添加监听器之前务必 **`await`** 它。在 ≥7.6 中使用无上下文构造函数时，需显式调用 `dataCaptureContext.setMode(barcodeCount)`。
- BLoC 持有 `DataCaptureContext`、`BarcodeCount` 和相机生命周期，同时实现 `BarcodeCountListener`、`BarcodeCountViewListener` 和 `BarcodeCountViewUiListener`。
- BarcodeCount 的导出入口文件（barrel）是 `scandit_flutter_datacapture_barcode_count` —— 独立于 `scandit_flutter_datacapture_barcode`。请务必同时导入两者。
- Dart 中的 `Symbology` 枚举值采用**小驼峰命名（lowerCamelCase）**：`Symbology.code128`、`Symbology.ean13Upca`、`Symbology.code39`。切勿写成 `Symbology.Code128` / `Symbology.EAN13UPCA` —— 那是 JS/TS 风格，在 Dart 中无法通过编译。
- **仅限 Flutter 的监听器方法**：Flutter ≥8.3 上的 `BarcodeCountListener` 拥有扩展接口 `IBarcodeCountExtendedListener`，新增了 `didUpdateSession`。Flutter ≥8.3 上的 `BarcodeCountCaptureListListener` 拥有扩展接口 `IBarcodeCountCaptureListExtendedListener`，新增了 `didCompleteCaptureList`。这些是 Flutter 独占的扩展。
- 按照 SDK 文档要求，`BarcodeCountView` 必须全屏展示。
- iOS（在 `ios/Runner/Info.plist` 中配置 `NSCameraUsageDescription`）和 Android（通过 `permission_handler` 在运行时请求）双平台均需要相机权限。
- 最低 SDK 版本提示：BarcodeCount Flutter 6.17；无上下文构造函数 7.6；状态模式 7.0（在 Flutter 上最早支持）；映射流程 8.3；未在清单中操作设置 8.3；`TextForBarcodesNotInListDetectedHint` 8.3；`TextForClusteringGestureHint` 8.3；`shouldDisableModeOnExitButtonTapped` 8.3。
- 许可证占位符必须严格为：`'-- ENTER YOUR SCANDIT LICENSE KEY HERE --'`

## 意图路由

根据用户的请求，在回复之前先加载对应的参考文件：

- **从零开始集成 BarcodeCount**（例如“在我的应用中添加 MatrixScan Count”、“配置条码计数”、“如何在 Flutter 中使用 BarcodeCount”、“如何对条码计数”、“对照清单扫描”）→ 阅读 [references/integration.md](references/integration.md) 并遵循其中的说明。

- **从旧版 BarcodeCount 构造函数迁移或添加较新功能**（例如“从 forDataCaptureContext 迁移”、“更新 BarcodeCount 构造函数”、“添加状态模式”、“添加映射流程”、“未在清单中操作”）→ 阅读 [references/migration.md](references/migration.md) 并遵循其中的指南。

## API 使用策略

仅使用下方 Scandit 参考文档中明确记录的 API。不要臆造或猜测方法签名、参数、属性名或导入路径。如果不确定某个 API 是否存在或如何调用 —— 或者遇到静态分析器 / 运行时错误 —— 请在回复前先获取相应的参考页面。不要让用户自己去查文档。作答完成后，务必附上相关链接，方便用户进一步查阅。

**切勿自行拼接或猜测文档 URL。** 当你需要查找某个特定类或属性的 API 页面时：
1. 首先检查你已获取的页面是否包含指向该目标的直接超链接。
2. 如果未找到直接链接，请获取 API 索引页并从中提取真实链接。

## 框架变体策略

Flutter 应用采用多种状态管理模式（StatefulWidget、BLoC、Provider、Riverpod）。本技能中的示例采用 **BLoC 模式**，因为这与官方 `MatrixScanCountSimpleSample` 一致，能够将扫描流水线与 Widget 树清晰分离，并很好地配合相机生命周期。如果目标项目已采用其他模式，请保持 BarcodeCount 的接线逻辑在概念上不变（由单一持有者管理 `DataCaptureContext`、`BarcodeCount` 并向 UI 暴露会话数据），并将代码片段适配到项目现有的代码规范中。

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
| Flutter 集成 | [Get Started](https://docs.scandit.com/sdks/flutter/matrixscan-count/get-started/) · [Sample](https://github.com/Scandit/datacapture-flutter-samples/tree/master/03_Advanced_Batch_Scanning_Samples/02_Counting_and_Receiving/MatrixScanCountSimpleSample) |
| 完整 API 参考 | [BarcodeCount API](https://docs.scandit.com/data-capture-sdk/flutter/barcode-capture/api.html) |
