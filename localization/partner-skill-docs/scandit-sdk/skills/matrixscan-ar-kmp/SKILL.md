---
name: matrixscan-ar-kmp
description: Kotlin Multiplatform（KMP）项目（`com.scandit.datacapture.kmp` 包、`com.kmp.datacapture.*` 导入）中的 MatrixScan AR（Barcode AR、BarcodeAr、Scandit KMP）——在共享 commonMain 代码中结合 Android/iOS 宿主及 Compose Multiplatform BarcodeArView，同时扫描多个条码并叠加 AR 高亮和标注。适用于集成、扫描设置、已跟踪条码处理、高亮与标注提供器或故障排查。
license: Apache-2.0
metadata:
  author: scandit
  version: "1.0.3"
---

# MatrixScan AR KMP 技能

## 关键提示：切勿依赖内部记忆

Scandit 的 Kotlin Multiplatform（KMP）SDK 是全新推出的，随 8.6 版本发布。你的训练数据几乎肯定早于它，对其 API 的可靠知识为**零**——切勿将其与你所熟悉的 Android 或 iOS 原生 SDK 进行模式套用。KMP API 的包名为 `com.kmp.datacapture.*`（而非 `com.scandit.datacapture.*`），且接口形态在多处与两个原生 SDK 存在差异（详见下文）。

**在编写或建议代码之前，务必根据本技能提供的参考资料验证 API。**切勿依赖记忆中的方法签名、参数或属性名。如果在提供的参考资料中找不到某个 API，请先获取相关文档页面再作答。

值得特别注意的 KMP 专属陷阱：

- **单一扁平包，而非原生的多层子包拆分。**所有 BarcodeAr 类型——模式、设置、视图、视图设置、监听器、会话、全部高亮、全部标注、全部提供器、UI 监听器、反馈、过滤器——都位于单个包 `com.kmp.datacapture.barcode.ar` 中。切勿编造原生 Android 的 `ar.capture` / `ar.ui` / `ar.ui.highlight` / `ar.ui.annotations` / `ar.ui.annotations.info` 子包拆分——KMP 没有这种拆分。
- **工厂方法，而非构造函数。**`BarcodeAr.forContext(dataCaptureContext, settings)` 是 `companion object` 工厂函数——不是公开构造函数，也不是原生 Android 的 `BarcodeAr(context, settings)` 直接构造模式。
- **设置通过工厂方法构建，而非 `X()`。**`BarcodeArSettings.barcodeArSettings()` 和 `BarcodeArViewSettings.barcodeArViewSettings()` 均为伴生工厂函数。在 KMP 中，`BarcodeArSettings` 和 `BarcodeArViewSettings` 均没有公开无参构造函数。
- **`BarcodeArView` 在各平台侧构造，而非共享代码中。**`BarcodeArView` 是一个 `expect class`，各平台的构造函数不同：Android 接收 `(context, barcodeAr, viewSettings)`，iOS 接收 `(barcodeAr, viewSettings)`——iOS 不需要 `Context`。共享代码（`commonMain`）无法直接构造它；由 Android 宿主传入 Android 上下文构造、iOS 宿主不传上下文构造，两者再将得到的实例交给共享代码（例如 `registerView(view: BarcodeArView)` 函数）以接入提供器并启动扫描。通过 `view.toAndroidView()`（Android，返回 `android.view.View`）或 `view.toUIView()`（iOS，返回 `UIView`）嵌入底层平台视图。
- **KMP 的 `BarcodeArView` 始终自行管理相机。**与原生 Android（通过视图构造函数传入 `Camera`/`CameraSettings`）不同，KMP 视图在包括 Android 在内的所有平台上都在内部构造和管理相机。`BarcodeAr.recommendedCameraSettings()` 仅作参考/文档用途——共享代码中没有可向视图应用自定义 `CameraSettings` 的钩子。
- **生命周期仅为 `start()` / `pause()` / `stop()` / `reset()`——没有其他方法。**不存在原生 Android 那样独立的 `onResume()`/`onPause()`/`onDestroy()` 拆分；KMP 视图将其整合为 `start()`（启动/恢复）、`pause()`（临时挂起，可恢复）和 `stop()`（终结销毁——调用后视图不可复用）。调用 `reset()` 可清除缓存的高亮/标注并重新查询提供器（例如切换扫描模式后）。
- **提供器回调是普通 Kotlin Lambda，而非 `Callback` 接口。**`BarcodeArHighlightProvider.highlightForBarcode(barcode, callback)` 和 `BarcodeArAnnotationProvider.annotationForBarcode(barcode, callback)` 接收 `callback: (BarcodeArHighlight?) -> Unit` / `(BarcodeArAnnotation?) -> Unit`——请作为函数直接调用（`callback(highlight)`），而非像原生 Android 那样写 `callback.onData(highlight)`。两个回调均不接收 `Context` 参数——KMP 高亮/标注构造函数也无需 `Context`（例如 `BarcodeArRectangleHighlight(barcode)`，而非 `BarcodeArRectangleHighlight(context, barcode)`）。
- **`BarcodeArViewUiListener.onHighlightForBarcodeTapped` 没有 `View` 参数**——签名为 `onHighlightForBarcodeTapped(barcodeAr, barcode, highlight)`，不同于原生 Android 还额外传入高亮 `View` 的 4 参数版本。
- 码制名称使用下划线，与原生 Android 一致：`Symbology.EAN13_UPCA`、`Symbology.CODE128`——而非驼峰命名。
- `BarcodeArSettings` 中默认禁用所有码制。仅启用应用所需的码制有助于提升跟踪性能。
- 颜色通过 `Color.fromRgba(r, g, b, a)`（来自 `com.kmp.datacapture.core.common`）构建——而非原生平台颜色整型。图标通过 `ScanditIcon.builder()...build()`（来自 `com.kmp.datacapture.core.ui`）构建——而非直接构造函数。
- 许可证密钥占位符必须严格为 `-- ENTER YOUR SCANDIT LICENSE KEY HERE --`。
- **文档中未记录 KMP 支持 `BarcodeArCustomAnnotation` 或 `BarcodeArCustomHighlight` 类型。**切勿在 KMP 上推荐自定义绘制视图的高亮或标注方案；请引导用户改用内置高亮/标注类型（矩形/圆形高亮，信息/状态图标/弹出菜单/响应式标注）以及画刷/图标自定义能力。

