# invideo for Antigravity

[invideo](https://invideo.io) 是一款专业的 AI 原生视频编辑器。本插件可将你的 Antigravity 智能体与之相连。智能体能够打开你的项目，生成视频、人声与音乐，并在真实的多轨时间线上进行剪辑、调色与混音；你可以在浏览器中实时观看，并随时在任意一帧接管编辑。只需用自然语言描述剪辑需求，审核成片，即可导出。

支持在 Antigravity 应用和 `agy` CLI 中使用。

## 开始之前

- 一个 invideo 账号。前往 [invideo.io](https://invideo.io) 注册。
- 一个可供智能体使用的终端。本插件通过 [invideo CLI](https://github.com/invideoio/cli) 工作，而非 MCP 服务器。

## 首次使用

在你首次提出视频制作请求时，智能体会执行以下操作：

1. 若尚未安装 invideo CLI，则进行安装。它是一个位于 `~/.local/bin` 的单个可执行文件，无需 sudo 权限。智能体会在安装前告知你。
2. 运行 `invideo auth login`，在浏览器中打开登录标签页。完成登录并选择允许智能体使用的工作区，然后返回 Antigravity。

无浏览器环境（SSH、容器、云端主机）：智能体会使用 `INVIDEO_NO_BROWSER=1` 发起登录，并向你发送一个链接和验证码，供你在其他设备上批准。智能体绝不会索要你的密码。

## 费用说明

生成媒体素材会消耗 invideo 积分。对于消耗 1 积分或以上的调用，智能体会先进行试运行（dry-run），并在扣除积分前等待你的批准。消耗低于 1 积分的调用会自动执行，并在完成后告知实际费用。

## 试一试

- “列出我的 invideo 项目”
- “用这个文件夹里的素材创建一个项目，剪辑一支 30 秒竖屏广告，加上字幕和配乐”
- “给这段视频调出黄金时刻的色调，并在旁白出现时压低背景音乐音量”
- “把这个产品 CSV 文件的每一行都做成一条短视频”
- “我有一批来自 Runway 的素材片段：把它们按顺序排好，加上字幕和音乐后导出”

## 技能

| 技能 | 用途 |
|---|---|
| `invideo` | 必读入门：如何连接、工作循环、费用机制以及各类任务（从发布视频、广告到邀请函和字幕） |
| `invideo-media` | 素材上传、图库检索、媒体检查、人声与音乐制作 |
| `invideo-generate` | 基于 AI 模型生成图像、视频、人声、音乐、音效与 3D 素材 |
| `invideo-timeline` | 帧数计算、轨道、关键帧、调色、特效与混音 |
| `invideo-pipeline` | 数据驱动的批量视频生成、脚本化运行、CI 集成以及多智能体协作编辑同一项目 |
| `higgsfield-to-invideo` | 完成 Higgsfield 素材后期：剪辑、字幕与配乐 |
| `runway-to-invideo` | 完成 Runway 素材后期：剪辑、字幕与配乐 |
| `magnific-to-invideo` | 完成 Magnific 视频后期：排版布局、字幕与配乐 |
| `remotion-to-invideo` | 完成 Remotion 合成作品后期：剪辑、字幕与配乐 |
| `hyperframes-to-invideo` | 完成 HyperFrames 合成作品后期：剪辑、字幕与配乐 |
| `openedit-to-invideo` | 完成 OpenEdit 方案后期：剪辑、字幕与配乐 |

## 帮助

- 安装配置与问题排查：[docs.invideo.io/start/antigravity](https://docs.invideo.io/start/antigravity)
- 全部文档：[docs.invideo.io](https://docs.invideo.io)
- 技术支持：[help.invideo.io](https://help.invideo.io/) 或 support@invideo.io
- [隐私政策](https://invideo.io/privacy-policy/) · [服务条款](https://invideo.io/terms-of-service/)
