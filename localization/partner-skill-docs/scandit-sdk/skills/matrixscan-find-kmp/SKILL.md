---
name: matrixscan-find-kmp
description: Kotlin Multiplatform（KMP）项目中的 MatrixScan Find（BarcodeFind）—— com.scandit.datacapture.kmp Maven 构件、com.kmp.datacapture.barcode.find 导入。在 Android/iOS 间共享搜索与查找工作流 —— 构建商品清单、在众多条码中查找特定条码、使用 BarcodeFindView UI（Compose 或基础视图）。适用于集成、商品清单设置、结果处理、UI 自定义、生命周期接线或搜索与查找工作流故障排查。
license: Apache-2.0
metadata:
  author: scandit
  version: "1.0.3"
---

# MatrixScan Find KMP 技能

## 重要提示：不要轻信内部知识

你的训练数据可能完全不包含 Scandit Kotlin Multiplatform（KMP）SDK —— 它是一个全新的 SDK（首次发布于 8.6 版本），拥有独立的包名（`com.kmp.datacapture.*`）、独特的构造模式，以及内置于 `expect`/`actual` 类中的分平台差异行为。切勿假定它的行为与 Android 或 iOS 原生 SDK 一致，也切勿因为 Android 或 iOS 上存在某个等效接口就假定 KMP API 中也存在它。

**在编写或建议代码之前，务必先对照本技能提供的参考文档核实 API。** 如果在提供的参考文档中找不到某个 API，请先获取对应的文档页面再作答。

值得重点留意的 KMP 专属注意事项：

- `BarcodeFind` 通过伴生工厂 `BarcodeFind.forContext(dataCaptureContext, settings)` 构造 —— 既不是直接构造函数，也不是 `forDataCaptureContext`（那是 non-KMP 的命名；KMP 将其重命名为 `forContext`）。
- `BarcodeFindView` 的构造方式存在**平台差异**：在 Android 上其构造函数为 `BarcodeFindView(context, barcodeFind, settings)`，需要传入 Android `Context`；在 iOS 上则为 `BarcodeFindView(barcodeFind, settings)` —— 不接收上下文参数。共享（`commonMain`）代码无法自行构造该视图；需由各平台宿主构造后再交回共享的页面模型（详见 [`references/integration.md`](references/integration.md)）。
- `BarcodeFindView.prepareSearching()` **仅限 iOS**，**不属于** KMP `BarcodeFindView` 的 API 范围（SDC-32543）—— 它在 KMP 中根本不作为方法存在。在 KMP 上，跨平台的生命周期钩子是 `onResume()` / `onPause()`；在内部，iOS 的 `onResume()` `actual` 实现会自动代你调用原生的 `prepareSearching()`。切勿建议从 KMP 共享代码或 Android 代码中调用 `prepareSearching()`。
- `BarcodeFindView.cameraStateOnStop` 和 `BarcodeFindView.setProperty(name, value)` 声明在通用的 `BarcodeFindView` `expect` 类上（因此在双平台上均可编译通过），但仅在 iOS 上实际生效 —— Android 的 `actual` 实现对两者均为空操作（no-op）。不要依赖它们来改变 Android 行为。
- 将原始（非 Compose）`BarcodeFindView` 嵌入 UI：在 Android 上调用 `barcodeFindView.toAndroidView()`（扩展函数，返回底层的 `android.view.View`）；在 iOS 上调用 `barcodeFindView.toUIView()`（`BarcodeFindView` 自身的成员函数）。这两种调用形式不同 —— 切勿混淆。
- `BarcodeFind.setItemList(items: Set<BarcodeFindItem>)` 及整个商品搜索流程仅涉及 `BarcodeFindItem` / `BarcodeFindItemSearchOptions` / `BarcodeFindItemContent` —— 切勿臆造名为 “BarcodeFindItemList” 的集合类型。
- `BarcodeFindListener` 为 `onSessionUpdated(session)` 提供了默认（空）实现，但 `onSearchPaused`、`onSearchStarted` 和 `onSearchStopped` 没有默认实现，必须予以实现。
- MatrixScan Find 常与 SparkScan 搭配使用（先用 SparkScan 扫描生成清单，再用 BarcodeFind 定位这些商品）—— 参见 [`references/integration.md`](references/integration.md) 中的“SparkScan hand-off”说明。如果用户的问题纯粹是关于 SparkScan（扫描而非查找），请将其路由至 `sparkscan-kmp` 技能。

