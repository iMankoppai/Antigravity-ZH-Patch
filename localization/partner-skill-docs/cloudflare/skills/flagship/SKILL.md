---
name: flagship
description: 构建、调试或审查通过 Workers、OpenFeature SDK、评估 API 或 Wrangler 使用 Cloudflare Flagship 功能开关的代码。适用于 Flagship 绑定、定向规则、百分比灰度发布与 A/B 分流、紧急开关（kill switches）、本地开关存储以及开关相关的 API 令牌。
---

# Cloudflare Flagship

Flagship 是 Cloudflare 的功能开关（feature flag）服务：应用（apps）用于对开关分组，开关拥有带类型的变体和有序的定向规则，评估会在边缘针对已传播的配置执行。你对 Flagship API 的知识可能已经过时或有所缺失。**优先检索而非依赖预训练知识**：在编写代码或命令前请先阅读下方对应的文档页面，并将官方文档和生成的类型定义视为高于本技能的权威事实来源。

## 文档索引

| 任务 | 文档 | 重点查阅内容 |
|------|------|-----------|
| 理解核心模型 | [Concepts](https://developers.cloudflare.com/flagship/concepts/index.md) | 应用、开关、变体类型、规则顺序、评估上下文、配置传播 |
| 在 Worker 中评估开关 | [Get started](https://developers.cloudflare.com/flagship/get-started/index.md)、[Configuration](https://developers.cloudflare.com/flagship/configuration/index.md)、[Binding methods](https://developers.cloudflare.com/flagship/binding/methods/index.md)、[Types](https://developers.cloudflare.com/flagship/binding/types/index.md) | 绑定配置、带类型方法与 `*Details` 方法、上下文值类型 |
| 在 Workers 外部或通过 OpenFeature 评估 | [OpenFeature SDK](https://developers.cloudflare.com/flagship/sdk/index.md)、[TypeScript server](https://developers.cloudflare.com/flagship/sdk/server-provider/index.md)、[TypeScript client](https://developers.cloudflare.com/flagship/sdk/client-provider/index.md)、[Python](https://developers.cloudflare.com/flagship/sdk/python/index.md)、[Go](https://developers.cloudflare.com/flagship/sdk/go/index.md)、[Rust](https://developers.cloudflare.com/flagship/sdk/rust/index.md) | 包名、提供程序（provider）选项、缓存、支持结构化上下文的最低版本 |
| 不使用 SDK 通过 HTTP 评估 | [Evaluation API](https://developers.cloudflare.com/flagship/reference/evaluation-api/index.md) | 标量上下文用 `GET`，结构化上下文用 `POST`，令牌权限 |
| 定向用户或渐进式灰度发布 | [Targeting rules](https://developers.cloudflare.com/flagship/targeting/index.md)、[Operators](https://developers.cloudflare.com/flagship/targeting/operators/index.md)、[Percentage rollouts](https://developers.cloudflare.com/flagship/targeting/percentage-rollouts/index.md) | 规则结构、嵌套属性路径、分桶属性、累积 A/B 阈值 |
| 通过 CLI 管理开关 | [Wrangler commands](https://developers.cloudflare.com/flagship/reference/wrangler-commands/index.md) | `--rule` 语法、`rollout`、`split`、`enable`/`disable`、`--local`、`--json` |
| 通过 HTTP 管理开关 | [API reference](https://developers.cloudflare.com/api/resources/flagship/index.md) | 应用、开关与开关变更日志端点；规则位于开关对象上。[Update flag](https://developers.cloudflare.com/api/resources/flagship/subresources/apps/subresources/flags/methods/update/index.md) 是 `PUT` 请求，会清空未传入的字段，因此写入前必须先读取开关 |
| 为 SDK 或自动化创建令牌 | [API tokens](https://developers.cloudflare.com/flagship/api-tokens/index.md) | 账户级令牌与应用作用域令牌、Evaluate 与 Read 与 Write 权限 |
| 调试意外的评估值 | [Evaluation reasons and error codes](https://developers.cloudflare.com/flagship/reference/evaluation-reasons/index.md) | `reason` 和 `errorCode` 取值 |
| 规划灰度发布与清理 | [Best practices](https://developers.cloudflare.com/flagship/best-practices/index.md)、[Limits](https://developers.cloudflare.com/flagship/reference/limits/index.md) | 灰度步骤、开关移除顺序、键名与上下文限额 |

完整页面列表请阅读 [Flagship llms.txt](https://developers.cloudflare.com/flagship/llms.txt)。添加绑定后，请运行 `npx wrangler types` 并阅读生成的 `worker-configuration.d.ts` 中的 `Flagship` 声明；它们与当前已安装的 Wrangler 版本相匹配。

## 常见陷阱

以下条目源于上述文档，通常是开关看似异常、实则完全按文档运行的常见原因。

- **在 Workers 内部请使用绑定。** 绑定会自动认证，无需 API 令牌。在 Workers 外部，请使用带 Evaluate 令牌的 OpenFeature 提供程序；在任意服务端 SDK 中进行本地评估则需要改用 Read 令牌。只有 TypeScript 服务端提供程序接受绑定：如果希望在 Worker 中使用 OpenFeature API，请将绑定传给 `FlagshipServerProvider`。切勿在面向公众的应用中引入 TypeScript 客户端提供程序：它需要 API 令牌，而该令牌会暴露在客户端代码中。
- **已知评估失败会静默返回你的默认值。** 带类型的绑定方法在遇到已知失败（例如开关缺失、类型不匹配或上下文无效）时会直接返回 `defaultValue`。意外的运行时故障仍可能抛出异常，且不带 `defaultValue` 的 `get()` 在遇到已知失败时也会抛出异常。其他客户端有所不同：Rust SDK 返回 `Result`，评估 API 的 `POST` 在上下文无效时返回 `400`。请选择安全且符合现有行为的默认值；当返回值看似不对时，使用对应的 `*Details` 方法查看 `reason` 和 `errorCode`。
- **本地开发默认以空开关存储启动。** `wrangler dev`、Vite 插件、Vitest 集成和 `cf dev` 都针对本地存储进行评估，因此在写入初始数据之前，每个开关都会返回默认值。请运行 `npx wrangler flagship flags pull <APP_ID>`、使用 `--local` 创建开关，或在绑定上设置 `"remote": true`。`pull` 会覆盖键名相同的本地开关，并写入 `.wrangler/state`（供 `wrangler dev` 和 Vite 插件 1.x 使用）。`cf dev` 和 Vite 插件 2.0 使用 `.cloudflare/state`，因此针对它们运行 `pull` 时必须传入 `--persist-to .cloudflare/state`，否则每个开关仍将返回默认值。`cf` 无法从远程应用复制开关，因此需使用 `wrangler flagship flags pull` 填充数据。在除 `pull` 之外的开关命令中，`--persist-to` 必须与 `--local` 同时使用。最低工具版本请参阅 [Configuration](https://developers.cloudflare.com/flagship/configuration/index.md)。
- **百分比灰度需要稳定的分桶值。** 分桶属性默认为 `targetingKey`。如果该属性缺失或为 `null`，每次评估都会获得随机分桶，导致同一用户在不同结果间来回跳变。每次调用都应在相同的属性名下传入相同的稳定标识符，使用 OpenFeature SDK 时请使用 `targetingKey`。
- **规则按顺序评估，未命中灰度百分比会继续向下匹配。** 第一条匹配的规则胜出。如果上下文匹配了某条规则的条件但落在其灰度百分比之外，评估会继续检查下一条规则。请将更具体的规则放在宽泛规则之前；通过 API 管理 A/B/n 分流时，请使用以 100 结尾的累积阈值，或直接使用会自动计算的 `wrangler flagship flags split`。
- **变更最长需要 30 秒才能传播生效。** 不要指望紧接着的下一次评估立即反映更新；编写自动化检查脚本时应预留传播时间窗口。
- **`flags update --rule`、`rollout` 和 `split` 会替换全部规则。** `rollout` 和 `split` 会用新生成的规则覆写开关的整套规则集，且仅在现有规则包含条件时才会先提示确认；`--force` 可跳过提示。如需追加规则请使用 `--add-rule`，或使用 `rules update` 和 `rules delete` 按优先级修改单条规则。Wrangler 命令接收应用 ID 作为参数，不会从 Worker 绑定中读取它。
- **保持上下文精简且仅含 JSON 数据。** 只发送规则或分桶实际用到的属性，切勿传入敏感数据。在 TypeScript 中调用绑定时，请将 `Date` 值序列化为 ISO 8601 字符串。若上下文中缺少某个条件所依赖的属性，该条件永不匹配，即便使用 `not_equals` 等否定运算符也是如此。每个请求只需评估一次开关并复用结果，切勿在循环中重复调用。
- **禁用开关即紧急开关（kill switch）。** 被禁用的开关无论定向规则如何，始终返回其默认变体。
- **最后再删除开关。** 先禁用开关并观察是否出现异常，接着移除评估代码并部署，最后再删除开关。已被删除但仍在代码中评估的开关会静默返回默认值。

## 技能反馈

如果用户报告本技能提供了错误或过时的指导，或缺少相关信息，请阅读 [references/skill-feedback.md](references/skill-feedback.md)。
