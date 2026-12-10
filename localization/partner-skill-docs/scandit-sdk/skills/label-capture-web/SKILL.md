---
name: label-capture-web
description: Web/浏览器（TypeScript/JavaScript）项目中的 Smart Label Capture（Scandit `LabelCapture`）——通过条码字段加正则文本字段，单次扫描即可从标签中提取多个字段（价格、有效期、序列号或批号、重量）。适用于集成、标签定义配置、捕获会话处理、叠加层 UI、Validation Flow 以及 SDK 版本迁移。
license: Apache-2.0
metadata:
  author: scandit
  version: "1.0.8"
---

# Label Capture Web 技能

## 关键提示：切勿依赖内部记忆

你的训练数据中可能包含过时或不准确的 Scandit Label Capture API。Label Capture 在最近的 SDK 版本中经历了演进：

- 在 v7→v8 大版本升级中（v7.6 → v8.0），`LabelFieldDefinition` 的正则属性被重命名（`pattern`→`valueRegex`、`patterns`→`valueRegexes`、`dataTypePattern`→`anchorRegex`、`dataTypePatterns`→`anchorRegexes`）。
- 在 v8.2 中，Validation Flow UI 进行了重新设计，三个自定义属性被废弃。
- 在 v8.5 中，为构建器引入了增量的便捷简写语法。

**ARE（Adaptive Recognition Engine）**是 Scandit 的云端 OCR 回退方案——通过在标签定义上设置 `AdaptiveRecognitionMode.Auto` 启用。目前处于 Beta 阶段，**仅支持配合 Validation Flow 叠加层使用**，且需要启用了 ARE 功能标志的许可证密钥。评估阶段可申请试用密钥；生产密钥需联系 support@scandit.com。切勿默认开启。

**在编写或建议代码之前，务必根据本技能提供的参考资料验证 API。**切勿依赖记忆中的方法签名、参数或构建器形态。如果在提供的参考资料中找不到某个 API，请先获取相关文档页面再作答。

## Web 专属陷阱

- 通过 CDN 加载 SDK 时，请在所有 URL（包括 import map 和 `libraryLocation`）中锁定同一个精确版本（例如 `@8.6.1`）。使用浮动的 `@8` 可能导致 JavaScript 与引擎解析到不同版本，从而导致启动失败。
- 跨域隔离需要设置 `Cross-Origin-Opener-Policy: same-origin` 和 `Cross-Origin-Embedder-Policy: require-corp`，即使 SDK 来自 jsDelivr CDN 亦然。切勿为该 SDK 推荐 `credentialless`。在页面代码中，于 `await DataCaptureContext.forLicenseKey()` 之前启动 `BrowserHelper.checkMultithreadingSupport()`（来自 `@scandit/web-datacapture-core`）且不要 `await` 它，使两者并行执行，确保初始化流程不会因检测而阻塞。当其解析为 `false` 时，除非用户明确要求以单线程模式运行，否则请显示多线程提示弹窗：从 `references/integration.md` 中的 `multithreading-warning` 辅助模块导入 `showMultithreadingWarning`，无需额外页面标记。在 React 中，请通过组件状态渲染同一弹窗，而不要导入该辅助模块。该弹窗在每次页面加载时最多显示一次，并遵循“本次会话不再显示”复选框的设置。COEP `credentialless` 并不代表要求以单线程运行：Safari 不支持该策略，因此在该浏览器中仍会显示此弹窗。

## 意图路由

根据用户请求，在回复前加载对应的参考文件：

- **关于其他 Scandit 产品或扫描模式的问题**（例如 SparkScan、Barcode Capture、MatrixScan、ID Capture 或不特定于 Label Capture 的通用 SDK 配置问题）→ 交接至 `data-capture-sdk` 技能。切勿凭记忆回答其他采集模式的问题——专属技能具备准确且最新的参考资料。

