---
name: clerk-astro-patterns
description: '在 Astro 中使用 Clerk 的模式——中间件、SSR 页面、孤岛组件（Island Components）、API 路由以及静态渲染与 SSR 渲染的对比。触发词：astro clerk、clerk astro middleware、astro protected page、clerk island component、astro API route auth、clerk astro SSR。'
license: MIT
allowed-tools: WebFetch
metadata:
  author: clerk
  version: 1.0.0
---

# Astro 模式

SDK：`@clerk/astro` v4+。需要 Astro 5+。

## 你需要什么？

| 任务 | 参考文件 |
| --- | --- |
| 配置中间件（裸调用 `clerkMiddleware()`，按页面校验） | references/middleware.md |
| 保护 SSR 页面 | references/ssr-pages.md |
| 在孤岛组件中使用 Clerk | references/island-components.md |
| API 路由中的身份验证 | references/api-routes.md |
| 在 Astro 中结合 React 使用 Clerk | references/astro-react.md |

## 核心心智模型

Astro 每个页面支持两种渲染模式：**SSR** 和**静态预渲染（static prerender）**。Clerk 在这两种模式下的工作方式不同：

- **SSR 页面** — 使用由中间件注入的 `Astro.locals.auth()`
- **静态页面**（`export const prerender = true`） — Clerk 中间件会跳过这些页面；请在孤岛组件中使用客户端 Hook
- **孤岛组件（Islands）** — React/Vue/Svelte 组件；使用来自 `@clerk/astro/react` 的 `useAuth()` 及其他 Hook

```
Request → clerkMiddleware() → SSR page → Astro.locals.auth()
                                ↓
                         Island (.client) → useAuth() hook
```

## 配置

### astro.config.mjs

```ts
import { defineConfig } from 'astro/config'
import clerk from '@clerk/astro'

export default defineConfig({
  integrations: [clerk()],
  output: 'server',
})
```

### src/middleware.ts

```ts
import { clerkMiddleware } from '@clerk/astro/server'

export const onRequest = clerkMiddleware()
```

中间件会填充 `Astro.locals.auth()`，然后由每个页面和 API 路由自行校验。`createRouteMatcher` 已在 `@clerk/astro` 4.0 中移除（在 3.x 中已弃用），请勿再添加它。升级前必须将已有用法迁移到页面和 API 路由中的校验。参阅 [Astro `clerkMiddleware()` 参考文档](https://clerk.com/docs/reference/astro/clerk-middleware)。

## SSR 页面身份验证

```astro
---
const { userId, orgId } = Astro.locals.auth()
if (!userId) return Astro.redirect('/sign-in')
---

<h1>Dashboard</h1>
```

## API 路由身份验证

```ts
// src/pages/api/data.ts
import type { APIRoute } from 'astro'

export const GET: APIRoute = ({ locals }) => {
  const { userId } = locals.auth()
  if (!userId) return new Response('Unauthorized', { status: 401 })

  return Response.json({ userId })
}
```

## 常见陷阱

| 现象 | 原因 | 修复方式 |
| --- | --- | --- |
| `Astro.locals.auth` 为 undefined | 缺少中间件 | 在 `src/middleware.ts` 中添加 `clerkMiddleware` |
| 开发环境身份验证正常，生产环境失效 | 全局设置了 `output: 'static'` | 为受保护页面设置 `output: 'server'` 或 `hybrid` |
| 静态页面没有身份验证信息 | 预渲染页面会跳过中间件 | 使用 `export const prerender = false` 或改用孤岛组件 |
| 孤岛组件未对登录状态做出响应 | 缺少 `client:load` 指令 | 为孤岛组件添加 `client:load` |

## 导入映射表

| 内容 | 导入来源 |
| -------------------------------------- | ------------------------- |
| `clerkMiddleware`、`clerkClient`       | `@clerk/astro/server`     |
| `useAuth`、`UserButton`（无 `useUser`） | `@clerk/astro/react`      |
| `$userStore`、`$authStore`             | `@clerk/astro/client`     |
| Astro 组件（`<SignIn>` 等） | `@clerk/astro/components` |

## 环境变量

```
# .env
PUBLIC_CLERK_PUBLISHABLE_KEY=pk_...
CLERK_SECRET_KEY=sk_...
```

Astro 使用 `PUBLIC_` 前缀标识暴露给客户端的变量（而非 `NEXT_PUBLIC_`）。

## 另请参阅

- `clerk-setup` - 初始 Clerk 安装
- `clerk-custom-ui` - 自定义流程与外观
- `clerk-orgs` - B2B 组织管理

## 文档

[Astro SDK](https://clerk.com/docs/astro/getting-started/quickstart)
