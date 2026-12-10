---
name: sandbox-migrate-to-next
description: 将 Cloudflare Sandbox 应用从稳定版 @cloudflare/sandbox 迁移至 @cloudflare/sandbox@next（SDK 1.0 预览版）。已在预览版上的应用请使用 sandbox-next。
---

# 从稳定版迁移至 Sandbox SDK 1.0 预览版（`@next`）

**执行**迁移移植。按顺序遵循以下步骤。详细说明均在官方文档中——当某个步骤需要细节时，请拉取对应链接页面。

人工阅读指南：[Migrate](https://developers.cloudflare.com/sandbox/sdk/migrate/index.md) · [1.0 preview](https://developers.cloudflare.com/sandbox/index.md)

**新项目**应直接从 `@next`（**`sandbox-next`**）起步，而非使用本技能。**日常稳定版维护** → **`sandbox-stable`**。如果只是清理已弃用 API **而不**升级到 `@next` → 必要时请先查阅 [2026 deprecation guide](https://developers.cloudflare.com/sandbox/sdk/migrate/index.md)。

现有应用应**尽早**完成迁移，以便在 1.0 成为稳定版时做好准备。未经用户同意，**切勿**强制切换生产环境。

**优先依赖已安装的 `@next` 类型定义和迁移文档，而非记忆。**

## 工作流

1. **审查**硬性规则与替换映射表  
2. **审计**代码库；列出所有命中位置与目标形态  
3. **与用户确认**（切换方式、bridge、Python 镜像、不明确的调用点）  
4. **升级**依赖包、容器镜像与代码  
5. **验证**  

任何需要用户决策的步骤之后都必须停下来确认。

## 硬性规则

- Worker 依赖包与容器镜像必须处于**同一个** `@next` 版本线。  
- 生产环境切换必须使用**立即（immediate）**容器发布策略。稳定版与 `@next` 的控制协议双向不兼容；渐进式发布会导致混合版本窗口期间服务损坏。运行中的容器任务可能会中断。  
- 切换后，`await sandbox.exec(...)` 表示进程**已启动**，而不是命令**已执行完毕**。  
- Argv 按原样传递（无隐式 Shell）。使用 Shell 语法必须显式指定 Shell 可执行文件。  
- 进程句柄**没有 stdin** → 交互式输入必须使用终端（terminals）。  
- 观测用的 `timeout` / `AbortSignal` **仅取消等待本身**，不会终止进程。  
- 不要用单一的重试循环吞并所有类型的错误。  
- 不要凭空捏造 API（例如核心类上的 `gitCheckout`、进程 stdin、字符串 exec 自动等待完成的辅助函数）。  
- 自部署的 bridge 暂时保留在**稳定版**（尚未纳入预览版线）。  

## 替换映射表

| 稳定版 | `@next` |
| ------ | ------- |
| `SANDBOX_TRANSPORT` / `transport` / `setTransport` | 直接移除 — 仅支持 RPC |
| `await sandbox.exec("cmd")` → 缓冲结果 | `await sandbox.exec(argv)` → 句柄，再调用 `output` / 等待方法 |
| `execStream` / `startProcess` | 同一个句柄：`logs`、`waitFor*`、`kill` |
| 默认 / 具名会话（sessions） | 已移除 — 改为每次启动传入 `cwd`/`env`，或写进同一个 Shell 脚本 |
| `sandbox.terminal(request)` / 会话终端 | `createTerminal` + `terminal.connect(request)` |
| xterm `sessionId` | `terminalId` |
| `Sandbox` 上的解释器方法 | `withInterpreter` → `sandbox.interpreter.*` |
| `gitCheckout` | 通过 `exec` 以 argv 形式调用 `git` |
| 字符串类型的 kill 信号 | 仅接受数字信号 |
| 文件、挂载、备份、端口、隧道、`proxyToSandbox` | 基本保持不变（忽略稳定版页面上有关 session/transport 的说明） |

深入文档：[Migrate](https://developers.cloudflare.com/sandbox/sdk/migrate/index.md) · 完成迁移后日常开发请转向 **`sandbox-next`**

## 审计

```sh
rg 'SANDBOX_TRANSPORT|transport:|setTransport|enableDefaultSession|createSession|getSession|deleteSession|execStream\(|startProcess\(|killProcess\(|sandbox\.terminal\(|sessionId|gitCheckout\(|SandboxTransport|ExecutionSession'
```

同时排查：字符串形式的 `exec(`、先 `cd` 再执行后续 `exec` 的模式，以及直接在 `Sandbox` 上调用 `createCodeContext` / `runCode`。

## 与用户确认（按需询问）

- 是否允许使用 `--containers-rollout=immediate` 切换生产环境（运行中的进程/终端/流可能会中断）？  
- 是否使用自部署 bridge？若是，请保持在稳定版。  
- 是否使用 Python 解释器 → 需要 **`-python`** 镜像变体？  
- 是否存在映射表未覆盖的调用点？  

## 升级步骤

### 依赖包与容器镜像

```sh
npm install @cloudflare/sandbox@next
```

```dockerfile
FROM cloudflare/sandbox:next
# Python: cloudflare/sandbox:next-python
```

如果不使用浮动标签 `next`，Worker 依赖包与镜像必须固定在相同的预发布标签上。

### 按领域修改代码

应用映射表中的替换方案。针对每个领域，请参照文档实现，切勿沿用稳定版习惯：

| 领域 | 文档 |
| ---- | --- |
| 命令 / 句柄 / 等待 | [Processes](https://developers.cloudflare.com/sandbox/index.md) · [Processes API](https://developers.cloudflare.com/sandbox/index.md) |
| `cwd` / `env` / 机密 | [Environment](https://developers.cloudflare.com/sandbox/index.md) · [Outbound traffic](https://developers.cloudflare.com/sandbox/sdk/guides/outbound-traffic/index.md) |
| 移除会话 | [Migrate](https://developers.cloudflare.com/sandbox/sdk/migrate/index.md) · [Lifecycle](https://developers.cloudflare.com/sandbox/index.md) |
| 终端（Terminals） | [Terminals](https://developers.cloudflare.com/sandbox/index.md) |
| 解释器（Interpreter） | [Interpreter](https://developers.cloudflare.com/sandbox/index.md) |
| 错误处理 | [Errors](https://developers.cloudflare.com/sandbox/index.md) |
| 跨请求持久任务 | [Process execution — lifetime / durability](https://developers.cloudflare.com/sandbox/index.md) |

**命令（写法形态）：**

```ts
// Before (stable)
const result = await sandbox.exec("npm test");

// After (@next)
const process = await sandbox.exec(["/bin/bash", "-lc", "npm test"]);
const result = await process.output({ encoding: "utf8" });
```

```ts
const server = await sandbox.exec(["/bin/bash", "-lc", "npm run dev"], {
  cwd: "/workspace/app",
});
await server.waitForPort(3000, { timeout: 60_000 });
await server.kill(); // numeric; default 15
```

**终端（写法形态）：**

```ts
const terminal = await sandbox.createTerminal({ command: ["bash"], cwd: "/workspace" });
const t = await sandbox.getTerminal(terminal.id);
if (!t) return new Response("terminal gone", { status: 410 });
return t.connect(request, { cursor, cols, rows });
```

**解释器（写法形态）：**

```ts
import { Sandbox as BaseSandbox } from "@cloudflare/sandbox";
import { withInterpreter } from "@cloudflare/sandbox/interpreter";

export class Sandbox extends BaseSandbox<Env> {
  interpreter = withInterpreter(this);
}
```

**Git（写法形态）：**

```ts
const clone = await sandbox.exec(
  ["git", "clone", "--depth", "1", "--", repoUrl, "/workspace/repo"],
  { cwd: "/workspace" },
);
const result = await clone.output({ encoding: "utf8" });
```

彻底删除传输（transport）相关设置。移除会话（session）API。通过**独立的沙箱 ID**隔离不同用户。

### 部署切换

先在预发布（staging）或分支环境验证。生产环境必须将匹配的 Worker 与镜像通过**单次**部署同步上线：

```sh
npx wrangler deploy --containers-rollout=immediate
```

将 `rollout_active_grace_period` 保持为默认值 `0`（如果此前调高过则改回 `0`）。切换完成后，部署前产生的进程/终端 ID 将全部失效。详情参见：[Migrate](https://developers.cloudflare.com/sandbox/sdk/migrate/index.md) · [Container rollouts](https://developers.cloudflare.com/containers/configuration/rollouts/index.md)

## 验证

1. 锁文件与 Dockerfile 均处于同一个 `@next` 版本线  
2. 针对 `@next` 类型定义通过类型检查  
3. 冒烟测试 argv 形式的 `exec` + `output({ encoding: "utf8" })`  
4. 如有使用，冒烟测试长驻进程 / 终端 / 解释器  
5. 区分各类错误：不可用 / RPC 中断 / 句柄过期 / 本地等待取消  
6. 沙箱环境变量中不含生产实时机密  
7. 再次全局检索已移除的旧 API  
8. 生产部署已使用 `--containers-rollout=immediate`  

完成后，日常开发请使用 **`sandbox-next`**。

## 危险信号——立即停止并修复

- 混用 `@next` Worker 与稳定版镜像（或反之）  
- 本次切换采用了渐进式容器发布  
- 把 `await exec` 当作命令已完成  
- 假设 `cd` 或 `export` 会在多次 `exec` 调用间保持状态  
- 用一个通用的重试包装器捕获所有错误  
- 凭空编造 `gitCheckout`、进程 stdin 或未在文档中出现的 API  
- 部署后继续复用切换前保存的进程/终端 ID  
- 未经用户同意强行切换生产环境  
- 将生产实时机密写入 `setEnvVars` 或启动参数 `env`  

## 技能反馈

如果用户报告本技能提供了错误或过时的指导，或缺少相关信息，请阅读 [references/skill-feedback.md](references/skill-feedback.md)。
