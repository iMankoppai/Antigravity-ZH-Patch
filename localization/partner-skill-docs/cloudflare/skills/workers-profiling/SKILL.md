---
name: workers-profiling
description: 对已部署的 Cloudflare Workers 和 Durable Objects 进行 CPU 使用率与内存分配剖析或调试，并利用剖析结果优化代码。
---

# Workers 性能剖析

在已部署的代码中定位高开销函数或内存分配热点，并制定修复方案。

## 检索文档

请先阅读 [production profiling guide](https://developers.cloudflare.com/workers/observability/profiling-in-production/index.md)，了解 Workers 与 Durable Objects 性能剖析的工作原理。

## 剖析步骤

1. 明确症状与受影响的工作负载：CPU 使用率、延迟、内存分配压力或内存持续增长。
2. 与用户确认目标账户、Worker、环境及已部署版本。
3. 对于 Durable Object，还需确认其所属 Worker、命名空间和实例。
4. 根据最新指南中支持的类型及含义，选择 CPU 剖析或堆（heap）剖析。

尽可能使用 [`cf` CLI](https://developers.cloudflare.com/cf/index.md) 采集剖析文件。如果用户要求使用 `cf`，请检查已安装版本的命令帮助与可用 Schema。

如果尚未安装 `cf`，可以考虑询问用户是否愿意安装。

剖析 API 会返回一个 pprof 文件，你可以直接分析，或借助 Go 的 `pprof` 等合适工具进行分析。

## 检查证据

- 读取 pprof 文件并分析性能热点。
- 在证据支持的情况下，将热点映射回具体函数和源码位置；若缺少符号信息或源码映射，如实报告。
- 如果文件名和函数名指向编译生成的 JavaScript，可建议用户启用 source maps 后重新采集剖析数据。

## 优化

基于采集到的证据，提出能够解决已识别问题的最小代码改动。

## 汇报发现

输出一份简明报告，包含：

- 每项发现的证据：文件、函数、源码位置及带单位的指标（如有）。
- 最小可执行改动以及验证优化效果的方法。

## 技能反馈

如果用户报告本技能提供了错误或过时的指导，或缺少相关信息，请阅读 [references/skill-feedback.md](references/skill-feedback.md)。
