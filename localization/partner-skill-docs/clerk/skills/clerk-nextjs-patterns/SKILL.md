---
name: clerk-nextjs-patterns
description: 高级 Next.js 模式——结合 Clerk 使用中间件、Server Actions 与缓存。
license: MIT
allowed-tools: WebFetch
compatibility: Requires NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY and CLERK_SECRET_KEY. For manual JWT verification (standalone API servers without Clerk middleware), additionally requires CLERK_JWT_KEY or CLERK_PEM_PUBLIC_KEY.
metadata:
  author: clerk
  version: 2.2.0
---

# Next.js 模式

> **版本**：检查 `package.json` 中的 SDK 版本——版本对照表参见 `clerk` 技能。Core 2 差异在行内以 `> **Core 2 ONLY (skip if current SDK):**` 提示标注。

基础安装与配置请参见 `clerk-setup` 技能。

> **路由保护：** 在每个页面、Route Handler 和 Server Function 中调用 `await auth.protect()`。保持 `clerkMiddleware()` 为裸调用。`createRouteMatcher` 已在 `@clerk/nextjs` 7 中弃用，并将在下一个主版本中移除，请勿再新增。如果项目已经在使用它，保持其正常工作并引导用户查阅[迁移指南](https://clerk.com/docs/guides/development/upgrading/upgrade-guides/migrate-from-create-route-matcher)。

## 你需要什么？

| 任务 | 参考文件 |
| --- | --- |
| 服务端与客户端身份验证（`auth()` vs Hook） | references/server-vs-client.md |
| 保护路由（在每个页面、处理器和 Server Function 中校验） | references/middleware-strategies.md |
| 保护 Server Actions | references/server-actions.md |
| API 路由身份验证（401 vs 403） | references/api-routes.md |
| 缓存身份验证数据（用户级作用域缓存） | references/caching-auth.md |
| 修复 Cache Components 下的 `next build` 错误 | [Cache Components](#cache-components) |

## 参考资料

| 参考文件 | 说明 |
| --- | --- |
| `references/server-vs-client.md` | `await auth()` 与 Hook 对比 |
| `references/middleware-strategies.md` | 在各资源中调用 `auth.protect()`，在 `proxy.ts`（Next.js <=15 为 `middleware.ts`）中保持裸 `clerkMiddleware()` |
| `references/server-actions.md` | 保护变更操作（Mutations） |
| `references/api-routes.md` | 401 与 403 区分 |
| `references/caching-auth.md` | 使用 `'use cache'` 实现用户级作用域缓存 |

## 核心心智模型

服务端 vs 客户端 = 不同的身份验证 API：

- **服务端**：来自 `@clerk/nextjs/server` 的 `await auth()`（异步！）
- **客户端**：来自 `@clerk/nextjs` 的 `useAuth()` Hook（同步）

切勿混用。Server Components 使用服务端导入，Client Components 使用 Hook。

`auth()` 返回的核心属性：

- `isAuthenticated` — 布尔值，取代过去的 `!!userId` 写法
- `sessionStatus` — `'active'` | `'pending'`，用于检测未完成的会话任务
- `userId`、`orgId`、`orgSlug`、`has()`、`protect()` — 保持不变

> **Core 2 ONLY (skip if current SDK):** `isAuthenticated` 和 `sessionStatus` 不可用，请改为检查 `!!userId`。

## 最小模式

```tsx
// Server Component
import { auth } from '@clerk/nextjs/server'
import { Suspense } from 'react'

async function Greeting() {
  const { isAuthenticated, userId } = await auth() // MUST await!
  if (!isAuthenticated) return <p>Not signed in</p>
  return <p>Hello {userId}</p>
}

export default function Page() {
  return (
    <Suspense>
      <Greeting />
    </Suspense>
  )
}
```

`auth()` 会读取请求数据，因此应在包裹于 `<Suspense>` 内的异步子组件中运行，而不是直接在页面组件本身调用。参见 [Cache Components](#cache-components)。

> **Core 2 ONLY (skip if current SDK):** `isAuthenticated` 不可用，请改用 `if (!userId)`。

### 使用 `<Show>` 进行条件渲染

`<Show>` 会根据身份验证状态渲染其子元素，通过单一组件同时覆盖身份认证校验与授权校验（功能、套餐、角色、权限）。在 Server Component 中，它会在服务端从请求读取会话，因此需要用 `<Suspense>` 包裹；在 Client Component 中，它读取客户端身份验证状态，无需 `<Suspense>` 边界。

**身份认证校验：**

```tsx
import { Show } from '@clerk/nextjs'
import { Suspense } from 'react'

export function AuthenticatedDashboard() {
  return (
    <Suspense>
      <Show when="signed-in" fallback={<p>Please sign in</p>}>
        <Dashboard />
      </Show>
    </Suspense>
  )
}
```

**授权校验（B2B）**（在 Server Component 中渲染时同样包裹在 `<Suspense>` 中）：

```tsx
// Feature-based (preferred — features can move between plans without redeploy)
<Show when={{ feature: 'analytics' }} fallback={<UpgradePrompt />}>
  <AnalyticsDashboard />
</Show>

// Permission-based (preferred over role-based for granular access)
<Show when={{ permission: 'org:invoices:create' }}>
  <NewInvoiceButton />
</Show>

// Plan-based (tier-level gating)
<Show when={{ plan: 'pro' }}>
  <ProFeatures />
</Show>

// Role-based (use sparingly — prefer permission)
<Show when={{ role: 'org:admin' }}>
  <AdminPanel />
</Show>
```

**用于复杂逻辑的回调函数：**

```tsx
<Show when={(has) => has({ role: 'org:admin' }) || has({ role: 'org:billing_manager' })}>
  <BillingActions />
</Show>
```

> **Core 2 ONLY (skip if current SDK):** `<Show>` 不存在。身份认证请使用 `<SignedIn>` 和 `<SignedOut>`；授权（角色/权限）请使用 `<Protect>` 并传入相同属性名（`role`、`permission`、`condition`）。基于功能和套餐的变体需要 Core 3。完整迁移对照表参见 `clerk-custom-ui` 技能中的 `core-3/show-component.md`。

## Cache Components

新建的 Next.js 应用会在 `next.config` 中启用 `cacheComponents: true`（自 Next.js 16.4 起为 `create-next-app` 默认设置）。开启后，如果在 `<Suspense>` 边界之外读取请求数据，`next build` 会失败并报错：`Next.js encountered uncached or runtime data during prerendering`。参见 Clerk 渲染模式指南中的 [Cache Components](https://clerk.com/docs/guides/development/rendering-modes#cache-components)。

- 将在 Server Component 中渲染的 `<Show>`，以及任何调用 `auth()` 或 `currentUser()` 的 Server Component 包裹在 `<Suspense>` 中，且尽量贴近依赖身份验证的 UI。将 `<ClerkProvider>` 和静态布局保持在边界之外，以便 Next.js 对其进行预渲染。
- 在布局页眉中，在 `<header>` 内放一个 `<Suspense>` 同时包裹 `signed-out` 和 `signed-in` 两个 `<Show>` 块。
- 调用 `auth()` 或 `currentUser()` 来渲染数据的页面：将读取逻辑移入 `<Suspense>` 内的异步子组件中，让默认导出的页面组件保持同步。
- 使用 `auth.protect()`、`redirectToSignIn()` 或 `redirect()` 保护整个页面渲染的页面：保持页面不变，在同级添加一个 `loading.tsx`。参见 [Read auth data inside Suspense](https://clerk.com/docs/guides/development/rendering-modes#read-auth-data-inside-suspense)。
- 将 catch-all 路由下的 `<SignIn />`、`<SignUp />`、`<UserProfile />` 和 `<OrganizationProfile />` 页面包裹在 `<Suspense>` 中。即使在 Client Component 中，它们也会通过 `usePathname()` 读取 URL。参见 [Prebuilt components on catch-all routes](https://clerk.com/docs/guides/development/rendering-modes#prebuilt-components-on-catch-all-routes)。
- 绝不要在 `'use cache'` 内部调用 `auth()`。应在外部读取 ID 后作为参数传入。参见 `references/caching-auth.md` 和 [Cache data per user with `'use cache'`](https://clerk.com/docs/guides/development/rendering-modes#cache-data-per-user-with-use-cache)。

使用 `next build --debug-prerender` 可列出所有失败的路由。普通 `next build` 在遇到第一个错误时就会停止。

## 常见陷阱

| 现象 | 原因 | 修复方式 |
| --- | --- | --- |
| Server Component 中 `userId` 为 `undefined` | 漏掉 `await` | 使用 `await auth()` 而非 `auth()` |
| API 路由身份验证不生效 | 缺少 matcher 配置 | 在 `proxy.ts`（Next.js <=15 为 `middleware.ts`）中添加 `'/api(.*)'` 和 `'/trpc(.*)'` |
| `next build` 报 "uncached or runtime data during prerendering" | `auth()`、`currentUser()` 或服务端 `<Show>` 位于 `<Suspense>` 之外 | 用 `<Suspense>` 包裹依赖身份验证的 UI（参见 [Cache Components](#cache-components)） |
| 缓存返回了其他用户的数据 | `userId` 未纳入缓存键 | 将 `userId` 作为参数传入 `'use cache'` 函数 |
| 变更操作绕过了身份验证 | 未受保护的 Server Action | 在 Action 开头校验 `auth()` |
| 未登录访问受保护页面返回 200 而非 307 | 重定向发生在流式输出开始之后（例如存在 `loading.tsx`） | 确认响应体已重定向到登录页且未泄露受保护数据，保持页面内的校验即可 |
| HTTP 错误码错误 | 混淆了 401/403 | 401 = 未登录，403 = 无权限 |

## 会话令牌与自定义 JWT

### 用于外部 API 的 getToken()

使用在 Clerk 控制台定义的 JWT 模板，向第三方服务（Hasura、Supabase 等）传递自定义 JWT。

**服务端（Server Component 或 Route Handler）**：

```tsx
import { auth } from '@clerk/nextjs/server'

export async function ExternalData() {
  const { getToken } = await auth()
  const token = await getToken({ template: 'hasura' })
  if (!token) return <p>Not authenticated</p>

  const res = await fetch('https://api.example.com/graphql', {
    headers: { Authorization: `Bearer ${token}` },
  })
  const data = await res.json()
  return <pre>{JSON.stringify(data)}</pre>
}
```

请在 `<Suspense>` 内渲染 `<ExternalData />`。

**客户端（Client Component）**：

```typescript
'use client'
import { useAuth } from '@clerk/nextjs'

export function DataFetcher() {
  const { getToken } = useAuth()

  async function fetchData() {
    const token = await getToken({ template: 'supabase' })
    if (!token) return

    const res = await fetch('https://api.example.com/data', {
      headers: { Authorization: `Bearer ${token}` },
    })
    return res.json()
  }

  return <button onClick={fetchData}>Fetch</button>
}
```

当用户未认证时，`getToken()` 返回 `null`——使用前务必进行空值检查。

### 使用 useSession() 获取会话数据

在客户端组件中访问会话元数据：

```typescript
'use client'
import { useSession } from '@clerk/nextjs'

export function SessionInfo() {
  const { session } = useSession()
  if (!session) return null

  return (
    <p>
      Session {session.id} — last active: {session.lastActiveAt.toISOString()}
    </p>
  )
}
```

### 手动 JWT 校验（无 Clerk 中间件）

适用于从 `Authorization` 请求头或同源 `__session` Cookie 接收 Clerk 会话令牌的独立 API 服务器。

**使用 `@clerk/backend` 的 `verifyToken`**（推荐）：

```typescript
import { verifyToken } from '@clerk/backend'

const token = req.headers.authorization?.replace('Bearer ', '')
if (!token) return res.status(401).json({ error: 'No token' })

try {
  const claims = await verifyToken(token, {
    jwtKey: process.env.CLERK_JWT_KEY,
  })
  // claims.sub = userId
} catch {
  return res.status(401).json({ error: 'Invalid token' })
}
```

**使用 `jsonwebtoken`**（当无法使用 `@clerk/backend` 时）：

```typescript
import jwt from 'jsonwebtoken'

const publicKey = process.env.CLERK_PEM_PUBLIC_KEY!.replace(/\\n/g, '\n')
const token = req.headers.authorization?.replace('Bearer ', '')
if (!token) return res.status(401).json({ error: 'No token' })

try {
  const claims = jwt.verify(token, publicKey, { algorithms: ['RS256'] }) as jwt.JwtPayload
  // Manually check exp and nbf (jsonwebtoken does this automatically, but verify azp if needed)
  // claims.sub = userId
} catch {
  return res.status(401).json({ error: 'Invalid or expired token' })
}
```

令牌来源：

- **同源请求**：`__session` Cookie（由 Clerk 自动设置）
- **跨域 / 移动端 / API 间调用**：`Authorization: Bearer <token>` 请求头

> **关键**：始终校验 `exp` 和 `nbf` 声明。`@clerk/backend` 的 `verifyToken` 会自动处理；如果直接使用 `jsonwebtoken`，请保持 `ignoreExpiration: false`（默认值）并确保 `clockTolerance` 尽可能小。

## 另请参阅

- `clerk-setup` - 初始 Clerk 安装
- `clerk-orgs` - B2B 模式（激活组织、角色/权限控制）
- `clerk-billing` - 使用 `has()` 实现套餐与功能权益控制
- `clerk-webhooks` - 将用户/组织事件同步到你的数据库
- `clerk-custom-ui` - 内置组件的主题与自定义

## 文档

[Next.js SDK](https://clerk.com/docs/reference/nextjs/overview)
