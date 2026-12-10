---
name: clerk-tanstack-patterns
description: '使用 @clerk/tanstack-react-start 的 TanStack React Start 身份验证模式——createServerFn、beforeLoad 守卫、Loader、Vite 插件、服务端中间件。触发词：TanStack auth、createServerFn clerk、beforeLoad protection、TanStack Start middleware。'
license: MIT
allowed-tools: WebFetch
metadata:
  author: clerk
  version: 1.0.0
---

# TanStack React Start 模式

## 你需要什么？

| 任务 | 参考文件 |
| --------------------------------- | ------------------------------ |
| 使用 `beforeLoad` 保护路由 | references/router-guards.md    |
| `createServerFn` 中的身份验证 | references/server-functions.md |
| 将身份验证信息传递给 Loader | references/loaders.md          |
| 配置 Vite + Clerk 中间件 | references/server-setup.md     |

## 参考资料

| 参考文件 | 说明 |
| -------------------------------- | --------------------------------- |
| `references/router-guards.md`    | `beforeLoad` 身份验证重定向 |
| `references/server-functions.md` | 在 `createServerFn` 中使用 `auth()` |
| `references/loaders.md`          | Loader 中的身份验证上下文 |
| `references/server-setup.md`     | Vite 与请求中间件配置 |

## 配置

```
npm install @clerk/tanstack-react-start
```

`.env`：

```
VITE_CLERK_PUBLISHABLE_KEY=pk_...
CLERK_SECRET_KEY=sk_...
```

`src/start.ts`（请求中间件）：

```typescript
import { clerkMiddleware } from '@clerk/tanstack-react-start/server'
import { createCsrfMiddleware, createStart } from '@tanstack/react-start'

const csrfMiddleware = createCsrfMiddleware({
  filter: (ctx) => ctx.handlerType === 'serverFn',
})

export const startInstance = createStart(() => {
  return {
    requestMiddleware: [csrfMiddleware, clerkMiddleware()],
  }
})
```

`src/routes/__root.tsx` — 使用 `<ClerkProvider>` 包裹：

```tsx
import { ClerkProvider } from '@clerk/tanstack-react-start'

function RootDocument({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <ClerkProvider>{children}</ClerkProvider>
      </body>
    </html>
  )
}
```

## 核心心智模型

TanStack Start 使用 `tanstackStart()` Vite 插件。在 `src/start.ts` 中，先注册 CSRF 防护再注册 Clerk 请求中间件；随后身份验证流经两层：

1. **服务端层** — `createServerFn` + 来自 `@clerk/tanstack-react-start/server` 的 `auth()`
2. **路由层** — 路由定义中的 `beforeLoad`，对未认证请求抛出 `redirect`

这两层均在服务端执行。客户端 Hook（`useAuth`、`useUser`）是供浏览器端使用的 React Hook。

## 最小模式

```typescript
import { createFileRoute, redirect } from '@tanstack/react-router'
import { createServerFn } from '@tanstack/react-start'
import { auth } from '@clerk/tanstack-react-start/server'

const authStateFn = createServerFn().handler(async () => {
  const { isAuthenticated, userId } = await auth()
  if (!isAuthenticated) {
    throw redirect({ to: '/sign-in' })
  }
  return { userId }
})

export const Route = createFileRoute('/dashboard')({
  beforeLoad: async () => await authStateFn(),
})
```

## 常见陷阱

| 现象 | 原因 | 修复方式 |
| --- | --- | --- |
| `auth()` 抛出 “without configuring the middleware” | `start.ts` 缺少 `clerkMiddleware` | 在 `requestMiddleware` 中将它添加在 CSRF 中间件之后 |
| `redirect` 未生效 | 使用了 `return` 而不是 `throw` | 在 TanStack 中应使用 `throw redirect(...)` |
| `auth` 导入路径错误 | 混用了客户端与服务端导入 | 服务端应从 `@clerk/tanstack-react-start/server` 导入 |
| Loader 上下文中缺少 `userId` | 未从 `beforeLoad` 返回 | 在 `beforeLoad` 中返回并通过 `context` 访问 |
| 缺少 `ClerkProvider` | 忘记在根组件中包裹 | 在 `__root.tsx` 的外壳组件中添加 `<ClerkProvider>` |

## 另请参阅

- `clerk-setup` - 初始 Clerk 安装
- `clerk-custom-ui` - 自定义流程与外观
- `clerk-orgs` - B2B 组织管理

## 文档

[TanStack React Start SDK](https://clerk.com/docs/tanstack-react-start/getting-started/quickstart)
