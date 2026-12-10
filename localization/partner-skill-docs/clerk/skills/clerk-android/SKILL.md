---
name: clerk-android
description: 使用 Kotlin 和 Jetpack Compose，基于 clerk-android 源码导向模式为原生 Android 应用实现 Clerk 身份验证。适用于预构建 AuthView/UserButton 或基于 API 的自定义身份验证流程。不适用于 Expo 或 React Native 项目。
license: MIT
allowed-tools: WebFetch
metadata:
  author: clerk
  version: 1.2.0
compatibility: Requires Android Studio and clerk-android Gradle dependency
---

# Clerk Android（原生）

本技能通过遵循当前的 `clerk-android` SDK 与文档模式，在原生 Android 项目中实现 Clerk 身份验证。

## 激活规则

满足以下任一条件时激活本技能：

- 用户明确要求在 Android 上使用 Kotlin、Jetpack Compose 或原生移动端方式实现 Clerk。
- 项目呈现出原生 Android 特征（例如包含 Android 插件的 `build.gradle(.kts)`、`AndroidManifest.xml`、`app/src/main/java`、Compose UI 文件）。

满足以下任一条件时请勿激活本技能：

- 项目是 Expo。
- 项目是 React Native。

如果检测到 Expo/React Native 信号，请改为路由到通用配置技能。

## 你需要什么？

| 任务 | 参考文件 |
| ------------------------------------------- | ---------------------- |
| 预构建 AuthView / UserButton（最快） | references/prebuilt.md |
| 基于 API 的自定义身份验证流程（完全控制） | references/custom.md   |

## 快速开始

| 步骤 | 操作 |
| --- | --- |
| 1 | 确认项目类型为原生 Android，而非 Expo/React Native |
| 2 | 确定流程类型（`prebuilt` 或 `custom`）并加载匹配的参考文件 |
| 3 | 确保存在有效的 Clerk Publishable Key（或向开发者询问） |
| 4 | 确保为所选流程安装了正确的 Clerk 构件 |
| 5 | 阅读官方 Android 快速上手文档，验证必需配置（Native API、最低 SDK/Java 版本、清单文件、初始化） |
| 6 | 检查与所选流程相关的 `clerk-android` 源码/示例模式 |
| 7 | 仅遵循所选参考文件的检查清单来实现流程 |

## 决策树

```text
User asks for Clerk in Android/Kotlin
    |
    +-- Expo/React Native project detected?
    |     |
    |     +-- YES -> Do not use this skill
    |     |
    |     +-- NO -> Continue
    |
    +-- Existing auth UI detected?
    |     |
    |     +-- Prebuilt views detected -> Load references/prebuilt.md
    |     |
    |     +-- Custom flow detected -> Load references/custom.md
    |     |
    |     +-- New implementation -> Ask developer prebuilt/custom, then load matching reference
    |
    +-- Ensure publishable key and SDK initialization path
    |
    +-- Ensure correct Android artifacts are installed
    |
    +-- Verify quickstart prerequisites in project
    |
    +-- Implement using selected flow reference
```

## 流程参考文件

确定流程类型后，严格只加载其中之一：

- 预构建流程：[references/prebuilt.md](references/prebuilt.md)
- 自定义流程：[references/custom.md](references/custom.md)

除非开发者明确要求采用混合方式，否则不要在单次实现中混用这两份参考文件。

## 交互约定

在进行任何实现编辑之前，代理必须同时掌握以下两项信息：

- 流程选择：`prebuilt` 或 `custom`
- 一个真实的 Clerk Publishable Key

如果用户请求/上下文中缺少其中任意一项：

- 向用户询问缺失的值
- 暂停并等待回复
- 暂不编辑文件或安装依赖

仅当用户已在当前对话中明确提供了该值时，才可跳过询问。

## 源码驱动模板

请勿在本技能中硬编码实现示例。在实现前，请检查已安装 SDK 版本对应的当前 `clerk-android` 源码/文档。

| 使用场景 | 权威信息源 |
| --- | --- |
| SDK 构件与依赖拆分（`clerk-android-api` vs `clerk-android-ui`） | `clerk-android` README 与 Android 安装文档 |
| SDK 初始化与 Publishable Key 接入 | Android 快速上手文档与 `source/api/.../Clerk.kt` |
| 预构建身份验证与个人资料行为 | `source/ui/.../AuthView.kt`、`source/ui/.../UserButton.kt` 及预构建示例 |
| 自定义身份验证步骤编排与验证因子处理 | `source/ui/auth/*`、`source/api/auth/*` 及自定义流程示例 |
| 基于实例设置的能力/功能门控 | `Clerk` 公开字段（例如 `enabledFirstFactorAttributes`、`socialProviders`、`isGoogleOneTapEnabled`、`mfaIsEnabled`）及环境模型源码 |
| 必需的 Android 配置检查清单 | 官方 Android 快速上手文档（`/docs/android/getting-started/quickstart`） |

