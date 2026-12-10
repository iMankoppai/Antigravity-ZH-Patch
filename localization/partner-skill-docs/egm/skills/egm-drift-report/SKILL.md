---
name: egm-drift-report
license: Apache-2.0
disable-model-invocation: true
description: >-
  对所有设计文档执行偏移检测（drift detection），核查文档与代码之间的一致性，并生成包含具体差异的可执行报告。当用户要求对目录中的所有设计文档或 README 检测偏移或检查一致性时使用。
---

# 检测设计与代码之间的偏移

在 Codex 或 ChatGPT Work 中运行时，请先阅读 [Codex 集成文档](../../docs/codex.md)。
在 Claude Code 或 Cowork 中，请先阅读 `${CLAUDE_PLUGIN_ROOT}/docs/claude.md`。

当用户要求对所有设计文档或一组 README 执行偏移检测时，目标是找出代码库与这些设计文档或 README 中所述规范发生偏离或未能落实实现的全部实例。

1.  **检查输入**：确认已提供包含设计文档或 README 的目录。如果未提供，请要求用户指定目标目录。
2.  **列出文档**：列出该设计目录中的所有文件。
3.  **逐一分析**：针对每一份设计文档：

    *   **梳理上下文**：阅读设计文档，识别其设计意图、拟议变更以及文中提及的具体文件名或符号。
    *   **定位源码**：在源码树中找到对应的源代码文件。如果路径未明确写明，请使用代码搜索或 grep 定位文档中提到的相关类、函数或 API 端点。提示用户为文档补充缺失的链接，以降低后续检测成本。
    *   **核实代码**：读取这些源文件的当前状态。
    *   **检测偏移**：将设计与实际代码进行对比，重点排查以下问题：
        *   缺失功能（Missing Features）：文档中描述了相关逻辑，但代码中不存在。
        *   模型不完整（Incomplete Models）：Dataclass、Class、Struct 或 Proto 缺少设计文档指定的字段。
        *   逻辑捷径（Logic Shortcuts）：原本规划为动态逻辑的地方使用了硬编码值。
        *   架构偏离（Architectural Divergence）：实际实现采用了与设计方案不同的模式或库。
    *   **筛选输出**：**仅**报告差异之处，不要描述运行正常或完全匹配的部分。如果代码与设计完全一致，则输出“No drift detected.”。

4.  **生成报告**：输出一份汇总所有已发现差异的完整报告。

    *   使用文件写入工具，将每个文件的分析结果追加写入 `{YYYY-MM-DD}_DRIFT_REPORT.md`。
    *   严格遵循以下格式：

        ```markdown
        ## <DESIGN_DOC_NAME>

        <Bulleted list of specific divergences found>
        <Or "No drift detected">
        ```

5.  **执行规范**

    -   保持严谨。如果设计文档提及了某个具体的对象、字段或文件名，而代码中没有对应实现，即属于必须报告的偏移。同时双向核查覆盖率：如果代码中存在某段未被设计文档或 README 提及的逻辑，同样属于需要报告的偏移。
    -   充分读取源码文件，确保你查看的是代码库的当前状态，而不是依赖记忆。
    -   按顺序逐个处理文件，确保工具输出缓冲区不会溢出。
