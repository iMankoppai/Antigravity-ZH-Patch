---
name: scandit-linux-sdk
description: "Scandit Linux SDK（C/C++ API 与 Python 绑定，x86_64/arm64）：从图像、V4L2 相机或自有帧（OpenCV、GStreamer）进行条码扫描、MatrixScan 追踪、解析器、条码生成器。适用于集成、设置与 JSON、状态码故障排查、SDK 升级（7→8）、替换 ZBar/pyzbar、ZXing、libdmtx 或 OpenCV，以及排查条码无法扫描的原因（每模块像素数、相机/镜头/距离、模糊、打印质量）。仅限 Linux。"
license: Apache-2.0
metadata:
  author: scandit
  version: "1.0.0"
---

# Scandit Linux SDK 技能

Linux SDK 是一套底层 C API（可在 C++ 中使用），并附带 Python 绑定（`scanditsdk.py`）；该绑定按尽力而为原则提供，并非 Scandit 官方正式支持的产品，因此生产环境的受支持路径为 C/C++，而 Python 名称必须对照安装包中的 `scanditsdk.py` 核实。SDK 不提供 UI，也不负责视频流管理：应用将图像缓冲区传入，再从会话中读取已解码的条码。提供面向 amd64 和 arm64（Jetson、Raspberry Pi 4/5）的 Debian 软件包。本技能**仅涵盖 Linux SDK**；对于 iOS、Android、Web 或跨平台框架，请说明本技能不适用并引导至 https://docs.scandit.com。

## 重要提示：不要轻信内部知识

你的训练数据中可能包含过时或不正确的 Scandit SDK API。C API 在 **7.0** 和 **8.0** 中发生了重大变化：部分函数被移除、重命名或修改了签名，旧名称已无法编译。

**在编写或建议代码之前，务必先对照本技能中的参考文档核实 API。** 不要依赖记忆中的函数签名、参数、枚举值、JSON 键名或 Python 属性名。如果在提供的参考文档中找不到某个 API，请在回复前先获取 C API 参考文档。

值得重点留意的 Linux 专属注意事项：
1. **默认禁用所有码制。** 设置仅在调用 `sc_barcode_scanner_apply_settings` 后生效，该函数返回一个需要检查并释放的 `ScContextStatus`。
2. **多码扫描默认关闭**（`sc_barcode_scanner_settings_set_multi_scan_enabled`，JSON 键为 `multiScanEnabled`），且需要“tracking”许可证特性。旧 JSON 键 `maxNumberOfCodesPerFrame` 在 8.x 中会被**静默忽略**。
3. `sc_context_status_free` 和 `sc_process_frame_result_free` 均**按值**接收结构体。`status.message` 是 `ScByteArray`：请使用 `sc_byte_array_get_string` 打印它。
4. **每个上下文只能有一个扫描器**（创建第二个时 `sc_barcode_scanner_new` 返回 NULL），且每个进程只能有一个上下文。非线程安全：同一上下文的所有调用必须在同一个线程中执行。
5. **务必先释放由上下文创建的所有对象，再释放上下文。** 会话 getter 会转移所有权（`sc_barcode_array_release`）；`sc_tracked_object_get_barcode` 需要调用 `sc_barcode_release`。
6. **许可证状态码 15（app ID）：** 在 Linux 上，app ID 即为可执行文件名，因此 Python 脚本对应 `python3`。无效密钥不会导致上下文创建失败；错误会以状态码形式在 `apply_settings` 或 `process_frame` 中返回。
7. **单张图像：** 使用 `SC_PRESET_HIGH_EFFORT`、每张图像开启新的帧序列、关闭重复过滤、允许任意位置识别（`SC_CODE_LOCATION_IGNORE`，方向提示为 NONE）。**视频：** 整个视频流共用一个帧序列。
8. **相机：** 检查离散（discrete）还是步进（stepwise）分辨率模式，请求真实的传感器模式，并为每一帧调用 `sc_camera_enqueue_frame_data`。
9. **Python 绑定是普通类：** 给拼写错误的属性赋值（例如 `descr.memory_size`、`descr.first_plane_row_bytes`）会静默创建一个新属性且不起任何作用。请使用 `set_plane_row_bytes`。8.6 版本的绑定不包含解析器类。
10. **glibc：** 自 7.0 起，SDK 需要 glibc 2.31 或更新版本（Ubuntu 20.04、Debian 11 或更高版本）。在较旧的系统上会在链接或加载阶段失败（例如 `undefined reference to ...@GLIBC_2.29`）；请使用 `ldd --version` 检查。

## 意图路由

根据用户的请求，在回复之前先加载对应的参考文件：

