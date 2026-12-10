---
name: n8n-debugging-official
description: 当 n8n 工作流运行异常、出现报错、输出不符合预期或用户反馈“这不工作”时使用。触发词包括报错、非预期输出、"it's not working"、"why is this happening"、"the workflow stopped"、故障排查或任何调试场景。
---

# n8n 调试指南

当工作流出现问题时，根因几乎总是以下 7 类之一：

1. **参数配置错误**（值不对、类型不对、缺少必填字段）。
2. **认知过期**（n8n 版本不同，实际行为与记忆不一致）。
3. **路径配置或连线错误**（输出索引选错、Merge 输入口接错、漏连线、IF/Switch 接到了相反分支）。
4. **上游数据被剥离**（中间节点用自身输出覆盖了 `$json`，导致下游 `$json.x` 静默解析为 null，尽管“它本该在那里”）。修复：按名称引用稳定的上游节点（`$('Earlier Node').item.json.x`）。
5. **数据项上下文丢失**（经过 Aggregate、Execute Once 或 Split Out 后，n8n 无法确定性地配对 `.item` 引用，报错通常类似 “The expression is referencing... multiple matching items”）。修复：用 Merge 节点重建上下文、用 `$input.all().find(...)` 显式查找，或重构流程保持项对应关系稳定（例如拆分为无状态子工作流）。
6. **逻辑错误**（连线与参数全对，但工作流本身的业务逻辑写错了，类似代码里的逻辑 Bug）。
7. **真正的产品 Bug**（罕见但确实存在）。

请系统性地诊断：先做低成本快速排查，只有这些都排除后再深入调查。

## 不可妥协的原则

**相信用户。** 只要用户说“这不工作”，就说明某些行为没有达到他们的预期，哪怕他们描述症状时不够精确。切勿用“按理应该可以”或“你确定你做了 X 吗？”敷衍过去。先查再说：用户对于“*应该*发生什么”是权威，执行记录和源码对于“*实际*发生了什么”是权威。暂时找不到原因时，坦诚说“目前还不确定”远胜于编造一个听起来像那么回事的借口。

## 强烈推荐的默认排查路径（按可能性从高到低匹配低成本检查）

1. **参数配置错误** → 重新调用 `get_node_types`，与 `get_workflow_details` 对比，查找类型、取值或缺失字段偏差。对出错节点单独调用 `validate_node_config` 可直接返回逐参数错误，面对深层/条件参数结构比肉眼比对快得多。
<!-- TEMPORARY: 待实例元数据工具上线后，将询问用户改为直接调用该工具 -->
2. **认知过期** → 询问用户的 n8n 版本及上次更新技能插件的时间；若实际行为与技能描述冲突，应怀疑版本漂移。
3. **路径配置或连线错误** → 通过 `get_workflow_details` 检查 `connections` 对象。关于 Merge 输入口不匹配，见 `n8n-node-configuration-official` 的 `references/MERGE_NODE.md`。
4. **上游数据被剥离** → 沿数据链回溯 `$json.x` 引用，查找用自身输出替换掉整个 json 的中间节点。常见嫌疑犯：Aggregate、返回二进制的 HTTP Request、Extract from File、“Run for All Items” 模式的 Code 节点、分支型 Merge。不限于此：只要某节点输出结构未包含上游字段就会发生。
5. **数据项上下文丢失** → 检查所有 Aggregate / Execute Once / Split Out 下游是否存在 `.item` 引用，改用 `$input.all().find(...)` 或 Merge 锚点。
6. **逻辑错误** → 通过 `get_workflow_execution` 逐步追踪数据，比对每个节点的实际输出与预期。
7. **真正的产品 Bug** → 依次排查 n8n 源码、GitHub Issues，然后设计变通方案。

如果问题出在外部 API，上游服务的官方 API 文档（而非 n8n 的封装描述）才是事实依据。必要时查阅 API 文档与 n8n 源码进行定位。

