# 适用于 Antigravity 的 Semrush 插件

一款 Google Antigravity 插件，可将智能体连接至 Semrush MCP 服务器，并内置基于该服务器构建的可复用 SEO 工作流：关键词研究、技术审计、外链与竞争对手分析、SERP 分析、内容简报以及结构化数据。

## 包含内容

- **Semrush MCP 服务器** — 位于 `https://mcp.semrush.com/antigravity/v2/mcp` 的远程服务器，提供实时 Semrush 数据与工具。通过 Semrush 自有登录流程完成连接，无需手动粘贴 API 密钥。
- **技能** — Markdown 指令集，指导智能体每次都以一致的方式完成特定任务。每项技能位于 `skills/<skill-name>/SKILL.md`，也可在对话中通过 `/<skill-name>` 直接调用。

| 分类 | 技能 | 功能说明 |
|-----------------------|----------------------------------------------------|----------------------------------------------------------------------------------------------------|
| 技术 SEO | [technical-seo-audit](skills/technical-seo-audit/) | 一次完成可抓取性、Core Web Vitals、Schema 与站内信号的综合审计 |
| 技术 SEO | [internal-link-audit](skills/internal-link-audit/) | 发现孤立页面、失效内链、层级深度问题及缺失的枢纽页 |
| 技术 SEO | [schema-markup](skills/schema-markup/) | 在不编造实体事实的前提下审计、起草并验证结构化数据 |
| 关键词研究 | [keyword-research](skills/keyword-research/) | 按主题聚类发掘关键词灵感，附带搜索量、难度、意图与 CPC 数据 |
| 关键词研究 | [content-brief](skills/content-brief/) | 将单个关键词转化为可直接交付撰稿人的内容简报：意图、SERP 上下文、大纲、常见问题与内链规划 |
| 排名与 SERP | [serp-analysis](skills/serp-analysis/) | 分析任意关键词前 10 名结果：内容形式、SERP 特性、内容缺口与排名策略 |
| 外链与权重 | [backlink-audit](skills/backlink-audit/) | 审计外链概况：锚文本分布、毒性评估、竞品差距与失效外链修复 |
| 竞品研究 | [competitor-gap](skills/competitor-gap/) | 找出你的域名与真实搜索竞争对手之间的关键词、内容与外链差距 |

## 环境要求

使用 Semrush MCP 需要拥有包含 API 访问权限的合格 Semrush 订阅方案。详见 [Semrush MCP 文档](https://developer.semrush.com/api/v4/introduction/semrush-mcp/)。

## 安装

在 Antigravity 应用中，打开**自定义项 → 插件**，点击 **+ 从 URL 安装**，然后输入本代码仓库的 URL 或本地检出路径。

通过终端安装：

```shell
agy plugin install <repository-url-or-path>
agy plugin list
```

安装完成后，当 Antigravity 提示你授权该 MCP 服务器时，登录你的 Semrush 账号即可。

## 使用插件

只需用自然语言描述任务——例如 *「对 example.com 执行一次技术 SEO 审计」* ——智能体就会自动选用匹配的技能并按照其工作流执行，同时实时拉取 Semrush 数据。你也可以直接调用技能，例如 `/keyword-research`。

AI 回复可能存在不完整或不准确的情况。在将结果用于决策、发布或其他关键工作前，请务必人工核实。

## 许可证

本插件基于 [Apache License 2.0](LICENSE) 许可发布。署名要求请参阅 [NOTICE](NOTICE)。

## 参与贡献

关于本代码仓库变更的评审与批准流程，请参阅 [CONTRIBUTING.md](CONTRIBUTING.md)。
