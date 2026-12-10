---
name: matrixscan-batch-ios
description: MatrixScan Batch（MatrixScan、BarcodeBatch、旧版 BarcodeTracking）—— 在 iOS（Swift、UIKit/SwiftUI）项目中同时追踪和扫描多个条码。适用于集成、设置与码制、被追踪条码处理、基础/高级叠加层自定义、生命周期或故障排查。
license: Apache-2.0
metadata:
  author: scandit
  version: "1.0.4"
---

# MatrixScan Batch iOS 技能

## 重要提示：不要轻信内部知识

你的训练数据中可能包含过时或不正确的 Scandit SDK API。BarcodeBatch API 在主要 SDK 版本之间存在变更 —— 初始化器签名、叠加层构造函数以及委托方法名均已演进（例如 `BarcodeTracking` → `BarcodeBatch`）。

**在编写或建议代码之前，务必先对照本技能提供的参考文档核实 API。** 不要依赖记忆中的方法签名、参数或属性名。如果在提供的参考文档中找不到某个 API，请先获取对应的文档页面再作答。

值得重点留意的 iOS 专属注意事项：

- `BarcodeBatch(context: context, settings: settings)` 是一个**直接便利初始化器** —— 而非像 Android 的 `BarcodeBatch.forDataCaptureContext(...)` 那样的工厂方法。传入非 nil 的上下文会自动将该模式附加到上下文中。
- 相机设置是**手动**完成的：获取 `Camera.default`，调用 `context.setFrameSource(camera, completionHandler: nil)`，再调用 `camera?.apply(BarcodeBatch.recommendedCameraSettings, completionHandler: nil)`。在 `viewWillAppear` / `viewWillDisappear` 中驱动相机状态。
- `BarcodeBatchListener.barcodeBatch(_:didUpdate:frameData:)` 在**后台队列**上被调用 —— 而非主线程。任何 UI 操作都必须通过 `DispatchQueue.main.async {}` 调度到主线程。
- **切勿**在回调之外持有对 `BarcodeBatchSession.trackedBarcodes`、`addedTrackedBarcodes`、`updatedTrackedBarcodes` 或 `removedTrackedBarcodes` 的引用 —— 请在回调返回前复制所需数据。
- `BarcodeBatchBasicOverlay(barcodeBatch:view:)` 和 `BarcodeBatchAdvancedOverlay(barcodeBatch:view:)` 会**自动将叠加层添加到 `DataCaptureView`** —— 无需再单独调用 `addOverlay`。
- **`DataCaptureView` 必须手动调用 `addSubview` 添加** —— 与 `BarcodeArView` 不同，`DataCaptureView` 不会自动附加到父视图。
- **按条码自定义画刷**（`barcodeBatchBasicOverlay(_:brushFor:)`、`setBrush(_:for:)`）需要 **MatrixScan AR 附加组件**许可证。统一的默认画刷（不使用委托）则不需要。
- **`BarcodeBatchAdvancedOverlay`** 需要 **MatrixScan AR 附加组件**许可证。
- **无内置反馈** —— `BarcodeBatch` 自身永远不会播放提示音或触发振动（与 `BarcodeCapture` / `SparkScan` 不同）。请在监听器回调内部（调度到主线程后）手动调用 `Feedback.default.emit()` 发出反馈，并以 `session.addedTrackedBarcodes` 作为触发条件，避免每一帧都发出提示音。
- `session.removedTrackedBarcodes` 是一个包含追踪标识符的 **`[Int]`**（离开画面的条码）—— 而非 `TrackedBarcode` 对象。`addedTrackedBarcodes` / `updatedTrackedBarcodes` 则是 `[TrackedBarcode]`。
- iOS 的码制枚举项采用**小驼峰命名（camelCase）**：`.ean13UPCA`、`.code128`、`.qr` —— 而非 Android 的 `EAN13_UPCA` / `CODE128` / `QR`。
- iOS 委托方法遵循 Swift 命名规范：`barcodeBatchBasicOverlay(_:didTap:)`（而非 Android 的 `onTrackedBarcodeTapped`）、`barcodeBatchAdvancedOverlay(_:viewFor:)`（而非 `viewForTrackedBarcode`）。
- `BarcodeBatchAdvancedOverlayDelegate` 使用 `UIView` —— 而非 Android 的 `View` 或 SwiftUI 视图。
- SwiftUI：`DataCaptureView` 是一个 `UIView`，无法直接放入 SwiftUI 中。请将 UIKit 视图控制器包装在 `UIViewControllerRepresentable` 中，并将所有 BarcodeBatch API 保留在该视图控制器内部。
- 资源清理：`BarcodeBatchListener` 以**弱引用（weak）**方式持有，因此遗漏 `removeListener` 不会导致内存泄漏 —— 但仍应在 `deinit` 中调用 `barcodeBatch.removeListener(self)` 以明确生命周期。使用共享单例（`DataCaptureContext.shared`）时，模式会在整个应用生命周期内保持附加状态 —— 你无需调用 `removeCurrentMode()` 或 `dispose()`。如果你希望显式销毁，这些方法在 `DataCaptureContext` 上确实存在。
- `DataCaptureContext` 暴露了两种有效的初始化方式：`DataCaptureContext.initialize(licenseKey:)` + `.shared`（在 7.1.0/7.6.0 中新增 —— 现代单例模式，也是本技能采用的模式）以及较旧的 `DataCaptureContext(licenseKey:)` 便利初始化器（仍未废弃，且 docs.scandit.com 上的 UIKit 快速入门页目前仍展示该方式）。建议优先采用单例形式。

