# netlify-skills — 智能体插件

一个符合 [Agent Plugins](https://agent-plugins.org) 规范（v1.0.0）的插件包，内置 Netlify 平台技能与官方 Netlify MCP 服务器。任何遵循该规范的 Agent Plugins 客户端（Cursor 以及来自 TSC 生态的其他客户端——Amazon、Microsoft、OpenAI、Vercel）均可发现并加载该插件。

## 包含内容

```
agent-plugin/
├── plugin.json          # Required manifest (declares $schema + name)
├── mcp.json             # Netlify MCP server (hosted, streamable HTTP, OAuth at runtime)
├── skills/              # 15 Netlify platform skills (each with SKILL.md)
│   ├── netlify-deploy/
│   ├── netlify-functions/
│   ├── netlify-edge-functions/
│   └── ...
├── LICENSE
├── CHANGELOG.md
└── README.md
```

## 组件说明

- **技能** — 客观准确、框架无关的 Netlify 核心能力参考指南，涵盖访问控制、agent runner、AI gateway、blobs、缓存、配置、数据库、部署、边缘函数、表单、框架、函数、身份认证、图片 CDN 以及 MCP 服务器。每项技能均为 `skills/` 下的独立目录，内含一个 `SKILL.md` 文件（Agent Skills 格式）。
- **MCP** — 官方托管的 Netlify MCP 服务器（`https://mcp.netlify.com/mcp`，支持流式 HTTP）。首次连接时通过 OAuth 完成授权——无需令牌或本地安装——让智能体能够创建并管理 Netlify 项目、部署与环境变量。如果你在该服务迁移至 `mcp.netlify.com` 之前曾添加过它，请先移除再重新添加：旧主机不会自动重定向至新地址。

## 重新生成

根目录下的 `skills/` 是整个代码仓库的唯一事实来源，本包内的 `skills/` 目录树是从该目录镜像生成的。使用以下命令重新构建：

```bash
bash scripts/build-agent-plugin.sh
```

切勿直接编辑 `agent-plugin/skills/`——请修改顶层 `skills/` 目录后重新运行构建脚本。

## 规范一致性说明

- `plugin.json` 声明了必需的 `$schema` 与 `name`，其中 `name` 符合 1–64 个字符、仅含小写字母数字与连字符的约束。
- `mcp.json` 中的 `$schema` 版本与 `plugin.json` 的规范版本（1.0.0）严格一致；若版本不匹配，插件的 MCP 功能将被禁用。
- MCP 服务器通过 HTTPS 使用 `type: "streamable-http"`（规范传输名称），不包含用户信息、锚点片段或不可移植字段。
- 所有路径均在插件根目录内解析，不会越出插件包边界。
