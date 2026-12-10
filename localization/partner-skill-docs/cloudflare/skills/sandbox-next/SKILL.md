---
name: sandbox-next
description: 基于 @cloudflare/sandbox@next（SDK 1.0 预览版）构建或维护 Cloudflare Sandbox 应用。移植稳定版应用时请使用 sandbox-migrate-to-next。
---

# Sandbox SDK — `@next`（1.0 预览版）

基于 [Cloudflare Containers](https://developers.cloudflare.com/containers/index.md)、由 Workers 驱动的隔离 Linux 环境。

**优先参考预览版文档和已安装的 `@next` 类型定义，而非记忆。** API 会持续演进；本技能仅作为准入检查、行为契约与文档检索索引，而非完整手册。

我们建议**新项目**基于此版本线启动。仍在使用默认稳定版包的应用请使用 **`sandbox-stable`**。仅在用户明确要求时，通过 **`sandbox-migrate-to-next`** 执行迁移。

## 1. 准入检查——确认依赖包版本线

编写代码前，请先检查应用配置：

| 检查项 | 必须匹配 |
| ----- | ---------- |
| npm 依赖 | `@cloudflare/sandbox@next`（或其他预览标签） |
| 容器镜像 | 同一版本线（例如 `cloudflare/sandbox:next`、`next-python`） |

| 如果发现…… | 处理方式 |
| ------------ | ------ |
| 默认 `@cloudflare/sandbox`（无 `@next`） | **停止。** 加载 **`sandbox-stable`**。切勿应用本技能的 API。 |
| 用户希望将稳定版迁移至 `@next` | **停止。** 加载 **`sandbox-migrate-to-next`**。 |
| 仅涉及自部署的 **bridge** | Bridge 尚未纳入 1.0 预览版线。保持 bridge 使用稳定版包和镜像。[Bridge (stable)](https://developers.cloudflare.com/sandbox/sdk/bridge/index.md) |

绝不要将 `@next` Worker 依赖包与稳定版容器镜像混用（反之亦然）。

技能安装：[Agent setup](https://developers.cloudflare.com/agent-setup/index.md) · [cloudflare/skills](https://github.com/cloudflare/skills)

## 2. 行为契约——不可妥协的规则

- `sandbox.exec(argv)` 接收 **argv** 数组并在进程**启动**时 resolve。它返回的是一个**句柄（handle）**，而非已执行完毕的命令结果。
- 通过句柄方法收集结果：`output()`、`logs()`、`waitForExit()`、`waitForPort()`、`waitForLog()`、`kill(signal?)`。
- 无隐式 Shell。使用 Shell 语法必须显式指定 Shell，例如 `["/bin/bash", "-lc", script]`。
- 每次启动彼此独立。某次 `exec` 中的 `cd` / `export` 对下一次调用不可见。请为每次启动单独传入 `cwd` 和 `env`，或合并到同一个 Shell 脚本中执行。
- 进程句柄**没有 stdin**。交互式场景请使用终端（`createTerminal` + `connect`）。
- 本地等待的 `timeout` / `AbortSignal` **仅取消等待本身**，不会终止进程。如需终止进程，请使用 `kill` 或 `exec` 的远程 `timeout`。
- `getProcess` / `listProcesses` / `getTerminal` / `listTerminals` **不会**启动容器；当没有运行中的容器时，它们返回 `null` / `[]`。
- 进程和终端 ID 隶属于**当前容器**，而非永久绑定到某个沙箱 ID。对于必须在容器替换后继续存活的任务，请持久化完整的任务定义（argv、cwd、env、应用状态），而不仅仅保存 ID。
- `setEnvVars` / 启动参数 `env` 中仅放置非机密配置。真实凭据保留在 Worker 中；当沙箱需要调用外部 API 时，请使用出站处理器（outbound handlers）。
- **切勿**捏造已移除的稳定版 API（核心类上的 `gitCheckout`、字符串 `exec` 自动等待完成、会话执行、`sandbox.terminal(request)`）。
- **切勿**对所有错误使用同一个重试循环（参见 Errors 文档）。

最小代码示例：

```ts
import { getSandbox, proxyToSandbox, Sandbox } from "@cloudflare/sandbox";

export { Sandbox };

const sandbox = getSandbox(env.Sandbox, "user-123");
const process = await sandbox.exec(["python3", "-c", "print(2 + 2)"]);
const result = await process.output({ encoding: "utf8" });
// result.stdout, result.exitCode
```

按任务分类的 API 文档：[references/api-quick-ref.md](references/api-quick-ref.md)

示例索引（`next` 分支）：[references/examples.md](references/examples.md)

## 3. 检索——按任务查阅文档

实现前先拉取对应页面。已安装的 `@next` 类型定义优先于猜测。

| 你需要…… | 打开 |
| ------------ | ---- |
| 了解全貌 / 选择预览版 | [1.0 preview overview](https://developers.cloudflare.com/sandbox/index.md) |
| 首个 Worker、wrangler、Dockerfile | [Get started](https://developers.cloudflare.com/sandbox/index.md) |
| `exec`、句柄、就绪检测、持久性 | [Process execution](https://developers.cloudflare.com/sandbox/index.md) |
| 进程 API 签名 | [Processes API](https://developers.cloudflare.com/sandbox/index.md) |
| 沙箱 ID 与容器及休眠/销毁关系 | [Lifecycle](https://developers.cloudflare.com/sandbox/index.md) |
| `cwd` / `env` / `setEnvVars` | [Environment](https://developers.cloudflare.com/sandbox/index.md) |
| 交互式 PTY / 浏览器终端 | [Terminals](https://developers.cloudflare.com/sandbox/index.md) · [Terminals API](https://developers.cloudflare.com/sandbox/index.md) |
| Python/JS 代码解释器 | [Interpreter](https://developers.cloudflare.com/sandbox/index.md) · [Interpreter API](https://developers.cloudflare.com/sandbox/index.md) |
| 扩展模型 | [Extensions](https://developers.cloudflare.com/sandbox/index.md) |
| 错误类与恢复策略 | [Errors](https://developers.cloudflare.com/sandbox/index.md) · [Errors API](https://developers.cloudflare.com/sandbox/index.md) |
| 常见故障排查 | [Troubleshooting](https://developers.cloudflare.com/sandbox/index.md) |
| API 总览 | [API reference](https://developers.cloudflare.com/sandbox/index.md) |
| 文件、挂载、备份、端口、隧道、`proxyToSandbox` | 共享接口的主文档（忽略仅限稳定版的 session/transport/`sandbox.terminal` 部分）：[Files](https://developers.cloudflare.com/sandbox/sdk/api/files/index.md) · [Storage / mounts](https://developers.cloudflare.com/sandbox/sdk/api/storage/index.md) · [Ports](https://developers.cloudflare.com/sandbox/sdk/api/ports/index.md) · [Tunnels](https://developers.cloudflare.com/sandbox/sdk/api/tunnels/index.md) · [Backups](https://developers.cloudflare.com/sandbox/sdk/api/backups/index.md) · [Outbound traffic](https://developers.cloudflare.com/sandbox/sdk/guides/outbound-traffic/index.md) · [Expose services](https://developers.cloudflare.com/sandbox/sdk/guides/expose-services/index.md) · [Production](https://developers.cloudflare.com/sandbox/sdk/guides/preview-urls-custom-domain/index.md) |
| 示例应用 | [examples on `next`](https://github.com/cloudflare/sandbox-sdk/tree/next/examples) |
| 仍停留在稳定版包 | **`sandbox-stable`** · [Main Sandbox docs](https://developers.cloudflare.com/sandbox/index.md) |
| 迁移现有稳定版应用 | **`sandbox-migrate-to-next`** · [Migrate](https://developers.cloudflare.com/sandbox/sdk/migrate/index.md) |

## 4. 发布前检查

- 锁文件与 Dockerfile 处于**同一个** `@next` 版本线  
- 对照已安装的 `@next` 类型通过类型检查  
- 沙箱环境变量中不含真实生产机密  
- 使用生产预览主机名 URL 模式时，自定义域名上需配置泛解析（wildcard）DNS  

## 技能反馈

如果用户报告本技能提供了错误或过时的指导，或缺少相关信息，请阅读 [references/skill-feedback.md](references/skill-feedback.md)。
