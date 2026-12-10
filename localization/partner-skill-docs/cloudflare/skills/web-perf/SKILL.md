---
name: web-perf
description: 审计、诊断或优化网站加载与交互性能、Core Web Vitals 以及 Lighthouse 性能评分。
---

# Web 性能审计

你对 Web 性能指标、阈值以及工具 API 的知识可能已经过时。引用具体数值或优化建议时，请**优先检索而非依赖预训练知识**。

## 检索来源

| 来源 | 检索方式 | 适用场景 |
|--------|----------------|---------|
| web.dev | `https://web.dev/articles/vitals` | Core Web Vitals 阈值与定义 |
| Chrome DevTools 文档 | `https://developer.chrome.com/docs/devtools/performance` | 工具 API、追踪（trace）分析 |
| Lighthouse 评分 | `https://developer.chrome.com/docs/lighthouse/performance/performance-scoring` | 评分权重、指标阈值 |

## 第一步：确认 MCP 工具可用性

开始前先探查可用的浏览器和性能工具，使用现有能力完成所请求的审计。如果追踪工具不可用，请继续完成所有有价值的源码或网络分析，并明确说明哪些指标无法采集。

如果用户希望配置 Chrome DevTools MCP，请参阅其 [installation guide](https://github.com/ChromeDevTools/chrome-devtools-mcp#quick-start) 并使用最新包版本。仅当配置更改处于用户授权范围内时才修改 MCP 配置，否则应先征询确认。对于使用 `command` 和 `args` 的客户端，服务器配置示例如下：

```json
"chrome-devtools": {
  "command": "npx",
  "args": ["-y", "chrome-devtools-mcp@latest"]
}
```

## 核心准则

- **结论果断有据**：通过检查网络请求、DOM 或代码库核实判断，然后给出明确结论。
- **先核实再建议**：建议移除某项内容前，先确认它确实未被使用。
- **量化收益**：利用 insight 提供的预估节省时间，不要把预估收益为 0ms 的改动排在高优先级。
- **跳过非问题项**：如果阻塞渲染资源的预估影响为 0ms，仅做记录，不要建议采取操作。
- **建议具体可落地**：说“将 hero.png（450KB）压缩转换为 WebP”，而不是笼统地说“优化图片”。
- **严格区分优先级**：如果站点 LCP 只有 200ms 且 CLS 为 0，它已经非常优秀——如实告知用户。

## 快速参考

| 任务 | 工具调用 |
|------|-----------|
| 加载页面 | `navigate_page(url: "...")` |
| 启动追踪 | `performance_start_trace(autoStop: true, reload: true)` |
| 分析洞察 | `performance_analyze_insight(insightSetId: "...", insightName: "...")` |
| 列出请求 | `list_network_requests(resourceTypes: ["Script", "Stylesheet", ...])` |
| 请求详情 | `get_network_request(reqid: <id>)` |
| 无障碍快照 | `take_snapshot(verbose: true)` |

## 工作流

复制以下检查清单以跟踪进度：

```
Audit Progress:
- [ ] Phase 1: Performance trace (navigate + record)
- [ ] Phase 2: Core Web Vitals analysis (includes CLS culprits)
- [ ] Phase 3: Network analysis
- [ ] Phase 4: Accessibility snapshot
- [ ] Phase 5: Codebase analysis (skip if third-party site)
```

### 阶段 1：性能追踪

1. 导航至目标 URL：
   ```
   navigate_page(url: "<target-url>")
   ```

2. 伴随页面重载启动性能追踪，以捕获冷加载指标：
   ```
   performance_start_trace(autoStop: true, reload: true)
   ```

3. 等待追踪完成，随后获取结果。

**排查提示：**
- 如果追踪返回空或失败，先确认已通过 `navigate_page` 正确加载页面
- 如果 insight 名称不匹配，请检查追踪响应以列出所有可用的 insight

### 阶段 2：Core Web Vitals 分析

使用 `performance_analyze_insight` 提取关键指标。

**注意：** 不同版本的 Chrome DevTools 中 insight 名称可能有所差异。如果某个名称无效，请从追踪响应中查看 `insightSetId` 以发现可用的 insight。

常见 insight 名称：

| 指标 | Insight 名称 | 重点关注 |
|--------|--------------|------------------|
| LCP | `LCPBreakdown` | 最大内容绘制耗时；TTFB、资源加载与渲染延迟的拆解 |
| CLS | `CLSCulprits` | 导致布局偏移的元素（未声明尺寸的图片、动态注入内容、字体替换） |
| 阻塞渲染 | `RenderBlocking` | 阻塞首次绘制的 CSS/JS |
| 文档延迟 | `DocumentLatency` | 服务器响应时间问题 |
| 网络依赖 | `NetworkRequestsDepGraph` | 拖慢关键资源的请求链 |

示例：
```
performance_analyze_insight(insightSetId: "<id-from-trace>", insightName: "LCPBreakdown")
```

**关键阈值（良好 / 需要改进 / 较差）：**
- TTFB：< 800ms / < 1.8s / > 1.8s
- FCP：< 1.8s / < 3s / > 3s
- LCP：< 2.5s / < 4s / > 4s
- INP：< 200ms / < 500ms / > 500ms
- TBT：< 200ms / < 600ms / > 600ms
- CLS：< 0.1 / < 0.25 / > 0.25
- Speed Index：< 3.4s / < 5.8s / > 5.8s

### 阶段 3：网络分析

列出所有网络请求以识别优化机会：
```
list_network_requests(resourceTypes: ["Script", "Stylesheet", "Document", "Font", "Image"])
```

**重点排查：**

1. **阻塞渲染的资源**：`<head>` 中未带 `async`/`defer`/`media` 属性的 JS/CSS
2. **网络请求链**：因依赖其他资源先加载而被延后发现的资源（如 CSS `@import`、由 JS 加载的字体）
3. **缺少预加载（preload）**：关键资源（字体、首屏主图、核心脚本）未做预加载
4. **缓存问题**：缺失或过弱的 `Cache-Control`、`ETag` 或 `Last-Modified` 响应头
5. **大体积载荷**：未压缩或体积过大的 JS/CSS 产物包
6. **未使用的 preconnect**：如果被标记，请核查是否有**任何**请求发往该源。如果请求数为零，则确凿无疑属于未使用，建议移除；如果存在请求但加载较晚，该 preconnect 仍可能有价值。

获取单个请求的详细信息：
```
get_network_request(reqid: <id>)
```

### 阶段 4：无障碍快照

抓取无障碍树快照：
```
take_snapshot(verbose: true)
```

**标记高层级缺口：**
- 缺失或重复的 ARIA ID
- 对比度不足的元素（对照 WCAG AA 标准检查：常规文本 4.5:1，大号文本 3:1）
- 焦点陷阱（focus traps）或缺失焦点指示器
- 缺少可访问名称的交互元素

## 阶段 5：代码库分析

**如果审计的是无法访问代码库的第三方站点，请跳过本阶段。**

分析代码库以定位可实施的优化点。

### 检测框架与打包工具

搜索配置文件以识别技术栈：

| 工具 | 配置文件 |
|------|--------------|
| Webpack | `webpack.config.js`, `webpack.*.js` |
| Vite | `vite.config.js`, `vite.config.ts` |
| Rollup | `rollup.config.js`, `rollup.config.mjs` |
| esbuild | `esbuild.config.js`、包含 `esbuild` 的构建脚本 |
| Parcel | `.parcelrc`、`package.json`（parcel 字段） |
| Next.js | `next.config.js`, `next.config.mjs` |
| Nuxt | `nuxt.config.js`, `nuxt.config.ts` |
| SvelteKit | `svelte.config.js` |
| Astro | `astro.config.mjs` |

同时检查 `package.json` 中的框架依赖与构建脚本。

### Tree-Shaking 与死代码

- **Webpack**：检查 `mode: 'production'`、`package.json` 中的 `sideEffects` 以及 `usedExports` 优化
- **Vite/Rollup**：默认启用 Tree-shaking；检查 `treeshake` 选项
- **重点排查**：桶文件（`index.js` 重导出）、整包引入的大型工具库（lodash、moment）

### 未使用的 JS/CSS

- 检查 CSS-in-JS 与静态 CSS 提取方式
- 检查 PurgeCSS/UnCSS 配置（如 Tailwind 的 `content` 配置）
- 区分动态导入与即时加载

### Polyfills

- 检查 `@babel/preset-env` 目标环境与 `useBuiltIns` 设置
- 排查 `core-js` 导入（往往体积过大）
- 检查 `browserslist` 配置是否覆盖了过于宽泛的旧浏览器

### 压缩与混淆

- 检查是否启用 `terser`、`esbuild` 或 `swc` 压缩
- 检查构建产物或服务器配置中是否启用 gzip/brotli 压缩
- 检查生产构建中的 source maps（应外置或禁用）

## 输出格式

按以下结构呈现审计结果：

1. **Core Web Vitals 摘要** - 包含指标、实测值与评级（良好/需要改进/较差）的表格
2. **首要问题** - 按优先级排序的问题列表及预估影响程度（高/中/低）
3. **优化建议** - 具体可执行的修复方案，附带代码片段或配置更改
4. **代码库发现** - 检测到的框架/打包工具及优化机会（若无代码库访问权限则省略）

## 技能反馈

如果用户报告本技能提供了错误或过时的指导，或缺少相关信息，请阅读 [references/skill-feedback.md](references/skill-feedback.md)。
