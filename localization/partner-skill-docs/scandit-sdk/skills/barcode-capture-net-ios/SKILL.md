---
name: barcode-capture-net-ios
description: .NET for iOS 项目（`net*-ios` 目标框架、`Scandit.DataCapture.Barcode` NuGet，非 MAUI —— MAUI 应用请使用 barcode-capture-net-maui）中的 Scandit BarcodeCapture —— 不含预构建 SparkScan UI 的底层、完全可控条码扫描模式。适用于集成、扫描设置、监听器与事件接入、叠加层自定义、相机生命周期、SDK 版本迁移（v6→v7→v8）、替换 ZXing.Net.Mobile 或 AVFoundation 扫描器，或故障排查。
license: Apache-2.0
metadata:
  author: scandit
  version: "1.0.4"
---

# BarcodeCapture .NET for iOS 技能

## 关键提示：切勿依赖内部记忆

你的训练数据中可能包含过时或不准确的 Scandit SDK API。BarcodeCapture API 在主要 SDK 版本之间变化显著——属性可能被重命名、移除或重构。.NET 绑定还使用了与原生 Swift SDK **不同的命名约定**（PascalCase、`Create(...)` 工厂方法而非 `init(context:settings:)`、`Enabled` 而非 `isEnabled` 等）。

**在编写或建议代码之前，务必根据本技能提供的参考资料验证 API。**切勿依赖记忆中的方法签名、参数或属性名。如果在提供的参考资料中找不到某个 API，请先获取相关文档页面再作答。

值得特别注意的 .NET iOS 专属陷阱：