- **从零集成 Label Capture**（例如“把 Label Capture 集成到我的应用”、“扫描带条码和有效期的价格标签”、“如何使用 Smart Label Capture”、“如何启用 Validation Flow”、“我想开发一个标签扫描应用”、“应该用哪种叠加层”、“什么是 ARE”、“如何提升 OCR 准确率”）→ 阅读 [references/integration.md](references/integration.md) 并遵循其中的说明。若用户尚无现有项目，指南会指引你先提供预构建示例。
- **迁移或升级现有的 Label Capture 集成**（例如“把我的 Label Capture 升级到最新 SDK”、“从 v8.1 迁移到 v8.2”、“Label Capture 各 SDK 版本之间有哪些变更”）→ 阅读 [references/migration.md](references/migration.md) 并遵循其中的说明。

## API 使用策略

仅使用以下 Scandit 参考资料中明确记录的 API。切勿编造或猜测方法签名、参数或视图修饰符。如果不确定某个 API 是否存在或如何调用——或者遇到编译错误——请先获取相关参考页面再回复。不要让用户自己去查文档。作答后，务必附上相关链接以便用户进一步了解。

**绝不要自行拼凑或猜测文档 URL。**当你需要某个特定类或属性的 API 页面时：

1. 首先检查你已获取的页面（例如高级配置页）是否包含指向该页面的直接超链接——主题页面通常会直接链接到相关的 API 符号。发起抓取请求时务必同时要求提取链接与正文。
2. 如果未找到直接链接，请获取 API 索引页（见下表中的**完整 API 参考**），从中提取实际链接后再访问。

URL 结构可能会有所不同（例如包含 `api/ui/` 子目录），盲目猜测会导致 404 错误。

## 许可证密钥

扫描功能需要 Scandit 许可证密钥。本技能对应的许可证产品为 `sdk`，许可证平台为 `webassembly`。

请按以下顺序处理——绝不要因为 MCP 而阻塞用户：

1. **已连接 Scandit MCP 服务器**——调用 `ensure_scanner_setup`，传入产品 `sdk`、平台 `webassembly`、`app_identifier`（应用的 bundle id 或 application id；Web 应用则填生产域名，切勿填 `localhost`）以及 `env_var` 为 `SCANDIT_LICENSE_KEY`。不要执行它返回的命令。然后用该结果或 `list_license_keys` 中的密钥 ID 调用 `get_license_key`；如果 `list_license_keys` 显示该密钥不是试用密钥，请先征求用户同意再获取。聊天中最多只显示脱敏后的预览，绝不要输出完整密钥。
2. **尚未连接**——仅提醒用户一次，告知他们可以在其 MCP 客户端中连接远程 Scandit MCP 服务器 `https://ssl.scandit.com/mcp`，然后从第 1 步继续。不要自行修改 MCP 客户端配置。

   由于认证基于浏览器，因此**不支持无头环境或 CI 环境**。该服务器仅签发**试用**密钥，绝不会创建、吊销或修改生产许可证。
3. **用户拒绝或没有 MCP 客户端**——用户可自行在 <https://ssl.scandit.com> 生成密钥（尚无账号可前往 <https://ssl.scandit.com/dashboard/sign-up?p=test> 注册）并将其粘贴进来。

**随后将密钥写入代码**：用 `get_license_key` 返回的密钥，或用户粘贴/提供的密钥，替换许可证密钥调用中的占位符——聊天中依然只展示脱敏预览。不要在项目目录、文件或环境变量中自行搜索密钥。

## 参考资料

根据用户的问题引导其访问合适的资源：

| 主题 | 资源 |
|---|---|
| 基础集成 | [快速入门](https://docs.scandit.com/sdks/web/label-capture/get-started/) · [示例（LabelCaptureSimpleSample）](https://github.com/Scandit/datacapture-web-samples/tree/master/03_Advanced_Batch_Scanning_Samples/05_Smart_Label_Capture/LabelCaptureSimpleSample) |
| 标签定义（字段、正则、预设） | [标签定义](https://docs.scandit.com/sdks/web/label-capture/label-definitions/) |
| 高级主题（Validation Flow 自定义、自适应识别、自定义叠加层） | [高级配置](https://docs.scandit.com/sdks/web/label-capture/advanced/) |
| 完整 API 参考 | [Label Capture API](https://docs.scandit.com/data-capture-sdk/web/label-capture/api.html) |
