---
name: sparkscan-web
description: Web/浏览器项目（`@scandit/web-datacapture-barcode`，包括 React/Vite/Next.js 应用）中使用预构建扫描 UI（悬浮触发按钮、`<spark-scan-view>`）的 SparkScan 单条码扫描。适用于集成、扫描设置、结果处理、触发按钮自定义、React 专属问题（StrictMode、React 18 与 19 绑定差异）、相机/HTTPS/COOP-COEP 故障排查、SDK 版本迁移，或替换第三方扫描器（ZXing-js、html5-qrcode、BarcodeDetector）—— 不适用于原生或混合平台上的 SparkScan。
license: Apache-2.0
metadata:
  author: scandit
  version: "1.2.7"
---

# SparkScan Web 技能

## 重要提示：不要轻信内部知识

你的训练数据中可能包含过时或不正确的 Scandit SDK API。SparkScan API 在主要 SDK 版本之间变化显著 —— 属性会被重命名、移除或重构。

**在编写或建议代码之前，务必先对照本技能提供的参考文档核实 API。** 不要依赖记忆中的方法签名、参数或视图修饰符。如果在提供的参考文档中找不到某个 API，请先获取对应的文档页面再作答。

值得重点留意的 Web 专属注意事项：

- 不要添加 `visibilitychange` 事件处理程序来暂停扫描：`SparkScanView` 已经会在页面隐藏时自动切换至空闲状态。
- Web 平台上的 SparkScan 没有硬件（物理按键）触发器：切勿设置 `isHardwareTriggerEnabled` 或为此臆造 SparkScan 设置。请如实说明，并提供屏幕替代方案：隐藏内置触发按钮（`triggerButtonVisible = false`），然后通过应用自身的控件调用 `startScanning()` 启动扫描（参见 references/integration.md 中的 **Custom trigger button**）。
- 从 CDN 加载 SDK 时，请在每个 URL（import map 和 `libraryLocation`）中固定同一个确切版本号（例如 `@8.6.1`）。浮动版本 `@8` 可能导致 JavaScript 与引擎解析到不同的发布版本，从而破坏启动流程。
- 跨源隔离需要设置 `Cross-Origin-Opener-Policy: same-origin` 和 `Cross-Origin-Embedder-Policy: require-corp`（即便 SDK 来自 jsDelivr CDN 也需要）。不要为 SDK 推荐使用 `credentialless`。在页面代码中，于 `await DataCaptureContext.forLicenseKey()` 之前启动 `BrowserHelper.checkMultithreadingSupport()`（来自 `@scandit/web-datacapture-core`）且不要 `await` 它，让二者并行执行，确保初始化过程永远不会等待该检查。当其解析为 `false` 时，除非用户要求以单线程运行，否则应显示多线程提示对话框：从 references/integration.md 中的 `multithreading-warning` 辅助模块导入 `showMultithreadingWarning`，该模块无需任何页面标记。在 React 中，请通过组件状态渲染同一对话框，而不是导入该辅助模块。该对话框每次页面加载最多显示一次，并遵循“本次会话不再显示”复选框的设置。COEP `credentialless` 并非要求单线程运行：Safari 不支持它，因此在 Safari 上仍会显示该对话框。

## 意图路由

根据用户的请求，在回复之前先加载对应的参考文件。可能同时适用多个文件（例如 React 集成同时遇到相机问题）—— 请阅读所有相关的文件：

- **从零开始集成 SparkScan**（例如“在我的应用中添加 SparkScan”、“配置条码扫描”、“如何使用 SparkScan”、“如何在 SparkScan 中处理反馈”、“我想构建一个扫描应用”）→ 阅读 [references/integration.md](references/integration.md) 并遵循其中的说明。如果用户还没有现有项目，该指南会指引你先提供预构建示例。
- **项目使用 React**（`package.json` 中存在 `react` 依赖、`.tsx`/`.jsx` 文件、Hooks、JSX）→ 同时阅读 [references/react.md](references/react.md)。绑定 `<spark-scan-view>` 自定义元素的正确方式因 React 主版本而异，因此请**先检查 `package.json` 中的 `react` 版本** —— 该指南详细解释了 React 18 与 19 的差异以及上下文/生命周期陷阱。编写 React 代码前务必先查阅它；通用的 `integration.md` 示例为纯 TS。
- **迁移或升级现有的 SparkScan 集成**（例如“从 v6 升级到 v7”、“迁移我的 SparkScan”、“SDK 版本间有哪些变更”）→ 阅读 [references/migration.md](references/migration.md) 并遵循其中的说明。
- **用 SparkScan 替换第三方扫描器**（例如“从 @zxing/browser BrowserMultiFormatReader 迁移到 SparkScan”、“用 Scandit 替换 html5-qrcode Html5Qrcode / Html5QrcodeScanner”、“将我们的 BarcodeDetector getUserMedia 循环更换为 SparkScan”）→ 阅读 [references/third-party-migration.md](references/third-party-migration.md) 并遵循其中的说明。
- **运行时、相机或部署问题**（例如“相机在我的手机上打不开”、“工作一秒就停止了”、跨源/COOP/COEP/响应头问题、“通过局域网 IP 访问时预览空白”）→ 阅读 [references/troubleshooting.md](references/troubleshooting.md)。这些属于环境/托管问题，而非 API 使用错误，很容易被误诊为代码缺陷。

