---
name: clerk-swift
description: 使用 ClerkKitUI 预构建视图或自定义 ClerkKit 流程，在 iOS 和 macOS 原生 Swift 应用中实现 Clerk 身份验证 UI。请先通过调用 Clerk CLI 的 iOS 配置引导完成 Clerk 初始化配置。不适用于 Expo 或 React Native 项目。
license: MIT
allowed-tools: WebFetch
metadata:
  author: clerk
  version: 1.2.0
compatibility: Requires Xcode and ClerkKit Swift package
---

# Clerk Swift（原生 iOS 与 macOS）

本技能用于在原生 Swift 项目中构建 Clerk 身份验证 UI：包括预构建的 ClerkKitUI 视图，或基于 ClerkKit 的自定义流程。基础配置（SDK、系统能力、原生应用注册与 Clerk 初始化）优先执行，并拥有独立的工作流。

## 激活规则

满足以下任一条件时激活本技能：

- 用户明确要求在 iOS 或 macOS 上使用 Swift、SwiftUI、UIKit 或原生方式实现 Clerk。
- 项目呈现出原生 Swift 特征（例如 `.xcodeproj`、`.xcworkspace`、`Package.swift`、Swift target）。

满足以下任一条件时请勿激活本技能：

- 项目是 Expo。
- 项目是 React Native。

如果检测到 Expo/React Native 信号，请改路由到通用配置技能，而非本技能。

## 先完成 Clerk 配置