## 意图路由

根据用户请求，在回复前加载对应的参考文件：

- **从零集成 BarcodeAr 或扩展现有集成**（例如“把 MatrixScan AR 集成到我的 KMP 应用”、“在 Kotlin Multiplatform 中配置条码 AR 扫描”、“如何在 Compose Multiplatform 中使用 BarcodeAr”、“如何在已跟踪条码上显示高亮”、“如何显示信息标注”、“如何过滤已跟踪条码”）→ 阅读 [`references/integration.md`](references/integration.md) 并遵循其中的说明。

## API 使用策略

仅使用以下 Scandit 参考资料中明确记录的 API。切勿编造或猜测方法签名、参数或属性名。如果不确定某个 API 是否存在或如何调用——或者遇到编译错误——请先获取相关参考页面再回复。不要让用户自己去查文档。作答后，务必附上相关链接以便用户进一步了解。

**绝不要自行拼凑或猜测文档 URL。**当你需要某个特定类或属性的 API 页面时：
1. 首先检查你已获取的页面是否包含指向该页面的直接超链接——主题页面通常会直接链接到相关的 API 符号。发起抓取请求时务必同时要求提取链接与正文。
2. 如果未找到直接链接，请获取 API 索引页（见下表中的**完整 API 参考**），从中提取实际链接后再访问。

URL 结构可能会有所不同（例如包含 `api/ui/` 子目录），盲目猜测会导致 404 错误。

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
| 快速入门 | [简介](https://docs.scandit.com/sdks/kmp/matrixscan-ar/intro/) · [快速入门](https://docs.scandit.com/sdks/kmp/matrixscan-ar/get-started/) |
| 高级主题（自定义高亮、标注、点击交互、通知、过滤器） | [`references/integration.md`](references/integration.md) |
| Compose Multiplatform | [核心概念](https://docs.scandit.com/sdks/kmp/core-concepts/) |
| 核心概念（上下文、相机、视图） | [核心概念](https://docs.scandit.com/sdks/kmp/core-concepts/) |
