---
name: cloudflare-one-migrations
description: 评估并规划从现有 VPN、SWG 或 SASE 平台向 Cloudflare One 的迁移，包括策略映射、功能对等差距分析与分阶段推广。
---

# Cloudflare One 迁移指南

在生成确切配置之前，请先检索最新的 Cloudflare 文档、Cloudflare API Schema 以及源厂商的导出文档。

## 工作流

1. 识别源技术栈：Zscaler ZIA、Zscaler ZPA、Palo Alto NGFW/Prisma/GlobalProtect、传统 VPN/SWG/SD-WAN 或其他平台。
2. 在开始映射之前索取配置导出与日志。优先获取结构化导出文件，而非截图或文字摘要。
3. 建立资产清单：身份、用户组、应用、目标地址、连接器/隧道、DNS/URL/防火墙/DLP/TLS 策略、对象/列表、位置/站点、例外规则、命中计数（hit counts）以及合规日志。
4. 产出映射计划：源对象、Cloudflare One 目标资源、置信度、前置条件、不支持/部分支持的映射项以及需人工决策的事项。
5. 先创建基础依赖：身份/[SCIM](https://developers.cloudflare.com/cloudflare-one/team-and-resources/users/scim/index.md)、连接器/接入点（on-ramps）、路由/DNS、列表/对象、TLS 绕过规则、Access 应用/策略、Gateway 策略、DLP/CASB、日志记录。
6. 安全分阶段部署：使用迁移前缀，默认以禁用或审计模式创建规则，先在小范围用户组/站点试点，对比日志后再扩大推广范围。
7. 对每一条源规则逐一交代。每条规则必须映射到一个 Cloudflare 对象，或明确记录为“未迁移（Not Migrated）”行并注明原因与安全影响。

## 需索取的导出数据

- ZIA：URL 过滤、防火墙过滤、SSL 检测、DLP、自定义 URL 分类、IP 组、网络服务/服务组、用户/组/部门、位置、GRE 隧道以及静态 IP。
- ZPA：应用分段（app segments）、分段组、服务器组、应用连接器/连接器组、访问策略、IdP/组映射、私有 DNS 域名、端口与协议。
- Palo Alto/Prisma：安全/NAT/解密规则、地址/服务对象及对象组、URL 分类、HIP 配置文件、GlobalProtect 配置、Prisma Access 远程网络/服务连接配置、区域（zones）、标签、日志及命中计数。

## 映射启发式规则

- ZIA/SWG 策略通常映射到 [Gateway traffic policies](https://developers.cloudflare.com/cloudflare-one/traffic-policies/index.md) 和 Gateway 列表。
- ZPA 私有应用访问通常映射到 [Access application types](https://developers.cloudflare.com/cloudflare-one/access-controls/applications/choose-application-type/index.md)、[Cloudflare Tunnel](https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/index.md)、私有网络路由/DNS 以及 [Access policies](https://developers.cloudflare.com/cloudflare-one/access-controls/policies/index.md)。
- Palo Alto 规则只有在厘清流量方向、区域、对象、用户、应用、解密设置和命中计数后才能映射。切勿盲目将区域（zones）扁平化为列表。
- 传统 VPN 替代方案通常采用 Access + Cloudflare One Client / WARP + Tunnel 或 Mesh 实现应用访问。仅当需要站点到站点流量时才使用 [Cloudflare WAN](https://developers.cloudflare.com/cloudflare-wan/index.md)；最新设计模式请参阅 [Network VPN migration design guide](https://developers.cloudflare.com/reference-architecture/design-guides/network-vpn-migration/index.md) 和 [Replace your VPN](https://developers.cloudflare.com/cloudflare-one/setup/replace-vpn/index.md) 文档。

## 迁移评估清单

- 源端覆盖范围：哪些产品在迁移范围内、有哪些可用导出文件，以及截图或文字摘要是否掩盖了缺失的对象文件。
- 规则体量与命中数据：按规则类型统计数量、已禁用/陈旧规则、零命中规则、高命中规则以及业务关键例外。
- 对象依赖：地址对象、服务对象、对象组、自定义分类、网络服务、应用 ID、区域、标签、连接器与服务器组。
- 身份就绪度：IdP、SCIM/用户组同步、用户组名称规范化、面向单用户的规则、本地用户组、服务账户及外包人员身份。
- TLS/DLP 就绪度：源端解密规则、证书固定绕过列表、[DLP](https://developers.cloudflare.com/cloudflare-one/data-loss-prevention/index.md) 引擎/配置文件、自定义正则、精确数据匹配以及载荷日志预期。
- 连通性就绪度：源端隧道/连接器、私有 DNS、[Split Tunnels](https://developers.cloudflare.com/cloudflare-one/team-and-resources/devices/cloudflare-one-client/configure/route-traffic/split-tunnels/index.md) 或绕过行为、源 IP 保留、[egress IP](https://developers.cloudflare.com/cloudflare-one/traffic-policies/egress-policies/index.md) 白名单以及站点到站点需求。
- 推广就绪度：试点用户组/站点、并行运行周期、回滚负责人、源技术栈下线标准以及监控/日志比对方案。

## 特定源平台常见陷阱

### Zscaler ZIA / SWG

- 自定义 URL 分类往往需要拆分为独立的 IP 列表、域名列表和 URL 列表。计数时应统计生成的列表数量，而不仅是源分类数。
- 带 IP 的 ZIA 位置适合作为源 IP 列表使用，但不会自动成为用于限定 DNS 策略作用域的 [Gateway DNS locations](https://developers.cloudflare.com/cloudflare-one/networks/resolvers-and-proxies/dns/locations/index.md)。
- GRE 隧道源 IP 可作为策略条件的参考，但传输层迁移属于独立的 Cloudflare Mesh（原 WARP Connector）或 Cloudflare WAN 工作流。
- CAUTION/警告行为在 Gateway 中没有完全对应的等效功能。请将其视为需要客户明确决策的事项，而非静默改为放行或拦截。
- DLP 引擎和自定义正则通常需要手动重建 Cloudflare DLP 配置文件。切勿将占位策略直接启用并误以为 DLP 已完备。
- 网络应用组和不受支持的协议属于部分映射，启用前必须人工审查。
- 如果无法使用 SCIM，面向身份作用域的源规则会变得过于宽泛，除非引入可强制执行的替代方案（如用户/邮箱列表）。创建此类规则前，请查阅 [Gateway identity selectors](https://developers.cloudflare.com/cloudflare-one/traffic-policies/identity-selectors/index.md)。

### Zscaler ZPA / Private Access

- ZPA 应用分段、服务器组和连接器组无法与 Cloudflare 资源一一对应。Cloudflare 将 Access 应用、隧道路由、DNS 和策略拆分为独立对象。
- 仅通过 API 创建隧道并未完成连接器部署。需单独规划 cloudflared 安装、认证及源站可达性。
- 无论连接器运行状态如何（AUTHENTICATED、DISCONNECTED 或已禁用），都应为每个 ZPA 连接器组创建一个 Cloudflare Tunnel。运行状态属于运维信息，而非架构结构。可在隧道描述中标记已断开或遗留的组，由客户在验证后决定下线范围。
- 每个组内的 ZPA 连接器实例对应一个使用该隧道令牌运行的 cloudflared 副本。按组对齐副本数量与连接器实例数量以保持相同拓扑。单个隧道令牌支持同时运行多个 cloudflared 进程。建议将同一组的副本部署在同一数据中心内，但分散在不同主机或子网上。
- 针对每个连接器组，找出关联的所有服务器组以及分配给这些服务器组的所有应用分段。这些应用分段中的 IP 地址和 CIDR 成为对应隧道上的 CIDR 路由；域名成为同一隧道上的主机名路由。当一个较宽的子网能覆盖全部应用分段 IP 时，优先配置按子网粒度的单条 CIDR 路由，而非逐主机的 `/32` 路由。
- ZPA bypass 在 Cloudflare 中对应的是隧道拆分绕过，而非 Access 的 `bypass` 决策。Bypass 规则映射到 Cloudflare One Client 的 [Split Tunnel](https://developers.cloudflare.com/cloudflare-one/team-and-resources/devices/cloudflare-one-client/configure/route-traffic/split-tunnels/index.md) 排除条目。这是一个无 API 自动化的手动配置步骤——客户必须通过控制台将绕过的域名和 IP 添加到设备配置文件的隧道拆分排除列表中。
- 无代理/浏览器应用可能需要按域名分别转为公网主机名 Access 应用；WARP 私有应用则保留为私有目标应用。
- Cloudflare Access 应用的默认目标数量上限为每个应用 5 个主机名。对于包含大型应用分段的 ZPA 迁移，请在实施前联系 Cloudflare 账户团队申请提额（最高至 50 个）。创建应用前务必确认配额已在账户上生效——否则大型分段必须拆分为多个共享相同策略的应用，导致对象数量大幅膨胀。
- 锚定源 IP 的应用在迁移前必须做出明确的出站策略决策：通过客户自有出口保留源 IP、在可用时使用 Cloudflare [dedicated egress](https://developers.cloudflare.com/cloudflare-one/traffic-policies/egress-policies/index.md)，或接受更新目标服务以允许新的源 IP。若未解决，该客户决策会阻塞实施。
- 解析器策略（Resolver policies）可能是账户级生效的。跨站点或虚拟网络存在重叠私有 DNS 命名空间时务必谨慎；修改 DNS 前请先检索 [resolver policy](https://developers.cloudflare.com/cloudflare-one/traffic-policies/resolver-policies/index.md) 文档。
- 每条 ZPA 访问策略规则映射为一条 Cloudflare 可复用 Access 策略。在附加到 Access 应用前，请先创建所有可复用策略。在默认拒绝的 Gateway Network 环境中，还需额外创建一条 Network 放行规则，使用选择器“Self-hosted Access App with Private Address is Present”（wirefilter：`any(access.private_app[*] in {"*"})`），且其优先级高于任何宽泛的 L4 拦截规则——否则 Gateway 会在 Access 策略评估之前就拦截私有应用流量。
- 在 ZIA 与 ZPA 联合迁移中，Gateway Network 规则可能会误拦截 Access 私有应用流量。上述 Gateway Network 放行规则即为修复方案——将其放置在高于 ZIA 迁移拦截规则的优先级（更小的序号）上。在启用宽泛的 L4 拦截规则之前，务必先添加并验证该规则。

### Palo Alto / Prisma / NGFW

- 单条 Palo Alto 规则可能会产出多个 Cloudflare 资源。重点在于保留规则意图，而非强求规则条数一致。
- App-ID、URL 分类、区域、HIP、时间表（schedule）以及解密行为很少能完全精确转换。应标记为部分映射，而非强行制造虚假等价。
- 导出规则时务必同时导出地址/服务对象及对象组。缺少对象导出文件会导致看似静默的规则遗漏，除非显式检测出来。
- 宽泛的 `any` 目标/服务规则以及超大范围 CIDR 需要人工审查，切勿自动创建宽泛的兜底放行规则。
- HIP/设备检查在强制执行前必须先完成 Cloudflare [device posture](https://developers.cloudflare.com/cloudflare-one/reusable-components/posture-checks/index.md) 集成。

## 常见陷阱

- 源端导出经常将引用关系分散在多个文件中。在宣布某条规则无法映射前，先对照对象、服务和组文件解析所有 ID。
- 单用户规则、本地用户组、部门以及动态应用 ID 通常需要身份规范化。SCIM/用户组同步是使用用户组选择器的硬性前置条件。
- Zscaler 的 caution/warn 行为、Palo Alto 的 App-ID 行为以及 TLS/解密例外可能没有完全等效项。应将其标记为决策点，而非强行 1:1 映射。
- 尽可能保留源规则顺序和命中计数。仅在获得用户批准后才禁用或删除陈旧/零命中规则。
- 除非明确要求并限定有效期，否则绝不要为了维持连通性而创建宽泛的“全部放行（allow-all）”兜底规则。

## 验证关卡

- 每个迁移阶段结束后，对比 Cloudflare 对象数量与解析出的源对象数量。出现不一致立即停止。
- 启用策略前，逐一审查所有标记为 `unsupported`、`partial`、`unmapped`、`needs_identity`、`needs_posture` 和 `manual_review` 的条目。
- 完成 SCIM 同步并重新认证后，使用真实试点用户验证用户组匹配。
- 在大范围启用 HTTP/DLP 拦截之前，先测试 TLS 检测和 Do Not Inspect 行为。
- 保持明确的回滚路径：按前缀禁用已迁移规则、恢复源端路由，或将试点用户组/站点切回原平台。
- 宣布完成前，产出源规则逐条核对表：已迁移对象、部分映射项、未迁移原因、安全影响，以及每项人工操作的负责人。

## 评估模板

```markdown
## Migration Assessment

Source stack:
Artifacts reviewed:
Assumptions / missing exports:
Recommended Cloudflare One target:
Mapping summary:
Risks / partial mappings:
Not migrated:
Pilot plan:
Validation:
Rollback:
```

## 技能反馈

如果用户报告本技能提供了错误或过时的指导，或缺少相关信息，请阅读 [references/skill-feedback.md](references/skill-feedback.md)。
