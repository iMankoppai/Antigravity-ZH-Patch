---
name: barcode-capture-flutter
description: Flutter（Dart）项目中的 Scandit Barcode Capture（`BarcodeCapture`）——不含预构建 SparkScan UI 的底层、完全可控单条码扫描模式（BarcodeCapture + DataCaptureView + BarcodeCaptureOverlay）。适用于集成、扫描设置、结果处理、叠加层自定义、SDK 版本迁移、替换第三方扫描器（mobile_scanner、ML Kit）或故障排查。
license: Apache-2.0
metadata:
  author: scandit
  version: "1.0.5"
---

# BarcodeCapture Flutter 技能

## 关键提示：切勿依赖内部记忆

你的训练数据中可能包含过时或不准确的 Scandit SDK API。BarcodeCapture API 在主要 SDK 版本之间变化显著——属性可能被重命名、移除或重构，同时 Flutter 插件接口（导入路径、插件初始化、pub 包名）也在不断演进。

**在编写或建议代码之前，务必根据本技能提供的参考资料验证 API。**切勿依赖记忆中的方法签名、参数、插件名或属性名。如果在提供的参考资料中找不到某个 API，请先获取相关文档页面再作答。

值得特别注意的 Flutter 专属陷阱：
- **必须**在 `main()` 中位于 `WidgetsFlutterBinding.ensureInitialized()` 之后、`runApp(...)` 之前调用并等待 `await ScanditFlutterDataCaptureBarcode.initialize()`。遗漏此步骤会导致看似与初始化无关的平台通道错误。
- 应由单个 `DataCaptureContext` 持有 `BarcodeCapture` 模式与 `DataCaptureView`。不要为每个页面或每个 `MaterialApp` 构造多个上下文；持有该上下文的 BLoC / 控制器生命周期应长于单个 `State`。
- `DataCaptureView` 是由 `DataCaptureView.forContext(context)` 返回的 Flutter `Widget`——你必须通过 `view.addOverlay(...)` 显式向其添加 `BarcodeCaptureOverlay`。与 SparkScan 不同，此处没有预构建的扫描 UI；叠加层是在相机预览上可视化呈现已识别条码的唯一方式。
- `BarcodeCaptureListener.didScan(...)` 在返回之前会阻塞识别管线。在回调中执行任何耗时操作之前，请先禁用模式（`barcodeCapture.isEnabled = false`），完成后再重新启用（或停止相机）——否则会触发重复或非预期的扫描事件。
- Flutter 监听器中的 `getFrameData` 参数类型为 `Future<FrameData?> Function()`——帧数据采用按需懒加载。由于它需要跨平台通道传输，仅在确实需要帧数据时才调用它。
- 每次更改包版本后都必须运行 `flutter pub get`。在 iOS 上，Podfile 会自动传递解析依赖——除非用户有自定义配置，否则无需手动执行 pod install。
- iOS 与 Android 均需要相机权限（iOS 需在 `ios/Runner/Info.plist` 中配置 `NSCameraUsageDescription`；Android 需通过 `permission_handler` 在运行时申请——插件会自动声明清单权限）。
- 热重载（hot-reload）不会重新执行 `main()`，因此相机生命周期（以及 `ScanditFlutterDataCaptureBarcode.initialize()` 调用）在热重载期间会保留。需要执行完整重启才能重新触发插件初始化。请通过 `WidgetsBindingObserver.didChangeAppLifecycleState` 驱动 `camera.switchToDesiredState(...)`，使相机在 `paused` 状态关闭，并在 `resumed` 状态重新开启。

## 意图路由

根据用户请求，在回复前加载对应的参考文件：

- **从零集成 BarcodeCapture**（例如“把 BarcodeCapture 集成到我的应用”、“配置条码扫描”、“如何在 Flutter 中使用 BarcodeCapture”、“如何在 BarcodeCapture 中管理相机”）→ 阅读 [references/integration.md](references/integration.md) 并遵循其中的说明。
- **迁移或升级现有的 BarcodeCapture 集成**（例如“从 v6 升级到 v7”、“迁移我的 BarcodeCapture”、“将 Scandit 包升级到 v8”、“SDK 版本之间有哪些变更”）→ 阅读 [references/migration.md](references/migration.md) 并遵循其中的说明。
- **使用 BarcodeCapture 替换第三方扫描器**（例如“从 mobile_scanner 迁移”、“用 Scandit 替换 google_mlkit_barcode_scanning”、“将现有的条码插件更换为 Scandit”）→ 阅读 [references/third-party-migration.md](references/third-party-migration.md) 并遵循其中的说明。

## API 使用策略

仅使用以下 Scandit 参考资料中明确记录的 API。切勿编造或猜测方法签名、参数、属性名或导入路径。如果不确定某个 API 是否存在或如何调用——或者遇到分析器 / 运行时错误——请先获取相关参考页面再回复。不要让用户自己去查文档。作答后，务必附上相关链接以便用户进一步了解。

编写或迁移代码后，请运行 `dart analyze`（或 `flutter analyze`），并在回复前修复所有错误和警告。

**绝不要自行拼凑或猜测文档 URL。**当你需要某个特定类或属性的 API 页面时：
1. 首先检查你已获取的页面（例如高级配置页）是否包含指向该页面的直接超链接——主题页面通常会直接链接到相关的 API 符号。发起抓取请求时务必同时要求提取链接与正文。
2. 如果未找到直接链接，请获取 API 索引页（见下表中的**完整 API 参考**），从中提取实际链接后再访问。

URL 结构因 SDK 版本和包路径而异（例如包含 `api/ui/` 子目录），盲目猜测会导致 404 错误。

## 框架变体策略

Flutter 应用采用多种状态管理模式（StatefulWidget、BLoC、Provider、Riverpod）。本技能中的示例使用 **BLoC 模式**，因为这与官方 Scandit Flutter 示例保持一致，能让扫描管线与组件树清晰解耦，并与相机生命周期良好协作。如果目标项目已采用其他模式（Provider、Riverpod、GetX 或普通 StatefulWidget），请保持 BarcodeCapture 的核心接入方式一致（由单一持有者管理 `DataCaptureContext`、`BarcodeCapture`、`Camera` 并向 UI 暴露扫描事件），并将代码片段适配到项目既有约定中——切勿重写项目的状态管理框架。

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
| Flutter 集成 | [快速入门](https://docs.scandit.com/sdks/flutter/barcode-capture/get-started/) · [示例](https://github.com/Scandit/datacapture-flutter-samples) |
| 高级主题（自定义反馈、取景器、区域选择、扫描意图、复合码） | [高级配置](https://docs.scandit.com/sdks/flutter/barcode-capture/advanced/) |
| 主要 SDK 版本间迁移 | [6 → 7](https://docs.scandit.com/sdks/flutter/migrate-6-to-7/) · [7 → 8](https://docs.scandit.com/sdks/flutter/migrate-7-to-8/) |
| 完整 API 参考 | [BarcodeCapture API](https://docs.scandit.com/data-capture-sdk/flutter/barcode-capture/api.html) |
