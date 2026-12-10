---
name: foldseek-structural-search
description: >
    使用 Foldseek API 将蛋白质 3D 结构检索比对至多个数据库（PDB、AlphaFold、CATH、MGnify 等）。
    仅当用户提供了实际的 3D 坐标文件（.cif、.mmcif 或 .pdb）并希望查找结构相似的蛋白质时使用。
    如果用户仅提供蛋白质序列、基因名或 UniProt ID，请勿使用。
metadata:
  publisher: google
---

## 前置条件

1.  **`uv`**：阅读 `uv` 技能并按照其安装配置说明操作，确保 `uv` 已安装并位于 PATH 中。
2.  **用户告知**：如果工作区根目录中尚不存在 `.licenses/foldseek_structural_search_LICENSE.txt`，则（1）醒目地提醒用户查阅 https://search.foldseek.com/search 与 https://github.com/steineggerlab/foldseek 上的使用条款，随后（2）创建该文件以记录告知文本与时间戳。

## 目标

将用户提供的 3D 蛋白质结构文件（`.cif`、`.mmcif` 或 `.pdb`）提交至 Foldseek Web 服务器 API，以搜索结构相似的蛋白质。汇报排名靠前的结构命中结果、解读关键比对指标、总结推断出的蛋白质功能、将 Markdown 格式的结果表格保存至 `.md` 文件，并将完整详细结果保存至本地 JSON 文件。

## 核心规则

-   **文件强制要求**：本工具绝对无法按序列、名称或登录号搜索，必须提供 `.pdb`、`.cif` 或 `.mmcif` 文件路径。
-   **严格校验**：绝不可绕过输入校验或数据库白名单检查。
-   **不要直接解析 JSON**：即时总结时应完全依赖生成的 `.md` 文件。保存 JSON 仅用于后续专用工具处理。
-   **禁止手工解析坐标**：切勿尝试自行解析或阅读原始 3D 坐标文件；始终将文件交给脚本处理。
-   **使用说明**：如果使用了本技能，务必在最终输出中予以说明。

## 操作步骤

1.  **严格输入校验：** 确认用户已在工作区中明确提供了有效的 `.cif`、`.mmcif` 或 `.pdb` 文件路径。
    *   如果用户只提供了蛋白质名称、氨基酸序列或登录号（例如 UniProt ID），而**没有**已下载的结构文件，请**立即中止**，不要运行脚本。
    *   告知用户 Foldseek 需要实际的 3D 坐标文件，并建议其先下载结构文件（例如使用 AlphaFold 获取工具）。
2.  **数据库校验：** 检查用户是否指定了要搜索的特定数据库。
    *   **允许列表：** `afdb50`、`afdb-swissprot`、`pdb100`、`BFVD`、`mgnify_esm30`、`cath50`、`gmgcl_id`、`bfmd`、`afdb-proteome`。
    *   如果用户请求了不在此列表中的数据库，请**立即中止**，不要运行脚本。告知用户该数据库不受支持，并向其提供允许列表。
3.  **生成输出文件名：** 根据输入文件为 JSON 数据与 Markdown 表格生成具描述性的文件名（例如 `proteinA_foldseek_results.json` 和 `proteinA_foldseek_results.md`）。
4.  根据用户请求运行 Python 脚本，并将标准输出重定向到生成的 `.md` 文件：
    *   **默认（未指定数据库）：** `uv run scripts/search.py <path-to-file> -o <generated-filename.json> > <generated-filename.md>`
    *   **自定义（指定了有效数据库）：** `uv run scripts/search.py <path-to-file> -o <generated-filename.json> --databases <db1,db2,db3> > <generated-filename.md>`
5.  脚本将查询数据库、保存完整 JSON 载荷，并将 Markdown 格式表格写入指定的 `.md` 文件。
6.  **阅读结果：** 打开并仔细阅读新生成的 `.md` 文件以查看 Markdown 表格。
7.  **解读指标：** 为用户总结前 3 至 5 个具有实质性注释的结构匹配结果。汇报时依据以下具体字段评估匹配质量：
    *   **Prob（概率）：** 接近 1.0（100%）的值表明该折叠形态为真实结构同源物的置信度极高。
    *   **Q-Cov（查询覆盖度）：** 高百分比意味着匹配覆盖了查询蛋白整体形态的大部分区域，而非仅局限于小型局部基序（motif）。
    *   **E-value 与 Seq Identity（序列一致性）：** 用于补充进化背景信息。
8.  **开展功能分析：** 分析所汇报匹配项中 `Target ID` 列内嵌的文本描述。
    *   明确报告排名靠前的结构同源物的具体蛋白名称/功能。
    *   给出综合概览，总结整个同源物列表中出现的各类功能、结构域或蛋白家族的*多样性*（例如：“大多数命中结果为门户蛋白，但也存在一组显著的病毒衣壳蛋白匹配……”）。
9.  明确告知用户新创建的两个文件（`.json` 和 `.md`）及其路径，以便无缝衔接后续分析步骤。

## * 如果 API 返回错误或文件缺失，请清晰告知用户

并请其核实文件路径。
