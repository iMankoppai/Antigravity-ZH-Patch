# @browserbasehq/opencode

面向 [Browserbase](https://browserbase.com) 浏览器自动化的 [OpenCode](https://opencode.ai) 插件。它为你的智能体提供 [browse CLI](https://github.com/browserbase/stagehand/tree/main/packages/cli)，用于页面导航、内容提取、屏幕截图以及与真实网页进行交互。

## 安装

该插件在同一软件包内同时支持 OpenCode 2 和 OpenCode 1。

### OpenCode 2

```bash
opencode plugin add @browserbasehq/opencode
```

或者手动将其添加到 `opencode.jsonc` 中：

```jsonc
{
  "$schema": "https://opencode.ai/config.json",
  "plugins": ["@browserbasehq/opencode"]
}
```

### OpenCode 1

将其添加到 `opencode.json` 中：

```json
{
  "$schema": "https://opencode.ai/config.json",
  "plugin": ["@browserbasehq/opencode"]
}
```

OpenCode 会在下次启动时自动安装该软件包。

### 安装 browse CLI

插件内置了 browse 技能，但你还需要全局安装该 CLI：

```bash
npm install -g browse
```

验证安装结果：

```bash
which browse && browse --help
```

## 身份验证

### 本地浏览（无需密钥）

对于本地浏览器会话，无需配置 API 密钥。browse CLI 会直接使用本机安装的 Chrome 或 Chromium：

```bash
browse open https://example.com --local
browse snapshot
browse stop
```

### Browserbase 云端

如需使用远程隐身会话、代理以及验证码处理等功能，请设置你的 API 密钥：

```bash
export BROWSERBASE_API_KEY=your-api-key
```

前往 [browserbase.com/settings](https://browserbase.com/settings) 获取密钥。

你也可以按需设置项目 ID：

```bash
export BROWSERBASE_PROJECT_ID=your-project-id
```

插件会自动将这些环境变量传递给 Shell 命令，使 browse CLI 在每次会话中自动完成认证，无需重复手动配置。

## 技能

插件内置了 browse CLI 技能，指导你的智能体完成以下操作：

- 打开并导航至网页
- 获取无障碍树快照（结构化页面状态）
- 截取页面屏幕截图
- 点击、输入并与页面元素交互
- 管理浏览器会话与标签页
- 调用 Browserbase 云端 API
- 使用上下文、扩展和函数

直接对你的智能体说：

- *「打开 Hacker News 并获取排名前 5 的热门帖子。」*
- *「填写 example.com 上的注册表单。」*
- *「对 localhost:3000 截一张图。」*

## 相关链接

- [browse CLI 文档](https://github.com/browserbase/stagehand/tree/main/packages/cli)
- [Browserbase 文档](https://docs.browserbase.com)
- [OpenCode 插件文档](https://opencode.ai/v2/docs/plugins)
- [browse-plugin 代码仓库](https://github.com/browserbase/browse-plugin)

## 许可证

MIT
