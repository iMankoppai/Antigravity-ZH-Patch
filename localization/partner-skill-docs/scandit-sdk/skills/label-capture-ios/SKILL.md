---
name: label-capture-ios
description: 原生 iOS 项目中的 Smart Label Capture（Scandit `LabelCapture`）——通过条码字段加正则文本字段，单次扫描即可从标签中提取多个字段（价格、有效期、序列号或批号、重量）。适用于集成、标签定义配置、捕获会话处理、叠加层 UI、Validation Flow 以及 SDK 版本迁移。
license: Apache-2.0
metadata:
  author: scandit
  version: "1.0.5"
---

# Label Capture iOS 技能

## 关键提示：切勿依赖内部记忆

你的训练数据中可能包含过时或不准确的 Scandit Label Capture API。Label Capture 在最近的 SDK 版本中经历了演进：

- 在 v7→v8 大版本升级中，`LabelFieldDefinition` 的正则构建方法被重命名（`setPattern`→`valueRegex`、`setPatterns`→`valueRegexes`、`setDataTypePattern`→`anchorRegex`、`setDataTypePatterns`→`anchorRegexes`）。
- 在 v8.1 中，引入了 Swift result-builder DSL（`LabelCaptureSettings { LabelDefinition("...") { ... } }`），并且 `Symbology` 枚举自动桥接消除了对 `NSNumber` 装箱的需求。v8.0 集成使用数组初始化器 `LabelCaptureSettings(labelDefinitions: [...])`。v8.1 还新增了可选 VF 委托方法 `didSubmitManualInputFor:replacingValue:withValue:`。
- 在 v8.2 中，Validation Flow UI 进行了重新设计，新增了 `LabelCaptureValidationFlowSettings.setPlaceholderText(_:forLabelDefinition:)` 及可选委托方法 `didUpdateResult:asyncId:fields:frameData:`。
- iOS 码制枚举值使用 camelCase：`.ean13UPCA`、`.gs1DatabarExpanded`、`.code128`（而非 Android 的下划线形式 `EAN13_UPCA`）。
- iOS 标签设置使用 Swift result-builder DSL（v8.1+）或数组初始化器（v8.0），而非 Android 使用的流式 `.addLabel().buildFluent(...)` 风格。

**在编写或建议代码之前，务必根据本技能提供的参考资料验证 API。**切勿依赖记忆中的方法签名、参数或视图修饰符。如果在提供的参考资料中找不到某个 API，请先获取相关文档页面再作答。

## 运行与授权约束

以下属于 Label Capture 的运行时与授权事实——而非 API 版本差异——它们决定了在编写任何代码前你可以向用户做出哪些承诺。

**Label Capture 仅支持读取印刷体文字。**不支持手写体。端侧 OCR 引擎和 ARE 均针对机打印刷字符（拉丁字母、数字、常见标点）。如果用户询问扫描手写数值，请明确说明不支持，并建议采用手动输入兜底方案（例如 Validation Flow 的手动输入字段）。

**ARE（Adaptive Recognition Engine）**是 Scandit 的云端 OCR 回退方案——通过在 `LabelDefinition` 上配置 `.adaptiveRecognition(.auto)` 启用。它是标签定义的属性且**与叠加层无关**（可同样配合 Basic、Advanced 或 Validation Flow 叠加层使用——切勿告知用户它仅限 Validation Flow）。目前处于 Beta 阶段，需要 Adaptive Recognition Engine 授权，该授权由 Scandit 在服务端为你的订阅开启——不存在用户自行切换的客户端开关，授权随签发的许可证密钥下发。评估阶段可申请试用密钥；生产密钥需联系 <support@scandit.com>。切勿默认开启。（注意区分 Beta Receipt Scanning，后者*确实*需要其专属叠加层。）

## 意图路由

根据用户请求，在回复前加载对应的参考文件：

- **关于其他 Scandit 产品或扫描模式的问题**（例如 SparkScan、Barcode Capture、MatrixScan、ID Capture 或不特定于 Label Capture 的通用 SDK 配置问题）→ 交接至 `data-capture-sdk` 技能。切勿凭记忆回答其他采集模式的问题——专属技能具备准确且最新的参考资料。

