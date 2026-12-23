# 交接文档（HANDOFF）

> 最新本机构建：管理器 v1.0.7 / 内核 v97，支持 Antigravity 2.43.0。已内置免改包 CDP 自动附着守护（`CdpAutoAttachService`）、渲染层原生右键菜单加固、一键带 CDP 启动、浅色冰蓝极简 UI 与 `asInvoker` 免 UAC 运行，同时完整保留 ASAR 永久安装作为备用模式。本机当前保留 2.43.0 官方原版 `app.asar` 并以纯免改包模式运行。

写给接手本项目维护工作的人。目标：**不依赖任何口头交接，读完这份 + 按清单跑一遍，就能独立完成"官方更新后重新适配"的全流程**。

- 编写日期：2026-10-31（持续随版本更新；最近整理：2026-12-23）。当前交接状态：管理器 v1.0.7（`asInvoker` 浅色极简版）/ 汉化内核 v97 / 适配 Antigravity 2.43.0 / 词库 10,491 条 / 技能与概览正文 1,138 篇 / 本机纯免改包模式。
- 当前基线（版本、哈希、最近验证）**只看一处**：根目录 [`当前状态.json`](当前状态.json)。本文件的数字是交接时点快照。
- 规范性流程（怎样才算做对、发布判定标准）在 [`docs/项目维护与交付指导书.md`](docs/项目维护与交付指导书.md)；本文件是实操手册，两者冲突时以指导书 + 实际门禁为准。

---

## 1. 这个项目是什么

Google Antigravity 官方 Windows 客户端的中文汉化。两条腿：

1. **管理器**（`src/AntigravityZhManager/`，C# .NET 10 纯 WPF 单文件 EXE，无 WinForms 依赖，`asInvoker` 普通权限免 UAC）：默认提供 **免改包 CDP 自动附着守护**（零修改 `app.asar`、支持一键带调试端口启动、原生 Win32 托盘与「最小化到托盘」滑动开关），同时完整保留把翻译内核封包进客户端 `resources/app.asar` 的 **永久安装（备用）**，以及还原英文、环境体检和一键强制结束残留 Antigravity / `language_server.exe` 进程。
2. **汉化内核**（`src/AntigravityZhManager/Assets/`）：`translate.js`（渲染端运行时，含原生右键菜单拦截）+ `dictionaries.json`（9,805 词条）+ `skill-details.json`（140 份官方核心技能正文 + 9 份内置技能 + `additionalDocuments` 共 989 条，含 77 个扩展插件 928 篇技能、56 篇插件概览 `README.md` 与 5 篇内置附加，总计 1,138 篇正文）+ `native-ui.js`（主进程原生菜单/文件选择与保存对话框），由 `维护工具/内核生成器.js` 确定性压缩合成为 `Assets/zh-bundle.js`（约 6.6 MB / 6,954,664 字节），作为 EmbeddedResource 打进管理器 EXE。

另有一条**轻量纯配色增强**（内嵌进 `zh-bundle.js`、可在管理器中开关）：
- **天青蓝对话气泡（2.32.1+ 纯配色版）**：`Assets/theme-azure-bubble.css`（仅针对 `[data-testid="user-message-bubble"]` 及其外框更换浅天青蓝/深海蓝配色，完全保留官方布局与圆角）；运行时 CDP 注入/移除，永久安装后 `attach()` 读 `%APPDATA%\Antigravity\zh-theme.json` 自动应用。

**关键背景**：官方自动更新会整体替换 `app.asar` 并删除 `app.asar.bak` 备份——所以每次官方更新，补丁都会失效，需要走一遍第 4 节的适配流程。这是本项目最高频的任务。

## 2. 第一小时：环境验证

需要 Windows x64、.NET 10 SDK、Node.js 24 和 Google Chrome。用 `ZH_DOTNET_PATH` 和 `ZH_CHROME_PATH` 可指定可执行文件。发布另需 GitHub CLI。

```powershell
npm ci
./scripts/check-current.ps1
```

检查结果写入 `work/check-current-result.json`。CI 也运行浏览器回归。用 `-AsarPath` 指定已打补丁归档，用 `-PristineAsarPath` 指定官方原版供锚点检查和安装演习。干净克隆可传 `-AsarPath '' -PristineAsarPath ''`，依赖原版归档的用例会记录为 `SKIP`。

## 3. 架构速览

### 管理器 Services（`src/AntigravityZhManager/Services/`）

