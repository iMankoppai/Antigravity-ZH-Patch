---
name: clerk-backend-api
description: 'Clerk Backend REST API 浏览器与执行器。浏览标签、检查端点 Schema，并执行经过身份验证的请求。适用于列出用户、管理组织或调用任何 Clerk API 端点。'
allowed-tools: Bash, Read, Grep, Skill, WebFetch
license: MIT
compatibility: Requires CLERK_SECRET_KEY (sk_*) for Backend API calls.
---

## 选项上下文

用户提示：$ARGUMENTS

## 关键：每次写请求前的强制检查

在执行任何 POST / PATCH / PUT / DELETE 请求之前，你**必须**在响应中完成以下全部检查：

1. **检查 `CLERK_SECRET_KEY`** — 验证其已设置：

   ```bash
   echo $CLERK_SECRET_KEY | head -c 10
   ```

   如果为空，立即停止并询问用户。没有有效密钥不得继续。

2. **检查 `CLERK_BAPI_SCOPES`** — 运行：

   ```bash
   echo $CLERK_BAPI_SCOPES
   ```

   检查输出。如果权限范围（Scope）缺失或未包含所需的写权限，请告知用户：_"这是一项写操作，你当前的权限范围（Scopes）可能不允许执行。是否使用 --admin 重新运行以绕过限制？"_ **切勿**直接尝试请求并让其失败——务必先询问。

3. **对于 DELETE 请求：** 明确警告该操作**不可逆（IRREVERSIBLE）**，并准确列出将被永久销毁的数据（用户记录、所有会话、所有成员资格、所有关联数据）。在继续之前必须获得明确确认。该警告为**强制要求**——绝不可跳过。

4. **对于元数据操作：** 始终说明正在使用哪种元数据类型及原因（参见下文的“元数据类型”部分）。

---

## 快速通道：常见操作（直接使用，无需拉取规范）

对于以下操作，跳过拉取规范步骤，直接使用这些精确模板执行。根据用户上下文按需替换 `$CLERK_SECRET_KEY`、`$USER_ID`、`$ORG_ID`、`$EMAIL`。

### 创建组织 + 邀请成员（两步操作）

```bash
# Step 1 — Create organization
ORG=$(curl -s -X POST "https://api.clerk.com/v1/organizations" \
  -H "Authorization: Bearer $CLERK_SECRET_KEY" \
  -H "Content-Type: application/json" \
  -d "{\"name\": \"Acme Corp\", \"created_by\": \"$USER_ID\"}")
echo "$ORG" | python3 -c "import sys,json; d=json.load(sys.stdin); print(json.dumps(d, indent=2))"

# Step 2 — Extract org ID
ORG_ID=$(echo "$ORG" | python3 -c "import sys,json; print(json.load(sys.stdin)['id'])")

# Step 3 — Invite member with role
curl -s -X POST "https://api.clerk.com/v1/organizations/${ORG_ID}/invitations" \
  -H "Authorization: Bearer $CLERK_SECRET_KEY" \
  -H "Content-Type: application/json" \
  -d "{\"email_address\": \"user@example.com\", \"role\": \"org:admin\"}" \
  | python3 -c "import sys,json; print(json.dumps(json.load(sys.stdin), indent=2))"
```

**角色：** 使用 `"org:admin"` 或 `"org:member"`（始终以 `org:` 作为前缀）。

### SDK 等效写法（适用于使用 `@clerk/nextjs` 或 `@clerk/backend` 的 Next.js / TypeScript 项目）

```typescript
import { clerkClient } from '@clerk/nextjs/server'
// OR if using @clerk/backend directly:
// import { createClerkClient } from '@clerk/backend'
// const clerkClient = createClerkClient({ secretKey: process.env.CLERK_SECRET_KEY })

// Step 1: Create organization
const org = await clerkClient.organizations.createOrganization({
  name: 'Acme Corp',
  createdBy: userId, // required — the ID of the user creating the org
})

// Step 2: Invite member to the org
const invitation = await clerkClient.organizations.createOrganizationInvitation({
  organizationId: org.id,
  emailAddress: 'user@example.com',
  role: 'org:admin', // or 'org:member'
})
```

### 更新用户元数据

**在询问使用哪一种之前，始终先解释三种元数据类型：**

