---
name: clerk-nuxt-patterns
description: '使用 @clerk/nuxt 的 Nuxt 3 身份验证模式——中间件、组合式函数（Composables）、服务端 API 路由、SSR。触发词：Nuxt auth、useAuth composable、clerkMiddleware Nuxt、server API Clerk、Nuxt route protection。'
license: MIT
allowed-tools: WebFetch
metadata:
  author: clerk
  version: 1.0.0
---

# Nuxt 模式

## 你需要什么？

| 任务 | 参考文件 |
| --------------------------------- | ------------------------------- |
| 使用中间件保护路由 | references/nuxt-middleware.md   |
| 服务端 API 路由（Nitro）中的身份验证 | references/server-api-routes.md |
| 在组件中使用 `useAuth` / `useUser` | references/composables.md       |
| SSR 安全的身份验证模式 | references/ssr-auth.md          |

## 参考资料

| 参考文件 | 说明 |
| --------------------------------- | ----------------------------------- |
| `references/nuxt-middleware.md`   | 路由保护、`clerkMiddleware()` |
| `references/server-api-routes.md` | Nitro 服务端路由身份验证 |
| `references/composables.md`       | `useAuth`、`useUser`、`useClerk` |
| `references/ssr-auth.md`          | SSR 水合、服务端与客户端差异 |

## 配置

```
npm install @clerk/nuxt
```

`.env`：

```
NUXT_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_...
NUXT_CLERK_SECRET_KEY=sk_...
```

`nuxt.config.ts`：

```typescript
export default defineNuxtConfig({
  modules: ['@clerk/nuxt'],
})
```

仅需这一行即可自动配置中间件、插件和组件自动导入。

## 核心心智模型

`@clerk/nuxt` 会自动导入所有 Clerk 组件和组合式函数——在 `<script setup>` 中无需显式导入。

- **组合式函数（Composables）**（`useAuth`、`useUser`） — 客户端响应式，在 `<script setup>` 内使用
- **服务端路由**（`clerkClient`） — Nitro 服务端路由，通过 `event.context.auth` 访问
- **中间件**（`clerkMiddleware`） — 自动注册，使用 `auth().protect()` 锁定路由

## 最小模式

```vue
<!-- pages/dashboard.vue -->
<script setup lang="ts">
definePageMeta({ middleware: 'auth' })
const { userId } = useAuth()
</script>

<template>
  <Show when="signed-in">
    <p>Hello {{ userId }}</p>
  </Show>
</template>
```

> `definePageMeta({ middleware: 'auth' })` 使用 `@clerk/nuxt` 内置的身份验证中间件。

## 常见陷阱

| 现象 | 原因 | 修复方式 |
| --- | --- | --- |
| 组合式函数在服务端返回 `undefined` | `useAuth` 仅在客户端可用 | 在服务端路由中使用 `event.context.auth` |
| 路由未受保护 | 缺少 `middleware: 'auth'` 元数据 | 添加 `definePageMeta({ middleware: 'auth' })` |
| `clerkClient` 不可用 | 导入路径错误 | 从 `@clerk/nuxt/server` 导入 |
| 水合不匹配（Hydration mismatch） | 在组件挂载前渲染了身份验证状态 | 包裹在 `<ClientOnly>` 中或先检查 `isLoaded` |
| 环境变量未被读取 | 前缀错误 | Nuxt 要求公开变量用 `NUXT_PUBLIC_`，服务端变量用 `NUXT_` |

## 组织感知模式

```vue
<script setup lang="ts">
const { orgId, orgRole } = useAuth()
</script>

<template>
  <div v-if="orgId">
    <p>Org: {{ orgId }}</p>
    <p v-if="orgRole === 'org:admin'">Admin panel</p>
  </div>
  <div v-else>
    <OrganizationSwitcher />
  </div>
</template>
```

## 另请参阅

- `clerk-setup` - 初始 Clerk 安装
- `clerk-custom-ui` - 自定义流程与外观
- `clerk-orgs` - B2B 组织管理

## 文档

[Nuxt SDK](https://clerk.com/docs/nuxt/getting-started/quickstart)
