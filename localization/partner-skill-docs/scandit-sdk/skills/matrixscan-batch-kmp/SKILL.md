---
name: matrixscan-batch-kmp
description: Kotlin Multiplatform（KMP）项目（`com.scandit.datacapture.kmp` 包、`com.kmp.datacapture.*` 导入）中的 MatrixScan Batch（MatrixScan、BarcodeBatch、Scandit KMP）—— 在共享 commonMain 代码中配合 Android/iOS 宿主和 Compose Multiplatform DataCaptureView 同时追踪和扫描多个条码。适用于集成、设置与码制、被追踪条码处理、叠加层自定义、生命周期或故障排查。
license: Apache-2.0
metadata:
  author: scandit
  version: "1.0.3"
---

# MatrixScan Batch KMP 技能

## 重要提示：不要轻信内部知识

Scandit 的 Kotlin Multiplatform（KMP）SDK 是全新发布的，自 8.6 版本起推出。你的训练数据几乎肯定早于它发布的时间，且对其 API **毫无**可靠了解 —— 切勿拿你熟悉的 Android 或 iOS 原生 SDK 去套用模式。KMP API 的包名为 `com.kmp.datacapture.*`（**而非** `com.scandit.datacapture.*`），其形态在若干关键点上与两个原生 SDK 均存在差异（见下文）。

**在编写或建议代码之前，务必先对照本技能提供的参考文档核实 API。** 不要依赖记忆中的方法签名、参数或属性名。如果在提供的参考文档中找不到某个 API，请先获取对应的文档页面再作答。

值得重点留意的 KMP 专属注意事项：

- **使用工厂函数，而非构造函数。** `BarcodeBatch.forContext(dataCaptureContext, settings)` 是一个 `companion object` 工厂函数 —— 它不是公共构造函数，也不同于原生 Android 的 `BarcodeBatch.forDataCaptureContext(context, settings)` 命名。
- **通过工厂构建设置，而非 `X()`。** `BarcodeBatchSettings.barcodeBatchSettings()` 是一个伴生工厂函数。在 KMP 中，`BarcodeBatchSettings` 没有公共无参构造函数。
- **叠加层始终需要显式调用 `view.addOverlay(overlay)`。** 与原生 Android 的 `BarcodeBatchBasicOverlay.newInstance(mode, view)` 会自动将自身添加到视图不同，KMP 的工厂函数不会代你附加叠加层 —— 无论使用哪个工厂，参考示例总是在创建叠加层后调用 `view.addOverlay(overlay)`：
  - `BarcodeBatchBasicOverlay.withBarcodeBatch(barcodeBatch)` —— 不接收视图；必须调用 `addOverlay`。
  - `BarcodeBatchBasicOverlay.withBarcodeBatchForView(barcodeBatch, view)` —— 虽接收视图，但仍需要显式调用 `addOverlay`。
  - `BarcodeBatchAdvancedOverlay.withBarcodeBatch(barcodeBatch)` —— **唯一的**高级叠加层工厂（没有 `ForView` 变体）；必须调用 `addOverlay`。