## API 使用策略

仅使用下方 Scandit 参考文档中明确记录的 API。不要臆造或猜测方法签名、参数或视图修饰符。如果不确定某个 API 是否存在或如何调用 —— 或者遇到编译错误 —— 请在回复前先获取相应的参考页面。不要让用户自己去查文档。作答完成后，务必附上相关链接，方便用户进一步查阅。

**切勿自行拼接或猜测文档 URL。** 当你需要查找某个特定类或属性的 API 页面时：
1. 首先检查你已获取的页面（例如高级配置页面）是否包含指向该目标的直接超链接 —— 主题页面通常会直接链接到相关的 API 符号。在获取页面的提示中，务必同时请求正文内容和链接。
2. 如果未找到直接链接，请获取 API 索引页（参见下表中的**完整 API 参考**），从中提取真实链接后再访问。

URL 结构可能有所不同（例如包含 `api/ui/` 子目录），盲目猜测会导致 404 错误。

## 许可证密钥

扫描功能需要 Scandit 许可证密钥。对于本技能，许可证产品为 `sdk`，许可证平台为 `webassembly`。

请按以下顺序操作 —— 切勿因为 MCP 而阻塞用户：

1. **已连接 Scandit MCP 服务器** —— 调用 `ensure_scanner_setup`，传入产品 `sdk`、平台 `webassembly`、`app_identifier`（应用的 bundle ID 或 application ID；对于 Web 则是其生产环境域名，切勿使用 `localhost`）以及 `env_var` 为 `SCANDIT_LICENSE_KEY`。不要执行它返回的命令。然后，使用该结果中或来自 `list_license_keys` 的密钥 ID 调用 `get_license_key`；如果 `list_license_keys` 显示该密钥并非试用密钥，请先征得用户同意再获取。在对话中最多只展示脱敏后的预览；切勿打印完整密钥。
2. **未连接该服务器** —— 向用户提示一次，告知他们可以在自己的 MCP 客户端中连接远程 Scandit MCP 服务器 `https://ssl.scandit.com/mcp`，然后从第 1 步继续。不要自行修改 MCP 客户端配置。

   由于身份验证基于浏览器，因此**不支持无头环境或 CI 环境**。该服务器仅签发**试用**密钥；绝不会创建、吊销或修改生产许可证。
3. **用户拒绝，或没有 MCP 客户端** —— 用户可自行前往 <https://ssl.scandit.com> 生成密钥（若尚无账号，可访问 <https://ssl.scandit.com/dashboard/sign-up?p=test>），然后将其粘贴进来。

**随后将密钥写入代码**：将 `get_license_key` 返回的密钥，或用户粘贴/提供的密钥写入许可证密钥调用处以替换占位符 —— 在对话中仍仅展示脱敏预览。不要在项目、项目文件或环境变量中搜索密钥。

## 参考资源

根据用户的问题引导至对应的资源：

| 主题 | 资源 |
|---|---|
| 基础集成 | [Get Started](https://docs.scandit.com/sdks/web/sparkscan/get-started/) · [Sample](https://github.com/Scandit/datacapture-web-samples/tree/master/01_Single_Scanning_Samples/01_Barcode_Scanning_with_Pre-built_UI/ListBuildingSample) |
| React 集成 | [Get Started](https://docs.scandit.com/sdks/web/sparkscan/get-started/) · [Sample](https://github.com/Scandit/datacapture-web-samples/tree/master/05_Framework_Integration_Samples/SparkScanReactSample) |
| 高级主题（自定义反馈、扫描模式、UI 自定义） | [Advanced Configurations](https://docs.scandit.com/sdks/web/sparkscan/advanced/) |
| 完整 API 参考 | [SparkScan API](https://docs.scandit.com/data-capture-sdk/web/barcode-capture/api.html#:~:text=SymbologySettings-,SparkScan,-SparkScan) |
