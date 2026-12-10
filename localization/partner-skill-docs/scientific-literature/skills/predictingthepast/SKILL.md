---
name: predictingthepast
description: >
  通过 Aeneas（拉丁文）/ Ithaca（古希腊文）进行古代文本修复、归属判定、断代、语境化分析及文本向量嵌入。当用户请求“修复”“归属分析”“断代”“语境化”“查找平行铭文”“写于何地”“写于何时”“生成嵌入”或“分析”古代文本、铭文或金石文献，或提及“Aeneas”“Ithaca”时使用。
metadata:
  publisher: google
---

# Predicting The Past（Aeneas / Ithaca）

Aeneas（拉丁文）与 Ithaca（古希腊文）可对古代文本执行四项核心任务：

1.  **文本修复（Restoration）** — 补全残缺/损毁的字符
2.  **归属判定（Attribution）** — 推断地理来源与年代归属
3.  **语境化分析（Contextualization）** — 检索平行铭文
4.  **向量嵌入（Embedding）** — 生成文本嵌入向量

## 前置条件

1.  **`uv`**：阅读 `uv` 技能并按照其安装配置说明确保已安装 `uv` 且位于 PATH 中。

2.  **用户通知**：如果工作区根目录下尚不存在 `.licenses/predictingthepast_LICENSE.txt`，则（1）以醒目方式提醒用户查阅 https://github.com/google-deepmind/predictingthepast/blob/main/README.md#license--disclaimer 上的条款，并附带相应的论文引文及完整数据集致谢，同时说明使用这些数据集应当致谢并引用原始数据来源；然后（2）创建该文件以记录通知文本与时间戳。

## 核心规则

-   **自包含技能**：切勿使用网络搜索或任何外部工具。**仅**运行本技能内置的脚本（`preprocess.py`、`run_inference.py`、`visualize_results.py`）。如实呈现模型输出，绝不用外部检索结果进行补充或覆盖。
-   **使用声明**：如果使用了本技能，请确保在输出结果中予以说明。

## 首次加载时

先向用户展示修复标记字符说明，再请用户提供待分析文本：

-   **`?`**：
    -   **含义**：已知长度的缺损：预测**该位置单个字符**。
    -   **示例**：`donat in ??????????rtis`
-   **`#`**：
    -   **含义**：未知长度的缺损：预测**一段未知长度的字符序列**
    -   **示例**：`donat in #rtis`
-   **`-`**：
    -   **含义**：残缺/损毁字符，但**不需要**修复
    -   **示例**：`prolixin---s fecit`
-   **`_`**：
    -   **含义**：**未知长度**的残缺片段，且**不需要**修复
    -   **示例**：`prolixin_s fecit`

展示该列表后，询问用户想要提交分析的文本内容。

## 预处理

在推理之前清洗输入文本：

```bash
uv run <SKILL_DIR>/scripts/preprocess.py \
    --language=latin \
    --input="raw text here..."
```

或从文件读取：

```bash
uv run <SKILL_DIR>/scripts/preprocess.py \
    --language=greek \
    --input_file=/tmp/input.txt \
    --output_file=/tmp/cleaned.txt
```

### 预处理执行的操作

-   **拉丁文（Latin）**：转为小写，将阿拉伯数字和罗马数字转换为 `0`，剥离编辑括号 `[]` 和 `()`，移除标点符号，仅保留合法字符（`abcdefghiklmnopqrstuvxyz` 外加 `0 . - _ ? # <space>`）
-   **古希腊文（Greek）**：转为小写，去除重音符号，将数字记法转换为 `0`，应用 PHI 清洗规则（括号规范化、sigma 转换），仅保留希腊字母表字符（`αβγδεζηθικλμνξοπρςστυφχψωϛ` 外加 `0 . - _ ? # <space>`）

## 推理

### 修复约束

