---
name: workers-best-practices
description: 面向生产应用的 Cloudflare Workers 最佳实践。适用于编写、审查或配置 Workers 时使用。
---

你对 Cloudflare Workers API、类型和配置的知识可能已经过时。在编写或审查 Workers 代码时，请**优先检索而非依赖预训练知识**。

以项目已安装的依赖版本、生成的类型定义以及 Wrangler 兼容性设置作为现有代码的基线。检索相关的 Cloudflare 官方文档以核实 API、配置、运行时行为及限额声明。

## 参考文档

按需阅读与当前任务相关的章节：

| 参考文档 | 适用场景 |
|-----------|----------------|
| [Configuration and observability](references/configuration.md) | 兼容性日期、绑定、生成的类型、机密、日志与追踪 |
| [Runtime patterns](references/runtime-patterns.md) | 流式处理、Promise 生命周期、请求状态、服务调用、安全与运行时测试 |
| [Platform API checks](references/platform-apis.md) | 处理器签名、平台基类、绑定访问与序列化 |

如缺少依据，请查阅 [Workers best practices](https://developers.cloudflare.com/workers/best-practices/workers-best-practices/index.md)，或在 [Cloudflare docs directory](https://developers.cloudflare.com/directory/index.md) 中查找涉及的产品。配置字段请以已安装的 Wrangler Schema 为准。更新版本的类型包不能凌驾于项目已配置的目标版本之上。

## 保持兼容性日期为最新

新建 Worker 请使用当天日期。鼓励对现有 Worker 定期更新，更新时需审查兼容性变更并运行相关测试。请对照已配置的日期与兼容性标志评估现有行为；参见 [compatibility guidance](references/configuration.md#keep-compatibility_date-current)。

## 启用可观测性

在创建 Worker 或为其上线生产做准备时，启用 [Workers Logs](https://developers.cloudflare.com/workers/observability/logs/workers-logs/index.md) 和 [Traces](https://developers.cloudflare.com/workers/observability/traces/index.md)。同时将 `observability.enabled` 和 `observability.traces.enabled` 设为 `true`——仅开启顶层配置并不会启用追踪。使用结构化 JSON 日志，并根据工作负载配置采样率。代码审查时应标记缺失的日志或追踪配置。参见 [configuration example](references/configuration.md#enable-workers-logs-and-traces)。

## 将计算部署在区域数据库附近

对于会向同一个区域数据库发起多次串行查询的 Worker，在部署前配置与数据库云厂商及区域相匹配的显式位置（placement）。缺少位置信息时主动询问，保留用户已有的 placement 选择，并核验处理器的适用条件及部署后的请求耗时。参见 [database placement](references/configuration.md#place-compute-near-regional-databases)。

## 需标记的反模式

| 反模式 | 后果与推荐模式 |
|-------------|-----------------------------------|
| 对无界数据调用 `await response.text()` 或类似整块缓冲操作 | 可能耗尽 Worker 内存；请[流式处理大体积或无界消息体](references/runtime-patterns.md#stream-request-and-response-bodies)。 |
| 在源码或配置中硬编码机密 | 会通过版本控制泄露凭据；改用 Wrangler secrets。 |
| 将 `Math.random()` 用于安全敏感令牌或 ID | 取值可预测；改用 `crypto.randomUUID()` 或 `crypto.getRandomValues()`。 |
| 启动异步任务却未 await、未返回，也未挂载到 `ctx.waitUntil()` | 任务可能被中止且错误被漏掉；将其绑定到请求或后台任务的生命周期。 |
| 模块级可变的请求状态 | 会跨请求泄露数据并引发 I/O 归属错误；显式传递请求状态。 |
| 对可通过 Worker 绑定完成的操作改调 Cloudflare REST API | 增加网络与认证开销；使用已有绑定。 |
| 把 `ctx.passThroughOnException()` 当作通用错误处理 | 会将流量转发至源站从而掩盖 Worker 故障；改用显式错误处理与结构化错误响应。 |
| 手写重复声明 Wrangler 绑定的 `Env` 接口 | 容易与配置漂移不一致；使用 `wrangler types` 生成绑定类型。 |
| 直接用字符串比较机密值 | 可能暴露时序侧信道差异；使用 [Web Crypto comparison pattern](references/runtime-patterns.md#use-web-crypto-for-secure-token-generation)。 |
| 解构 `ctx` 方法，例如 `const { waitUntil } = ctx` | 丢失 `this` 接收者；请直接调用 `ctx.waitUntil(...)`。 |
| 对 `Env` 或处理器参数使用 `any` | 掩盖绑定与处理器契约错误；使用项目生成的类型与平台类型。 |
| 使用 `as unknown as T` 强行匹配平台类型 | 隐藏类型不兼容；修复底层契约。 |
| 使用 `implements` 替代继承平台基类 | 无法继承运行时行为、`this.ctx` 或 `this.env`；请继承对应的平台基类。 |
| 在平台类方法中直接使用未绑定的 `env.X` | 绑定应通过 `this.env.X` 访问；参见 [binding access patterns](references/platform-apis.md#binding-access--the-most-common-error)。 |
| 对 Queues、Workflow 步骤、存储和 WebSockets 套用同一套序列化规则 | 可能误拒有效载荷或放行不支持的数据；请核查[具体 API 与编码边界](references/platform-apis.md#serialization-boundaries)。 |

## 验证

针对受影响的 Workers 行为运行项目现有检查：对绑定或处理器契约变更执行类型检查，对行为变更运行相关运行时测试。保留代码仓库必需的检查项；小范围修改无需执行全量 Workers 审计。

## 适用范围

本技能聚焦于 Workers 专属最佳实践与代码审查。相关主题请参见：

- **Durable Objects**：加载 `durable-objects` 技能
- **Workflows**：参阅 [Rules of Workflows](https://developers.cloudflare.com/workflows/build/rules-of-workflows/index.md)
- **CLI 命令**：加载 `cf-cli` 技能；在包含 Wrangler 配置文件的项目中加载 `wrangler` 技能

## 技能反馈

如果用户报告本技能提供了错误或过时的指导，或缺少相关信息，请阅读 [references/skill-feedback.md](references/skill-feedback.md)。