| 文件 | 职责 | 接手人最需要知道的 |
|---|---|---|
| `AsarCleanPatcher.cs` | 永久安装/还原的核心。读 asar → 逐模块 String.Replace 注入 → 重排 payload → 写临时文件 → **回读校验后才替换** | 注入锚点必须恰好命中（`AssertInjectionApplied`），否则拒绝写入；安装前必须确认客户端已退出 |
| `ArchiveCompatibility.cs` / `BaselineManifest.cs` | 版本识别：当前归档是官方原版、已知补丁版还是未知版本；备份与版本匹配校验 | 数据源是 `localization/client-baselines.json`（EmbeddedResource 内嵌）。**新版适配必须先登记基线**，否则安装器拒绝写入 |
| `CdpHotPatcher.cs` | 运行中客户端的热注入（CDP `Runtime.evaluate`）、按页面状态检查（`InspectPageStatesAsync`）、增量注入（`InjectTargetsAsync`）与带 `--remote-debugging-port=0` 启动客户端（`LaunchClientWithCdp`） | 注入前卸载旧实例；大 DOM 页面初始化等待 10 秒（400×25ms）；健康检查要求 patchVersion/词库数完全一致 |
| `CdpAutoAttachService.cs` | 免改包 CDP 自动附着守护状态机（2.5s 轻量巡检） | 与 `_repair.Operations` 互斥锁非阻塞协作；仅增量注入未汉化窗口，已健康/永久安装窗口安静跳过；手动恢复英文后自动暂停附着；对应单测 `tests/packaging/engine-tests/CdpAutoAttachTests.cs`（13 项） |
| `HealthChecker.cs` / `AntigravityDetector.cs` / `ClientProcessGuard.cs` | 环境诊断 / 安装路径定位 / 客户端进程守卫 | 安装器靠 ClientProcessGuard 拒绝"客户端运行中"；提供安装目录边界感知的进程树强杀（`ForceKillClientAsync`） |
| `LegacyCleaner.cs` / `LegacyOwnership.cs` | 清理历史遗留文件 | 只删能证明归本项目所有的对象 |
| `AppUpdater.cs` / `UpdateChecker.cs` | 管理器自更新 | GitHub 直连优先，校验大小和 SHA-256 后才替换 EXE。替换或启动失败时尝试恢复旧版 |
| `TrayIconService.cs` | 原生 Win32 `Shell_NotifyIconW` 系统托盘管理与浅色 WPF 右键菜单 | 在 `SourceInitialized` 句柄就绪后使用 `uID=0x4147` 注册，显式校验返回值并重试，监听 `TaskbarCreated` 重启自愈，失败时关闭窗口降级最小化到任务栏防幽灵进程；彻底移除 WinForms / System.Drawing 依赖（单文件瘦身约 10 MB） |
| `CompatibilityRepairService.cs` | 管理器设置持久化（`ManagerSettingsStore` / `ManagerOptions`，含 `AutoAttachHotPatch`、`MinimizeToTray`）与兼容校验编排 | UI 已精简移除独立的【新版适配】按钮，保留后端服务与 41 项回归测试；【写入 app.asar】直接启用兼容小版本放行 |

### 内核与门禁

- **生成**：`node 维护工具/重建汉化内核.js`（唯一实现是 `维护工具/内核生成器.js`，确定性生成，双次运行字节一致）。
- **外观补丁（天青蓝气泡）**：CSS 在 `src/AntigravityZhManager/Assets/theme-azure-bubble.css`，由内核生成器内嵌进 `zh-bundle.js`（`const themeCss`）。运行时由 `CdpHotPatcher.SetThemeAsync` 通过 CDP 注入/移除；永久安装后由 `zh-bundle.js` 的 `attach()` 在每次加载时读取 `%APPDATA%\Antigravity\zh-theme.json` 决定是否应用。开关偏好保存在管理器设置里。
- **词条增量**：准备增量 JSON 后使用通用脚本 `node scripts/sync-localization.cjs <additions.json>` 合入 `Assets/dictionaries.json`（历史已合并的增量记录见 Git 历史）。术语与占位符由 `tests/localization/dictionary-quality.cjs` 把关。
- **官方基线**：`localization/client-baselines.json` 每版一条：原版哈希/字节数、6 个注入目标模块哈希、5 个锚点（必须恰好命中 1 次）、已知补丁版哈希。门禁 `baseline-manifest` 会与本机客户端交叉核对。
- **测试**：`tests/localization/`（词库质量、正则安全、深层覆盖）、`tests/renderer/`（Playwright 渲染回归套件，无头 Chrome，不碰真实客户端）、`tests/packaging/`（一致性 + `engine-tests/` C# 引擎回归）。

## 4. 核心任务 Playbook A：新版 Antigravity 适配

这是最高频任务。以 v74（2.28.2）为例，全程约 30–60 分钟。

1. **准备输入**：保留前一版和新版的官方原版 `app.asar`。可复制到 `work/` 作为证据和隔离演习输入。渲染端 `main.js` 另取：
   - 首选：客户端运行时从本地服务下载 `https://127.0.0.1:<port>/main.js`（端口看 CDP `/json/list` 里 page target 的 URL）。
   - 客户端没运行：从 `%APPDATA%\Antigravity\Cache\Cache_Data` gzip 解码提取（参考 `work/v71/` 提取脚本），**必须交叉验证身份**——缓存里混着多个历史版本，用"上一版词典键保留率 ≥95%"或与活服务哈希比对确认。
