# 适用于 Antigravity 的 Looker 插件

将 Antigravity 连接到你托管的 **Looker MCP 服务器**（`https://\${LookerFQDN}/mcp`），以便探索 LookML 模型、运行即席查询和已保存的 Look、创建与更新仪表板、编写 LookML 以及执行实例健康检查。

## 配置步骤

### 1. 在 Looker 中注册 OAuth 客户端应用（一次性管理员配置）

在通过 OAuth 登录之前，你的 Looker 实例管理员必须使用 Looker 的 **Register OAuth App** 端点（`POST /api/4.0/oauth_client_apps/{client_guid}`）将 `antigravity` 注册为 OAuth 客户端应用：

1.  在你的 Looker 实例上打开 **API Explorer**（路径为 **Admin > API > Use API Explorer**，或访问 `/extensions/marketplace_extension_api_explorer::api-explorer/4.0/methods/Auth/register_oauth_client_app`）。
2.  在 **Auth** 下选择 **`register_oauth_client_app`** 端点并点击 **Run It**。
3.  将 **`client_guid`** 设置为 `antigravity`。
4.  在 **request body** 中输入以下 JSON：

    ```json
    {
      "redirect_uri": "https://antigravity.google/oauth-callback",
      "display_name": "antigravity",
      "description": "antigravity",
      "enabled": true
    }
    ```
5.  勾选确认框并点击 **Run** 以注册该 OAuth 客户端。

### 2. 启用插件并验证身份

1.  在 **插件（Plugins）** 设置面板中（或在 CLI 中通过 `/plugin`）启用 **Looker** 插件。
2.  出现提示时，输入你的 **Looker Instance FQDN**（例如 `mycompany.cloud.looker.com` 或 `sandbox.looker-devrel.com`，不要包含 `https://`）。
3.  当 Looker MCP 服务器发出提示时，在浏览器中完成 OAuth 登录流程。

## 功能特性

-   **语义数据探索**：发现模型（`get_models`）、探索视图（`get_explores`）、维度（`get_dimensions`）、度量（`get_measures`）、筛选器（`get_filters`）与参数（`get_parameters`）。
-   **查询与内容管理**：执行 Looker 查询（`query`、`query_sql`、`query_url`），运行或创建 Look（`get_looks`、`run_look`、`make_look`），以及构建或运行仪表板（`get_dashboards`、`run_dashboard`、`make_dashboard`、`add_dashboard_element`、`add_dashboard_filter`）。
-   **LookML 开发**：查看和编辑项目文件（`get_projects`、`get_project_files`、`get_project_file`、`create_project_file`、`update_project_file`、`create_view_from_table`）、切换 `dev_mode`、验证 LookML（`validate_project`），以及运行 LookML 数据测试（`get_lookml_tests`、`run_lookml_tests`）。
-   **实例健康检查**：运行 `health_pulse`、`health_analyze` 和 `health_vacuum` 诊断工具。
