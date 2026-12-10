---
name: clerk
description: Clerk 身份验证路由技能。当用户询问 Clerk CLI 操作、添加身份验证、配置 Clerk、自定义登录流程、Swift 或原生 iOS 身份验证、原生 Android 身份验证、Next.js 模式、React 模式、Vue 模式、Nuxt 模式、Astro 模式、TanStack Start 模式、Expo 模式、React Router 模式、Chrome Extension 模式、组织（Organizations）、计费、订阅、支付、定价、套餐、按席位定价、功能权益、同步用户、从其他身份验证提供商迁移或导入用户、测试、模拟用户身份、本地测试 Webhook，或读取 Application Logs 以调试登录或注册问题时使用。根据用户的任务自动路由到对应的具体技能。
license: MIT
metadata:
  version: 2.0.2
---

# Clerk 技能路由

## 版本检测

检查 `package.json` 以确定 Clerk SDK 版本。这将决定应使用哪些模式：

| 包 | Core 2（LTS 至 2027 年 1 月） | 当前版本 |
| -------------------------------------- | --------------------------- | -------- |
| `@clerk/nextjs`                        | v5–v6                       | v7+      |
| `@clerk/react` 或 `@clerk/clerk-react` | v5–v6                       | v7+      |
| `@clerk/expo` 或 `@clerk/clerk-expo`   | v1–v2                       | v3+      |
| `@clerk/react-router`                  | v1–v2                       | v3+      |
| `@clerk/tanstack-react-start`          | < v0.26.0                   | v0.26.0+ |

如果版本不明确或项目为新项目，**默认使用当前版本**。Core 2 的包使用 `@clerk/clerk-react` 和 `@clerk/clerk-expo`（带有 `clerk-` 前缀）；当前版本的包使用 `@clerk/react` 和 `@clerk/expo`。

所有技能均针对当前 SDK 编写。如果 Core 2 中存在差异，会在行内通过 `> **Core 2 ONLY (skip if current SDK):**` 提示标注。例外情况是 `clerk-custom-ui`，它为自定义流程 Hook 分别提供了 `core-2/` 和 `core-3/` 目录，因为这些 API 在两个版本之间完全不同。

---

## 按任务路由

**向项目添加 Clerk** → 使用 `clerk-setup`

- 框架检测与快速上手
- 环境配置、API 密钥、通过 `clerk init` 获取临时开发密钥
- 规划从其他身份验证提供商切换
- Xcode 中的原生 iOS 和 macOS 应用，通过 iOS 配置引导完成
- 使用 Gradle 的原生 Android 应用，通过 Android 配置引导完成

**将用户迁移到 Clerk** → 使用 `clerk-migrate`

- 从 Auth0、Supabase、Firebase、Auth.js、Better Auth、WorkOS 或 Clerk 导出用户
- 使用 `clerk migrate import` 检查并导入用户，以及使用 `clerk migrate undo` 撤销某次运行
- 为没有内置支持的平台编写数据源
- 开发环境 → 生产环境实例迁移

**通过 CLI 操作 Clerk** → 使用 `clerk-cli`

- 身份验证、项目关联、`doctor` 诊断以及拉取环境变量
- 用户、组织、会话、应用和实例管理
- 模拟用户身份（`clerk impersonate`）和本地 Webhook 测试（`clerk webhooks listen`）
- 功能开关（`clerk enable orgs`、`clerk enable billing`）
- 通过 `clerk api` 调用 Backend、Platform 和 Frontend API
- 部署交接与部署状态验证
- 读取 Application Logs（`clerk logs`）以调试登录、注册和用户变更

**自定义登录/注册 UI** → 使用 `clerk-custom-ui`

- 使用 `useSignIn` / `useSignUp` Hook 构建自定义身份验证流程
- 外观与样式定制（主题、颜色、布局）
- 用于条件渲染的 `<Show>` 组件

**高级 Next.js 模式** → 使用 `clerk-nextjs-patterns`

- 服务端与客户端身份验证 API
- 中间件策略
- Server Actions、缓存
- API 路由保护

**React 模式** → 使用 `clerk-react-patterns`

- Hook（`useAuth`、`useUser`、`useClerk`）
- 受保护路由、身份验证守卫
- 路由集成

**React Router 模式** → 使用 `clerk-react-router-patterns`

