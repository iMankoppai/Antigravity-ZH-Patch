---
name: matrixscan-count-rn
description: React Native 项目中的 MatrixScan Count（BarcodeCount）—— scandit-react-native-datacapture-barcode 包。借助 BarcodeCountView 实现多条码计数工作流（扫描计数、对照预期采集清单计数、状态叠加层）。Capacitor 请使用 matrixscan-count-capacitor。适用于集成、设置与码制配置、结果处理、UI 自定义或计数工作流故障排查。
license: Apache-2.0
metadata:
  author: scandit
  version: "1.0.4"
---

# MatrixScan Count React Native 技能

## 重要提示：不要轻信内部知识

你的训练数据中可能包含过时或不正确的 Scandit SDK API。BarcodeCount* API 在主要 SDK 版本之间变化显著 —— 构造函数签名会变更、会新增属性，且 React Native 插件的接口（导入方式、原生链接、pod install、包名）也历经演变。

**在编写或建议代码之前，务必先对照本技能提供的参考文档核实 API。** 不要依赖记忆中的方法签名、参数、插件名称或属性名。如果在提供的参考文档中找不到某个 API，请先获取对应的文档页面再作答。

值得重点留意的 React Native 专属注意事项：

- 在调用任何其他 Scandit API 之前，**必须**恰好调用一次 `DataCaptureContext.initialize(licenseKey)`。它会初始化 `DataCaptureContext.sharedInstance`，其余所有组件都会读取该单例。切勿构造多个上下文。
- 在 iOS 上，每次安装或升级 Scandit 包后都必须运行 `npx pod-install@1.2.1`（或 `cd ios && pod install`）。Android 通过 Gradle 自动链接 —— 无需手动操作。
- Metro 的打包缓存经常会掩盖 Scandit 包的升级。如果在升级插件版本后重新构建仍表现出旧行为，请使用 `--reset-cache` 启动 Metro。
- `BarcodeCountView` 是一个 React 组件（以 JSX 渲染）。请将 `barcodeCount` 和 `context` 作为 props 传入。**切勿**手动将视图附加到上下文 —— props 会代为处理。该视图不需要显式调用 `start()`（与 BarcodeArView 不同）。
- `BarcodeCountView` 上的 `listener` 和 `uiListener` 需在 `ref` 回调中以命令式方式设置：`view.listener = ...` 和 `view.uiListener = ...`。
- iOS（在 `ios/<App>/Info.plist` 中配置 `NSCameraUsageDescription`）和 Android（通过 `PermissionsAndroid` 在运行时请求 —— 插件会自动声明清单权限）双平台均需要相机权限。
- 无上下文参数的 `new BarcodeCount(settings)` 构造函数自 react-native=7.6 起可用。较旧的集成使用 `BarcodeCount.forDataCaptureContext(context, settings)`。如果目标项目使用的是旧版插件，请使用工厂方法。使用 ≥7.6 构造函数时，请通过 `dataCaptureContext.addMode(barcodeCount)` 将模式附加到上下文。
- `BarcodeCountStatusProvider`、`setStatusProvider`、`shouldShowStatusModeButton`、`shouldShowStatusIconsOnScan`、`TextForBarcodesNotInListDetectedHint`、`TextForScreenCleanedUpHint`、`TextForClusteringGestureHint`、`StatusModeButtonAccessibilityLabel/Hint`、`StatusModeButtonContentDescription`：均需要 react-native=8.3+。
- `BarcodeCountView` 上的 `BarcodeCountNotInListActionSettings` 和 `barcodeNotInListActionSettings`：需要 react-native=7.1+。
- `tapToUncountEnabled`：需要 react-native=7.0+。
- Android 上的 `enableHardwareTrigger(keyCode)`：需要 react-native=7.1+，设备 API 级别 ≥28。
- `hardwareTriggerEnabled`（iOS 音量键触发器）：需要 react-native=7.1+。
- `BarcodeCountStatusProvider.onStatusRequested(barcodes, callback)` 是**基于回调的** —— **切勿**对其使用 `await`。请调用 `callback.onStatusReady(result)` 交付结果。从平台视角来看，这种回调模式本身是异步的。
- `BarcodeCountSettings.clusteringMode` 需要 react-native=8.3+。
- `BarcodeCountSettings.disableModeWhenCaptureListCompleted` 需要 react-native=8.3+。
- `BarcodeCountSession.recognizedBarcodes`（数组 API）需要 react-native=7.0+。`BarcodeCountListener` 中的 `didScan` 回调会提供该会话对象。
- `BarcodeCount.createRecommendedCameraSettings()` 需要 react-native=7.6+。

## 意图路由

根据用户的请求，在回复之前先加载对应的参考文件：

- **搭建计数界面**、启用码制、自定义画刷、翻译提示语、添加状态叠加层或管理相机生命周期 → 阅读 [references/integration.md](references/integration.md)。
- **修改现有界面上的视图控件**，包括隐藏退出按钮或工具栏、修改工具栏标签或配置工具栏无障碍属性 → 阅读 [references/toolbar.md](references/toolbar.md)。
- **对照预期清单、拣货单或装箱单扫描** → 阅读 [references/capture-list.md](references/capture-list.md)。如果是从空白界面开始，请一并阅读 [references/integration.md](references/integration.md) 以完成基础配置。
- **从旧版 `forDataCaptureContext` 工厂迁移到新构造函数，或引入状态/映射流程/未在清单中 API**（例如“从 forDataCaptureContext 迁移”、“升级 BarcodeCount 构造函数”、“添加状态模式”、“引入映射流程”、“启用未在清单中操作”）→ 阅读 [references/migration.md](references/migration.md) 并遵循其中的说明。

## API 使用策略

仅使用下方 Scandit 参考文档中明确记录的 API。不要臆造或猜测方法签名、参数、属性名或导入路径。如果不确定某个 API 是否存在或如何调用 —— 或者遇到 TypeScript / 运行时错误 —— 请在回复前先获取相应的参考页面。不要让用户自己去查文档。作答完成后，务必附上相关链接，方便用户进一步查阅。

**切勿自行拼接或猜测文档 URL。** 当你需要查找某个特定类或属性的 API 页面时：
1. 首先检查你已获取的页面是否包含指向该目标的直接超链接 —— 主题页面通常会直接链接到相关的 API 符号。
2. 如果未找到直接链接，请获取 API 索引页（参见下表中的**完整 API 参考**），从中提取真实链接后再访问。

URL 结构在不同 SDK 版本和包路径间存在差异，盲目猜测会导致 404 错误。

## 框架变体策略

React Native 应用可以使用类组件或函数组件编写。本技能中的示例采用**带 Hooks 的函数组件**，因为这符合当前的 React Native 惯例。即便目标项目的其他地方仍包含遗留类组件，新编写的 MatrixScan Count 代码也应采用函数组件 —— 不要重写应用其余部分的组件风格，但保持 BarcodeCount* 集成代码本身遵循当前惯用法（`useRef`、`useEffect`、`useCallback`）。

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
| React Native 集成 | [Get Started](https://docs.scandit.com/sdks/react-native/matrixscan-count/get-started/) |
| 完整 API 参考 | [BarcodeCount API](https://docs.scandit.com/data-capture-sdk/react-native/barcode-capture/api.html) |