## 分步排查流程

当上述低成本检查未能立即锁定原因时，按以下顺序逐步推进。

### 第 1 步：确认症状

向用户明确：

- 他们期望发生什么？
- 实际发生了什么？
- 具体报错信息文本是什么？
- 上次正常运行是什么时候？之后改动了什么？

只有将模糊描述（“坏了”）具体化（“邮件发到了错误地址”或“工作流返回 500 且响应体为空”），问题才能被有效排查。

### 第 2 步：检查执行记录

```
get_workflow_execution({ executionId: <execution_id>, workflowId: <workflow_id>, includeData: true })
```

重点查看：

- **哪个节点失败了？**
- **它收到了什么输入？**
- **具体报错信息是什么？** 仔细阅读，通常直指根因。

如果没有执行 ID？请用户重新触发一次执行。

### 第 3 步：重新拉取工作流详情

```
get_workflow_details({ workflowId: <workflow_id> })
```

核实当前真实状态。用户可能看错了工作流，或记忆停留在旧版本。

逐项核对：

- 节点列表是否与用户心智模型一致。
- 连线是否符合意图：从 `get_workflow_details` 提取 `connections` 对象并与 SDK 代码核对。
- 凭据是否与预期一致（参照 `n8n-credentials-and-security-official`）。
- **上游剥离风险：** 数据源与下游 `$json.x` 消费者之间是否存在会用自身输出覆盖 json 的节点？常见嫌疑包括二进制 HTTP、Extract from File、Aggregate、“Run for All Items” 模式的 Code 节点以及分支 Merge，但任何未透传上游字段的节点都可能引发。消费者应按名称引用源节点（`$('Source Node').item.json.x`）而非 `$json`，否则字段会静默变成 null。
- **项上下文风险：** Aggregate / Execute Once / Split Out 之后是否紧跟了 `.item` 引用？n8n 可能无法确定性地配对项，在历史执行记录中留意 “The expression is referencing... multiple matching items”。

### 第 4 步：重新拉取节点类型定义

```
get_node_types([{ name: '<failed-node>', resource: '...', operation: '...' }])
```

比对实际参数 schema 与当前配置。常见不匹配：

- 缺少必填参数。
- 类型不匹配（如 string 与 number）。
- **`object` 与 `array` 在 n8n 的 UI 类型下拉框中是区分开来的**（Set、IF、Switch、Filter 等需要手工选类型的界面）。选了 `object` 就不接受数组值，反之亦然。虽然表达式内部遵循常规 JS（数组本质是对象），但这个区分在 UI 类型选择槽位上确实会咬人。当 `={{ ... }}` 表达式返回了与槽位类型不符的容器结构时务必留意。
- 配置了从属参数却未设置其父条件参数（例如填了 `credentials` 却没把 `authentication` 设为非 `'none'`，或填了 `query` 却没设 `operation === 'executeQuery'`）。传入正确的判别字段重新调用 `get_node_types` 核实。

如果人工比对 schema 与配置过于繁琐（深层嵌套参数、AI 工具子节点、大量条件分支），直接运行 `validate_node_config`，它会按每条失败项返回 `{ path, message }`。校验工具子节点时请设置 `isToolNode: true`。

### 第 5 步：使用固定数据（Pinned Data）测试

```
prepare_workflow_pin_data({ workflowId: '<id>' })
test_workflow({ workflowId: '<id>' })
```

受控输入能有效区分“工作流本身坏了”还是“真实输入数据异常”。如果固定数据跑得通但真实输入失败，问题就出在真实输入的解析处理上。

如果固定数据同样产出错误结果，通常是逻辑错误：对照预期逐节点核查输出。对测试运行调用 `get_workflow_execution` 可以拿到每一步真实发出的数据，这是判断每个节点实际行为的最终依据。

### 第 6 步：阅读 n8n 源码

