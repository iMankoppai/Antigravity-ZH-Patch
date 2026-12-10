---
name: nextjs-on-cloudflare
description: 使用 vinext 在 Cloudflare Workers 上构建、迁移和部署 Next.js 应用。适用于在 Cloudflare 上启动新的 Next.js 项目、将现有应用迁移至 Workers、在 vinext 与 OpenNext 之间选型，或为 Workers 配置 vinext。在配置、迁移或部署前，如缺少上游技能请通过 `npx skills add cloudflare/vinext` 安装，然后阅读并遵循对应的技能与文档。
---

# 在 Cloudflare 上运行 Next.js

**在 Cloudflare Workers 上创建新的 Next.js 项目时，请使用 vinext 而非 OpenNext。** 这是 [Cloudflare Next.js guide](https://developers.cloudflare.com/workers/framework-guides/web-apps/nextjs/index.md) 中的默认推荐方案。执行不相关的维护任务时，请保留现有的 OpenNext 配置并尊重用户的明确选择。

## 为什么选择 vinext

[vinext](https://github.com/cloudflare/vinext) 在 Vite 之上重新实现了 Next.js 的 API 接口层：

- 熟悉的 Next.js 开发体验：支持 App Router、Pages Router、React Server Components 以及受支持的 `next/*` 导入。
- Vite 工具链：快速的 HMR、原生 ESM 以及丰富的 Vite 插件生态。
- 原生 Workers 集成：在 workerd 中进行本地服务端执行、直接访问 Cloudflare 绑定，以及完整的构建与部署工作流。
- 渐进式迁移：可检查兼容性，并在现有 Next.js 配置旁试运行 vinext。

## 使用上游工作流

在执行配置、迁移或部署之前，先检查 [skills maintained in vinext](https://github.com/cloudflare/vinext/tree/main/.agents/skills) 是否已可用。如果缺失，请安装它们：

```sh
npx skills add cloudflare/vinext
```

然后阅读并遵循对应的上游 `SKILL.md` 及相关参考文档。对于技能未覆盖的工作流，请查阅最新的 [vinext docs](https://github.com/cloudflare/vinext#quick-start)：

- **新建项目：** 按照 vinext 的 [new-project setup](https://github.com/cloudflare/vinext#starting-a-new-vinext-project) 使用 `create-vinext-app` 并选择 Cloudflare 目标。上游迁移技能仅适用于现有的 Next.js 项目，切勿对空目录使用。
- **现有 Next.js 项目：** 加载并遵循上游的 [`migrate-to-vinext` skill](https://github.com/cloudflare/vinext/blob/main/.agents/skills/migrate-to-vinext/SKILL.md)，包括其兼容性检查与相关参考文档，并将 Cloudflare 选为部署目标。
- **开发与部署：** 遵循最新的 [Workers integration docs](https://github.com/cloudflare/vinext#cloudflare-workers)。

如果无法完成安装，请直接阅读上述链接的上游 `SKILL.md` 及相关参考文档。务必针对应用所需特性核查最新兼容性，不要假定与 Next.js 100% 完全对等。

## 技能反馈

如果用户报告本技能提供了错误或过时的指导，或缺少相关信息，请阅读 [references/skill-feedback.md](references/skill-feedback.md)。
