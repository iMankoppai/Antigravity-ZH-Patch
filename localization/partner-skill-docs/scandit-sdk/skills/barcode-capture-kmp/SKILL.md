---
name: barcode-capture-kmp
description: 使用 Scandit KMP SDK（`com.kmp.datacapture.*` 导入）在 Kotlin Multiplatform（KMP）和 Compose Multiplatform 项目中集成 Scandit Barcode Capture（`BarcodeCapture`）——不含预构建 SparkScan UI 的底层、完全可控单条码扫描模式。适用于集成、扫描设置、共享代码结果处理、叠加层与取景器自定义或故障排查。
license: Apache-2.0
metadata:
  author: scandit
  version: "1.0.3"
---

# Barcode Capture KMP 技能

## 关键提示：切勿依赖内部记忆

Scandit 的 Kotlin Multiplatform（KMP）SDK 是全新推出的，随 8.6 版本发布。你的训练数据几乎肯定早于它，对其 API 的可靠知识为**零**——切勿将其与你所熟悉的 Android 或 iOS 原生 SDK 进行模式套用。KMP API 的包名为 `com.kmp.datacapture.*`（而非 `com.scandit.datacapture.*`），且接口形态在多处与两个原生 SDK 存在差异（详见下文）。

**在编写或建议代码之前，务必根据本技能提供的参考资料验证 API。**切勿依赖从任何其他 Scandit 平台记忆的方法签名、参数或属性名。如果在提供的参考资料中找不到某个 API，请先获取相关文档页面再作答。

值得特别注意的 KMP 专属陷阱：
- 导入根包为 `com.kmp.datacapture.*`——例如 `com.kmp.datacapture.barcode.capture.BarcodeCapture`、`com.kmp.datacapture.core.capture.DataCaptureContext`。切勿在 KMP 代码中编写 `com.scandit.datacapture.*`。
- `BarcodeCaptureSettings` 没有公开构造函数——请使用工厂方法 `BarcodeCaptureSettings.barcodeCaptureSettings()`（或带采集预设的重载）。直接写 `BarcodeCaptureSettings()` 会导致编译错误。
- `codeDuplicateFilter` 在 KMP 上是普通 `Long` 类型——**不是** `TimeInterval`（iOS/Android 原生类型），也**不是** `.NET TimeSpan`。不要将其包装在任何时长类型中。
- 监听器接口为 `BarcodeCaptureListener`，其中 `onBarcodeScanned(barcodeCapture, session, data)` 和 `onSessionUpdated(barcodeCapture, session, data)` 是必须实现的两个方法；`onObservationStarted`/`onObservationStopped` 具有空默认实现，可按需覆写。`FrameData` 参数名为 `data`。
- 创建工厂为 `BarcodeCapture.forContext(dataCaptureContext, settings)`——既不是 `forDataCaptureContext`（Android 原生），也不是直接调用构造函数。
- `Camera.getDefaultCamera(BarcodeCapture.createRecommendedCameraSettings())` 会直接传入推荐的相机设置——初始配置无需额外调用 `applySettings`。
- 构建相机预览视图（`DataCaptureView`）在**构造签名上存在平台差异**：Android 的构造函数接收 `(context: android.content.Context, dataCaptureContext: DataCaptureContext?)`；iOS 的构造函数仅接收 `(dataCaptureContext: DataCaptureContext?)`。共享的 `commonMain` 代码无法直接构造 `DataCaptureView`——必须由各平台宿主分别构造后传递给共享的 `setup` 函数。
- 嵌入原生视图的方式：Android 在 Compose 的 `AndroidView` 工厂（或普通 `ViewGroup`）中使用 `view.toAndroidView(): View` 扩展函数；iOS 在 `UIViewRepresentable` 中使用 `view.toUIView(): UIView`。它们是*唯一*受支持的桥接方法——切勿在应用代码中调用 `toNative()`（它设为公开仅因 Kotlin 的 `internal` 无法跨越 KMP SDK 的多个模块）。
- `BarcodeCaptureOverlay.withBarcodeCaptureForView(barcodeCapture, view)` 在概念上将叠加层关联到指定的 `DataCaptureView`，但该工厂仅负责构造叠加层，你仍必须自行调用 `view.addOverlay(overlay)`。此外还有 `BarcodeCaptureOverlay.withBarcodeCapture(barcodeCapture)`（不绑定视图），用于以声明式列表接收叠加层的 Compose 可组合函数。
- 销毁顺序至关重要，且没有 `onDestroy` 回调：`barcodeCapture.isEnabled = false` → `barcodeCapture.removeListener(this)` → `dataCaptureContext.removeMode(barcodeCapture)` → `camera?.switchToDesiredState(FrameSourceState.OFF)`。跳过 `removeMode` 会使该模式在页面切换后仍挂载在共享上下文上，从而降低性能。
- **KMP 不提供 `LaserlineViewfinder`**——KMP 取景器包中仅包含 `RectangularViewfinder` 和 `AimerViewfinder`。切勿为 KMP 应用推荐使用激光线取景器。
- 许可证密钥占位符必须严格为 `-- ENTER YOUR SCANDIT LICENSE KEY HERE --`（与官方示例一致）。请使用此精确字符串，不要换成其他占位符。
- 在 Compose Multiplatform 上，`BarcodeCapture` **没有专用的 `-compose` 可组合函数**（与 SparkScan、BarcodeCount、BarcodeFind、BarcodeAr、BarcodePick 不同）。请使用基础 `core-compose` 的 `DataCaptureView` 可组合函数并传入 `overlays = listOf(overlay)`——不要寻找 `BarcodeCaptureView` 可组合函数，它并不存在。
- Compose 中的叠加层实例必须使用 `remember` 缓存。`core-compose` 的 `DataCaptureView` 可组合函数会在每次重组时按内容/引用相等性对 `overlays` 做差异比对；如果在每次重组时内联新建 `BarcodeCaptureOverlay`，会导致持续的移除与重新添加抖动（产生肉眼可见的闪烁）。
- 在 Android 上启动相机之前，必须在运行时请求 `CAMERA` 权限（仅在清单中声明是不够的）——请参考官方示例 `HomeScreen.kt` 中的权限启动器模式。在 iOS 上，`Info.plist` 中的 `NSCameraUsageDescription` 会在首次使用相机时自动触发系统权限弹窗。

