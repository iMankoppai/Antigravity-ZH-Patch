---
name: clerk-react-patterns
description: '适用于 Vite/CRA 的 @clerk/react SPA 身份验证模式——ClerkProvider 配置、useAuth/useUser/useClerk Hook、React Router 受保护路由、自定义登录流程。触发词：Vite Clerk setup、React Router auth、useAuth hook、protected route、custom sign-in form React。'
license: MIT
allowed-tools: WebFetch
metadata:
  author: clerk
  version: 1.0.0
---

# React SPA 模式

> 本技能涵盖面向 Vite/CRA 单页应用的 `@clerk/react`。对于 Next.js 请使用 `clerk-nextjs-patterns`，对于 TanStack Start 请使用 `clerk-tanstack-patterns`。

## 你需要什么？

| 任务 | 参考文件 |
| ---------------------------------- | -------------------------------- |
| `useAuth` / `useUser` / `useClerk` Hook | references/hooks.md              |
| 使用 React Router 实现受保护路由 | references/protected-routes.md   |
| 自定义登录 / 注册表单 | references/custom-flows.md       |
| React Router v6/v7 集成 | references/router-integration.md |

## 参考资料

| 参考文件 | 说明 |
| ---------------------------------- | -------------------------- |
| `references/hooks.md`              | `useAuth`、`isLoaded` 守卫 |
| `references/protected-routes.md`   | `ProtectedRoute` 模式 |
| `references/custom-flows.md`       | `useSignIn`、`useSignUp` 流程 |
| `references/router-integration.md` | React Router v6/v7 配置 |

## 配置

```
npm install @clerk/react
```

`.env`：

```
VITE_CLERK_PUBLISHABLE_KEY=pk_...
```

`src/main.tsx`：

```tsx
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { ClerkProvider } from '@clerk/react'
import App from './App.tsx'

const PUBLISHABLE_KEY = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ClerkProvider publishableKey={PUBLISHABLE_KEY}>
      <App />
    </ClerkProvider>
  </StrictMode>,
)
```

## 核心心智模型

`@clerk/react` 仅运行在客户端——没有服务端的 `auth()`。所有身份验证状态都来自 Hook。

- 在采信 `isSignedIn` 之前，`isLoaded` 必须为 `true`——始终先用 `isLoaded` 做守卫
- `useClerk()` 提供 `signOut`、`openSignIn`、`openUserProfile` 等方法
- 来自 `useAuth()` 的 `getToken()` 用于获取发起 API 调用所需的会话 JWT

## 最小模式

```tsx
import { useAuth } from '@clerk/react'

export function Dashboard() {
  const { isLoaded, isSignedIn, userId } = useAuth()

  if (!isLoaded) return <div>Loading...</div>
  if (!isSignedIn) return <div>Please sign in</div>

  return <div>Hello {userId}</div>
}
```

## 受保护路由（React Router v6/v7）

```tsx
import { Navigate, Outlet } from 'react-router-dom'
import { useAuth } from '@clerk/react'

export function ProtectedRoute() {
  const { isLoaded, isSignedIn } = useAuth()

  if (!isLoaded) return <div>Loading...</div>
  if (!isSignedIn) return <Navigate to="/sign-in" replace />

  return <Outlet />
}
```

```tsx
<Routes>
  <Route element={<ProtectedRoute />}>
    <Route path="/dashboard" element={<Dashboard />} />
    <Route path="/settings" element={<Settings />} />
  </Route>
  <Route path="/sign-in" element={<SignIn />} />
</Routes>
```

## 用于 API 调用的令牌

```tsx
import { useAuth } from '@clerk/react'

export function DataFetcher() {
  const { getToken } = useAuth()

  async function fetchData() {
    const token = await getToken()
    if (!token) return

    const res = await fetch('/api/data', {
      headers: { Authorization: `Bearer ${token}` },
    })
    return res.json()
  }

  return <button onClick={fetchData}>Load</button>
}
```

## 常见陷阱

| 现象 | 原因 | 修复方式 |
| --- | --- | --- |
| `isSignedIn` 为 `undefined` | `isLoaded` 仍为 `false` | 始终先检查 `isLoaded` |
| 缺少 `ClerkProvider` | Provider 未放在根部 | 在 `main.tsx` 中包裹 `<App>` |
| 环境变量为 undefined | Vite 前缀错误 | 使用 `VITE_CLERK_PUBLISHABLE_KEY`，并通过 `import.meta.env` 访问 |
| 令牌为 `null` | 用户未登录 | 对 `getToken()` 返回值进行空值检查 |
| 登录组件显示空白 | Provider 上未传入 `publishableKey` | 显式传入 `publishableKey` |

## 另请参阅

- `clerk-setup` - 初始 Clerk 安装
- `clerk-custom-ui` - 自定义流程与外观
- `clerk-orgs` - B2B 组织管理

## 文档

[React SDK](https://clerk.com/docs/react/getting-started/quickstart)
