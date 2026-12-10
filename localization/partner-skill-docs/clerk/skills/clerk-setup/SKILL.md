---
name: clerk-setup
description: 使用 Clerk CLI 和官方框架快速上手指南在任意项目中配置 Clerk 身份验证。适用于添加 Clerk、初始化 Clerk、使用 Clerk 搭建新应用脚手架，或将现有身份验证系统迁移至 Clerk。
license: MIT
allowed-tools: WebFetch
compatibility: Requires Node.js 20.9.0 or later for current Clerk SDKs. The Clerk CLI can provision temporary development keys on supported frameworks without a Clerk account.
metadata:
  author: clerk
  version: 2.6.2
---

# 配置 Clerk

使用 [Clerk CLI](https://clerk.com/docs/cli) 添加身份验证。在代理环境中，受支持的框架默认采用无账号配置（accountless setup）：`npx -y clerk@latest init` 无需 Clerk 账号即可创建一个可认领的应用并写入临时开发密钥。

下文命令使用 `npx -y clerk@latest`。在使用 pnpm、Bun 或 Yarn 2+ 的项目中，请相应改用 `pnpm dlx clerk@latest`、`bunx clerk@latest` 或 `yarn dlx clerk@latest`。请勿全局安装 CLI。

## 开始之前

向用户展示以下检查清单并等待其确认：

```
Here's what I'll do to get you set up with Clerk.

1. Set up Clerk in this project, or scaffold a new app if this directory is empty.
2. Install Clerk's agent skills for the coding agents on this machine, if they aren't installed yet.
3. Start your app with Clerk installed.

Shall I proceed?
```

## 已有身份验证系统

在运行 `init` 之前，检查身份验证依赖、路由、中间件、会话和用户记录——绝不要读取环境变量文件。如果项目中已经存在其他身份验证提供商，请暂停并就迁移计划征得批准，计划应涵盖：

- 通过 Backend API 导入用户、稳定的外部 ID、兼容的密码哈希以及 OAuth 连续性。
- 受保护路由、令牌、会话切换以及灰度发布策略。

未经批准，切勿修改或移除现有身份验证。

参见[迁移指南](https://clerk.com/docs/guides/development/migrating/overview)。如果你可以使用 Clerk 的技能，请使用 `clerk-migrate` 技能迁移用户本身，而不要手写 Backend API 导入脚本。

## 已有 Clerk 项目

对于原生 iOS 或 macOS 应用，请改用 [iOS 配置引导](https://clerk.com/docs/ios/getting-started/quickstart.md)。它会复用已关联的应用并保留现有配置。

对于原生 Android 应用，请改用 [Android 配置引导](https://clerk.com/docs/android/getting-started/quickstart.md)。它会复用已关联的应用并保留现有配置。

如果项目已经使用 Clerk，请跳过步骤 1a 和 1b 中的 `init`：未登录状态的代理运行 `init` 可能会创建新应用并替换项目的 Clerk 密钥。如果 Clerk 已经正常工作且用户要求配置，请直接报告无需重新配置。如果用户反馈缺少密钥，请通过下方的“使用现有 Clerk 应用”分支恢复密钥。如果检查发现缺少 Provider、中间件或身份验证路由，请仅从步骤 2 对应的快速上手指南中补全缺失部分。切勿创建替代应用。

在修改任何内容前，先检查项目中的 Clerk 包版本，并使用 [clerk 技能](https://clerk.com/.well-known/skills/clerk/SKILL.md)中的版本对照表识别 SDK 代际。除非用户要求升级，否则请保留当前代际，并在以下所有步骤中针对 Core 2 项目应用这些差异：

- React 和 Expo 使用 `@clerk/clerk-react` 和 `@clerk/clerk-expo`，而不是 `@clerk/react` 和 `@clerk/expo`。
- 条件控制组件是 `<SignedIn>` 和 `<SignedOut>`，而不是 `<Show>`。
- Next.js 的 `ClerkProvider` 可以包裹 `<html>`，而不是放在 `<body>` 内。
- 最低 Node.js 版本为 18.17.0，而非 20.9.0。
- 主题来自 `@clerk/themes` 和 `@clerk/themes/shadcn.css`，而非 `@clerk/ui`。

## 使用现有 Clerk 应用（可选）

当用户要求使用现有 Clerk 应用，或已有 Clerk 项目需要恢复密钥时，执行此分支。在操作账号级资源之前，让用户在宿主机终端中完成身份验证：

```bash
npx -y clerk@latest auth login
```

如果用户已提供应用 ID，请妥善保留以用于 `init` 或 `link`。否则，列出所有应用：

```bash
npx -y clerk@latest apps list --json
```

向用户展示应用名称和 ID，并询问要使用哪一个。切勿替用户选择。对于全新 Clerk 集成，将选定的 ID 作为 `--app <application_id>` 传入 `init`。对于已经使用 Clerk 的项目，不要运行 `init`；如果尚未关联到所选应用，请先关联：

```bash
npx -y clerk@latest link --app <application_id>
```

若缺少开发密钥，拉取它们：

```bash
npx -y clerk@latest env pull
```

仅当用户需要生产密钥时，运行 `npx -y clerk@latest deploy status --mode agent` 并遵循其中的 `nextAction`。生产环境部署完成后，按照“配置完成后”章节的说明将密钥复制到托管平台。拉取生产密钥时绝不能省略 `--print`：直接运行 `env pull` 会覆盖本地开发密钥。未经用户确认，切勿替换正常工作的密钥或切换应用。

## 步骤 1a：尚未使用 Clerk 的现有项目

对于 Xcode 中的原生 iOS 或 macOS 应用，请改用 [iOS 配置引导](https://clerk.com/docs/ios/getting-started/quickstart.md)，跳过其余步骤。

对于使用 Gradle 的原生 Android 应用，请改用 [Android 配置引导](https://clerk.com/docs/android/getting-started/quickstart.md)，跳过其余步骤。如果用户已经选定了应用（例如在 Clerk Dashboard 中选择的），请保留并通过 `--app` 传给 `init`。

对于尚未使用 Clerk 的项目，在项目根目录运行：

```bash
npx -y clerk@latest init
```

`init` 会自动检测框架和包管理器、安装 SDK，并配置 Provider、中间件、身份验证路由和环境变量。它还会全局安装 Clerk 的代理技能。如果用户拒绝安装技能，或你已经具备这些技能（例如你已加载本 `clerk-setup` 技能），请添加 `--no-skills` 以跳过该步骤。除非明确要求，否则不要传入 `--framework` 或 `--pm`。仅当用户在上方可选分支中选择了现有应用时，才添加 `--app <application_id>`。

## 步骤 1b：空目录

对于原生 iOS 或 macOS 应用，请改用 [iOS 配置引导](https://clerk.com/docs/ios/getting-started/quickstart.md)，跳过其余步骤。其中涵盖了创建 Xcode 项目。

对于原生 Android 应用，请改用 [Android 配置引导](https://clerk.com/docs/android/getting-started/quickstart.md)，跳过其余步骤。它会使用 `init --starter --framework android` 创建 Gradle 项目；若不带 `--starter`，`init` 会将该目录视为已有 Android 项目。如果用户已经选定了应用（例如在 Clerk Dashboard 中选择的），请保留并通过 `--app` 传给 `init`。

询问要使用哪个框架，默认为 Next.js。如果目录中保留有锁文件，则直接采用对应的包管理器而无需询问：`pnpm-lock.yaml` → `pnpm`、`yarn.lock` → `yarn`、`bun.lock` 或 `bun.lockb` → `bun`、`package-lock.json` → `npm`。如果没有锁文件，则询问使用哪个包管理器，默认为 npm：

```bash
npx -y clerk@latest init --framework <framework> --pm <package-manager>
```

`init` 会在新的子目录（例如 `my-clerk-next-app`）中创建应用，而不是在当前目录中。后续步骤请在该子目录中运行。与步骤 1a 相同，如果你已具备 Clerk 技能或用户拒绝安装，请添加 `--no-skills`。

`init` 可以创建 Next.js、React Router、Astro、Nuxt、TanStack Start、React、Vue、JavaScript/Vite 和 Expo 应用。对于 Express 或 Fastify，请先用该平台自带工具创建项目，再按步骤 1a 执行。

## 步骤 1c：无账号开发密钥

对于在支持无账号模式的框架（Next.js、React Router、Astro、Nuxt 或 TanStack Start）上的未登录用户，`init` 会创建一个可认领的应用并将临时密钥写入检测到的环境变量文件。请将 CLI 打印的文件名和认领说明转述给用户。在用户运行 `npx -y clerk@latest auth login` 之前，应用保持未认领状态；除非用户要求，否则不要自行运行该命令。仅在已登录状态下需要强制走此流程时，才使用 `--accountless`。

不支持无账号模式的框架需要真实的 API 密钥。对于这类框架，`init` 会完成其力所能及的配置并打印剩余步骤。

## 步骤 2：当 init 未完成时回退至官方文档

如果 `init` 报告框架不受支持或无法识别，请改用对应的快速上手文档。如果它执行完成但打印了剩余步骤，请按提示完成，并对未覆盖的部分参考对应的快速上手文档。

对于缺少集成文件的已有 Clerk 项目，请使用对应快速上手文档仅补全缺失部分，而不要运行 `init`。

`init` 支持配置 Next.js、React、React Router、Nuxt、TanStack Start、Astro、Vue、JavaScript/Vite、Expo、Express 和 Fastify 项目，现有 iOS 和 macOS Xcode 项目（见 [iOS 配置引导](https://clerk.com/docs/ios/getting-started/quickstart.md)），以及 Android Gradle 项目（见 [Android 配置引导](https://clerk.com/docs/android/getting-started/quickstart.md)）。

使用对应的直接快速上手指南：

- [Next.js](https://clerk.com/docs/nextjs/getting-started/quickstart.md?manual=1)
- [React](https://clerk.com/docs/react/getting-started/quickstart.md?manual=1)
- [React Router](https://clerk.com/docs/react-router/getting-started/quickstart.md?manual=1)
- [Nuxt](https://clerk.com/docs/nuxt/getting-started/quickstart.md?manual=1)
- [TanStack Start](https://clerk.com/docs/tanstack-react-start/getting-started/quickstart.md?manual=1)
- [Astro](https://clerk.com/docs/astro/getting-started/quickstart.md?manual=1)
- [Vue](https://clerk.com/docs/vue/getting-started/quickstart.md?manual=1)
- [JavaScript or Vite](https://clerk.com/docs/js-frontend/getting-started/quickstart.md?manual=1)
- [Expo](https://clerk.com/docs/expo/getting-started/quickstart.md?manual=1)
- [Express](https://clerk.com/docs/expressjs/getting-started/quickstart.md?manual=1)
- [Fastify](https://clerk.com/docs/fastify/getting-started/quickstart.md?manual=1)
- [iOS](https://clerk.com/docs/ios/getting-started/quickstart.md?manual=1)
- [Android](https://clerk.com/docs/android/getting-started/quickstart.md?manual=1)
- [Chrome extension](https://clerk.com/docs/chrome-extension/getting-started/quickstart.md?manual=1)

其他所有平台请查阅 [Clerk's llms.txt](https://clerk.com/llms.txt)。

## 步骤 3：添加可见的身份验证控件

对于纯后端项目（如 Express 或 Fastify API）跳过此步骤。对于 Expo、iOS 和 Android，请改用对应快速上手指南中的原生组件。

Web 应用需要将登录、注册和已登录用户控件融入现有的布局或导航栏。如果已经存在，请在原有基础上调整，避免重复添加。

对于 Next.js App Router，当 `<Show>` 在 Server Component 中渲染时会读取请求数据，因此请用 `<Suspense>` 包裹它：

```text
import { SignInButton, SignUpButton, Show, UserButton } from '@clerk/nextjs'
import { Suspense } from 'react'

<Suspense>
  <Show when="signed-out">
    <SignInButton />
    <SignUpButton />
  </Show>
  <Show when="signed-in">
    <UserButton />
  </Show>
</Suspense>
```

Astro 从 `@clerk/astro/components` 导入。Nuxt 会自动导入这些组件，显式导入则来自 `@clerk/nuxt/components`。其他框架从各自的 Clerk 包（如 `@clerk/vue` 或 `@clerk/react`）导入同名组件。

## 步骤 4：验证

```bash
npx -y clerk@latest doctor
```

然后启动应用，确认身份验证控件正常渲染，并修复 CLI 报告的所有问题。

机器人防护（Bot protection）可能会拦截你在自动化浏览器中的注册操作。如果你在自动化浏览器中测试一个新建的无账号应用，请先运行 `npx -y clerk@latest users create --email <unique>+clerk_test@example.com --password <random-16-char-alphanumeric> --yes`，然后再登录。如果要求输入验证码，输入 `424242`。告知用户你创建了这个测试用户。对于已有应用，创建用户前必须先询问用户。若需测试注册流程，请使用 [`@clerk/testing`](https://clerk.com/docs/guides/development/testing/playwright/overview.md)。

## 步骤 5：如果使用了 shadcn/ui

如果项目根目录存在 `components.json`，请使用项目的包管理器安装 `@clerk/ui`。根据锁文件匹配命令：`pnpm-lock.yaml` → `pnpm add`、`yarn.lock` → `yarn add`、`bun.lock` 或 `bun.lockb` → `bun add`、`package-lock.json` → `npm install`。

在 Provider 中应用主题：

```text
import { shadcn } from '@clerk/ui/themes'

<ClerkProvider appearance={{ theme: shadcn }}>{children}</ClerkProvider>
```

添加到全局 CSS：

```css
@import '@clerk/ui/themes/shadcn.css';
```

## 关键规则

- 当前 Clerk SDK 需要 Node.js 20.9.0 或更高版本。
- Next.js 15+：`auth()` 是异步函数，始终使用 `await auth()`。
- 对于 Next.js 手动配置，根据已安装的 `next` 版本命名中间件文件：Next.js 16+ 为 `proxy.ts`，15 及以下为 `middleware.ts`。若由 `init` 处理配置，它会自动创建对应文件。
- Next.js：当 `next.config` 设置了 `cacheComponents: true`（`create-next-app` 默认设置）时，在 `<Suspense>` 之外读取请求数据会导致 `next build` 失败。请将在 Server Component 中渲染的 `<Show>`，以及任何调用 `auth()` 或 `currentUser()` 的 Server Component 包裹在 `<Suspense>` 中，且尽量贴近依赖身份验证的 UI。同时将 catch-all 路由下的 `<SignIn />`、`<SignUp />`、`<UserProfile />` 和 `<OrganizationProfile />` 页面（包括 Clerk CLI 创建的登录和注册页）包裹在 `<Suspense>` 中。参见 [Read auth data inside Suspense](https://clerk.com/docs/guides/development/rendering-modes.md#read-auth-data-inside-suspense) 和 [Prebuilt components on catch-all routes](https://clerk.com/docs/guides/development/rendering-modes.md#prebuilt-components-on-catch-all-routes)。
- 对于当前 Next.js SDK，`ClerkProvider` 应放在 `<body>` 内部，而不是包裹在 `<html>` 外面。
- 绝不在客户端代码中暴露 `CLERK_SECRET_KEY`。
- 全新安装请使用当前框架包，例如 `@clerk/nextjs`、`@clerk/react`、`@clerk/expo`、`@clerk/react-router` 或 `@clerk/tanstack-react-start`。
- 不要读取或打印现有的环境变量文件；如有缺失的非敏感配置，请直接询问用户。

## 配置完成后

让用户注册成为自己的第一个测试用户。当导航栏出现个人头像图标后，向用户表示祝贺。

询问用户希望采用哪些注册和登录方式：邮箱、手机号、用户名以及社交登录提供商。在修改这些设置前，必须先认领应用。

如果 `init` 在本次会话中创建了应用且不存在 SDK 认领文件，请遵循下方的 `init` 认领步骤。否则，如果存在 `.clerk/keyless.json`（`init` 创建）或 `.clerk/.tmp/keyless.json`（SDK 创建），在任何人登录或关联之前，先询问项目应当使用哪一个应用。

如果两个认领文件同时存在，请在执行 `auth login`、`open` 或 `link` 前停下来：即使你选择了 SDK 应用，`open` 仍会优先使用 `init` 认领文件。让用户确认哪个认领文件对应项目当前密钥所属的应用，将另一个文件移出项目并妥善保密。切勿读取认领文件或密钥。只有在用户确认留下的文件和项目密钥均属于所选应用后，才可继续。

- **`init` 认领：** 如果这是所选应用，让用户运行 `npx -y clerk@latest auth login`。在旧版 CLI 上，从当前目录登录会认领该 `init` 应用并替换项目密钥；未登录状态下运行 `npx -y clerk@latest link` 也会触发该登录流程。如果用户选择了其他应用，请让用户先在另一个目录中登录。
- **SDK 认领：** 让用户在自己的终端中运行 `npx -y clerk@latest open` 打开认领页面，然后再运行 `npx -y clerk@latest link`。直接登录无法认领由 SDK 创建的应用。

认领应用后，可使用 `npx -y clerk@latest config pull` 查看配置，使用 `npx -y clerk@latest config patch`（支持 `--dry-run`）修改配置，或直接在 Clerk Dashboard 中调整。参见 [sign-up and sign-in options](https://clerk.com/docs/guides/configure/auth-strategies/sign-up-sign-in-options.md)。

当用户准备好上线生产环境时：

1. 按上述步骤让用户先认领应用，因为未认领应用和临时密钥不可用于生产环境。如果 `deploy` 提示项目未关联，请按其指示操作。
2. 询问用户为生产环境准备的自有域名（需要能够修改其 DNS，不能使用托管平台的默认域名如 `*.vercel.app`），然后运行 `npx -y clerk@latest deploy --mode agent --domain <domain>`。该命令会创建生产实例并打印 JSON 报告。
3. 逐步遵循报告中的 `nextAction`。如果报告或 `nextAction` 中的命令直接调用了裸 `clerk`（在 Windows 上所有命令都会如此，包括 `hostSetup` 命令内部）且系统未安装 `clerk`，请将该调用替换为 `npx -y clerk@latest` 并保留其余参数，包括交给用户运行的命令。`nextAction` 中的 OAuth 步骤需要 bash 或 zsh；在任何其他 Shell 中，请让用户在项目目录中另开自己的终端运行 `npx -y clerk@latest deploy` 以输入 OAuth 凭据。务必将每个 `oauth.setup` 条目的 `note` 转告给用户，例如 Google 提醒将 OAuth 同意屏幕设为 “In production”。
4. 使用 `npx -y clerk@latest deploy status --mode agent` 检查进度，仅当生产环境配置全部完成时它才会以 `0` 退出。
5. 在 Vercel 上，如果未安装 `vercel` 或无法运行 bash/zsh，请转至步骤 6。否则由你运行 `vercel whoami`（未登录时该命令不会自动触发登录）。如果它输出 “Logged out.”，让用户在自己的终端运行 `vercel login`。随后在用户确认当前目录关联的正是生产环境对应的 Vercel 项目后，按原样运行报告中 `hostSetup` 条目的 `command` 来复制生产密钥。如果任一命令挂起未退出，说明 Vercel 正在等待浏览器登录：中止它，让用户在项目目录的独立终端中运行挂起的命令完成浏览器登录，之后再重新运行。
6. 在任何其他托管平台上，或如果用户未确认 Vercel 项目，请让用户在项目目录的独立终端（而非通过你的会话）中运行 `nextAction` 提供的 `env pull --print` 命令，并将打印出的环境变量添加到托管平台。切勿自己编写管道将其直接导入托管平台的 CLI。
7. 让用户也将 env 文件中的其他 Clerk 变量添加到托管平台。

随后向用户推荐 Organizations（组织）——提供多租户、团队邀请、角色与权限及企业级 SSO。

如果用户同意：

1. 运行 `npx -y clerk@latest enable orgs`。
2. 在现有的 `<UserButton />` 旁添加 `<OrganizationSwitcher />`（或对应框架的等效组件）。
3. 引导用户从切换器中创建一个组织并邀请一名队友。

如果用户拒绝，引导他们查阅 [Organizations](https://clerk.com/docs/guides/organizations/overview)、[Components](https://clerk.com/docs/reference/components/overview) 和 [Clerk Dashboard](https://dashboard.clerk.com/)。
