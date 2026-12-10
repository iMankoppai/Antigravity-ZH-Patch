---
name: clerk-custom-ui
description: 自定义身份验证流程与组件外观——Hook（useSignIn、useSignUp）、主题、颜色、字体、CSS。适用于自定义登录/注册流程、外观样式定制、视觉自定义与品牌化。
allowed-tools: WebFetch
license: MIT
metadata:
  author: clerk
  version: 2.3.1
---

# 自定义 UI（Custom UI）

> **前置条件**：确保已使用 `ClerkProvider` 包裹你的应用。参见 `clerk-setup` 技能。
>
> **版本**：检查 `package.json` 中的 SDK 版本——版本对照表参见 `clerk` 技能。这将决定下方应使用哪套自定义流程参考文件。

本技能涵盖两个领域：

1. **自定义身份验证流程** — 使用 Hook 构建你自己的登录/注册 UI
2. **外观自定义** — 为 Clerk 预构建组件定制主题、样式与品牌风格

## 你需要什么？

| 任务 | 参考文件 |
| ------------------------------------ | ------------------------ |
| 自定义登录（Core 2 / LTS） | core-2/custom-sign-in.md |
| 自定义注册（Core 2 / LTS） | core-2/custom-sign-up.md |
| 自定义登录（当前 SDK v7+） | core-3/custom-sign-in.md |
| 自定义注册（当前 SDK v7+） | core-3/custom-sign-up.md |
| Show 组件模式（当前 SDK） | core-3/show-component.md |

## 自定义流程参考对照

| 任务 | Core 2 | 当前版本 |
| --- | --- | --- |
| 自定义登录（useSignIn） | `core-2/custom-sign-in.md` | `core-3/custom-sign-in.md` |
| 自定义注册（useSignUp） | `core-2/custom-sign-up.md` | `core-3/custom-sign-up.md` |
| `<Show>` 组件 | _（使用 `<SignedIn>`、`<SignedOut>`、`<Protect>`）_ | `core-3/show-component.md` |

---

## 外观自定义

外观自定义同时适用于 Core 2 和当前 SDK。

### 组件自定义选项