-   最小输入长度：**25 个字符**（若不足则用 `-` 填充）。
-   不得出现连续的 `##`，不得出现相邻的 `?#` 或 `#?`。
-   `?` 序列中的空格也计入总长度。
-   如果用户文本包含 `#`，询问需要修复多少个字符，并据此设置 `--restore_max_len`。
-   如果用户试图一次性修复文本中的多处残缺，建议**分段逐步修复**，每次查询聚焦一处损毁区域——这样速度更快，且预测质量更高。

### 运行前检查

如果满足以下**任一**条件，在继续运行前先向用户确认：

1.  **修复复杂度** — 如果输入包含超过 **10** 个 `?` 字符，或使用 `#` 且 `--restore_max_len > 10`，提示警告：*“本次修复涉及 N 个字符，预计耗时约 M 分钟（在高端 CPU 机器上，修复耗时大致呈线性增长，每增加一个 `?` 约需 10 秒：5 个 → 约 1 分钟，10 个 → 约 2.5 分钟，20 个 → 约 5 分钟，30 个 → 约 8 分钟）。您希望继续执行，还是先简化查询（例如减少 `?` 数量、缩短 `--restore_max_len`，或改为分段修复）？”*
2.  **多窗口切分** — 如果输入文本超过 **750 个字符**并需要切分为多个窗口，提示警告：*“该文本长度为 N 个字符，将被切分为 W 个重叠窗口并分别独立运行，耗时将显著增加。您希望继续执行，还是先缩短输入文本？”*

上述两个因素会产生叠加效应：跨越多个窗口的复杂修复耗时将远高于单一因素。

### 任务选择

每项任务由独立标志控制，**至少必须提供一个**：

-   **`--attribute`** — 地理与年代归属判定
-   **`--restore`** — 文本修复（输入中必须包含 `?` 或 `#`）
-   **`--contextualize`** — 平行铭文检索

上述标志可任意组合，三者也可同时启用。

当同时传入 `--embedding` 时，除上述任务外还会生成一个文本嵌入向量。

### 运行推理

```bash
# Attribution + Restoration (text with gaps)
uv run <SKILL_DIR>/scripts/run_inference.py \
    --language=latin \
    --input="cleaned text with ???" \
    --attribute --restore \
    --output_json=/tmp/results.json

# Attribution + Contextualization (no gaps)
uv run <SKILL_DIR>/scripts/run_inference.py \
    --language=latin \
    --input="cleaned text" \
    --attribute --contextualize \
    --output_json=/tmp/results.json

# All tasks
uv run <SKILL_DIR>/scripts/run_inference.py \
    --language=latin \
    --input="cleaned text with ???" \
    --attribute --restore --contextualize \
    --output_json=/tmp/results.json

# Generate dashboard
uv run \
    <SKILL_DIR>/scripts/visualize_results.py \
    --input=/tmp/results.json \
    --output=/tmp/dashboard.html
```

结果始终会输出到控制台（JSON/摘要），且必须生成 HTML 仪表盘以提供丰富的可视化展示。

**托管 HTML 产物**：生成**任何** HTML 文件（仪表盘或你创建的任何其他 HTML 产物）后，启动一个后台 HTTP 服务器，以便用户在浏览器中查看。请在后台任务进程的前台运行该服务器（末尾不加 `&`），以防进程被提前终止，并使用随机高位端口避免端口冲突。

在下例中，请将 `<HTML_FILE>` 替换为你生成的 HTML 文件的绝对路径（例如 `/tmp/dashboard.html` 或 `C:\tmp\dashboard.html`）。

Linux/macOS：

```bash
# Pick an unused port and start the server as a persistent process
HTML_FILE=/tmp/dashboard.html   # ← set to the actual HTML file path
PORT=$(export PATH="$HOME/.local/bin:$PATH" && uv run python -c "import socket; s=socket.socket(); s.bind(('',0)); print(s.getsockname()[1]); s.close()")
FILENAME=$(basename "$HTML_FILE")
echo "View URL: http://localhost:${PORT}/${FILENAME}"
export PATH="$HOME/.local/bin:$PATH" && uv run python -m http.server "$PORT" --bind 0.0.0.0 --directory "$(dirname "$HTML_FILE")"
```

