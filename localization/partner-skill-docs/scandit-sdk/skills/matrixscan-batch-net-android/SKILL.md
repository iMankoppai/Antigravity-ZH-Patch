---
name: matrixscan-batch-net-android
description: .NET for Android 项目（`net*-android` TFM、`Scandit.DataCapture.Barcode` NuGet 包，非 MAUI —— MAUI 应用请使用 matrixscan-batch-net-maui）中的 MatrixScan Batch（MatrixScan、BarcodeBatch、旧版 BarcodeTracking）—— 同时追踪和扫描多个条码。适用于集成、设置与码制、监听器/事件、基础/高级叠加层自定义、相机生命周期、SDK 版本迁移或故障排查。
license: Apache-2.0
metadata:
  author: scandit
  version: "1.0.4"
---

# MatrixScan Batch .NET for Android 技能

## 重要提示：不要轻信内部知识

你的训练数据中可能包含过时或不正确的 Scandit SDK API。BarcodeBatch API 在主要 SDK 版本之间存在变更 —— 类名本身已在 v7.0 从 `BarcodeTracking` 重命名为 `BarcodeBatch`，叠加层工厂方法也历经演进，且 .NET 绑定在多处与 Kotlin / iOS 原生 API 存在差异（使用 `Create` 工厂而非 `forDataCaptureContext`、使用 `Enabled` 而非 `isEnabled`、使用 `TimeSpan` 而非 `TimeInterval`、采用 PascalCase 码制名称等）。

**在编写或建议代码之前，务必先对照本技能提供的参考文档核实 API。** 不要依赖记忆中的方法签名、参数或属性名。如果在提供的参考文档中找不到某个 API，请先获取对应的文档页面再作答。

值得重点留意的 .NET for Android 专属注意事项：