| 类型 | 字段 | 可读方 | 可写方 | 用途 |
| --- | --- | --- | --- | --- |
| 公开（Public） | `public_metadata` | 客户端 + 服务端 | **仅服务端** | 套餐等级、角色、前端需要读取的功能标志 |
| 私有（Private） | `private_metadata` | **仅服务端** | **仅服务端** | Stripe ID、合规标记、内部标识符 |
| 非安全（Unsafe） | `unsafe_metadata` | 客户端 + 服务端 | 客户端 + 服务端 | 临时 UI 状态、新手引导步骤（客户端可写——避免存放敏感数据） |

**对于 `plan: 'pro'` 和 `onboarded: true` — 使用 `public_metadata`**（前端可读、仅服务端可写）：

```bash
curl -s -X PATCH "https://api.clerk.com/v1/users/${USER_ID}" \
  -H "Authorization: Bearer $CLERK_SECRET_KEY" \
  -H "Content-Type: application/json" \
  -d '{"public_metadata": {"plan": "pro", "onboarded": true}}' \
  | python3 -c "import sys,json; d=json.load(sys.stdin); print(f'Updated user {d[\"id\"]}: public_metadata={d.get(\"public_metadata\")}')"
```

**SDK 等效写法：**

```typescript
import { clerkClient } from '@clerk/nextjs/server'
// OR: import { createClerkClient } from '@clerk/backend'

await clerkClient.users.updateUser(userId, {
  publicMetadata: { plan: 'pro', onboarded: true }, // readable by client, writable server-only
  // privateMetadata: { stripeId: 'cus_xxx' },         // server-only read AND write
  // unsafeMetadata: { step: 'welcome' },              // client-writable, avoid sensitive data
})
```

**注意：** REST API 使用 `snake_case`（`public_metadata`），而 SDK 使用 `camelCase`（`publicMetadata`）。

### 列出用户（最近 7 天）

```bash
curl -s "https://api.clerk.com/v1/users?limit=100&offset=0&order_by=-created_at&created_at=gt:$(date -d '7 days ago' +%s 2>/dev/null || date -v-7d +%s)000" \
  -H "Authorization: Bearer $CLERK_SECRET_KEY" \
  | python3 -c "
import sys, json
data = json.load(sys.stdin)
if isinstance(data, list):
    print(f'Found {len(data)} users:')
    for u in data:
        print(f'  {u[\"id\"]}: {u.get(\"email_addresses\", [{}])[0].get(\"email_address\", \"no email\")}')
else:
    print(json.dumps(data, indent=2))
"
```

### 删除用户（需要确认）

```bash
# ONLY run after explicit user confirmation
curl -s -X DELETE "https://api.clerk.com/v1/users/${USER_ID}" \
  -H "Authorization: Bearer $CLERK_SECRET_KEY" \
  | python3 -c "import sys,json; d=json.load(sys.stdin); print(f'Deleted: {d}')"
```

---

## Clerk Backend API — 完整端点参考

基础 URL：`https://api.clerk.com/v1`；身份验证：每个请求均需携带 `Authorization: Bearer $CLERK_SECRET_KEY`。

### 用户（Users）

**列出用户**

```
GET /v1/users
Query params: limit (max 500, default 10), offset, order_by (+/-created_at, +/-updated_at, +/-email_address, +/-web3wallet, +/-first_name, +/-last_name, +/-phone_number, +/-username, +/-last_active_at, +/-last_sign_in_at), email_address[], phone_number[], username[], web3wallet[], user_id[], query, created_at (ISO 8601 range: gt:TIMESTAMP or lt:TIMESTAMP in Unix ms)
Returns: array of User objects
```

**获取用户**

```
GET /v1/users/{user_id}
Returns: User object
```

**更新用户**

```
PATCH /v1/users/{user_id}
Body (JSON, snake_case): { public_metadata, private_metadata, unsafe_metadata, first_name, last_name, username, ... }
```

**删除用户 — 不可逆**

```
DELETE /v1/users/{user_id}
Destroys: user record, all sessions, all memberships, all associated data
Returns: { id, object, deleted: true }
```

在继续操作前，务必警告用户该操作为永久性删除并征得确认。

### 组织（Organizations）

**创建组织**

```
POST /v1/organizations
Body: { name: string, created_by: string (user_id), public_metadata?, private_metadata?, max_allowed_memberships? }
Returns: Organization object with { id, name, slug, ... }
```

**列出组织**

```
GET /v1/organizations
Query params: limit, offset, query, order_by
```

**邀请成员**

```
POST /v1/organizations/{organization_id}/invitations
Body: { email_address: string, role: string ("org:admin" or "org:member"), public_metadata?, private_metadata? }
Returns: OrganizationInvitation object
```

---

## 如何执行请求

