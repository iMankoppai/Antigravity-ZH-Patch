---
name: matrixscan-ar-annotation-ios
description: 原生 iOS Swift 项目（UIKit/SwiftUI —— 仅限 Swift，非 C#/.NET）中的 MatrixScan AR 标注 —— 附加在已跟踪条码上的信息标注、弹出菜单、状态图标和响应式标注。适用于添加标注、自定义外观与内容、控制显示时机或处理标注点击——管线搭建归属 matrixscan-ar-ios；C#/.NET 应用请使用 matrixscan-ar-net-ios 或 matrixscan-ar-net-maui。
license: Apache-2.0
metadata:
  author: scandit
  version: "1.0.1"
---

# MatrixScan AR 标注 iOS 技能

## 关键提示：切勿依赖内部记忆

你的训练数据中可能包含过时或不准确的 Scandit SDK API。MatrixScan AR API 在 SDK 版本之间变化显著——属性被重命名、移除或重构，且 v8 中期新增了新的标注类型（例如 `BarcodeArResponsiveAnnotation`）。

**在编写或建议代码之前，务必根据本技能提供的参考资料验证 API。**切勿依赖记忆中的方法签名、参数或视图修饰符。如果在提供的参考资料中找不到某个 API，请先获取相关文档页面再作答。

本技能范围**仅限标注（annotations）**。高亮、从零搭建 MatrixScan AR、相机/闪光灯/码制配置以及会话级扫描监听器均超出范围，由同级技能处理。

## 意图路由

根据用户请求，在回复前加载对应的参考文件。单个问题可能跨越多个意图（例如“添加带有自定义标题的可点击信息标注”同时跨越三项）——遇到这种情况请加载每一个匹配的参考文件。

- **集成 MatrixScan AR 标注**（例如“在我的应用中添加标注”、“为每个条码附加状态图标”、“使用 BarcodeArInfoAnnotation / BarcodeArPopoverAnnotation / BarcodeArResponsiveAnnotation”、“有哪些可用的标注类型？”）→ 阅读 [references/integration.md](references/integration.md) 并遵循其中的说明。编写任何集成代码前，先判断项目使用的是 UIKit 还是 SwiftUI（检查 `import SwiftUI`、`@main` `App` 结构体、`SceneDelegate`/`AppDelegate`、`.storyboard`/`.xib` 文件等），并从下方参考资料表中加载对应的快速入门页面。
- **自定义标注**（例如“更改标注锚点”、“设置信息标注的标题文本”、“让标注仅在点击时出现”、“自定义弹出菜单按钮”、“使用小宽度预设”、“让标注背景透明”、“在近景和远景视图之间切换”）→ 阅读 [references/customization.md](references/customization.md) 并遵循其中的说明。
- **处理用户与 MatrixScan AR 标注的交互**（例如“用户点击标注时执行 ...”、“响应弹出菜单按钮点击”、“检测信息标注页眉/页脚的点击”）→ 阅读 [references/user-interaction.md](references/user-interaction.md) 并遵循其中的说明。

标注交互**不使用** `BarcodeArViewUIDelegate`（该委托仅用于高亮点击）。每种可点击的标注类型都有各自的专属委托。详见 `user-interaction.md`。

## API 使用策略

仅使用以下 Scandit 参考资料中明确记录的 API。切勿编造或猜测方法签名、参数或视图修饰符。如果不确定某个 API 是否存在或如何调用——或者遇到编译错误——请先获取相关参考页面再回复。不要让用户自己去查文档。作答后，务必附上相关链接以便用户进一步了解。

**绝不要自行拼凑或猜测文档 URL。**当你需要某个特定类或属性的 API 页面时：
1. 首先检查你已获取的页面（例如某个标注类页面）是否包含指向该页面的直接超链接——主题页面通常会直接链接到相关的 API 符号。发起抓取请求时务必同时要求提取链接与正文。
2. 如果未找到直接链接，请获取 API 索引页（见下表中的**完整 API 参考**），从中提取实际链接后再访问。

URL 结构可能会有所不同（例如包含 `api/ui/` 子目录），盲目猜测会导致 404 错误。

## 参考资料

使用此表针对具体问题选择要拉取的正确页面，并在回复中附上链接以便用户进一步了解。不要让用户自己去查阅文档。

| 主题 | 资源 |
|---|---|
| UIKit 集成 | [快速入门（UIKit）](https://docs.scandit.com/sdks/ios/matrixscan-ar/get-started/) · [示例](https://github.com/Scandit/datacapture-ios-samples/tree/master/03_Advanced_Batch_Scanning_Samples/01_Batch_Scanning_and_AR_Info_Lookup/MatrixScanARSimpleSample) |
| SwiftUI 集成 | [快速入门（SwiftUI）](https://docs.scandit.com/sdks/ios/matrixscan-ar/get-started-with-swift-ui/) |
| 完整 API 参考 | [MatrixScan AR API](https://docs.scandit.com/data-capture-sdk/ios/barcode-capture/api.html) |