- **`BarcodeBatchBasicOverlayListener` 通过函数绑定，而非属性。** 请调用 `overlay.setListener(this)` —— 在 KMP 中，`BarcodeBatchBasicOverlay` 没有可设置的 `overlay.listener` 属性（不同于原生 Android 的 `overlay.listener = this`）。`BarcodeBatchAdvancedOverlay` 则正好相反：它暴露了一个真正可设置的属性 `advancedOverlay.listener = this`。切勿混淆这两种模式。
- **创建时没有任何工厂可以设置叠加层样式。** 原生 Android/iOS 提供了三参数重载 `newInstance(mode, view, style)`，用于在构造时选择 `BarcodeBatchBasicOverlayStyle.DOT`。KMP 的 `withBarcodeBatch` / `withBarcodeBatchForView` 工厂**不接收样式参数**，且 `overlay.style` 是只读属性。就当前的 KMP API 而言，尚无公开文档记录的方式可以构造 DOT 样式的叠加层 —— 所有叠加层创建时均采用默认的 FRAME 样式。请如实告知用户这是已知的 KMP 能力缺口，切勿臆造样式参数或 `setProperty("style", …)` 之类的变通写法。
- **KMP 的 `BarcodeBatch` 确实提供 `createRecommendedCameraSettings()`**，与原生 Android/Flutter 保持一致 —— 这是一个真实且有文档记载的 `companion object` 方法（`BarcodeBatch.createRecommendedCameraSettings(): CameraSettings`）。不要假定它缺失；仅当应用有特定理由需要覆盖默认配置（例如为小尺寸/远距离条码设置更高的 `preferredResolution`）时，才自行构建自定义 `CameraSettings()`。
- **`Camera.getDefaultCamera(...)` 返回 `Camera?`** —— 使用前务必进行空值检查。
- **销毁清理使用 `dataCaptureContext.removeMode(barcodeBatch)`**，而非 `removeCurrentMode()`。
- **`viewForTrackedBarcode` 返回 `NativeView?`**，这是一个 KMP 的 `expect`/`actual` 类型别名，在 Android 上直接解析为 `android.view.View`，在 iOS 上直接解析为 `UIView` —— 无需包装类型，也无需强制转换。由于 `commonMain` 无法直接构造 `android.view.View` 或 `UIView`，请在平台代码中构建平台视图（或通过平台宿主提供的 lambda 创建）。
- **KMP 上的 `Feedback` 没有公共构造函数。** 请通过 `Feedback.defaultFeedback()` 构建它，再按需覆盖其 `sound` / `vibration` 属性 —— KMP 中不存在类似原生 Android 的双参数 `Feedback(vibration, sound)` 构造函数。`BarcodeBatch` 依然不会自动发出反馈；请自行在 `onSessionUpdated` 中调用 `feedback.emit()`。
- **按条码自定义画刷和 `BarcodeBatchAdvancedOverlay` 均需要 MatrixScan AR 附加组件许可证** —— 与原生 Android/iOS 的要求一致。
- **`didTapViewForTrackedBarcode`（高级叠加层的点击回调）不属于 KMP 的 `BarcodeBatchAdvancedOverlayListener`。** 它仅存在于 web/cordova/react-native/flutter/capacitor 平台。切勿在 KMP 中提供该回调。
- 码制名称使用下划线，与原生 Android 相同：`Symbology.EAN13_UPCA`、`Symbology.CODE128`、`Symbology.QR` —— 而非驼峰命名。
- `BarcodeBatchSettings` 中默认禁用所有码制。请仅启用应用所需的码制，以保持较高的追踪性能。
- 许可证密钥占位符必须严格为 `-- ENTER YOUR SCANDIT LICENSE KEY HERE --`。

## 意图路由

根据用户的请求，在回复之前先加载对应的参考文件：

- **从零开始集成 BarcodeBatch，或扩展现有集成**（例如“在我的 KMP 应用中添加 MatrixScan Batch”、“在 Kotlin Multiplatform 中追踪多个条码”、“如何高亮显示被追踪的条码”、“如何在每个被追踪的条码上方显示 AR 气泡/信息视图”、“如何在 Compose Multiplatform 中使用 BarcodeBatch”、“响应离开画面的条码”、“追踪到新条码时发出提示音”）→ 阅读 [`references/integration.md`](references/integration.md) 并遵循其中的说明。

## API 使用策略

仅使用下方 Scandit 参考文档中明确记录的 API。不要臆造或猜测方法签名、参数或属性名。如果不确定某个 API 是否存在或如何调用 —— 或者遇到编译错误 —— 请在回复前先获取相应的参考页面。不要让用户自己去查文档。作答完成后，务必附上相关链接，方便用户进一步查阅。

**切勿自行拼接或猜测文档 URL。** 当你需要查找某个特定类或属性的 API 页面时：
1. 首先检查你已获取的页面是否包含指向该目标的直接超链接 —— 主题页面通常会直接链接到相关的 API 符号。在获取页面的提示中，务必同时请求正文内容和链接。
2. 如果未找到直接链接，请获取 API 索引页（参见下表中的**完整 API 参考**），从中提取真实链接后再访问。

URL 结构可能有所不同（例如包含 `api/ui/` 子目录），盲目猜测会导致 404 错误。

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
| 快速入门 | [Intro](https://docs.scandit.com/sdks/kmp/matrixscan/intro/) · [Get Started](https://docs.scandit.com/sdks/kmp/matrixscan/get-started/) |
| AR 叠加层（BasicOverlay 画刷、AdvancedOverlay 视图） | [Advanced Configurations](https://docs.scandit.com/sdks/kmp/matrixscan/advanced/) |
| 核心概念（上下文、相机、视图） | [Core Concepts](https://docs.scandit.com/sdks/kmp/core-concepts/) |