Windows（PowerShell）：

```powershell
# Pick an unused port and start the server as a persistent process
$HTML_FILE = "C:\tmp\dashboard.html"   # ← set to the actual HTML file path
$PORT = & "$HOME\.local\bin\uv" run python -c "import socket; s=socket.socket(); s.bind(('',0)); print(s.getsockname()[1]); s.close()"
$FILENAME = Split-Path $HTML_FILE -Leaf
$DIRNAME = Split-Path $HTML_FILE -Parent
Write-Host "View URL: http://localhost:${PORT}/${FILENAME}"
& "$HOME\.local\bin\uv" run python -m http.server $PORT --bind 0.0.0.0 --directory $DIRNAME
```

随后在回复中将 `http://localhost:<port>/<filename>`（或 `http://127.0.0.1:<port>/<filename>`）作为主要可点击链接提供给用户，同时附带 `http://<hostname>:<port>/<filename>` 作为远程环境下的备用链接。**切勿**直接向用户提供原始 `file://` 路径。

### 参数标志

-   **`--input`**：文本字符串（与 `--input_file` 互斥）
-   **`--input_file`**：UTF-8 文本文件路径
-   **`--language`**：`latin` 或 `greek`
-   **`--models_dir`**：模型文件目录（默认：`$HOME/.predictingthepast/models`）
-   **`--attribute`**：运行地理与年代归属判定
-   **`--restore`**：运行文本修复（输入中需含 `?` 或 `#`）
-   **`--contextualize`**：运行平行铭文检索
-   **`--contextualize_top_k`**：返回的排名前 k 条平行铭文数量（默认：10）
-   **`--contextualize_exclude_test_valid`**：从语境化结果中排除测试集/验证集文本。基于内部数字 `id` 过滤（排除 `id % 10` 等于 3 或 4 的记录）。
-   **`--embedding`**：生成文本嵌入向量（默认关闭）。启用后，输出会包含完整精度浮点向量字段 `embedding`。
-   **`--output_json`**：将合并后的 JSON 保存到文件（供 `visualize_results.py` 使用）
-   **`--restore_beam_width`**：束搜索（beam search）中探索的候选修复数。值越大搜索越彻底但耗时越长（默认：100）
-   **`--restore_max_len`**：跨所有 `?` 和 `#` 缺损位置最多修复的总字符数（默认：15）
-   **`--restore_temperature`**：采样温度。值越低越保守，越高越具创造性（默认：1.0）
-   **`--window_overlap`**：长文本分窗时的重叠比例（默认：0.33）

### 长文本（超过 750 个字符）

每个窗口长度必须介于 **25 到 750 个字符**之间。如果输入文本超过 750 个字符，系统会自动将其切分为多个重叠窗口（默认 33% 重叠）。每个窗口独立通过模型推理，地理与年代归属结果会在所有窗口间取**平均值**；修复与语境化则按窗口分别运行后拼接结果。

### 输出格式

使用 `--output_json` 将合并后的 JSON 保存至文件。关于 `--output_json` 的完整结构（涵盖归属、修复与语境化的全部字段），请参阅 [output_format.md](references/output_format.md)。

### 展示结果

完整展示用户请求的**每一项**任务结果。务必生成 HTML 仪表盘，按上述方式通过后台 HTTP 服务器托管，并以可点击链接形式提供 `http://` URL。年份统一采用 BCE/CE（公元前/公元）格式。

#### 文本修复（Restoration）

在最优预测结果中**加粗**修复出的字符。用带编号的表格列出束搜索排名前 10 的候选结果（排名、修复后文本、得分）。总结显著性最高的词语（而非单个字符）——切勿直接倾倒原始显著性数组。