- 本技能面向**非 MAUI** 的 .NET for Android 工作负载（项目中为 `<TargetFramework>net10.0-android</TargetFramework>`，不包含 `<UseMaui>` 标志）。对于 MAUI 应用，请改用 `matrixscan-batch-net-maui` 技能（规划中）。
- **`BarcodeBatch.Create(dataCaptureContext, settings)` 是 .NET 工厂方法** —— 既不是 `new BarcodeBatch(...)`（其公共构造函数为 `private`），也不是 `BarcodeBatch.ForDataCaptureContext(...)`（该名称见于 Kotlin / 文档 API，但在 C# 绑定中为 `Create`）。当上下文非空时，该工厂会自动将模式附加到上下文。
- **`BarcodeBatchSettings.Create()` 是工厂方法** —— 构造函数同样为 `private`。编写 `new BarcodeBatchSettings()` 会导致编译错误。
- **`BarcodeBatchBasicOverlay.Create(...)` 和 `BarcodeBatchAdvancedOverlay.Create(...)` 均为工厂方法**，各自提供多个重载。传入非空 `DataCaptureView` 时，二者都会自动将叠加层添加到视图中 —— 无需再单独调用 `AddOverlay`。
- **`BarcodeBatch.RecommendedCameraSettings` 是静态属性**，而非方法。标准写法（与官方 .NET Android 示例一致）为 `camera = Camera.GetDefaultCamera(); camera.ApplySettingsAsync(BarcodeBatch.RecommendedCameraSettings);`。Kotlin 形式的 `createRecommendedCameraSettings()` 在 .NET 绑定中**不存在**。
- 相机设置是**手动**完成的，与 .NET Android 上的 BarcodeCapture 一致：`Camera.GetDefaultCamera()` → `camera.ApplySettingsAsync(BarcodeBatch.RecommendedCameraSettings)` → `dataCaptureContext.SetFrameSourceAsync(camera)`（.NET 绑定使用 `SetFrameSourceAsync`，而非 Kotlin 的同步方法 `setFrameSource`）。
- 在 .NET 中，**`DataCaptureView.Create(dataCaptureContext)` 不接收 `Context` 参数** —— 与 Kotlin 的 `DataCaptureView.newInstance(context, dataCaptureContext)` 不同。返回的 Android `View` 通过 `container.AddView(dataCaptureView)` 添加到 `FrameLayout` 容器中。
- **`IBarcodeBatchListener.OnSessionUpdated(BarcodeBatch, BarcodeBatchSession, IFrameData)` 运行在后台识别线程上** —— 而非 UI 线程。任何 UI 操作都必须通过 `RunOnUiThread(() => { … })` 调度。第三个参数为 `IFrameData`（.NET 绑定类型），而非 `FrameData`（Kotlin）。
- .NET 绑定同时在 `BarcodeBatch` 上暴露了**事件 API**：`barcodeBatch.SessionUpdated += handler`（`EventHandler<BarcodeBatchEventArgs>`）。针对同一个处理逻辑，请选择监听器接口或事件中的一种 —— 不要同时使用两者。`BarcodeBatch` 上**没有** `BarcodeScanned` 事件（Batch 是批量追踪，而非单次扫描）。
- **切勿在 `OnSessionUpdated` 之外持有对 `BarcodeBatchSession` 或其集合的引用。** 仅在该回调执行期间访问会话才是安全的 —— 请先复制 `AddedTrackedBarcodes` / `UpdatedTrackedBarcodes` / `TrackedBarcodes` 中的数据，再调度到主线程。
- `BarcodeBatchSession` 属性：`AddedTrackedBarcodes`（`IList<TrackedBarcode>`）、`UpdatedTrackedBarcodes`（`IList<TrackedBarcode>`）、`RemovedTrackedBarcodes`（`IList<int>` —— 仅含追踪 ID，而非 `TrackedBarcode`）、`TrackedBarcodes`（`IDictionary<int, TrackedBarcode>`）、`FrameSequenceId`（`long`）、`Reset()`。注意：在 .NET 绑定中，`Reset()` 位于 **Session** 上（不像 Kotlin 那样在 `BarcodeBatch` 上有 `BarcodeBatch.Reset()`）。
- `TrackedBarcode` 属性：`Barcode`、`Identifier`（`int`）、`Location`（`Quadrilateral`），以及 `GetAnchorPosition(Anchor)`。当条码离开画面后，该追踪标识符会被复用。
- 采集模式的启用属性为 `barcodeBatch.Enabled`（而非 `IsEnabled`）。`IDataCaptureMode` 在 .NET 绑定中暴露的是 `Enabled`。
- **`BarcodeBatchBasicOverlayStyle` 采用 C# PascalCase 命名**：`Frame`（默认）和 `Dot`。既不是 `FRAME` / `DOT`（Kotlin），也不是 `frame` / `dot`（Swift）。
- **按条码自定义画刷**（`IBarcodeBatchBasicOverlayListener.BrushForTrackedBarcode` 和 `BarcodeBatchBasicOverlay.SetBrushForTrackedBarcode`）需要 **MatrixScan AR 附加组件**许可证。通过 `overlay.Brush = …` 设置统一默认画刷（不使用监听器）则不需要该附加组件。
- **`BarcodeBatchAdvancedOverlay`**（将自定义 Android `View` 锚定到被追踪的条码）需要 **MatrixScan AR 附加组件**许可证。`IBarcodeBatchAdvancedOverlayListener` 包含 `ViewForTrackedBarcode(overlay, trackedBarcode)`、`AnchorForTrackedBarcode(...)`、`OffsetForTrackedBarcode(...)` —— 这三个方法均在主线程上调用。
- `BarcodeBatchLicenseInfo`（通过 `barcodeBatch.BarcodeBatchLicenseInfo` 读取）仅适用于 `dotnet.android=8.4+`。在 8.4 之前不存在该属性 —— 使用时请根据已安装的 SDK 版本进行判断。该值在 `IDataCaptureContextListener.OnModeAdded` 调用之后可用。
- 码制名称采用 C# PascalCase 命名：`Symbology.Ean13Upca`、`Symbology.Ean8`、`Symbology.Upce`、`Symbology.Code39`、`Symbology.Code128`、`Symbology.InterleavedTwoOfFive`、`Symbology.Qr`、`Symbology.DataMatrix`。它们**不是** Kotlin 的下划线风格（`EAN13_UPCA`、`CODE128`）。
- 所需的 NuGet 包为 `Scandit.DataCapture.Core` 和 `Scandit.DataCapture.Barcode`。此处不需要单独的 `*.Maui` 包 —— 那些仅适用于 MAUI 项目。**不要根据训练数据猜测版本号** —— 在固定版本之前，先通过 `WebFetch` 从 `https://www.nuget.org/packages/Scandit.DataCapture.Barcode/` 获取最新稳定版。臆造不存在的版本号会导致 `dotnet restore` 失败并报错 `Unable to find package Scandit.DataCapture.Core with version (>= …)`。完整流程请参见 [references/integration.md](references/integration.md) 第 0 步。
- **Android 的 `SupportedOSPlatformVersion` 必须 ≥ `24`。** 请在 `.csproj` 中设置该值。低于此值会导致构建失败，报错 `uses-sdk:minSdkVersion 21 cannot be smaller than version 24 declared in library`。
- **不要在 `AndroidManifest.xml` 中为带有 `[Activity]` 特性的类声明 `<activity>` 元素。** `[Activity(MainLauncher = true, ...)]` 特性是 .NET for Android 中的标准注册机制 —— 构建过程会使用由 .NET 派生的 Java 类名将正确命名的条目合并到最终清单中。手动添加 `<activity android:name=".MainActivity">` 会基于 `<ApplicationId>` 进行解析，从而与生成的类名**不匹配**，导致启动时抛出 `ClassNotFoundException: Didn't find class ... .MainActivity`。只在清单中添加本技能明确要求的元素（`<uses-feature>`、`<uses-permission>`，以及按需在 `<application>` 上设置的 `android:theme`）—— Activity 交由特性处理。
- 运行时相机权限辅助类（`CameraPermissionActivity`）继承自 `AppCompatActivity`，因此 `.csproj` 中必须包含 `Xamarin.AndroidX.AppCompat`。固定版本时，请选择包含 Xamarin 补丁修订号在内的最高可用版本（例如 `1.7.0.5`，而非单纯的 `1.7.0`）—— `.X` 后缀代表 Xamarin 绑定级别的更新，包含关键的传递依赖修复。
- **Activity 必须使用 `Theme.AppCompat` 或其派生主题。** 由于 Activity 继承自 `AppCompatActivity`，请在 `AndroidManifest.xml` 的 `<application>` 元素上设置 `android:theme="@style/Theme.AppCompat.DayNight.NoActionBar"`（或其他 `Theme.AppCompat` 子类），或者在 `[Activity]` 特性上设置 `Theme = "@style/Theme.AppCompat.Light.NoActionBar"`。否则，`SetContentView` 会在启动时抛出 `IllegalStateException: You need to use a Theme.AppCompat theme (or descendant) with this activity`。`dotnet new android` 模板的默认主题**并非**基于 AppCompat，因此必须显式设置。
- **SDK 8.0+ 需要显式初始化。** 创建 `Android.App.Application` 的子类，添加 `[Application]` 特性，并在运行任何 Scandit 代码之前，在 `OnCreate()` 中调用 `ScanditCaptureCore.Initialize()` 和 `ScanditBarcodeCapture.Initialize()`。如果不执行此操作，由于 SDK 的 DI 容器中没有注册项，首次调用 `BarcodeBatch.Create(...)` / `DataCaptureView.Create(...)` 时应用会在启动阶段崩溃。**6.x / 7.x 版本不需要此步骤。** 完整的 `MainApplication.cs` 模板请参见 [references/integration.md](references/integration.md) 第 0 步 / 前置条件。