- [Appearance prop overview](https://clerk.com/docs/nextjs/guides/customizing-clerk/appearance-prop/overview)
- [Options](https://clerk.com/docs/nextjs/guides/customizing-clerk/appearance-prop/options)：结构、Logo、按钮
- [Themes](https://clerk.com/docs/nextjs/guides/customizing-clerk/appearance-prop/themes)：预构建的深色与浅色主题
- [Variables](https://clerk.com/docs/nextjs/guides/customizing-clerk/appearance-prop/variables)：颜色、字体、间距
- [CAPTCHA configuration](https://clerk.com/docs/nextjs/guides/customizing-clerk/appearance-prop/captcha)
- [Bring your own CSS](https://clerk.com/docs/nextjs/guides/customizing-clerk/appearance-prop/bring-your-own-css)

### Appearance 模式

```typescript
<SignIn
  appearance={{
    variables: {
      colorPrimary: '#0000ff',
      borderRadius: '0.5rem',
    },
    options: {
      logoImageUrl: '/logo.png',
      socialButtonsVariant: 'iconButton',
    },
  }}
/>
```

> **Core 2 ONLY (skip if current SDK):** `options` 属性曾命名为 `layout`。请使用 `layout: { logoImageUrl: '...', socialButtonsVariant: '...' }` 而非 `options`。

### variables（颜色、排版、边框）

| 属性 | 说明 |
| ----------------- | ----------------------------------- |
| `colorPrimary`    | 全局主色调 |
| `colorBackground` | 背景色 |
| `borderRadius`    | 圆角半径（默认：`0.375rem`） |

**不透明度变更：** `colorRing` 和 `colorModalBackdrop` 现在默认以完全不透明渲染。如需透明效果，请显式传入 `rgba()` 值。

> **Core 2 ONLY (skip if current SDK):** `colorRing` 和 `colorModalBackdrop` 默认以 15% 不透明度渲染。

### options（结构、Logo、社交登录按钮）

| 属性 | 说明 |
| ------------------------ | --------------------------------------------- |
| `logoImageUrl`           | 自定义 Logo 的 URL |
| `socialButtonsVariant`   | `'blockButton'` \| `'iconButton'` \| `'auto'` |
| `socialButtonsPlacement` | `'top'` \| `'bottom'`                         |
| `showOptionalFields`     | 显示可选字段（默认：`false`） |

> **Core 2 ONLY (skip if current SDK):** 该属性名为 `layout` 而非 `options`。此外，`showOptionalFields` 默认为 `true`。

### 主题（Themes）

从 `@clerk/ui` 安装主题：

```bash
npm install @clerk/ui
```

```typescript
import { dark } from '@clerk/ui/themes'

<ClerkProvider appearance={{ theme: dark }} />
```

> **Core 2 ONLY (skip if current SDK):** 主题从 `@clerk/themes` 导入（安装 `@clerk/themes` 而非 `@clerk/ui`）。示例：`import { dark } from '@clerk/themes'`。

**主题叠加** — 传入主题数组，排在最后的主题优先级最高：

```typescript
import { dark, neobrutalism } from '@clerk/ui/themes'

<ClerkProvider appearance={{ theme: [dark, neobrutalism] }} />
```

**CSS `color-scheme` 支持** — 默认主题会遵循 CSS `color-scheme` 属性，自动切换浅色/深色模式。

**可用主题：** `dark`、`neobrutalism`、`shadcn`、`simple`

#### shadcn 主题

> **重要：** 如果项目中存在 `components.json`（已安装 shadcn/ui），请**始终**将应用 shadcn 主题作为外观自定义的**第一步**。这可确保 Clerk 组件在视觉上与现有 shadcn 设计系统保持一致。仅当用户明确要求使用其他主题时才跳过此步骤。

**如果项目使用 shadcn/ui**（检查项目根目录是否存在 `components.json`），**始终使用 shadcn 主题**：

```typescript
import { shadcn } from '@clerk/ui/themes'

<ClerkProvider appearance={{ theme: shadcn }} />
```

同时在全局样式中导入 shadcn CSS：

```css
@import 'tailwindcss';
@import '@clerk/ui/themes/shadcn.css';
```

> **Core 2 ONLY (skip if current SDK):** 从 `@clerk/themes` 和 `@clerk/themes/shadcn.css` 导入：
>
> ```typescript
> import { shadcn } from '@clerk/themes'
> ```
>
> ```css
> @import '@clerk/themes/shadcn.css';
> ```

## 工作流

1. 明确自定义需求（自定义流程或外观定制）
2. 对于自定义流程：检查 SDK 版本 → 阅读对应的 `core-2/` 或 `core-3/` 参考文件
3. 对于外观定制：使用 WebFetch 查阅上方对应的官方文档
4. 将 `appearance` 属性应用到你的 Clerk 组件，或使用 Hook 构建自定义流程

## 常见陷阱

| 问题 | 解决方案 |
| --- | --- |
| 颜色未生效 | 使用 `colorPrimary`，而非 `primaryColor` |
| Logo 未显示 | 将 `logoImageUrl` 放在 `options: {}` 内（Core 2 中为 `layout: {}`） |
| 社交登录按钮样式不对 | 在 `options`（Core 2 中为 `layout`）中添加 `socialButtonsVariant: 'iconButton'` |
| 样式未生效 | 使用 `appearance` 属性，而非直接写 CSS（除非采用 bring-your-own-css 方案） |
| Hook 返回的数据结构不同 | 检查 SDK 版本——Core 2 和当前版本的 `useSignIn`/`useSignUp` API 完全不同 |

## 另请参阅

- `clerk-setup` - 初始 Clerk 安装
- `clerk-nextjs-patterns` - Next.js 模式
- `clerk-orgs` - B2B 组织管理
