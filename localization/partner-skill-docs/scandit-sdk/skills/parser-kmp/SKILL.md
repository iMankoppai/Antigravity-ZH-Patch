---
name: parser-kmp
description: Kotlin Multiplatform（KMP）项目中的 Scandit Parser —— com.scandit.datacapture.kmp:parser 构件、com.kmp.datacapture.parser 导入。在 commonMain 中将条码/RFID 数据字符串（GS1 AI、GS1 Digital Link、HIBC、Swiss QR、VIN、IATA 登机牌、EPC）解析为 ParsedField 值。AAMVA 驾驶证属于 ID Capture（id-capture-* 技能）。适用于 Parser 配置、数据格式设置、解析结果处理或解析故障排查。
license: Apache-2.0
metadata:
  author: scandit
  version: "1.0.3"
---

# Parser KMP 技能

## 重要提示：不要轻信内部知识

Scandit 的 Kotlin Multiplatform（KMP）SDK 是全新发布的，自 8.6 版本起推出。你的训练数据几乎肯定早于它发布的时间，且对其 API **毫无**可靠了解 —— 切勿拿你熟悉的 Android 或 iOS 原生 SDK 去套用模式。KMP API 的包名为 `com.kmp.datacapture.*`（**而非** `com.scandit.datacapture.*`），其形态在若干关键点上与两个原生 SDK 均存在差异（见下文）。

**在编写或建议代码之前，务必先对照本技能提供的参考文档核实 API。** 不要依赖记忆中来自其他任何 Scandit 平台的方法签名、参数或属性名。如果在提供的参考文档中找不到某个 API，请先获取对应的文档页面再作答。

值得重点留意的 KMP 专属注意事项：

- 导入根路径为 `com.kmp.datacapture.parser.*` —— 例如 `com.kmp.datacapture.parser.Parser`、`com.kmp.datacapture.parser.ParserDataFormat`。切勿在 KMP 代码中编写 `com.scandit.datacapture.parser.*`。
- 创建方式为伴生工厂 `Parser.forFormat(dataCaptureContext, format)` —— 接收共享的 `DataCaptureContext` 和一个 `ParserDataFormat` 值。在 KMP 上没有裸构造函数，也没有 `Parser.create(format)` 或 `Parser.fromJson(...)`。
- `ParserDataFormat` 恰好包含七个值：`GS1_AI`、`HIBC`、`SWISS_QR`、`VIN`、`IATA_BCBP`、`GS1_DIGITAL_LINK`、`EPC`。**不存在 `AAMVA` 值** —— 切勿臆造。AAMVA 驾驶证数据由 ID Capture 处理，而非本 Parser。
- `parser.parseString(data: String)` 和 `parser.parseRawData(data: ByteArray)` 均返回 `ParsedData` 且标注为 `@Throws(Exception::class)`。解析失败时它们会抛出 `ParserException`（一个双平台共用的普通 `RuntimeException` 子类 —— iOS 没有原生解析异常类型，底层会将其 `NSError` 映射为此同一个通用 `ParserException`）。请优先捕获 `ParserException`（以读取 `code`、`message`、`additionalInfo`），仅将 `Exception` 作为未预期异常的兜底捕获。
- `ParsedData` 暴露 `fields: List<ParsedField>`、`fieldsByName: Map<String, ParsedField>`、`fieldsWithIssues: List<ParsedField>`（包含警告的字段）以及 `jsonString: String`。`ParsedData` 本身没有顶层的 “issues” 列表 —— 按字段划分的警告位于 `ParsedField.warnings` 上。
- `ParsedField` 暴露 `name: String`、`parsed: Any?`、`rawString: String` 以及 `warnings: List<ParserIssue>`。`parsed` 的实际运行时类型（字符串、数值、映射等）取决于具体字段 —— 类型转换前请查阅对应格式的字段文档。
- `ParserIssue` 仅暴露 `code: ParserIssueCode` 和 `message: String` —— 问题对象本身没有严重级别或字段名属性（它所属的字段由它所在的 `ParsedField.warnings` 列表隐含指明）。`ParserIssueCode` 和 `ParserIssueAdditionalInfoKey` 是跨平台共享的普通 Kotlin 枚举。
- `parser.setOptions(options: Map<String, Any>)` 接收普通的 Kotlin `Map`，而非分平台的选项构建器。可用键因格式而异，且仅对支持它们的格式生效（例如 GS1 AI：`allowHumanReadableCodes`、`strictMode`；Swiss QR：`strictMode`、`minimalVersion`；VIN：`strictMode`、`falsePositiveCompensation`；GS1 Digital Link：`strictMode`、`outputHumanReadableString`）。HIBC、IATA BCBP 和 EPC 当前不接收任何选项。
- 解析本身**不需要相机，也不需要相机权限** —— `Parser` 只需要一个使用已启用解析功能的许可证密钥构造的 `DataCaptureContext`。仅当你同时需要采集条码并送入解析器时，才需要相机配置、`AndroidManifest.xml`/`Info.plist` 权限条目以及扫描模式 —— 对于扫描部分，请将用户路由至 `barcode-capture-kmp` 或 `sparkscan-kmp`。
- 许可证密钥占位符必须严格为 `-- ENTER YOUR SCANDIT LICENSE KEY HERE --`。

## 意图路由

根据用户的请求，在回复之前先加载对应的参考文件：

- **创建 Parser、解析数据字符串/原始字节数据、读取解析后的字段、处理解析问题/异常，或将 Parser 与条码扫描结果结合**（例如“在我的 KMP 应用中添加 Parser”、“解析这个 GS1 条码”、“如何读取 HIBC 字段”、“为什么 parseString 抛出了异常”、“解析我刚刚扫描的条码”）→ 阅读 [`references/integration.md`](references/integration.md) 并遵循其中的说明。
- **配置相机、BarcodeCapture 或 SparkScan 本身**（而非解析器）→ 本技能仅涵盖 Parser 部分；请将扫描配置交由 `barcode-capture-kmp` 或 `sparkscan-kmp` 处理。
- **AAMVA / 驾驶证条码字段提取** → 这不由 Parser 处理；请改路由至相应的 `id-capture-*` 技能。

## API 使用策略

仅使用下方 Scandit 参考文档中明确记录的 API。不要臆造或猜测方法签名、参数或属性名 —— 绝不要在未核实 KMP 是否同样适用的情况下直接照搬 Android 原生或 iOS 原生 SDK 的签名。如果不确定某个 API 是否存在或如何调用 —— 或者遇到编译错误 —— 请在回复前先获取相应的参考页面。不要让用户自己去查文档。作答完成后，务必附上相关链接，方便用户进一步查阅。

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
| 快速入门 | [Get Started](https://docs.scandit.com/sdks/kmp/parser/get-started/) |
| 支持的数据格式 | [Supported Data Formats](https://docs.scandit.com/parser/formats.html) |
| 核心概念（上下文、集成） | [Core Concepts](https://docs.scandit.com/sdks/kmp/core-concepts/) |
| 结合扫描使用 | [BarcodeCapture KMP](https://docs.scandit.com/sdks/kmp/barcode-capture/get-started/) · [SparkScan KMP](https://docs.scandit.com/sdks/kmp/sparkscan/get-started/) |