2. **运行差分**：执行以下命令。仅检查 ASAR 时，可省略两项 renderer 参数。

   ```powershell
   New-Item -ItemType Directory -Path work -Force | Out-Null
   node scripts/inspect-client-update.cjs --old-asar old/app.asar --new-asar new/app.asar --old-renderer old/main.js --new-renderer new/main.js > work/client-update-diff.json
   ```

3. **核对兼容性**：报告包含两版版本号、归档 SHA-256、模块增删改和注入锚点命中数。若只有 `package.json` 的版本号变化、渲染端无差异且锚点通过，可沿用内核。新版锚点失配时命令仍会输出报告，退出码为 1。按指导书第 6 节处理失配，并同步生产补丁器与 `scripts/lib/client-anchors.cjs`。
4. **复核界面候选**：看 `renderer.candidates` 中的行、列和源码片段，确认是界面文案后再录入 `localization/vXX-ui-additions.json`。动态模板可能以片段出现，需要核对完整句子和占位符。解包模块以 ASAR 头部的完整性摘要为依据，缺少可比摘要的模块列在 `unverifiedUnpacked`。
5. **更新内核**（词库或运行时有变化时）：动态模板加进 `translate.js` 的规则块，原生菜单词条加进 `native-ui.js`。更新 `patchVersion`，再按 [汉化范围说明](docs/汉化范围说明-哪些不翻译.md) 核对内容保护。
6. **回归与门禁**：给当版回归套件补用例（参考 `tests/renderer/v228-ui-regression.cjs` 的夹具模式：正文保护、模型名、还原），重建内核，跑全量 `check-current.ps1`。
7. **基线登记**：`client-baselines.json` 加新版条目（pristine + targetSha256 + anchors）。
8. **隔离演习**：设置 `$env:ZH_PRISTINE_ASAR = 'work/vXX/client/resources/app.asar.bak'`，运行 `./tests/packaging/run-engine-tests.ps1`。用引擎测试项目的 `--install-target` 参数产出隔离验证归档，核对内嵌 bundle 与源码逐字节一致，再把哈希登记进 `knownPatchedSha256`。
9. **门禁**：`./scripts/check-current.ps1 -AsarPath work/vXX/client/resources/app.asar -PristineAsarPath work/vXX/client/resources/app.asar.bak`。
10. **真实安装**：客户端必须退出（先试优雅 taskkill；失败且客户端空闲时才强杀——需要用户授权）。`--apply-installed`。**装完核对真实安装归档 == 隔离归档（逐字节）**。
11. **实机验收**：启动客户端，`node scripts/probes/live-probe.cjs`（只读）：内核 installed、词库数、菜单栏中文、相对时间。深层面（新设置页、证书面板等）用 CDP 遍历工具（`scripts/probes/audit-driver.cjs`、`scripts/probes/hover-sweep.cjs`）逐屏扫。
12. **发布**：见 Playbook C。

## 5. 核心任务 Playbook B：排查漏译（用户报"哪里没翻译"）

1. 实机扫描：`scripts/probes/live-scan.cjs`（当前屏可见英文）→ `scripts/probes/audit-driver.cjs`（多界面巡航）→ `scripts/probes/hover-sweep.cjs`（悬停 tooltip 遍历）。都是只读。
2. 逐条在 bundle 查上下文分类：界面文案 → 进词典；组合串（见第 6 节第 1 条）→ 加模板规则；内容/专名 → 记录为有意保留。
3. 修复后**热注入验证**：`--hot-inject`（现在会先卸载旧实例），在运行中的客户端直接确认修复，不用重装。
4. 给当版回归夹具补用例，重建、门禁、重装持久化。

## 6. 踩坑记录（教训，按代价排序）

