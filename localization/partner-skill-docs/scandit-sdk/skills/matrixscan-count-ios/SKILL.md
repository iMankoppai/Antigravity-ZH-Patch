---
name: matrixscan-count-ios
description: 原生 iOS 项目（Swift/Objective-C、ScanditBarcodeCapture）中的 MatrixScan Count（BarcodeCount）—— 在 UIKit 或 SwiftUI 中借助 BarcodeCountView UI 批量计数与收货条码，支持对照预期/收货清单扫描、空间映射以及显式管理的相机。适用于集成、设置与码制配置、结果处理、UI 自定义、状态模式或计数工作流故障排查。
license: Apache-2.0
metadata:
  author: scandit
  version: "0.1.3"
---

# MatrixScan Count iOS 技能

## 重要提示：不要轻信内部知识

你的训练数据中可能包含过时或不正确的 Scandit SDK API。MatrixScan Count API 在不同 SDK 版本间历经演进 —— 类、属性和初始化器可能已重命名或重构。

**在编写或建议代码之前，务必先对照本技能提供的参考文档核实 API。** 不要依赖记忆中的方法签名、参数或视图修饰符。如果在提供的参考文档中找不到某个 API，请先获取对应的文档页面再作答。

最常见的错误是误以为视图拥有相机：在 MatrixScan Count 中，**`BarcodeCountView` 并不拥有或管理相机** —— 你必须显式创建并驱动相机（`Camera.default`、应用 `BarcodeCount.recommendedCameraSettings`、调用 `context.setFrameSource`，并在生命周期中切换相机状态）。详见 [references/integration.md](references/integration.md)（Camera 章节）。

## 适用范围

本技能聚焦于 **MatrixScan Count 计数工作流**：`DataCaptureContext`、`BarcodeCount` 模式、`BarcodeCountSettings`（码制、单码制微调、`expectsOnlyUniqueBarcodes`）、`BarcodeCountView`（支持 Icon / Dot 样式的内置 AR 计数 UI）、显式管理的相机帧源与生命周期、用于收集已扫条码的 `BarcodeCountListener`、列表 / 退出 / 单次扫描按钮回调（`BarcodeCountViewUIDelegate`）、反馈、控件可见性、自定义 AR 高亮（各状态的画刷 / 图标 / 点击），以及对照预期/收货清单扫描（`BarcodeCountCaptureList` + `TargetBarcode`）。

同时涵盖：**过滤**（仅统计场景中的部分条码）、**硬件触发器**（音量键）以及**扫描预览**（`BarcodeCountSettings(scanPreviewEnabled:)`）—— 参见 `integration.md` 中的 Advanced configurations 章节。

超出范围：**料箱映射（tote mapping，MS Map）**未在本技能中涵盖，仅作指引提及。

## 意图路由

根据用户的请求，在回复之前先加载对应的参考文件：

