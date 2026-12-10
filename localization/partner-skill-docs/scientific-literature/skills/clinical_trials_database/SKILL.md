---
name: clinical-trials-database
description: >
  通过 APIv2 查询 ClinicalTrials.gov。用于按疾病/病症、药物、地理位置、状态或临床阶段搜索试验；按 NCT ID 获取试验详情；检查入排/纳入标准；统计各疾病或时间段内的试验数量；识别申办方的试验组合；以及查找正在招募的试验以进行患者匹配。
metadata:
  publisher: google
---

# 临床试验数据库（Clinical Trials Database）

## 前置条件

1.  **`uv`**：阅读 `uv` 技能并按照其安装配置说明确保已安装 `uv` 且位于 PATH 中。
2.  **用户通知**：如果工作区根目录下尚不存在 `.licenses/clinical_trials_database_LICENSE.txt`，则（1）以醒目方式提醒用户查阅 https://clinicaltrials.gov/ 上的条款，然后（2）创建该文件以记录通知文本与时间戳。

## 概述

通过 REST API v2 访问来自 ClinicalTrials.gov 的全球临床试验数据。位于 `scripts/clinical_trials_api.py` 的 CLI 脚本对 API 进行了封装，为常见筛选条件（临床阶段、年龄组、招募状态、干预措施、申办方等）提供了专用参数标志，因此通常无需手动构造原始查询。

## 核心规则

-   **使用封装脚本**：始终通过提供的辅助脚本查询数据库，切勿直接访问数据库。脚本会自动、优雅地执行所需的速率限制。
-   **始终使用 `--fields`** — 试验 JSON 记录可能非常庞大，请将其限制为你所需的数据字段。
-   **先使用 `--count-total`** — 在拉取全部记录前，先确认结果总量。
-   **对大型结果集分页** — 使用 `--limit` 配合 `--page-token` 进行分页迭代。
-   **信任搜索筛选器**：除非用户明确要求核实详细的入排资格，否则不要手动重新过滤搜索结果。
-   **使用声明**：如果使用了本技能，请确保在输出结果中予以说明。

## 上下文效率警告

临床试验的 JSON 记录可能非常庞大。请**始终**使用 `--fields` 参数将响应限制为你真正需要的数据字段。写入文件后，仅读取所需字段，切勿将整个文件读入上下文。

> [!TIP] 使用 `references/studies_schema.md` 查找 `--fields` 所需的精确字段路径。

## 响应结构摘要

API 响应包含一组临床研究列表（通常位于 `studies[]` 数组中）。每项研究拆分为 `protocolSection`（方案部分）和可选的 `resultsSection`（结果部分）。

> [!Tip] 将下方的**简写别名**与 `--fields` 参数配合使用，以按需请求特定数据并保持响应精简。

### 顶层字段

-   `totalCount` — 匹配查询的研究总数（整数）
-   `studies[]` — 研究对象数组
-   `nextPageToken` — 用于分页的游标字符串

### 常用研究字段（及简写别名）

-   **标识信息（Identification）**
    -   `protocolSection.identificationModule.nctId`（`NCTId`）— 唯一试验 ID
    -   `protocolSection.identificationModule.briefTitle`（`BriefTitle`）— 简短标题
-   **状态（Status）**
    -   `protocolSection.statusModule.overallStatus`（`OverallStatus`）— 招募状态
-   **描述（Description）**
    -   `protocolSection.descriptionModule.briefSummary`（`BriefSummary`）— 简短摘要
-   **分组与干预措施（Arms & Interventions）**
    -   `protocolSection.armsInterventionsModule.interventions`（`ArmsInterventionsModule`）
-   **入排资格（Eligibility）**
    -   `protocolSection.eligibilityModule.eligibilityCriteria`（`EligibilityCriteria`）— 纳入/排除标准
    -   `protocolSection.eligibilityModule.stdAges`（`StdAge`）— CHILD、ADULT 等

完整字段路径（地点、结局指标、研究结果）及常用 `--fields` 配方，请参阅 `references/studies_schema.md`。

## 命令说明

### 搜索临床研究

适用场景：按疾病、药物、阶段、状态、年龄组或这些筛选条件的任意组合查找试验。

```bash
uv run scripts/clinical_trials_api.py search \
  --condition "<disease>" \
  --intervention "<drug_or_treatment>" \
  --status "<status>" \
  --phase "<phase>" \
  --age-group "<age_group>" \
  --study-type "<study_type>" \
  --sponsor "<sponsor_name>" \
  --has-results \
  --sort "<field>:<asc|desc>" \
  --fields "<fields>" \
  --limit <N> \
  --count-total \
  --page-token "<token>" \
  --output /tmp/search_results.json
```

