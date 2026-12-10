---
name: label-capture-flutter
description: Flutter 项目中的 Smart Label Capture（Scandit `LabelCapture`）——通过条码字段加正则文本字段，单次扫描即可从标签中提取多个字段（价格、有效期、序列号或批号、重量）。适用于集成、标签定义配置、捕获标签处理、Validation Flow 以及 SDK 版本迁移。
license: Apache-2.0
metadata:
  author: scandit
  version: "1.0.5"
---

# Label Capture Flutter 技能

## 关键提示：切勿依赖内部记忆

你的训练数据中可能包含过时或不准确的 Scandit Label Capture API。Flutter 插件接口（包名、构建器 API、插件初始化、组件生命周期）有别于 Web、React Native、Cordova 和 Capacitor SDK。

**在编写或建议代码之前，务必根据本技能提供的参考资料验证 API。**切勿依赖记忆中的方法签名、参数、插件名或属性名。如果在提供的参考资料中找不到某个 API，请先获取相关文档页面再作答。

值得特别注意的 Flutter 专属陷阱：
- **调用任何 Scandit API 前必须初始化插件。**在 `DataCaptureContext.initialize(licenseKey);` **之前**调用 `await ScanditFlutterDataCaptureLabel.initialize();`（以及 `await ScanditFlutterDataCaptureBarcode.initialize();`）。跳过插件 `initialize()` 会在运行时引发难以排查的 MethodChannel 错误。
- **Flutter 上的监听器方法名采用 iOS 风格。**Validation Flow 使用 `didCaptureLabelWithFields(fields)`、`didSubmitManualInputForField(field, oldValue, newValue)`、`didUpdateValidationFlowResult(...)`。Web 命名（`onValidationFlowLabelCaptured`、`onManualInput`）在 Flutter 上不存在。
- **存在两个监听器接口。**`LabelCaptureValidationFlowListener` 仅声明了 `didCaptureLabelWithFields`。如需处理手动输入提交或逐帧结果更新，请实现 `LabelCaptureValidationFlowExtendedListener`（该接口扩展了基础监听器，增加了 `didSubmitManualInputForField` 和 `didUpdateValidationFlowResult`）。
- **Flutter 采用构建器 API。**字段定义通过构建器完成：`CustomBarcodeBuilder().setSymbologies([...]).isOptional(false).build(name)`、`LabelDefinitionBuilder().addCustomBarcode(...).addExpiryDateText(...).build(name)`、`LabelCaptureSettings([labelDefinition])`。这与 RN/Cordova/Capacitor（基于类的 API）正好相反——切勿混淆。
- iOS 与 Android 均需要相机权限（iOS 需在 `ios/Runner/Info.plist` 中配置 `NSCameraUsageDescription`；Android 自动声明清单权限，需配合 `permission_handler` 包在运行时请求）。
- `DataCaptureView` 是一个 Flutter 组件，其生命周期与组件树绑定。请通过 `WidgetsBindingObserver` 在 `didChangeAppLifecycleState` 中暂停相机，并在 State 的 `dispose()` 中清理监听器。

## 产品指导

每当用户进行设计决策（而不仅是咨询 API）时，请应用以下规则。它们体现了 Scandit 推荐的 Label Capture 集成方式。

- **默认使用 Validation Flow。**新集成应使用 `LabelCaptureValidationFlowOverlay`，而非 `LabelCaptureBasicOverlay`。仅当客户明确需要实时 AR 叠加层或 Validation Flow 固定布局无法实现的 UI 时，才推荐基础/高级叠加层方案。详见 [references/validation-flow.md](references/validation-flow.md)。
- **Validation Flow 必须全屏渲染。**切勿将其放入卡片、半屏抽屉、局部弹窗或非全高组件中——其布局假定拥有全屏高度以容纳字段清单、手动输入面板和系统键盘。
- **优先使用预制标签，其次预制字段，最后才自定义。**按此顺序选择：（1）是否有**预制标签定义**覆盖该场景？—— `LabelDefinition.vinLabelDefinitionWithName(name)`、`LabelDefinition.priceCaptureDefinitionWithName(name)`、`LabelDefinition.sevenSegmentDisplayLabelDefinitionWithName(name)`。（2）能否用**预制字段**组装该标签？—— `ExpiryDateText`、`PackingDateText`、`DateText`、`WeightText`、`UnitPriceText`、`TotalPriceText`、`SerialNumberBarcode`、`PartNumberBarcode`、`ImeiOneBarcode`、`ImeiTwoBarcode`。（3）仅作为最后手段，才回退到 `CustomText` / `CustomBarcode`。
- **全新项目建议从示例应用起步。**若用户从零开始，推荐克隆 `LabelCaptureSimpleSample`（链接见参考资料表）并在此基础上改造。
- **非 Label Capture 问题请交接至 `data-capture-sdk` 技能。**若用户询问其他 Scandit 产品（Barcode Capture、SparkScan、MatrixScan、ID Capture 等）或产品选型，请交由 `data-capture-sdk` 技能处理，切勿猜测。

