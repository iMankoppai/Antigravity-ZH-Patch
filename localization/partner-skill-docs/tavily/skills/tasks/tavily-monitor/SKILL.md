---
name: tavily-monitor
description: |
  构建一个按固定周期运行并带有已保存基线的 Tavily 搜索或提取监控。搜索监控会将 max_age_hours 设为周期时长，避免返回早于该周期的缓存副本。当用户希望监控、跟踪、关注某项内容，或在发生变化时收到提醒，或要求定期检查某个查询或页面时使用。如需深度综合报告，请使用 tavily-research；如需一次性查询，请使用 tavily-search；如需一次性列表表格，请使用 tavily-list。
allowed-tools: Bash(tvly *)
---

# Tavily 监控

将一项持续关注的需求转化为可原样重复运行的搜索或提取任务，先运行一次并保存基线。生成的监控文件即为最终交付物。

使用 `tavily-search` 执行检查。如果尚未安装，请运行 `npx skills add tavily-ai/skills --skill tavily-search`，并在继续之前阅读其 SKILL.md。

## 何时不适用此技能

- 用户希望获得深度综合报告。请使用 `tavily-research`。如果尚未安装，请运行 `npx skills add tavily-ai/skills --skill tavily-research`，并在继续之前阅读其 SKILL.md。
- 用户希望一次性获取当前所有匹配项。请使用 `tavily-list`。如果尚未安装，请运行 `npx skills add tavily-ai/skills --skill tavily-list`，并在继续之前阅读其 SKILL.md。

## 选择监控类型

| 你手头有 | 类型 | “发生变化”的定义 |
|---|---|---|
| 一个主题，尚不清楚具体页面 | search | 出现了上一次快照中没有的结果 URL |
| 一个或多个已知 URL | extract | 该页面提取内容的哈希值发生了变化 |

对于品牌提及、新闻、招聘信息以及任何会不断出现新页面的场景，使用 search。对于定价页、更新日志、文档页或状态页，使用 extract。

## 步骤

1. 编写查询词或 URL 列表，确保下次运行可以原封不动地复用。按照 `tavily-search` 的规范打磨查询词。不要在查询词中加入日期或“latest（最新）”等字样——判断什么是新内容的依据是快照对比，而不是查询措辞。
2. 用一句话明确变更规则。对于 search，新出现的 URL 即触发告警；上一次快照中存在但本次缺失的 URL 不属于告警（因为无法实时抓取的页面会被略过）。对于 extract，哈希值变化即触发告警，且告警内容应仅引用用户关心的具体部分（如价格、版本号），而非整个页面。
3. 确定运行周期。优先采用用户指定的周期；若用户未指定，新闻与更新日志默认设为每日（daily），变化较慢的页面设为每周（weekly），并告知用户你的选择。对于 search，将 `max_age_hours` 设为对应周期的小时数，以免返回早于该周期的缓存副本。每日为 24，每周为 168；周期短于 1 小时设为 `0`，超过 30 天设为 `720`。请参阅 `tavily-search` 的搜索参考了解该参数的具体机制。将该数值写入监控文件，并在每次运行（包括首次运行）时传入。extract 不接受 `max_age_hours` 参数。
4. 先试运行一次。如果返回结果不符合预期类型，请先修正查询词或 URL 列表并重跑，再保存任何文件。如果搜索被返回 `434` 拒绝，说明本次运行未能完成：如实告知用户，并保持 `snapshot.json` 原样不变。
5. 保存监控配置文件和快照文件。下次运行时读取监控文件，执行相同的搜索或提取，仅汇报变更规则触发的变动，随后覆盖更新 `snapshot.json`。

在工作目录下创建 `monitors/{name}/`。名称采用句首大写（sentence case），包含 3 到 6 个单词，仅使用字母、数字和单个空格。在 shell 命令中请用引号将其括起。

除非用户明确要求，否则不要自行启动定时调度器。如果用户提出要求，且当前环境具备按该周期运行的能力，请将其指向该目录。

后续如果要修改查询词或 URL 列表，应视为创建一个新的监控：新建目录并重新建立基线。原地修改会使下一次差异比对失去意义。

## 输出

`monitors/{name}/monitor.md`：

```markdown
# {Name}

- Cadence: {daily | weekly on Monday | the schedule the user asked for}
- Kind: search | extract
- Query: {the query, for a search}
- URLs: {one per line, for an extract}
- max_age_hours: {the cadence in hours, search only}
- Alert when: {the change rule}
- Snapshot: snapshot.json

## Run again

Read this file. Use `tavily-search` to run the same search or extract. On a
search, pass `max_age_hours` from this file. Compare the result to
snapshot.json using the alert rule above. Report only the changes. Then
replace snapshot.json with this run. If the search is refused with `434`,
report that and keep the snapshot.
```

`monitors/{name}/snapshot.json`：

```json
{
  "ran_at": "YYYY-MM-DD",
  "kind": "search",
  "query": "",
  "items": [{ "url": "", "title": "", "snippet": "" }]
}
```

对于 extract 类型，用 `pages` 替代 `items`，包含：`url`、提取内容的 `sha256` 值，以及被监控部分的简短摘录。

在回复中给出运行周期、搜索对应的 `max_age_hours`、查询词或 URL 列表、告警规则、目录路径，以及基线中当前已呈现的内容。