1. **组合式 tooltip 是单文本节点**。base-ui 会把 JSX 子树序列化成一个文本节点：`Send Message Enter`、"新建对话Ctrl+N" 整串出现，词典精确匹配永远打不中。已翻译部分 + 动态后缀的组合要用整串模板规则（如 `/^(Send Message|Queue Message) ([A-Za-z⇧⌘+]+)$/`）。悬停遍历工具在 `scripts/probes/hover-sweep.cjs`。
2. **热注入必须先卸载旧实例**。对已注入的页面直接叠加新运行时，新旧两个 MutationObserver 会互相改写节点——旧词典把新译文"还原"回英文，表现为"词条明明加了却不生效"。已在 `CdpHotPatcher.InjectAsync` 修复（先调旧实例 `__antigravityZhPatchRestore()`）。
3. **asar payload 起点公式**：`base = 8 + buf.readUInt32LE(4)`（**不是** `16 + jsonLen`——jsonLen 未按 4 字节对齐）。取错会把 bundle 哈希算错，造成"内嵌与源码不一致"的虚惊。校验脚本一律用 `scripts/probes/version-probe.cjs` 的公式。
4. **内嵌资源可能陈旧**：`dotnet run` 增量编译偶发不重嵌 Assets。证据链要求"归档内嵌 bundle == 源码 bundle"，不一致时先 `rm -rf` engine-tests 与主项目的 `bin/obj` 再重装。另外注意：全文检索校验脚本自己也可能写错（曾把 payload base 算错过一次虚惊）——两个数字对不上时先怀疑脚本。
5. **release.js 的 tar 盘符问题**：GNU tar 把 `-f C:\...` 解析成远程主机（"Cannot connect to C:"）。已修复为相对路径传参；若再遇打包失败先想到这个。
6. **GitHub 上传大文件断连**：代理环境下 `gh release create` 连传两个 74MB 资产会被重置并**整体回滚**。改用：先建空 release → 小文件 → ZIP → EXE 分步 `gh release upload`。
7. **优雅关闭客户端可能被拒**（"只能强行终止"）：安装器会正确拒绝写入。客户端空闲（无未保存内容）时经用户授权 `taskkill /F`；不确定就问用户。
8. **官方更新删备份**：`app.asar.bak` 每次官方更新都会消失，这是常态不是事故；旧版备份不需要"找回"，重装时会按新版重建。
9. **文档里的“尚未发布”会过期**：叙事性文档别写“当前/最新”，写发布时点 + 让 `当前状态.json` 当唯一事实源。
10. **渲染回归偶发 EBUSY**：`status-label-regression` 等无头 Chrome 用例偶发 `EBUSY ... DevToolsActivePort`（Chrome 临时 profile 句柄竞争）。单跑/复跑即过，不是代码问题；重跑全量即可。
11. **Antigravity 无法从 agent 会话启动**：本环境 `Start-Process Antigravity.exe` 会立即退出（拿不到窗口），验证 UI 必须由用户手动启动。装内核关闭客户端时，优雅关闭常失败（超时/APP_NOT_FOUND），需 `taskkill /F /T /IM Antigravity.exe`（客户端空闲且已获授权时）。
12. **短消息气泡折行是 max-width 逐级百分比叠加**：用户消息层级存在 80%（官方 `max-w-[80%]`）+ 82%（外层）+ 82%（气泡框）三级 `max-width`，再叠加外层 `width: fit-content`，短句可用宽度会被压到约 96px（≈4 汉字/行）而折成两行；长句因内容够宽看不出。排查这类宽度问题，实机用 CDP 打印祖先链每一层的 `computed width / minWidth / maxWidth` 最快，不要只盯最终元素。**说明**：新版 Antigravity 已重构气泡为原生胶囊与外框，现改为「轻量纯配色模式」（`theme-azure-bubble.css` 仅改色彩、保持零布局变更），`tests/renderer/azure-theme-regression.cjs`（12 项）负责回归配色与零尺寸变化。
13. **官方会改注释措辞**。2.30.0 修改了 `dist/utils.js` 里 `setAppDetails` 的锚点注释。`AsarCleanPatcher` 先试新锚点，再回退旧锚点。调整锚点时，同步更新 `scripts/lib/client-anchors.cjs` 中对应的匹配顺序，并用新旧两个官方原版复验。
14. **WPF 中不要混用 WinForms `NotifyIcon`（.NET 10 / Win11 托盘静默丢失）**。旧版在 `MainWindow` 构造函数中创建 `System.Windows.Forms.NotifyIcon`，其在 Win11 上遇到注册失败或历史管理员版 `uID=1` 缓存冲突时会静默吞错，导致点 `×` 隐藏主窗口后托盘中无图标、进程悬空。现已改为纯原生 Win32 `TrayIconService.cs`（`SourceInitialized` 后调用 `Shell_NotifyIconW`、独立 `uID=0x4147`、监听 `TaskbarCreated` 自愈、校验返回值并兜底防幽灵进程），同时卸载了 `UseWindowsForms` 依赖。

## 7. 核心任务 Playbook C：发布

已发布的版本与产物哈希见 [当前状态](当前状态.json)。

1. 更新 `csproj` 的 `Version` 和 `FileVersion`，同步 README 的版本与下载名。SDK 根据 `Version` 生成程序集版本，自更新从当前程序集读取版本号。
2. 用 `$sdk = & ./scripts/lib/dotnet-sdk.ps1` 定位 SDK。按维护指导书第 7.3 节 编译到独立候选目录。
3. 用 `node scripts/release.js --exe <候选目录>/AntigravityZhManager.exe` 打包。脚本验证 ZIP 的 CRC、文件集合与 EXE 字节，生成校验清单和元数据，再替换 `dist/` 中的发布包并保留旧包归档。
4. 用同一份候选 EXE 更新根目录的 `AntigravityZhManager.exe`。直接运行会打开管理器，带 `--zh-session` 运行会启动随 Antigravity 退出的临时汉化会话。
5. `version-consistency` + `release-consistency` 门禁全绿后提交。
6. GitHub：`gh release create vX.Y.Z --title ... --notes-file ... --latest` 带四个资产；上传失败按第 6 节第 6 条分步重试。发布后更新 `当前状态.json` 的版本、哈希、验证结果和 `released` 状态，再补一次提交。**注意：用户端【检查更新】只认 GitHub Release、不认 `git push`；完整条件与排障见 [`docs/发布与自更新说明.md`](docs/发布与自更新说明.md)。**
7. 收尾清理：删除编译缓存（`bin/obj`）、`dist/archive`、旧 publish 与重复 bundle。