所有标志均为可选，并通过 AND 逻辑组合。

**参数标志参考：**

-   `--condition` — 要搜索的疾病或病症（例如 `"cystic fibrosis"`）。
-   `--intervention` — 药物、器械或治疗方案名称（例如 `"pembrolizumab"`）。
-   `--status` — 招募状态筛选。可选值：RECRUITING、COMPLETED、NOT_YET_RECRUITING、ACTIVE_NOT_RECRUITING、ENROLLING_BY_INVITATION、TERMINATED、SUSPENDED、WITHDRAWN。
-   `--phase` — 临床阶段筛选。可选值：PHASE1、PHASE2、PHASE3、PHASE4、EARLY_PHASE1、NA。
-   `--age-group` — 患者年龄组筛选。可选值：CHILD（0–17 岁）、ADULT（18–64 岁）、OLDER_ADULT（65 岁及以上）。
-   `--study-type` — 研究类型。可选值：INTERVENTIONAL、OBSERVATIONAL、EXPANDED_ACCESS。
-   `--sponsor` — 主要申办方或机构名称（例如 `"National Cancer Institute"`）。
-   `--has-results` — 布尔标志（无需传值）。指定时仅筛选在 ClinicalTrials.gov 上已公布结果的研究。
-   `--sort` — 排序方式，格式为 `FieldName:asc` 或 `FieldName:desc`。常用字段：`LastUpdatePostDate`、`EnrollmentCount`、`StudyFirstPostDate`、`StartDate`。
-   `--fields` — 以逗号分隔的 JSON 字段名列表，用于控制响应包含的字段，保持响应精简（例如 `"NCTId,BriefTitle,OverallStatus,Phase"`）。可用字段路径参见 `references/studies_schema.md`。
-   `--limit` — 单次请求返回的最大研究数（1–1000，默认 10）。
-   `--count-total` — 布尔标志（无需传值）。指定时响应会包含 `totalCount` 字段，显示所有分页中匹配的研究总数。
-   `--page-token` — 用于获取下一页结果的不透明游标字符串。请从前一次搜索响应的 `nextPageToken` 字段获取该值，切勿自行构造，务必原样复制。详见下文“分页”一节。
-   `--advanced` — 原始 Essie 过滤表达式，用于超出专用标志范围的结构化查询（例如 `"AREA[LocationCountry]United States"`）。与其他标志通过 AND 组合。语法详见 `references/clinical_trials_api.md`。
-   `--output` — **（必填）**JSON 响应写入的文件路径。

**示例 — 正在招募的 3 期儿童囊性纤维化试验：**

```bash
uv run scripts/clinical_trials_api.py search \
  --condition "cystic fibrosis" \
  --status RECRUITING \
  --phase PHASE3 \
  --age-group CHILD \
  --fields "NCTId,BriefTitle,OverallStatus,Phase" \
  --limit 10 \
  --output /tmp/cf_trials.json
```

**示例 — 正在招募的阿替利珠单抗（Atezolizumab）食管癌试验：**

```bash
uv run scripts/clinical_trials_api.py search \
  --condition "esophageal cancer" \
  --intervention "Atezolizumab" \
  --status RECRUITING \
  --fields "NCTId,BriefTitle,Phase" \
  --limit 10 \
  --output /tmp/atezolizumab_trials.json
```

### 按 NCT ID 获取研究详情

适用场景：在已知 NCT 编号时，获取特定试验的完整详情。

```bash
uv run scripts/clinical_trials_api.py get-study \
  <nct_id> [--fields "<fields>"] \
  --output /tmp/study.json
```

若省略 `--fields`，默认返回一组常用字段：
`NCTId,BriefTitle,OverallStatus,Phase,BriefSummary,`
`ConditionsModule,ArmsInterventionsModule,EligibilityModule`

**默认响应结构：**

```json
{
  "protocolSection": {
    "identificationModule": {
      "nctId": "NCT00000000",
      "briefTitle": "Study Title"
    },
    "statusModule": {
      "overallStatus": "RECRUITING"
    },
    "descriptionModule": {
      "briefSummary": "This study is about..."
    },
    "conditionsModule": {
      "conditions": [ "Condition Name" ]
    },
    "armsInterventionsModule": {
      "interventions": [ { "type": "DRUG", "name": "Drug Name" } ]
    },
    "eligibilityModule": {
      "eligibilityCriteria": "Inclusion:\n- ...",
      "stdAges": [ "ADULT" ]
    }
  }
}
```

### 获取入排/纳入标准

适用场景：提取纳入/排除规则、年龄范围及性别要求，用于患者匹配任务。

```bash
uv run scripts/clinical_trials_api.py \
  get-eligibility <nct_id> \
  --output /tmp/eligibility.json
```

