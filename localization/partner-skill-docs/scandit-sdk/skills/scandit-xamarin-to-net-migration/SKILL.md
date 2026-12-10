---
name: scandit-xamarin-to-net-migration
description: 在 Xamarin 应用已迁移至 .NET 技术栈（.NET for Android、.NET for iOS 或 .NET MAUI）之后（例如在运行 Microsoft 的 .NET 应用现代化工具之后），迁移 Scandit Data Capture SDK 集成。适用于项目已可作为 .NET/MAUI 构建但 Scandit 代码仍引用 `Scandit.DataCapture.*.Xamarin(.Forms)` 包、`.Unified` 命名空间或旧版 `Scandit.BarcodePicker.Xamarin` 的场景。负责替换 NuGet 包、修复 SDK-8 初始化、命名空间和视图、验证扫描功能，并交接至对应的 `*-net-android`/`-net-ios`/`-net-maui` 技能。仅迁移 Scandit SDK，不迁移通用应用代码。
license: Apache-2.0
metadata:
  author: scandit
  version: "1.0.0"
---

# Scandit Xamarin → .NET 迁移技能

在客户的 Xamarin 应用已经迁移到受支持的 .NET 技术栈（.NET for Android、.NET for iOS 或 .NET MAUI）之后，负责迁移其中的 **Scandit Data Capture SDK 集成**。Microsoft 已于 **2024 年 5 月 1 日**停止对 Xamarin 的支持，Scandit 也自 v8.0 起停止发布 Xamarin SDK 更新，因此迁移至现代 .NET 绑定是获取新版 Scandit 发布的唯一路径。

## 适用范围 —— 请先阅读此处，并告知用户

**本技能仅迁移 Scandit SDK，不涉及其他任何内容。** 它是一个*后置迁移*工具：前提是应用外壳已移植到 .NET/MAUI，本技能只负责修复通用迁移遗留下来的 Scandit 相关部分。

| 本技能**负责** | 本技能**不**触碰（由 Microsoft 的 .NET 应用现代化工具 + 客户团队负责） |
|---|---|
| 将 `Scandit.DataCapture.*.Xamarin(.Forms)` 包替换为对应的 .NET / `*.Maui` 等效包 | 将项目转换为 SDK 风格、将 Forms 头部项目合并为 MAUI 头部项目 |
| Scandit `.Unified` → 普通命名空间重命名及 `<scandit:…>` XAML `xmlns` | 通用的 `Xamarin.Forms` → `Microsoft.Maui` 命名空间/API 全面替换、`MessagingCenter`/`DisplayAlert`/`MainPage` 废弃项 |
| SDK-8 的 `Initialize()`（Android/iOS）或 `.UseScandit*()` 构建器链（MAUI） | 自定义渲染器 → 处理程序、平台效果、`DependencyService` → 依赖注入（DI） |
| 按 .NET/MAUI 绑定要求迁移 Scandit 视图/叠加层位置 | 没有 .NET 等效版本的第三方 NuGet 包 |
| Scandit 运行时前置条件（相机权限、Scandit 的最低操作系统版本要求） | 应用中的其余所有内容 |

如果项目**尚未迁移到 .NET/MAUI**（仍是 `MonoAndroid`/`Xamarin.iOS`/`Xamarin.Forms`、`packages.config`、旧式 `.csproj`），本技能**不会**对其进行转换。请停止操作并告知用户先运行 **Microsoft 的 .NET 应用现代化工具**，然后再回到此处完成 Scandit 部分。切勿手工硬做项目格式转换 —— 按设计该工作超出本技能范围（参见 [`references/detection.md`](references/detection.md) 中的 Precondition）。

