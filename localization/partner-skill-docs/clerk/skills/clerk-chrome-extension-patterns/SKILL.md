---
name: clerk-chrome-extension-patterns
description: '使用 @clerk/chrome-extension 实现 Chrome Extension 身份验证——弹窗/侧边栏配置、通过 Web 应用使用 syncHost 实现 OAuth/SAML、面向 Service Worker 和无界面扩展的 createClerkClient 以及固定 CRX ID。触发词：Chrome extension auth、Plasmo clerk、popup sign-in、syncHost、background service worker token、createClerkClient、headless extension。'
license: MIT
allowed-tools: WebFetch
compatibility: Requires PLASMO_PUBLIC_CLERK_PUBLISHABLE_KEY (Plasmo prefix for public env vars) and CLERK_FRONTEND_API.
metadata:
  author: clerk
  version: 2.0.0
  references:
    - references/sync-host.md
    - references/create-clerk-client.md
    - references/content-scripts.md
    - references/headless-extension.md
---

# Chrome Extension 模式

## 关键规则

1. 弹窗（Popup）和侧边栏（Side Panel）**不支持** OAuth（Google、GitHub 等）和 SAML——请使用 `syncHost` 将身份验证委托给你的 Web 应用
2. 邮件链接（Magic Links）在弹窗中不可用——用户点击弹窗外部时弹窗会关闭，导致登录状态重置
3. 侧边栏不会自动刷新身份验证状态——用户在 Web 应用中登录后，必须关闭并重新打开侧边栏
4. Service Worker 和内容脚本（Content Scripts）**无法访问** Clerk React Hook——请使用 `createClerkClient()` 或消息传递（Message Passing）
5. 扩展 URL 使用 `chrome-extension://` 而非 `http://`——所有重定向 URL 都必须使用 `chrome.runtime.getURL('.')`
6. 如果没有固定的 CRX ID，每次重新构建都会破坏身份验证——部署前务必在 manifest 中配置 `key`
7. 受同源策略限制，内容脚本不能直接使用 Clerk——Clerk 强制执行严格的允许来源（Allowed Origins）校验
8. 必须在 Clerk Dashboard 中**禁用** Bot Protection——扩展环境不支持 Cloudflare 机器人检测

## 身份验证方式支持情况

| 方式 | 弹窗（Popup） | 侧边栏（Side Panel） | syncHost（配合 Web 应用） |
| ---------------------------- | ------ | ---------- | ----------------------- |
| 邮箱 + OTP | 支持 | 支持 | 支持 |
| 邮箱 + 链接 | 不支持 | 不支持 | 支持 |
| 邮箱 + 密码 | 支持 | 支持 | 支持 |
| 用户名 + 密码 | 支持 | 支持 | 支持 |
| 短信 + OTP | 支持 | 支持 | 支持 |
| OAuth（Google、GitHub 等） | **不支持** | **不支持** | **支持** |
| SAML | **不支持** | **不支持** | **支持** |
| Passkeys | 支持 | 支持 | 支持 |
| Google One Tap | 不支持 | 不支持 | 支持 |
| Web3 | 不支持 | 不支持 | 支持 |

## 快速开始（Plasmo）

```bash
npx create-plasmo --with-tailwindcss --with-src my-extension
cd my-extension
npm install @clerk/chrome-extension
```

在 Clerk Dashboard 的 Native applications 下启用 **Native API**。所有扩展集成都必须启用此选项。

`.env.development`：

```
PLASMO_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_test_...
CLERK_FRONTEND_API=https://your-app.clerk.accounts.dev
```

`src/popup.tsx`：

```tsx
import {
  ClerkProvider,
  Show,
  SignInButton,
  SignUpButton,
  UserButton,
} from '@clerk/chrome-extension'

const PUBLISHABLE_KEY = process.env.PLASMO_PUBLIC_CLERK_PUBLISHABLE_KEY
const EXTENSION_URL = chrome.runtime.getURL('.')

if (!PUBLISHABLE_KEY) {
  throw new Error('Missing PLASMO_PUBLIC_CLERK_PUBLISHABLE_KEY')
}

function IndexPopup() {
  return (
    <ClerkProvider
      publishableKey={PUBLISHABLE_KEY}
      afterSignOutUrl={`${EXTENSION_URL}/popup.html`}
      signInFallbackRedirectUrl={`${EXTENSION_URL}/popup.html`}
      signUpFallbackRedirectUrl={`${EXTENSION_URL}/popup.html`}
    >
      <Show when="signed-out">
        <SignInButton mode="modal" />
        <SignUpButton mode="modal" />
      </Show>
      <Show when="signed-in">
        <UserButton />
      </Show>
    </ClerkProvider>
  )
}

export default IndexPopup
```

请为 `SignInButton` 使用 `mode="modal"`——跳转到独立页面会破坏弹窗流程。

## syncHost —— 与 Web 应用同步身份验证状态

