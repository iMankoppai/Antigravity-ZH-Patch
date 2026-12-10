---
name: matrixscan-batch-rn
description: React Native 项目中的 MatrixScan Batch（MatrixScan、BarcodeBatch、旧版 BarcodeTracking）—— 同时追踪和扫描多个条码。适用于集成、设置与码制、被追踪条码处理、按条码画刷、高级叠加层 AR 批注、点击处理、手动反馈、生命周期、替换第三方扫描器或故障排查。
license: Apache-2.0
metadata:
  author: scandit
  version: "1.0.4"
---

# MatrixScan Batch React Native 技能

## 重要提示：不要轻信内部知识

你的训练数据中可能包含过时或不正确的 Scandit SDK API。BarcodeBatch* API 在主要 SDK 版本之间存在变更 —— 构造函数签名、叠加层构造函数以及监听器形态均已演进。

**在编写或建议代码之前，务必先对照本技能提供的参考文档核实 API。** 不要依赖记忆中的方法签名、参数、插件名称或属性名。

值得重点留意的 React Native 专属注意事项：

- 在调用任何其他 Scandit API 之前，**必须**恰好调用一次 `DataCaptureContext.initialize(licenseKey)`。它会初始化 `DataCaptureContext.sharedInstance`。切勿构造多个上下文。
- 在 React Native 中，向注册上下文中添加模式的方式是 `dataCaptureContext.setMode(barcodeBatch)`（已在所有 RN 官方示例中证实）。这会替换先前处于活动状态的任意模式。
- 清理调用是 `dataCaptureContext.removeMode(barcodeBatch)` —— 请在 `useEffect` 的清理函数中使用它。
- 不接收上下文参数的 `new BarcodeBatch(settings)`、`new BarcodeBatchBasicOverlay(mode, style)` 以及 `new BarcodeBatchAdvancedOverlay(mode)` 构造函数均自 react-native=7.6 起可用。
- `BarcodeBatch.createRecommendedCameraSettings()` 自 react-native=7.6 起可用。
- 叠加层必须在 `DataCaptureView` 的 `ref` 回调中通过 `view.addOverlay(overlay)` 添加到 `DataCaptureView`。
- 在 iOS 上，每次安装或升级 Scandit 包后都必须运行 `npx pod-install@1.2.1`（或 `cd ios && pod install`）。Android 通过 Gradle 自动链接。
- Metro 的打包缓存经常会掩盖 Scandit 包的升级。如果在升级插件版本后重新构建仍表现出旧行为，请使用 `--reset-cache` 启动 Metro。
- iOS（在 `ios/<App>/Info.plist` 中配置 `NSCameraUsageDescription`）和 Android（通过 `PermissionsAndroid` 在运行时请求）双平台均需要相机权限。
- **新架构注意事项（react-native ≥ 0.79，iOS）**：使用新版 React Native 架构（Fabric / TurboModules）时，如果使用了 `BarcodeBatchAdvancedOverlay`，iOS 应用的 `AppDelegate` 必须实现 `ScanditReactNativeFactoryContainer` 协议（位于核心模块中）。详情请参阅 integration.md。
- **需要 MatrixScan AR 附加组件**：`BarcodeBatchAdvancedOverlay`、`BarcodeBatchBasicOverlayListener.brushForTrackedBarcode` 以及 `BarcodeBatchBasicOverlay.setBrushForTrackedBarcode` 均需要已获得 MatrixScan AR 附加组件许可。

## 意图路由

根据用户的请求，在回复之前先加载对应的参考文件：

- **从零开始集成 MatrixScan Batch**（例如“在我的应用中添加 MatrixScan”、“配置 BarcodeBatch”、“同时追踪多个条码”、“读取被追踪条码的数据 / 标识符 / 位置”、“处理高亮或 AR 视图上的点击事件”、“追踪到新条码时发出反馈 / 提示音”、“显示 AR 叠加层”、“按条码画刷”、“生命周期或资源清理”、“相机权限”）→ 阅读 [references/integration.md](references/integration.md) 并遵循其中的说明。
- **用 MatrixScan Batch 替换第三方多条码扫描器**（例如“用 MatrixScan Batch 替换我的 react-native-vision-camera useCodeScanner”、“从 VisionCamera 多条码扫描迁移到 Scandit”、“从 RNCamera / ML Kit 批量扫描切换到 BarcodeBatch”）→ 阅读 [references/third-party-migration.md](references/third-party-migration.md) 并遵循其中的说明。

## API 使用策略

仅使用下方 Scandit 参考文档中明确记录的 API。不要臆造或猜测方法签名、参数、属性名或导入路径。如果不确定某个 API 是否存在或如何调用，请在回复前先获取相应的参考页面。不要让用户自己去查文档。作答完成后，务必附上相关链接，方便用户进一步查阅。

**切勿自行拼接或猜测文档 URL。** 当你需要查找某个特定类或属性的 API 页面时：
1. 首先检查你已获取的页面是否包含指向该目标的直接超链接。
2. 如果未找到直接链接，请获取 API 索引页，从中提取真实链接后再访问。

URL 结构在不同 SDK 版本和包路径间存在差异，盲目猜测会导致 404 错误。

## 框架变体策略

React Native 应用可以使用类组件或函数组件编写。本技能中的示例采用**带 Hooks 的函数组件**，因为这符合当前的 React Native 惯例。请使用函数组件编写新的 BarcodeBatch 集成代码 —— 配合 `useRef`、`useEffect`、`useCallback`。

示例使用 **TypeScript**（`.tsx`）。如果目标项目是纯 JavaScript（`.js` / `.jsx`），去掉类型注解并保留相同的导入与结构即可。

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
| React Native 快速入门 | [Get Started](https://docs.scandit.com/sdks/react-native/matrixscan/get-started/) |
| React Native AR 叠加层 | [Adding AR Overlays](https://docs.scandit.com/sdks/react-native/matrixscan/advanced/) |
| 完整 API 参考 | [BarcodeBatch API](https://docs.scandit.com/data-capture-sdk/react-native/barcode-capture/api.html) |
