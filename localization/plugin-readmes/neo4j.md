# neo4j-agent-memory-skill

用于基于 Neo4j 构建图原生智能体记忆（graph-native agent memory）的技能，依托 `neo4j-agent-memory` Python 包以及位于 memory.neo4jlabs.com 的托管服务 Neo4j Agent Memory Service (NAMS)。

**涵盖内容：**
- `MemoryClient` / `MemorySettings` — 用于存储和检索记忆的核心 API
- 短期记忆 — 以 `:Message` 节点形式存储对话历史
- 长期记忆 — 采用 POLE+O 实体模型（Person、Object、Location、Event + Organisation）存储结构化知识
- 推理轨迹 — 存储智能体思维链，便于审计与复用
- NAMS 托管服务 — API 密钥配置（`nams_` 前缀）、服务端点与速率限制
- Memory MCP 服务器 — 将记忆能力暴露为 MCP 工具，供任意兼容 MCP 的智能体调用
- 框架集成：LangChain、PydanticAI、CrewAI、AWS Strands、Google ADK、Microsoft Agent Framework、OpenAI Agents SDK、LlamaIndex
- 图模式（Graph schema）— 记忆图谱结构及用于检查数据的 Cypher 查询
- 图原生记忆与纯向量方案的对比

**版本与兼容性：**
- `neo4j-agent-memory` Python 包（最新版）
- Neo4j 5.x / 2025.x 或 NAMS 托管服务

**未涵盖内容：**
- 通用 Neo4j 向量检索 → `neo4j-vector-index-skill`
- GraphRAG 流水线 → `neo4j-graphrag-skill`
- 通用 MCP 服务器配置 → `neo4j-mcp-skill`

**安装：**
```bash
pip install neo4j-agent-memory
```

```bash
npx skills add https://github.com/neo4j-contrib/neo4j-skills --skill neo4j-agent-memory-skill
```

或者将以下链接粘贴到你的编程助手中：
https://github.com/neo4j-contrib/neo4j-skills/tree/main/neo4j-agent-memory-skill