当你需要支持 OAuth、SAML，或希望扩展反映 Web 应用的登录状态时，使用此方案。

**工作原理**：扩展通过 `host_permissions` 从你的 Web 应用域名读取 Clerk 会话 Cookie。

**第 1 步 —— 环境变量：**

`.env.development`：

```
PLASMO_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_test_...
CLERK_FRONTEND_API=https://your-app.clerk.accounts.dev
PLASMO_PUBLIC_CLERK_SYNC_HOST=http://localhost
```

`.env.production`：

```
PLASMO_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_live_...
CLERK_FRONTEND_API=https://clerk.your-domain.com
PLASMO_PUBLIC_CLERK_SYNC_HOST=https://clerk.your-domain.com
```

**第 2 步 —— 添加 `syncHost` 属性：**

```tsx
const SYNC_HOST = process.env.PLASMO_PUBLIC_CLERK_SYNC_HOST

<ClerkProvider
  publishableKey={PUBLISHABLE_KEY}
  syncHost={SYNC_HOST}
  afterSignOutUrl="/"
  routerPush={(to) => navigate(to)}
  routerReplace={(to) => navigate(to, { replace: true })}
>
```

**第 3 步 —— 在 `package.json` 中配置 `host_permissions`：**

```json
{
  "manifest": {
    "key": "$CRX_PUBLIC_KEY",
    "permissions": ["cookies", "storage"],
    "host_permissions": ["$PLASMO_PUBLIC_CLERK_SYNC_HOST/*", "$CLERK_FRONTEND_API/*"]
  }
}
```

**第 4 步 —— 通过 Clerk API 将扩展 ID 添加到 Web 应用的允许来源：**

```bash
curl -X PATCH https://api.clerk.com/v1/instance \
  -H "Authorization: Bearer YOUR_SECRET_KEY" \
  -H "Content-type: application/json" \
  -d '{"allowed_origins": ["chrome-extension://YOUR_EXTENSION_ID"]}'
```

**使用 syncHost 时在弹窗中隐藏不受支持的身份验证方式：**

```tsx
<SignIn
  appearance={{
    elements: {
      socialButtonsRoot: 'plasmo-hidden',
      dividerRow: 'plasmo-hidden',
    },
  }}
/>
```

完整指南：`references/sync-host.md`

## 用于原生 JS / Service Worker 的 createClerkClient()

请从 `@clerk/chrome-extension/client` 导入（而非 `@clerk/chrome-extension`）。

**后台 Service Worker**（`src/background/index.ts`）：

```typescript
import { createClerkClient } from '@clerk/chrome-extension/client'

const publishableKey = process.env.PLASMO_PUBLIC_CLERK_PUBLISHABLE_KEY

async function getToken(): Promise<string | null> {
  const clerk = await createClerkClient({
    publishableKey,
    background: true,
  })
  if (!clerk.session) return null
  return await clerk.session.getToken()
}

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  getToken()
    .then((token) => sendResponse({ token }))
    .catch((error) => {
      console.error('[Background] Error:', JSON.stringify(error))
      sendResponse({ token: null })
    })
  return true
})
```

`background: true` 标志可确保即使弹窗/侧边栏已关闭，会话依然保持有效。如果不设置该标志，令牌将在 60 秒后过期。

**使用原生 JS 的弹窗**（`src/popup.ts`）：

```typescript
import { createClerkClient } from '@clerk/chrome-extension/client'

const EXTENSION_URL = chrome.runtime.getURL('.')
const POPUP_URL = `${EXTENSION_URL}popup.html`

const clerk = createClerkClient({ publishableKey })

clerk
  .load({
    afterSignOutUrl: POPUP_URL,
    signInForceRedirectUrl: POPUP_URL,
    signUpForceRedirectUrl: POPUP_URL,
    allowedRedirectProtocols: ['chrome-extension:'],
  })
  .then(() => {
    clerk.addListener(render)
    render()
  })
```

完整指南：`references/create-clerk-client.md`

## 无界面扩展（无弹窗、无侧边栏）

适用于完全在后台运行并与 Web 应用同步状态的扩展。

结合使用 `syncHost` 与带 `background: true` 的 `createClerkClient`，从 Web 应用的 Cookie 中读取身份验证状态。

```typescript
import { createClerkClient } from '@clerk/chrome-extension/client'

const publishableKey = process.env.PLASMO_PUBLIC_CLERK_PUBLISHABLE_KEY
const syncHost = process.env.PLASMO_PUBLIC_CLERK_SYNC_HOST

async function getAuthenticatedUser() {
  const clerk = await createClerkClient({
    publishableKey,
    syncHost,
    background: true,
  })
  return clerk.user
}
```

需要在 `package.json` 中为 sync host 域名配置 `host_permissions`。

完整指南：`references/headless-extension.md`

## 内容脚本（Content Scripts）

