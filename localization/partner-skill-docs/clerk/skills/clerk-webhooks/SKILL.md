---
name: clerk-webhooks
description: 用于实时事件与数据同步的 Clerk Webhook。使用框架专属包中的 verifyWebhook 进行校验。处理用户、会话、组织、计费与支付事件，构建数据库同步、通知与集成等事件驱动功能。
allowed-tools: WebFetch
license: MIT
metadata:
  author: clerk
  version: 1.2.0
compatibility: Requires CLERK_WEBHOOK_SIGNING_SECRET (svix signing secret from Clerk dashboard)
---

# Webhooks

在每个 Webhook 处理器中都必须输出完整、可用的代码，并包含 `verifyWebhook(req)` 签名校验。

## 何时使用 Webhooks

Webhooks 是**异步且最终一致**的。投递速度很快，但不保证即时到达，且偶尔可能失败（Svix 会按固定策略重试）。适用于：

- 数据库同步（维护一张跟随 Clerk 变化的独立 users / orgs 表）
- 通知（欢迎邮件、Slack 提醒、内部告警）
- 由生命周期事件触发的第三方集成

**切勿**将 Webhook 投递作为同步流程（例如新手引导：“用户注册后，立即从我们的数据库读取 X”）的一部分。对于用户刚刚创建的数据，请从 [Clerk session token](https://clerk.com/docs/guides/sessions/session-tokens) 读取，或直接调用 Backend API。当你需要获取*其他*用户的数据，或会话令牌未携带的事件信息时，再使用 Webhooks 补齐。

## 校验每一个 Webhook

使用对应框架专属包（`@clerk/nextjs/webhooks`、`@clerk/express/webhooks` 等）中的 `verifyWebhook(req)`。它会自动读取 `CLERK_WEBHOOK_SIGNING_SECRET`，并在签名无效时抛出错误。即使只是发送通知的处理器，跳过校验也会使端点面临伪造事件攻击。

## 保持 Webhook 路由不受身份验证保护

Webhook 投递不携带用户会话，`verifyWebhook()` 是该路由唯一需要的校验。裸调用 `clerkMiddleware()` 不会保护任何路由，因此 Webhook 路由默认即可访问。切勿在中间件或处理器中对 `/api/webhooks(.*)` 调用 `auth.protect()`。如果这样做了，每次投递都会返回 `404`，直到移除该调用为止。参见 [Ensure the webhook route is public](https://clerk.com/docs/guides/development/webhooks/syncing#ensure-the-webhook-route-is-public)。

## 完整 Webhook 处理器（Next.js App Router）

```typescript
// app/api/webhooks/route.ts
import { verifyWebhook } from '@clerk/nextjs/webhooks'
import { NextRequest } from 'next/server'
import { db } from '@/lib/db'

export async function POST(req: NextRequest) {
  // ALWAYS verify - never skip, even for notification-only handlers
  let evt
  try {
    evt = await verifyWebhook(req) // uses CLERK_WEBHOOK_SIGNING_SECRET automatically
  } catch (err) {
    console.error('Webhook verification failed:', err)
    return new Response('Verification failed', { status: 400 })
  }

  if (evt.type === 'user.created') {
    const { id, email_addresses, first_name, last_name } = evt.data
    const email = email_addresses[0]?.email_address
    const name = `${first_name ?? ''} ${last_name ?? ''}`.trim()
    await db.users.create({ data: { clerkId: id, email, name } })
  }

  if (evt.type === 'user.updated') {
    const { id, email_addresses, first_name, last_name } = evt.data
    const email = email_addresses[0]?.email_address
    await db.users.update({ where: { clerkId: id }, data: { email, first_name, last_name } })
  }

  if (evt.type === 'user.deleted') {
    const { id } = evt.data
    await db.users.delete({ where: { clerkId: id } })
  }

  if (evt.type === 'organizationMembership.created') {
    const { organization, public_user_data, role } = evt.data
    const orgId = organization.id
    const userId = public_user_data.user_id
    await db.teamMembers.create({ data: { orgId, userId, role } })
  }

  if (evt.type === 'organizationMembership.deleted') {
    const { organization, public_user_data } = evt.data
    const orgId = organization.id
    const userId = public_user_data.user_id
    await db.teamMembers.delete({ where: { orgId_userId: { orgId, userId } } })
  }

  return new Response('OK', { status: 200 })
}
```

## 完整示例：在 `user.created` 时发送欢迎邮件（Resend）+ Slack 通知

仅发通知的处理器同样必须验证签名，模式与数据库同步处理器相同：

```typescript
// app/api/webhooks/route.ts
import { verifyWebhook } from '@clerk/nextjs/webhooks'
import { NextRequest } from 'next/server'
import { Resend } from 'resend'

const resend = new Resend(process.env.RESEND_API_KEY)

export async function POST(req: NextRequest) {
  // Step 1: ALWAYS verify the webhook signature - NEVER skip this
  let evt
  try {
    evt = await verifyWebhook(req) // uses CLERK_WEBHOOK_SIGNING_SECRET env var
  } catch (err) {
    console.error('Webhook verification failed:', err)
    return new Response('Verification failed', { status: 400 })
  }

  // Step 2: Listen for user.created event
  if (evt.type === 'user.created') {
    // Step 3: Extract user email and name from webhook payload
    const { id, email_addresses, first_name, last_name } = evt.data
    const email = email_addresses[0]?.email_address
    const name = `${first_name ?? ''} ${last_name ?? ''}`.trim()

    // Step 4: Call Resend API to send welcome email
    await resend.emails.send({
      from: 'noreply@yourdomain.com',
      to: email,
      subject: 'Welcome!',
      html: `<p>Hi ${name}, welcome to our app!</p>`,
    })

    // Step 5: Post notification to Slack channel
    await fetch(process.env.SLACK_WEBHOOK_URL!, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text: `New user signed up: ${name} (${email})`,
      }),
    })
  }

  // Always return 200 to acknowledge receipt
  return new Response('OK', { status: 200 })
}
```

## 完整示例：将组织成员资格同步到数据库

```typescript
// app/api/webhooks/route.ts
import { verifyWebhook } from '@clerk/nextjs/webhooks'
import { NextRequest } from 'next/server'
import { db } from '@/lib/db' // your database client

export async function POST(req: NextRequest) {
  // ALWAYS verify signature - never skip, even for simple handlers
  let evt
  try {
    evt = await verifyWebhook(req) // uses CLERK_WEBHOOK_SIGNING_SECRET env var
  } catch (err) {
    console.error('Webhook verification failed:', err)
    return new Response('Verification failed', { status: 400 })
  }

  if (evt.type === 'organization.created') {
    const { id, name } = evt.data
    await db.workspaces.create({
      data: { orgId: id, name, createdAt: new Date() },
    })
  }

  if (evt.type === 'organizationMembership.created') {
    // Extract organization ID, user ID, and role from payload
    const { organization, public_user_data, role } = evt.data
    const orgId = organization.id
    const userId = public_user_data.user_id

    // Add to team_members table
    await db.team_members.create({
      data: { orgId, userId, role },
    })

    // Create workspace record for new member
    await db.workspaces.create({
      data: { orgId, userId, createdAt: new Date() },
    })
  }

  if (evt.type === 'organizationMembership.deleted') {
    // Extract organization ID and user ID from payload
    const { organization, public_user_data } = evt.data
    const orgId = organization.id
    const userId = public_user_data.user_id

    // Remove from team_members table
    await db.team_members.delete({
      where: { orgId, userId },
    })

    // Remove workspace record
    await db.workspaces.deleteMany({
      where: { orgId, userId },
    })
  }

  // Return 200 status on success
  return new Response('OK', { status: 200 })
}
```

## 其他框架

对于 Express、Astro、Fastify、Nuxt、React Router 和 TanStack Start，请使用对应框架专属的 `verifyWebhook` 适配器。每个 Clerk SDK 包均内置了自己的适配器（`@clerk/express/webhooks`、`@clerk/astro/webhooks`、`@clerk/fastify/webhooks` 等）。

各框架完整处理器示例见 `references/frameworks.md`。

## `evt.data` 的类型收窄

`verifyWebhook` 返回 `WebhookEvent`——所有事件类型的可辨识联合类型（discriminated union）。通过 `evt.type` 收窄后即可获得类型安全的 `evt.data` 访问：

```typescript
const evt = await verifyWebhook(req)

if (evt.type === 'user.created') {
  // evt.data is now UserJSON, autocompletes id, email_addresses, etc.
  console.log(evt.data.id)
}
```

如需为嵌套负载手动标注类型，可从框架对应的 webhook 子路径导入 JSON 类型：`DeletedObjectJSON`、`EmailJSON`、`OrganizationInvitationJSON`、`OrganizationJSON`、`OrganizationMembershipJSON`、`SessionJSON`、`SMSMessageJSON`、`UserJSON`。

## 负载字段参考

### 用户事件（`user.created`、`user.updated`、`user.deleted`）

```typescript
const {
  id, // Clerk user ID
  email_addresses, // array; [0].email_address is primary email
  first_name,
  last_name,
  image_url,
  public_metadata,
} = evt.data
```

### 组织事件（`organization.created`、`organization.updated`、`organization.deleted`）

```typescript
const {
  id, // org ID
  name, // org name
  slug,
} = evt.data
```

### 组织成员资格事件（`organizationMembership.created`、`organizationMembership.updated`、`organizationMembership.deleted`）

```typescript
const {
  organization, // { id, name, ... }
  public_user_data, // { user_id, first_name, last_name, ... }
  role, // e.g. 'org:admin', 'org:member'
} = evt.data
// Access: organization.id, public_user_data.user_id, role
```

## 支持的事件（完整目录）

**User**：`user.created` `user.updated` `user.deleted`

**Session**：`session.created` `session.ended` `session.removed` `session.revoked`

**Organization**：`organization.created` `organization.updated` `organization.deleted`

**Organization Membership**：`organizationMembership.created` `organizationMembership.updated` `organizationMembership.deleted`

**Organization Domain**：`organizationDomain.created` `organizationDomain.updated` `organizationDomain.deleted`

**Organization Invitation**：`organizationInvitation.accepted` `organizationInvitation.created` `organizationInvitation.revoked`

**Communication**：`email.created` `sms.created`

**Waitlist**：`waitlistEntry.created` `waitlistEntry.updated`

**Permission**：`permission.created` `permission.updated` `permission.deleted`

**Role**：`role.created` `role.updated` `role.deleted`

**Subscription**：`subscription.created` `subscription.updated` `subscription.active` `subscription.pastDue`

**Subscription Item**：`subscriptionItem.updated` `subscriptionItem.active` `subscriptionItem.canceled` `subscriptionItem.upcoming` `subscriptionItem.ended` `subscriptionItem.expired` `subscriptionItem.abandoned` `subscriptionItem.incomplete` `subscriptionItem.pastDue` `subscriptionItem.freeTrialEnding`

**Payment**：`paymentAttempt.created` `paymentAttempt.updated`

## Webhook 可靠性

**重试机制**：Svix 会按既定策略重试失败的 Webhook（参见 [Svix Retry Schedule](https://docs.svix.com/retries)）。返回 2xx 表示成功，返回 4xx/5xx 将触发重试。请使用 `svix-id` 请求头作为幂等键，对重试事件进行去重。

**重放（Replay）**：失败的 Webhook 可在 Dashboard 中手动重放。

## 常见陷阱

| 现象 | 原因 | 修复方式 |
| --- | --- | --- |
| 校验失败（Next.js） | 导入路径或用法错误 | 使用 `@clerk/nextjs/webhooks`，直接传入 `req` |
| 校验失败（Express） | 使用了 `express.json()` | 为 Webhook 路由使用 `express.raw({ type: 'application/json' })` |
| 找不到路由（404） | 路径错误 | 使用 `/api/webhooks` 或保留既有路径 |
| 每次投递均返回 401 或 404 | `auth.protect()` 覆盖了 Webhook 路由（在中间件或处理器中） | 移除该校验；`verifyWebhook()` 是该路由唯一需要的校验 |
| 数据库中无数据 | 异步任务尚未执行完 | 等待并检查日志 |
| 出现重复记录 | 仅处理了 `user.created` | 同时处理 `user.updated` |
| 超时 | 处理器耗时过长 | 将异步任务入队，先返回 200 |

## 测试与部署

**本地测试**：使用 Clerk CLI 的官方第一方隧道——无需登录或关联项目：

```sh
clerk webhooks listen --token "$(clerk webhooks token)" --forward-to http://localhost:3000/api/webhooks
```

将打印出的中继 URL（`https://webhooks.clerk.com/in/c_.../`）作为 Webhook 端点添加到 Dashboard——在完成这一步前事件不会流转。`svix-*` 请求头会完整保留，因此 `verifyWebhook()` 可以像平时一样使用该端点的签名密钥进行校验。更多标志、离线签名检查（`clerk webhooks verify`）及代理模式行为参见 `clerk-cli` 技能。如果不使用 CLI，可自行将 `localhost:3000` 暴露到公网（`ngrok`、`localtunnel`、`Cloudflare Tunnel`），并将公网 URL 添加到 Dashboard 端点。

**生产环境**：将 Webhook 端点 URL 更新为生产域名，并将 `CLERK_WEBHOOK_SIGNING_SECRET` 复制到生产环境变量中。

## 参考资料

| 参考文件 | 说明 |
| --- | --- |
| `references/frameworks.md` | Express、Astro、Fastify、Nuxt、React Router、TanStack Start 的 Webhook 处理器示例 |

## 另请参阅

- `clerk-cli` - 用于本地 Webhook 测试的 `clerk webhooks listen`/`verify`
- `clerk-setup` - 初始 Clerk 安装
- `clerk-orgs` - 组织成员资格事件
- `clerk-billing` - 订阅、订阅项与支付尝试事件
- `clerk-backend-api` - 通过直接 API 调用进行同步
