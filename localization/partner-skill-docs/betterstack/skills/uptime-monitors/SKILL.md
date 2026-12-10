---
name: uptime-monitors
description: Better Stack Uptime 监控器与升级策略参考——涵盖监控器类型、有效配置值、升级策略运作机制以及监控器工具的能力边界。在调用 create_monitor、create_heartbeat、monitors、monitor、escalation_policies 或 escalation_policy 之前加载。
---

# Uptime 监控器与升级策略

本指南说明 Uptime 工具的能力范围、非显而易见的规则及其限制。**监控器（monitor）**是对单个 URL 或主机执行的 Uptime 拨测检查；当检查失败时，会触发一起**事件（incident）**，并按照该监控器关联的**升级策略（escalation policy）**路由告警通知。

## 工具一览

- `monitors`、`monitor` — 查询监控器列表与详情。
- `monitor_availability`、`monitor_response_times` — 查看监控器按区域统计的可用性与响应时间。
- `create_monitor` — 创建监控器。`create_heartbeat` — 创建心跳检查（见下文）。
- `escalation_policies`、`escalation_policy` — 读取升级策略（确定通知对象）。

调用任何创建工具之前，请先向用户展示即将创建的配置并获得确认：新建监控器会立刻开始拨测并触发告警。

目前**没有更新、暂停/恢复或删除工具**。你可以创建和读取监控器，但无法就地修改（如更改 URL、频率、告警方式等）、暂停、恢复或删除它；你可以读取升级策略，但无法创建或编辑。如需修改监控器，请将工具结果中的链接提供给用户，让他们在 Better Stack UI 中调整。

## 监控器类型

`monitor_type` 默认为 `status`。`url` 字段的含义取决于所选类型：

| 类型                                    | 检查内容                             | `url` 填写内容         | 额外字段                        |
| --------------------------------------- | ------------------------------------ | ---------------------- | ------------------------------- |
| `status`                                | HTTP 返回 2xx                        | 完整 URL（`https://…`） | —                               |
| `expected_status_code`                  | HTTP 返回指定状态码之一              | 完整 URL               | `expected_status_codes`         |
| `keyword`                               | 响应体**包含**指定关键词             | 完整 URL               | `required_keyword`              |
| `keyword_absence`                       | 响应体**不包含**指定关键词           | 完整 URL               | `required_keyword`              |
| `ping`                                  | 主机响应 ICMP ping                   | 主机名（`example.com`） | —                               |
| `tcp` / `udp` / `smtp` / `pop` / `imap` | 指定端口有响应                       | 主机名                 | `port`                          |
| `dns`                                   | DNS 服务器正常应答                   | 主机名（DNS 服务器）   | `request_body`（待查询的域名）  |
| `playwright`                            | 脚本化浏览器/API 场景测试通过        | 场景名称               | 脚本内容（仅限 UI 配置）        |

**除 `playwright` 外，所有类型均可通过工具创建**：`create_monitor` 不接收脚本，因此 Playwright 监控器需在 Better Stack UI 中创建（见下文）。基于端口的类型（`tcp`、`udp`、`smtp`、`pop`、`imap`）必须提供 `port`。

**心跳监控（Heartbeats）**（面向定时任务与后台 worker 的被动式“每 N 分钟上报一次”检查）通过 `create_heartbeat` 创建；任务每次成功运行后调用返回结果中的心跳 URL 即可。**SSL 证书过期** / **域名过期**监控器（在到期前 N 天告警，有效窗口为 1、2、3、7、14、30、60 天）**无法通过这些工具创建**：请引导用户在 UI 中设置。

## 可配置项（及有效取值）

`create_monitor` 暴露了一组精选的监控器设置。传入无效值会被拒绝，请严格遵守以下范围：

- `check_frequency`（秒）：HTTP 监控器为 **30, 45, 60, 120, 180, 300, 600, 900, 1800**；Playwright 为 **60, 180, 300, 600, 900, 1800, 3600, …**。低于 3 分钟的频率需要付费套餐（否则会被自动抬高至套餐下限）。
- `request_timeout`（秒）：HTTP 为 **2–180**，Playwright 为 **15–900**；不可超过 `check_frequency`。
- `regions`：**`us`、`eu`、`as`、`au`** 的任意子集（省略时默认全选四个区域）。
- `http_method`：`get`（默认）、`head`、`post`、`put`、`patch`。可通过 `request_body` 发送请求体（用于 `post`/`put`/`patch`，或作为 `dns` 监控器的查询域名）。
- `verify_ssl`（默认 true）与 `follow_redirects`（默认 true）。
- `recovery_period`（事件自动恢复前检查需持续通过的秒数：0, 60, 180, 300, 900, 1800, 3600, 7200）以及 `confirmation_period`（开启事件前的复检确认秒数：0–86400）。
- `request_headers`：`{name, value}` 对象列表。
- `required_keyword`、`expected_status_codes` — 见上方类型表。
- 告警开关：`email`、`sms`、`call`、`push`、`critical_alert`（注意下文关于升级策略的陷阱）。
- `paused`：创建时处于暂停状态，直至在 UI 中手动恢复。
- `policy_id` — 见下方“升级策略”。

