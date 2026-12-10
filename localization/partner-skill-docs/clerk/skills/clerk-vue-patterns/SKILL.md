---
name: clerk-vue-patterns
description: '结合 Clerk 的 Vue 3 模式——组合式函数（useAuth、useUser、useClerk、useOrganization）、Vue Router 路由守卫、Pinia 身份验证状态库集成。触发词：vue clerk、useAuth vue、clerk composables、vue router clerk guard、pinia auth clerk。Nuxt 项目请改用 clerk-nuxt-patterns。'
license: MIT
allowed-tools: WebFetch
metadata:
  author: clerk
  version: 1.0.0
---

# Vue 模式

SDK：`@clerk/vue` v2+（Vue 3）。Nuxt 项目请改用 `clerk-nuxt-patterns`。

## 你需要什么？

| 任务 | 参考文件 |
| ---------------------------------------------- | ------------------------------- |
| 组合式函数：`useAuth`、`useUser`、`useOrganization` | references/composables.md       |
| Vue Router 导航守卫 | references/vue-router-guards.md |
| 带身份验证状态的 Pinia Store | references/pinia-integration.md |

## 核心心智模型

Vue 使用来自 `@clerk/vue` 的组合式函数：

- **`useAuth()`** — 响应式的 `isSignedIn`、`userId`、`signOut`
- **`useUser()`** — 响应式的 `user` 对象
- **`useClerk()`** — 完整的 Clerk 实例，用于高级操作
- **`useOrganization()`** — 响应式的 `organization`、`membership`

## 配置

### Vue（纯 Vue 项目）

```ts
// main.ts
import { clerkPlugin } from '@clerk/vue'
import { createApp } from 'vue'
import App from './App.vue'

const app = createApp(App)
app.use(clerkPlugin, {
  publishableKey: import.meta.env.VITE_CLERK_PUBLISHABLE_KEY,
})
app.mount('#app')
```

## 组合式函数用法

```vue
<script setup lang="ts">
import { useAuth, useUser } from '@clerk/vue'

const { isSignedIn, userId, signOut } = useAuth()
const { user } = useUser()
</script>

<template>
  <div v-if="isSignedIn">
    <p>Hello {{ user?.firstName }}</p>
    <button @click="signOut()">Sign Out</button>
  </div>
  <SignInButton v-else />
</template>
```

## 组织切换

```vue
<script setup lang="ts">
import { useOrganizationList } from '@clerk/vue'

const { userMemberships, setActive } = useOrganizationList()
</script>

<template>
  <button
    v-for="mem in userMemberships.data ?? []"
    :key="mem.organization.id"
    @click="setActive({ organization: mem.organization.id })"
  >
    {{ mem.organization.name }}
  </button>
</template>
```

## 常见陷阱

| 现象 | 原因 | 修复方式 |
| --- | --- | --- |
| 组合式函数返回 `undefined` | 不在 `ClerkProvider` 组件树内 | 确保已调用 `app.use(clerkPlugin, { publishableKey })` |
| `userId` 是响应式的但未更新 | 解构破坏了响应性 | 使用 `const { userId } = useAuth()`（toRefs 风格组合式函数，保持响应式） |

## 导入映射表

| 内容 | 导入来源 |
| ------------ | ------------ |
| 组合式函数 | `@clerk/vue` |
| 插件配置 | `@clerk/vue` |
| 组件 | `@clerk/vue` |

## 另请参阅

- `clerk-setup` - 初始 Clerk 安装
- `clerk-custom-ui` - 自定义流程与外观
- `clerk-orgs` - B2B 组织管理

## 文档

- [Vue SDK](https://clerk.com/docs/vue/getting-started/quickstart)