> **使用哪个 Microsoft 工具？** Microsoft 目前推荐的路径是内置于 Visual Studio 2026 和 VS 2022（17.14.16+）中的 **[GitHub Copilot app‑modernization / upgrade agent](https://learn.microsoft.com/en-us/dotnet/core/porting/github-copilot-upgrade/overview)**。它**取代了现已废弃的 [.NET Upgrade Assistant](https://learn.microsoft.com/en-us/dotnet/core/porting/upgrade-assistant-overview)** —— 后者虽然仍可使用（且许多现有项目曾使用它完成迁移），但已不再是推荐工具。无论使用哪一个，都会生成本技能在其*之后*运行的 .NET/MAUI 应用外壳；请优先向用户推荐 Copilot 代理，并将用户消息中提到的 “Upgrade Assistant” 同样视为超出本技能范围的通用迁移工具。无论对方使用哪种工具，本技能的工作都是在应用能够作为 .NET/MAUI 构建之后开始的。

## 首要牢记的核心事实

**Scandit 的*方法* API 几乎没有变化 —— 真正的工作量集中在包 ID、Scandit *命名空间*以及初始化上。** Scandit .NET 绑定与 Xamarin 绑定采用*相同*的 PascalCase C# 接口（`DataCaptureContext.ForLicenseKey(...)`、`BarcodeCapture.Create(context, settings)`、`IBarcodeCaptureListener`、码制名称等）。真正发生变动的恰好只有本技能负责的四项内容：

1. **NuGet 包** —— 去掉 `.Xamarin` / `.Xamarin.Forms` 后缀（`Scandit.DataCapture.Core.Xamarin` → `Scandit.DataCapture.Core`），且针对 MAUI **补充** `.Maui` 配套包 —— 该配套包**仅存在于 Core 和 Barcode**。编写的每个包 ID 都请对照 [`references/scandit-packages.md`](references/scandit-packages.md) 核实；并非所有包名前缀都能靠猜（ID Capture 是 `Scandit.DataCapture.IdCapture`，而不是 `.Id`）。
2. **Scandit 命名空间（仅限 MAUI）** —— Forms 绑定中的 `.Unified` 命名空间和 `Scandit*Unified` 程序集在 MAUI 绑定中已不存在。详见 [`references/net-maui.md`](references/net-maui.md) 中的 “Scandit namespace rename”。这是 MAUI 路径中改动量最大的机械性编辑。
3. **Scandit 初始化** —— SDK 8 在 Android/iOS 上要求显式调用 `ScanditCaptureCore.Initialize()`（以及各产品的 `Scandit*.Initialize()`），或在 MAUI 上调用 `.UseScandit*()` 构建器链。Xamarin 6.x/7.x 会自行初始化，而 .NET 不会。
4. **Scandit 视图** —— 部分 Forms XAML 构造（最典型的是 `BarcodeCaptureOverlay`）并非 MAUI XAML 元素，需要迁入后台代码（参见 [`references/net-maui.md`](references/net-maui.md)）。

底层的**通用应用外壳**（SDK 风格 `.csproj`、头部项目合并、`Xamarin.Forms` → `Microsoft.Maui`、引导垫片、资源文件）**不是**本技能的工作 —— 它属于 Microsoft 的应用现代化工具，本技能假定该部分已完成。各扫描模式专属的 Scandit 调用点校验请委派给对应的实现技能（参见下方“交接”）。

## 重要提示：不要轻信内部知识

你的训练数据中可能包含过时或不正确的 Scandit SDK API、错误的包名和陈旧模板。它尤其容易凭空臆造并不存在的 Scandit “Xamarin → .NET 重命名” —— 实际上 C# API 在两套绑定之间大体稳定。

**在编写或建议代码之前，务必先对照本技能的参考文档（以及你要交接的各产品实现技能）核实 API、包名和版本号。** 不要依赖记忆中的方法签名、参数、属性名、包 ID 或版本号。切勿编造 NuGet 版本 —— 请从 nuget.org 获取最新稳定版。如果在提供的参考文档中找不到某些内容，请先获取对应的文档页面再作答。

值得重点留意的迁移专属注意事项：

- **切勿对客户源码执行不可逆的破坏性操作。** 修改前请确认存在 git 分支（或备份副本），并记录起始提交哈希，以便迁移可回滚。
- **严禁为了通过编译而删除、注释或桩化（stub）任何 Scandit 调用点。** 这是本次迁移中最糟糕的故障模式，而且极易被合理化。从页面中移除 `<scandit:DataCaptureView>`、注释掉 `.UseScandit*()` 构建器链、将扫描页面替换为占位的 `Label`/`Button`，或删掉 `IBarcodeCaptureListener` 实现，都会产出一个**编译完美通过但完全无法扫描**的应用 —— 这种静默上线的功能回退远比编译报错更恶劣。
  - **不变式：** 本技能运行之前存在的每一个 Scandit 视图、叠加层、监听器、设置对象和构建器调用，在运行之后都必须依然存在 —— **尽管不一定位于同一文件或同一种语言中。** 完成前请务必将 Scandit 符号与起始提交进行 diff 比对以显式验证（参见工作流中的一致性检查）。
  - **允许迁移位置，禁止删除。** 部分 Forms XAML 构造确实需要合法地迁入后台代码，因为 MAUI 绑定没有对应的 XAML 元素 —— 最典型的是 `BarcodeCaptureOverlay`，它会转变为 `HandlerChanged` + `AddOverlay` 调用（参见 [`references/net-maui.md`](references/net-maui.md)）。将构造从标记语言迁移到 C# 满足不变式；直接移除而未重建则不满足。
  - 如果某个 Scandit 构造无法编译，原因几乎总是**代码中的命名空间/程序集名称写错，或该类型根本不是 XAML 元素** —— 而非 API 缺失。在断定 API 不存在之前，请先查阅实现技能记录的命名空间，并确认该类型究竟是控件还是运行时对象。
  - 仅靠删除集成代码换来的绿色构建属于**迁移失败**。请将其报告为受阻（Blocked），附上编译错误，并保留原始代码 —— 切勿报告成功。
- **切勿仅凭编译错误就断定某个 Scandit API “不存在”。** 下此结论之前，请对照实现技能的参考文档核实；若仍有疑问，直接检查已下载的程序集，例如运行
  `strings ~/.nuget/packages/scandit.datacapture.core.maui/<version>/lib/<tfm>/ScanditCaptureCoreMaui.dll | grep UseScandit`。
  `UseScanditCore`、`AddDataCaptureView`（位于 `ScanditCaptureCoreMaui`）和 `UseScanditBarcode`（位于 `ScanditBarcodeCaptureMaui`）均真实存在且已随包发布 —— 如果它们看似缺失，说明你的 `using`/`xmlns` 有误。它们是**扩展方法**，因此 `CS1061: 'MauiAppBuilder' has no method 'UseScanditCore'` 意味着缺少 `using` 指令，而非 API 缺失。必需的三条指令为：
  ```csharp
  using Scandit.DataCapture.Core;          // UseScanditCore
  using Scandit.DataCapture.Core.UI.Maui;  // AddDataCaptureView
  using Scandit.DataCapture.Barcode;       // UseScanditBarcode
  ```
  注释掉 `.UseScandit*()` 链来换取构建通过，正是上述严禁的“掏空集成”的**典型反例**：应用随后可以构建、启动，却会在首次调用 Scandit 时因为 SDK 未初始化而崩溃。
- **迁移过程可断点续传且具备幂等性。** 在部分迁移的项目上重新运行时应当*继续*而非重做 —— 务必先重新运行检测（参见 [`references/detection.md`](references/detection.md)），跳过目标状态已就绪的步骤（包已去除后缀、初始化已添加等）。
- **Xamarin 包 ID 带有 `.Xamarin` *或* `.Xamarin.Forms` 后缀；.NET 包没有。** `Scandit.DataCapture.Core.Xamarin` → `Scandit.DataCapture.Core`，而 `Scandit.DataCapture.Core.Xamarin.Forms` → `Scandit.DataCapture.Core` **+** `Scandit.DataCapture.Core.Maui`。必须剥离整个后缀 —— 如果机械地从 `Core.Xamarin.Forms` 中仅去掉 `.Xamarin`，会得到 `Scandit.DataCapture.Core.Forms`，该包**并不存在**并会导致还原时报错 `NU1101`。旧版 v5 的 `Scandit.BarcodePicker.Xamarin`（Barcode Picker API）**没有**现代等效包 —— 它对应的是重新集成 Barcode Capture / SparkScan，而非简单的换包。请标出该情况并路由至对应的实现技能。
- **不要猜测目标 TFM 版本 —— 请从已安装的工具链中解析。** 运行 `dotnet workload list` 和 `dotnet --version`，并与项目当前已配置构建的 TFM 保持一致；在仅安装了 .NET 10 SDK 的机器上执行 `net8.0-*` 构建命令会导致还原失败。项目使用什么 TFM，你在构建验证命令和报告中就使用*相同*的 TFM。
- **`net10.0-android` 需要显式覆盖 kotlinx-serialization-json。** Scandit 的 Android AAR 依赖链会引入一个仅面向 `net8.0-android`/`net9.0-android` 的传递依赖 `Org.Jetbrains.Kotlinx.KotlinxSerializationJson`。在 `net10.0-android` 上，项目可以**无错构建**，但在首次扫描时会崩溃并抛出 `Java.Lang.NoClassDefFoundError: Lkotlinx/serialization/json/JsonKt;`。如果项目面向 `net10.0-android`，请添加 [`references/net-maui.md`](references/net-maui.md)（“Android kotlinx-serialization override”）中的覆盖配置 —— 务必注意，绿色构建**并不能**排除此问题。
- **SDK 8.0+ 需要显式初始化**，而 Xamarin 6.x/7.x 不需要。遗漏 `ScanditCaptureCore.Initialize()` 虽可通过编译，但会在首次调用 Scandit 时崩溃。具体放置位置因平台而异 —— 你交接的实现技能中包含完整模板。

## 前置条件检查（在执行任何其他操作前先完成此步）

确认应用已经迁移到 .NET/MAUI。遵循 [`references/detection.md`](references/detection.md) → **Precondition**。简言之：

- **已在 .NET/MAUI 上**（`<Project Sdk="Microsoft.NET.Sdk">`、TFM 为 `net*-android` / `net*-ios`，或包含 `<UseMaui>true</UseMaui>`）→ 继续执行本技能。
- **仍在 Xamarin 上**（`MonoAndroid` / `Xamarin.iOS` TFM、引用 `Xamarin.Forms`、`packages.config`、旧式 `.csproj`）→ **停止。** 告知用户通用应用迁移超出本技能范围，必须先使用 Microsoft 的 .NET 应用现代化工具完成（GitHub Copilot 应用现代化代理；参见“适用范围”中的链接及其替代的已废弃 Upgrade Assistant）；并表示待应用迁移到 .NET/MAUI 后即可立即协助完成 Scandit 部分。切勿自行尝试转换项目格式。

## 意图路由

根据检测到的配置和用户请求，在回复之前先加载对应的参考文件：

- **首次接触 / 配置未知**（“升级后我的 .NET 应用里的 Scandit 代码无法编译”、“把 Scandit 彻底迁到 MAUI”）→ 务必先从 [`references/detection.md`](references/detection.md) 开始，执行前置条件检查并对目标平台分类，再遵循对应的参考文件。
- **.NET for Android 目标** → 阅读 [`references/net-android.md`](references/net-android.md)。
- **.NET for iOS 目标** → 阅读 [`references/net-ios.md`](references/net-ios.md)。
- **.NET MAUI 目标** → 阅读 [`references/net-maui.md`](references/net-maui.md)。
- **哪些 Scandit 包/API 发生变更，以及应交接给哪个实现技能** → 阅读 [`references/scandit-packages.md`](references/scandit-packages.md)。
- **生成最终迁移报告** → 阅读 [`references/report-template.md`](references/report-template.md)。

## 迁移工作流

将此检查清单复制到工作会话中并跟踪进度。无论目标平台是什么，流程均相同。

```
Scandit migration progress:
- [ ] 1. Precondition — confirm the app is already on .NET/MAUI (else → Microsoft's app-modernization tooling, stop)
- [ ] 2. Detect      — target platform, Scandit packages + version, Scandit surface baseline
- [ ] 3. Packages    — swap .Xamarin(.Forms) → .NET (+ .Maui for MAUI), one version from nuget.org
- [ ] 4. Wire        — SDK-8 Initialize() / .UseScandit*() chain, namespaces, views, camera prereqs
- [ ] 5. Verify      — parity check, build per target, smoke-scan, write the report
```

**阶段 1 —— 前置条件。** 执行上述前置条件检查。如果应用仍在 Xamarin 上，请停止并引导至 Microsoft 的应用现代化工具。

**阶段 2 —— 检测。** 遵循 [`references/detection.md`](references/detection.md)。输出：目标平台（net-android / net-ios / MAUI）、所引用的 Scandit 包及版本、检测到的 Scandit 产品，以及供阶段 5 一致性检查使用的 **Scandit 符号面基线**。该阶段同时也是断点续传检查 —— 跳过已完成的 Scandit 步骤。

**阶段 3 —— 替换 Scandit 包。** 遵循 [`references/scandit-packages.md`](references/scandit-packages.md)：剥离 `.Xamarin` / `.Xamarin.Forms` 后缀（MAUI 上补充 `*.Maui` 配套包），并统一固定为从 nuget.org 获取的单个最新稳定版本号，随后执行 `dotnet restore`。

**阶段 4 —— 接线 Scandit 集成。** 应用对应的 `references/net-*.md`：SDK-8 `Initialize()`（Android/iOS）或 `.UseScandit*()` 构建器链（MAUI）、Scandit `.Unified` → 普通命名空间重命名及 `xmlns`（MAUI）、任何必要的视图迁移，以及 Scandit 运行时前置条件（相机权限；Scandit 的 Android API-24 / iOS-15 最低版本要求）。随后**交接至对应的实现技能**（见下文）以验证/重写各模式专属的调用点 —— 不要在此处重新推导 Scandit API。

**阶段 5 —— 验证并出具报告。** 按以下顺序执行：

1. **集成一致性检查（务必在构建*之前*执行）。** 确认未丢失任何 Scandit 集成。将 Scandit 符号面与起始提交进行 diff 比对，例如：

   ```bash
   git grep -IohE 'scandit[A-Za-z]*:[A-Za-z]+|UseScandit[A-Za-z]*|BarcodeCaptureOverlay|DataCaptureView|IBarcodeCaptureListener' <start-sha> -- . ':(exclude)**/obj/**' ':(exclude)**/bin/**' | sort -u > /tmp/before.txt
   git grep -IohE 'scandit[A-Za-z]*:[A-Za-z]+|UseScandit[A-Za-z]*|BarcodeCaptureOverlay|DataCaptureView|IBarcodeCaptureListener'              -- . ':(exclude)**/obj/**' ':(exclude)**/bin/**' | sort -u > /tmp/after.txt
   diff /tmp/before.txt /tmp/after.txt
   ```

   任何迁移前存在但迁移后消失的符号，必须要么是（a）你有意实施且有文档依据的重命名/位置迁移，要么是（b）**你现在必须立即修复的缺陷**。同时在 diff 中检索被注释掉的 `UseScandit`/`scandit:` 代码行 —— 注释掉构建器调用属于集成丢失，而非迁移。
2. **构建**目标平台，使用项目当前已配置的目标 TFM。
3. **冒烟测试**（如具备真机/模拟器条件）：确认 SDK 正常初始化、相机预览正常渲染（黑屏/空白预览通常意味着视图上未绑定 `DataCaptureContext`），且扫描能够上报结果。在 `net10.0-android` 上，编译无错并不代表扫描可用 —— 请参见上文 kotlinx 注意事项。
4. **出具报告**：使用 [`references/report-template.md`](references/report-template.md) 列出已应用的 Scandit 变更、Scandit 侧仍待处理的事项以及验证方法。如果第 1 步或第 2 步失败，状态必须为 *Blocked* 或 *Partial* —— 绝不可标记为 *Complete*。

## 交接至实现技能

各扫描模式专属的 Scandit 调用点应由匹配客户产品 + 目标平台的单产品 .NET 技能进行校验。请选择同时匹配两者的技能：

| 目标平台 | 技能命名模式 | 示例 |
|---|---|---|
| .NET for Android（`net*-android`，非 MAUI） | `<product>-net-android` | `barcode-capture-net-android`、`id-capture-net-android` |
| .NET for iOS（`net*-ios`，非 MAUI） | `<product>-net-ios` | `barcode-capture-net-ios`、`id-capture-net-ios` |
| .NET MAUI | `<product>-net-maui` | `barcode-capture-net-maui`、`sparkscan-net-maui`、`id-capture-net-maui`、`label-capture-net-maui` |

全部七款 .NET 产品均具备完整的 `net-android` / `net-ios` / `net-maui` 三件套：Barcode Capture、SparkScan、Smart Label Capture、ID Capture、MatrixScan AR、MatrixScan Batch 和 MatrixScan Count（共 21 个技能）。**在编写任何目标平台的 Scandit 代码之前就应先加载交接技能**，而不是之后：其中包含你所需的精确 XAML `xmlns`、程序集名称以及构建器链签名，盲目猜测这些信息正是误判“API 不存在”的主要根源。如果你指定的技能加载失败，请从 [`references/scandit-packages.md`](references/scandit-packages.md) 重新推导其 slug，切勿在未加载的情况下盲目继续。

如果你不确定客户使用的是哪款 Scandit **产品**（Barcode Capture、SparkScan、MatrixScan AR/Batch/Count、Smart Label Capture、ID Capture），请先交接给 **`data-capture-sdk`** 路由技能 —— 它会识别产品并指出正确的实现技能。明确说出具体技能名称永远比只告诉用户“存在某个实现技能”更好。

## API 使用策略

仅使用本技能参考文档或你交接的实现技能中明确记录的 API、包 ID 和命名空间。不要臆造或猜测方法签名、参数、属性名、包名或版本号。如果不确定某个 API 是否存在或如何调用 —— 或者遇到编译错误 —— 请在回复前先获取相应的参考页面。不要让用户自己去查文档。作答完成后，务必附上相关链接，方便用户进一步查阅。

**切勿自行拼接或猜测文档或 NuGet URL。** 当你需要查找某个特定页面时：
1. 首先检查你已获取的页面是否直接链接到了该目标 —— 主题页面通常会直接链接到相关的 API 符号和姊妹文档。在获取页面的提示中，务必同时请求正文内容和链接。
2. 如果未找到直接链接，请获取 API/文档索引页（参见下方**参考资源**），从中提取真实链接后再访问。

Xamarin 文档树（带版本号，例如 `docs.scandit.com/7.6.x/sdks/xamarin/...`）与 .NET 文档树（`docs.scandit.com/sdks/net/...`）的 URL 结构不同，盲目猜测会导致 404 错误。

## 参考资源

根据用户的问题引导至对应的资源：

| 主题 | 资源 |
|---|---|
| Microsoft 的 .NET 应用现代化工具（通用应用迁移 —— 超出本技能范围；**推荐**） | [GitHub Copilot app-modernization / upgrade agent](https://learn.microsoft.com/en-us/dotnet/core/porting/github-copilot-upgrade/overview) |
| .NET Upgrade Assistant（其**已废弃**的前身 —— 仍可使用；许多应用曾使用它迁移） | [Upgrade Assistant overview](https://learn.microsoft.com/en-us/dotnet/core/porting/upgrade-assistant-overview) |
| Microsoft 的 Xamarin → .NET 升级指南 | [Upgrade from Xamarin to .NET](https://learn.microsoft.com/en-us/dotnet/maui/migration/) |
| Scandit .NET SDK 文档 | [Scandit for .NET](https://docs.scandit.com/sdks/net/android/add-sdk/) |
| Scandit MAUI SDK 文档 | [Scandit for .NET MAUI](https://docs.scandit.com/sdks/net/maui/add-sdk/) |
| 旧版 Scandit Xamarin 文档（迁移源侧） | [Scandit for Xamarin (7.6.x)](https://docs.scandit.com/7.6.14/sdks/xamarin/ios/add-sdk/) |
| Scandit .NET NuGet 包 | [nuget.org/profiles/Scandit](https://www.nuget.org/profiles/Scandit) |
