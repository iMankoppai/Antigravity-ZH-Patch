---
name: clerk-orgs
description: 面向 B2B 和多租户应用的 Clerk Organizations——组织切换、角色与权限、已验证域名与企业级 SSO。适用于团队工作区、RBAC、按组织作用域划分的路由及成员管理。当项目将团队、工作区、租户或公司作为客户（共享账号、邀请队友、按席位定价、按公司隔离数据）时，即使从未出现“organization”或“B2B”字样，也应加载本技能。
allowed-tools: WebFetch
license: MIT
compatibility: Requires NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY and CLERK_SECRET_KEY. Organizations must be enabled in Clerk Dashboard → Organizations. Membership mode (required vs optional) must match the B2B vs B2C + B2B coexistence story of your app.
metadata:
  author: clerk
  version: 3.1.2
---

# 组织（Organizations，B2B SaaS）

> **停下来——前置条件。** 必须先启用组织（Organizations），然后任何与组织相关的 API、Hook 或组件才能正常工作。有两种方式：（1）[Dashboard → Organizations settings](https://dashboard.clerk.com/last-active?path=organizations-settings)，或（2）`clerk enable orgs`（参见下文的“代理优先：以编程方式管理组织”）。请慎重选择成员资格模式（Membership mode）：`Membership required`（自 2025-08-22 起为默认模式）会引导已登录用户通过 `choose-organization` 任务并禁用个人账号；而 `Membership optional` 会保留个人账号以实现 B2C + B2B 共存。如果需要个人订阅与组织订阅并存，请选择 `optional`。
>
> **版本**：本技能针对当前 SDK（`@clerk/nextjs` v7+、`@clerk/react` v6+ — Core 3）。Core 2 差异在行内以 `> **Core 2 ONLY (skip if current SDK):**` 提示标注——完整版本对照表参见 `clerk` 技能。

## 该应用是否应该使用 Organizations？

在启用任何功能前先做判断。阅读项目、统计信号，然后**询问开发者**——切勿静默启用 Organizations。

**表明应用为多租户的强信号**（推荐使用 Organizations）：

- 存在用于对用户分组的模型：`Team`、`Workspace`、`Tenant`、`Company`、`Account`
- 大多数数据表都有同一个外键：`workspace_id`、`team_id`、`account_id`
- 按租户划分作用域的路由：`/[workspace]`、`/[slug]/settings`、`/t/:tenantId`
- UI 文案或 README 中出现“Invite your team”、“members”、“seats”或“admin”
- 存在 `*_members` 关联表，或手写的 `role` / `permission` 列
- 按席位或按公司定价

**较弱信号**——足以提出探讨，但不足以直接拍板：

- 个人用户之间的共享或协作：基于两个用户 ID 建立的 `Share`、`Collaborator` 或 `SharedWith` 表
- 存在 `role` 或 `permission` 列，但没有租户容器对其划分作用域
- 文案中出现“Collaborators”、“shared with you”、“invite a friend”

**表明应用为单用户的信号**（不要推荐）：

- 每张表都直接挂在 `user_id` 下，上层没有任何容器，且没有任何共享机制
- 任何地方都没有邀请、成员资格或共享概念
- 按个人定价，或无定价体系

**行动指南：**

| 发现的信号 | 采取的操作 |
| --- | --- |
| 2 个及以上强信号 | 推荐使用 Organizations 并列出你看到的信号。新应用：`clerk init --template b2b-saas`。已有应用：`clerk enable orgs`。 |
| 1 个强信号，或任意较弱信号 | 将其作为备选方案提出，说明利弊权衡，交由开发者决定。个人用户之间的共享并非真正的多租户（指向两个用户 ID 的 `Share` 表没有租户概念），但产品往往会由此演进出多租户需求。 |
| 以上均无 | 不要主动提及。 |

**切勿未经询问就启用 Organizations。** 启用它还会同时开启 `Membership required`，导致每位登录用户都被强制导向组织选择并禁用个人账号。这对于同时面向个人用户的应用是错误的。如果应用需要两者兼顾，则应选择 `Membership optional`。

## 快速开始

1. **启用组织（Organizations）** — 通过 [Dashboard → Organizations settings](https://dashboard.clerk.com/last-active?path=organizations-settings) 或 `clerk enable orgs`（参见“代理优先”章节）。选择 `Membership required`（纯 B2B）或 `Membership optional`（B2C + B2B）。
2. **创建组织** — 通过 `<OrganizationSwitcher />`、`<CreateOrganization />`，或以编程方式调用 `clerkClient().organizations.createOrganization()`。
3. **保护路由** — 从 `auth()` 读取 `orgId` / `orgSlug`，并使用 `has({ role })` 或 `has({ permission })` 控制访问权限。
4. **管理成员** — 通过 Backend API 或内置的 `<OrganizationProfile />` 标签页发送邀请。
5. **限制成员数量** — 在创建组织时设置 `maxAllowedMemberships`，或选用带席位上限的计费套餐（参见 `clerk-billing` 技能）。

## 你需要什么？

| 任务 | 参考文件 |
| --- | --- |
| 系统权限目录、自定义角色、角色集（Role Sets） | references/roles-permissions.md |
| 邀请生命周期（创建、列出、撤销、内置 UI） | references/invitations.md |
| 企业级 SSO 配置、Provider 字段访问、域名验证 | references/enterprise-sso.md |
| 组织在 Next.js 中的适配（逐页角色/权限校验、Slug 不变量、按 `orgId` 限定写入） | references/nextjs-patterns.md |
| 组织常见错误与现象（`orgId` 为 undefined、`has()` 返回 `false`、无个人账号） | references/errors.md |

## 参考资料

| 参考文件 | 说明 |
| --- | --- |
| `references/roles-permissions.md` | 默认 + 自定义角色、系统权限目录、权限命名规范 |
| `references/invitations.md` | 用于邀请的 Backend API + 内置 UI |
| `references/enterprise-sso.md` | 按组织配置的 SAML/OIDC、域名验证、正确的字段访问方式 |
| `references/nextjs-patterns.md` | 组织专属的 Next.js 适配。通用 Next.js 模式请参见 `clerk-nextjs-patterns` 技能。 |
| `references/errors.md` | 错误特征、根本原因与修复方案 |

## Dashboard 快捷入口

| 操作 | URL |
| --- | --- |
| 启用组织 + 成员资格模式 | `https://dashboard.clerk.com/last-active?path=organizations-settings` |
| 管理角色 + 权限 | `https://dashboard.clerk.com/last-active?path=organizations-settings/roles` |
| 创建/编辑组织 | `https://dashboard.clerk.com/last-active?path=organizations` |
| 组织事件 Webhook | `https://dashboard.clerk.com/last-active?path=webhooks` |

## 代理优先：以编程方式管理组织

组织设置（启用开关、成员上限、管理员删除、域名）可通过 PLAPI 实例配置进行局部更新（patch）。组织的 CRUD、成员资格和邀请位于 BAPI。非常适合代理初始化组织、跨实例复制设置或对组织结构进行版本控制。

前置条件：已关联的项目（`clerk auth login` + `clerk link`，参见 `clerk-cli`）——或者来自 `clerk init` 的未认领应用：`clerk enable orgs` 以及通过 `clerk api` 执行组织 CRUD 完全无需登录即可运行。

### 通过 CLI 启用组织及设置

```bash
clerk enable orgs
```

如需其他设置（成员上限、已验证域名、允许管理员删除），请更新实例配置：

```bash
clerk api --platform PATCH /v1/platform/applications/<app_id>/instances/<ins_id>/config \
  -d '{"organization_settings":{"max_allowed_memberships":50,"domains_enabled":true,"admin_delete_enabled":true}}'
```

### 创建 / 列出 / 删除组织（BAPI）

```bash
# Create:
clerk api -X POST /v1/organizations \
  -d '{"name":"Acme","slug":"acme","created_by":"user_xxx","max_allowed_memberships":10}'

# List:
clerk api '/v1/organizations?limit=20'

# Get one:
clerk api /v1/organizations/<org_id>

# Update:
clerk api -X PATCH /v1/organizations/<org_id> -d '{"name":"Acme Inc."}'

# Delete:
clerk api -X DELETE /v1/organizations/<org_id>
```

### 成员资格（Memberships）

```bash
# Add a user to an org:
clerk api -X POST /v1/organizations/<org_id>/memberships \
  -d '{"user_id":"user_xxx","role":"org:admin"}'

# List members:
clerk api '/v1/organizations/<org_id>/memberships?limit=50'

# Update role:
clerk api -X PATCH /v1/organizations/<org_id>/memberships/<user_id> \
  -d '{"role":"org:member"}'

# Remove:
clerk api -X DELETE /v1/organizations/<org_id>/memberships/<user_id>
```

### 邀请（Invitations）

```bash
# Send:
clerk api -X POST /v1/organizations/<org_id>/invitations \
  -d '{"email_address":"alice@example.com","role":"org:member","redirect_url":"https://app.com/accept"}'

# List pending:
clerk api '/v1/organizations/<org_id>/invitations?status=pending'

# Revoke:
clerk api -X POST /v1/organizations/<org_id>/invitations/<inv_id>/revoke \
  -d '{"requesting_user_id":"user_xxx"}'
```

### 说明

- 以上操作处理的是**组织配置 + CRUD**。组织的订阅/计费（组织套餐、席位上限计费）请通过 `clerk-billing` 技能处理。
- 角色与权限目录可在 `references/roles-permissions.md` 中查阅。创建自定义角色通过 `clerk config patch`（实例级角色定义）完成——界面操作对应 Dashboard 的角色编辑器。
- 关于 SSO / 已验证域名配置，请参见 `references/enterprise-sso.md`。

## 官方文档

- [Overview](https://clerk.com/docs/guides/organizations/overview)
- [Configure + enable](https://clerk.com/docs/guides/organizations/configure)
- [Roles and permissions](https://clerk.com/docs/guides/organizations/control-access/roles-and-permissions)
- [Check access](https://clerk.com/docs/guides/organizations/control-access/check-access)
- [Invitations](https://clerk.com/docs/guides/organizations/add-members/invitations)
- [OrganizationSwitcher](https://clerk.com/docs/reference/components/organization/organization-switcher)
- [Verified domains](https://clerk.com/docs/guides/organizations/add-members/verified-domains)
- [Enterprise SSO](https://clerk.com/docs/guides/organizations/add-members/sso)

## 核心模式

以下示例默认使用 `@clerk/nextjs`。对于其他框架，请将导入替换为 `@clerk/react`（Vite/CRA）、`@clerk/astro/components`、`@clerk/vue`、`@clerk/expo`、`@clerk/react-router` 或 `@clerk/tanstack-react-start`——功能级 API（`has()`、`orgId`、`<OrganizationSwitcher />`、`<Show>`）在所有 SDK 中保持一致。框架专属模式（中间件、重定向）位于 `references/nextjs-patterns.md`。

### 1. 从 Auth 读取组织信息

服务端访问当前激活的组织：

```typescript
import { auth } from '@clerk/nextjs/server'

const { orgId, orgSlug, orgRole } = await auth()
if (!orgId) {
  // user has no active org — either not in any, or viewing Personal Account
}
```

`auth()` 为 Next.js 专属写法。其他 SDK 的等效服务端访问器：`auth(event)`（Nuxt 中通过 `event.context.auth()`）、`context.locals.auth()`（Astro）、`getAuth(req)`（Express，在 `clerkMiddleware()` 之后）。客户端使用 `useAuth()`（React 系 SDK）或组合式函数（Vue/Nuxt）。它们都返回相同结构的 `orgId` / `orgSlug` / `orgRole`。

### 2. 带组织 Slug 的动态路由

按组织划分路由的模式适用于任何支持基于文件动态路由的框架。Next.js 示例：

```
app/orgs/[slug]/page.tsx
app/orgs/[slug]/settings/page.tsx
```

务必验证 URL 中的 slug 与当前激活组织的 slug 一致——否则用户可能带着过期的会话 `orgSlug` 访问 `/orgs/other-org/...`：

```typescript
import { auth } from '@clerk/nextjs/server'
import { redirect } from 'next/navigation'

export default async function OrgPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const { orgSlug } = await auth()
  if (orgSlug !== slug) {
    redirect('/dashboard')  // or whatever your "no-access" flow is
  }
  return <div>Welcome to {orgSlug}</div>
}
```

在 Next.js 中，请为此类使用 `redirect()` 控制渲染的页面在同级添加一个 `loading.tsx`：启用 Cache Components（`create-next-app` 默认设置）时，在 `<Suspense>` 边界之外读取请求数据会导致 `next build` 失败。

### 3. 基于角色的访问控制（RBAC）

```typescript
const { has } = await auth()

if (!has({ role: 'org:admin' })) {
  return <div>Admin access required</div>
}
```

权限校验使用相同的 `has()` 接口，适用于你在 Dashboard 中创建的自定义权限（Custom Permissions）：

```typescript
if (!has({ permission: 'org:invoices:create' })) {
  redirect('/unauthorized')
}
```

在服务端，`has({ permission })` 仅对自定义权限有效：系统权限（`org:sys_*`）不包含在会话令牌中，因此在服务端检查系统权限始终返回 `false`。Clerk 文档中 `<Show when={{ permission }}>` 的权限校验也仅适用于自定义权限。若需校验系统权限，请改为校验拥有该系统权限的角色（`has({ role: 'org:admin' })`）。

**权限命名约定。** 系统权限以 `org:sys_` 为前缀；自定义权限格式为 `org:<resource>:<action>`。完整的系统权限目录见 `references/roles-permissions.md`——精简列表如下：

- `org:sys_memberships:{read, manage}`
- `org:sys_profile:{manage, delete}`
- `org:sys_domains:{read, manage}`
- `org:sys_billing:{read, manage}`

**切勿**编造诸如 `org:create`、`org:manage_members`、`org:update_metadata` 之类的名称——这些都不是合法的权限 Slug。自定义角色和完整权限表见 `references/roles-permissions.md`。

### 4. 使用 `<Show>` 进行条件渲染

在 Next.js Server Component 中，`<Show>` 会从请求读取会话，因此需要包裹在 `<Suspense>` 中。在 Client Component 中，它读取客户端身份验证状态，无需 `<Suspense>` 边界。

```tsx
import { Show } from '@clerk/nextjs'
import { Suspense } from 'react'

export function AdminControls() {
  return (
    <Suspense>
      <Show when={{ role: 'org:admin' }}>
        <AdminPanel />
      </Show>

      <Show when={{ permission: 'org:invoices:create' }}>
        <NewInvoiceButton />
      </Show>
    </Suspense>
  )
}
```

> **Core 2 ONLY (skip if current SDK):** 请使用 `<Protect role="org:admin">` / `<Protect permission="...">` 代替 `<Show>`。在 Core 3 中，`<Show>` 同时取代了 `<Protect>` 和 `<SignedIn>`/`<SignedOut>`。

同一组件在 Astro 中的模板语法（从 `@clerk/astro/components` 导入）：

```astro
<Show when={{ role: 'org:admin' }}>
  <AdminPanel />
</Show>
```

### 5. OrganizationSwitcher

```tsx
import { OrganizationSwitcher } from '@clerk/nextjs'

export function OrgSwitcher() {
  return (
    <OrganizationSwitcher
      hidePersonal
      afterCreateOrganizationUrl="/orgs/:slug/dashboard"
      afterSelectOrganizationUrl="/orgs/:slug/dashboard"
    />
  )
}
```

核心属性：

- `hidePersonal: boolean` — 隐藏个人账号（Personal Account）选项。默认为 `false`。纯 B2B 应用传入 `true`。
- `afterCreateOrganizationUrl`、`afterSelectOrganizationUrl`、`afterLeaveOrganizationUrl`、`afterSelectPersonalUrl` — 导航回调 URL。`:slug` 会在运行时自动替换。
- `createOrganizationMode`、`organizationProfileMode` — `'modal' | 'navigation'`（默认为 `'modal'`）。

完整属性列表见[组件参考文档](https://clerk.com/docs/reference/components/organization/organization-switcher)。

### 6. 会话任务 —— 选择组织（Choose Organization）

当启用 `Membership required`（默认）时，不属于任何组织的用户在登录后会被引导至 `choose-organization` 会话任务。Clerk 会在 `<SignIn />` 内部自动处理此流程，但你也可以自行托管该 UI：

```tsx
// app/layout.tsx
import { ClerkProvider } from '@clerk/nextjs'
import type { ReactNode } from 'react'

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <ClerkProvider taskUrls={{ 'choose-organization': '/session-tasks/choose-organization' }}>
          {children}
        </ClerkProvider>
      </body>
    </html>
  )
}
```

```tsx
// app/session-tasks/choose-organization/page.tsx
import { TaskChooseOrganization } from '@clerk/nextjs'

export default function Page() {
  return <TaskChooseOrganization redirectUrlComplete="/dashboard" />
}
```

`TaskChooseOrganization` 在 React 系 SDK（`@clerk/nextjs`、`@clerk/react`、`@clerk/react-router`、`@clerk/tanstack-react-start`）中以导出组件形式提供。对于 JS Frontend SDK（`@clerk/clerk-js`），等效方法为 `clerk.mountTaskChooseOrganization(node)` / `clerk.unmountTaskChooseOrganization(node)`。

> **Core 2 ONLY (skip if current SDK):** 不支持会话任务。如需在登录时强制选择组织，请重定向到一个渲染 `<OrganizationSwitcher hidePersonal />` 的页面。

## 默认角色 + 系统权限

默认角色为 `org:admin` 和 `org:member`。阅读[角色与权限](references/roles-permissions.md)以查看它们确切的系统权限、自定义角色（每个实例最多 10 个）、Creator/Default 角色设置以及角色集（Role Sets）。

## 计费校验

启用 Clerk Billing 后，`has()` 同样支持套餐与功能校验：

```typescript
const { has } = await auth()

has({ plan: 'gold' }) // subscription plan
has({ feature: 'widgets' }) // feature entitlement
```

> **Core 2 ONLY (skip if current SDK):** `has()` 仅支持 `role` 和 `permission`，不支持计费校验。

完整的计费接口与席位上限套餐模型请参见 `clerk-billing`。

## 企业级 SSO

按组织配置的 SAML/OIDC。在 Dashboard → Configure → Enterprise Connections 中配置（或按组织配置：Organizations → 选择组织 → SSO Connections）。SSO 连接直接拥有其域名；无需单独配置 Verified Domain（且这两个功能在同一域名上互斥）。首次 SSO 登录自动加入使用的是 JIT Provisioning，而非 Verified Domains。关键事实：`provider` 字段位于 `enterpriseConnection` 上，而不是直接位于 `enterpriseAccounts[0]` 上。完整流程及正确字段访问方式见 `references/enterprise-sso.md`。

```typescript
// Strategy name for Enterprise SSO (Core 3)
strategy: 'enterprise_sso'
```

> **Core 2 ONLY (skip if current SDK):** 使用 `strategy: 'saml'` 和 `user.samlAccounts`，而不是 `user.enterpriseAccounts`。

## 注意事项（Gotchas）

### 使用 `maxAllowedMemberships` 限制席位数

```typescript
const clerk = await clerkClient()
await clerk.organizations.createOrganization({
  name: 'Acme Corp',
  createdBy: userId,
  maxAllowedMemberships: 10,
})

// Update later:
await clerk.organizations.updateOrganization(orgId, {
  maxAllowedMemberships: 25,
})
```

如需与订阅绑定的分级席位限制，请使用带席位上限的计费套餐（参见 `clerk-billing`）。

### 计费在功能级别对权限进行门控

启用 Clerk Billing 后，如果与某个权限关联的功能（Feature）未包含在组织当前激活的套餐中，即使该用户通过角色拥有该权限，`has({ permission: 'org:posts:edit' })` 也会返回 `false`。请确保在 Dashboard → Billing → Plans → Features 中将该功能附加到当前激活的套餐。

### 元数据更新为覆盖（REPLACE），而非合并

`updateOrganization({ publicMetadata })` 会覆盖全部公开元数据。应先读取、展开旧字段，再写入：

```typescript
const org = await clerk.organizations.getOrganization({ organizationId: orgId })
await clerk.organizations.updateOrganization(orgId, {
  publicMetadata: { ...org.publicMetadata, newField: 'value' },
})
```

此规则同样适用于 `privateMetadata`，以及通过 `clerkClient.users.updateUser` 更新用户元数据。

## 错误特征（快速诊断）

如果组织角色、权限或 UI 表现异常，请先查阅[组织错误特征](references/errors.md)，再动手修改代码。许多现象都是由配置或会话状态引起的。

## 授权模式

在每个按组织划分作用域的页面上都要验证 `orgSlug === params.slug`；会话中当前激活的组织才是权威依据。

完整的基于 Slug 作用域的管理页示例见 [Next.js organization patterns](references/nextjs-patterns.md#url-slug-safety-invariant)。

## 邀请

关于服务端邀请示例以及完整生命周期（列出、撤销、批量创建、内置 UI），请阅读 [references/invitations.md](references/invitations.md)。请检查拥有 `org:sys_memberships:manage` 权限的角色；`has()` 无法直接校验系统权限。

## 另请参阅

- `clerk-setup` — 初始 Clerk 安装
- `clerk-billing` — 席位上限套餐、按套餐计费、`has({ plan })` / `has({ feature })`
- `clerk-webhooks` — 将组织事件同步到你的数据库（`organization.created`、`organizationMembership.*`）
- `clerk-backend-api` — 完整的 Backend API 参考
- `clerk-nextjs-patterns` — 框架专属中间件、Server Actions、缓存
