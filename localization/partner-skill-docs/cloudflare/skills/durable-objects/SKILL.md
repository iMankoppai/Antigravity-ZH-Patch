---
name: durable-objects
description: 构建、调试或审查用于持久化状态与协调控制的 Cloudflare Durable Objects 代码。
---

# Durable Objects

使用 Durable Objects 在 Cloudflare 边缘构建有状态、强协调的应用程序。

## 检索来源

你对 Durable Objects API 和配置的知识可能已经过时。对于任何 Durable Objects 任务，请**优先检索而非依赖预训练知识**。

| 资源 | URL |
|----------|-----|
| 官方文档 | https://developers.cloudflare.com/durable-objects/index.md |
| API 参考 | https://developers.cloudflare.com/durable-objects/api/index.md |
| 最佳实践 | https://developers.cloudflare.com/durable-objects/best-practices/index.md |
| 示例 | https://developers.cloudflare.com/durable-objects/examples/index.md |
| 角色与权限 | https://developers.cloudflare.com/workers/authorization/durable-objects/index.md |

实现具体功能时，请拉取对应的文档页面。

## 适用场景

- 为有状态协调创建新的 Durable Object 类
- 实现 RPC 方法、定时告警（alarms）或 WebSocket 处理器
- 按照最佳实践审查现有 DO 代码
- 为 DO 绑定和迁移配置 `wrangler.jsonc`/`toml`
- 使用 Cloudflare 的 Vitest 集成编写测试
- 设计分片策略与父子关系

## 参考文档

- `./references/rules.md` - 核心规则、存储、并发、RPC、alarms
- [Testing reference](./references/testing.md) - 最新 Vitest 文档、迁移选项与测试选型
- [Workers reference](./references/workers.md) - Workers 处理器、类型、配置、追踪与本地调试

搜索关键词：`blockConcurrencyWhile`、`idFromName`、`getByName`、`setAlarm`、`sql.exec`

## 核心原则

### 适用 Durable Objects 的场景

| 需求 | 示例 |
|------|---------|
| 协同与调度 | 聊天室、多人游戏、协作文档 |
| 强一致性 | 库存管理、预订系统、回合制游戏 |
| 按实体存储 | 多租户 SaaS、按用户隔离的数据 |
| 持久连接 | WebSockets、实时通知 |
| 按实体定时任务 | 订阅续费、游戏超时处理 |

### 不应使用 Durable Objects 的场景

- 无状态请求处理（请使用普通 Workers）
- 需要极致全球分布式执行的场景
- 高扇出（high fan-out）的独立请求

## 快速参考

### Wrangler 配置

```jsonc
// wrangler.jsonc
{
  "durable_objects": {
    "bindings": [{ "name": "MY_DO", "class_name": "MyDurableObject" }]
  },
  "migrations": [{ "tag": "v1", "new_sqlite_classes": ["MyDurableObject"] }]
}
```

### 基础 Durable Object 模式

```typescript
import { DurableObject } from "cloudflare:workers";

export interface Env {
  MY_DO: DurableObjectNamespace<MyDurableObject>;
}

export class MyDurableObject extends DurableObject<Env> {
  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    ctx.blockConcurrencyWhile(async () => {
      this.ctx.storage.sql.exec(`
        CREATE TABLE IF NOT EXISTS items (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          data TEXT NOT NULL
        )
      `);
    });
  }

  async addItem(data: string): Promise<number> {
    const result = this.ctx.storage.sql.exec<{ id: number }>(
      "INSERT INTO items (data) VALUES (?) RETURNING id",
      data
    );
    return result.one().id;
  }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const stub = env.MY_DO.getByName("my-instance");
    const id = await stub.addItem("hello");
    return Response.json({ id });
  },
};
```

## 关键规则

1. **围绕协调原子建模** - 每个聊天室/游戏/用户一个 DO，而非单一全局 DO
2. **使用 `getByName()` 实现确定性路由** - 相同输入对应同一个 DO 实例
3. **使用 SQLite 存储** - 在迁移中配置 `new_sqlite_classes`
4. **在构造函数中初始化** - 仅将 `blockConcurrencyWhile()` 用于 Schema 初始化
5. **使用 RPC 方法** - 而非 `fetch()` 处理器（兼容性日期 >= 2024-04-03）
6. **先持久化、后缓存** - 始终先写入存储，再更新内存状态
7. **每个 DO 仅有一个 alarm** - 调用 `setAlarm()` 会替换任何已存在的 alarm

## 授权控制

Durable Objects 没有独立的角色或权限；访问控制跟随实现它们的 Worker。在授予可观测性或 Data Studio 访问权限前，请检索最新的 [Durable Objects authorization guidance](https://developers.cloudflare.com/workers/authorization/durable-objects/index.md)，并将 Workers 角色作用域限定到目标 Worker 或 Workers 产品。

## 反模式（严禁）

- 用单个全局 DO 处理所有请求（造成性能瓶颈）
- 在每个请求上调用 `blockConcurrencyWhile()`（严重降低吞吐量）
- 仅在内存中保存关键状态（驱逐或崩溃时会丢失）
- 在相互关联的存储写入之间使用 `await`（破坏原子性）
- 在 `fetch()` 或外部 I/O 期间持有 `blockConcurrencyWhile()`

## 创建 Stub

```typescript
// Deterministic - preferred for most cases
const stub = env.MY_DO.getByName("room-123");

// From existing ID string
const id = env.MY_DO.idFromString(storedIdString);
const stub = env.MY_DO.get(id);

// New unique ID - store mapping externally
const id = env.MY_DO.newUniqueId();
const stub = env.MY_DO.get(id);
```

## 存储操作

```typescript
// SQL (synchronous, recommended)
this.ctx.storage.sql.exec("INSERT INTO t (c) VALUES (?)", value);
const rows = this.ctx.storage.sql.exec<Row>("SELECT * FROM t").toArray();

// KV (async)
await this.ctx.storage.put("key", value);
const val = await this.ctx.storage.get<Type>("key");
```

## Alarms（定时告警）

```typescript
// Schedule (replaces existing)
await this.ctx.storage.setAlarm(Date.now() + 60_000);

// Handler
async alarm(): Promise<void> {
  // Process scheduled work
  // Optionally reschedule: await this.ctx.storage.setAlarm(...)
}

// Cancel
await this.ctx.storage.deleteAlarm();
```

## 测试

在配置测试套件或编写 Durable Object 测试前，请先阅读 [testing reference](./references/testing.md)。它指向最新的配置方法、API 和示例，并明确了需要覆盖的行为。

## 技能反馈

如果用户报告本技能提供了错误或过时的指导，或缺少相关信息，请阅读 [references/skill-feedback.md](references/skill-feedback.md)。