## 8. 文档地图

| 文件 | 读者 | 内容 |
|---|---|---|
| `README.md` | 用户 | 是什么、怎么用、版本记录 |
| `HANDOFF.md`（本文件） | 接手人 | 现状、playbook、踩坑 |
| `docs/项目维护与交付指导书.md` | 维护者（规范） | 流程规范与发布判定标准 |
| `docs/维护执行清单.md` | 维护者 | 每次修改/发布的勾选清单 |
| `docs/发布与自更新说明.md` | 维护者 | 「检查更新」/发布：为什么推送≠发布、怎样发 Release 才让用户端检测到更新 |
| `docs/汉化范围说明-哪些不翻译.md` | 所有人 | 什么故意不翻、为什么 |
| `docs/新版汉化适配.md` | 用户 | 官方更新后的恢复指南与小版本兼容说明 |
| `docs/现场验收清单.md` | 维护者 | 需人工在真实客户端验收的项 |
| `localization/partner-skill-docs/` | 维护者 | 77 个扩展插件 928 篇技能正文的中文 markdown（受版本管理，见其 README） |
| `维护工具/partner-skill-docs/` | 维护者 | 技能正文接入脚本：`integrate-plugin-docs.cjs`、`coverage.js`、`verify-plugin-doc.cjs`、`partner-urls.json` |
| `scripts/probes/` | 维护者 | 只读实机探针：`live-probe.cjs`、`live-scan.cjs`、`audit-driver.cjs`、`hover-sweep.cjs`、`version-probe.cjs` |
| `当前状态.json` | 机器与人 | 唯一当前事实源 |

## 9. 已知边界（截至交接）

- 需人工现场验收的项：`docs/现场验收清单.md` 中标"未测试"的深层界面（真实登录、语音通话往返、Passkey 弹窗等）。门禁只能证明"文案与规则在"，不能证明真实场景正确。
- macOS 专属流程不翻译不验收（caBLEv2 Passkey 二维码弹窗被 `platform !== 'darwin'` 门禁挡住）。
- 锚点依赖：`AsarCleanPatcher` 的注入靠 5 个字符串锚点，官方重构主进程时可能失配——失配时安装器会拒绝写入并报出具体锚点，按第 4 节第 2 步处理。
- `work/` 是 git 忽略的本机临时与差分证据目录，换电脑即失效；台账里引用的哈希是可复核的最小事实，原始 bundle/asar 不保证长期存在。
- **技能与概览正文边界**：弹窗（`[data-testid="doc-row-modal"]`）与插件详情页概览（`section[aria-label="Readme"]`）正文均按 Markdown 指纹匹配；官方改正文会导致失配、回退英文。内核已采用「轻量索引 + 主进程 Brotli 压缩正文池 + Promise-Bridge 按需懒加载」，989 条 `additionalDocuments`（928 篇插件技能 + 56 篇插件概览 `README.md` + 5 篇内置附加）+ 149 条内置/核心正文压缩后 `zh-bundle.js` 约 6.6 MB、页面首次注入仅 ~2.6 MB，正文仅在点开弹窗或概览页时按篇下发。译文原文分别存于 `localization/partner-skill-docs/` 与 `localization/plugin-readmes/`。
- **天青蓝气泡纯配色补丁依赖用户消息选择器**：自 2.32.1 起补丁不再改动布局尺寸，仅针对 `body:not(.theme-dark)` / `body.theme-dark` 下的 `.agy-user-bubble-frame:has(> [data-testid="user-message-bubble"])`、`[data-testid="user-message-bubble"]` 与 `[data-testid="user-message-content"]` 覆写颜色；若官方后续调整对应属性或类名，需同步更新 `theme-azure-bubble.css`，`tests/renderer/azure-theme-regression.cjs`（12 项）负责守护配色与零尺寸变化。

## 10. 当前状态（内核 v97 / Antigravity 2.43.0）