## 意图路由

根据用户的请求，在回复之前先加载对应的参考文件：

- **从零开始集成 MatrixScan Batch、配置设置、处理被追踪的条码、自定义叠加层、锚定自定义视图或管理相机生命周期**（例如“在我的 .NET Android 应用中添加 MatrixScan Batch”、“用 C# 一次性扫描画面中的所有条码”、“将追踪到的条码高亮为绿色”、“为每个追踪到的条码锚定价格标签”、“告诉我如何在 net-android 中设置 BarcodeBatch”）→ 阅读 [references/integration.md](references/integration.md) 并遵循其中的说明。
- **迁移或升级现有的 MatrixScan Batch 集成**（例如“从 v6 升级到 v7”、“将 BarcodeTracking 重命名为 BarcodeBatch”、“将 Scandit .NET SDK 升级到 v8”、“BarcodeBatch 在不同 SDK 版本间有哪些变更”）→ 阅读 [references/migration.md](references/migration.md) 并遵循其中的说明。
- **用 MatrixScan Batch 替换第三方多条码扫描器**（例如“用 MatrixScan Batch 替换我的 ZXing.Net.Mobile 循环扫描”、“从 ZXing.Net 连续扫描迁移到 Scandit”、“从 ML Kit 批量扫描切换到 BarcodeBatch”）→ 阅读 [references/third-party-migration.md](references/third-party-migration.md) 并遵循其中的说明。