- 带身份验证的 Loader 与 Action
- 路由保护
- SSR 身份验证

**Vue 模式** → 使用 `clerk-vue-patterns`

- 组合式函数（`useAuth`、`useUser`、`useClerk`）
- Vue Router 路由守卫
- Pinia 身份验证状态库集成

**Nuxt 模式** → 使用 `clerk-nuxt-patterns`

- 服务端中间件身份验证
- 使用组合式函数实现 SSR 身份验证
- 服务端 API 路由

**Astro 模式** → 使用 `clerk-astro-patterns`

- SSR 身份验证页面
- 带 React 的孤岛组件（Island Components）
- 中间件与 API 路由

**TanStack Start 模式** → 使用 `clerk-tanstack-patterns`

- 带身份验证的服务端函数
- 通过 Loader 实现路由保护
- Vite 插件与请求中间件配置

**Expo / React Native 身份验证** → 使用 `clerk-expo`

- 预构建原生组件（AuthView、UserButton）
- 自定义流程：邮箱、密码、短信/手机号 OTP、MFA
- OAuth/SSO 以及原生 Google/Apple 登录
- Expo Router 受保护路由、令牌存储、推送通知

**Chrome Extension 模式** → 使用 `clerk-chrome-extension-patterns`

- 后台脚本身份验证
- 弹窗身份验证流程
- 带同步宿主（Sync Host）的内容脚本

**B2B / 组织（Organizations）** → 使用 `clerk-orgs`

- 多租户应用
- URL 中的组织 Slug
- 角色、权限、RBAC
- 成员管理

**计费与订阅** → 使用 `clerk-billing`

- `<PricingTable />` 组件
- 使用 `has()` 进行套餐与功能权限控制
- 基于组织的按席位 B2B 计费
- 订阅生命周期 Webhook
- 免费试用、开票

**Webhooks** → 使用 `clerk-webhooks`

- 实时事件
- 数据同步
- 通知与集成

**端到端测试（E2E Testing）** → 使用 `clerk-testing`

- Playwright/Cypress 配置
- 身份验证流程测试
- 测试工具集

**Swift / 原生 iOS 身份验证** → 使用 `clerk-swift`

- 原生 iOS 和 macOS 的 Swift 与 SwiftUI 项目中的登录 UI
- ClerkKitUI 预构建视图与自定义 ClerkKit 流程
- 来自 `clerk-ios` 的源码驱动模式
- 如果尚未配置 Clerk，请先通过 `clerk-setup` 进行配置

**Android / 原生移动端身份验证** → 使用 `clerk-android`

- 原生 Android Kotlin 与 Jetpack Compose 项目
- `clerk-android-api` 与 `clerk-android-ui` 实现指南
- 来自 `clerk-android` 的源码驱动模式
- 如果尚未配置 Clerk，请先通过 `clerk-setup` 进行配置
- 不适用于 Expo 或 React Native 项目

**Backend REST API** → 使用 `clerk-backend-api`

- 浏览 API 标签和端点
- 查看端点 Schema
- 在权限范围（Scope）约束下执行 API 请求

## 快速导航

如果你明确知道自己的任务，可以直接访问：

- `/clerk-setup` - 框架配置
- `/clerk-cli` - CLI 操作与 Clerk 资源管理
- `/clerk-migrate` - 从其他身份验证提供商迁移用户
- `/clerk-custom-ui` - 自定义流程与外观
- `/clerk-nextjs-patterns` - Next.js 模式
- `/clerk-react-patterns` - React 模式
- `/clerk-react-router-patterns` - React Router 模式
- `/clerk-vue-patterns` - Vue 模式
- `/clerk-nuxt-patterns` - Nuxt 模式
- `/clerk-astro-patterns` - Astro 模式
- `/clerk-tanstack-patterns` - TanStack Start 模式
- `/clerk-expo` - Expo / React Native
- `/clerk-chrome-extension-patterns` - Chrome Extension 模式
- `/clerk-orgs` - 组织管理
- `/clerk-billing` - 计费与订阅
- `/clerk-webhooks` - Webhooks
- `/clerk-testing` - 测试
- `/clerk-swift` - Swift/原生 iOS 和 macOS UI
- `/clerk-android` - 原生 Android
- `/clerk-backend-api` - Backend REST API

或者直接描述你的需求，我会为你推荐合适的技能。
