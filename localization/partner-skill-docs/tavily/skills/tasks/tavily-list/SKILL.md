---
name: tavily-list
description: |
  使用 Tavily 为某个集合构建去重后的匹配项表格。该表格仅包含搜索返回的结果，而非现存的全部匹配项。当用户希望获取某类事物的列表、清单或去重表格时使用。搜索前请先确认表格列和数量上限。对于单条 CRM 记录或用户已有的 CSV 行数据，请使用 tavily-entity；对于深度综合报告，请使用 tavily-research。
allowed-tools: Bash(tvly *)
---

# Tavily 列表构建

针对某个集合返回你能够验证的匹配项，每行一条，合并重复项。该表格即为最终结果，它并不代表现存的全部匹配项。请勿将多行内容折叠成摘要，也不要宣称该表格已完整无遗。

使用 `tavily-search` 进行搜索和阅读页面。如果尚未安装，请运行 `npx skills add tavily-ai/skills --skill tavily-search`，并在继续之前阅读其 SKILL.md。当你需要打开大量列表页面时，请按照该技能所述保存响应并筛选内容，以免原始页面占据上下文。

## 何时不适用此技能

- 用户希望补全单条记录，或向已有的 CSV 行数据中添加字段。请使用 `tavily-entity`。如果尚未安装，请运行 `npx skills add tavily-ai/skills --skill tavily-entity`，并在继续之前阅读其 SKILL.md。
- 用户希望获得深度综合报告。请使用 `tavily-research`。如果尚未安装，请运行 `npx skills add tavily-ai/skills --skill tavily-research`，并在继续之前阅读其 SKILL.md。

## 步骤

1. 在开始任何搜索之前，用一句话确定纳入规则、表格列以及数量上限。表格列始终包含名称、网站或主页、一句话简介和来源 URL，外加用户指定的任何列。如果用户未指定额外列或上限，请询问一次并等待回复。如果集合没有边界（例如“所有餐厅”），该问题还应包含范围边界（例如城市或类别）。只有符合纳入规则的条目才能作为一行纳入表格。
2. 从多个角度搜索该集合：所属类别、“列表/盘点（list of）”合集、目录网站，以及已打开页面中出现的名称。单一查询无法覆盖整个集合。如果某个页面本身就是列表，请提取其中的所有名称。
3. 为每一行赋予唯一标识。对于组织，标识为去掉 `www` 后的网站主机名；对于个人，标识为主页 URL，或在无主页时使用姓名加所属组织；对于托管在共享主机上的产品，标识为规范 URL。
4. 合并具有相同标识的行。保留信息更完整的行，并记录被合并的名称。如果某个匹配项尚无网站，在结束前为其搜索一次；如果仍然没有，保留该行并将网站一栏留空。
5. 达到数量上限，或连续两个新角度都未增加任何新行时停止搜索，并说明停止原因。无论哪种停止条件都仅表示本轮搜索结束，并不意味着集合已经穷尽。
6. 当用户希望获取更多条目时，重新搜索并排除表格中已有的所有名称和网站。仅追加新行，随后再次按标识合并，并按用户要求的数量提高上限。

所有行使用相同的列。若无任何页面提及某字段，请将该单元格留空。

仅当用户明确要求为每个匹配项补充 CRM 字段时，才对单行使用 `tavily-entity`。如果尚未安装，请运行 `npx skills add tavily-ai/skills --skill tavily-entity`，并在继续之前阅读其 SKILL.md。否则列表行保持常规列表行即可。

## 输出

在回复中展示该表格，并将相同的 Markdown 保存到工作目录下的 `lists/{title}.md`。标题采用句首大写（sentence case），包含 3 到 6 个单词，仅使用字母、数字和单个空格。

```markdown
# {Title}

Inclusion: {one sentence}
As of: {YYYY-MM-DD}
Cap: {N}
Stop: {two angles added nothing | hit the cap}
Rows: {count after dedup}
Coverage: not exhaustive. This is what the angles below returned.

| Name | Website | Description | {asked columns} | Source |
|---|---|---|---|---|

## Merged
- {kept name} ← {other names} ({shared website})

## Coverage
Angles: {the queries and the list pages you opened}
Excluded this pass: {names and websites already kept, or none}
Likely gaps: {the part of the set this pass could not see}
```
