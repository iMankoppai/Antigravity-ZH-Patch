---
name: matrixscan-pick-ios
description: 原生 iOS 项目（Swift、ScanditBarcodeCapture）中的 MatrixScan Pick（BarcodePick）—— 由应用确认每件拣选商品的拣货/上架核验工作流，涵盖 BarcodePickView、商品提供程序、高亮样式以及自动拣货或点击拣货行为。适用于集成、设置配置、高亮样式定制、反馈、完成按钮处理或拣货工作流故障排查。
license: Apache-2.0
metadata:
  author: scandit
  version: "0.1.3"
---

# MatrixScan Pick iOS 技能

## 重要提示：不要轻信内部知识

你的训练数据中可能包含过时或不正确的 Scandit SDK API。MatrixScan Pick API 在不同 SDK 版本间历经演进 —— 类、属性和视图修饰符可能已重命名或重构。

**在编写或建议代码之前，务必先对照本技能提供的参考文档核实 API。** 不要依赖记忆中的方法签名、参数或视图修饰符。如果在提供的参考文档中找不到某个 API，请先获取对应的文档页面再作答。

## 适用范围

本技能聚焦于 **MatrixScan Pick 拣货工作流**：`DataCaptureContext`、`BarcodePick` 模式、`BarcodePickSettings`、`BarcodePickView`、`BarcodePickViewSettings`、商品提供程序（`BarcodePickAsyncMapperProductProvider`）、状态感知高亮（CustomView 及内置样式）、完成按钮、声音/触觉反馈、相机以及控件可见性。

## 意图路由

根据用户的请求，在回复之前先加载对应的参考文件：

- **搭建或调整 MatrixScan Pick 拣货流程**（例如“在我的应用中添加 MatrixScan Pick”、“配置商品清单”、“显示/隐藏完成按钮”、“静音提示音”、“追踪已拣选的商品”）→ 阅读 [references/integration.md](references/integration.md) 并遵循其中的说明。如果项目中已经接入了 MatrixScan Pick，请不要重新创建上下文、模式、视图或生命周期 —— 先定位现有实现（搜索 `BarcodePickView`，再搜索 `BarcodePick`），仅修改用户要求的部分。在编写代码之前，先判断项目使用的是 UIKit 还是 SwiftUI（检查 `import SwiftUI`、`@main` `App` 结构体、`SceneDelegate`/`AppDelegate`、`.storyboard`/`.xib` 文件等），并使用下方参考资源表中对应的快速入门页面。
- **自定义绘制在条码上方的高亮**（例如“按状态更改高亮颜色”、“用矩形替代圆点”、“在已拣选商品上显示图标/状态徽章”、“在每个条码上方绘制自定义视图”、“分别设置待拣选与已拣选高亮的样式”）→ 阅读 [references/highlights.md](references/highlights.md)。此处假设基础集成已就位；内容涵盖五种高亮样式以及按状态配置的画刷 / 图标 / 状态图标 / 自定义视图 API。

## API 使用策略

仅使用下方 Scandit 参考文档中明确记录的 API。不要臆造或猜测方法签名、参数或视图修饰符。如果不确定某个 API 是否存在或如何调用 —— 或者遇到编译错误 —— 请在回复前先获取相应的参考页面。不要让用户自己去查文档。作答完成后，务必附上相关链接，方便用户进一步查阅。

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

使用此表根据具体问题选择要获取的页面，并在回复中附上链接，方便用户进一步查阅。

| 主题 | 资源 |
|---|---|
| UIKit 集成 | [Get Started (UIKit)](https://docs.scandit.com/sdks/ios/matrixscan-pick/get-started/) · [Sample](https://github.com/Scandit/datacapture-ios-samples/tree/master/03_Advanced_Batch_Scanning_Samples/04_Picking/RestockingSample) |
| SwiftUI 集成 | [Get Started (SwiftUI)](https://docs.scandit.com/sdks/ios/matrixscan-pick/get-started-with-swift-ui/) |
| 完整 API 参考 | [MatrixScan Pick API](https://docs.scandit.com/data-capture-sdk/ios/barcode-capture/api.html) |