- 本技能面向**非 MAUI** 的 .NET for iOS 工作负载（项目含 `<TargetFramework>net10.0-ios</TargetFramework>`，无 `<UseMaui>` 标志）。对于 MAUI 应用，请改用 `barcode-capture-net-maui` 技能。
- .NET API 使用 **PascalCase 工厂方法**，而非 Swift 的 `BarcodeCapture(context:settings:)` 初始化器。请使用 `BarcodeCapture.Create(context, settings)`、`BarcodeCaptureSettings.Create()`、`BarcodeCaptureOverlay.Create(barcodeCapture, dataCaptureView)`、`DataCaptureView.Create(dataCaptureContext, frame)`。
- 码制名称采用 C# PascalCase：`Symbology.Ean13Upca`、`Symbology.Ean8`、`Symbology.Code128`、`Symbology.InterleavedTwoOfFive`、`Symbology.Qr`、`Symbology.DataMatrix`。它们**不是** Swift 的 `.ean13UPCA` 风格。
- 采集模式的启用属性是 `barcodeCapture.Enabled`（既不是 `IsEnabled`，也不是 Swift 的 `isEnabled`）。
- `CodeDuplicateFilter` 的类型是 `TimeSpan`，而**不是** Swift 的 `TimeInterval`。请使用 `CodeDuplicate.DefaultDuplicateFilter`、`CodeDuplicate.ReportDataAndSymbologyOnlyOnce`、`TimeSpan.FromMilliseconds(500)`、`TimeSpan.FromSeconds(2.5)` 或 `TimeSpan.Zero`。写成 `CodeDuplicateFilter = 0.5`（double 类型）会导致类型错误。
- `BarcodeCapture.RecommendedCameraSettings` 是一个**静态属性**，而非方法。标准写法（用于官方 .NET iOS 示例）为 `camera = Camera.GetDefaultCamera(); camera.ApplySettingsAsync(BarcodeCapture.RecommendedCameraSettings);`。虽然 .NET 绑定中也存在 `Camera.GetDefaultCamera(CameraSettings?)` 重载（内部会调用 `ApplySettingsAsync`），但示例采用了更清晰的两行显式写法——建议优先使用。
- `IBarcodeCaptureListener` 回调遵循 C# 命名：`OnBarcodeScanned`、`OnSessionUpdated`、`OnObservationStarted`、`OnObservationStopped`。`IFrameData` 参数名为 `frameData`。
- .NET 绑定还在 `BarcodeCapture` 上暴露了 C# **事件风格** API：`BarcodeScanned` 和 `SessionUpdated`（两者均为 `EventHandler<BarcodeCaptureEventArgs>`）。请二选一使用监听器接口*或*事件——切勿同时通过两条路径注册同一处理器。
- `OnBarcodeScanned` 在非 UI 线程上触发。任何 UI 更新都必须通过 `DispatchQueue.MainQueue.DispatchAsync(...)` 分派到主线程。
- **务必在 `OnBarcodeScanned` 和 `OnSessionUpdated` 末尾调用 `frameData.Dispose()`。**官方 iOS 示例显式释放帧数据，以避免视频流出现“画面冻结、无响应或严重卡顿”。在 iOS 上此步骤不可省略。
- 在 `OnBarcodeScanned` 开头、执行任何处理之前调用 `barcodeCapture.Enabled = false`，以防止重复或竞态扫描。当应用准备好再次扫描时，再通过 `barcodeCapture.Enabled = true` 重新启用。
- `DataCaptureView.Create(dataCaptureContext, frame)` 接受一个表示初始区域（frame）的 `CGRect`（或 `this.View.Bounds`）——这**与 Android 绑定不同**（Android 仅接受上下文参数）。设置 `AutoresizingMask = UIViewAutoresizing.FlexibleHeight | UIViewAutoresizing.FlexibleWidth` 并将其作为子视图添加到 `this.View`。
- 生命周期：`ViewWillAppear` 启用采集模式并启动相机；`ViewWillDisappear` 停止相机。官方示例仅在 `ViewWillDisappear` 中停止相机，并改为在 `OnBarcodeScanned` 内设置 `Enabled = false`——两种模式均有效。
- `Info.plist` 中必需的键为 `NSCameraUsageDescription`（`Privacy - Camera Usage Description`）。缺少此键会导致应用首次访问相机时崩溃。
- 所需 NuGet 包为 `Scandit.DataCapture.Core` 和 `Scandit.DataCapture.Barcode`。无需 `*.Maui` 包——那些仅用于 MAUI 项目。**切勿凭训练数据猜测版本号**——锁定版本前请通过 `WebFetch` 从 `https://www.nuget.org/packages/Scandit.DataCapture.Barcode/` 获取最新稳定版。编造不存在的版本号（例如在仅发布到 `8.4.0` 时写 `8.13.0`）会导致 `dotnet restore` 报错 `Unable to find package Scandit.DataCapture.Core with version (>= …)`。完整流程见 [references/integration.md](references/integration.md) 第 0 步。
- **SDK 8.0+ 需要显式初始化。**在触及任何 Scandit API 之前（通常在创建窗口 / 根视图控制器之前），在 `AppDelegate.FinishedLaunching` 中调用 `ScanditCaptureCore.Initialize()` + `ScanditBarcodeCapture.Initialize()`。若省略此步骤，SDK 的 DI 容器中将没有任何注册项，首次调用 `DataCaptureView.Create` / `BarcodeCapture.Create` 时应用会在启动时崩溃。**6.x / 7.x 不需要此步骤**——那些主版本会自动初始化。完整的 `AppDelegate` 模板见集成指南。

## 意图路由

根据用户请求，在回复前加载对应的参考文件：

