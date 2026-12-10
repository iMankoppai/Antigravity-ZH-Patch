# Postman for OpenCode

面向 OpenCode 的 Postman 智能体技能集，基于 Postman CLI 构建：可直接在你的 OpenCode 会话中设计、模拟、测试、监控与编写 API 文档，并部署和调试 Postman Flows，调用的正是你平时手动运行的 `postman` 命令。

## 安装

使用 OpenCode 自带的插件命令，从此代码仓库的 `main` 分支安装：

```bash
opencode plugin add github:postmanlabs/postman-plugin
```

安装完成后请重启 OpenCode。要检查插件是否已加载，请让 OpenCode 执行“将此代码仓库连接到 Postman 工作区”：它应加载 `workspaces` 技能并运行 Postman CLI。

| | OpenCode 2（`@opencode/cli`） | OpenCode 1（`opencode-ai`） |
| --- | --- | --- |
| 命令 | `opencode plugin add <spec>` | `opencode plugin --global <spec>` |
| 最低版本 | 2.0.4 | 1.14.33 |
| 移除方式 | `opencode plugin remove <spec>` | 从 `~/.config/opencode/opencode.json` 或 `opencode.jsonc` 中的 `plugin` 字段删除对应条目，然后重启 |

安装需要 `git`。OpenCode 会保留所拉取的副本；使用 `npx @postman/postman-plugin` 也能以相同方式安装，再次运行即可拉取最新的 `main` 分支。请只采用一种方式安装：使用下方的克隆方式，或重复运行 `plugin add` 两次，会导致每项技能被重复注册两次。

### 从克隆仓库安装

需要 OpenCode 1.18.32 或更高版本以及 `git`。该插件由本代码仓库的一个克隆副本，加上 OpenCode 的 `plugins/` 目录中一行导出文件组成，OpenCode 会在启动时自动加载。无需通过 npm 安装任何依赖。

全局安装（适用于所有项目）：

```bash
git clone https://github.com/postmanlabs/postman-plugin ~/.config/opencode/postman-plugin
```

```bash
mkdir -p ~/.config/opencode/plugins && echo "export { default } from '../postman-plugin/opencode/src/index.ts';" > ~/.config/opencode/plugins/postman.ts
```

若仅针对单个项目安装，请改为在项目根目录运行以下命令：

```bash
git clone https://github.com/postmanlabs/postman-plugin .opencode/postman-plugin
```

```bash
mkdir -p .opencode/plugins && echo "export { default } from '../postman-plugin/opencode/src/index.ts';" > .opencode/plugins/postman.ts
```

采用任一方式后均需重启 OpenCode。

如需更新，请拉取克隆仓库的最新代码：

```bash
git -C ~/.config/opencode/postman-plugin pull
```

如需卸载，请删除 `plugins/postman.ts` 文件以及 `postman-plugin` 克隆目录。

## 新增功能

- **技能** — 以 OpenCode 自身的无命名空间名称提供 [`skills/`](https://github.com/postmanlabs/postman-plugin/tree/main/skills) 中的每一项技能。这些技能通过 Postman CLI 完成工作；首次执行需要 CLI 的任务时，`cli-install` 技能会自动安装它。`api-engineer` 是总入口，负责将任务路由至其余技能。
- **会话引导** — 一条简短的系统指令，将 API 相关工作引导至 `api-engineer`。你自己的指令（例如 `AGENTS.md` 和直接下达的请求）优先级高于它。

在 CLI 无法运行的场景下，技能会回退至 Postman 托管的 MCP 服务器（本插件将其注册为 `postman`）。插件绝不会覆盖你的现有配置：如果你已经定义了名为 `postman` 的 MCP 服务器，插件会保持其原样不变。

OpenCode 中的技能名称共用同一个命名空间。如果其他插件或你自己的配置已经提供了与本插件同名的技能，OpenCode 只会加载其中之一。OpenCode 2 会保留原先定义的技能；而在 OpenCode 1 中无法保证哪一个会生效，因此请重命名其中之一。

## 登录

本地操作（例如使用 `postman init` 初始化代码仓库，或在本地运行模拟服务）无需 Postman 账户。当任务需要访问你的 Postman 工作区时，智能体会引导 CLI 完成登录。如需手动登录，请运行：

```bash
postman login
```

## 参与贡献

本插件位于 [postmanlabs/postman-plugin](https://github.com/postmanlabs/postman-plugin) 代码仓库中，该仓库面向所有支持的智能体提供同一套技能。关于测试与发布流程，请参阅 [CONTRIBUTING.md](https://github.com/postmanlabs/postman-plugin/blob/main/CONTRIBUTING.md#the-opencode-plugin)。

## 许可协议

Apache-2.0