## API 使用策略

仅使用下方 Scandit 参考文档中明确记录的 API。不要臆造或猜测方法签名、参数或属性名。如果不确定某个 API 是否存在或如何调用 —— 或者遇到编译错误 —— 请在回复前先获取相应的参考页面。不要让用户自己去查文档。作答完成后，务必附上相关链接，方便用户进一步查阅。

**切勿自行拼接或猜测文档 URL。** 当你需要查找某个特定类或属性的 API 页面时：
1. 首先检查你已获取的页面是否包含指向该目标的直接超链接 —— 主题页面通常会直接链接到相关的 API 符号。在获取页面的提示中，务必同时请求正文内容和链接。
2. 如果未找到直接链接，请获取 API 索引页（参见下表中的**完整 API 参考**），从中提取真实链接后再访问。

URL 结构可能有所不同（例如包含 `api/ui/` 子目录），盲目猜测会导致 404 错误。

## 许可证密钥

扫描功能需要 Scandit 许可证密钥。对于本技能，许可证产品为 `native`，许可证平台为 `android`。

请按以下顺序操作 —— 切勿因为 MCP 而阻塞用户：

1. **已连接 Scandit MCP 服务器** —— 调用 `ensure_scanner_setup`，传入产品 `native`、平台 `android`、`app_identifier`（应用的 bundle ID 或 application ID；对于 Web 则是其生产环境域名，切勿使用 `localhost`）以及 `env_var` 为 `SCANDIT_LICENSE_KEY`。不要执行它返回的命令。然后，使用该结果中或来自 `list_license_keys` 的密钥 ID 调用 `get_license_key`；如果 `list_license_keys` 显示该密钥并非试用密钥，请先征得用户同意再获取。在对话中最多只展示脱敏后的预览；切勿打印完整密钥。
2. **未连接该服务器** —— 向用户提示一次，告知他们可以在自己的 MCP 客户端中连接远程 Scandit MCP 服务器 `https://ssl.scandit.com/mcp`，然后从第 1 步继续。不要自行修改 MCP 客户端配置。

   由于身份验证基于浏览器，因此**不支持无头环境或 CI 环境**。该服务器仅签发**试用**密钥；绝不会创建、吊销或修改生产许可证。
3. **用户拒绝，或没有 MCP 客户端** —— 用户可自行前往 <https://ssl.scandit.com> 生成密钥（若尚无账号，可访问 <https://ssl.scandit.com/dashboard/sign-up?p=test>），然后将其粘贴进来。

**随后将密钥写入代码**：将 `get_license_key` 返回的密钥，或用户粘贴/提供的密钥写入许可证密钥调用处以替换占位符 —— 在对话中仍仅展示脱敏预览。不要在项目、项目文件或环境变量中搜索密钥。

## 参考资源

根据用户的问题引导至对应的资源：

