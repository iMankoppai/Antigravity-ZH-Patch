---
name: clerk-react-router-patterns
description: '结合 Clerk 的 React Router v7/v8 模式——rootAuthLoader、在 Loader 中使用 getAuth、clerkMiddleware、受保护路由、SSR 用户数据、组织切换。触发词：react-router auth、rootAuthLoader、getAuth loader、react-router protected route、loader authentication、SSR auth react-router、useNavigate may be used only in the context of a Router。'
license: MIT
allowed-tools: WebFetch
metadata:
  author: clerk
  version: 1.1.1
---

# React Router 模式

SDK：`@clerk/react-router` v3.5+。支持 React Router v7.9+ 与 v8。

## 你需要什么？

| 任务 | 参考文件 |
| ------------------------------ | ------------------------------ |
| Loader 与 Action 中的身份验证 | references/loaders-actions.md  |
| 受保护路由与重定向 | references/protected-routes.md |
| SSR 用户数据与会话 | references/ssr-auth.md         |

## React Router v7 与 v8 对比

搭建脚手架前请先检查已安装的 `react-router` 主版本——配置存在差异：

|  | v7.9+ | v8+ |
| --- | --- | --- |
| 中间件 API | 可选开启：在 `react-router.config.ts` 中设置 `future: { v8_middleware: true }` | 默认始终开启——**不要**设置该标志（v8 已移除） |
| `ssr.noExternal` 规避方案（见下文） | 不需要 | **必需** |

## 最小配置

### 1. vite.config.ts（仅 v8 —— 必需）

React Router v8 带有 development/production 条件导出。在 `react-router dev` 中，Vite 会为 SSR 外部化 `@clerk/react-router`，导致 Node 解析出 react-router 的生产构建，而应用代码使用的是开发构建——产生两个模块实例和两个 Router 上下文。随后每次请求在 SSR 期间都会失败并报错：

```
Error: useNavigate() may be used only in the context of a <Router> component.
```