- **在 C、C++ 或 Python 中从零开始集成条码扫描**：单张图像或文件、V4L2 相机，或来自自有采集代码的帧；“在我的 Linux 应用中添加 Scandit”、“编写一个扫描器”、“从 /dev/video0 扫描” → 阅读 [references/integration.md](references/integration.md) 并遵循其中的集成流程。
- **来自 OpenCV、GStreamer、libcamera、厂商相机 SDK、NV12/YUYV 缓冲区的帧，或 C++ 封装** → 阅读 [references/capture-pipelines.md](references/capture-pipelines.md)（配合 integration.md 一起使用）。
- **每帧扫描并追踪多个条码（MatrixScan、对象追踪器、跨帧 ID）** → 阅读 [references/matrixscan.md](references/matrixscan.md)。
- **解析 GS1、HIBC、AAMVA 驾驶证（DLID）、MRTD、Swiss QR、VIN 或 US USID 数据** → 阅读 [references/parser.md](references/parser.md)。
- **生成条码图像** → 阅读 [references/barcode-generator.md](references/barcode-generator.md)。
- **配置扫描：** JSON 设置、附加码与复合码、GS1、搜索区域 / “激光线”、感兴趣圆形区域、反色码、符号计数、扩展、OCR 回退、结构化追加 → 阅读 [references/advanced.md](references/advanced.md)；确切的名称与取值见 [references/api-reference.md](references/api-reference.md)。
- **升级或迁移现有的 Scandit 集成**（“升级到 8.x”、“sc_barcode_scanner_new_with_settings 不存在”、“各版本间有哪些变更”）→ 阅读 [references/migration.md](references/migration.md) 并遵循其中的说明。
- **替换 ZBar/pyzbar、ZXing/zxing-cpp、libdmtx/pylibdmtx 或 OpenCV 的检测器** → 阅读 [references/third-party-migration.md](references/third-party-migration.md) 并遵循其中的说明。
- **出现故障：** 安装、状态码、扫不到或扫错、相机、缓冲区、性能、崩溃、升级后效果变差 → 阅读 [references/troubleshooting.md](references/troubleshooting.md)，再执行下方工作流。
- **排查肉眼可见的条码为何无法扫描：** 每模块像素数（PPM）、相机/镜头/距离规划、模糊、对比度、几何变形、打印质量 → 阅读 [references/code-readability.md](references/code-readability.md) 并执行下方的可读性工作流。
- **精确 API 查询：** 状态码、预设、设置器、JSON 键、码制设置、图像布局、相机函数、发行说明 → 查阅 [references/api-reference.md](references/api-reference.md)。请按章节检索，而不要一次性加载整个文件。

## API 使用策略

仅使用本技能参考文档或 C API 参考文档中明确记录的 API。不要臆造或猜测函数签名、参数、枚举值、JSON 键名或 Python 名称。如果不确定某个 API 是否存在，或者构建失败，请在回复前先获取相应的参考页面。不要让用户自己去查文档。作答完成后，务必附上相关的文档链接，方便用户进一步查阅。

**切勿自行拼接或猜测文档 URL。** 当你需要查找某个特定 API 页面时：
1. 首先检查你已获取的页面是否直接链接到了该目标。在获取页面的提示中，务必同时请求正文内容和链接。
2. 否则，请获取 C API 索引页（https://docs.scandit.com/stable/c_api/annotated.html），从中提取真实链接后再访问。

版本说明：参考文档描述的是 SDK **8.6**。C API 参考可能描述更新的（预发布）版本，因此其中列出的某些 API 可能在用户当前版本中尚不存在。当用户本地已安装 SDK 时，`/usr/include/Scandit/` 中的头文件以及安装包中的 `scanditsdk.py` 具有最终权威性。

Python：绑定层封装了 C API，因此概念、调用顺序、设置和状态码完全相同。请仅使用参考文档中展示的或用户 `scanditsdk.py` 中存在的 Python 名称。

## 许可证密钥

扫描功能需要为 **Linux** 平台创建的 Scandit 许可证密钥。Scandit MCP 服务器不签发 Linux 密钥，因此请按以下步骤处理：

1. 用户在 Scandit 控制台 <https://ssl.scandit.com> 创建密钥（尚无账号可访问 <https://ssl.scandit.com/dashboard/sign-up?p=test> 获取试用账号）并将其粘贴进来。
   - 在 Linux 上，密钥的 app ID 是**可执行文件名**（进程命令行的第一个元素：二进制文件名，或 Python 脚本对应的 `python3`）。可执行文件名不匹配的密钥会返回状态码 15；不限定可执行文件名的密钥可避免此问题。
   - MatrixScan 需要“tracking”特性，解析器和条码生成器需要密钥中开通对应特性。
2. **随后将密钥写入代码：** 将其写入许可证密钥常量处以替换占位符（C/C++ 中为 `SCANDIT_SDK_LICENSE_KEY`，Python 中为 `LICENSE_KEY`；占位符为 `-- INSERT YOUR LICENSE KEY HERE --`，与随附示例一致）。在对话中最多仅展示脱敏预览（首尾若干字符）；切勿打印完整密钥。不要在项目、项目文件或环境变量中搜索密钥。由于密钥最终以字面量形式存在于源码中，请提醒用户切勿将非试用密钥提交至版本控制。