内容脚本运行在注入到网页中的隔离 JavaScript 环境中。**无法直接使用 Clerk**——同源策略限制会阻止其运行。

请使用消息传递向后台 Service Worker 请求身份验证状态：

```typescript
// content.ts
async function getToken(): Promise<string | null> {
  return new Promise((resolve) => {
    chrome.runtime.sendMessage({ type: 'GET_TOKEN' }, (response) => {
      resolve(response?.token ?? null)
    })
  })
}

async function main() {
  const token = await getToken()
  if (!token) return
  // use token for authenticated API calls
}

main()
```

完整指南：`references/content-scripts.md`

## 固定 CRX ID

如果没有固定密钥，Chrome 会在构建时根据随机密钥派生 CRX ID。这会导致每次重新构建时 ID 变化，从而使允许来源（Allowed Origins）配置失效。

**方案 A —— Plasmo Itero（推荐）：**

1. 访问 [Plasmo Itero Generate Keypairs](https://itero.plasmo.com/ext/generate-keypairs)
2. 点击 "Generate KeyPairs"——妥善保存私钥，复制公钥和 CRX ID

**方案 B —— OpenSSL：**

```bash
openssl genrsa -out key.pem 2048
# Use Plasmo Itero to convert or extract the public key in correct format
```

**`.env.chrome`：**

```
CRX_PUBLIC_KEY="<PUBLIC KEY from Itero>"
```

**`package.json`：**

```json
{
  "manifest": {
    "key": "$CRX_PUBLIC_KEY",
    "permissions": ["cookies", "storage"],
    "host_permissions": ["http://localhost/*", "$CLERK_FRONTEND_API/*"]
  }
}
```

将 `chrome-extension://YOUR_STABLE_CRX_ID` 添加到 Clerk Dashboard > Allowed Origins。

## 令牌缓存（跨弹窗关闭持久化）

```tsx
const tokenCache = {
  async getToken(key: string) {
    const result = await chrome.storage.local.get(key)
    return result[key] ?? null
  },
  async saveToken(key: string, token: string) {
    await chrome.storage.local.set({ [key]: token })
  },
  async clearToken(key: string) {
    await chrome.storage.local.remove(key)
  },
}

<ClerkProvider publishableKey={PUBLISHABLE_KEY} tokenCache={tokenCache}>
```

| 存储类型 | 作用域 | 清除时机 |
| ------------------------ | ----------- | ---------------------------------- |
| `chrome.storage.local`   | 设备 | 卸载或手动清除 |
| `chrome.storage.session` | 会话 | 关闭浏览器 |
| `chrome.storage.sync`    | 所有设备 | 卸载（大小受限，8KB） |
| `localStorage`           | 仅弹窗 | 弹窗关闭——请勿用于身份验证 |

## 常见陷阱

| 现象 | 原因 | 修复方式 |
| --- | --- | --- |
| 登录时出现重定向循环 | `ClerkProvider` 属性中缺少 CRX URL | 设置 `afterSignOutUrl`、`signInFallbackRedirectUrl` |
| OAuth 按钮不起作用 | 弹窗不支持 OAuth | 使用 `syncHost` 委托给 Web 应用 |
| 在 Web 应用登录后扩展身份验证状态过时 | 未配置 `syncHost` | 添加 `syncHost` 属性 + `host_permissions` |
| 在网页登录后侧边栏仍显示已登出 | 已知限制 | 用户必须关闭并重新打开侧边栏 |
| 后台 60 秒后无法获取令牌 | 会话已过期且无后台刷新 | 使用 `createClerkClient({ background: true })` |
| 内容脚本无法访问 Clerk | 隔离执行环境 + 同源限制 | 通过消息传递与后台 Service Worker 通信 |
| 重新构建后身份验证失效 | CRX ID 发生变化 | 通过 `.env.chrome` 配置固定密钥 |
| `PLASMO_PUBLIC_` 变量为 undefined | 环境变量文件错误 | 使用 `.env.development`，而不是 `.env` |
| 机器人防护错误 | 扩展不支持 Cloudflare | 在 Clerk Dashboard 中禁用 Bot Protection |
| 令牌缓存未持久化 | 在弹窗中使用了 `localStorage` | 使用 `chrome.storage.local` 或传入 `tokenCache` 属性 |

## 套餐要求

| 功能 | 所需套餐 |
| -------------------------------------- | -------------------------------------- |
| 基础弹窗身份验证（邮箱/密码、OTP） | Free |
| Passkeys | Free |
| syncHost | 需要 Pro（自定义域名） |
| 通过 syncHost 使用 OAuth | Pro + Web 应用已配置 OAuth |
| 通过 syncHost 使用 SAML | Enterprise |
| Bot Protection | 不适用——扩展必须禁用 |

## 另请参阅

- `clerk-setup` - 初始 Clerk 安装
- `clerk-custom-ui` - 自定义流程与外观