如果尚未配置 Clerk（没有 `clerk-ios` 包、没有 `Clerk.configure` 调用，或未选定 Clerk 应用），请在进行任何 UI 开发前先遵循 [iOS 配置引导](https://clerk.com/docs/ios/getting-started/quickstart.md)。它会使用 Clerk CLI 选择 Clerk 应用、安装 SDK、配置 Capabilities、注册原生应用，并衔接剩余的 Swift 集成工作。CLI 也会自动提供 Publishable Key，因此不要让用户手动粘贴。

如果 CLI 无法配置该项目（例如缺少 Xcode 或项目不受支持），请改用[手动 iOS 快速上手指南](https://clerk.com/docs/ios/getting-started/quickstart.md?manual=1)。

如果用户一开始就要求构建登录 UI（例如自定义流程），在配置阶段的构建检查通过后继续在此处实现。否则，当用户需要添加或修改登录 UI 时再回到本技能。

## 你需要什么？

| 任务 | 参考文件 |
| --- | --- |
| 预构建 AuthView / UserButton（最快） | references/prebuilt.md |
| 基于 API 的自定义身份验证流程（完全控制） | references/custom.md |
| 在选定流程前配置原生 Sign in with Apple | references/prebuilt.md 中 Prerequisites 下的 “Sign in with Apple”（references/custom.md 包含相同步骤） |

## 快速开始

| 步骤 | 操作 |
| --- | --- |
| 1 | 确认项目是原生 Swift，而非 Expo/React Native |
| 2 | 若尚未配置 Clerk，先遵循上方的 iOS 配置引导 |
| 3 | 确定流程类型（`prebuilt` 或 `custom`）；若未确定先询问，然后加载匹配的参考文件 |
| 4 | 检查所选流程所需的前置条件（如包产物或 Capability），仅补全缺失的定向修改 |
| 5 | 遵循所选参考文件实现流程 |
| 6 | 构建目标并汇报尚未验证的部分 |

## 决策树

```text
User asks for Clerk in Swift
    |
    +-- Expo/React Native project detected?
    |     |
    |     +-- YES -> Do not use this skill
    |     |
    |     +-- NO -> Continue
    |
    +-- Clerk set up in this project?
    |     |
    |     +-- NO -> Follow the iOS setup prompt (manual quickstart if the CLI can't)
    |     |
    |     +-- YES -> Continue
    |
    +-- Existing auth UI detected?
    |     |
    |     +-- Prebuilt views detected -> Load references/prebuilt.md
    |     |
    |     +-- Custom flow detected -> Load references/custom.md
    |     |
    |     +-- New implementation -> Ask developer prebuilt/custom, then load matching reference
    |
    +-- Make targeted prerequisite changes for the selected flow
    |
    +-- Implement using selected flow reference
```

## 流程参考文件

确定流程类型后，严格只加载其中之一：

- 预构建流程：[references/prebuilt.md](references/prebuilt.md)
- 自定义流程：[references/custom.md](references/custom.md)

除非开发者明确要求混合方式，否则不要在单次实现中混用这两份参考文件。

## 交互约定

在进行 UI 实现编辑前，代理必须明确流程选择：`prebuilt` 或 `custom`。如果缺失，先询问用户并等待回复。仅当用户在当前对话中已经选定，或现有 UI 已明确体现选择时，才可跳过询问。

## 保留已完成的配置

- 保留现有的 `Clerk.configure` 调用以及应用加载 Publishable Key 的方式（包括 plist、build setting 或其他自定义密钥加载方式）。切勿将其替换为硬编码密钥。
- 保留现有的包依赖要求、Capabilities 和 Entitlements。仅补充所选流程缺失的必需项。
- 若需在不改动任何内容的前提下检查 Clerk 与项目配置，运行 `npx -y clerk@latest doctor`。它会报告 SDK 链接、Capabilities、原生注册以及 Apple 连接状态。

## 源码驱动实现

以已安装的 `clerk-ios` 包源码作为 UI 行为参考，尤其是自定义流程。

| 使用场景 | 已安装包中的权威信息源 |
| --- | --- |
| SDK 产物、平台支持与依赖约束 | `ClerkKit` 和 `ClerkKitUI` 的包清单与目标产物定义 |
| 身份验证流程步骤编排与门控 | `ClerkKitUI` 的 `AuthView` 实现及其读取注入 Clerk 实例 `environment` 的方式 |
| 原生 Sign in with Apple | 所选流程参考文件中的 Apple 登录行为 |

## 工作流

1. 检测项目是原生 Swift 还是 Expo/React Native。
2. 如果尚未配置 Clerk，遵循 iOS 配置引导（当 CLI 无法配置时改用手动快速上手指南），然后继续。
3. 如果尚未明确流程类型，询问选择 `prebuilt` 还是 `custom`。
4. 加载匹配的流程参考文件。
5. 检查该流程的前置条件，仅做缺失的定向修改，同时保留已完成配置和自定义密钥加载逻辑。
6. 使用所选参考文件进行实现。
7. 使用所选参考文件进行验证，然后构建目标。

## 常见陷阱

| 级别 | 问题 | 预防措施 |
| --- | --- | --- |
| 严重（CRITICAL） | 尚未配置 Clerk 时手动搭建配置 | 遵循 iOS 配置引导，它会运行 Clerk CLI；仅当 CLI 无法配置项目时才使用手动快速上手指南 |
| 严重（CRITICAL） | 要求用户粘贴 Publishable Key | CLI 会在配置过程中自动提供；已有应用应保留其自身的密钥加载方式 |
| 严重（CRITICAL） | 覆盖自定义密钥加载或已有配置 | 保留现有的 `Clerk.configure`、包依赖和 Capabilities，仅补全缺失部分 |
| 严重（CRITICAL） | 在确认流程类型之前就开始实现 UI | 先确认流程并加载匹配的参考文件 |
| 严重（CRITICAL） | 未经明确要求就让自定义流程布局偏离 `AuthView` | 默认保持自定义界面在结构和步骤编排上与 `AuthView` 高度一致 |
| 严重（CRITICAL） | 将自定义身份验证折叠成包含所有字段的单页表单 | 遵循 `AuthView` 风格的多步骤推进与按步骤采集字段 |
| 严重（CRITICAL） | 不确定时凭空猜测自定义步骤顺序或门控逻辑 | 参考已安装的 `ClerkKitUI` 行为并照此实现 |
| 高（HIGH） | 在自定义流程代码中硬编码当前实例设置 | 像 `AuthView` 一样，在运行时根据注入 Clerk 实例的 `environment` 动态门控步骤 |
| 高（HIGH） | 将本技能用于 Expo/React Native | 实现前检测并路由至其他技能 |

## 另请参阅

- [iOS 配置引导](https://clerk.com/docs/ios/getting-started/quickstart.md)：使用 Clerk CLI 配置 Clerk
- `clerk` 技能：顶层 Clerk 技能路由
- `clerk-setup` 技能：非原生或跨框架配置
- `https://github.com/clerk/clerk-ios`