## 意图路由

根据用户请求，在回复前加载对应的参考文件：

- **从零集成 BarcodeCapture、配置设置、自定义反馈、添加取景器、处理扫描结果、接入 Compose Multiplatform 视图或在扫描后执行异步操作**（例如“把 BarcodeCapture 集成到我的 KMP 应用”、“在共享模块中配置条码扫描”、“如何在 Compose Multiplatform 中使用 BarcodeCapture”、“过滤重复扫描”、“关闭提示音”、“添加取景器”、“查询条码时暂停扫描”）→ 阅读 [`references/integration.md`](references/integration.md) 并遵循其中的说明。

## API 使用策略

仅使用以下 Scandit 参考资料中明确记录的 API。切勿编造或猜测方法签名、参数或属性名——也绝不要在未核实 KMP 是否同样适用的情况下，直接套用 Android 原生或 iOS 原生 SDK 的签名。如果不确定某个 API 是否存在或如何调用——或者遇到编译错误——请先获取相关参考页面再回复。不要让用户自己去查文档。作答后，务必附上相关链接以便用户进一步了解。

**绝不要自行拼凑或猜测文档 URL。**当你需要某个特定类或属性的 API 页面时：
1. 首先检查你已获取的页面是否包含指向该页面的直接超链接——主题页面通常会直接链接到相关的 API 符号。发起抓取请求时务必同时要求提取链接与正文。
2. 如果未找到直接链接，请获取 API 索引页（见下表中的**完整 API 参考**），从中提取实际链接后再访问。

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
| 快速入门 | [快速入门](https://docs.scandit.com/sdks/kmp/barcode-capture/get-started/) |
| 配置码制 | [配置条码码制](https://docs.scandit.com/sdks/kmp/barcode-capture/configure-barcode-symbologies/) |
| Compose Multiplatform | [核心概念](https://docs.scandit.com/sdks/kmp/core-concepts/) |
| 核心概念（上下文、相机、视图） | [核心概念](https://docs.scandit.com/sdks/kmp/core-concepts/) |