**2026-12-23（内核 v97 / 管理器 v1.0.7）：适配 Antigravity 2.43.0（chrome.i18n 消息目录扩充 + 渲染端引导页/限额提示）。**
- **版本与差分**：官方自动更新把 `app.asar` 整体替换为 2.43.0（8,688,903 字节 / `817d08c3…`）并删除 `app.asar.bak`（常态）。2.42.0→2.43.0：29 个模块变化（集中在 Computer Use / `computerActuator` / `desktopHost` / `scriptJail`，`menu.js` / `computerTray.js` / `main.js` 仅逻辑微调无新增菜单项）、1 个模块新增（`dist/computer/hubWindowSpace.js`）、0 个删除、0 unverified；渲染端 `main.js` 15,497,402→15,820,699 字节，字面量 +1,126/-270，界面候选 262（经复核补 15 条引导页/限额/自定义工作区静态词条）。
- **i18n 词库**：2.43.0 的 `chrome.i18n` 消息目录 en 7,311→7,577 条消息（+362/-96，5,794 个唯一文本，新增唯一消息 337 条，270 条未直接命中词库）。补 `localization/v97-ui-additions.json` 193 条静态词条（含 10 条人工补译官方英文回退项 + 15 条渲染端候选）+ 79 条动态模板（其中 `View (?:all )?(\d+) comments?` 置于 `unshift` 优先于 `uiTemplates` 宽泛规则，其余放回底部兜底前避免抢占旧规则）→ 词库 10,298→**10,491 条**，`patchVersion` 96→97，`zh-bundle.js` `e340f0d8…`（7,208,160 字节）。
- **锚点**：18/18 全部恰好命中，无需改补丁器与锚点清单。
- **基线与门禁**：登记 2.43.0 官方原版基线（`817d08c3…`）与隔离补丁版（`3c460d45…`，15,899,901 字节）；新增 `tests/renderer/v243-ui-regression.cjs`（413 项）并加入 check-current；`scripts/check-current.ps1 -AsarPath work/2-43-0-probe/isolated/app.asar -PristineAsarPath work/2-43-0-probe/app.asar` **47/47 全绿（0 失败 0 跳过）**。
- **构建**：管理器 v1.0.7 本地构建（`83b0b991…`，74,414,316 字节，内嵌 v97 / 2.43.0）并打包 `dist/Antigravity-ZH-1.0.7-Windows-x64.zip`（`7b59a1e2…`）；已替换根目录 EXE，未发布 GitHub Release。
- **实机核验**：对运行中的 2.43.0 客户端 CDP 热注入 v97 成功（`kernel installed=true`、`dictionary size=10491`、`restore fn=true`、`UA Antigravity/2.43.0`；`live-scan` 无可见英文界面漏译）。

**2026-12-19（内核 v96 / 管理器 v1.0.6）：适配 Antigravity 2.42.0（chrome.i18n 消息目录扩充 + 主进程 Computer Use 新模块）。**
- **版本与差分**：官方自动更新把 `app.asar` 整体替换为 2.42.0（8,260,069 字节 / `bbf8e02c…`）并删除 `app.asar.bak`（常态）。2.41.3→2.42.0：56 个模块变化、14 个模块新增（`dist/computer/*`、`dist/computerActuator/*`、`dist/desktopHost/localPreviewPort.js`、`dist/scriptJailLockdown.js`）、5 个模块删除（`dist/browserEngine/*`、`dist/computer/macComputerDriver.js`、`dist/computer/windowsComputerDriver.js`）、1,133 个条目一致；渲染端 `main.js` 14,952,427→15,497,402 字节（`6fc52447…`→`99440909…`），字面量 +1,651/-305、界面候选 390，经复核确认的界面文案补 11 条静态词条 + 6 条动态模板。
- **i18n 词库**：2.42.0 的 `chrome.i18n` 消息目录 en 6,957→7,311 条消息（+436/-82，5,577 个唯一文本）；v95 实测覆盖 4,392/5,577（缺 1,185 条）。以 2.42.0 官方 zh-CN 目录为参考，补 `localization/v96-ui-additions.json` 的 328 条静态词条（317 条来自官方 zh-CN 目录 + 11 条界面候选复核） + 93 条 `$NAME$` 占位符动态模板（按字面量长度安全筛选并做核心术语校正）→ 词库 9,970→**10,298 条**，`patchVersion` 95→96，`zh-bundle.js` `c3ffa82a…`（7,181,134 字节）；覆盖率 4,392→4,802。
- **锚点**：18/18 全部恰好命中，无需改补丁器与锚点清单。
- **基线与门禁**：登记 2.42.0 官方原版基线（`bbf8e02c…`）与隔离补丁版（`25ea743a…`，15,444,041 字节）；新增 `tests/renderer/v242-ui-regression.cjs`（676 项）并加入 check-current；`scripts/check-current.ps1 -AsarPath work/2-42-0-probe/isolated/app.asar -PristineAsarPath work/2-42-0-probe/app.asar` **46/46 全绿（0 失败 0 跳过）**。
- **构建**：管理器 v1.0.6 本地构建（`8088e918…`，74,397,623 字节，内嵌 v96 / 2.42.0）并打包 `dist/Antigravity-ZH-1.0.6-Windows-x64.zip`；未发布 GitHub Release。
- **实机核验**：待用户实机验收（完成前不认定通过）。

