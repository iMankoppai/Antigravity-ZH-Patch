---
name: string-database
description: >
  查询 STRING 数据库以获取蛋白质-蛋白质相互作用（PPI）、功能富集分析和同源信息。
  当用户询问特定蛋白质之间的相互作用、互作证据、置信度评分、蛋白互作伴侣或通路富集时使用。
metadata:
  publisher: google
---

# STRING 数据库技能

本技能支持通过内置的 Python CLI 封装脚本以编程方式查询 STRING 数据库。

## 前置条件

1.  **`uv`**：阅读 `uv` 技能并按照其安装配置说明操作，确保 `uv` 已安装并位于 PATH 中。
2.  **用户告知**：如果工作区根目录中尚不存在 `.licenses/string_database_LICENSE.txt`，则（1）醒目地提醒用户查阅 https://string-db.org/cgi/access 上的使用条款，随后（2）创建该文件以记录告知文本与时间戳。

## 核心规则

1.  **强制要求：先询问物种：** STRING API 必须提供 NCBI Taxon ID。**绝不可猜测或假定物种。** 如果用户未明确说明物种或 Taxon ID，你必须停止并询问：“您关注的是哪个物种？我需要对应的 NCBI Taxon ID 才能继续。”即便是 TP53、BRCA1 或 MDM2 等常与人类研究相关的知名蛋白，也必须询问——绝不可默认设为人类（Human）。
2.  **绝不向 stdout 打印输出：** 必须使用 `--output <file.tsv>` 参数。切勿将大型输出直接读入上下文，应改用 jq、Python 或文件操作命令（`grep`、`head`）处理大体积结果。
3.  **先映射标识符：** 如果手中只有常见基因名（例如 `'TP53'`），应先使用 `map` 命令将其映射为 STRING ID，以确保服务器响应速度大幅提升。
4.  **使用说明**：如果使用了本技能，务必在最终输出中予以说明。

## 工具执行

CLI 脚本位于 `scripts/string_cli.py`，应通过 `uv run` 运行：

```bash
uv run scripts/string_cli.py <command> [options] --output /tmp/out.tsv
```

## 功能模块（渐进式查阅）

根据用户请求阅读对应的参考文件：

*   **[标识符映射](references/mapping.md)** —— 将常见蛋白质名称映射为 STRING ID。
*   **[相互作用与网络](references/interactions.md)** —— 查找相互作用蛋白、网络拓扑结构、中介节点、同源关系及可视化网络图。
*   **[富集与功能注释](references/enrichment.md)** —— 分析通路富集（GO、KEGG、Pfam）、PPI 显著性，或查找与特定术语（例如 Melanoma）相关的全部蛋白质。
*   **[数值/排序富集分析](references/valuesranks.md)** —— 使用异步后台 API 提交完整实验数据集（例如 logFC、p-values）进行基于排序的富集分析。

开始前，请先阅读与当前任务最匹配的参考文件，以获取准确的 CLI 命令。