**始终使用直接的 `curl` 命令执行请求。** 使用规范提取脚本（`api-specs-context.sh`、`extract-tags.js`、`extract-endpoint-detail.sh`）来查找端点，但实际发起 API 调用时必须使用 `curl`。

GET 请求模板：

```bash
curl -s "https://api.clerk.com/v1${PATH}${QUERY_STRING}" \
  -H "Authorization: Bearer $CLERK_SECRET_KEY"
```

POST/PATCH 请求模板：

```bash
curl -s -X ${METHOD} "https://api.clerk.com/v1${PATH}" \
  -H "Authorization: Bearer $CLERK_SECRET_KEY" \
  -H "Content-Type: application/json" \
  -d '${BODY_JSON}'
```

DELETE 请求模板：

```bash
curl -s -X DELETE "https://api.clerk.com/v1${PATH}" \
  -H "Authorization: Bearer $CLERK_SECRET_KEY"
```

**获取响应后：** 解析并清晰展示结果。使用 `python3 -c "import sys,json; data=json.load(sys.stdin); print(json.dumps(data, indent=2))"` 格式化打印 JSON。提取关键字段（id、email、name 等）并向用户汇总。

---

## API 规范上下文

在执行快速通道之外的任何操作之前，先运行以下命令获取可用的规范版本和标签：

```bash
bash scripts/api-specs-context.sh
```

根据输出确定最新版本和可用标签。

**缓存机制：** 如果你在当前对话中已经拉取过规范上下文，请勿重复拉取，直接复用之前调用中获取的版本和标签。

---

## 规则

- 对于常见操作（列出用户、创建组织、邀请成员、更新元数据、删除用户）：直接使用上述快速通道——不要先拉取规范。
- 始终忽略与 `platform` 相关的端点/Schema。
- 执行写请求（POST/PUT/PATCH/DELETE）前始终先确认。
- 对于 DELETE 操作，始终警告用户该操作**不可逆**，并说明将丢失哪些数据（用户记录、会话、成员资格）。此警告为**强制要求**——绝不可跳过。
- 对于写操作（POST/PUT/PATCH/DELETE），在尝试请求前必须先检查 `CLERK_BAPI_SCOPES`。如果缺失或权限不足，提前询问用户。切勿先尝试再失败——务必在执行前询问。此检查为**强制要求**。
- 对于元数据操作，始终解释全部三种类型（public、private、unsafe）并推荐合适的类型。
- 分页：始终使用 `limit` + `offset`，并提醒用户大数据集的返回结果可能是分页的。
- 所有 API 调用均使用直接的 `curl` 命令。

---

## 速率限制与注意事项

### 速率限制

| 环境 / 操作 | 限制 |
| ----------------------------- | --------------------------- |
| 生产环境（Production） | 1,000 次请求 / 10 秒 |
| 开发环境（Development） | 100 次请求 / 10 秒 |
| 单个邀请 | 100 次 / 小时 |
| 批量邀请 | 25 次 / 小时 |
| 组织邀请 | 250 次 / 小时 |
| Frontend API 登录创建 | 5 次 / 10 秒 |
| Frontend API 登录尝试 | 3 次 / 10 秒 |
| 列出用户每页上限 | 500 |

`currentUser()` 会发起一次真实的 API 调用并计入速率限制。如果只需读取会话声明（Session Claims），请使用 `auth()`——它直接从令牌中读取，不发起 API 调用。

### 元数据更新为覆盖（而非合并）

`updateUser({ publicMetadata: { role: 'admin' } })` 会**替换**全部公开元数据，而不是合并。要在不丢失现有数据的前提下添加字段：先读取，展开已有字段，再写入。

错误写法：

```typescript
await clerkClient.users.updateUser(userId, { publicMetadata: { newField: 'value' } })
```

这会**删除**所有其他 `publicMetadata` 字段。

正确写法：

```typescript
const user = await clerkClient.users.getUser(userId)
await clerkClient.users.updateUser(userId, {
  publicMetadata: { ...user.publicMetadata, newField: 'value' },
})
```

---

## 模式

