---
name: clerk-expo
description: 使用 @clerk/expo 为 Expo 和 React Native 应用添加 Clerk 身份验证。适用于 Expo 配置、预构建原生组件（AuthView、UserButton）、自定义登录/注册流程（邮箱、密码、短信/手机号 OTP、MFA）、OAuth/SSO、原生 Google/Apple 登录、Expo Router 受保护路由、生物识别与推送通知。不适用于原生 Swift/iOS、原生 Android/Kotlin 或纯 Web 框架项目。
license: MIT
allowed-tools: WebFetch
metadata:
  author: clerk
  version: 2.0.2
compatibility: Requires @clerk/expo v3.4+ (written against v3.6.x, July 2026). Expo SDK 53-56, React Native 0.75+.
---

# Clerk Expo（React Native）

在 Expo / React Native 项目中实现 Clerk 身份验证。本技能内联了稳定 API 层（Provider、令牌缓存、流程）的已验证模式，并要求针对易变接口（组件属性、Hook 签名）检查已安装的 `@clerk/expo` 包源码。

## 激活规则

满足以下任一条件时激活：

- 用户请求在 Expo 或 React Native 应用中添加身份验证，或提及 `@clerk/expo`、`ClerkProvider`、Expo Router 身份验证或原生应用中的 Clerk Hook。
- 项目为 Expo/React Native（存在 `app.json` / `app.config.js`、`package.json` 中含 `expo`、`metro.config.js` 或 `@clerk/expo` 依赖）。

遇到以下情况时路由至其他技能：

- 原生 iOS/Swift 项目（`.xcodeproj`、`Package.swift`）→ `clerk-swift`
- 原生 Android/Kotlin 项目（不含 React Native 的 `build.gradle`）→ `clerk-android`
- 纯 Web 框架（Next.js、Remix、纯 React 等）→ 对应的框架技能

## 意图映射表

根据用户的具体需求匹配路径，并仅加载该任务所需的参考文件。

| 用户意图（示例） | 路径 | 参考文件 |
| --- | --- | --- |
| “为我的应用添加身份验证” / “用 Clerk 添加登录” | 预构建原生组件（默认） | references/setup.md + references/prebuilt-components.md |
| “添加身份验证”但需要 Expo Go / Web / 自定义 UI | 自定义流程 | references/setup.md + references/custom-flows.md |
| “添加手机 / 短信认证”、“邮箱 OTP”、“无密码登录” | 自定义流程，`phoneCode` / `emailCode` | references/custom-flows.md |
| “使用 Google/Apple/GitHub 登录”、“社交登录”、“SSO” | 浏览器 SSO 或原生按钮 | references/sso-and-native-auth.md |
| “MFA / 2FA / TOTP”、“忘记密码” | 自定义流程扩展 | references/custom-flows.md |
| “邮件链接（Email link）” | Expo Web 自定义流程；原生应用在自定义 UI 中使用邮箱验证码，或在开发构建中使用 `<AuthView />` | references/custom-flows.md + references/prebuilt-components.md |
| “保护路由/页面”、“未登录时重定向” | Expo Router 守卫 | references/protected-routes.md |
| “展示用户资料”、“切换组织”、“推送通知”、“登出”、“调用后端接口” | 应用配方 | references/recipes.md |
| “生物识别登录”、“Face ID”、“Passkeys” | 设备特性 | references/recipes.md |

## 默认路径决策

当用户仅表示“添加身份验证”而未指定 UI 形态时：

1. **默认采用预构建原生组件**（来自 `@clerk/expo/native` 的 `AuthView` + `UserButton`）。最快跑通身份验证，且 UI 由 Clerk 官方维护。需告知开发者这些组件目前处于 beta 阶段且需要开发构建（development build）。
2. **满足以下任一条件时回退到自定义流程**——切换时需向开发者说明原因：
   - 项目必须在 Expo Go 中运行（无开发构建）。
   - 应用面向 Web 端（原生组件不会在 Web 端渲染）。
   - 开发者希望完全自控 UI 或实现超出主题配置范围的专属品牌体验。
3. 如果开发者已有现有的身份验证 UI，请在现有基础上扩展——未经要求，切勿拆掉自定义流程去换成 `AuthView`（反之亦然）。

请勿在同一个身份验证步骤中混用预构建组件和自定义流程（例如 `AuthView` 搭配自定义密码表单）。仅在开发者明确要求时才允许混合使用。

## 快速工作流