## 意图路由

根据用户的请求，在回复之前先加载对应的参考文件：

- **从零开始集成 MatrixScan Batch、配置设置、处理被追踪的条码、自定义叠加层、添加反馈或管理生命周期** → 阅读 [references/integration.md](references/integration.md) 并遵循其中的说明。在编写代码之前，先判断项目使用的是 UIKit 还是 SwiftUI（检查 `import SwiftUI`、`@main` `App` 结构体、`SceneDelegate`/`AppDelegate`、`.storyboard`/`.xib` 文件等），并使用下方参考资源表中对应的快速入门页面。如果项目中已经接入了 BarcodeBatch，请不要重新创建上下文、模式、视图或生命周期 —— 先定位现有实现（搜索 `BarcodeBatch`，再搜索 `DataCaptureView`），并仅修改用户要求的部分。
- **升级 Scandit SDK 版本**（例如 v6→v7、v7→v8 或“升级到最新版”）→ 阅读 [references/migration.md](references/migration.md)。MatrixScan Batch 从 v6 到 v7 最核心的变更是 `BarcodeTracking` → `BarcodeBatch` 的重命名；该指南还涵盖了上下文与相机的现代化改造。在询问用户之前，先从 `Package.resolved` / `Podfile.lock` 检测当前已安装的版本。
- **用 MatrixScan Batch 替换其他条码扫描器**（AVFoundation `AVCaptureMetadataOutput`、VisionKit `DataScannerViewController` 或其他第三方多条码 SDK）→ 阅读 [references/third-party-migration.md](references/third-party-migration.md)，然后遵循 [references/integration.md](references/integration.md) 完成 BarcodeBatch 集成。

## API 使用策略

仅使用下方 Scandit 参考文档中明确记录的 API。不要臆造或猜测方法签名、参数或属性名。如果不确定某个 API 是否存在或如何调用 —— 或者遇到编译错误 —— 请在回复前先获取相应的参考页面。不要让用户自己去查文档。作答完成后，务必附上相关链接，方便用户进一步查阅。

**切勿自行拼接或猜测文档 URL。** 当你需要查找某个特定类或属性的 API 页面时：
1. 首先检查你已获取的页面是否包含指向该目标的直接超链接 —— 主题页面通常会直接链接到相关的 API 符号。在获取页面的提示中，务必同时请求正文内容和链接。
2. 如果未找到直接链接，请获取 API 索引页（参见下表中的**完整 API 参考**），从中提取真实链接后再访问。

URL 结构可能有所不同（例如包含 `api/ui/` 子目录），盲目猜测会导致 404 错误。

## 许可证密钥

扫描功能需要 Scandit 许可证密钥。对于本技能，许可证产品为 `native`，许可证平台为 `ios`。

请按以下顺序操作 —— 切勿因为 MCP 而阻塞用户：

1. **已连接 Scandit MCP 服务器** —— 调用 `ensure_scanner_setup`，传入产品 `native`、平台 `ios`、`app_identifier`（应用的 bundle ID 或 application ID；对于 Web 则是其生产环境域名，切勿使用 `localhost`）以及 `env_var` 为 `SCANDIT_LICENSE_KEY`。不要执行它返回的命令。然后，使用该结果中或来自 `list_license_keys` 的密钥 ID 调用 `get_license_key`；如果 `list_license_keys` 显示该密钥并非试用密钥，请先征得用户同意再获取。在对话中最多只展示脱敏后的预览；切勿打印完整密钥。
2. **未连接该服务器** —— 向用户提示一次，告知他们可以在自己的 MCP 客户端中连接远程 Scandit MCP 服务器 `https://ssl.scandit.com/mcp`，然后从第 1 步继续。不要自行修改 MCP 客户端配置。

   由于身份验证基于浏览器，因此**不支持无头环境或 CI 环境**。该服务器仅签发**试用**密钥；绝不会创建、吊销或修改生产许可证。
3. **用户拒绝，或没有 MCP 客户端** —— 用户可自行前往 <https://ssl.scandit.com> 生成密钥（若尚无账号，可访问 <https://ssl.scandit.com/dashboard/sign-up?p=test>），然后将其粘贴进来。

**随后将密钥写入代码**：将 `get_license_key` 返回的密钥，或用户粘贴/提供的密钥写入许可证密钥调用处以替换占位符 —— 在对话中仍仅展示脱敏预览。不要在项目、项目文件或环境变量中搜索密钥。

## 参考资源

| 主题 | 资源 |
|---|---|
| UIKit 集成 | [Get Started (UIKit)](https://docs.scandit.com/sdks/ios/matrixscan/get-started/) · [Sample](https://github.com/Scandit/datacapture-ios-samples/tree/master/03_Advanced_Batch_Scanning_Samples/01_Batch_Scanning_and_AR_Info_Lookup/MatrixScanBubblesSample) |
| SwiftUI 集成 | [Get Started (SwiftUI)](https://docs.scandit.com/sdks/ios/matrixscan/get-started-with-swift-ui/) |
| AR 叠加层（BasicOverlay 画刷、AdvancedOverlay 视图） | [Adding AR Overlays](https://docs.scandit.com/sdks/ios/matrixscan/advanced/) |
| 版本迁移（v6→v7→v8） | [Migrate 6→7](https://docs.scandit.com/sdks/ios/migrate-6-to-7/) · [Migrate 7→8](https://docs.scandit.com/sdks/ios/migrate-7-to-8/) |
| 完整 API 参考 | [BarcodeBatch API](https://docs.scandit.com/data-capture-sdk/ios/barcode-capture/api.html) |
