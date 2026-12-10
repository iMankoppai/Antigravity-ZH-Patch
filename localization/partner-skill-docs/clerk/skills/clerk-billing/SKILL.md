---
name: clerk-billing
description: 用于订阅管理的 Clerk Billing——渲染 Clerk 的 PricingTable 和应用内结账抽屉、配置订阅套餐、面向 B2B 的按席位上限套餐、使用 has() 进行功能权益控制以及计费 Webhook。适用于 SaaS 商业化变现、套餐权限控制、结账流程、试用、开票和订阅生命周期管理。
allowed-tools: WebFetch
license: MIT
compatibility: Requires NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY, CLERK_SECRET_KEY, and CLERK_WEBHOOK_SIGNING_SECRET. Billing must be enabled in Clerk Dashboard → Billing. Development instances can use the shared Clerk development gateway; production instances require a Stripe account for payment processing.
metadata:
  author: clerk
  version: 1.1.0
---

# 计费（Billing）

> **停下来，先满足前置条件。** 必须先启用计费（Billing），然后才能使用 `<PricingTable />`、`<CheckoutButton />`、`has({ plan })` 或 `has({ feature })`。有两种方式：（1）[Dashboard → Billing → Settings](https://dashboard.clerk.com/last-active?path=billing/settings)，或（2）`clerk enable billing`（参见下文的“代理优先：以编程方式配置计费”）。启用后会自动创建默认的 `free_user` / `free_org` 套餐。开发实例可以使用共享的 Clerk 开发网关（无需 Stripe 账号）；生产环境需要一个 Stripe 账号，仅用于支付处理。
>
> **注意**：计费 API 仍处于实验阶段。请锁定你的 `@clerk/nextjs` 和 `clerk-js` 包版本。受支持的版本对照表请参见 `clerk` 技能。

## 快速开始

1. **启用计费（Billing）**，通过 [Dashboard → Billing → Settings](https://dashboard.clerk.com/last-active?path=billing/settings) 或 `clerk enable billing`（参见“代理优先”章节）。跳过此步骤会在开发环境中抛出 `cannot_render_billing_disabled`，在生产环境中渲染为空。
2. **在对应的标签页中创建套餐**，前往 [Dashboard → Billing → Plans](https://dashboard.clerk.com/last-active?path=billing/plans)。共有两个标签页，Slug 按标签页隔离，创建后不可迁移：
   - **User Plans** → `<PricingTable />`（默认 `for="user"`）
   - **Organization Plans** → `<PricingTable for="organization" />`

   建错标签页是导致 `<PricingTable />` 渲染为空的首要原因。套餐保存在 Clerk 中，不会同步到 Stripe。

3. **在套餐内添加功能（Features）**，在 Dashboard → Billing → Plans 中打开对应套餐，使用其 Features 区域。功能是按套餐作用域管理的，而非全局。相同的 Slug 可以附加到多个套餐上；只要当前激活的套餐包含该 Slug，`has({ feature: 'export' })` 就会匹配。
4. **渲染 `<PricingTable />`**（对于 B2B 场景传入 `for="organization"`）。
5. **控制访问权限**，使用来自 `auth()` 的 `has({ plan })` 或 `has({ feature })`。
6. **处理计费 Webhook**，用于管理订阅生命周期。

## Dashboard 快捷入口

| 操作 | URL |
| --- | --- |
| 启用计费（Billing） | `https://dashboard.clerk.com/last-active?path=billing/settings` |
| 创建 / 编辑套餐 | `https://dashboard.clerk.com/last-active?path=billing/plans` |
| 成员资格模式（B2C + B2B 共存） | `https://dashboard.clerk.com/last-active?path=organizations-settings` |
| 编辑功能（Features） | Plans → 点击某个套餐 → Features 区域（无直接 URL） |

## 代理优先：以编程方式配置计费

完整的计费配置（启用开关、套餐、功能、套餐-功能关联）均可通过 PLAPI 编辑，无需操作 Dashboard。非常适合代理初始化套餐、跨实例复制配置或对计费结构进行版本控制。

前置条件：项目已关联到 Clerk 应用（`clerk auth login` + `clerk link`，参见 `clerk-cli`）。计费仅支持已认领的账号应用——与组织不同，无法在未认领（unclaimed）的应用上启用；请先认领该应用。

### 通过 CLI 启用计费

```bash
clerk enable billing                # both targets (default, auto-creates free_user + free_org plans)
clerk enable billing --for org      # org only
clerk enable billing --for user     # user only
```

### 拉取当前计费配置

```bash
clerk config pull --keys billing > billing.json
```

该命令会将已关联实例的当前计费配置（开关 + 套餐 + 功能）写入 `billing.json`。

### 编辑并应用

编辑 `billing.json` 以添加/删除套餐或功能，然后预览差异并应用：

```bash
clerk config patch --file billing.json --dry-run
clerk config patch --file billing.json
```

传入 `--instance prod` 可将目标切换为生产实例而非开发实例。

### 原始 PATCH 请求（完全控制）

如需无需配置文件即可一次性更新套餐/功能：

```bash
clerk api --platform PATCH /v1/platform/applications/<app_id>/instances/<ins_id>/config \
  -d '{"billing":{"plans":[{"slug":"pro","name":"Pro","amount":2000,"currency":"usd","payer_type":"user","is_recurring":true}],"features":[{"slug":"export","name":"Export"}]}}'
```

### 说明

- 以上操作处理的是**计费配置**（开关 + 套餐 + 功能目录）。**订阅生命周期**（用户选择套餐、结账、续订、取消）仍通过 `<PricingTable />` + 计费 Webhook 流转，生命周期事件详情参见 `clerk-webhooks` 技能。
- 通过 PLAPI 计费配置处理器完全支持顶层 `features` 映射操作以及套餐-功能关联（同步）。

## 你需要什么？

| 任务 | 参考文件 |
| --- | --- |
| `<PricingTable />` 属性、`<CheckoutButton />`、`<Show>` 计费模式 | references/billing-components.md |
| B2C 模式（个人用户订阅、`Membership optional` 前置条件） | references/b2c-patterns.md |
| B2B 模式（组织订阅、席位上限套餐、仅管理员可见的计费 UI） | references/b2b-patterns.md |
| Webhook 事件目录、负载结构、处理器模板 | references/billing-webhooks.md |

## 参考资料

| 参考文件 | 说明 |
| --- | --- |
| `references/billing-components.md` | `<PricingTable />` 与订阅 UI |
| `references/b2c-patterns.md` | B2C 订阅计费模式 |
| `references/b2b-patterns.md` | 包含组织订阅与席位上限套餐的 B2B 计费 |
| `references/billing-webhooks.md` | 订阅生命周期事件处理 |

## 官方文档

- [Billing overview](https://clerk.com/docs/guides/billing/overview)
- [B2B SaaS billing](https://clerk.com/docs/guides/billing/for-b2b)
- [B2C SaaS billing](https://clerk.com/docs/guides/billing/for-b2c)
- [Billing webhooks](https://clerk.com/docs/guides/development/webhooks/billing)

## 功能（Features）vs 套餐（Plans）：何时选用哪一种

**在控制具体能力访问权限时使用 `has({ feature: 'slug' })`**，例如导出、数据分析、API 访问、审计日志。

**在控制套餐层级访问权限时使用 `has({ plan: 'slug' })`**，例如展示 Pro 控制台、检查组织订阅等级、重定向免费用户。

| 场景 | 正确校验方式 |
| ---------------------------------- | ------------------------------- |
| 控制“导出 CSV”按钮权限 | `has({ feature: 'export' })`    |
| 控制“数据分析”板块权限 | `has({ feature: 'analytics' })` |
| 控制整个 `/dashboard/pro` 页面权限 | `has({ plan: 'pro' })`          |
| 检查组织是否拥有团队订阅 | `has({ plan: 'org:team' })`     |
| 控制 SSO 配置权限 | `has({ feature: 'sso' })`       |

当用户提出“限制导出功能”或“限制数据分析功能”时，始终使用 `has({ feature })`。仅当限制对象是套餐层级本身而非其中某项具体能力时，才使用 `has({ plan })`。

## 核心模式

启用 Cache Components（`cacheComponents: true`，即 `create-next-app` 默认设置）时，在 `<Suspense>` 之外读取请求数据会导致 `next build` 失败。渲染数据时，请将异步的 `auth()` 子组件包裹在 `<Suspense>` 中；当 `auth()` 通过 `redirect()` 拦截页面时，请在同级添加 `loading.tsx`。参见 `clerk-nextjs-patterns` 和 [Read auth data inside Suspense](https://clerk.com/docs/guides/development/rendering-modes#read-auth-data-inside-suspense)。

### 1. 渲染定价表

使用单个组件向用户展示可用套餐：

```tsx
import { PricingTable } from '@clerk/nextjs'

export default function PricingPage() {
  return (
    <main>
      <h1>Choose a plan</h1>
      <PricingTable />
    </main>
  )
}
```

`<PricingTable />` 会自动渲染在 Clerk Dashboard 中配置的所有套餐。选择套餐后会打开 Clerk 的应用内结账抽屉。基础用法无需传入任何 props。对于 B2B 场景，传入 `for="organization"` 即可渲染组织级套餐而非用户级套餐。

### 2. 校验功能权益（服务端）

按单个功能控制权限，这是针对具体能力的首选做法：

```tsx
import { auth } from '@clerk/nextjs/server'
import { Suspense } from 'react'

async function Analytics() {
  const { has } = await auth()

  const canViewAnalytics = has({ feature: 'analytics' })
  const canExport = has({ feature: 'export' })

  return (
    <div>
      {canViewAnalytics && <AnalyticsChart />}
      {canExport && <ExportButton />}
    </div>
  )
}

export default function AnalyticsPage() {
  return (
    <Suspense>
      <Analytics />
    </Suspense>
  )
}
```

功能在 Clerk Dashboard → Billing → Features 中配置并分配给套餐。控制细粒度能力时应使用 `has({ feature })` 而不是 `has({ plan })`——校验功能本身，而不是套餐。

### 3. 校验功能权益（客户端）

在客户端使用 `useAuth()` 进行功能权限控制。建议结合服务端校验以实现完整防护：

```tsx
'use client'
import { useAuth } from '@clerk/nextjs'

export function FeatureGatedUI() {
  const { has, isLoaded } = useAuth()
  if (!isLoaded) return null

  const canExport = has?.({ feature: 'export' })
  const canAnalytics = has?.({ feature: 'analytics' })

  return (
    <div>
      {canAnalytics && <AnalyticsSection />}
      {canExport ? <ExportButton /> : <UpgradeToExport />}
    </div>
  )
}
```

Server Components 使用 `auth()`，Client Components 使用 `useAuth()`。两者均支持 `has({ feature })` 和 `has({ plan })`。

### 4. 在服务端校验订阅套餐

按订阅套餐控制访问权限（用于层级门控，而非单项功能）：

```typescript
// app/pro/page.tsx
import { auth } from '@clerk/nextjs/server'
import { redirect } from 'next/navigation'

export default async function ProDashboard() {
	const { has } = await auth()

	if (!has({ plan: 'pro' })) {
		redirect('/pricing')
	}

	return <ProFeatures />
}
```

在同级目录中添加 `app/pro/loading.tsx`，例如 `export default function Loading() { return <p>Loading...</p> }`。

### 5. 客户端套餐校验

在客户端组件中使用 `useAuth()` Hook：

```tsx
'use client'
import { useAuth } from '@clerk/nextjs'

export function UpgradePrompt() {
  const { has } = useAuth()

  if (has?.({ plan: 'pro' })) {
    return null
  }

  return (
    <div>
      <p>Upgrade to Pro to access this feature</p>
      <a href="/pricing">View plans</a>
    </div>
  )
}
```

### 6. 基于组织的 B2B 按席位计费

组织套餐可以设置**席位上限（seat limit）**（成员数量上限），Clerk 会在邀请成员时强制执行该限制。在组织侧套餐校验中使用 `org:` Slug 前缀（例如 `has({ plan: 'org:team' })`），以保持权限控制清晰无歧义。使用 `<PricingTable for="organization" />` 渲染 B2B 定价页，并使用 `<OrganizationProfile />` 展示组织账户计费 UI。

关于分级套餐命名、席位上限不变量、仅管理员计费以及 Webhook 处理器，请参见 `references/b2b-patterns.md`。

### 7. 展示订阅状态

使用 `has({ plan })` 检查特定套餐，或在客户端组件中使用 `useSubscription()` 获取完整订阅详情。请勿直接从 `sessionClaims` 读取套餐信息，这不是受支持的用法。

服务端组件——检查特定套餐：

```tsx
import { auth } from '@clerk/nextjs/server'
import { Suspense } from 'react'

async function CurrentPlan() {
  const { has } = await auth()

  const currentPlan = has({ plan: 'pro' }) ? 'pro' : has({ plan: 'starter' }) ? 'starter' : 'free'

  return (
    <div>
      <h2>Current Plan</h2>
      <p>You are on the {currentPlan} plan</p>
      {currentPlan === 'free' && <a href="/pricing">Upgrade</a>}
    </div>
  )
}

export default function AccountPage() {
  return (
    <Suspense>
      <CurrentPlan />
    </Suspense>
  )
}
```

客户端组件——通过 `useSubscription()` 获取完整订阅详情：

```tsx
'use client'
import { useSubscription } from '@clerk/nextjs/experimental'

export function SubscriptionDetails() {
  const { data: subscription, isLoading } = useSubscription()
  if (isLoading) return null
  if (!subscription) return <a href="/pricing">Choose a plan</a>

  return (
    <div>
      <p>Status: {subscription.status}</p>
      {subscription.nextPayment && (
        <p>Next payment: {subscription.nextPayment.date.toLocaleDateString()}</p>
      )}
    </div>
  )
}
```

> `useSubscription()` 仅用于界面展示。对于授权校验（限制内容或路由访问），始终使用 `has({ plan })` 或 `has({ feature })`。

### 8. 按套餐保护 API 路由

使用 `auth()` 保护 API 路由：

```typescript
import { auth } from '@clerk/nextjs/server'
import { NextResponse } from 'next/server'

export async function GET() {
  const { has } = await auth()

  if (!has({ plan: 'pro' })) {
    return NextResponse.json({ error: 'Pro plan required' }, { status: 403 })
  }

  return NextResponse.json({ data: 'premium data' })
}
```

### 9. 处理计费 Webhook

> **Clerk 事件名称与 Stripe 事件名称不同。** 在 `evt.type` 判断中请使用 Clerk 的点分命名和 camelCase 名称。不存在 `subscription.canceled` 事件；取消订阅触发的是 `subscriptionItem.canceled`。

计费负载是嵌套结构：订阅主体位于 `evt.data.payer`，套餐 Slug 位于订阅项（subscription items）上。在实现处理器前，请阅读 [billing webhooks](references/billing-webhooks.md) 以了解事件目录、Stripe 名称对比、负载结构、签名验证处理器和公开路由配置。

### 10. 升级 / 降级流程

在计费页面上渲染 `<PricingTable />`，即可让用户在应用内管理订阅。对于已订阅用户，它会以不同状态渲染：显示当前套餐并允许升级或取消，一切均通过 Clerk 的应用内结账抽屉完成。如需根据套餐动态切换文案的完整计费页面，请参见 `references/billing-components.md`。

## 套餐与功能命名规范

套餐 Slug 和功能 Slug 均在 Clerk Dashboard → Billing 中定义。常见约定如下：

| 层级 | 套餐 Slug | 示例功能 |
| ---------- | ---------------------- | ---------------------------------- |
| Free       | （无需套餐校验） | 基础功能 |
| Starter    | `starter`              | `analytics`、`api_access`          |
| Pro        | `pro`                  | `analytics`、`export`、`team`      |
| Enterprise | `enterprise`           | 全部功能 + `sso`、`audit_logs` |

请使用与控制台定义一致的小写 Slug。

## B2B 与 B2C 计费对比

| 场景 | 订阅主体 | 套餐校验 |
| --- | --- | --- |
| B2C SaaS | 个人用户 | 在用户会话上调用 `has({ plan: 'pro' })` |
| B2B SaaS | 组织（Organization） | 在组织会话上调用 `has({ plan: 'org:team' })` |
| 席位受限 B2B | 组织（Organization） | 套餐设有席位上限；按套餐定价而非按成员计费，为大型组织设置更高层级套餐 |

对于 B2B 场景，请确保用户当前存在激活的组织会话。`has()` 校验针对当前激活的实体（用户或组织）进行评估。

## 结账流程

Clerk 通过 `<PricingTable />` 和 `<CheckoutButton />` 自动渲染自己的结账抽屉。套餐和定价托管在 Clerk 中。若需从 Server Action 触发结账，重定向到渲染 `<PricingTable />` 的页面即可：

```typescript
'use server'
import { redirect } from 'next/navigation'

export async function upgradeAction() {
  redirect('/pricing')
}
```

## 常见错误特征（快速诊断）

遇到以下任何错误或现象时，修复方法几乎总是调整 Dashboard 开关，而不是修改代码。切勿急于改动组件代码。

| 错误 / 现象 | 根本原因 | 修复方式 |
| --- | --- | --- |
| `Clerk: 🔒 The <PricingTable/> component cannot be rendered when billing is disabled.`（错误码：`cannot_render_billing_disabled`，仅开发环境） | 当前实例未启用计费 | 前往 [dashboard.clerk.com → Billing → Settings](https://dashboard.clerk.com/last-active?path=billing/settings) 启用计费，或运行 `clerk enable billing`。 |
| `<PricingTable />` 渲染为空 | 没有套餐，或套餐建在了错误的标签页（User vs Organization），或未启用计费 | 在匹配的标签页创建套餐；B2B 传入 `for="organization"`；检查 Billing Settings |
| 在 B2C + B2B 应用中用户无法订阅个人套餐 | Membership required 模式（自 2025-08-22 起为默认模式）禁用了个人账号，登录用户会被强制导向 `choose-organization`，永远不会进入个人订阅状态 | 如需个人订阅与组织订阅共存：前往 Dashboard → Organizations settings → 启用 _Membership optional_ |
| 找不到 Features 页面 | 功能按套餐管理，而非全局页面 | 前往 Dashboard → Billing → Plans → 点击套餐 → Features |
| 结账成功后 `has({ plan: 'pro' })` 始终返回 `false` | 会话令牌尚未刷新以包含新套餐 | 调用 `await clerk.session?.reload()` 或导航页面以强制刷新会话 |
| 尚未尝试订阅前 `has({ plan: 'pro' })` 返回 `false` | 套餐 Slug 不匹配（区分大小写），或未启用计费，或生产环境未连接支付网关 | 在 Dashboard → Billing → Plans 核对 Slug；确认 Billing → Settings 显示已启用且已连接网关 |
| 拥有对应角色的用户调用 `has({ permission: 'org:x:y' })` 返回 `false` | 与该权限关联的功能（Feature）未包含在组织当前激活的套餐中 | 在 Dashboard → Billing → Plans → Features 中将该功能添加到套餐 |
| Webhook 返回 401 或 404 / 签名验证失败 | `CLERK_WEBHOOK_SIGNING_SECRET` 不匹配，或 `auth.protect()` 覆盖了 Webhook 路由 | 从 Dashboard → Webhooks 复制 Signing Secret。确保中间件和处理器中均未对 `/api/webhooks(.*)` 调用 `auth.protect()` |

## 计费对权限的门控机制

启用计费后，如果与某个权限关联的功能（Feature）未包含在组织当前激活的套餐中，即使该用户通过角色被赋予了该权限，`has({ permission: 'org:posts:edit' })` 仍会返回 `false`。这是预期设计：计费在功能级别对权限进行门控。务必确保在 Dashboard → Billing → Plans → Features 中将所需功能附加到对应套餐。

## 另请参阅

- `clerk-setup` - 初始 Clerk 安装
- `clerk-orgs` - B2B 组织管理（B2B 计费和席位上限套餐的前置条件）
- `clerk-webhooks` - Webhook 签名验证与路由配置