## 意图路由

根据用户的请求，对于以下场景请阅读 [`references/integration.md`](references/integration.md) 并遵循其中的说明：

- **从零开始集成 MatrixScan Find**（例如“在我的 KMP 应用中添加 MatrixScan Find”、“配置 BarcodeFind”、“如何使用 BarcodeFind 搜索商品”）
- **构建待查找的商品清单**（例如“如何设置要查找的条码清单”、“为找到的商品添加信息/图片”、“使用自定义颜色高亮商品”）
- **处理已找到的商品**（例如“如何得知商品何时被找到”、“用户点击完成按钮时会发生什么”）
- **转换已扫描的条码数据**（例如“匹配前对扫描到的条码数据进行规范化”、“在搜索过程中忽略特定条码”）
- **自定义反馈**（例如“修改找到商品时的提示音”、“禁用振动”）
- **自定义 BarcodeFindView UI**（例如“隐藏轮播栏”、“修改提示文案”、“隐藏完成按钮”）
- **使用 Compose Multiplatform**（例如“在 `@Composable` 代码中使用 BarcodeFind”、“barcode-compose 的 BarcodeFindView 可组合函数”）
- **跨 Android/iOS 接线生命周期**（例如“为什么我的 BarcodeFindView 会卡住”、“BarcodeFindView 的 onResume/onPause”）

本技能仅涵盖集成（没有迁移指南 —— KMP 上的 MatrixScan Find 不存在可迁移的早期 KMP 版本）。

## API 使用策略

仅使用下方 Scandit 参考文档中明确记录的 API。不要臆造或猜测方法签名、参数或属性名。如果不确定某个 API 是否存在或如何调用 —— 或者遇到编译错误 —— 请在回复前先获取相应的参考页面。不要让用户自己去查文档。作答完成后，务必附上相关链接，方便用户进一步查阅。

**切勿自行拼接或猜测文档 URL。** 当你需要查找某个特定类或属性的 API 页面时：
1. 首先检查你已获取的页面是否包含指向该目标的直接超链接。
2. 如果未找到直接链接，请获取快速入门 / 高级配置页面（参见下表），从中提取真实链接后再访问。

URL 结构可能有所不同，盲目猜测会导致 404 错误。KMP SDK 较新，下方引用的某些主题快速入门页面可能尚未面向 `kmp` 平台发布 —— 如果链接返回 404，请回退至通用文档首页 https://docs.scandit.com/ 并告知用户该页面可能尚未发布。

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
| 快速入门 | [Intro](https://docs.scandit.com/sdks/kmp/matrixscan-find/intro/) · [Get Started](https://docs.scandit.com/sdks/kmp/matrixscan-find/get-started/) |
| 高级配置（自定义、转换器、过滤） | [Advanced Configurations](https://docs.scandit.com/sdks/kmp/matrixscan-find/advanced/) |
| 示例应用（SparkScan 搜索 + BarcodeFind 查找） | 位于单仓库内：`frameworks/kmp/samples/03_Advanced_Batch_Scanning_Samples/03_Search_and_Find/SearchAndFindSample` |
| 核心概念（上下文、相机、视图） | [Core Concepts](https://docs.scandit.com/sdks/kmp/core-concepts/) |
| SparkScan（搜索与查找中的“搜索”部分） | 路由至 `sparkscan-kmp` 技能 |