**`npm ls react-router` 显示只有一份副本——这并不能排除该问题。** 重复是由条件导出引起的，而不是重复安装。不要浪费时间排查重复安装；直接添加来自[上游 React Router Issue](https://github.com/remix-run/react-router/issues/15232) 的规避配置：

```ts
import { reactRouter } from '@react-router/dev/vite'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [reactRouter()],
  ssr: {
    noExternal: ['@clerk/react-router'],
  },
})
```

### 2. root.tsx

```tsx
import { Outlet } from 'react-router'
import { rootAuthLoader, clerkMiddleware } from '@clerk/react-router/server'
import { ClerkProvider } from '@clerk/react-router'
import type { Route } from './+types/root'

export const middleware: Route.MiddlewareFunction[] = [clerkMiddleware()]

export async function loader(args: Route.LoaderArgs) {
  return rootAuthLoader(args)
}

export default function App({ loaderData }: Route.ComponentProps) {
  return (
    <ClerkProvider loaderData={loaderData}>
      <Outlet />
    </ClerkProvider>
  )
}
```

`@clerk/react-router` 中没有 `ClerkApp` 高阶组件（那是 `@clerk/remix` 的 API）。请在默认导出中渲染 `<ClerkProvider loaderData={loaderData}>`，并传入根路由的 `loaderData`。

### 3. react-router.config.ts（仅 v7）

```ts
import type { Config } from '@react-router/dev/config'

export default {
  future: {
    v8_middleware: true,
  },
} satisfies Config
```

在 v8 上，请完全省略 `future` 配置块——该标志已不存在。

> **必需**：必须在 `root.tsx` 的 loader 中调用 `rootAuthLoader`。否则嵌套 loader 中的 `getAuth` 会抛出错误。

## 核心心智模型

React Router v7/v8 采用中间件 + loader 管线。Clerk 接入这两层：

- **中间件**（`clerkMiddleware()`） — 在每次请求上运行，将身份验证信息附加到上下文
- **`rootAuthLoader`** — 必须在 `root.tsx` 中调用，用于将 Clerk 状态传递给客户端
- **`getAuth(args)`** — 在任意 loader/action 内调用以获取当前用户

```
Request → clerkMiddleware() → rootAuthLoader → page loader → component
                 ↓                   ↓               ↓
           attaches auth      injects state     getAuth(args)
           to context         to response       reads context
```

## Loader 中的身份验证

```tsx
import { getAuth } from '@clerk/react-router/server'
import type { Route } from './+types/dashboard'

export async function loader(args: Route.LoaderArgs) {
  const { userId } = await getAuth(args)
  if (!userId) throw redirect('/sign-in')

  const data = await fetchUserData(userId)
  return { data }
}
```

## Action 中的身份验证

```tsx
import { getAuth } from '@clerk/react-router/server'

export async function action(args: Route.ActionArgs) {
  const { userId, orgId } = await getAuth(args)
  if (!userId) throw new Response('Unauthorized', { status: 401 })

  const formData = await args.request.formData()
  await saveData(userId, orgId, formData)
  return redirect('/dashboard')
}
```

## 客户端组件

```tsx
import { useAuth, useUser } from '@clerk/react-router'

export function Profile() {
  const { userId, isSignedIn } = useAuth()
  const { user } = useUser()
  if (!isSignedIn) return null
  return <p>{user?.firstName}</p>
}
```

## 组织切换

```tsx
import { OrganizationSwitcher } from '@clerk/react-router'

export function Nav() {
  return <OrganizationSwitcher afterSelectOrganizationUrl="/dashboard" />
}
```

```tsx
export async function loader(args: Route.LoaderArgs) {
  const { userId, orgId } = await getAuth(args)
  if (!userId) throw redirect('/sign-in')
  if (!orgId) throw redirect('/select-org')

  return { data: await fetchOrgData(orgId) }
}
```

## 常见陷阱

| 现象 | 原因 | 修复方式 |
| --- | --- | --- |
| 在开发模式 SSR 期间 `ClerkProvider` 抛出 `useNavigate() may be used only in the context of a <Router>`（v8） | Vite 开发模式 SSR 外部化了 `@clerk/react-router`，导致其加载 react-router 的生产构建而应用使用开发构建——产生两个 Router 上下文。`npm ls` 仅显示一份副本无法排除此问题。 | 在 `vite.config.ts` 中添加 `ssr: { noExternal: ['@clerk/react-router'] }`。**不要**降级到 v7 |
| 构建错误：`ClerkApp` is not exported | `@clerk/react-router` 中不存在 `ClerkApp` | 在 `root.tsx` 的默认导出中使用 `<ClerkProvider loaderData={loaderData}>` |
| `clerkMiddleware() not detected` | 缺少中间件（或在 v7 中缺少 `v8_middleware` future 标志） | 从根路由导出 `middleware = [clerkMiddleware()]`；在 v7 中同时设置 `future: { v8_middleware: true }` |
| 未知 future 标志报错/警告（v8） | 升级后在 `react-router.config.ts` 中遗留了 `v8_middleware` 标志 | 删除 `future.v8_middleware` 项——中间件在 v8 中始终启用 |
| `getAuth` 返回空的 `userId` | 未调用 `rootAuthLoader` | 在 `root.tsx` 的 loader 中调用 `rootAuthLoader(args)` |
| 无限重定向循环 | 重定向目标本身也被保护 | 将 `/sign-in` 排除在保护校验之外 |
| Action 中 `redirect` 不生效 | 使用了 `Response` 而不是 `throw redirect()` | 使用来自 `react-router` 的 `throw redirect('/path')` |

## 导入映射表

| 内容 | 导入来源 |
| ---------------------- | ---------------------------- |
| `getAuth`              | `@clerk/react-router/server` |
| `rootAuthLoader`       | `@clerk/react-router/server` |
| `clerkMiddleware`      | `@clerk/react-router/server` |
| `ClerkProvider`        | `@clerk/react-router`        |
| `useAuth`、`useUser`   | `@clerk/react-router`        |
| `OrganizationSwitcher` | `@clerk/react-router`        |

## 另请参阅

- `clerk-setup` - 初始 Clerk 安装
- `clerk-custom-ui` - 自定义流程与外观
- `clerk-orgs` - B2B 组织管理

## 文档

[React Router SDK](https://clerk.com/docs/react-router/getting-started/quickstart)