| 主题 | 资源 |
|---|---|
| 快速入门 | [Get Started (.NET for Android)](https://docs.scandit.com/sdks/net/android/matrixscan/get-started/) |
| AR 叠加层（按条码画刷、锚定视图） | [Adding AR Overlays](https://docs.scandit.com/sdks/net/android/matrixscan/advanced/) |
| 主要 SDK 版本间迁移 | [6 → 7](https://docs.scandit.com/sdks/net/android/migrate-6-to-7/) · [7 → 8](https://docs.scandit.com/sdks/net/android/migrate-7-to-8/) |
| 完整 API 参考 | [BarcodeBatch API (.NET Android)](https://docs.scandit.com/data-capture-sdk/dotnet.android/barcode-capture/api.html) |

## 本技能涵盖的 API 范围

官方 RST 文档（`docs/source/barcode-capture/api/barcode-batch*.rst` 和 `api/ui/barcode-batch-*-overlay*.rst`）中所有标注为 `:available: dotnet.android` 的类均已在 [references/integration.md](references/integration.md) 中涵盖：

- `BarcodeBatch` —— `Create(DataCaptureContext?, BarcodeBatchSettings)`、`Enabled`、`ApplySettingsAsync(settings)`、`AddListener(IBarcodeBatchListener)` / `RemoveListener(IBarcodeBatchListener)`、事件 `SessionUpdated`（`EventHandler<BarcodeBatchEventArgs>`）、静态属性 `RecommendedCameraSettings`（属性，非方法）、`Context`、`BarcodeBatchLicenseInfo`（8.4+）、`Dispose`。
- `BarcodeBatchSettings` —— `Create()`、`EnableSymbology(Symbology, bool)`、`EnableSymbologies(ICollection<Symbology>)`、`GetSymbologySettings(Symbology)`、`EnabledSymbologies`（get）、`SetProperty` / `GetProperty<T>` / `TryGetProperty<T>`。
- `BarcodeBatchSession` —— `AddedTrackedBarcodes`、`UpdatedTrackedBarcodes`、`RemovedTrackedBarcodes`（追踪 ID 的 `IList<int>`）、`TrackedBarcodes`（`IDictionary<int, TrackedBarcode>`）、`FrameSequenceId`、`Reset()`。
- `BarcodeBatchEventArgs` —— `BarcodeBatch`、`Session`、`FrameData`。
- `IBarcodeBatchListener` —— `OnObservationStarted(BarcodeBatch)`、`OnObservationStopped(BarcodeBatch)`、`OnSessionUpdated(BarcodeBatch, BarcodeBatchSession, IFrameData)`。
- `BarcodeBatchLicenseInfo`（8.4+）—— `LicensedSymbologies`。
- `TrackedBarcode` —— `Barcode`、`Identifier`、`Location`（`Quadrilateral`）、`GetAnchorPosition(Anchor)`。
- `BarcodeBatchBasicOverlay` —— `Create(barcodeBatch, view, style)`、`Create(barcodeBatch, style)`、`Create(barcodeBatch, view)`、`Create(barcodeBatch)`、`Listener`（`IBarcodeBatchBasicOverlayListener?`）、`Brush`（统一默认画刷）、静态方法 `DefaultBrushForStyle(style)`、`Style`（只读）、`ShouldShowScanAreaGuides`、`SetBrushForTrackedBarcode(trackedBarcode, brush)`、`ClearTrackedBarcodeBrushes()`、`Dispose`。
- `BarcodeBatchBasicOverlayStyle` 枚举 —— `Frame`、`Dot`。
- `IBarcodeBatchBasicOverlayListener` —— `BrushForTrackedBarcode(overlay, trackedBarcode)`、`OnTrackedBarcodeTapped(overlay, trackedBarcode)`。**需要 MatrixScan AR 附加组件。**
- `BarcodeBatchAdvancedOverlay` —— `Create(barcodeBatch, view)`、`Create(barcodeBatch)`、`Listener`（`IBarcodeBatchAdvancedOverlayListener?`）、`SetViewForTrackedBarcode(trackedBarcode, view)`、`SetAnchorForTrackedBarcode(trackedBarcode, anchor)`、`SetOffsetForTrackedBarcode(trackedBarcode, offset)`、`ClearTrackedBarcodeViews()`、`ShouldShowScanAreaGuides`、`Dispose`。**需要 MatrixScan AR 附加组件。**
- `IBarcodeBatchAdvancedOverlayListener` —— `ViewForTrackedBarcode(overlay, trackedBarcode)`、`AnchorForTrackedBarcode(overlay, trackedBarcode)`、`OffsetForTrackedBarcode(overlay, trackedBarcode)`。**需要 MatrixScan AR 附加组件。**