- **从零集成 BarcodeCapture、配置设置、自定义反馈、添加取景器、处理扫描结果或在扫描后执行异步操作**（例如“把 BarcodeCapture 集成到我的 .NET iOS 应用”、“用 C# / iOS 配置条码扫描”、“如何在 net-ios 中使用 BarcodeCapture”、“过滤重复扫描”、“关闭提示音”、“添加取景器”、“查询条码时暂停扫描”）→ 阅读 [references/integration.md](references/integration.md) 并遵循其中的说明。
- **迁移或升级现有的 BarcodeCapture 集成**（例如“从 v6 升级到 v7”、“迁移我的 BarcodeCapture”、“将 Scandit .NET SDK 升级到 v8”、“SDK 版本之间有哪些变更”）→ 阅读 [references/migration.md](references/migration.md) 并遵循其中的说明。
- **使用 BarcodeCapture 替换第三方条码扫描器**（例如“用 BarcodeCapture 替换我的 ZXing.Net.Mobile 扫描器”、“从 AVFoundation 条码扫描迁移到 Scandit”、“从 [library] 切换到 BarcodeCapture”）→ 阅读 [references/third-party-migration.md](references/third-party-migration.md) 并遵循其中的说明。

## API 使用策略

仅使用以下 Scandit 参考资料中明确记录的 API。切勿编造或猜测方法签名、参数或属性名。如果不确定某个 API 是否存在或如何调用——或者遇到编译错误——请先获取相关参考页面再回复。不要让用户自己去查文档。作答后，务必附上相关链接以便用户进一步了解。

**绝不要自行拼凑或猜测文档 URL。**当你需要某个特定类或属性的 API 页面时：
1. 首先检查你已获取的页面是否包含指向该页面的直接超链接——主题页面通常会直接链接到相关的 API 符号。发起抓取请求时务必同时要求提取链接与正文。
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
| 快速入门 | [快速入门（.NET for iOS）](https://docs.scandit.com/sdks/net/ios/barcode-capture/get-started/) |
| 高级主题（自定义反馈、取景器、区域选择、扫描意图、复合码） | [高级配置](https://docs.scandit.com/sdks/net/ios/barcode-capture/advanced/) |
| 主要 SDK 版本间迁移 | [6 → 7](https://docs.scandit.com/sdks/net/ios/migrate-6-to-7/) · [7 → 8](https://docs.scandit.com/sdks/net/ios/migrate-7-to-8/) |
| 完整 API 参考 | [BarcodeCapture API（.NET iOS）](https://docs.scandit.com/data-capture-sdk/dotnet.ios/barcode-capture/api.html) |

## 本技能涵盖的 API 范围

官方 RST 文档中标注为 `:available: dotnet.ios` 的所有类均已在 [references/integration.md](references/integration.md) 中涵盖：

- `BarcodeCapture` — `Create(context, settings)`、`Create(settings)`、`Enabled`、`PointOfInterest`、`Feedback`、`BarcodeCaptureLicenseInfo`、`Context`、静态属性 `RecommendedCameraSettings`、`ApplySettingsAsync`、`AddListener` / `RemoveListener`、事件 `BarcodeScanned` / `SessionUpdated`。
- `BarcodeCaptureSettings` — `Create()`、`EnableSymbology`、`EnableSymbologies(ICollection<Symbology>)`、`EnableSymbologies(CompositeType)`、`GetSymbologySettings`、`EnabledSymbologies`、`EnabledCompositeTypes`、`CodeDuplicateFilter`、`LocationSelection`、`BatterySaving`、`ScanIntention`、`SetProperty` / `GetProperty<T>` / `TryGetProperty<T>`。
- `BarcodeCaptureFeedback` — 静态属性 `DefaultFeedback`、`Success`。
- `BarcodeCaptureSession` — `NewlyRecognizedBarcode`、`NewlyLocalizedBarcodes`、`FrameSequenceId`、`Reset()`。
- `IBarcodeCaptureListener` — `OnObservationStarted`、`OnObservationStopped`、`OnBarcodeScanned`、`OnSessionUpdated`。
- `BarcodeCaptureEventArgs` — `BarcodeCapture`、`Session`、`FrameData`。
- `BarcodeCaptureLicenseInfo` — `LicensedSymbologies`。
- `BarcodeCaptureOverlay` — `Create(barcodeCapture, view)`、`Create(barcodeCapture)`、`Brush`、静态属性 `DefaultBrush`、`Viewfinder`、`ShouldShowScanAreaGuides`、`SetProperty`。
