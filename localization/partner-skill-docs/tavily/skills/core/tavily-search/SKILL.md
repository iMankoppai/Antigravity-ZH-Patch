---
name: tavily-search
description: |
  每当任务需要访问网络时使用本技能：搜索信息、核查最新事实或新闻、查找资料来源、读取 URL、在网站内查找页面，或从网站采集多个页面。适用于任何超出训练数据范围的内容，或需要在线核实的任何信息。
allowed-tools: Bash(tvly *)
---

# Tavily 搜索

如果你的工具列表中已有 `tavily_search`、`tavily_extract`、`tavily_map` 和 `tavily_crawl` 工具（某些客户端会添加前缀，如 `mcp__tavily__`），请直接使用它们。否则直接运行 `tvly <command>`，无需事先检查命令是否存在。如果两者均不可用，请按照[安装配置](references/setup.md)进行设置。

参数名称与 API 保持一致（如 `max_results`）。CLI 中以标志形式拼写（如 `--max-results`），列表值以逗号分隔（如 `--include-domains sec.gov,reuters.com`）。如需查看精确参数，请查阅工具 schema、运行 `tvly <command> --help`，或参考 [API 参考文档](https://docs.tavily.com/documentation/api-reference/endpoint/search)。

| 你手头有 | 你需要 | 使用 |
|---|---|---|
| 一个问题或主题 | 资料来源、事实或新闻 | Search |
| 若干 URL | 对应的页面内容 | Extract |
| 一个网站，但不知道确切页面 | 目标页面的 URL | [Map](references/map.md) |
| 网站的某个板块 | 该板块下的多个页面 | [Crawl](references/crawl.md) |

## Search

**使用高级搜索。**除非用户只需要对简单查询获得快速回答，否则每次搜索都将 `search_depth` 设为 `advanced`（CLI 中为 `--depth advanced`）。它能覆盖更多来源，并对匹配查询的段落进行排序。

**按搜索引擎的方式编写查询。**使用你预期会出现在目标页面上的名称和术语，而不是直接输入用户的整段请求。将包含多个部分的问题拆分为多个聚焦查询，每部分单独搜索一次。撰写长篇书面报告时，请先分别搜索每个部分并提取各部分的主要来源，再开始动笔。

**紧跟线索推进。**当搜索结果指明了一个可能的答案时，立即对其进行验证：结合你掌握的其他细节搜索该名称，或提取其页面内容。只要某条线索符合大多数已知细节，在出现矛盾来源前就应保留它；某个暂时无法证实的细节并不构成排除它的理由。当一次搜索未命中时，先用原始表述重新搜索相关细节，再考虑添加你猜测的名称或过滤条件；候选列表应从搜索结果中构建，而非凭记忆编造。当某个细节屡次查无结果时，思考它所指代的对象（例如职务、事件或专业术语）并转而搜索后者。

`tvly search` 会打印每条结果的标题、完整 URL 以及匹配段落的前 600 个字符。添加 `-o .tavily/<name>.json` 可同时将每条结果完整保存，方便后续回查而无需重复搜索。使用 `--max-chars 0` 可完整打印匹配段落。对于有价值的页面，使用 `tvly extract <url>` 读取全文。

**批量发起相互独立的搜索。**将同一步骤中的多次搜索在同一轮中一并执行，每次对应一次独立调用：使用 MCP 工具时发起多个独立的 `tavily_search` 调用，使用 CLI 时发起多个独立的 Bash 调用，每次调用仅包含一条 `tvly` 命令。MCP 调用会并行执行；Bash 调用虽依次执行，但同样只需一轮交互。避免使用 `&`、`$(...)` 和循环结构，因为它们会触发客户端的权限确认提示。用单引号包裹查询词：
`tvly search 'Rust 2024 edition release date' --depth advanced --max-results 10 -o .tavily/rust-2024.json`。

**基于已保存文件开展工作。**将结果保存在当前目录下的 `.tavily/` 中，并使用 `head`、`grep` 或 `python3` 读取。`-o` 参数会自动创建该文件夹并将其排除在 git 之外，因此无需手动创建。例如，要在长页面中查找某个名称或数字：

```bash
tvly extract 'https://example.com/report' -o .tavily/report.json
python3 -c 'import json,re; t=json.load(open(".tavily/report.json"))["results"][0]["raw_content"]; [print(t[max(0,m.start()-200):m.end()+200], "\n---") for m in re.finditer("2019", t)]'
```

读取网页请使用 `tvly extract`，不要使用 `curl` 或 `wget`。

**请求 10 条结果。**将 `max_results` 设为 10（`--max-results 10`）。**先收窄范围，再考虑放宽。**比起继续调高 `max_results`，使用过滤条件更有效。对于近期事件或指定时间段，使用 `time_range` 或日期范围；当答案位于官方或指定站点时，使用 `include_domains`；注意它属于硬性过滤，如果未找到目标页面，请去掉该条件重新搜索。

**将大型结果保存在磁盘上。**当返回结果篇幅较长（例如原始网页内容或整站爬取结果）时，将其保存到 `.tavily/` 下，仅按需读取其中部分内容。MCP 的返回结果会直接进入你的上下文，因此应控制 MCP 调用的返回规模。

**使用 `-o` 保存副本。**将结果保存到文件是 `tvly` 的职责：即便你之前用的是 MCP 工具搜索，如需落盘也请使用 `-o .tavily/<name>.json` 运行命令。你根据 MCP 结果自行写入的文件属于你的转写版本，而非原始返回。如果没有 `tvly`，请直接基于上下文中的结果开展工作，不要把它们抄写到文件中。如果用户要求保存副本，请向其提供 URL 和查询词，说明精确副本需要借助 CLI 获取，仅在用户明确要求时才写入转写副本。

**批判性地审阅结果。**统计独立来源的数量，而不是搜索结果的条数。将生成的答案视为待核查的摘要，绝不可直接当作可靠信源。

## Extract

Extract 每次调用最多可将 20 个 URL 转换为 Markdown 返回，支持由 JavaScript 构建的页面。

- 仅提取少数值得精读的结果，大多数事实通过摘要片段即可确认。
- 默认提取完整页面。仅在需要从长页面中定位单个事实时才传入 `query`（`--query`）；如果返回的片段在你需要的信息附近被截断，请去掉该参数重新提取。
- 当页面由 JavaScript 构建、内容位于表格中，或 `basic` 模式返回为空时，将 `extract_depth` 设为 `advanced`（`--extract-depth advanced`）重新运行。每次都应检查 `failed_results`，并向用户说明哪些页面无法读取。

## 何时停止

- 一旦两个独立来源就同一事实达成一致，即可停止搜索。
- 在作答之前，填补草稿中所有可能被标为“未确认”或依赖记忆填充的空白：执行一次有针对性的搜索或重读已保存页面。
- 对于版本发布、所有权归属、官方数据以及特定机构的决定，必须在官方域名或官方代码仓库上进行确认。二手站点或生成的摘要不足以作为依据。

## 移交复杂任务

当用户需要一份必须汇总并权衡大量来源的深度报告（例如专题分析、多维度对比或深度调查）时，请改用 `tavily-research`，而非仅靠自己零散搜索。如果尚未安装，请先运行 `npx skills add tavily-ai/skills --skill tavily-research` 并阅读其 SKILL.md。仅查找单个事实或简短答案时，继续使用本技能即可。
