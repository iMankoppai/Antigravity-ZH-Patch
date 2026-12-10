---
name: sandbox-stable
description: 基于稳定版 @cloudflare/sandbox 包构建或维护 Cloudflare Sandbox 应用。预览版应用请使用 sandbox-next，稳定版向预览版迁移请使用 sandbox-migrate-to-next。
---

# Sandbox SDK — 稳定版包

基于 [Cloudflare Containers](https://developers.cloudflare.com/containers/index.md)、由 Workers 驱动的隔离 Linux 环境。

**优先参考 Sandbox 主文档与已安装的稳定版类型定义，而非记忆。** 本技能仅作为准入检查、行为契约与文档检索索引，而非完整手册。

该版本线是**当前稳定版**默认 npm 包，由 [Sandbox documentation](https://developers.cloudflare.com/sandbox/index.md) 主文档描述。现有应用可以继续停留在此版本线并正常发布。

我们建议**新项目**基于 `@cloudflare/sandbox@next` 并配合 **`sandbox-next`** 启动。在条件允许时，请使用 **`sandbox-migrate-to-next`** 规划迁移，以便在 1.0 成为稳定版时做好准备。除非用户要求，否则不要强行迁移。

## 1. 准入检查——确认依赖包版本线

编写代码前，请先检查应用配置：

| 检查项 | 必须匹配 |
| ----- | ---------- |
| npm 依赖 | 默认 `@cloudflare/sandbox`（**非** `@next` 或预览标签） |
| 容器镜像 | 匹配的**稳定版**镜像（非 `cloudflare/sandbox:next`） |

| 如果发现…… | 处理方式 |
| ------------ | ------ |
| `@cloudflare/sandbox@next` 或 `next` 镜像 | **停止。** 加载 **`sandbox-next`**。 |
| 用户希望迁移到 1.0 / `@next` | **停止。** 加载 **`sandbox-migrate-to-next`**。切勿在稳定版包上混用部分预览版 API。 |
| 仅清理已弃用的稳定版 API | 留在当前技能；使用 [2026 deprecation guide](https://developers.cloudflare.com/sandbox/sdk/migrate/index.md)。这**不是**向 `@next` 迁移。 |

绝不要将稳定版 Worker 依赖包与 `@next` 容器镜像混用（反之亦然）。

技能安装：[Agent setup](https://developers.cloudflare.com/agent-setup/index.md) · [cloudflare/skills](https://github.com/cloudflare/skills)

## 2. 行为契约——不可妥协的规则

- `await sandbox.exec(command)` 接收**命令字符串**并在命令**执行完毕**时 resolve，返回缓冲后的 `stdout` / `stderr` / `exitCode`（及相关字段）。
- 长驻进程与流式任务使用**稳定版**命令 API（`startProcess`、`execStream` 及相关辅助方法），而非 `@next` 的单句柄模型。请查阅 Commands 文档，切勿在稳定版上捏造 `@next` 的 `output()` 句柄。
- **会话（Sessions）**可以在多次命令调用间保留工作目录与环境变量（默认会话 / `enableDefaultSession`、`createSession`）。当状态需要跨调用延续时，请参阅 Sessions 文档。
- 稳定版上的交互式浏览器终端通常使用 **`sandbox.terminal(request)`** 以及 session/xterm 辅助方法——除非依赖包为 `@next`，否则不要使用预览版的 `createTerminal`。
- 使用隧道或大体积/二进制流式传输时，优先采用 **RPC** 传输。HTTP/WebSocket 传输已弃用（参见下方清理指南）。
- 文件、挂载、端口、隧道、备份、生命周期与解释器：参考主文档查看签名，并以已安装的**稳定版**类型为准。
- 非机密配置放入沙箱环境变量，真实凭据保留在 Worker 中。当进程需要调用外部 API 时，请使用出站处理器（outbound handlers）。
- 使用生产预览主机名 URL 模式时，自定义域名上需配置泛解析（wildcard）DNS。
- 当依赖仍为稳定版时，**切勿**套用 `@next` 的 argv/`process.output()` API。
- 自部署的 **bridge** 保持在稳定版包与镜像上。[Bridge](https://developers.cloudflare.com/sandbox/sdk/bridge/index.md)

最小代码示例：

```ts
import { getSandbox, proxyToSandbox, Sandbox } from "@cloudflare/sandbox";

export { Sandbox };

const sandbox = getSandbox(env.Sandbox, "user-123");
const result = await sandbox.exec('python3 -c "print(2 + 2)"');
// result.stdout, result.exitCode, result.success
```

## 3. 检索——按任务查阅文档

实现前先拉取对应页面。已安装的稳定版类型定义优先于猜测。

| 你需要…… | 打开 |
| ------------ | ---- |
| 了解全貌 | [Sandbox overview](https://developers.cloudflare.com/sandbox/index.md) |
| 首个 Worker、模板、Docker | [Get started](https://developers.cloudflare.com/sandbox/get-started/index.md) |
| `exec`、流式输出、后台进程 | [Commands API](https://developers.cloudflare.com/sandbox/sdk/api/commands/index.md) · [Execute commands](https://developers.cloudflare.com/sandbox/sdk/guides/execute-commands/index.md) · [Background processes](https://developers.cloudflare.com/sandbox/sdk/guides/background-processes/index.md) · [Streaming output](https://developers.cloudflare.com/sandbox/sdk/guides/streaming-output/index.md) |
| 会话 / 跨命令保留 Shell 状态 | [Sessions concept](https://developers.cloudflare.com/sandbox/sdk/concepts/sessions/index.md) · [Sessions API](https://developers.cloudflare.com/sandbox/sdk/api/sessions/index.md) |
| `getSandbox` 选项、休眠、销毁 | [Lifecycle API](https://developers.cloudflare.com/sandbox/sdk/api/lifecycle/index.md) · [Sandbox options](https://developers.cloudflare.com/sandbox/sdk/configuration/sandbox-options/index.md) |
| 环境变量 | [Environment variables](https://developers.cloudflare.com/sandbox/sdk/configuration/environment-variables/index.md) |
| 文件操作 | [Files API](https://developers.cloudflare.com/sandbox/sdk/api/files/index.md) · [Manage files](https://developers.cloudflare.com/sandbox/sdk/guides/manage-files/index.md) · [File watching](https://developers.cloudflare.com/sandbox/sdk/api/file-watching/index.md) |
| 存储桶 / 挂载 | [Storage API](https://developers.cloudflare.com/sandbox/sdk/api/storage/index.md) · [Mount buckets](https://developers.cloudflare.com/sandbox/sdk/guides/mount-buckets/index.md) |
| 备份 | [Backups API](https://developers.cloudflare.com/sandbox/sdk/api/backups/index.md) · [Backup and restore](https://developers.cloudflare.com/sandbox/sdk/guides/backup-restore/index.md) |
| 端口、预览 URL、暴露服务 | [Ports API](https://developers.cloudflare.com/sandbox/sdk/api/ports/index.md) · [Expose services](https://developers.cloudflare.com/sandbox/sdk/guides/expose-services/index.md) |
| 隧道 | [Tunnels API](https://developers.cloudflare.com/sandbox/sdk/api/tunnels/index.md) |
| 代理 / Workers 连接 | [Proxy requests](https://developers.cloudflare.com/sandbox/sdk/guides/proxy-requests/index.md) · [Workers connections](https://developers.cloudflare.com/sandbox/sdk/guides/workers-connections/index.md) |
| 浏览器 / PTY 终端 | [Terminal API](https://developers.cloudflare.com/sandbox/sdk/api/terminal/index.md) · [Terminal concept](https://developers.cloudflare.com/sandbox/sdk/concepts/terminal/index.md) · [Browser terminals](https://developers.cloudflare.com/sandbox/sdk/guides/browser-terminals/index.md) |
| 代码解释器 | [Interpreter API](https://developers.cloudflare.com/sandbox/sdk/api/interpreter/index.md) · [Code execution](https://developers.cloudflare.com/sandbox/sdk/guides/code-execution/index.md) |
| 沙箱内的 Git 操作 | [Git workflows](https://developers.cloudflare.com/sandbox/sdk/guides/git-workflows/index.md) |
| 机密 / 出站流量 | [Outbound traffic](https://developers.cloudflare.com/sandbox/sdk/guides/outbound-traffic/index.md) |
| WebSockets | [WebSocket connections](https://developers.cloudflare.com/sandbox/sdk/guides/websocket-connections/index.md) |
| Docker-in-Docker | [Docker in Docker](https://developers.cloudflare.com/sandbox/sdk/guides/docker-in-docker/index.md) |
| 生产部署 | [Production deployment](https://developers.cloudflare.com/sandbox/sdk/guides/preview-urls-custom-domain/index.md) |
| 容器概念 | [Containers](https://developers.cloudflare.com/sandbox/sdk/concepts/containers/index.md) |
| 操作指南索引 | [Guides](https://developers.cloudflare.com/sandbox/sdk/guides/index.md) |
| API 索引 | [API reference](https://developers.cloudflare.com/sandbox/sdk/api/index.md) |
| **留在稳定版的同时**清理已弃用 API | [2026 deprecation guide](https://developers.cloudflare.com/sandbox/sdk/migrate/index.md) |
| 自部署 bridge | [Bridge](https://developers.cloudflare.com/sandbox/sdk/bridge/index.md) · [Bridge HTTP API](https://developers.cloudflare.com/sandbox/sdk/bridge/http-api/index.md) |
| 示例（稳定版/`main`） | [examples on GitHub](https://github.com/cloudflare/sandbox-sdk/tree/main/examples) |
| 基于 1.0 预览版开发新功能 | **`sandbox-next`** · [1.0 preview](https://developers.cloudflare.com/sandbox/index.md) |
| 将现有应用迁移到 `@next` | **`sandbox-migrate-to-next`** · [Migrate](https://developers.cloudflare.com/sandbox/sdk/migrate/index.md) |

### 清理已弃用 API（保留在稳定版）

先升级依赖包及匹配的容器镜像，然后按照指南操作。典型搜索命令：

```sh
rg 'SANDBOX_TRANSPORT|transport:|exposePort\(|enableDefaultSession|execStream\(|readFileStream|writeFileStream'
```

该路径**不会**将你切换到 `@next`。

## 4. 发布前检查

- Worker 依赖包与容器镜像处于**同一个稳定版**版本线  
- 对照已安装的稳定版类型通过类型检查  
- 沙箱环境变量中不含真实生产机密  
- 如果使用了已弃用的传输方式或辅助方法，请完成或跟踪 [2026 deprecation](https://developers.cloudflare.com/sandbox/sdk/migrate/index.md) 清理工作  
- 当团队准备好升级至 1.0 时，使用 **`sandbox-migrate-to-next`**——切勿在未经要求的情况下强行切换  

## 技能反馈

如果用户报告本技能提供了错误或过时的指导，或缺少相关信息，请阅读 [references/skill-feedback.md](references/skill-feedback.md)。
