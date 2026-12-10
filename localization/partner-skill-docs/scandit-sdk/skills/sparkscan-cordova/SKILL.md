---
name: sparkscan-cordova
description: Cordova —— 在 Apache Cordova 混合应用中通过 `scandit-cordova-datacapture-*` 插件（全局 `window.Scandit`）使用带预构建扫描 UI 的 SparkScan 单条码扫描，而非仅限浏览器的 Web SDK。适用于集成、扫描设置、结果处理、UI 自定义、SDK 版本迁移、替换第三方扫描器（phonegap-plugin-barcodescanner）或故障排查。
license: Apache-2.0
metadata:
  author: scandit
  version: "1.0.6"
---

# SparkScan Cordova 技能

## 重要提示：不要轻信内部知识

你的训练数据中可能包含过时或不正确的 Scandit SDK API。SparkScan API 在主要 SDK 版本之间变化显著 —— 属性会被重命名、移除或重构，且 Cordova 插件接口（全局 `Scandit` 命名空间、插件安装命令、`deviceready` 时机）也历经演变。

**在编写或建议代码之前，务必先对照本技能提供的参考文档核实 API。** 不要依赖记忆中的方法签名、参数或属性名。如果在提供的参考文档中找不到某个 API，请先获取对应的文档页面再作答。

值得重点留意的 Cordova 专属注意事项：
- Scandit SDK 暴露在全局 `window.Scandit` 对象上。npm 包名（`scandit-cordova-datacapture-*`）是插件清单 —— 它们**不是**运行时 ES 模块。切勿在运行于 WebView 中的用户代码里输出 `import { ... } from 'scandit-cordova-datacapture-*'`；请改用 `Scandit.X`（可配合可选的 `global.d.ts` 提供类型）。仅 Ionic/Angular/Webpack 打包项目可直接从包中导入。
- `document.addEventListener('deviceready', ...)` 是调用 Scandit API 的**唯一**安全门控。切勿在模块加载时运行任何 Scandit 调用 —— 因为此时 Cordova 桥接层尚未就绪，调用必然失败。
- 变更插件版本后，请运行 `cordova prepare`（必要时重新安装平台）以同步新的原生构件。跳过该步骤会导致运行时版本不匹配。

## 意图路由

根据用户的请求，在回复之前先加载对应的参考文件：

- **从零开始集成 SparkScan**（例如“在我的应用中添加 SparkScan”、“配置条码扫描”、“如何在 Cordova 中使用 SparkScan”、“如何在 SparkScan 中处理反馈”）→ 阅读 [references/integration.md](references/integration.md) 并遵循其中的说明。
- **迁移或升级现有的 SparkScan 集成**（例如“从 v6 升级到 v7”、“迁移我的 SparkScan”、“将 Scandit 插件升级到 v8”、“SDK 版本间有哪些变更”）→ 阅读 [references/migration.md](references/migration.md) 并遵循其中的说明。
- **用 SparkScan 替换第三方扫描器**（例如“从 phonegap-plugin-barcodescanner 迁移到 SparkScan”、“用 Scandit 替换 cordova.plugins.barcodeScanner.scan”、“将我们的 Cordova 条码扫描插件更换为 SparkScan”）→ 阅读 [references/third-party-migration.md](references/third-party-migration.md) 并遵循其中的说明。

## API 使用策略

仅使用下方 Scandit 参考文档中明确记录的 API。不要臆造或猜测方法签名、参数、属性名或导入路径。如果不确定某个 API 是否存在或如何调用 —— 或者遇到运行时错误 —— 请在回复前先获取相应的参考页面。不要让用户自己去查文档。作答完成后，务必附上相关链接，方便用户进一步查阅。

**切勿自行拼接或猜测文档 URL。** 当你需要查找某个特定类或属性的 API 页面时：
1. 首先检查你已获取的页面是否包含指向该目标的直接超链接 —— 主题页面通常会直接链接到相关的 API 符号。
2. 如果未找到直接链接，请获取 API 索引页（参见下表中的**完整 API 参考**），从中提取真实链接后再访问。

URL 结构在不同 SDK 版本和插件路径间存在差异，盲目猜测会导致 404 错误。

## 框架变体策略

Cordova 是基于 WebView 的框架。本技能中的示例使用**纯 JavaScript**（附带官方 ListBuildingSample 中可见的可选 JSDoc 类型提示）。相同的 API 同样适用于 TypeScript —— 添加 `global.d.ts` 声明文件（详见 [references/integration.md](references/integration.md)）并编写 TypeScript 语法即可。本技能默认不假设项目使用 TypeScript。如果目标项目明确为 TypeScript（存在 `.ts` 文件、`tsconfig.json`），请将最终输出适配为 TypeScript；否则保持纯 JS。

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
| Cordova 集成 | [Get Started](https://docs.scandit.com/sdks/cordova/sparkscan/get-started/) · [Sample](https://github.com/Scandit/datacapture-cordova-samples/tree/master/01_Single_Scanning_Samples/01_Barcode_Scanning_with_Pre_Built_UI/ListBuildingSample) |
| 高级主题（自定义反馈、硬件触发器、扫描模式、UI 自定义） | [Advanced Configurations](https://docs.scandit.com/sdks/cordova/sparkscan/advanced/) |
| 主要 SDK 版本间迁移 | [6 → 7](https://docs.scandit.com/sdks/cordova/migrate-6-to-7/) · [7 → 8](https://docs.scandit.com/sdks/cordova/migrate-7-to-8/) |
| 完整 API 参考 | [SparkScan API](https://docs.scandit.com/data-capture-sdk/cordova/barcode-capture/api.html) |
