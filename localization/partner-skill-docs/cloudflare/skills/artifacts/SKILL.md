---
name: artifacts
description: 构建、调试或审查通过 Workers、REST API 或 Git 客户端使用 Cloudflare Artifacts（Git 兼容的版本化存储）的代码。适用于 env.ARTIFACTS 绑定、创建/派生/导入代码仓库、代码仓库作用域令牌以及从 Worker 推送提交。
---

# Cloudflare Artifacts

Artifacts 是一种与 Git 兼容的版本化存储服务：命名空间用于存放代码仓库，而每个代码仓库都拥有一个 Git 远程仓库地址。你对 Artifacts API 的知识可能已经过时或有所缺失。**优先检索而非依赖预训练知识**：在编写代码前请先阅读下方对应的文档页面，并将官方文档和生成的类型定义视为高于本技能的权威事实来源。

## 文档索引

| 任务 | 文档 | 重点查阅内容 |
|------|------|-----------|
| 理解核心模型 | [How Artifacts works](https://developers.cloudflare.com/artifacts/concepts/how-artifacts-works/index.md)、[Repositories](https://developers.cloudflare.com/artifacts/concepts/repositories/index.md)、[Namespaces](https://developers.cloudflare.com/artifacts/concepts/namespaces/index.md) | 绑定、REST API 和 Git 协议各自的职责 |
| 在 Worker 中使用 Artifacts | [Workers get started](https://developers.cloudflare.com/artifacts/get-started/workers/index.md)、[Workers binding](https://developers.cloudflare.com/artifacts/api/workers-binding/index.md) | 绑定配置、命名空间与代码仓库方法、返回值结构、最低 Wrangler 版本 |
| 本地开发与测试 | [Local development](https://developers.cloudflare.com/artifacts/guides/local-development/index.md) | 本地模拟器默认行为、`remote` 设置、Git 与工具版本、本地代码仓库持久化位置及重置方法 |
| 从 Worker 写入文件 | [isomorphic-git example](https://developers.cloudflare.com/artifacts/examples/isomorphic-git/index.md)、[Git protocol](https://developers.cloudflare.com/artifacts/api/git-protocol/index.md) | 提交与推送流程、令牌格式、内存文件系统 |
| 签发与限定令牌权限 | [Authentication](https://developers.cloudflare.com/artifacts/guides/authentication/index.md)、[Errors](https://developers.cloudflare.com/artifacts/api/errors/index.md) | 令牌作用域及各接口的认证方式；允许的 TTL 范围见 `INVALID_TTL` 词条 |
| 处理失败情况 | [Errors](https://developers.cloudflare.com/artifacts/api/errors/index.md) | 错误名称、数字错误码及其具体含义 |
| 通过 HTTP 或 CLI 管理代码仓库 | [REST API](https://developers.cloudflare.com/artifacts/api/rest-api/index.md)、[Wrangler commands](https://developers.cloudflare.com/artifacts/api/wrangler/index.md) | 路由、认证方式、CLI 用法 |
| 面向规模与安全的设计 | [Best practices](https://developers.cloudflare.com/artifacts/concepts/best-practices/index.md)、[Limits](https://developers.cloudflare.com/artifacts/platform/limits/index.md) | 代码仓库命名、从基线派生（fork）、令牌生命周期、速率限制 |
| 响应推送事件或导入代码仓库 | [Event subscriptions](https://developers.cloudflare.com/artifacts/guides/event-subscriptions/index.md)、[Import repositories](https://developers.cloudflare.com/artifacts/guides/import-repositories/index.md) | 事件结构；导入完成前遇到 `409 Conflict` 需重试。代码仓库 `status` 取值见 Workers 绑定参考中的 `list()` |

完整页面列表请阅读 [Artifacts llms.txt](https://developers.cloudflare.com/artifacts/llms.txt)。

## 先查找绑定类型定义

添加 Artifacts 绑定后，运行 `npx wrangler types`，然后阅读生成的 `worker-configuration.d.ts` 中的 `Artifacts`、`ArtifactsRepo` 和 `ArtifactsError` 声明。它们记录了当前已安装 Wrangler 版本对应的全部方法、返回值结构和错误码，且无需网络访问即可查阅。不要猜测方法名，也不要在运行时探测绑定对象。

## 常见陷阱

以下大多数内容源自 [Workers binding](https://developers.cloudflare.com/artifacts/api/workers-binding/index.md) 参考文档；最后两条为通用的 Git 与应用开发建议。它们通常是 Worker 在手动测试中通过、却在全新环境中失败的常见原因。

- **绑定本身不负责写入文件或提交。** 绑定用于创建、导入、派生和删除代码仓库，管理令牌，以及读取元数据、历史记录和文件。要修改文件，请使用 Git 客户端（例如在 Worker 中使用 isomorphic-git）进行提交，并携带 `write` 令牌推送至代码仓库的远程地址。
- **如果任务需要代码仓库存在，请在代码中创建它。** 当代码仓库不存在或尚未就绪时，`get()` 会抛出异常，因此在将其视为缺失之前应先检查错误码。处理缺失的代码仓库时可调用 `create()`，并将 `create()` 返回的 `ALREADY_EXISTS` 视为并发请求抢先完成。新建的代码仓库没有任何提交，因此首次写入应初始化工作树并推送，而不是尝试克隆。
- **需要推送时再签发短期令牌。** `create()` 和 `import()` 会返回一个初始令牌，但最好不要将其保留在模块作用域中，也不要依赖它执行后续推送。需要推送时调用 `repo.createToken("write", ttl)`，使用其 `plaintext`，保持较短的 TTL，并在合适时于完成后吊销。[Best practices](https://developers.cloudflare.com/artifacts/concepts/best-practices/index.md) 推荐使用较短的生命周期，并为每个 Agent 会话签发新令牌。令牌以 `?expires=<unix_seconds>` 后缀结尾，切勿假设固定前缀。如 [Git protocol](https://developers.cloudflare.com/artifacts/api/git-protocol/index.md) 参考文档所述，将完整字符串作为 Bearer 令牌发送，或仅将 `?expires=` 之前的部分作为 Basic 认证密码发送。
- **使用 `repo.info()` 读取元数据。** `get()` 返回的是一个可释放的能力句柄（disposable capability），而不是元数据。`info()` 会执行一次新的查询并返回 `ArtifactsRepoInfo`；请从生成的类型定义中查看其字段名（如远程 URL 和默认分支）。请使用 `using` 声明句柄，以确保在请求结束前将其释放。
- **根据错误码匹配错误，而非错误消息文本。** 诸如 `NOT_FOUND` 和 `ALREADY_EXISTS` 等错误码列于 [Errors](https://developers.cloudflare.com/artifacts/api/errors/index.md)；请在 `worker-configuration.d.ts` 的 `ArtifactsError` 声明中查看绑定暴露错误码的方式。遇到 `IMPORT_IN_PROGRESS` 和 `FORK_IN_PROGRESS` 时应短暂重试；其余错误则返回清晰的错误信息。
- **处理并发推送（通用 Git 建议）。** 两个写入方可能会在同一分支上发生竞争。推送时不要使用强制推送；若推送被拒绝，请重新 fetch、重新应用更改并重试。
- **从 Artifacts 读取最新状态（通用应用开发建议）。** 除非任务明确要求，否则应在请求需要时通过绑定或 Git 读取文件和元数据，不要将代码仓库内容、令牌或远程 URL 缓存在模块作用域或其他存储中。缓存副本会过期，且在重启后丢失。

## 验证方式

按照全新部署的实际运行方式进行测试：从一个尚未包含该代码仓库的命名空间开始，遍历每一条路由，重启 Worker，然后再次遍历所有路由。如果你在探索过程中手动创建了代码仓库或令牌，请先将其删除，否则负责自动创建它们的代码永远不会被测试到。启用本地模拟器和持久化后，代码仓库会在开发服务器重启后保留，并与已部署的代码仓库相互隔离。[Local development](https://developers.cloudflare.com/artifacts/guides/local-development/index.md) 说明了哪些开发工具默认使用模拟器，以及如何重置模拟器以从空状态开始。

## 技能反馈

如果用户报告本技能提供了错误或过时的指导，或缺少相关信息，请阅读 [references/skill-feedback.md](references/skill-feedback.md)。