**2026-12-18（内核 v95 / 管理器 v1.0.5）：适配 Antigravity 2.41.3（版本小版本 + 渲染端特性门控微调，无界面文案变化）。**
- **版本与差分**：官方自动更新把 `app.asar` 整体替换为 2.41.3（7,675,748 字节 / `0f68c477…`）并删除 `app.asar.bak`（常态）。2.41.1→2.41.3：仅 `package.json` 的 `version` 由 2.41.1→2.41.3，其余 1,193 个条目逐项一致（0 增 0 删）；渲染端 `main.js` 14,952,541→14,952,427 字节（`2247c7df…`→`6fc52447…`），字面量集合 0 增 0 减（唯一重数变化 `enterprise` 40→39）；121 个 hunk 中 120 个为压缩器标识符重命名，仅 1 处语义变化：`generativeUi` 的 enterprise `applyFirst` 强制禁用门控被移除（非界面文案）。无界面文案候选。
- **锚点**：18/18 全部恰好命中，无需改补丁器与锚点清单。
- **内核与词库**：无界面文案变化，无词库/运行时改动，沿用 v95 / **9,970 条**；`zh-bundle.js` `7d25dd69…`（7,122,138 字节）未改。
- **基线与门禁**：登记 2.41.3 官方原版基线（`0f68c477…`）与隔离补丁版（`aac8615c…`，14,800,724 字节）；`scripts/check-current.ps1 -AsarPath work/2-41-3-probe/isolated/app.asar -PristineAsarPath work/2-41-3-probe/app.asar` **45/45 全绿（0 失败 0 跳过）**。
- **构建**：管理器 v1.0.5 本地构建（`771ca0a9…`，74,365,742 字节，内嵌 v95 / 2.41.3）并打包 `dist/Antigravity-ZH-1.0.5-Windows-x64.zip`；未发布 GitHub Release。
- **实机核验**：恢复 2.41.3 客户端窗口后 CDP 热注入 v95 成功（live-probe：kernel installed=true、dictionary size=9970、lang=zh-CN、UA Antigravity/2.41.3；live-scan 仅剩 5 个应保留的唯一英文专名）。

**2026-12-15 晚（内核 v95 / 管理器 v1.0.4）：适配 Antigravity 2.41.1（chrome.i18n 消息目录迁移）。**
- **版本与差分**：官方自动更新把 `app.asar` 整体替换为 2.41.1（7,675,748 字节 / `e9b27e45…`）并删除 `app.asar.bak`（常态）。2.40.1→2.41.1：45 个模块变化、3 个模块删除（`dist/actuator/pinnedLsCert.js`、`dist/actuator/testCerts.js`、`dist/certTrust.js`）、1,149 个条目一致；渲染端 `main.js` 14,326,953→14,952,541 字节（`a6b3efbc…`→`2247c7df…`），字面量 +7,647 / -4,831。
- **关键变化**：2.41.1 把界面文案整体迁到 `chrome.i18n` 消息目录（`/i18n/en.json`，6,957 条消息 / 5,307 个唯一文本），原词典只覆盖 3,955 条、1,353 条缺口。已用官方 zh-CN 目录译文补 `localization/v95-ui-additions.json` 的 165 条静态词条 + 281 条 `$NAME$` 占位符动态模板（写入 `translate.js`，按字面量长度安全筛选，避开 `on` 等短词误伤）→ 词库 9,805→**9,970 条**，`patchVersion` 94→95，`zh-bundle.js` `7d25dd69…`（7,122,138 字节）。
- **锚点**：18/18 全部恰好命中，无需改补丁器与锚点清单。
- **基线与门禁**：登记 2.41.1 官方原版基线（`e9b27e45…`）与隔离补丁版（`9f1c9cb8…`，14,800,724 字节）；新增 `tests/renderer/v241-ui-regression.cjs`（350 项）；`scripts/check-current.ps1 -AsarPath work/2-41-1-probe/isolated/app.asar -PristineAsarPath work/2-41-1-probe/app.asar` **45/45 全绿（0 失败 0 跳过）**。
- **构建**：管理器 v1.0.4 本地构建（`3bdf7b2a…`，74,365,573 字节，内嵌 v95 / 2.41.1）并打包 `dist/Antigravity-ZH-1.0.4-Windows-x64.zip`；已发布 GitHub Release（https://github.com/iMankoppai/Antigravity-ZH-Patch/releases/tag/v1.0.4）。
- **实机核验**：用户启动 2.41.1 客户端后 CDP 热注入 v95 成功（live-probe：kernel installed=true、dictionary size=9970、lang=zh-CN、UA Antigravity/2.41.1；live-scan 无可见英文漏译）。

**2026-12-15（内核 v94 / 管理器 v1.0.3）：适配 Antigravity 2.40.1（仅版本号小版本）。**
- **版本与差分**：官方自动更新把 `app.asar` 整体替换为 2.40.1（7,635,095 字节 / `83737eca…`）并删除 `app.asar.bak`（常态）。与 2.40.0 逐模块差分：仅 `package.json` 的 `version` 由 2.40.0→2.40.1，其余 1,196 个条目逐项一致；渲染端 `main.js` 未变（14,326,953 字节 / `a6b3efbc…`），无新增界面文案。
- **锚点**：18/18 全部恰好命中，无需改动补丁器与内核。
- **内核与词库**：无变化，沿用 v94 / **9,805 条**词库；`zh-bundle.js` 未改（`9c4f27f0…`，7,070,399 字节）。
- **基线与门禁**：登记 2.40.1 官方原版基线（`83737eca…`，7,635,095 字节）；引擎安装演习 7,635,095→14,708,332 字节回读通过；`scripts/check-current.ps1 -AsarPath work/2-40-1-probe/isolated/app.asar -PristineAsarPath work/2-40-1-probe/app.asar` **44/44 全绿（0 失败 0 跳过）**。
- **实机核验**：对运行中的 2.40.1 客户端 CDP 热注入 v94 成功（patchVersion=94、lang=zh-CN、9,805 条）。
- **发布**：管理器 v1.0.3 已构建（`57D72B61…`，74,337,868 字节，内嵌 2.40.1 官方基线）并发布 GitHub Release（https://github.com/iMankoppai/Antigravity-ZH-Patch/releases/tag/v1.0.3）；根目录 EXE 与 dist 发布包一致。

