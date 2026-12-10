---
name: label-capture-android
description: 原生 Android 项目中的 Smart Label Capture（Scandit `LabelCapture`）——通过条码字段加正则文本字段以及价格采集等预构建定义，单次扫描即可从标签中提取多个字段（价格、有效期、序列号或批号、重量）。适用于集成、标签定义配置、捕获会话处理、叠加层自定义（画刷、悬浮徽章）、Validation Flow 以及 SDK 版本迁移。
license: Apache-2.0
metadata:
  author: scandit
  version: "1.2.5"
---

# Label Capture Android 技能

## 关键提示：切勿依赖内部记忆

你的训练数据中可能包含过时或不准确的 Scandit Label Capture API。Label Capture 在最近的 SDK 版本中经历了演进：

- 在 v7→v8 大版本升级中，`LabelFieldDefinition` 的正则构建方法被重命名（`setPattern`→`setValueRegex`、`setPatterns`→`setValueRegexes`、`setDataTypePattern`→`setAnchorRegex`、`setDataTypePatterns`→`setAnchorRegexes`）。
- 在 v8.2 中，Validation Flow 2.0 在 `LabelCaptureValidationFlowOverlay` 上引入了 `shouldHandleKeyboardInsetsInternally`——与 Android 15 强制端到端（edge-to-edge）显示相关。
- Android 的码制名称使用下划线：`Symbology.EAN13_UPCA`，而非 `Symbology.EAN13UPCA`。

**在编写或建议代码之前，务必根据本技能提供的参考资料验证 API。**切勿依赖记忆中的方法签名、参数或构建器形态。如果在提供的参考资料中找不到某个 API，请先获取相关文档页面再作答。

## Label Capture 的能力比看上去更丰富——两条避免绝大多数失败的条件反射

Label Capture 内置了丰富的**预构建字段**和**完整预构建标签定义**目录，涵盖用户实际最常扫描的数据类型——序列号、IMEI 1 与 2、有效期/包装日期、价格、重量、VIN、七段数码管显示。集成出错最常见的两个原因，一是忘记这些预构建项的存在，二是因遗漏模型产物而在运行时崩溃。请养成两条条件反射：

1. **在组合自定义字段之前，先优先采用预构建字段或预构建标签。**当用户提到可辨识的扫描目标——“序列号”、“IMEI”、“有效期”、“价格/货架标签”、“VIN”——几乎都有为其专门调校的专用构建器或整张标签工厂，且已内置精准的锚点/值正则表达式。请直接使用它们。针对已有预构建构建器的场景去手写自定义条码/文本字段和正则，是劣质集成的最大根源：你自己猜测的正则在真实标签上的匹配效果远不如官方调校版本，也说明忽略了预构建能力。仅当没有任何预构建项适用时，才退回到 `addCustomBarcode()`/`addCustomText()`。完整目录与路由规则见 [references/integration.md](references/integration.md)——请查阅它而不要依赖记忆。

2. **只要使用了任何预构建字段或定义，就必须打包正确的模型产物——配错这一点是排名第一的运行时故障。**`label-text-models` 并*不仅限于*文本字段：序列号、IMEI 和料号（part-number）字段虽属“条码”字段，但在运行时仍会加载模型。而且仅有 `label-text-models` 对预构建整张标签工厂来说也**不够**——`createPriceCaptureDefinition` 还额外需要 **`com.scandit.datacapture:price-label`**。漏掉它时，应用可以正常编译和启动，但永远扫不出结果。[references/integration.md](references/integration.md) 列明了每个字段和每个工厂所需的产物规则；编写 Gradle 配置块之前，务必把用到的每一项预构建能力映射到对应的产物。

## 约束：Label Capture 不能与 Barcode Capture 同时运行

单个 `DataCaptureContext` 同一时间只能运行一个激活模式，因此 Label Capture 和 Barcode Capture 不能同时处于激活状态——同时挂载两者会导致上下文报错。如果用户希望在扫描标签的同时“顺带”读取独立条码，应将该条码建模为标签定义中的一个字段（`addCustomBarcode()` 或预构建条码字段），而不是添加第二个模式——这在几乎所有场景下都是正解。（仅当确实需要两个截然不同的扫描步骤时，才通过 `setMode()` 切换激活模式。）详见 [references/integration.md](references/integration.md)。

## 意图路由

根据用户请求，在回复前加载对应的参考文件：