1. 确认项目类型（Expo/RN），并按意图映射表/默认路径规则选定实现路径。
2. 对于初始应用配置、关联已有应用或缺少密钥的情况，请遵循权威的 [clerk-setup 技能](https://clerk.com/.well-known/skills/clerk-setup/SKILL.md)，切勿在此处另起一套 `init` 流程。随后按照 [Expo 配置参考](references/setup.md) 完成尚未处理的 Provider、令牌缓存、配置插件和构建类型步骤。
3. 验证控制台前置条件（下方闸门 2 和闸门 3）。
4. 仅依据所选参考文件进行实现。
5. 通过实际构建（而非仅凭写完代码）完成验证：
   - 运行项目类型检查（`npx tsc --noEmit` 或等效命令）。
   - 构建并启动：原生特性使用 `npx expo run:ios` / `run:android`，Expo Go 流程使用 `npx expo start`。若构建失败，迭代修复并重新构建——当本技能与已安装 SDK 存在出入时，针对已安装 SDK 的构建报错才是最终事实依据。若连续约 5 次修复尝试失败，应停止空转并询问开发者如何推进。
   - 引导开发者完成一次真实登录，随后确认会话在重启应用后依然有效（验证令牌缓存正常工作）。

## 执行闸门（不可跳过）

1. **Publishable Key** — 在应用代码中从 `process.env.EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY` 读取。严禁使用 `NEXT_PUBLIC_`，严禁硬编码。如果密钥缺失，请遵循 [clerk-setup](https://clerk.com/.well-known/skills/clerk-setup/SKILL.md) 中对应的新建或已有应用流程。Expo 不支持无账号密钥，且即使已登录，代理执行 `init` 时若未指定目标应用也不会写入密钥。对于新建应用，让开发者先登录并选择或创建应用，再运行 `npx -y clerk@latest init --app <application_id>`。对于已有应用，让其登录、按需关联目标应用，然后运行 `npx -y clerk@latest env pull`。或者，直接向开发者索要 Clerk Dashboard → **API keys** 中的 Publishable Key 并等待回复。在真实密钥配置就绪前切勿继续，且绝不要对已有 Clerk 项目执行全新的 `init`。
2. **Native API 控制台开关** — 必须为实例启用 Clerk 的 Native API：Clerk Dashboard → **Native applications**（`https://dashboard.clerk.com/~/native-applications`）。配置期间务必提醒开发者确认此项；任何原生集成都依赖该开关。
3. **验证因子可用性** — 在实现特定策略（短信、邮箱验证码、社交登录提供商）前，确认实例已启用该策略。从 Publishable Key 派生 Frontend API URL（对中间段进行 Base64 解码）并请求 `<frontendApiUrl>/v1/environment?_is_native=true`，或让开发者在控制台（**User & authentication**）核对。尤其是短信验证强依赖实例配置——针对未启用因子编写的代码只会在运行时失败，而不会在构建时报错。
4. **仅使用当前自定义流程 API** — `@clerk/expo`（v3.4+）的 `useSignIn()` / `useSignUp()` 返回 `{ signIn, errors, fetchStatus }` 并采用基于方法的流程：`signIn.password()`、`signIn.phoneCode.sendCode()`、`signIn.finalize()`。绝不要生成旧版模式：从 `useSignIn()`/`useSignUp()` 解构 `isLoaded`/`setActive`（当前 Hook 已不再返回它们），或者将 `signIn.create()` 与 `prepareFirstFactor()`/`attemptFirstFactor()` + `setActive({ session })` 串联调用。旧模式位于 `@clerk/expo/legacy`，仅用于维护存量旧代码，绝不用于新开发。作用域提示：`useAuth()`/`useUser()` 返回的 `isLoaded` 属于当前 API 且在路由守卫中必需；`signIn.create()` 本身在高级场景中仍存在——但优先使用特定验证因子方法。
5. **使用 `useSSO()`，绝不用 `useOAuth()`** — `useOAuth` 已弃用。注意 API 的非对称性：`startSSOFlow()` 仍返回 `{ createdSessionId, setActive }` 且需要调用 `setActive({ session: createdSessionId })`——SSO 不使用 `finalize()`。
6. **令牌缓存（Token cache）** — 在 `ClerkProvider` 上使用来自 `@clerk/expo/token-cache` 的 `tokenCache`。绝不要直接用 `expo-secure-store` 存储会话令牌，也绝不要使用 AsyncStorage。
7. **使用 `resourceCache`，绝不用 `secureStore`** — 如涉及离线资源缓存，`@clerk/expo/secure-store` 已弃用；请改用来自 `@clerk/expo/resource-cache` 的 `resourceCache`。
8. **构建类型门控** — 原生组件（`@clerk/expo/native`）与原生 Hook（`useSignInWithGoogle`、`useSignInWithApple`、`useLocalCredentials`）需要开发构建（`npx expo run:ios` / `run:android`），无法在 Expo Go 中运行，且在 Web 端不存在。面向 Web 端时请使用 `@clerk/expo/web` 组件或自定义流程。在实现仅限原生的功能前，务必先说明构建要求。
9. **默认采用登录与注册合一流程** — 除非开发者要求拆分为独立的登录和注册页面，否则默认实现单一的合并流程。
10. **机器人防护（Bot protection）** — 自定义注册页面必须渲染 `<View nativeID="clerk-captcha" />`；Clerk 默认开启机器人防护并需要此挂载点。
11. **针对易变接口进行源码校验** — 在使用原生组件属性或原生 Hook 选项前，请对照已安装包确认：`node_modules/@clerk/expo/dist/native/*.d.ts` 与 `package.json` 的 `exports`。若已安装版本与本技能存在差异，以已安装版本为准。
12. **时效性闸门** — 本技能已针对 `@clerk/expo` 3.6.x 验证。请检查已安装版本（`node_modules/@clerk/expo/package.json`）。若安装了更新的次版本或主版本，请将本技能中的代码片段视为待验证参考：在使用前对照每段代码旁引用的文档 URL 或已安装的 `.d.ts` 重新核对。若版本低于 3.4，基于方法的自定义流程 API 可能尚不存在——此时应建议升级，而不是编写旧版代码。

## 版本说明（v3.5–v3.6，2026 年 6 月）

- v3.5.0 将最低 React Native 版本提升至 **0.75**（iOS SDK 现通过 SPM podspec 链接）。Peer 依赖范围：`expo >=53 <57`。
- 原生组件进一步成熟：iOS 已迁移至 Expo Modules；原生与 JS 之间的会话同步已实现自动双向同步——在使用原生组件完成认证后，切勿调用 `setActive()`。
- 配置插件支持传入 `theme` JSON 文件以定制原生组件样式（参见 references/prebuilt-components.md）。
- 原生 Google 登录将在下一个主版本移至独立的 `@clerk/expo-google-signin` 包（v3 中 `@clerk/expo/google` 导入仍可正常工作，但会在开发环境打印迁移警告）。在 v3 上请勿预先安装新包。

## 常见陷阱

| 级别 | 问题 | 预防措施 |
| --- | --- | --- |
| 严重（CRITICAL） | 生成旧版自定义流程代码（`signIn.create` + `prepareFirstFactor` + `setActive`） | 使用当前的基于方法的 API（闸门 4） |
| 严重（CRITICAL） | 使用 `useOAuth()` | 使用 `useSSO()`（闸门 5） |
| 严重（CRITICAL） | 未确认因子是否启用就实现短信/社交认证 | 先检查环境/控制台（闸门 3） |
| 严重（CRITICAL） | 在 Expo Go 或 Web 端使用原生组件 | 要求使用开发构建；否则改用自定义流程（闸门 8） |
| 严重（CRITICAL） | 注册页面缺少 `<View nativeID="clerk-captcha" />` | 始终包含该视图（闸门 10） |
| 高（HIGH） | 使用 `NEXT_PUBLIC_` 环境变量前缀，或在 `node_modules` 内读取环境变量 | 使用 `EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY` 并显式传给 `ClerkProvider` |
| 高（HIGH） | 应用重启后会话丢失 | 在 Provider 上配置来自 `@clerk/expo/token-cache` 的 `tokenCache` |
| 高（HIGH） | 在 `AuthView` / `UserButton` 完成认证后调用 `setActive()` | 原生组件会自动同步会话 |
| 高（HIGH） | 将 `AuthView` 与 `useSignInWithGoogle`/`useSignInWithApple` 同时搭配使用 | `AuthView` 会自行渲染已启用的社交登录提供商 |
| 高（HIGH） | 手动调用 `WebBrowser.maybeCompleteAuthSession()` | `ClerkProvider` 已内置处理 |
| 高（HIGH） | 未经要求就拆分登录和注册流程 | 默认使用合并流程（闸门 9） |
| 中（MEDIUM） | 路由守卫中在判断 `isSignedIn` 前未先检查 `isLoaded` | 始终先以 `isLoaded` 作为守卫前提 |
| 中（MEDIUM） | 使用 `yalc`/`pnpm link` 进行本地 `@clerk/expo` 开发 | 改用 Verdaccio 或 pkg.pr.new |

## 另请参阅

- `clerk` — 顶层路由技能
- `clerk-swift` / `clerk-android` — 原生移动端 SDK
- `clerk-orgs`、`clerk-billing`、`clerk-webhooks` — 功能技能（Hook 在 Expo 中用法一致）
- 已安装包源码：`node_modules/@clerk/expo/`
- [Expo quickstart](https://clerk.com/docs/expo/getting-started/quickstart)
- [Expo SDK reference](https://clerk.com/docs/reference/expo/overview)
- [Clerk Expo quickstart examples](https://github.com/clerk/clerk-expo-quickstart) — 三个官方示例应用：纯 JS（Expo Go）、JS + 原生登录按钮、原生组件