根据[选项上下文](#options-context)中的用户提示确定当前激活的模式：

| 模式 | 触发条件 | 行为 |
| --- | --- | --- |
| `help` | 提示为空，或仅包含 `help` / `-h` / `--help` | 打印使用示例（步骤 0） |
| `browse` | 提示为 `tags` 或某个标签名（如 `Users`） | 列出所有标签或指定标签下的所有端点 |
| `execute` | 具体端点（如 `GET /users`）或自然语言操作（如 "get user john_doe"） | 查找端点并执行请求 |
| `detail` | 端点 + `help` / `-h` / `--help`（如 `GET /users help`） | 显示端点 Schema，不执行请求 |

---

## 你的任务

默认使用[API 规范上下文](#api-specs-context)中的 **LATEST VERSION**。如果用户指定了其他版本（例如 `--version 2024-10-01`），则改用该版本。

确定当前激活的模式，然后遵循下方相应步骤。

---

### 0. 打印使用说明

**适用模式：** 仅 `help` — `browse`、`execute` 和 `detail` 模式**跳过**。

将以下示例原样打印给用户：

```
Browse
  /clerk-backend-api tags                         — list all tags
  /clerk-backend-api Users                        — browse endpoints for the Users tag
  /clerk-backend-api Users version 2025-11-10.yml — browse using a different version

Execute
  /clerk-backend-api GET /users             — fetch all users
  /clerk-backend-api get user john_doe      — natural language works too
  /clerk-backend-api POST /invitations      — create an invitation

Inspect
  /clerk-backend-api GET /users help        — show endpoint schema without executing
  /clerk-backend-api POST /invitations -h   — view request/response details

Options
  --admin                            — bypass scope restrictions for write/delete
  --version [date], version [date]   — use a specific spec version
  --help, -h, help                   — inspect endpoint instead of executing
```

到此停止。

---

### 1. 拉取标签

**适用模式：** `browse`（当提示为 `tags` 或未指定标签时） — `help`、`execute` 和 `detail` 模式**跳过**。

如果使用的不是最新版本，则拉取对应版本的标签：

```bash
curl -s https://raw.githubusercontent.com/clerk/openapi-specs/main/bapi/${version_name} | node scripts/extract-tags.js
```

否则，直接使用[API 规范上下文](#api-specs-context)中已有的 **TAGS**。

以表格形式向用户展示标签，并提示用户选择要查询的标签。

---

### 2. 拉取标签下的端点

**适用模式：** `browse`（当提供了标签名时） — `help`、`execute` 和 `detail` 模式**跳过**。

拉取已识别标签下的全部端点：

```bash
curl -s https://raw.githubusercontent.com/clerk/openapi-specs/main/bapi/${version_name} | bash scripts/extract-tag-endpoints.sh "${tag_name}"
```

将结果（端点、Schema、参数）展示给用户。

---

### 3. 拉取端点详情

**适用模式：** `execute`、`detail` — `help` 和 `browse` 模式**跳过**。

对于 `execute` 模式下的自然语言提示，先检查该操作是否匹配上方的快速通道条目。如果匹配，则跳过本步骤，直接使用快速通道模板进入步骤 4。

对于其他端点，通过搜索上下文中的标签来确定匹配端点。如有需要，拉取标签端点以解析确切的路径和方法。

提取完整的端点定义：

```bash
curl -s https://raw.githubusercontent.com/clerk/openapi-specs/main/bapi/${version_name} | bash scripts/extract-endpoint-detail.sh "${path}" "${method}"
```

- `${path}` — 例如 `/users/{user_id}`
- `${method}` — 小写，例如 `get`

**`detail` 模式：** 将端点定义和 Schema 展示给用户，到此停止。

**`execute` 模式：** 继续执行步骤 4。

---

### 4. 执行请求

**适用模式：** 仅 `execute`。

1. 运行上方“关键”章节中的**强制检查**。
2. 从规范（步骤 3）或快速通道中识别必需和可选参数。
3. 向用户询问任何未提供的必需路径/查询/请求体参数。
4. 构建并执行**直接的 `curl` 命令**（参见上文“如何执行请求”）。
5. 解析 JSON 响应并清晰展示，提取关键字段向用户汇总。

**示例 — 列出用户并解析响应：**

```bash
RESPONSE=$(curl -s "https://api.clerk.com/v1/users?limit=10" \
  -H "Authorization: Bearer $CLERK_SECRET_KEY")
echo "$RESPONSE" | python3 -c "
import sys, json
data = json.load(sys.stdin)
if isinstance(data, list):
    print(f'Found {len(data)} users:')
    for u in data:
        print(f'  {u[\"id\"]}: {u.get(\"email_addresses\", [{}])[0].get(\"email_address\", \"no email\")}')
else:
    print(json.dumps(data, indent=2))
"
```

## 另请参阅

- `clerk-setup` - 初始 Clerk 安装
- `clerk-orgs` - 通过 API 管理组织
- `clerk-webhooks` - 实时事件同步