**2026-12-12（内核 v94 / 管理器 v1.0.2）：适配 Antigravity 2.40.0 并修复 http 注入回归（9,805 词条）。**
- **关键修复（v94）**：2.40.0 把 Hub 本地服务从 `https://127.0.0.1` 改成了 `http://127.0.0.1`。原 `CdpHotPatcher.PageTargetsAsync` 只挑选 https 页面（把真实主窗口过滤掉 → 免改包“不自动汉化”），内核生成器的 `attach()` 白名单也只放行 `https://127.0.0.1`（→ 永久安装也不注入）。两处均已改为接受 **127.0.0.1 的 http 与 https**（远程 http/https 仍拒绝），`wrapper-guard` 回归同步更新。这是 v1.0.1 出问题的根因，v1.0.2 修复。
- **版本与差分**：官方自动更新把 `app.asar` 整体替换为 2.40.0（7,635,095 字节 / `2b9919d7…`）并删除 `app.asar.bak`（常态）。未能取得 2.39.0 原版做逐模块差分；渲染端 `main.js` 14,302,368→14,326,953 字节（`e7d4992f…`→`a6b3efbc…`），新增字面量 810 / 移除 1,624，界面候选 122 条。
- **锚点**：18 个注入锚点中 17 个恰好命中，**仅 `dist/ideInstall/wizard.js` 首次运行向导失配**（官方把 `wizardWindow.loadURL(...)` 拆成多行并加入 eslint 注释）；已在 `AsarCleanPatcher.cs`（新旧双锚点兜底）与 `scripts/lib/client-anchors.cjs` 同步多行锚点，复验 18/18。
- **内核与词库**：v94 / **9,805 条**词库（`localization/v93-ui-additions.json` 净新增 75 条），`translate.js` 新增 23 条动态模板，`patchVersion` 93→94；覆盖内置浏览器标签页/共享控制、Swarm 看板、项目邀请、附加问题、思考强度与模型选择、排队消息重排、插件/自定义项同步、组织策略/远程智能体限制、语音听写与音频转写提示等；`zh-bundle.js` SHA `9c4f27f0…`（7,070,399 字节）。
- **基线与门禁**：登记 2.40.0 官方原版基线（`2b9919d7…`，7,635,095 字节，18 锚点全命中）；引擎安装演习 7,635,095→14,708,332 字节回读通过；`scripts/check-current.ps1 -AsarPath '' -PristineAsarPath work/2-40-0-probe/app.asar` **44/44 全绿（0 失败 0 跳过）**，41 项兼容修复 + 17 项自动附着 + 进程守卫 + 自更新全过。
- **启用提示**：已用当前源码编译的最终 v94 EXE（`113FE734…`，74,337,636 字节）替换根目录管理器 EXE（旧 v92 构建备份于 `work/backup/AntigravityZhManager-v92-DA44ABA2.exe`）。当前为免改包 CDP 模式：彻底退出客户端后点「Antigravitly」临时会话快捷方式，或常开管理器自动附着 + 用带调试端口的「Antigravity」快捷方式启动，即自动注入 v94（9,805 条）；深层界面文案按 `docs/现场验收清单.md` 实机抽验。

> 更早版本历史记录见 Git 历史与 Releases；当前基线一律以 [`当前状态.json`](当前状态.json) 为准。


**当前交接注意事项**
1. `scripts/check-current.ps1` 含中文且无 BOM，**必须用 `pwsh` 7**；本机未永久安装 `app.asar` 时，跑源码门禁传 `-AsarPath ''` 或传入隔离归档路径；构建管理器需要 .NET 10 SDK（`global.json` 锁 10.0.100，rollForward latestFeature，本机路径 `C:\Users\24844\.dotnet\dotnet.exe`）。
2. 自 2.34.0 起 Hub 为 `WebContentsView`，永久安装内嵌的 `zh-bundle.attach()` 已通过 `utils.getHubWebContents(win)` 解析真实页面；免改包 CDP 直接连接 `DevToolsActivePort` 里的 page 目标——**注意 2.40.0 起该页面是 `http://127.0.0.1`（此前为 https），注入器已同时兼容 http/https 回环**。
3. v1.0.7 已本地构建并打包（尚未发布 GitHub Release）；具体哈希与状态一律以 [`当前状态.json`](当前状态.json) 为准。
4. 本项目只保留当前版本 v1.0.7；历史逐版适配与发布记录不再随仓库提供。