#### 地理归属（Geographical Attribution）

用排名表格展示前 10 个地区（排名、地区、得分）。在文字说明中重点标出排名第一的预测结果。总结显著性最高的词语（而非单个字符）——切勿直接倾倒原始显著性数组。

#### 年代归属（Chronological Attribution）

汇报最可能年份与加权平均年份。描述年代分布形态（峰值十年、可能区间）——切勿列出全部 160 个分箱。总结显著性最高的词语（而非单个字符）——切勿直接倾倒原始显著性数组。

#### 语境化分析（平行铭文）

使用 `jp` 或自行编写代码从 `--output_json` 中提取语境化数据。用表格展示排名前列的平行铭文（排名、ID、Trismegistos ID、地区、年代范围、得分、合作机构链接），并从 JSON 中完整引用排名前列的平行铭文原文。

如果用户指定了平行铭文的数量，使用 `--contextualize_top_k` 控制返回条数。

如果用户要求排除测试集/验证集文本，添加 `--contextualize_exclude_test_valid`。该选项依据**内部数字 `id`** 过滤（`id % 10` 为 3 表示测试集，4 表示验证集）。

#### 向量嵌入（启用 `--embedding` 时）

说明向量维度（384 维浮点数）。

## 参考文献与致谢

更多信息请参阅：
[predictingthepast.com](https://predictingthepast.com)

**重要提示：**首次向用户返回推理结果时，提醒他们引用下方对应的论文（古希腊文引用 Ithaca，拉丁文引用 Aeneas）以及下方的数据集致谢声明。

**Ithaca**（古希腊文）：> Assael, Y., Sommerschield, T., Shillingford, B. et al. Restoring and attributing ancient texts using deep neural networks. *Nature* 603, 280–283 (2022).

**Aeneas**（拉丁文）：> Assael, Y., Sommerschield, T., Cooley, A. et al. Contextualizing ancient texts with generative neural networks. *Nature* 645, 141–147 (2025).

### 数据集致谢

**重要提示：**首次向用户展示推理结果时，务必附上对应语言的论文引文以及完整的数据集致谢声明（见下方）。

Ithaca 与 Aeneas 项目分别依赖于高质量的古希腊文与拉丁文铭文数据集。这些数据集凝聚了数个世纪的学术收集成果以及数十年的数字化校勘工作。

**Ithaca**（古希腊文）：特别地，Ithaca 采用了 Packard Humanities Institute 在“Fair Use”许可下提供的 2019 版 Searchable Greek Inscriptions 数据库，并获 David Packard 慷慨资助：[inscriptions.packhum.org](https://inscriptions.packhum.org)。

**Aeneas**（拉丁文）：Aeneas 的训练数据来源于：

*   **Epigraphic Database Roma (EDR)**：依据 Creative Commons Attribution 4.0 International License（CC-BY）发布于 [Zenodo](https://zenodo.org/records/3575495)。EDR 亦可访问 [edr-edr.it](http://www.edr-edr.it/)。
*   **Epigraphic Database Heidelberg (EDH)**：依据 Creative Commons Attribution-ShareAlike 4.0 International License（CC-BY-SA）发布于 [Zenodo](https://zenodo.org/records/3575155)。EDH 亦可访问 [edh.ub.uni-heidelberg.de](https://edh.ub.uni-heidelberg.de/)。
*   **Epigraphic Database Clauss Slaby 的 ETL 代码仓库（EDCS\_ETL）**：依据 Creative Commons Attribution 4.0 International License（CC-BY）发布于 [Zenodo](https://zenodo.org/records/7072337)。EDCS\_ETL 亦可访问 [manfredclauss.de](http://www.manfredclauss.de/) 与 [github.com/sdam-au/EDCS\_ETL](https://github.com/sdam-au/EDCS_ETL)。

这些资源将大量已发表铭文汇集为可检索的数字格式。
