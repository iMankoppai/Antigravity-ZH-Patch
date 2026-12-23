# Antigravity 中文汉化管理器

![Version](https://img.shields.io/badge/Version-v1.0.7-blue.svg)
![Antigravity](https://img.shields.io/badge/Antigravity-2.43.0-4285F4.svg)
![Platform](https://img.shields.io/badge/Platform-Windows%20x64-0078D6.svg)
[![Framework](https://img.shields.io/badge/.NET-10.0%20WPF-512BD4.svg)](https://dotnet.microsoft.com/)
[![License](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)
[![Release](https://img.shields.io/github/v/release/iMankoppai/Antigravity-ZH-Patch?label=release)](https://github.com/iMankoppai/Antigravity-ZH-Patch/releases)

Google Antigravity 官方 Windows 客户端的专属汉化与原生体验管理工具。默认推荐 **免改包 CDP 自动附着**（零文件修改、不碰 `app.asar`、覆盖窗口原生右键菜单与天青蓝气泡、支持一键带调试端口启动），同时完整保留 **纯净 ASAR 永久固化安装** 作为备用模式。

> **当前版本 v1.0.7（汉化内核 v97）适配 Google Antigravity 2.43.0（Windows x64）。** 界面词条 **10,491 条**，并含 17 个官方核心插件 140 份技能正文、9 份内置技能正文、6 份规则／智能体详情、**77 个扩展插件 928 篇技能正文**以及 **56 篇插件详情页概览 `README.md` 整篇汉化**（共 1,138 篇正文）。管理端采用浅色冰蓝极简 UI，并以普通用户权限（`asInvoker`）运行免 UAC 弹窗。

---

## ⬇️ 下载最新版

前往 **[Releases](https://github.com/iMankoppai/Antigravity-ZH-Patch/releases/latest)** 下载 `Antigravity-ZH-1.0.7-Windows-x64.zip`，解压后双击 `AntigravityZhManager.exe` 即可使用（单文件、免安装、普通用户权限运行，无 UAC 弹窗）。校验值见同页 `SHA256SUMS.txt`。

---

## ✨ 核心特性

- **⚡ 免改包实时汉化与自动附着（推荐，零文件修改）**  
  完全不修改官方 `resources/app.asar` 与客户端签名，通过本机 `127.0.0.1` CDP 端口动态注入翻译引擎，免重启且保留当前对话与草稿：
  - **自动附着守护**：管理器运行期间（含缩小到托盘）轻量检测新启动、刷新或新打开的 Antigravity 窗口并增量注入；已健康或永久安装的窗口自动安静跳过；点击「恢复英文」自动暂停本轮附着，不与用户抢切换；
  - **窗口内原生右键菜单汉化**：在渲染层拦截菜单描述符并支持首项分隔线与嵌套子菜单递归翻译，同时保护用户自定义的项目名 / 工作区名 / 工作树名 / 分组名不被误翻；
  - **一键带调试端口启动**：点击「启动 Antigravity」以官方原版方式附加 `--remote-debugging-port=0` 启动（不改桌面快捷方式、不改安装包），几秒内自动完成汉化；汉化完成后即使退出管理器，已打开窗口仍保持中文；
  - **大 DOM 友好**：放宽长会话初始化等待并支持多文本节点拼接还原、动态模板翻译与模型专名保护（如 `Gemini 3.8 Flash High`、`Chief of Staff`、`Best of N` 保持英文原名）。

- **📦 永久原生内嵌汉化（改 `app.asar` · 备用模式）**  
  完整保留直接封包进 `resources/app.asar` 的永久模式（零外部补丁目录、自动备份官方原版 `app.asar.bak`，并支持系统托盘右键菜单汉化与点击 `×` 关闭到托盘）。

- **🧠 工作状态与动态动作汉化**
  深度覆盖智能体运行全周期文本：
  - **实时思考计时**：支持思考中动态计时（如 `Thinking for 22s ›` ➔ `正在思考 22 秒`）与思考完成折叠（`已思考 22 秒`）；
  - **复合动作折叠行**：覆盖多动作拼接场景（如 `正在探索文件，正在运行命令，正在编辑成果 ⌄`）；
  - **智能体与任务操作**：`已列出 1 个任务`、`已终止任务`、`已向任务发送输入`、`已调用子代理`、`已设定定时任务` 等，支持 React 拆分节点与动态更新；文件名、行号、命令和任务名称保持原样。

- **🎨 界面与生态全面汉化**  
  深度覆盖插件扩展市场（Google Workspace、科学计算套件、开发工具等）、SSH 远程管理界面、多智能体预览舞台面板、所有个性化外观主题及文件选择/权限审查原生弹窗。

- **💠 轻量天青蓝对话气泡（纯配色，可选开关）**  
  可选开启柔和天青蓝用户消息气泡（浅色 `#EAF3FE` / 深色主题自动切换 `#1A2E44`），**完全保留官方原生圆角与排版尺寸、不修改任何业务逻辑**，支持运行时即时切换与永久安装启动自启。

- **🛑 一键强制结束残留进程**  
  顶部状态栏实时统计运行中的 `Antigravity` 与后台语言服务器进程（含托盘退出后仍滞留的后台残留进程），支持一键安全确认并彻底终止全部客户端及安装目录子进程。

- **↩️ 官方纯净英文一键秒级还原**  
  随时从官方备份文件还原原生 ASAR，清除内存热注入，100% 恢复官方初始状态。

- **🩺 智能运行环境诊断与健康检查**  
  自动定位安装路径，全方位诊断 ASAR 内核完整性、原版备份就绪度、调试通信通道及读写权限，官方静默更新或环境异常时支持一键排查。

- **🎛️ Windows 原生交互增强**  
  原生 Win32 `Shell_NotifyIconW` 托盘驻留（自动监听资源管理器重启自愈、脱离 WinForms 依赖）；顶部状态栏「检查更新」前提供持久化「最小化到托盘」滑动开关（默认开启，可自由切换点击 `×` 隐藏到托盘或直接退出），支持单击/双击图标唤出主界面及浅色右键菜单。

---

## 🚀 快速上手

### 方式一：免改包自动附着（推荐，不改官方安装包）
1. 双击运行根目录的 `AntigravityZhManager.exe`（单文件自包含，普通用户权限运行无 UAC 弹窗，无开机自启）；
2. 确认「免改包汉化」卡片中已勾选 **自动附着**（可按需勾选 **天青蓝气泡**）；
3. 点击 **启动 Antigravity** 即可自动以原版客户端启动并几秒内完成全中文汉化（含窗口原生右键菜单）。
4. 顶部状态栏「检查更新」前的 **最小化到托盘** 滑动开关默认开启（点 `×` 隐藏到托盘继续守护新窗口，单击/双击托盘图标恢复，右键可退出）；若关闭该开关，点 `×` 会直接退出管理器，且已汉化的客户端窗口仍保持中文。

#### 从快捷方式启动，退出客户端时自动结束汉化

给 `AntigravityZhManager.exe` 的 Windows 快捷方式目标加上 `--zh-session`。双击快捷方式即可启动 Antigravity 并加载临时汉化，后台会随本次启动的 Antigravity 主进程退出。首次使用前请退出已打开的 Antigravity 和独立运行的汉化管理器。如果希望点 `×` 关闭最后一个窗口时也结束后台，可以在 Antigravity 设置中关闭「在后台运行」，或从 Antigravity 托盘菜单选择「退出」。

### 方式二：永久写入 `app.asar`（备用）
彻底退出 Antigravity（含托盘图标）后，点击「永久安装」卡片中的 **写入 app.asar**，管理器会自动备份 `app.asar.bak` 并写入内核（附带关闭到托盘与托盘中文菜单）；随时可点击 **还原原版** 恢复官方纯净文件。

> **官方更新后怎么办**：官方更新会整体替换 `app.asar` 并移除 `app.asar.bak`。退出客户端后用管理器重新永久安装即可；已登记版本的旧补丁可平滑覆盖，未知版本会提示等待适配。

---

## 🛠️ 项目源码与技术架构

```text
Antigravity ZH/
├── AntigravityZhManager.exe     # 独立单文件发布程序（C# WPF Self-Contained）
├── README.md                 # 项目文档（用户向）
├── HANDOFF.md                # 交接文档（维护者向：现状、playbook、踩坑记录）
├── 当前状态.json              # 当前基线台账（版本/哈希/验证结果）
├── src/                      # C# / .NET 10 完整工程源代码
│   └── AntigravityZhManager/ # 管理器源码、XAML 界面与内嵌资源 Assets
├── localization/             # 词条、基线与 77 个扩展插件（928 篇技能 + 56 篇概览）中文译文
├── scripts/                  # 统一门禁、增量词条合并、版本差分、发布打包与实机探针
├── tests/                    # 回归测试与门禁
├── docs/                     # 使用说明与维护文档
└── 维护工具/                  # 内核生成、基线登记与插件正文接入工具
```

### 技术规格
- **适配软件**：**Google Antigravity 2.43.0**（Windows x64）
- **汉化内核**：v97（词条 10,491 条，技能与概览正文 1,138 篇，Brotli 压缩按需懒加载）
- **词库规模**：全量深度精校词库（涵盖核心 UI、系统菜单、原生文件对话框、SSH 远程管理、工作状态、插件市场与主题设置）
- **技术实现**：C# .NET 10 纯 WPF 单文件（无 WinForms 依赖）+ 原生 Win32 `Shell_NotifyIconW` 托盘服务 + CDP WebSocket 自动附着注入 + ASAR 虚拟模块字节级封包（备用）+ 安装目录进程树守卫清理

### 开发者 / 维护者
- 使用 Windows x64、.NET 10 SDK、Node.js 24 和 Google Chrome。先运行 `npm ci`，再执行 `./scripts/check-current.ps1`（本机采用免改包模式、未写入 `app.asar` 时请使用 `pwsh -NoProfile -Command "./scripts/check-current.ps1 -AsarPath ''"`）。
- 对比客户端版本使用 `node scripts/inspect-client-update.cjs --help`，详细步骤见 [新版适配流程](HANDOFF.md#4-核心任务-playbook-a新版-antigravity-适配)。
- 源码结构：`src/`（C# 管理器与内嵌资源 Assets）、`localization/`（词条、基线与技能正文译文）、`tests/`（回归与门禁）。
- 文档索引：[`docs/README.md`](docs/README.md)；维护与交接请阅读 [`HANDOFF.md`](HANDOFF.md)——现状、适配/排查/发布流程、已知边界与踩坑。
- 汉化范围与保留项说明：[`docs/汉化范围说明-哪些不翻译.md`](docs/汉化范围说明-哪些不翻译.md)。

---

## 📦 版本记录

当前版本 **v1.0.6**（汉化内核 **v96**）适配 Google Antigravity **2.42.0**（Windows x64），为 **最新版本、默认版本**：

- 界面词条 **10,298 条**，技能与概览正文 **1,138 篇**；单文件自包含 EXE（`asInvoker` 免 UAC）。
- **v1.0.6**：适配 Google Antigravity 2.42.0（界面文案来自 chrome.i18n 消息目录增量）。新增 328 条静态词条 + 93 条占位符动态模板，内核 v96 / 10,298 词条，全量门禁 46/46。
- **v1.0.5**：适配 Google Antigravity 2.41.3（仅 `package.json` 版本号 + 渲染端一处特性门控移除，无界面文案变化）。沿用汉化内核 v95 / 9,970 词条，全量门禁 45/45。
- **v1.0.4**：适配 Google Antigravity 2.41.1（界面文案迁移至 `chrome.i18n` 消息目录）。新增 165 条静态词条 + 281 条占位符动态模板，内核 v95 / 9,970 词条，全量门禁 45/45。
- **v1.0.3**：适配 Google Antigravity 2.40.1 并重新打包管理器（内嵌 2.40.1 官方基线）。2.40.0→2.40.1 仅 `package.json` 版本号变化，主进程模块与渲染端未变（18/18 锚点命中），沿用汉化内核 v94 / 9,805 词条。
- **v1.0.2 修复**：Antigravity 2.40.0 将本地服务从 `https://127.0.0.1` 改为 `http://127.0.0.1`，导致旧版注入失效/不自动汉化；现已同时兼容 http/https 回环，免改包与永久安装均恢复。
- 默认 **免改包 CDP 自动附着**（零文件修改、不碰 `app.asar`），并保留 **ASAR 永久安装** 作为备用模式。
- 下载与校验见 **[Releases](https://github.com/iMankoppai/Antigravity-ZH-Patch/releases/latest)**（`Antigravity-ZH-1.0.6-Windows-x64.zip`、`SHA256SUMS.txt`）。

> 历史版本不再在 README 罗列，如需考古请查看 [Releases](https://github.com/iMankoppai/Antigravity-ZH-Patch/releases) 与 `docs/`。
