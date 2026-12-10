---
name: k2
description: 构建并排查 Cloudflare K2 或 K2 Streams 持久化日志。适用于流配置、从 Workers 或 HTTP 生产记录、配置数据保留与输入源，以及通过订阅消费记录。
---

# Cloudflare K2

K2 是一种用于解耦事件生产者与消费者的持久化日志服务。请先阅读 [K2 overview](https://developers.cloudflare.com/k2/index.md)，在给出配置说明、代码、限额、可用性、权限或 API 细节前检索相关的最新文档。官方文档的权威性高于本技能。K2 目前面向 Workers Paid 套餐开放公测；请查看概览页以确认最新可用性及测试期存储限额。

## 文档索引

| 任务 | 文档 | 重点查阅内容 |
|------|------|-----------|
| 创建流并体验 K2 | [Get started](https://developers.cloudflare.com/k2/get-started/index.md) | 前置条件、配置顺序、最新 API 示例 |
| 理解流与订阅机制 | [Concepts](https://developers.cloudflare.com/k2/concepts/index.md) | 记录模型与投递行为 |
| 配置流 | [Configuration](https://developers.cloudflare.com/k2/configuration/index.md) | 输入源、认证、CORS、数据保留期 |
| 通过 HTTP 或 Worker 生产记录 | [Produce records](https://developers.cloudflare.com/k2/features/produce/index.md) | 请求与绑定语法、编码、错误、重试 |
| 通过订阅消费记录 | [Consume records](https://developers.cloudflare.com/k2/features/consume/index.md) | 租约（leases）、确认（acknowledgements）、重试、错误 |
| 分析重复消息与重投机制 | [Delivery guarantees](https://developers.cloudflare.com/k2/reference/delivery-guarantees/index.md) | 至少一次投递（at-least-once）、租约、保留期影响 |
| 评估流或消费者的容量规模 | [Limits](https://developers.cloudflare.com/k2/platform/limits/index.md) | 最新额度与大小限制 |
| 估算费用 | [Pricing](https://developers.cloudflare.com/k2/platform/pricing/index.md) | 计费状态，以及生产、消费与保留数据量的计费方式 |

针对每项任务检索上方对应页面并使用其最新示例。涉及容量或成本问题时，请在引用数值前核对最新的限额与定价，并明确说明计费是否已启用。

如需 SQL 转换并投递至 R2 Iceberg 表，请使用 `basin` 技能。如需任务队列处理，请查阅 [Queues](https://developers.cloudflare.com/queues/index.md)。

## 技能反馈

如果用户报告本技能提供了错误或过时的指导，或缺少相关信息，请阅读 [references/skill-feedback.md](references/skill-feedback.md)。