当以上全部检查无误但行为依旧反常时，直接查看源码：

```
github.com/n8n-io/n8n
```

- 内置节点位于 `packages/nodes-base/nodes/<NodeName>`。
- 执行逻辑位于 `packages/cli/src/...`。
- 工作流运行时位于 `packages/core/src/...`。

代码的实际行为就是最终真相。

详见 `references/FETCHING_N8N_SOURCE.md`。

### 第 7 步：排查双端版本漂移

如果第 1–6 步全部通过但行为仍与预期不符，版本漂移是最可能的剩余原因。两端会各自独立漂移：

<!-- TEMPORARY: 待实例元数据工具上线后，将询问用户改为直接调用该工具 -->
- **用户的 n8n 实例版本。** 询问用户（UI 中位于 `Settings → About`，或通过 `GET /rest/settings` 查看）。较旧实例可能缺少本技能假定的参数或工具；极新实例则可能已迁移参数结构或工具名。建议升级至最新稳定版 n8n，若问题较新或传闻已修复，也可尝试最新 beta 版。
- **本技能插件版本。** 这些技能也会随 n8n 演进产生漂移。如果用户安装插件已有一段时间，建议在技能代码仓库执行 `git pull`（或插件管理器的更新命令）。参见 README 中的 “Drift” 章节。

漂移的典型迹象包括：`get_node_types` 中的参数结构不匹配、MCP 工具不存在或新增了参数、工具描述与技能所教内容冲突、实际行为偏离技能说明。一旦发现上述迹象，请明确向用户点出：“这可能是你的 n8n 版本与当前技能之间的版本漂移。能告诉我你的 n8n 版本以及上次更新技能的时间吗？”

如果两端都更新后问题依然存在，进入第 8 步。

### 第 8 步：上报 Bug 或制定变通方案

对于已确认的产品 Bug：

- 引导用户在 https://community.n8n.io 发帖提问。
- 向用户提供清晰的最小复现步骤。
- 检索 n8n GitHub Issues，可能已经有人提交。
- 如果造成阻塞，提供变通方案（改用其他节点或思路）并在工作流注释中说明。
- 如果官方已在修复中，用 `<!-- TEMPORARY: ... -->` 标记变通方案。

## 参考文件

| 文件 | 何时阅读 |
|---|---|
| `references/PARAMETER_VERIFICATION.md` | 怀疑参数配置有误、需要系统性复核时 |
| `references/FETCHING_N8N_SOURCE.md` | n8n 实际行为与文档矛盾、需要查阅真实源码时 |

## 反模式

| 反模式 | 会导致什么问题 | 正确做法 |
|---|---|---|
| “按理应该能行，你确定你做了 X 吗？” | 否定用户反馈，错失真实问题 | 相信用户，先调查 |
| 不看执行记录直接重跑 | 重复失败两次，毫无新信息 | 对失败运行调用 `get_workflow_execution` 并细读报错 |
| 行为与文档矛盾时仍盲信文档 | 沿用错误心智模型 | 读源码，以实际行为为准 |
| 配置好的节点报错后直接改用 Code 节点重写逻辑 | 掩盖真正原因，未解决根因 | 先诊断清楚，仅在确认为 Bug 后再采用变通方案 |
| 随机删节点做二分排查 | 浪费时间 | 通过 `get_workflow_execution` 逐步定位出错节点 |
| 让用户反复截图而不用 MCP 查看 | 效率低且易出错 | 使用 `get_workflow_details` 与 `get_workflow_execution` |
| 绕过了 Bug 却没搞懂原因就宣称“修好了” | 同类 Bug 会换个形式再次爆发 | 记录根因；若属临时变通，用 `<!-- TEMPORARY: -->` 标注 |
| 没问 n8n 版本和技能更新时间就断言是“Bug” | 往往只是版本漂移，用户一升级“Bug”就没了 | 上报前务必询问双端版本，见第 7 步 |