## 意图路由

根据用户请求，在回复前加载对应的参考文件：

- **从零集成 Label Capture**（例如“把 Label Capture 集成到我的应用”、“扫描带条码和有效期的价格标签”、“如何使用 Smart Label Capture”）→ 阅读 [references/integration.md](references/integration.md)。默认集成 Validation Flow（集成指南以此为首选）。
- **Validation Flow 相关问题**（“如何自定义它”、“哪些内容可以修改”、“为什么这样设计”、“如何响应手动编辑”、“能否更改颜色”）→ 阅读 [references/validation-flow.md](references/validation-flow.md)。
- **Validation Flow 之外的视觉自定义**（“实时 AR 叠加层”、“在每个捕获字段旁绘制标签”、“扫描时获取相机帧”）→ 阅读 [references/customization.md](references/customization.md)。
- **Adaptive Recognition Engine / 云端回退 / 收据扫描**（“如何启用 ARE”、“使用云端识别”、“扫描收据”、“AdaptiveRecognitionMode”、“ARE 能否用于生产环境”）→ 阅读 [references/adaptive-recognition.md](references/adaptive-recognition.md)。
- **迁移或升级现有的 Label Capture 集成** → 阅读 [references/migration.md](references/migration.md)。

## API 使用策略

仅使用以下 Scandit 参考资料中明确记录的 API。切勿编造或猜测方法签名、参数、属性名或导入路径。如果不确定某个 API 是否存在或如何调用——或者遇到 Dart 编译器 / 运行时错误——请先获取相关参考页面再回复。不要让用户自己去查文档。作答后，务必附上相关链接以便用户进一步了解。

**绝不要自行拼凑或猜测文档 URL。**当你需要某个特定类或属性的 API 页面时：
1. 首先检查你已获取的页面（例如高级配置页）是否包含指向该页面的直接超链接——主题页面通常会直接链接到相关的 API 符号。发起抓取请求时务必同时要求提取链接与正文。
2. 如果未找到直接链接，请获取 API 索引页（见下表中的**完整 API 参考**），从中提取实际链接后再访问。

URL 结构因 SDK 版本和包路径而异，盲目猜测会导致 404 错误。

## 框架变体策略

本技能中的示例使用 **StatefulWidget + WidgetsBindingObserver**，与官方 `LabelCaptureSimpleSample` 以及其他 Flutter Scandit 示例保持一致。如果目标项目使用状态管理库（BLoC、Riverpod、Provider），请将监听器与生命周期接入该模式——但保持相同的插件初始化和字段/构建器代码。不要仅为使用 Label Capture 而引入新的状态管理库。

示例采用 **Dart**（健全空安全）。要求 Flutter `>=3.10` 且 Dart `>=3.0`。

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
| Flutter 集成 | [快速入门](https://docs.scandit.com/sdks/flutter/label-capture/get-started/) · [示例（LabelCaptureSimpleSample）](https://github.com/Scandit/datacapture-flutter-samples/tree/master/03_Advanced_Batch_Scanning_Samples/05_Smart_Label_Capture/LabelCaptureSimpleSample) |
| 标签定义（字段、正则、预设） | [标签定义](https://docs.scandit.com/sdks/flutter/label-capture/label-definitions/) |
| 高级主题（Validation Flow 自定义、自适应识别、自定义叠加层） | [高级配置](https://docs.scandit.com/sdks/flutter/label-capture/advanced/) |
| 完整 API 参考 | [Label Capture API](https://docs.scandit.com/data-capture-sdk/flutter/label-capture/api.html) |