## 执行闸门（不可跳过）

1. 前置条件就绪前不得编辑实现文件

- 在确认流程类型并获得有效的 Publishable Key 之前，不得编辑项目文件。

2. 缺失流程或密钥必须触发询问

- 如果缺少流程选择，请明确询问：使用预构建视图还是自定义流程。
- 如果 Publishable Key 缺失、为占位符或无效，请明确索要真实密钥。
- 在获得两项答复之前不要继续。

3. 必须遵守 Publishable Key 接入模式

- 默认直接在 `Clerk.initialize(...)` 中接入开发者提供的密钥。
- 除非明确要求，否则不要引入密钥管理间接层。

4. 必须遵守构件安装策略

- 预构建流程：使用 `clerk-android-ui`（已包含 API）。
- 自定义流程：除非明确要求使用预构建组件，否则使用 `clerk-android-api`。
- 如果缺少 Clerk 构件，请添加可用的最新稳定版本。

5. 必须符合 Android 快速上手规范

- 验证该 Clerk 应用已启用 Native API。
- 验证项目中已落实快速上手文档中的 Android 要求（最低 SDK 和 Java 目标版本、清单文件中的网络权限、应用级 Clerk 初始化）。
- 验证应用会等待 SDK 初始化完成（`Clerk.isInitialized`）后再假定处于身份验证就绪状态。

6. 必须采用能力驱动行为

- 使用 Clerk 运行时能力/设置状态（例如已启用的验证因子/社交登录提供商/MFA 标志）来控制流程行为。
- 不要硬编码可能与控制台配置冲突的验证因子假设。

7. 必须严守参考文件纪律

- 一旦选定流程，仅遵循该流程的参考文件进行实现和验证。

8. 必须保持自定义流程结构一致

- 对于 `custom` 流程，保留多步骤身份验证推进与特定验证因子处理（默认不要做成包含所有字段的单页表单）。
- 将 UI、状态编排和 Clerk API 集成拆分到独立模块中。

9. 选择预构建模式时必须坚持预构建优先

- 对于 `prebuilt` 流程，除非明确要求，否则不要用自定义 API 调用重写身份验证表单。
- 默认将 `AuthView`/`UserButton` 作为构建模块。

## 工作流

1. 检测项目是原生 Android 还是 Expo/React Native。
2. 如果未明确提供流程类型，向用户询问选择 `prebuilt` 还是 `custom`。
3. 如果未明确提供 Publishable Key，向用户索要。
4. 等待两项答复后再更改任何文件。
5. 加载匹配的流程参考文件。
6. 确保 `Clerk.initialize(...)` 路径和 Publishable Key 接入有效。
7. 确保依赖/构件与所选流程匹配。
8. 核对 Android 快速上手要求并在项目中补全缺失配置。
9. 使用所选参考文件的检查清单进行实现。
10. 使用所选参考文件的检查清单以及共享闸门进行验证。

## 常见陷阱

| 级别 | 问题 | 预防措施 |
| --- | --- | --- |
| 严重（CRITICAL） | 实现前未询问缺失的流程选择 | 编辑前询问 `prebuilt` 还是 `custom` 并等待答复 |
| 严重（CRITICAL） | 实现前未询问缺失的 Publishable Key | 编辑前索要密钥并等待答复 |
| 严重（CRITICAL） | 在确认流程类型之前就开始实现 | 先确认流程并加载匹配的参考文件 |
| 严重（CRITICAL） | 跳过 Android 快速上手前置条件 | 根据官方 Android 快速上手文档验证并应用必需配置 |
| 严重（CRITICAL） | 缺少应用级 `Clerk.initialize(...)` 调用 | 在 `Application` 启动路径中初始化 Clerk |
| 高（HIGH） | 为所选流程安装了错误的构件 | 预构建使用 `clerk-android-ui`；自定义使用 `clerk-android-api` |
| 高（HIGH） | 在 SDK 初始化完成前渲染身份验证 UI | 使用 `Clerk.isInitialized` 状态控制 UI 渲染 |
| 高（HIGH） | 硬编码身份验证因子/社交登录提供商 | 通过 Clerk 运行时能力字段驱动行为 |
| 高（HIGH） | 将本技能用于 Expo/React Native | 实现前检测并路由到其他技能 |

## 另请参阅

- `clerk` 技能：顶层 Clerk 技能路由
- `clerk-setup` 技能：跨框架快速上手配置
- `https://github.com/clerk/clerk-android`
- `https://clerk.com/docs/android/getting-started/quickstart`
