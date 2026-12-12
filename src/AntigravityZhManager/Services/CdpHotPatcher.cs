using System.Diagnostics;
using System.IO;
using System.Net.Http;
using System.Net.WebSockets;
using System.Reflection;
using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;

namespace AntigravityZhManager.Services;

public sealed class HotInjectResult
{
    public bool Success { get; set; }
    public int TermCount { get; set; }
    public string Message { get; set; } = "";
}

public static class CdpHotPatcher
{
    private static string Resource(string name)
    {
        using var stream = Assembly.GetExecutingAssembly().GetManifestResourceStream("AntigravityZhManager.Assets." + name)
            ?? throw new InvalidDataException("内嵌资源缺失：" + name);
        using var reader = new StreamReader(stream, Encoding.UTF8);
        return reader.ReadToEnd();
    }
    private static readonly Lazy<(string Dictionary, string Runtime, string SkillDetails, int DetailCount, int Version, int Count)> Resources = new(() =>
    {
        string dictionary = Resource("dictionaries.json"), runtime = Resource("translate.js");
        using var parsed = JsonDocument.Parse(dictionary);
        string details = Resource("skill-details.json");
        using var validatedDetails = JsonDocument.Parse(details);
        int detailCount = validatedDetails.RootElement.GetProperty("documents").GetArrayLength();
        return (dictionary, runtime, details, detailCount, int.Parse(Regex.Match(runtime, @"const patchVersion = (\d+)").Groups[1].Value), parsed.RootElement.EnumerateObject().Count());
    });

    public static (int Version, int TermCount) EmbeddedKernelInfo => (Resources.Value.Version, Resources.Value.Count);

    public sealed record PageTarget(Uri WebSocket, string Url);

    public sealed record PageAttachStatus(PageTarget Target, bool IsHealthy, bool ThemeMatches);