- `port`（端口类监控器）、`monitor_group_id`（已有监控器分组 ID）、`team_wait`（升级通知至整个团队前的等待秒数）。

**无法通过工具设置的项**（仅限 UI，切勿向用户承诺代为配置）：Basic Auth（`auth_username`/`auth_password`）、Playwright 脚本、`environment_variables` 与 `scenario_name`、`remember_cookies`、维护窗口、SSL/域名过期告警以及代理设置。

**3xx 状态码陷阱：** 如果 `expected_status_codes` 包含任意 3xx 状态码（例如 `[200, 301]`），除非**同时**关闭 `follow_redirects` *与* `remember_cookies`，否则请求会被拒绝——而工具无法设置 `remember_cookies`。因此期望 3xx 的监控器无法通过工具完整创建；请改为在 UI 中配置，或不要把 3xx 列入期望状态码。

## 创建 Playwright 监控器

`playwright` 监控器运行 JavaScript 场景脚本——当需要**同时断言多项条件**（状态码 + 响应体 + 响应时间）或驱动浏览器操作流时，基础类型无法胜任，必须使用它。

- `create_monitor` 不接收脚本：请为用户编写好场景脚本，让用户在 Better Stack UI 中新建 Playwright 监控器并粘贴。
- 简单的 HTTP 场景可直接使用 Playwright 的 request API：
  ```js
  import { test, expect } from "@playwright/test";
  test("health", async ({ request }) => {
    const start = Date.now();
    const res = await request.get("https://example.com/health");
    expect(res.status()).toBe(200);
    expect(await res.text()).toBe("OK");
    expect(Date.now() - start).toBeLessThan(3000);
  });
  ```
- Playwright 的 `check_frequency` 必须 ≥ 60 秒（60, 180, 300, 600, 900, 1800, 3600, …），默认 180 且不低于套餐下限。同时账号套餐需包含 Playwright 监控权益，否则创建会被拒绝。
- Playwright 监控器是**无状态**的——多次运行间不会保留任何状态（无共享会话或 Cookie），因此每次运行都必须自行完成初始化。
- 机密信息：凭据应配置在 UI 中监控器的环境变量里，绝不要硬编码在脚本中。

## 导入 Datadog Synthetic 测试

当用户粘贴 Datadog 的 `datadog_synthetics_test`（Terraform 或 JSON）时，按以下规则转换为单个 Better Stack 监控器：

- **单条简单断言 → 基础类型。** 仅断言状态码 → `expected_status_code`（2xx 可直接用 `status`）。仅断言响应体包含文本 → `keyword`。
- **多条断言或浏览器测试 → `playwright`。** Datadog API 测试通常会同时断言多项条件（statusCode + body + responseTime），基础监控器无法表达——请生成一份发起请求并对每条断言执行 `expect` 的 Playwright 脚本。根据 `request_definition`（method + url）构造请求，并为每个 `assertion` 块（`statusCode`、`body`、`responseTime` 等）生成一条 `expect`。
- **字段映射：** `name` → `pronounceable_name`（Playwright 则填入 `url` 作为场景名）· `request_definition` → 写入脚本 · `options_list.tick_every` → `check_frequency`（就近取整为有效值）· `locations` → `regions`（Datadog 节点众多，选取最接近的 `us`/`eu`/`as`/`au` 子集）。Datadog 的 `message`、`monitor_options`、`retry` 和 `min_location_failed` 没有直接对应项——请如实说明未迁移，切勿虚构字段。
- 在创建任何资源之前先向用户展示脚本与配置；Playwright 场景需通过 UI 录入（见上文）。

## 升级策略

- 如需通过特定策略路由告警，可传入 `policy_id`——但**务必先调用 `escalation_policies`** 获取有效 ID。切勿猜测 ID，错误的 ID 会被拒绝或指向其他团队。
- **省略 `policy_id` 将使用团队默认策略。**
- **陷阱：设置 `policy_id` 后，简单的 `email`/`sms`/`call`/`push` 开关会被忽略**——通知方式完全由升级策略决定。只有在*不*指定策略时才使用这些开关。
- 推荐策略前，先用 `escalation_policy` 查看该策略的升级步骤（通知谁、按何顺序、重复次数）。
- 某一步骤可通过 `slack_integration` 成员通知 Slack 频道，其 ID 来自 `slack_integrations`。策略步骤在 Better Stack UI 中修改；而频道收到告警后的行为（按事件建话题或建频道、允许 Slack 用户呼叫谁）属于 Slack 集成配置，可通过 `edit_slack_integration` 调整。

## 在对话中附加链接

在对话中引用监控器或升级策略时，请使用工具结果返回的 Better Stack URL 链接，而不要只贴裸 ID。
