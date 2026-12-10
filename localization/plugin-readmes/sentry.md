# Sentry for Google Antigravity

借助专家级技能与托管的 [Sentry MCP 服务器](https://mcp.sentry.dev)，完成 Sentry 配置、排查线上生产错误并设置监控告警。

> [!IMPORTANT]
> 本代码仓库由 [getsentry/sentry-for-ai](https://github.com/getsentry/sentry-for-ai) 生成。如需修改，请在该源仓库中提交变更，分发版本会由该源码重新构建。

## 安装

在 Antigravity 中，打开**自定义项 → 插件 → 从 URL 安装**并输入：

```text
https://github.com/getsentry/plugin-antigravity
```

或通过 Antigravity CLI 安装：

```bash
agy plugin install https://github.com/getsentry/plugin-antigravity
```

按提示为 Sentry MCP 连接验证身份。随后即可提问：

```text
Set up Sentry in this project
Investigate my most frequent production errors
Configure alerts for my Sentry project
```

系统会根据你的请求自动选择合适的技能，你也可以通过斜杠命令（如 `/sentry-get-started` 和 `/sentry-debug-issue`）直接调用。

## 本地开发

从源代码仓库构建至名为 `sentry` 的目录，然后执行校验与安装：

```bash
src/plugins/antigravity/build.sh /tmp/sentry
src/plugins/antigravity/validate.sh /tmp/sentry
agy plugin validate /tmp/sentry --strict
agy plugin install /tmp/sentry
agy plugin list
```

运行 `src/plugins/antigravity/smoke.sh /tmp/sentry` 可校验构建产物并将其安装到当前 Antigravity 配置档中，同时检查版本号、技能发现以及 MCP 配置。
