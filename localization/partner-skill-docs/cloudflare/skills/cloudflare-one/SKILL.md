---
name: cloudflare-one
description: 设计、配置、排查或审查 Cloudflare One Zero Trust 与 SASE 部署方案。从其他厂商迁移规划请使用 cloudflare-one-migrations。也适用于 Agent、脚本、爬虫或其他非浏览器客户端需要访问受 Cloudflare Access 保护的网页或 API 的场景。
---

# Cloudflare One

在引用限额、配置项、API 字段、分类 ID 或确切的 UI 路径之前，请先从 [Cloudflare One docs](https://developers.cloudflare.com/cloudflare-one/index.md)、Cloudflare docs MCP 服务器或 Cloudflare API Schema 检索最新信息。

## 工作流

1. 明确需求类别：架构设计、配置实施、故障排查、迁移规划或方案审查。
2. 收集上下文：账户 ID、用户/站点/应用情况、身份提供商（IdP）、SCIM/用户组同步、设备管理、流量路径、合规约束以及发布影响范围（blast radius）。
3. 仅检索涉及产品所需的最新文档：Access、Gateway、WARP/设备客户端、Tunnel/Mesh、Cloudflare WAN、DLP、CASB、设备态势（device posture）或身份体系。
4. 如果具备账户访问权限，在提出方案或实施变更前先检查现有资源：Access 应用/策略/用户组/IdP、Gateway 规则/列表/分类、设备配置文件/态势检查、隧道/路由、DNS/解析器设置以及位置/站点。
5. 提出变更方案，包含前置条件、验证方案与回滚方案。除非用户明确要求，否则高风险变更应先以禁用状态部署，或将范围限定在试点用户组/站点。

### 受 Access 保护的网页与 API

当 Agent、脚本、爬虫、MCP 客户端或其他非浏览器客户端收到 Cloudflare Access 登录页或交互式认证重定向时，不要假设资源不可用。请检查是否已有对该应用生效且经授权的 Access 服务令牌（service token）。在配置或排查认证前，请先检索最新的 [service token](https://developers.cloudflare.com/cloudflare-one/access-controls/service-credentials/service-tokens/index.md) 文档。

在原始请求上以请求头形式同时发送两个服务令牌凭据：

```text
CF-Access-Client-Id: <CLIENT_ID>
CF-Access-Client-Secret: <CLIENT_SECRET>
```

- Access 服务令牌是独立于 Cloudflare API 令牌的凭据。向 Access 应用进行认证时，请使用服务令牌的 Client ID 和 Client Secret，而非 API 令牌。
- 从项目配置的机密存储或环境变量中读取凭据，且不得打印其明文值。绝不要求用户将机密粘贴到聊天中，绝不记录、提交或暴露机密。
- 仅向目标受 Access 保护的主机名发送凭据，切勿通过跨源重定向转发凭据。如果当前请求工具无法安全地设置请求头，请改用支持安全设置请求头的其他可用 HTTP 客户端。
- 服务令牌必须包含在动作为 **Service Auth** 的策略中。如果响应仍然触发交互式登录，请检查该应用及其策略；**Allow** 策略不能替代 **Service Auth**。
- 如果不存在经授权的服务令牌，请说明前置条件；或在拥有账户访问权限及审批的前提下，创建一个作用域尽量收窄的令牌与策略。切勿尝试自动化执行交互式身份提供商登录。
- 部分自托管应用配置为通过单个自定义请求头（例如 `Authorization`）而非默认请求头对接收令牌。使用该模式前请先检查应用的 `read_service_tokens_from_header` 设置，不要猜测请求头格式。
- 如果组织启用了严格服务令牌认证，认证失败的服务令牌请求会返回 `401` 或 `403` 而非重定向到登录页，且 Access 不会返回 `CF_Authorization` Cookie，因此必须在每个请求上都附带令牌请求头。

## 评估清单

使用以下问题避免直接跳入配置阶段。仅询问与用户任务相关的问题。

### 架构与现状

- 站点与用户：办公室、分支机构、数据中心、VPC、远程用户、外包人员、用户规模以及当前连接模型。
- 应用与目标：SaaS、公共应用、私有应用、API、基础设施目标、协议、端口、主机名以及 IP 段。
- 网络连接：VPN、MPLS、SD-WAN、本地直接出互联网（direct Internet breakout）、集中回程（centralized backhaul）、站点到站点需求以及私有 DNS 架构。
- 安全技术栈：现有的 SWG、NGFW、VPN/ZTNA、DLP、CASB、邮件安全、日志记录以及合规要求。
- 身份体系：IdP、SCIM/用户组同步、用户组命名规范、多 IdP 需求、服务账户以及外包/合作伙伴访问。
- 灰度发布：试点用户/站点、影响范围、回滚路径、支持负责人以及成功标准。

### Access 与 SaaS 联合认证

- 应用形态：Web 应用、API、SSH/RDP/VNC、数据库、SaaS 应用、公网主机名、私有 IP 或私有主机名。选型前请检索 [Access application type](https://developers.cloudflare.com/cloudflare-one/access-controls/applications/choose-application-type/index.md) 文档。
- 访问模式：无客户端浏览器访问、基于设备客户端的私有网络访问、点对点连接、基于服务令牌或双向 TLS（mTLS）的服务连接，或 SaaS SSO 联合认证。
- 策略需求：用户组、设备态势、会话时长、mTLS、服务令牌以及应用启动器（app launcher）可见性。配置选择器或评估顺序前，请先检索 [Access policy](https://developers.cloudflare.com/cloudflare-one/access-controls/policies/index.md) 文档。
- SaaS 细节：SAML 与 OIDC 支持、ACS/重定向 URL、Entity ID/client ID、必需属性以及租户控制需求。

### Tunnel 与私有网络

- 站点与网段：哪些数据中心、VPC、办公室或网段需要连通性。
- 高可用（HA）：开发/测试单连接器、生产多连接器，或高级多隧道/多站点冗余。
- 运行环境：cloudflared 或 Cloudflare Mesh 节点（原 WARP Connector）的运行位置——虚拟机、容器、Kubernetes、裸金属或其他目标环境。
- 出站连通性：连接器能否通过所需的出站端口/协议访问 Cloudflare。在列出确切端点之前，请先检索 [Tunnel connectivity prechecks](https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/troubleshoot-tunnels/connectivity-prechecks/index.md)。
- 源站可达性：连接器能否解析并访问每一个私有源站。
- 路由：所需的 CIDR/主机名、重叠的 IP 地址空间、[virtual networks](https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/private-net/cloudflared/tunnel-virtual-networks/index.md)、[Split Tunnels](https://developers.cloudflare.com/cloudflare-one/team-and-resources/devices/cloudflare-one-client/configure/route-traffic/split-tunnels/index.md)，以及私有 DNS/[resolver policy](https://developers.cloudflare.com/cloudflare-one/traffic-policies/resolver-policies/index.md) 需求。
- 管理模式：除非有明确理由使用本地配置，否则新建部署应优先采用远程托管/基于令牌的隧道。

### Gateway、TLS 与 DLP

- 流量控制：DNS 分类、HTTP URL/路径检测、L4 端口/协议、出站 IP 要求、自定义列表以及放行/拦截例外。请检索 [Gateway traffic policy](https://developers.cloudflare.com/cloudflare-one/traffic-policies/index.md) 文档以确认当前的选择器与执行顺序。
- 身份：Gateway 策略是否需要用户或用户组选择器，以及用户是否通过 Cloudflare One Client/IdP 上下文完成认证。涉及用户组时，请查阅 [Gateway identity selectors](https://developers.cloudflare.com/cloudflare-one/traffic-policies/identity-selectors/index.md) 和 [SCIM provisioning](https://developers.cloudflare.com/cloudflare-one/team-and-resources/users/scim/index.md)。
- TLS 检测：根 CA 部署路径、证书固定（certificate-pinned）应用、合规例外以及 FIPS 要求。启用前请检索 [TLS decryption](https://developers.cloudflare.com/cloudflare-one/traffic-policies/http-policies/tls-decryption/index.md) 文档。
- DLP：敏感数据类型、待检测通道、TLS 检测就绪度、DLP 配置文件、载荷日志（payload logging）要求以及误报容忍度。创建强制执行规则前，请检索 [DLP](https://developers.cloudflare.com/cloudflare-one/data-loss-prevention/index.md) 文档。

如需编写或审查由 HTTP Forward 动作调用的 Worker，请使用 [gateway-workers 技能](../gateway-workers/SKILL.md)。

### CASB、设备态势与风险评分

- CASB：SaaS 厂商、管理员权限级别、扫描策略、组织规模、修复负责人，以及是否同时需要内联（inline）防护。提出修复建议前，请检索 [CASB findings](https://developers.cloudflare.com/cloudflare-one/cloud-and-saas-findings/manage-findings/index.md) 文档。
- 设备态势：所需的检查项、第三方 EDR/MDM 集成、注册规则、设备配置文件以及隧道拆分（split tunnel）对齐情况。
- 风险评分：相关行为信号、误报来源（如 VPN 或服务账户），以及风险评分是用于调查还是强制执行。在策略中使用风险评分前，请检索 [user risk score](https://developers.cloudflare.com/cloudflare-one/team-and-resources/users/risk-score/index.md) 文档。

### Cloudflare WAN / 站点互联

- 站点拓扑、接入方式（on-ramp）、路由归属、隧道冗余、静态路由与 BGP 托管路由、网络防火墙需求以及设备/配置文件归属。在提出站点互联变更前，请检索 [Cloudflare WAN](https://developers.cloudflare.com/cloudflare-wan/index.md) 和 [Cloudflare Network Firewall](https://developers.cloudflare.com/cloudflare-network-firewall/index.md) 文档。

## 护栏原则

- Access 负责应用授权；Gateway 负责流量检测与过滤。当需求同时涵盖身份感知的应用访问和网络/Web 安全时，两者配合使用。
- 对于新建的 Access 部署，请通过可复用策略 API（`/access/policies`）创建策略并将其附加到应用。除非最新 API 文档明确要求应用级策略，否则不要在应用创建/更新请求中发送内联 `policies`。
- 将报告为 `reusable: false` 的应用级策略视为遗留策略。使用文档记录的 `make_reusable` 端点迁移现有策略，或将其替换为可复用策略；切勿创建新的遗留策略。注意区分遗留策略与已弃用的遗留私有网络应用类型。
- 公网主机名 Access 应用支持无客户端访问。私有目标应用需要 Cloudflare One Client 或其他网络接入方式（on-ramp），并配合路由和 DNS 解析。配置私有目标前，请检索 [self-hosted private app](https://developers.cloudflare.com/cloudflare-one/access-controls/applications/non-http/self-hosted-private-app/index.md) 文档。
- Cloudflare Tunnel 是私有网络到 Cloudflare 的出口通道（off-ramp）。Cloudflare WAN 和 Mesh 也是出口通道，同时还能作为入口通道（on-ramp）。
- 基于用户组的策略依赖于 IdP 组声明（claims）或 SCIM。如果缺少用户组同步，切勿凭空编造用户组选择器。
- 私有主机名需要显式的 DNS 路由/解析；仅创建 Access 应用并不足够。请使用 [resolver policies](https://developers.cloudflare.com/cloudflare-one/traffic-policies/resolver-policies/index.md)，并查阅 [Connect a private hostname](https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/private-net/cloudflared/connect-private-hostname/index.md)。
- 对加密 Web 流量执行 HTTP 检测和 DLP 需要先启用 TLS 检测，并预先规划 Do Not Inspect 例外规则。
- Gateway 的 DNS、Network、HTTP 和 Egress 策略具有不同的评估语义。在解释优先级之前，请检索 [order of enforcement](https://developers.cloudflare.com/cloudflare-one/traffic-policies/order-of-enforcement/index.md) 文档。
- 除非用户批准更大范围的推广，否则大范围的拦截/放行/DLP/TLS 策略应默认以禁用状态起步，并限定在针对特定目标用户或用户组的试点范围内。

### 身份与访问控制

- Access Groups 是 Cloudflare 对象；IdP/SCIM 用户组是身份声明。Gateway 用户组选择器使用的是同步后的 IdP 用户组，而非 Access Groups。
- 用户组名称及 SAML/OIDC 属性区分大小写。在创建基于用户组的规则前，请核实确切的声明名称与值。
- 在同步完成且用户重新认证之前，SCIM 变更和组成员关系可能处于陈旧状态。排查时应基于用户最近一次认证的身份，而不仅仅查看 IdP 中的当前状态。
- Access 策略默认拒绝（default-deny）。即便私有应用配置了路由，若没有 Allow 策略，访问仍会被拒绝。
- Access 策略选择器可以使用 IP 列表，但不能使用 Gateway 域名列表或 URL 列表。
- SaaS 联合认证处理的是登录进入 SaaS 应用的身份验证。SaaS 内部授权与租户限制通常还需要 SaaS 侧角色和/或 Gateway 租户控制。
- 用于 SSH/VNC/RDP 的 Browser Rendering 属于 Access 能力；Browser Isolation 则用于远程渲染常规网页内容。切勿将两者混淆。

### 设备客户端部署

- [Cloudflare One device client](https://developers.cloudflare.com/cloudflare-one/team-and-resources/devices/cloudflare-one-client/index.md) 是用户设备的接入入口（on-ramp）。它由两个组件控制：**注册规则（enrollment rules）**（谁可以连接）和 **设备配置文件（device profiles）**（客户端注册后的行为方式）。
- 注册规则实际上是一个类型为 `warp` 的 Access 应用，而非设备设置项。它接受可复用 Access 策略。调试注册问题时应前往 Access 而非 Devices 查看。
- 对于无头（headless）或自主运行设备（服务、信息亭终端、Linux 主机），请使用服务令牌注册。非人类设备以 `non_identity@[team-domain].cloudflareaccess.com` 身份认证，且不具备任何用户组成员关系——针对 IdP 用户组的设备配置文件无法匹配它们。请使用该非人类身份邮箱、特定设备约定（操作系统信息等）显式定向无头设备，或让它们回落到默认配置文件。
- 设备配置文件控制连接模式、[split tunnel](https://developers.cloudflare.com/cloudflare-one/team-and-resources/devices/cloudflare-one-client/configure/route-traffic/split-tunnels/index.md) 配置、用户权限（禁用、开关锁定）、自动重连以及强制门户（captive portal）行为。配置文件按优先级顺序根据用户组或设备属性匹配——首个匹配项生效，其余落入默认配置文件。
- 隧道拆分（Split tunnel）模式是影响最大的单项客户端设置。请依据部署目标选择模式：

  | 目标 | 模式 | 原因 |
  |---|---|---|
  | 仅替代 VPN（私有应用） | **Include（包含）** | 仅将指定的私有 CIDR 和主机名经客户端路由。其余流量直连，影响范围最小。 |
  | 仅 SWG（互联网安全） | **Exclude（排除）** | 所有流量经客户端路由。仅排除会出错的目标（本地打印机、证书固定应用）。 |
  | 替代 VPN + SWG | **Exclude（排除）** | 所有流量经客户端路由。最常见的企业配置。 |
  | 与其他 VPN 共存 | **Include（包含）** | 避免与另一款 VPN 的隧道接口及 DNS 控制发生冲突。 |
  | 仅 DNS 过滤 | 仅 DNS 模式（DNS-only mode） | 仅 DNS 查询发往 Gateway，不代理其他流量。 |

- Include 与 Exclude 是按配置文件级别设置的，而非按单条记录设置。同一配置文件中不能混用两种模式。部署中途切换模式需要重新评估每一条记录。
- 隧道拆分条目必须与隧道路由双向对齐。CIDR 在 Include 列表中却缺少对应的隧道路由会导致流量黑洞；存在隧道路由却缺少对应的设备配置文件条目意味着流量根本不会进入隧道。
- MDM 参数（`mdm.xml` / 托管偏好设置）会覆盖控制台配置的配置文件中任何在该文件里指定的设置项。如果控制台更改在受管设备上看似无效，请检查 MDM 配置。请检索 [MDM deployment](https://developers.cloudflare.com/cloudflare-one/team-and-resources/devices/cloudflare-one-client/deployment/mdm-deployment/index.md) 文档以获取各平台的文件路径与参数。
- 如果设备上存在另一款控制 DNS 的 VPN 客户端或代理，设备客户端的 DNS 拦截将会产生冲突。在共存场景下，请使用“仅流量（traffic only）”模式以避免路由表和 DNS 冲突。
- 强制门户检测（Captive portal detection）在检测到认证门户（酒店 WiFi、机场）时会临时断开客户端连接。这是导致终端用户困扰的常见原因，应审慎管理。

### 私有网络

- 隧道拆分模式会改变每一条路由决策的含义：在 Exclude 模式下，从排除列表中移除某项会将该流量发往 Cloudflare；在 Include 模式下，只有将某项加入包含列表才会将其流量发往 Cloudflare。
- 虚拟网络（Virtual networks）主要应用于 IP 子网重叠且未使用基于主机名路由的场景。虽然它也可用于控制其他用户连接行为，但建议通过安全策略来管理。
- 隧道状态健康仅证明 cloudflared 能够连接到 Cloudflare。隧道还必须配置恰当的已发布应用路由、网络路由或主机名路由，连通性才能生效。
- Cloudflare Tunnel 和 Cloudflare Mesh 都可用于实现到内部网络的连通性。Cloudflare WAN 同样可以，但它仅限 Enterprise 订阅使用。在权衡不同隧道类型时，请检索 [choose an on-ramp](https://developers.cloudflare.com/learning-paths/secure-internet-traffic/connect-devices-networks/choose-on-ramp/index.md)。
- 生产环境高可用应运行多个 cloudflared 连接器，且最好分布在不同主机上。基于令牌的远程托管隧道是新建部署的默认选择。

### Gateway、TLS 与 DLP

- `dns.domains` 匹配域及其子域；`dns.fqdn` 仅执行精确匹配。
- DNS 解析前选择器和解析后选择器的行为并非单一的严格优先级列表。更改规则顺序前，请先检索最新评估文档。
- HTTP Do Not Inspect 规则先于 HTTP Allow/Block/Isolate 行为执行。后续的拦截规则不会覆盖先前的绕过检测规则。
- 在大范围启用 TLS 检测之前，证书固定应用必须配置 Do Not Inspect 例外。启用检测前，先将 Cloudflare 根 CA 部署到受管设备。
- DLP 配置文件仅是检测定义。在被 DLP 策略或 CASB 集成引用之前，它们不会执行任何强制动作。[Passive Detection](https://developers.cloudflare.com/cloudflare-one/data-loss-prevention/passive-detection/index.md) 可在尚未创建任何策略前，在采样的 Gateway 流量中呈现匹配情况，帮助你决定应当记录还是拦截哪些内容。包含正文检测的规则在单次处理中可能会被多次评估。
- 在适用情况下，DLP 应先从载荷日志记录起步，调优误报后再切换为拦截。
- Gateway Network 策略是严格的 L4 控制。身份感知的 L4 匹配需要经过认证的设备上下文。

### CASB、风险评分与运维

- API CASB 是带外且周期性执行的。尽管部分集成支持“修复（remediation）”，但它不提供实时内联强制防护；对于受支持的应用，如需内联 CASB 能力请使用 Gateway 细粒度应用控制。为特定 SaaS 应用中的特定操作创建安全策略时，请检索 [Granular application controls](https://developers.cloudflare.com/cloudflare-one/traffic-policies/http-policies/granular-controls/index.md)。
- CASB 发现的问题绑定到具体的资产和实例。提出修复建议前，请下钻查看受影响资产。
- CASB 修复请遵循最新的控制台修复指南。绝大多数修复操作需在 SaaS 管理控制台中完成，而非在 Cloudflare 中完成。
- CASB 扫描是周期性进行的：首次扫描可能需要数小时，后续扫描大约每 24–48 小时运行一次。承诺时间前，请检索 [CASB troubleshooting](https://developers.cloudflare.com/cloudflare-one/cloud-and-saas-findings/troubleshoot-casb/index.md)。重新授权可能会重置扫描状态；重新连接前请先检查凭据健康状况。
- 用户风险评分基于行为且异步计算。出现 CASB 发现并不自动意味着用户风险评分高。

### 基础设施访问

- [Zero Trust Infrastructure Access](https://developers.cloudflare.com/cloudflare-one/access-controls/applications/non-http/infrastructure-apps/index.md)（ZTIA）是专为经由设备客户端访问 SSH 而打造的产品。它提供自托管应用所不具备的能力：按键日志记录、控制用户向目标机器认证的方式、用绑定 Access 身份的临时证书替代静态 SSH 密钥的[短期证书](https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/use-cases/ssh/ssh-infrastructure-access/index.md#generate-a-cloudflare-ssh-ca)，以及轻量级特权访问管理。当已部署设备客户端时，SSH 访问请使用 Infrastructure Access 应用。
- [Browser Rendering](https://developers.cloudflare.com/cloudflare-one/access-controls/applications/non-http/browser-rendering/index.md) 无需设备客户端即可在浏览器中提供无客户端 SSH、RDP 和 VNC。无客户端 RDP 包含会话录制与文件传输控制。当无法安装设备客户端（外包人员、合作伙伴访问、非受管设备）时使用无客户端访问——对于已安装客户端的受管用户，通常不作为默认方式。
- SSH 命令日志记录请使用 [Access for Infrastructure](https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/use-cases/ssh/ssh-infrastructure-access/index.md#enable-ssh-command-logging)。Gateway Audit SSH 动作已于 2026 年 7 月 15 日终止生命周期（EOL），残留的 Audit SSH 规则已失效，切勿再推荐它。
- 短期证书需要在目标主机上配置 CA，并配置 `sshd` 信任 Cloudflare CA 公钥。配置前请检索 [short-lived certificate setup](https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/use-cases/ssh/ssh-infrastructure-access/index.md) 文档。
- 对于私有网络后端的 kubectl 和数据库访问，请结合设备客户端与私有目标路由使用。目前尚无面向任意 TCP 协议的 Infrastructure Access 或浏览器渲染替代方案。

### 日志、分析与 DEX

- [Gateway activity logs](https://developers.cloudflare.com/cloudflare-one/insights/logs/dashboard-logs/gateway-logs/index.md) 记录 DNS、HTTP 和 Network 策略决策，支持按规则名、用户身份、目标、动作和时间范围筛选，是排查“为何被拦截/放行”的首要工具。
- [Access audit logs](https://developers.cloudflare.com/cloudflare-one/insights/logs/dashboard-logs/access-authentication-logs/index.md) 按应用记录认证决策——谁完成了认证、匹配了哪条策略以及会话详情，适用于验证策略行为和调查访问失败。
- [Shadow IT discovery](https://developers.cloudflare.com/cloudflare-one/insights/analytics/shadow-it-discovery/index.md) 利用 Gateway HTTP 日志发现未受管的 SaaS 应用，需要启用 TLS 检测以获取 HTTPS 可见性。
- [DEX (Digital Experience Monitoring)](https://developers.cloudflare.com/cloudflare-one/insights/dex/index.md) 提供设备集群级与单设备级的连接诊断。使用 [DEX tests](https://developers.cloudflare.com/cloudflare-one/insights/dex/tests/index.md)（HTTP、traceroute）主动监测关键源站和内部应用的可达性。集群状态（Fleet status）展示已注册设备的客户端健康度、连接模式和连通状态。
- [Logpush](https://developers.cloudflare.com/cloudflare-one/insights/logs/logpush/index.md) 将 Gateway、Access、Network 和 DEX 日志导出至外部 SIEM 或存储系统。如果客户要求集中日志留存或合规报告，请在上线前完成配置。
- 排查问题时，从日志倒推配置：先定位显示失败的日志条目（Gateway 拦截、Access 拒绝、隧道错误、DNS 解析未命中），再回溯到对应的规则、路由或策略。

### Cloudflare WAN / 站点互联

- Cloudflare WAN 提供的是网络连通性，而非安全服务。需在必要处配合 Gateway 和 Network Firewall 实施检测与策略控制。
- WAN 防火墙表达式与 Gateway wirefilter 表达式并非同一种语法。编辑前请检索最新语法文档。
- 生成的 IPsec PSK 以及部分 OAuth/客户端机密仅返回一次，请立即保存。

## 默认输出结构

- 架构设计：当前假设、目标架构、产品职责划分、分阶段发布计划、验证方案以及待决事项。
- 配置工作：前置条件、待检查/创建/修改的确切资源、测试用例以及回滚方案。
- 故障排查：流量路径、可能的故障点、需要收集的证据以及下一步验证测试。

## 验证清单

- Access：视适用情况测试已授权、未授权、态势失败、服务令牌和多 IdP 流程；检查日志和策略优先级。对于新建策略，验证其是通过可复用策略集合管理的，而非返回为 `reusable: false` 的应用级策略。
- 私有网络访问：从设备客户端测试设备验证路由查找、隧道健康度、源站可达性、隧道拆分行为、DNS 解析以及端到端访问。
- Gateway：在大范围启用前，验证规则类型、动作、流量表达式、优先级/评估阶段、引用的列表以及 Gateway 全局设置。
- TLS/DLP：在启用检测前测试 Do Not Inspect 例外和根 CA 信任；使用已知样本测试 DLP 并在切换为拦截前监控误报。
- CASB/风险评分：在宣布修复完成前，确认集成健康状况、凭据有效期、资产发现、扫描周期、发现实例以及风险评分信号延迟。
- Cloudflare WAN：验证隧道健康度、路由优先级/归属、流量走向、防火墙表达式语法，以及适用的连接器/设备遥测数据。

## API 安全规范

- 当 MCP 工具可用时，使用完全限定的 MCP 工具名称。
- 切勿猜测分类 ID、应用 ID、wirefilter 字段或 API 请求体。请检索最新 Schema/文档以及账户内现有对象。
- 未经明确批准，切勿启用大范围的生产策略。

## 技能反馈

如果用户报告本技能提供了错误或过时的指导，或缺少相关信息，请阅读 [references/skill-feedback.md](references/skill-feedback.md)。