快捷命令，返回研究标题及完整的入排资格模块（纳入/排除标准、年龄范围、性别）。

**示例 — 获取 NCT04886804 的纳入标准：**

```bash
uv run scripts/clinical_trials_api.py \
  get-eligibility NCT04886804 \
  --output /tmp/eligibility_NCT04886804.json
```

### 统计匹配的研究数量

适用场景：探索试验全局态势——在拉取完整记录之前，先查看某种疾病、阶段或状态下存在多少项试验。

```bash
uv run scripts/clinical_trials_api.py count \
  --condition "<disease>" \
  [--status "<status>"] [--phase "<phase>"] ... \
  --output /tmp/count.json
```

仅返回符合搜索条件的临床试验总数，不拉取研究记录。接受与 `search` 相同的筛选标志。

### 按地点/地理区域搜索

适用场景：将试验范围缩小至特定国家、州/省或城市。

使用 `--advanced` 配合 `AREA[LocationCountry]` 或 `AREA[LocationCity]` 按地理位置限定结果：

```bash
uv run scripts/clinical_trials_api.py search \
  --condition "cystic fibrosis" \
  --status RECRUITING \
  --advanced "AREA[LocationCity]New York" \
  --fields "NCTId,BriefTitle" \
  --limit 20 \
  --output /tmp/nyc_cf_trials.json
```

### 按申办方/机构搜索

适用场景：识别特定申办方或机构的临床试验组合。

使用 `--sponsor` 查找由特定机构或公司开展的试验：

```bash
uv run scripts/clinical_trials_api.py search \
  --sponsor "National Cancer Institute" \
  --fields "NCTId,BriefTitle,LeadSponsorName" \
  --limit 20 \
  --output /tmp/nci_trials.json
```

### 组合多条件搜索

适用场景：叠加多个筛选条件（疾病 + 药物 + 阶段 + 地理区域 + 申办方等）的复杂查询。

所有标志均通过 AND 逻辑组合，因此可以在单次查询中叠加疾病、干预措施、状态、阶段、地理区域和申办方：

```bash
uv run scripts/clinical_trials_api.py search \
  --condition "pancreatic cancer" \
  --intervention "immunotherapy" \
  --status RECRUITING \
  --phase PHASE3 \
  --advanced "AREA[LocationCountry]United States" \
  --fields "NCTId,BriefTitle,Phase,LeadSponsorName" \
  --limit 20 \
  --output /tmp/panc_trials.json
```

### 原始 API 查询（兜底方式）

适用场景：专用标志未覆盖的冷门端点或参数组合。

```bash
uv run scripts/clinical_trials_api.py raw-query \
  --endpoint <path> \
  --params '<json_dict>' \
  --output /tmp/raw_result.json
```

## 分页

当结果数超过 `--limit` 时，响应中会包含 `nextPageToken`。将其通过 `--page-token` 传入即可获取下一页：

```bash
uv run scripts/clinical_trials_api.py search \
  --condition "breast cancer" \
  --status RECRUITING \
  --limit 50 --count-total \
  --output /tmp/breast_cancer_p1.json

uv run scripts/clinical_trials_api.py search \
  --condition "breast cancer" \
  --status RECRUITING \
  --limit 50 --page-token "CAo=" \
  --output /tmp/breast_cancer_p2.json
```

## 高级查询

如需超出专用标志范围的复杂过滤，可使用 `--advanced` 配合 Essie 表达式。

**什么是 Essie 表达式？**Essie 是驱动 ClinicalTrials.gov 的搜索引擎。Essie 表达式是一种结构化查询语句，能够精准定位特定字段（例如国家、临床阶段），而非泛泛的关键词检索。

-   **`AREA[Field]Value`**：定位特定字段。
    -   `AREA[LocationCountry]United States`
    -   `AREA[Phase]PHASE3`
-   **布尔运算符**：使用 `AND`、`OR`、`NOT` 组合条件。
-   **`RANGE[min, max]`**：用于数值或日期字段（例如 `RANGE[500, MAX]`）。

完整语法和可用字段请参阅 `references/clinical_trials_api.md`。

该参数会与其他标志通过 AND 组合：

```bash
uv run scripts/clinical_trials_api.py search \
  --condition "diabetes" \
  --advanced "AREA[LocationCountry]United States \
    AND AREA[EnrollmentCount]RANGE[500, MAX]" \
  --fields "NCTId,BriefTitle,EnrollmentCount" \
  --output /tmp/diabetes_us_large.json
```

## 参考资料

-   **API 参数、枚举值与 Essie 语法：** `references/clinical_trials_api.md`
-   **JSON 字段路径与 `--fields` 配方：** `references/studies_schema.md`