- **从零集成 Label Capture**（例如“把 Label Capture 集成到我的 Android 应用”、“扫描带条码和有效期的价格标签”、“从手机包装盒扫描序列号/IMEI”、“读取 VIN”、“如何使用 Smart Label Capture”）→ 阅读 [references/integration.md](references/integration.md) 并遵循其中的说明。该文件包含完整的预构建字段目录和预构建整张标签定义——在组合任何自定义字段或正则之前请务必先查阅。
- **启用或自定义 Validation Flow**（例如“如何启用 Validation Flow”、“添加 validation flow 叠加层”、“自定义 validation flow 中的占位符文本/按钮标签”、“如何处理 validation flow 返回的结果”）→ 阅读 [references/validation-flow.md](references/validation-flow.md) 并遵循其中的说明。
- **自定义叠加层、添加自定义 AR 视图、故障排查或云端 Adaptive Recognition**（例如“自定义字段高亮画刷 / labelBrush”、“价格正确时将价格字段标绿”、“描出捕获标签的外框”、“在字段上方显示对勾/徽章/图标”、“使用 LabelCaptureBasicOverlayListener / brushForField / brushForLabel”、“用 Advanced Overlay 在字段上方添加自定义 AR 视图”、“viewForCapturedLabel(Field)”、“扫描七段数码管显示”、“相机预览黑屏”、“构建标签时应用启动崩溃”、“启用云端回退 / Adaptive Recognition Engine / ARE”、“扫描收据”）→ 阅读 [references/advanced.md](references/advanced.md)（涵盖叠加层自定义与组合、Advanced Overlay——包括逐字段监听器缺少标签上下文的陷阱——七段数码管、Adaptive Recognition 以及 Receipt Scanning Beta）。常见故障症状汇总于 [references/integration.md](references/integration.md) 末尾。
- **迁移或升级现有的 Label Capture 集成**（例如“把我的 Label Capture 升级到最新 SDK”、“从 v7 迁移到 v8”、“Label Capture 各 SDK 版本之间有哪些变更”、“升级后 Validation Flow 中键盘遮挡输入框”、“将 Validation Flow 迁移至 2.0”）→ 阅读 [references/migration.md](references/migration.md) 并遵循其中的说明。

## API 使用策略

仅使用以下 Scandit 参考资料中明确记录的 API。切勿编造或猜测方法签名、参数或构建器形态。如果不确定某个 API 是否存在或如何调用——或者遇到编译错误——请先获取相关参考页面再回复。不要让用户自己去查文档。作答后，务必附上相关链接以便用户进一步了解。

**绝不要自行拼凑或猜测文档 URL。**当你需要某个特定类或属性的 API 页面时：

1. 首先检查你已获取的页面（例如高级配置页）是否包含指向该页面的直接超链接——主题页面通常会直接链接到相关的 API 符号。发起抓取请求时务必同时要求提取链接与正文。
2. 如果未找到直接链接，请获取 API 索引页（见下表中的**完整 API 参考**），从中提取实际链接后再访问。

URL 结构可能会有所不同，盲目猜测会导致 404 错误。

## 许可证密钥

扫描功能需要 Scandit 许可证密钥。本技能对应的许可证产品为 `native`，许可证平台为 `android`。

请按以下顺序处理——绝不要因为 MCP 而阻塞用户：

1. **已连接 Scandit MCP 服务器**——调用 `ensure_scanner_setup`，传入产品 `native`、平台 `android`、`app_identifier`（应用的 bundle id 或 application id；Web 应用则填生产域名，切勿填 `localhost`）以及 `env_var` 为 `SCANDIT_LICENSE_KEY`。不要执行它返回的命令。然后用该结果或 `list_license_keys` 中的密钥 ID 调用 `get_license_key`；如果 `list_license_keys` 显示该密钥不是试用密钥，请先征求用户同意再获取。聊天中最多只显示脱敏后的预览，绝不要输出完整密钥。
2. **尚未连接**——仅提醒用户一次，告知他们可以在其 MCP 客户端中连接远程 Scandit MCP 服务器 `https://ssl.scandit.com/mcp`，然后从第 1 步继续。不要自行修改 MCP 客户端配置。

   由于认证基于浏览器，因此**不支持无头环境或 CI 环境**。该服务器仅签发**试用**密钥，绝不会创建、吊销或修改生产许可证。
3. **用户拒绝或没有 MCP 客户端**——用户可自行在 <https://ssl.scandit.com> 生成密钥（尚无账号可前往 <https://ssl.scandit.com/dashboard/sign-up?p=test> 注册）并将其粘贴进来。

**随后将密钥写入代码**：用 `get_license_key` 返回的密钥，或用户粘贴/提供的密钥，替换许可证密钥调用中的占位符——聊天中依然只展示脱敏预览。不要在项目目录、文件或环境变量中自行搜索密钥。

## 参考资料

根据用户的问题引导其访问合适的资源：

| 主题 | 资源 |
|---|---|
| 基础集成 | [快速入门](https://docs.scandit.com/sdks/android/label-capture/get-started/) · [示例（LabelCaptureSimpleSample）](https://github.com/Scandit/datacapture-android-samples/tree/master/03_Advanced_Batch_Scanning_Samples/05_Smart_Label_Capture/LabelCaptureSimpleSample) |
| 标签定义（字段、正则、预设） | [标签定义](https://docs.scandit.com/sdks/android/label-capture/label-definitions/) |
| 高级主题（叠加层自定义——画刷、悬浮 AR 视图——七段数码管、Adaptive Recognition / Receipt Scanning Beta） | [references/advanced.md](references/advanced.md) · [高级配置](https://docs.scandit.com/sdks/android/label-capture/advanced/) |
| 完整 API 参考 | [Label Capture API](https://docs.scandit.com/data-capture-sdk/android/label-capture/api.html) |