- **从零集成 Label Capture**（例如“把 Label Capture 集成到我的 iOS 应用”、“扫描带条码和有效期的价格标签”、“扫描价格/货架标签”、“读取 VIN”、“读取七段数码管显示/电子秤”、“如何使用 Smart Label Capture”、“我想开发一个标签扫描应用”、“应该用哪种叠加层”、“什么是 ARE”、“扫描整张收据”、“如何提升 OCR 准确率”、“如何在 Basic Overlay 下捕获扫描图像”、“构建完全自定义的 AR 叠加层/悬浮标记/在相机画面上绘制自定义视图”、“使用 Advanced Overlay”、“在已跟踪标签上锚定/定位/偏移自定义视图”、“停止重复提示音/每个标签只发出一次反馈”、“同时扫描条码和标签/同时使用 Barcode Capture 和 Label Capture/为什么添加第二个模式后扫描停止”、“需要哪些 SPM 产品/为什么我的 IMEI 或序列号标签在启动时崩溃”）→ 阅读 [references/integration.md](references/integration.md) 并遵循其中的说明。该文件包含预构建整张标签工厂定义（价格采集、VIN、七段数码管）以及 Beta Receipt Scanning 路径——组合自定义字段前请先查阅。若用户尚无现有项目，指南会指引你先提供预构建示例。
- **启用或自定义 Validation Flow**（例如“如何启用 Validation Flow”、“添加 validation flow 叠加层”、“自定义 validation flow 中的占位符文本/按钮标签”、“如何处理 validation flow 返回的结果”、“为什么 Validation Flow 不可配置”、“VF 中哪些部分可以修改”、“如何在 Validation Flow 中捕获帧图像”、“能否将 Validation Flow 嵌入卡片或弹窗”）→ 阅读 [references/validation-flow.md](references/validation-flow.md) 并遵循其中的说明。如果用户尚未完成基础的 Label Capture 集成，请先阅读 [references/integration.md](references/integration.md)——Validation Flow 是用于替换 Basic Overlay 的，而非从零独立的流程。
- **迁移或升级现有的 Label Capture 集成**（例如“把我的 Label Capture 升级到最新 SDK”、“从 v7 迁移到 v8”、“Label Capture 各 SDK 版本之间有哪些变更”）→ 阅读 [references/migration.md](references/migration.md) 并遵循其中的说明。

## API 使用策略

仅使用以下 Scandit 参考资料中明确记录的 API。切勿编造或猜测方法签名、参数或视图修饰符。如果不确定某个 API 是否存在或如何调用——或者遇到编译错误——请先获取相关参考页面再回复。不要让用户自己去查文档。作答后，务必附上相关链接以便用户进一步了解。

**绝不要自行拼凑或猜测文档 URL。**当你需要某个特定类或属性的 API 页面时：

1. 首先检查你已获取的页面（例如高级配置页）是否包含指向该页面的直接超链接——主题页面通常会直接链接到相关的 API 符号。发起抓取请求时务必同时要求提取链接与正文。
2. 如果未找到直接链接，请获取 API 索引页（见下表中的**完整 API 参考**），从中提取实际链接后再访问。

URL 结构可能会有所不同（例如包含 `api/ui/` 子目录），盲目猜测会导致 404 错误。

## 许可证密钥

扫描功能需要 Scandit 许可证密钥。本技能对应的许可证产品为 `native`，许可证平台为 `ios`。

请按以下顺序处理——绝不要因为 MCP 而阻塞用户：

1. **已连接 Scandit MCP 服务器**——调用 `ensure_scanner_setup`，传入产品 `native`、平台 `ios`、`app_identifier`（应用的 bundle id 或 application id；Web 应用则填生产域名，切勿填 `localhost`）以及 `env_var` 为 `SCANDIT_LICENSE_KEY`。不要执行它返回的命令。然后用该结果或 `list_license_keys` 中的密钥 ID 调用 `get_license_key`；如果 `list_license_keys` 显示该密钥不是试用密钥，请先征求用户同意再获取。聊天中最多只显示脱敏后的预览，绝不要输出完整密钥。
2. **尚未连接**——仅提醒用户一次，告知他们可以在其 MCP 客户端中连接远程 Scandit MCP 服务器 `https://ssl.scandit.com/mcp`，然后从第 1 步继续。不要自行修改 MCP 客户端配置。

   由于认证基于浏览器，因此**不支持无头环境或 CI 环境**。该服务器仅签发**试用**密钥，绝不会创建、吊销或修改生产许可证。
3. **用户拒绝或没有 MCP 客户端**——用户可自行在 <https://ssl.scandit.com> 生成密钥（尚无账号可前往 <https://ssl.scandit.com/dashboard/sign-up?p=test> 注册）并将其粘贴进来。

**随后将密钥写入代码**：用 `get_license_key` 返回的密钥，或用户粘贴/提供的密钥，替换许可证密钥调用中的占位符——聊天中依然只展示脱敏预览。不要在项目目录、文件或环境变量中自行搜索密钥。

## 参考资料

根据用户的问题引导其访问合适的资源：

| 主题 | 资源 |
|---|---|
| 基础集成 | [快速入门](https://docs.scandit.com/sdks/ios/label-capture/get-started/) · [示例（LabelCaptureSimpleSample）](https://github.com/Scandit/datacapture-ios-samples/tree/master/03_Advanced_Batch_Scanning_Samples/05_Smart_Label_Capture/LabelCaptureSimpleSample) |
| 标签定义（字段、正则、预设） | [标签定义](https://docs.scandit.com/sdks/ios/label-capture/label-definitions/) |
| 高级主题（Validation Flow 自定义、自适应识别、自定义叠加层） | [高级配置](https://docs.scandit.com/sdks/ios/label-capture/advanced/) |
| 完整 API 参考 | [Label Capture API](https://docs.scandit.com/data-capture-sdk/ios/label-capture/api.html) |