    internal static string DevToolsPortFile =>
        Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData), "Antigravity", "DevToolsActivePort");

    internal static async Task<List<PageTarget>> PageTargetsAsync(CancellationToken token)
    {
        var lines = await File.ReadAllLinesAsync(DevToolsPortFile, token);
        if (lines.Length == 0 || !int.TryParse(lines[0], out int port) || port < 1 || port > 65535)
            throw new InvalidDataException("调试端口暂不可用。");
        using var handler = new HttpClientHandler { AllowAutoRedirect = false, UseProxy = false };
        using var client = new HttpClient(handler) { Timeout = TimeSpan.FromSeconds(3) };
        using var document = JsonDocument.Parse(await client.GetStringAsync($"http://127.0.0.1:{port}/json/list", token));
        var result = new List<PageTarget>();
        foreach (var page in document.RootElement.EnumerateArray())
        {
            // 2.40.0 起 Hub 本地服务改为 http://127.0.0.1（此前为 https）。本地回环的
            // http/https 都需要接受，否则会把真实主窗口过滤掉导致免改包注入失效。
            if (page.GetProperty("type").GetString() != "page" ||
                !Uri.TryCreate(page.GetProperty("url").GetString(), UriKind.Absolute, out var origin) ||
                (origin.Scheme != "https" && origin.Scheme != "http") || origin.Host != "127.0.0.1") continue;
            if (page.TryGetProperty("webSocketDebuggerUrl", out var endpoint) &&
                Uri.TryCreate(endpoint.GetString(), UriKind.Absolute, out var uri) &&
                uri.Scheme == "ws" && uri.Host == "127.0.0.1" && uri.Port == port)
                result.Add(new PageTarget(uri, origin.ToString()));
        }
        if (result.Count == 0) throw new IOException("主应用窗口尚未就绪。");
        return result;
    }

    private static async Task<List<Uri>> TargetsAsync(CancellationToken token) =>
        (await PageTargetsAsync(token)).Select(p => p.WebSocket).ToList();

    // CDP can interleave events and fragment a reply across WebSocket frames.
    internal static async Task<JsonElement> ReceiveResultAsync(WebSocket socket, int id, CancellationToken token)
    {
        var buffer = new byte[16384];
        while (true)
        {
            using var message = new MemoryStream();
            WebSocketReceiveResult frame;
            do
            {
                frame = await socket.ReceiveAsync(new ArraySegment<byte>(buffer), token);
                if (frame.MessageType == WebSocketMessageType.Close) throw new IOException("调试连接已关闭。");
                message.Write(buffer, 0, frame.Count);
                if (message.Length > 2 * 1024 * 1024) throw new IOException("调试响应过大。");
            } while (!frame.EndOfMessage);
            using var document = JsonDocument.Parse(message.ToArray());
            var response = document.RootElement;
            if (!response.TryGetProperty("id", out var responseId) || responseId.GetInt32() != id) continue;
            if (response.TryGetProperty("error", out var error)) throw new IOException("CDP 错误：" + error);
            var result = response.GetProperty("result");
            if (result.TryGetProperty("exceptionDetails", out var exception)) throw new IOException("页面执行失败：" + exception);
            return result.GetProperty("result").Clone();
        }
    }

    internal static async Task<JsonElement> EvaluateAsync(Uri target, string expression, CancellationToken token)
    {
        using var socket = new ClientWebSocket();
        await socket.ConnectAsync(target, token);
        var payload = JsonSerializer.SerializeToUtf8Bytes(new { id = 1, method = "Runtime.evaluate", @params = new { expression, returnByValue = true, awaitPromise = true } });
        await socket.SendAsync(new ArraySegment<byte>(payload), WebSocketMessageType.Text, true, token);
        return await ReceiveResultAsync(socket, 1, token);
    }

    private static string HealthExpression => $"Boolean(window.__antigravityZhPatchInstalled && window.__antigravityZhPatchVersion === {Resources.Value.Version} && window.__antigravityZhPatchDictionarySize === {Resources.Value.Count} && window.__antigravityZhSkillDetails?.documents?.length === {Resources.Value.DetailCount} && document.documentElement.lang === 'zh-CN')";

    public static async Task<bool> CheckIsHotInjectedAsync()
    {
        try
        {
            using var timeout = new CancellationTokenSource(TimeSpan.FromSeconds(5));
            foreach (var page in await TargetsAsync(timeout.Token))
            {
                var value = await EvaluateAsync(page, HealthExpression, timeout.Token);
                if (!value.TryGetProperty("value", out var healthy) || healthy.ValueKind != JsonValueKind.True) return false;
            }
            return true;
        }
        catch { return false; }
    }

    private static string BuildInjectScript()
    {
        var resources = Resources.Value;
        return "(async () => {" +
            "if (!document.body || (document.body.childElementCount === 0 && !document.getElementById('root') && !document.querySelector('[data-testid], main, nav, header'))) throw new Error('主界面尚未就绪或结构已变化');" +
            // 已有旧实例时必须先卸载：两个实例的观察器会互相改写节点
            // （旧词典把新译文“还原”回英文），热更新永远不生效。
            "if (window.__antigravityZhPatchRestore) { window.__antigravityZhPatchRestore(); delete window.__antigravityZhPatchDictionary; delete window.__antigravityZhPatchDictionaryRevision; delete window.__antigravityZhSkillDetails; delete window.__antigravityZhPatchInstalled; }\n" +
            "window.__antigravityZhPatchHotActive = true; window.__antigravityZhNativeAutoload = true;" +
            "window.__antigravityZhPatchDictionary = " + resources.Dictionary + "; window.__antigravityZhPatchDictionaryRevision = Date.now();\n" +
            "window.__antigravityZhSkillDetails = " + resources.SkillDetails + ";\n" +
            resources.Runtime + "\nfor (let i=0;i<400;i++) {if (" + HealthExpression + ") return true; await new Promise(r=>setTimeout(r,25));} throw new Error('汉化内核未完成初始化');})()";
    }

    public static async Task<IReadOnlyList<PageAttachStatus>> InspectPageStatesAsync(CancellationToken token)
    {
        var pages = await PageTargetsAsync(token);
        bool wantTheme = IsThemeEnabled();
        string inspectExpr = $"(() => {{ const healthy = {HealthExpression}; const themeOn = Boolean(window.__antigravityZhThemeEnabled === true && document.getElementById('ag-azure-bubble-style')); return {{ healthy, themeMatches: themeOn === {(wantTheme ? "true" : "false")} }}; }})()";
        var states = new List<PageAttachStatus>(pages.Count);
        foreach (var page in pages)
        {
            var evalResult = await EvaluateAsync(page.WebSocket, inspectExpr, token);
            bool healthy = false;
            bool themeMatches = false;
            if (evalResult.ValueKind == JsonValueKind.Object &&
                evalResult.TryGetProperty("value", out var payload) &&
                payload.ValueKind == JsonValueKind.Object)
            {
                healthy = payload.TryGetProperty("healthy", out var h) && h.ValueKind == JsonValueKind.True;
                themeMatches = payload.TryGetProperty("themeMatches", out var t) && t.ValueKind == JsonValueKind.True;
            }
            states.Add(new PageAttachStatus(page, healthy, themeMatches));
        }
        return states;
    }

    public static async Task<HotInjectResult> InjectTargetsAsync(
        IReadOnlyList<PageTarget> pages,
        Action<string>? log = null,
        CancellationToken token = default)
    {
        if (pages.Count == 0)
            return new() { Success = true, TermCount = Resources.Value.Count, Message = "当前所有窗口均已处于中文状态。" };

        try
        {
            var resources = Resources.Value;
            using var linked = CancellationTokenSource.CreateLinkedTokenSource(token);
            linked.CancelAfter(TimeSpan.FromSeconds(30));
            string script = BuildInjectScript();
            bool applyTheme = IsThemeEnabled();
            string? themeScript = applyTheme ? ThemeScript(true) : null;
            foreach (var page in pages)
            {
                var value = await EvaluateAsync(page.WebSocket, script, linked.Token);
                if (!value.TryGetProperty("value", out var success) || success.ValueKind != JsonValueKind.True)
                    throw new IOException("页面未确认汉化成功。");
                if (themeScript != null)
                    await EvaluateAsync(page.WebSocket, themeScript, linked.Token);
            }
            string message = $"已验证 {pages.Count} 个窗口实时汉化生效（v{resources.Version} / {resources.Count} 条，含原生右键菜单与 {resources.DetailCount} 份技能正文）。";
            log?.Invoke("⚡ " + message);
            return new() { Success = true, TermCount = resources.Count, Message = message };
        }
        catch (Exception ex)
        {
            string message = "热加载暂未完成：" + ex.Message;
            log?.Invoke(message);
            return new() { Message = message };
        }
    }

    public static async Task<bool> ApplyThemeToTargetsAsync(
        IReadOnlyList<PageTarget> pages,
        bool enable,
        Action<string>? log = null,
        CancellationToken token = default)
    {
        if (pages.Count == 0) return true;
        try
        {
            using var linked = CancellationTokenSource.CreateLinkedTokenSource(token);
            linked.CancelAfter(TimeSpan.FromSeconds(8));
            string script = ThemeScript(enable);
            foreach (var page in pages)
            {
                var value = await EvaluateAsync(page.WebSocket, script, linked.Token);
                if (!value.TryGetProperty("value", out _)) return false;
            }
            return true;
        }
        catch (Exception ex)
        {
            log?.Invoke("🎨 天青蓝气泡同步失败：" + ex.Message);
            return false;
        }
    }

    public static async Task<HotInjectResult> InjectAsync(Action<string>? log = null)
    {
        try
        {
            using var timeout = new CancellationTokenSource(TimeSpan.FromSeconds(30));
            var pages = await PageTargetsAsync(timeout.Token);
            return await InjectTargetsAsync(pages, log, timeout.Token);
        }
        catch (Exception ex)
        {
            string message = "热加载暂未完成：" + ex.Message;
            log?.Invoke(message);
            return new() { Message = message };
        }
    }

    public static async Task<bool> RestoreLiveWindowAsync(Action<string>? log = null)
    {
        try
        {
            using var timeout = new CancellationTokenSource(TimeSpan.FromSeconds(6));
            foreach (var page in await TargetsAsync(timeout.Token))
            {
                // Use saved originals: no conversation reload or draft loss.
                var result = await EvaluateAsync(page, "(() => { if (window.__antigravityZhPatchInstalled && typeof window.__antigravityZhPatchRestore !== 'function') throw new Error('缺少英文恢复接口'); window.__antigravityZhPatchRestore?.(); delete window.__antigravityZhPatchHotActive; delete window.__antigravityZhPatchDictionary; delete window.__antigravityZhSkillDetails; delete window.__antigravityZhNativeAutoload; return !window.__antigravityZhPatchInstalled; })()", timeout.Token);
                if (!result.TryGetProperty("value", out var ok) || ok.ValueKind != JsonValueKind.True) return false;
            }
            log?.Invoke("已恢复窗口英文，保留当前会话与输入内容。");
            return true;
        }
        catch (Exception ex) { log?.Invoke("窗口英文恢复失败：" + ex.Message); return false; }
    }

    private static string ThemeConfigPath() =>
        Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData), "Antigravity", "zh-theme.json");

    public static bool IsThemeEnabled()
    {
        try
        {
            string p = ThemeConfigPath();
            if (!File.Exists(p)) return false;
            using var doc = JsonDocument.Parse(File.ReadAllText(p));
            return doc.RootElement.TryGetProperty("azureBubble", out var v) && v.ValueKind == JsonValueKind.True;
        }
        catch { return false; }
    }

    public static void SetThemeEnabled(bool enable)
    {
        try
        {
            string p = ThemeConfigPath();
            Directory.CreateDirectory(Path.GetDirectoryName(p)!);
            File.WriteAllText(p, JsonSerializer.Serialize(new { azureBubble = enable }));
        }
        catch { }
    }

    private static string ThemeScript(bool enable)
    {
        string css = JsonSerializer.Serialize(Resource("theme-azure-bubble.css"));
        string core = enable
            ? "if(!el){el=document.createElement('style');el.id=id;(document.head||document.documentElement).appendChild(el);}var css=" + css + ";if(el.textContent!==css){el.textContent=css;}window.__antigravityZhThemeEnabled=true;"
            : "if(el){el.remove();}window.__antigravityZhThemeEnabled=false;";
        return "(() => { var id='ag-azure-bubble-style'; var el=document.getElementById(id); " + core + " })()";
    }

    // 在当前前台窗口即时应用/移除天青蓝气泡（仅改色），不写归档、不影响会话与输入。
    public static async Task<bool> SetThemeAsync(bool enable, Action<string>? log = null)
    {
        try
        {
            using var timeout = new CancellationTokenSource(TimeSpan.FromSeconds(8));
            var pages = await TargetsAsync(timeout.Token);
            foreach (var page in pages)
            {
                var value = await EvaluateAsync(page, ThemeScript(enable), timeout.Token);
                if (!value.TryGetProperty("value", out _)) return false;
            }
            log?.Invoke(enable ? "🎨 天青蓝对话气泡（纯配色）已应用到当前窗口。" : "🎨 已移除天青蓝对话气泡，恢复官方默认配色。");
            return true;
        }
        catch (Exception ex) { log?.Invoke("🎨 天青蓝气泡切换失败：" + ex.Message); return false; }
    }

    public static async Task<bool> IsCdpAvailableAsync(CancellationToken token = default)
    {
        try
        {
            using var linked = CancellationTokenSource.CreateLinkedTokenSource(token);
            linked.CancelAfter(TimeSpan.FromSeconds(3));
            var pages = await PageTargetsAsync(linked.Token);
            return pages.Count > 0;
        }
        catch { return false; }
    }

    public static ProcessStartInfo BuildClientLaunchStartInfo(string exePath)
    {
        if (string.IsNullOrWhiteSpace(exePath))
            throw new ArgumentException("未指定 Antigravity 主程序路径。", nameof(exePath));
        string fullPath = Path.GetFullPath(exePath);
        var psi = new ProcessStartInfo
        {
            FileName = fullPath,
            Arguments = "--remote-debugging-port=0",
            WorkingDirectory = Path.GetDirectoryName(fullPath) ?? "",
            UseShellExecute = false
        };
        psi.Environment.Remove("ELECTRON_RUN_AS_NODE");
        return psi;
    }

    public static bool LaunchClientWithCdp(string exePath, Action<string>? log = null)
    {
        if (string.IsNullOrWhiteSpace(exePath) || !File.Exists(exePath))
        {
            log?.Invoke("⚠️ 未找到 Antigravity.exe，请先点击【自动扫描】或【手动选择】定位安装目录。");
            return false;
        }
        try
        {
            var psi = BuildClientLaunchStartInfo(exePath);
            Process.Start(psi);
            log?.Invoke($"🚀 已通过本地调试端口模式启动 Antigravity（不修改 app.asar）：{psi.FileName} {psi.Arguments}");
            return true;
        }
        catch (Exception ex)
        {
            log?.Invoke("⚠️ 启动 Antigravity 失败：" + ex.Message);
            return false;
        }
    }

    public static async Task<bool> CheckThemeAsync()
    {
        try
        {
            using var timeout = new CancellationTokenSource(TimeSpan.FromSeconds(5));
            foreach (var page in await TargetsAsync(timeout.Token))
            {
                var value = await EvaluateAsync(page,
                    "Boolean(window.__antigravityZhThemeEnabled === true && document.getElementById('ag-azure-bubble-style'))",
                    timeout.Token);
                if (!value.TryGetProperty("value", out var on) || on.ValueKind != JsonValueKind.True) return false;
            }
            return true;
        }
        catch { return false; }
    }
}