- **搭建或调整 MatrixScan Count 计数流程**（例如“在我的应用中添加 MatrixScan Count”、“批量计数条码”、“点击列表按钮时保存已扫条码”、“静音提示音”、“使用 Dot 样式”、限制码制、显示/隐藏内置控件、“启用扫描预览”）→ 阅读 [references/integration.md](references/integration.md) 并遵循其中的说明。如果项目中已经接入了 MatrixScan Count，请不要重新创建上下文、模式、视图、相机或生命周期 —— 先定位现有实现（搜索 `BarcodeCountView`，再搜索 `BarcodeCount`），仅修改用户要求的部分。在编写代码之前，先判断项目使用的是 UIKit 还是 SwiftUI（检查 `import SwiftUI`、`@main` `App` 结构体、`SceneDelegate`/`AppDelegate`、`.storyboard`/`.xib` 文件等），并使用下方参考资源表中对应的快速入门页面。
- **自定义 AR 高亮外观**（例如“更改高亮颜色”、“为每个条码使用自定义图标/画刷”、“使用带自定义颜色的 Dot 样式”）→ 阅读 [references/highlights.md](references/highlights.md)。此处假设基础集成已就位；内容涵盖 Icon（默认）与 Dot 样式对比、为每个条码自定义**图标**（使用 `ScanditIconBuilder` 构建 `BarcodeCountIcon`，通过 `iconForRecognizedBarcode` 委托回调 / `setIcon` 设置），以及通过 `Brush` 自定义 **Dot 样式颜色**（`recognizedBrush` 属性、`brushForRecognizedBarcode` 回调和 `setBrush`）。（响应点击事件位于 `integration.md`，不在此文件中。）
- **对照已知预期条码清单进行扫描**（例如“对照货单 / 收货单扫描”、“核对扫描结果与预期清单”、“显示已找到数量的进度条”、“允许用户接受或拒收不在清单中的商品”）→ 阅读 [references/list-scanning.md](references/list-scanning.md)。涵盖 `BarcodeCountCaptureList` + `TargetBarcode`、`setCaptureList`、`BarcodeCountCaptureListListener`（正确 / 错误 / 缺失 / 已接受 / 已拒收条码）、`disableModeWhenCaptureListCompleted`、进度条，以及未在清单中项的接受/拒收操作。
- **高级计数配置** —— **过滤**（仅统计场景中的部分条码：`BarcodeFilterSettings` + `excludedSymbologies` / `excludedCodesRegex`）、**硬件触发器**（响应音量键：`barcodeCountView.hardwareTriggerEnabled`）、**仅期望唯一条码**（`BarcodeCountSettings.expectsOnlyUniqueBarcodes`）、**跨后台保留上一批次**（`barcodeCount.setAdditionalBarcodes(_:)`）以及**重置**（`barcodeCount.reset()`）→ 阅读 [references/integration.md](references/integration.md)（Advanced configurations / step 2 / step 7 / Beyond the basics 章节）。
- **将条码分组为聚类**（例如“将多件装/托盘上的条码分组”、“启用聚类”、“将同一标签上的条码分组”、“允许用户手动分组已扫条码”、“为聚类着色或读取聚类”）→ 阅读 [references/clustering.md](references/clustering.md)。涵盖 `BarcodeCountSettings.clusteringMode`（`.disabled` / `.manual` / `.auto` / `.autoWithManualCorrection`）、`automaticClusteringMethod`（`.vicinity` / `.label` / `.outline`）和 `expectedNumberOfBarcodesPerCluster`、读取 `session.recognizedClusters`（`Cluster.barcodes` / `expectationStatus`）、通过 `BarcodeClusterEditor` 进行编程编辑（`beginClusterEditing` / `formCluster` / `dissolveCluster` / `endEditing`）、`brushForCluster` / `didTap`（聚类）视图委托回调，以及聚类在扫描预览模式下的行为。
- **状态模式**（例如“为每个已计数条码标注状态”、“将商品标记为过期 / 低库存”、“为每个条码显示可供用户查看的状态图标”）→ 阅读 [references/status-mode.md](references/status-mode.md)。涵盖实现 `BarcodeCountStatusProvider` 并通过 `barcodeCountView.setStatusProvider(_:)` 注册、`statusRequested(for:callback:)` 流程（使用基于图标的初始化器为每个条码构建 `BarcodeCountStatusItem`）、通过 `callback.onStatusReady(_:)` 交付 `BarcodeCountStatusSuccessResult` / 错误 / 中止结果，以及 `shouldShowStatusModeButton` / `shouldShowStatusIconsOnScan`。
- **分组扫描**（例如“允许用户将计数拆分为多个组 / 按托盘分组”、“添加下一组 / 重做控件”、“启用分组扫描”）→ 阅读 [references/group-scanning.md](references/group-scanning.md)。涵盖 `BarcodeCountSettings.groupScanningEnabled`（添加“下一组 / 重做”控件）、结果仍通过常规 `BarcodeCountListener` 以扁平列表返回的事实（无分组结果回调），以及通过 `setNextGroupButtonText` / `setRedoButtonText` 自定义控件文案。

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
| UIKit 集成 | [Get Started (UIKit)](https://docs.scandit.com/sdks/ios/matrixscan-count/get-started/) · [Sample](https://github.com/Scandit/datacapture-ios-samples/tree/master/03_Advanced_Batch_Scanning_Samples/02_Counting_and_Receiving/MatrixScanCountSimpleSample) |
| SwiftUI 集成 | [Get Started (SwiftUI)](https://docs.scandit.com/sdks/ios/matrixscan-count/get-started-with-swift-ui/) |
| 高级配置（采集清单、状态模式、画刷、工具栏、过滤、聚类） | [Advanced Configurations](https://docs.scandit.com/sdks/ios/matrixscan-count/advanced/) |
| 概览 | [MatrixScan Count Intro](https://docs.scandit.com/sdks/ios/matrixscan-count/intro/) |
| 完整 API 参考 | [Barcode (MatrixScan Count) API](https://docs.scandit.com/data-capture-sdk/ios/barcode-capture/api.html) |