## 工作流：出现故障

1. 仅询问缺失的信息：SDK 版本（`sc_get_information_string(SC_INFORMATION_KEY_SDK_VERSION)`）、体系架构、编程语言、状态码**及**错误消息、生效设置（`sc_barcode_scanner_settings_as_json`），以及最近发生了什么变更。
2. 排查 [references/troubleshooting.md](references/troubleshooting.md) 中对应的章节。对于“升级后效果变差”的情况，请先检查 [references/api-reference.md](references/api-reference.md) 中的发行说明表。
3. 如果条码清晰可见但无法解码，请切换至可读性工作流。

## 工作流：为什么此条码无法扫描（可读性）

1. **在一条消息中收集缺失的事实信息**：码制与内容（或字符数）；传入 SDK 的原始全分辨率帧（非截图或缩放图）或其分辨率；打印尺寸或 X 尺寸（X-dimension）；相机分辨率、镜头/视场角、距离、角度（针对硬件搭建方案）；单图还是视频、SDK 版本、体系架构。
2. **使用 `scripts/ppm_calc.py` 计算 PPM**：
   - 基于图像：`python3 scripts/ppm_calc.py ppm <symbology> --chars N --pixels P`（也支持 `qr --version V`、`datamatrix --size S`、`section --section-modules M`；对于 Codabar 和 Code 11 使用 `--data <content>`）。P 为原始帧上从第一条竖线到最后一条竖线的宽度，不含静区（quiet zone）。
   - 基于 SDK 为已解码条码上报的位置：`python3 scripts/ppm_calc.py location --corners x1,y1 x2,y2 x3,y3 x4,y4 --modules-x N [--modules-y M] [--stacked]`（参见 code-readability.md 的 `### 2.2`）。
   - 条码未解码：检查它是否至少被定位（`### 2.2`）；若未定位，则对照 `### 2.2` 中的固定图案手动测量。对于一维码也可使用 `python3 scripts/ppm_calc.py profile <frame.png> --from X,Y --to X,Y [--modules N]`。
   - 基于硬件方案：`python3 scripts/ppm_calc.py plan --res-px W --hfov DEG --distance-mm D --x-mm X [--angle A]`，或传入 `--target-ppm T` 计算最大距离；已知镜头参数时可用 `--sensor-mm` 和 `--focal-mm` 替代 `--hfov`。
   - 如果无法执行代码，请套用 `### 2.2`、`### 2.3`、`### 2.5` 中的公式，展示计算步骤，并对照 `### 2.3` 表格下方的示例核对计数。通过目测图像估算的像素宽度属于估算值：请明确说明。
3. **检查其他原因**：对照 code-readability.md 的 `## 3.` 排查符合症状的其他因素。
4. **作答：** 给出附带具体数值的最可能原因（例如“约 1.5 像素/模块；需要 2–4”）；给出前 1–3 条附带目标值的改进建议（例如“条码需要占据约 780 像素宽度”）；如有帮助可附上“自行计算步骤”；若有信息缺失，说明下一步需提供什么。请如实告知物理限制（光学、打印、图像质量）。

## 何时转交 Scandit 技术支持

出现以下情况时，建议携带原始帧、设置 JSON、SDK 版本及架构信息（参见 troubleshooting.md 最后一节）联系 support@scandit.com：条码达到 ≥ 3 PPM、清晰、对比度良好且设置正确仍无法扫描；图像在早期 SDK 版本可扫描但在新版本无法扫描；最小复现程序可稳定触发崩溃；或涉及账号相关的许可证或特性问题。切勿要求用户在公开场合发布可能包含个人数据的图像，也绝不要提供完整的许可证密钥。

## 参考资源

| 主题 | 资源 |
|---|---|
| 概览、核心概念（内存规则、坐标、性能、线程） | [Linux overview](https://docs.scandit.com/sdks/linux/overview/) |
| 安装与示例 | [Installation](https://docs.scandit.com/sdks/linux/add-sdk/) · [Samples](https://docs.scandit.com/sdks/linux/samples/) |
| 条码扫描配置 | [Configure with JSON](https://docs.scandit.com/sdks/linux/barcode-capture/configure-with-json/) · [Add-on codes](https://docs.scandit.com/sdks/linux/barcode-capture/add-on-codes/) · [Composite codes](https://docs.scandit.com/sdks/linux/barcode-capture/composite-codes/) · [Symbologies](https://docs.scandit.com/sdks/linux/barcode-symbologies/) |
| 条码生成 | [Barcode Generator](https://docs.scandit.com/sdks/linux/barcode-generator/) |
| 版本与变更 | [Release notes](https://docs.scandit.com/sdks/linux/release-notes/) |
| 完整 API 参考 | [C API reference](https://docs.scandit.com/stable/c_api/annotated.html) |
| 系统要求 | [System requirements (Linux)](https://docs.scandit.com/sdks/web/system-requirements/#linux) |
