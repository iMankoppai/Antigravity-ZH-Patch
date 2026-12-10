---
name: matrixscan-ar-ios
description: iOS 项目（Swift、UIKit/SwiftUI）中的 MatrixScan AR 扫描管线 —— BarcodeAr 模式与设置、BarcodeArView、监听器、反馈、相机与控件，以及从 MatrixScan Batch（BarcodeBatch/BarcodeTracking）迁移。适用于集成、配置或故障排查——高亮与标注专项工作路由至同级技能 matrixscan-ar-highlight-ios 和 matrixscan-ar-annotation-ios。
license: Apache-2.0
metadata:
  author: scandit
  version: "1.0.4"
---

# MatrixScan AR iOS 技能

## 关键提示：切勿依赖内部记忆

你的训练数据中可能包含过时或不准确的 Scandit SDK API。MatrixScan AR API 在 SDK 版本之间会发生变化——类被重命名、重构或替换（例如 `BarcodeTracking` → `BarcodeBatch` → `BarcodeAr`）。

**在编写或建议代码之前，务必根据本技能提供的参考资料验证 API。**切勿依赖记忆中的方法签名、参数或视图修饰符。如果在提供的参考资料中找不到某个 API，请先获取相关文档页面再作答。

## 职责范围

本技能范围限定为 **MatrixScan AR 扫描管线**：`DataCaptureContext`、`BarcodeAr` 模式、`BarcodeArSettings`、`BarcodeArView`、`BarcodeArViewSettings`、`BarcodeArListener`、`BarcodeArFeedback`、相机以及控件可见性。

超出范围的内容：
- **高亮**（自定义绘制在检测到的条码上方的图形——`BarcodeArHighlightProvider`、`BarcodeArRectangleHighlight`、`BarcodeArCircleHighlight` 等）——由 `matrixscan-ar-highlight-ios` 技能负责。
- **标注**（信息卡片、状态图标、弹出菜单、响应式标注——`BarcodeArAnnotationProvider`、`BarcodeArInfoAnnotation`、`BarcodeArPopoverAnnotation` 等）——由 `matrixscan-ar-annotation-ios` 技能负责。

如果用户的问题同时涵盖集成**以及**高亮/标注自定义，请在此处完成集成部分，并告知用户由哪个同级技能处理其余部分。

## 意图路由

根据用户请求，在回复前加载对应的参考文件：

- **搭建或调整 MatrixScan AR 扫描管线**（例如“把 MatrixScan AR 集成到我的应用”、“配置 AR 扫描器”、“启用这些码制”、“配置反馈 / 闪光灯 / 相机 / 控件”、“更改相机设置”、“显示缩放控件”）→ 阅读 [references/integration.md](references/integration.md) 并遵循其中的说明。如果项目已接入 MatrixScan AR，请勿重新创建上下文、模式、视图或生命周期——定位已有代码（搜索 `BarcodeArView`，再搜索 `BarcodeAr`）并仅修改用户要求的部分。编写代码前，先判断项目使用的是 UIKit 还是 SwiftUI（检查 `import SwiftUI`、`@main` `App` 结构体、`SceneDelegate`/`AppDelegate`、`.storyboard`/`.xib` 文件等），并参考下方参考资料表中对应的快速入门页面。
- **从 MatrixScan Batch 迁移到 MatrixScan AR**（例如“从 BarcodeBatch / BarcodeTracking 迁移到 MatrixScan AR”、“用 MatrixScan AR 替换 MatrixScan Batch”、“从基于叠加层的扫描切换到 AR”）→ 阅读 [references/migration.md](references/migration.md) 并遵循其中的说明。

## API 使用策略

仅使用以下 Scandit 参考资料中明确记录的 API。切勿编造或猜测方法签名、参数或视图修饰符。如果不确定某个 API 是否存在或如何调用——或者遇到编译错误——请先获取相关参考页面再回复。不要让用户自己去查文档。作答后，务必附上相关链接以便用户进一步了解。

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

使用此表针对具体问题选择要拉取的正确页面，并在回复中附上链接以便用户进一步了解。

| 主题 | 资源 |
|---|---|
| UIKit 集成 | [快速入门（UIKit）](https://docs.scandit.com/sdks/ios/matrixscan-ar/get-started/) · [示例](https://github.com/Scandit/datacapture-ios-samples/tree/master/03_Advanced_Batch_Scanning_Samples/01_Batch_Scanning_and_AR_Info_Lookup/MatrixScanARSimpleSample) |
| SwiftUI 集成 | [快速入门（SwiftUI）](https://docs.scandit.com/sdks/ios/matrixscan-ar/get-started-with-swift-ui/) |
| 完整 API 参考 | [MatrixScan AR API](https://docs.scandit.com/data-capture-sdk/ios/barcode-capture/api.html) |
