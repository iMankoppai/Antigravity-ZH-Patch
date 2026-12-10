---
name: pymol
description: >
  使用 PyMOL 可视化、分析并渲染蛋白质与分子结构。适用于用户希望生成蛋白质结构图像、
  执行结构比对或叠合、测量距离或接触、高亮结合位点或活性中心残基、按 B-factor/pLDDT 着色，
  或分析蛋白质-配体相互作用的场景。请勿用于分子对接、分子动力学模拟或纯序列分析。
metadata:
  publisher: google
---

# PyMOL

## 前置条件

1.  **`uv`**：阅读 `uv` 技能并按照其安装配置说明操作，确保 `uv` 已安装并位于 PATH 中。
2.  **用户告知**：如果工作区根目录中尚不存在 `.licenses/pymol_LICENSE.txt`，则（1）醒目地提醒用户查阅 https://www.pymol.org/ 上的许可协议，随后（2）创建该文件以记录告知文本与时间戳。

## 概述

所有 PyMOL 命令均在宿主机上通过 `uv` 搭配 OSMesa 软件渲染运行——无需 GPU、显示器或 X 服务器。运行 PyMOL 之前，必须先将结构文件下载到宿主机。

**以下场景请勿使用：**

-   用户希望运行 AlphaFold 预测。
-   用户希望进行分子对接或分子动力学模拟。
-   用户仅有序列而没有结构文件——需先获取结构文件。在继续前，检查是否安装了其他可从 PDB 或 AlphaFold Database 获取结构的技能。

## 环境配置（智能体说明）

确保宿主机已安装 `uv`。PyMOL 脚本使用 PEP 0723 头部声明其依赖项，执行脚本时 `uv run` 会自动处理依赖安装（包括 `pymol-open-source-whl`）。

## 核心规则

-   **输出路径必须为绝对路径或相对于用户项目根目录的路径。** 始终在用户的项目目录中运行 PyMOL 脚本。
-   **仅使用软件渲染。** 使用 `cmd.png()` 输出图像。绝不可使用带硬件加速的 `cmd.draw()` 或 `cmd.ray()`——OSMesa 不支持硬件加速。设置环境变量 `PYOPENGL_PLATFORM=osmesa` 以启用无头（headless）渲染。
-   **始终同时保存 `.pse` 会话文件**与 PNG 输出，以便用户在本地 PyMOL 中打开会话进行进一步检视。
-   **在每个 PyMOL 脚本末尾务必调用 `cmd.quit()`**。漏掉此调用会导致进程卡死无响应。
-   **初始化样板代码为必填项。** 每个 PyMOL 脚本都必须以标准初始化流程开头。`from pymol import cmd` 必须放在 `finish_launching()` 之后，绝不能放在之前。
-   关于选择语法、常用命令与常见坑点，请参阅 [references/PYMOL_REFERENCE.md](references/PYMOL_REFERENCE.md)。
-   **执行前文件核查**：在编写或运行 PyMOL 脚本之前，必须确认请求的结构文件确实存在于宿主机上。
-   **验证结构加载**：使用 `cmd.load()` 加载结构后，务必通过检查 `cmd.count_atoms("all")` 验证加载成功。如果结果为 0，立即向 stdout 打印错误并调用 `cmd.quit()`。
-   **自动检测 α-碳骨架（Alpha-Carbon Trace）**：对于 **cartoon** 展示模式，PyMOL 脚本应自动检测结构是否为仅含 α-碳原子的骨架（`cmd.count_atoms("name CA") == cmd.count_atoms("all")`），若是则必须遵循 **Alpha carbon trace cartoon** 配方。
-   **使用说明**：如果使用了本技能，务必在最终输出中予以说明。

## 快速开始

*   确保结构文件已下载至用户项目的某个目录。
*   编写包含必需初始化样板和 PEP 0723 头部的 PyMOL Python 脚本（例如 `render.py`）。
*   通过 `uv run` 运行：`bash uv run render.py`

### 最小示例脚本（`render.py`）

```python
# /// script
# requires-python = ">=3.10, <3.13"
# dependencies = [
#     "pymol-open-source-whl",
# ]
# ///

import os
import sys

# Set environment variable for headless rendering
os.environ["PYOPENGL_PLATFORM"] = "osmesa"

import pymol # pytype: disable=import-error
pymol.pymol_argv = ["pymol", "-cq"]
pymol.finish_launching()

from pymol import cmd # pytype: disable=import-error

cmd.load("AF-P00520-F1-model_v4.cif", "structure")
cmd.show("cartoon")
cmd.color("green", "ss h")
cmd.color("yellow", "ss s")
cmd.color("gray", "ss l+''")
cmd.orient()
cmd.set("ray_opaque_background", 1)
cmd.png("output/render.png", width=1200, height=900, dpi=150)
cmd.save("output/session.pse")
cmd.quit()
```

## 常用配方

完整、即拷即用的配方请参阅 [references/RECIPES.md](references/RECIPES.md)。可用配方包括：

-   **按二级结构着色的飘带图（Cartoon）** —— 基础的螺旋/折叠片/环区着色
-   **α-碳骨架飘带图（Alpha carbon trace cartoon）** —— 为仅含 CA 原子的结构强制启用飘带显示
-   **B-factor（pLDDT）着色** —— 按 B-factor 值连续色谱着色
-   **AlphaFold pLDDT 着色** —— 经典的阈值分档置信度配色
-   **高亮特定残基** —— 以棒状模型（sticks）突出显示活性位点或关键残基
-   **表面渲染** —— 在飘带图上叠加半透明分子表面
-   **静电势表面渲染** —— 真空静电势定性展示
-   **多链复合物配色** —— 自动按链分色
-   **B-factor 粗细管分析（putty）** —— 管径与结构柔性成正比
-   **空腔与结合口袋可视化** —— 表面空腔检测并聚焦配体
-   **多结构批量渲染** —— 批量渲染整个目录下的结构
-   **测量残基间距** —— 带标签的 CA–CA 距离测量
-   **放大聚焦结合口袋** —— 简洁的口袋特写
-   **蛋白质-配体相互作用** —— 分离配体、样式化渲染与极性接触展示
-   **双结构叠合与 RMSD 计算** —— 带自动回退的 align/cealign 叠合
-   **计算机模拟定点突变（In silico mutagenesis）** —— 使用 mutagenesis 向导突变残基
-   **加载并修改现有会话** —— 重新打开 `.pse` 文件继续编辑

## 解读输出

-   `output/` 目录包含 PNG 图像和 `.pse` 会话文件。
-   PyMOL 脚本会将所有测量结果或指标（距离、RMSD、原子数）打印到 stdout，务必将这些数值汇报给用户。
-   向用户展示 PNG 图像并描述可视化效果。
-   告知用户可以在本地 PyMOL 中打开 `.pse` 文件以进一步探索、旋转或调整视图。
-   如果用户希望继续修改，在新脚本中加载已保存的 `.pse` 文件并重新运行即可。
-   包含分子表面的大型会话可能超出 `--max_output_mb` 限制（默认 500 MB），必要时可提高至 `--max_output_mb=1000`。
