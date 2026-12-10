---
name: barcode-capture-rn
description: React Native 项目中的 Scandit Barcode Capture（`BarcodeCapture`）——不含预构建 SparkScan UI 的底层、完全可控单条码扫描模式（BarcodeCapture + DataCaptureView + BarcodeCaptureOverlay）。适用于集成、码制配置、结果处理、取景器与反馈自定义、SDK 版本迁移、替换第三方扫描器（react-native-vision-camera、expo-camera）或故障排查。
license: Apache-2.0
metadata:
  author: scandit
  version: "1.0.7"
---

# BarcodeCapture React Native 技能

## 关键提示：切勿依赖内部记忆

你的训练数据中可能包含过时或不准确的 Scandit SDK API。BarcodeCapture API 在主要 SDK 版本之间变化显著——属性可能被重命名、移除或重构，同时 React Native 插件接口（导入路径、原生链接、pod install、包名）也在不断演进。

**在编写或建议代码之前，务必根据本技能提供的参考资料验证 API。**切勿依赖记忆中的方法签名、参数、插件名或属性名。如果在提供的参考资料中找不到某个 API，请先获取相关文档页面再作答。

值得特别注意的 React Native 专属陷阱：
- **必须**在调用任何其他 Scandit API 之前仅调用一次 `DataCaptureContext.initialize(licenseKey)`。它会初始化 `DataCaptureContext.sharedInstance`，所有其他组件均从此单例读取。切勿构造多个上下文。
- **切勿调用 `dataCaptureContext.dispose()`。**该上下文是进程级单例——销毁它会破坏应用中的所有 Scandit 页面，而不仅仅是当前卸载的页面。页面卸载时，请调用 `dataCaptureContext.removeMode(barcodeCapture)`、移除叠加层、移除监听器并将相机切换至 `FrameSourceState.Off`。这就是完整的清理流程，切勿添加 `dispose()`。
- 在 iOS 上，每次安装或升级 Scandit 包后都必须运行 `npx pod-install@1.2.1`（或 `cd ios && pod install`）。Android 通过 Gradle 自动链接，无需手动步骤。
- Metro 的打包缓存经常会掩盖 Scandit 包的升级。如果在升级插件版本后重新构建仍表现出旧行为，请带 `--reset-cache` 参数启动 Metro。
- BarcodeCapture **不是**自包含的视图组件。你必须渲染带有上下文的 `<DataCaptureView>`，通过 `DataCaptureView.addOverlay(...)` 向该视图挂载 `BarcodeCaptureOverlay`，并自行通过 `Camera.default` + `dataCaptureContext.setFrameSource(camera)` + `camera.switchToDesiredState(FrameSourceState.On)` 驱动相机。组件卸载时清理所有这些资源也是集成方的职责。在 SDK 8.7+ 上，位于根 `ScanditProvider` 内的 `BarcodeCaptureAioView` 是自包含替代方案；详见 `references/third-party-migration.md` 中的 **SDK 8.7+: BarcodeCaptureAioView** 一节。
- 在 `didScan` 内部，执行任何单次扫描后续工作（页面导航、网络请求、UI 更新）之前，请先设置 `barcodeCapture.isEnabled = false`，准备好扫描下一个条码后再重新启用。监听器回调会阻塞帧处理；未禁用模式会导致在处理器返回前触发重复的 `didScan` 调用。
- iOS 与 Android 均需要相机权限（iOS 需在 `ios/<App>/Info.plist` 中配置 `NSCameraUsageDescription`；Android 需通过 `PermissionsAndroid` 在运行时申请——插件会自动声明清单权限）。

## 意图路由

根据用户请求，在回复前加载对应的参考文件：

- **从零集成 BarcodeCapture**（例如“把 BarcodeCapture 集成到我的应用”、“配置条码扫描”、“如何在 React Native 中使用 BarcodeCapture”、“如何添加取景器”）→ 阅读 [references/integration.md](references/integration.md) 并遵循其中的说明。
- **迁移或升级现有的 BarcodeCapture 集成**（例如“从 v6 升级到 v7”、“迁移我的 BarcodeCapture”、“将 Scandit 包升级到 v8”、“SDK 版本之间有哪些变更”）→ 阅读 [references/migration.md](references/migration.md) 并遵循其中的说明。
- **使用 BarcodeCapture 替换第三方扫描器**（例如“用 Scandit 替换 react-native-vision-camera 的 useCodeScanner”、“从 vision-camera v5 / expo-camera CameraView 迁移到 Scandit”、“将我的条码扫描库切换为 BarcodeCapture”）→ 阅读 [references/third-party-migration.md](references/third-party-migration.md) 并遵循其中的说明。

## API 使用策略

仅使用以下 Scandit 参考资料中明确记录的 API。切勿编造或猜测方法签名、参数、属性名或导入路径。如果不确定某个 API 是否存在或如何调用——或者遇到 TypeScript / 运行时错误——请先获取相关参考页面再回复。不要让用户自己去查文档。作答后，务必附上相关链接以便用户进一步了解。

**绝不要自行拼凑或猜测文档 URL。**当你需要某个特定类或属性的 API 页面时：
1. 首先检查你已获取的页面（例如高级配置页）是否包含指向该页面的直接超链接——主题页面通常会直接链接到相关的 API 符号。发起抓取请求时务必同时要求提取链接与正文。
2. 如果未找到直接链接，请获取 API 索引页（见下表中的**完整 API 参考**），从中提取实际链接后再访问。

URL 结构因 SDK 版本和包路径而异（例如包含 `api/ui/` 子目录），盲目猜测会导致 404 错误。

## 框架变体策略

React Native 应用可以使用类组件或函数组件编写。本技能中的示例使用**带 Hooks 的函数组件**，因为这与官方 React Native 示例及当前 React Native 惯例一致。即使目标项目的其他部分仍包含遗留类组件，新增的 BarcodeCapture 代码也应编写为函数组件——无需重写应用其余部分的组件风格，但请让 BarcodeCapture 集成代码保持现代惯用法（`useRef`、`useEffect`、`useFocusEffect`、`useMemo`）。

示例使用 **TypeScript**（`.tsx`）。如果目标项目是纯 JavaScript（`.js` / `.jsx`），去掉类型注解并保持相同的导入与结构即可。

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
| React Native 集成 | [快速入门](https://docs.scandit.com/sdks/react-native/barcode-capture/get-started/) · [示例](https://github.com/Scandit/datacapture-react-native-samples) |
| 高级主题（自定义取景器、区域选择、扫描意图、复合码、反馈） | [高级配置](https://docs.scandit.com/sdks/react-native/barcode-capture/advanced/) |
| 主要 SDK 版本间迁移 | [6 → 7](https://docs.scandit.com/sdks/react-native/migrate-6-to-7/) · [7 → 8](https://docs.scandit.com/sdks/react-native/migrate-7-to-8/) |
| 完整 API 参考 | [BarcodeCapture API](https://docs.scandit.com/data-capture-sdk/react-native/barcode-capture/api.html) |
