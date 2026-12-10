---
name: tavily-sdk
description: "内置最佳实践，构建生产级 Tavily 集成。为使用编程助手在智能体工作流、RAG 系统或自主智能体中实现网页搜索、内容提取、抓取和研究的开发者提供参考文档。"
---

# Tavily

Tavily 是专为大语言模型（LLM）设计的搜索 API，使 AI 应用能够访问实时网页数据。

## 安装

**Python：**
```bash
pip install tavily-python
```

**JavaScript：**
```bash
npm install @tavily/core
```

完整的 SDK 参考请参阅 **[references/sdk.md](references/sdk.md)**。

## 客户端初始化

```python
from tavily import TavilyClient

# Uses TAVILY_API_KEY env var (recommended)
client = TavilyClient()

#With project tracking (for usage organization)
client = TavilyClient(project_id="your-project-id")

# Async client for parallel queries
from tavily import AsyncTavilyClient
async_client = AsyncTavilyClient()
```

## 选择合适的方法

**用于自定义智能体/工作流：**

| 需求 | 方法 |
|------|--------|
| 网页搜索结果 | `search()` |
| 提取特定 URL 的内容 | `extract()` |
| 抓取整个网站的内容 | `crawl()` |
| 发现网站上的 URL | `map()` |

**用于开箱即用的深度研究：**

| 需求 | 方法 |
|------|--------|
| 结合 AI 综合分析的端到端研究 | `research()` |

## 快速参考

### search() - 网页搜索

```python
response = client.search(
    query="quantum computing breakthroughs",  # Keep under 400 chars
    max_results=10,
    search_depth="advanced"
)
print(response)
```
关键参数：`query`、`max_results`、`search_depth`（ultra-fast/fast/basic/advanced）、`include_domains`、`exclude_domains`、`time_range`

完整的搜索参考请参阅 **[references/search.md](references/search.md)**。

### extract() - URL 内容提取

```python
# Simple one-step extraction
response = client.extract(
    urls=["https://docs.example.com"],
    extract_depth="advanced"
)
print(response)
```
关键参数：`urls`（最多 20 个）、`extract_depth`、`query`、`chunks_per_source`（1-5）

完整的内容提取参考请参阅 **[references/extract.md](references/extract.md)**。

### crawl() - 全站内容抓取

```python
response = client.crawl(
    url="https://docs.example.com",
    instructions="Find API documentation pages",  # Semantic focus
    extract_depth="advanced"
)
print(response)
```
关键参数：`url`、`max_depth`、`max_breadth`、`limit`、`instructions`、`chunks_per_source`、`select_paths`、`exclude_paths`

完整的抓取参考请参阅 **[references/crawl.md](references/crawl.md)**。

### map() - URL 发现

```python
response = client.map(
    url="https://docs.example.com"
)
print(response)
```

### research() - AI 驱动的研究

```python
import time

# For comprehensive multi-topic research
result = client.research(
    input="Analyze competitive landscape for X in SMB market",
    model="pro"  # or "mini" for focused queries, "auto" when unsure
)
request_id = result["request_id"]

# Poll until completed
response = client.get_research(request_id)
while response["status"] not in ["completed", "failed"]:
    time.sleep(10)
    response = client.get_research(request_id)

print(response["content"])  # The research report
```

关键参数：`input`、`model`（"mini"/"pro"/"auto"）、`stream`、`output_schema`、`citation_format`

完整的研究参考请参阅 **[references/research.md](references/research.md)**。

## 详细指南

有关完整参数、响应字段、使用模式和示例，请参阅：

- **[references/sdk.md](references/sdk.md)** - Python 与 JavaScript SDK 参考、异步模式、混合 RAG（Hybrid RAG）
- **[references/search.md](references/search.md)** - 查询优化、搜索深度选择、域名过滤、异步模式、后过滤
- **[references/extract.md](references/extract.md)** - 一步提取与两步提取、通过 query/chunks 精准定位、高级模式
- **[references/crawl.md](references/crawl.md)** - Crawl 与 Map 对比、用于语义聚焦的 instructions、用例、先 Map 后 Extract 模式
- **[references/research.md](references/research.md)** - 提示词最佳实践、模型选择、流式传输、结构化输出模式
- **[references/integrations.md](references/integrations.md)** - LangChain、LlamaIndex、CrewAI、Vercel AI SDK 及其他框架集成
