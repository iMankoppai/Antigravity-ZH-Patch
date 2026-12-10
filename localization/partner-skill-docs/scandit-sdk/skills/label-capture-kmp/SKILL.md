---
name: label-capture-kmp
description: Kotlin Multiplatform（KMP）/ Compose Multiplatform 项目（`com.kmp.datacapture.label.*`，由 Android 和 iOS 共用的 shared commonMain）中的 Smart Label Capture（Scandit `LabelCapture`）——通过条码字段、正则文本字段或 Kotlin DSL，单次扫描即可从标签中提取多个字段（价格、有效期、序列号或批号、重量）。适用于集成、标签定义配置、捕获会话处理、共享视图托管、叠加层自定义和 Validation Flow——取代单平台 Android 或 iOS 技能。
license: Apache-2.0
metadata:
  author: scandit
  version: "1.0.4"
---

# Label Capture KMP 技能

## 关键提示：切勿依赖内部记忆

Scandit 的 Kotlin Multiplatform（KMP）SDK 是全新推出的：Label Capture 首次随 **SDK 8.6** 登陆 KMP。你的训练数据几乎肯定不包含关于此 API 的 KMP 专属知识，且可能将其与使用不同类型和包名的单平台 Android 或 iOS Label Capture API 混淆。切勿凭猜测重命名符号来移植 Android 或 iOS 代码片段。

- Kotlin 包名为 **`com.kmp.datacapture.label.*`**（`com.kmp.datacapture.label.capture`、`.definition`、`.ui.overlay`、`.adaptive`）——而非 `com.scandit.datacapture.label.*`（那是单平台 Android 包名）。
- Maven group 为 **`com.scandit.datacapture.kmp`**（产物包括 `core`、`barcode`、`label`、`label-compose`，以及模型容器附加组件 `label-text` 和 `price-label`）——既不是 `com.scandit.datacapture`（单平台 Android），也不是纯 CocoaPod/SPM 分发方式（单平台 iOS）。
- 模式通过 **`LabelCapture.forContext(dataCaptureContext, settings)`** 构造——而非 `LabelCapture.forDataCaptureContext(...)`（Android）或 Swift 初始化器。
- 字段定义使用共享的 `LabelDefinitionBuilder`（通过 `LabelCaptureSettingsBuilder().label(name) { ... }` 或顶层 `labelCaptureSettings { ... }` DSL）构建——正则设置方法从第一天起就是 **`setValueRegex(es)` / `setAnchorRegex(es)`**。KMP 上从未存在过旧版 `setPattern`/`setDataTypePattern` 时代（该更名发生在 KMP 诞生前的 Android 7.x→8.0 边界）——切勿编造或“迁移” KMP 正则更名历史。
- 许可证密钥占位符必须**严格**为 `-- ENTER YOUR SCANDIT LICENSE KEY HERE --`。
- iOS 嵌入方式使用 `DataCaptureView(dataCaptureContext:)` + `.toUIView()`；Android 嵌入方式使用 `DataCaptureView(context, dataCaptureContext)` + `.toAndroidView()`。两者都不是单平台 SDK 中的原生 Android `View` 或 `UIView` 构造函数。

**在编写或建议代码之前，务必根据 [`references/integration.md`](references/integration.md) 验证 API。**切勿依赖从单平台 Android/iOS Label Capture 技能中记忆的方法签名、参数或构建器形态。如果在提供的参考资料中找不到某个 API，请先获取相关文档页面再作答。

## 意图路由

根据用户请求，阅读 [`references/integration.md`](references/integration.md) 并跳转至相应章节后再作答：

- **在 KMP 共享模块中从零集成 Label Capture**（例如“把 Label Capture 集成到我的 Kotlin Multiplatform 应用”、“从 commonMain 扫描带条码和有效期的价格标签”、“通过单个共享模块为 Android 和 iOS 接入 Label Capture”）→ 阅读**前置条件（Prerequisites）**和**最小集成（Minimal Integration）**。注意交互式确认：在明确标签包含哪些字段前不要先写代码——先询问标签上有哪些信息（参考**标签定义与字段（Label definitions & fields）**中的字段目录）。
- **定义标签结构**（字段、正则、预设、预构建整张标签工厂）→ 阅读**标签定义与字段（Label definitions & fields）**。只要存在匹配的预构建字段/工厂，就优先于手写正则——与单平台技能规则一致。
- **读取捕获结果**（`CapturedLabel`、`LabelField`、`onSessionUpdated`、`asDate()`）→ 阅读**处理结果（Handling results）**。
- **自定义叠加层**（Basic Overlay 上的字段/标签画刷、通过 Advanced Overlay 添加悬浮 AR 视图、Validation Flow 或 Beta 版 Adaptive Recognition / Receipt Scanning 叠加层）→ 阅读**叠加层（Overlays）**。
- **使用 Compose Multiplatform 构建 UI**（`LabelCaptureView` 可组合函数、`rememberLabelCapture`、`LabelOverlayStyle`），而非各平台专属 `DataCaptureView` 宿主 → 阅读 **Compose Multiplatform**。
- **生命周期、销毁清理或“相机在后台继续运行”** → 阅读**生命周期与销毁（Lifecycle & Teardown）**。
- **故障排查**（启动崩溃、预览黑屏、扫描无结果、Compose 重组抖动）→ 阅读**常见陷阱（Pitfalls）**。

## API 使用策略

仅使用 [`references/integration.md`](references/integration.md) 或下方链接的 Scandit KMP 参考资料中明确记录的 API。切勿编造或猜测方法签名、参数或构建器形态——也不要假设单平台 Android/iOS 的 Label Capture API 在 KMP 上原封不动存在；KMP 接口是独立的 `expect`/`actual` 层，拥有自身形态（例如没有 `ApplySettingsAsync`，没有 `RecommendedCameraSettings` 属性——仅有 `createRecommendedCameraSettings()`）。如果不确定某个 API 是否存在或如何调用——或者遇到编译错误——请先获取相关参考页面再回复。不要让用户自己去查文档。作答后，务必附上相关链接以便用户进一步了解。

**绝不要自行拼凑或猜测文档 URL。**当你需要某个特定类或属性的 API 页面时：

1. 首先检查你已获取的页面是否包含指向该页面的直接超链接。
2. 如果未找到直接链接，请获取下方的**完整 API 参考**索引页，提取实际链接后再访问。

URL 结构可能会有所不同，盲目猜测会导致 404 错误。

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
| 基础集成 | [简介](https://docs.scandit.com/sdks/kmp/label-capture/intro/) · [快速入门](https://docs.scandit.com/sdks/kmp/label-capture/get-started/) |
| 标签定义（字段、正则、预设） | [标签定义](https://docs.scandit.com/sdks/kmp/label-capture/label-definitions/) |
| 叠加层（Basic / Advanced / Validation Flow / Adaptive Recognition） | [`references/integration.md`](references/integration.md) · [高级配置](https://docs.scandit.com/sdks/kmp/label-capture/advanced/) |
| Compose Multiplatform | [`references/integration.md`](references/integration.md) · [核心概念](https://docs.scandit.com/sdks/kmp/core-concepts/) |
| 核心概念（上下文、相机、视图） | [核心概念](https://docs.scandit.com/sdks/kmp/core-concepts/) |
