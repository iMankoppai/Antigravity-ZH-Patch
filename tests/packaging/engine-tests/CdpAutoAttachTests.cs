using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;
using AntigravityZhManager.Services;

static class CdpAutoAttachTests
{
    public static async Task<int> RunAsync()
    {
        int failures = 0, checks = 0;
        void Check(string name, bool ok)
        {
            checks++;
            if (!ok) failures++;
            Console.WriteLine($"[{(ok ? "PASS" : "FAIL")}] 免改包自动附着：{name}");
        }

        var page1 = new CdpHotPatcher.PageTarget(new Uri("ws://127.0.0.1:9222/devtools/page/1"), "https://127.0.0.1:5000/");
        var page2 = new CdpHotPatcher.PageTarget(new Uri("ws://127.0.0.1:9222/devtools/page/2"), "https://127.0.0.1:5000/window-2");

        var backend = new FakeBackend();
        var opsLock = new SemaphoreSlim(1, 1);
        using var service = new CdpAutoAttachService(backend, opsLock);
        var logs = new List<string>();
        var snapshots = new List<AutoAttachSnapshot>();

        // 1. 默认未启用时不触发任何检测与注入
        var outcome = await service.TickOnceAsync(logs.Add, snapshots.Add);
        Check("关闭状态下不检测也不注入", outcome.Kind == AutoAttachTickKind.Disabled && backend.InspectCalls == 0);

        // 2. 开启但客户端未运行时静默等待
        service.SetEnabled(true);
        backend.Running = false;
        outcome = await service.TickOnceAsync(logs.Add, snapshots.Add);
        Check("客户端未运行时跳过 CDP 探测", outcome.Kind == AutoAttachTickKind.ClientNotRunning && backend.InspectCalls == 0);

        // 3. CDP 不可用时首次不刷屏，连续失配仅记录一次提示
        backend.Running = true;
        backend.ThrowInspect = new FileNotFoundException("DevToolsActivePort not found");
        outcome = await service.TickOnceAsync(logs.Add, snapshots.Add);
        Check("CDP 首次不可用不立即刷屏日志", outcome.Kind == AutoAttachTickKind.CdpUnavailable && logs.Count == 0);
        outcome = await service.TickOnceAsync(logs.Add, snapshots.Add);
        int noticeCountAfterSecond = logs.Count;
        outcome = await service.TickOnceAsync(logs.Add, snapshots.Add);
        Check("CDP 持续不可用仅提示一次不刷屏", noticeCountAfterSecond == 1 && logs.Count == 1);

        // 4. 多窗口增量附着：仅注入未汉化窗口，不打扰已健康（含永久安装）窗口
        backend.ThrowInspect = null;
        backend.States = new List<CdpHotPatcher.PageAttachStatus>
        {
            new(page1, true, true),
            new(page2, false, false),
        };
        outcome = await service.TickOnceAsync(logs.Add, snapshots.Add);
        Check("仅对未汉化窗口执行增量注入", outcome.Kind == AutoAttachTickKind.Injected && outcome.InjectedCount == 1 &&
            backend.LastInjectedTargets.Count == 1 && backend.LastInjectedTargets[0] == page2);

        // 5. 全部窗口已健康（包括永久安装模式）时安静跳过，0 注入 0 新增日志
        int logsBeforeHealthy = logs.Count;
        int injectCallsBeforeHealthy = backend.InjectCalls;
        backend.States = new List<CdpHotPatcher.PageAttachStatus>
        {
            new(page1, true, true),
            new(page2, true, true),
        };
        outcome = await service.TickOnceAsync(logs.Add, snapshots.Add);
        Check("全部窗口已健康（含永久安装）时安静跳过不重复注入",
            outcome.Kind == AutoAttachTickKind.AlreadyHealthy &&
            backend.InjectCalls == injectCallsBeforeHealthy &&
            logs.Count == logsBeforeHealthy);

        // 6. 主题开关与页面不一致时仅轻量同步样式，不重注内核
        backend.States = new List<CdpHotPatcher.PageAttachStatus>
        {
            new(page1, true, false),
            new(page2, true, true),
        };
        outcome = await service.TickOnceAsync(logs.Add, snapshots.Add);
        Check("仅气泡样式不同步时轻量补样式不重注内核",
            outcome.Kind == AutoAttachTickKind.ThemeSynced &&
            outcome.ThemeSyncedCount == 1 &&
            backend.InjectCalls == injectCallsBeforeHealthy &&
            backend.ThemeSyncCalls == 1);

        // 7. 手动恢复英文后暂停附着，不会跟用户抢着翻回中文
        backend.States = new List<CdpHotPatcher.PageAttachStatus> { new(page1, false, false) };
        service.PauseForManualRestore();
        outcome = await service.TickOnceAsync(logs.Add, snapshots.Add);
        Check("手动恢复英文后暂停自动附着", outcome.Kind == AutoAttachTickKind.Paused && backend.InjectCalls == injectCallsBeforeHealthy);

        // 8. 用户再次点击开启汉化/恢复后重新生效
        service.ResumeFromManualAction();
        outcome = await service.TickOnceAsync(logs.Add, snapshots.Add);
        Check("解除手动暂停后自动恢复附着", outcome.Kind == AutoAttachTickKind.Injected && backend.InjectCalls == injectCallsBeforeHealthy + 1);

        // 9. 其他操作持锁时非阻塞直接跳过
        await opsLock.WaitAsync();
        outcome = await service.TickOnceAsync(logs.Add, snapshots.Add);
        opsLock.Release();
        Check("操作锁被占用时非阻塞跳过本轮检测", outcome.Kind == AutoAttachTickKind.BusySkipped);

        // 10. 后台循环可正常启停且不抛异常
        service.Start(logs.Add, snapshots.Add);
        await Task.Delay(30);
        await service.StopAsync();
        Check("后台守护启停安全无异常", opsLock.CurrentCount == 1);

        // 11. 一键带 CDP 启动参数构造与安全校验
        var previousRunAsNode = Environment.GetEnvironmentVariable("ELECTRON_RUN_AS_NODE");
        try
        {
            Environment.SetEnvironmentVariable("ELECTRON_RUN_AS_NODE", "1");
            var psi = CdpHotPatcher.BuildClientLaunchStartInfo(@"C:\Apps\Antigravity\Antigravity.exe");
            Check("启动参数携带本地随机 CDP 端口且清理 ELECTRON_RUN_AS_NODE",
                psi.Arguments == "--remote-debugging-port=0" &&
                !psi.UseShellExecute &&
                psi.WorkingDirectory == @"C:\Apps\Antigravity" &&
                !psi.Environment.ContainsKey("ELECTRON_RUN_AS_NODE"));
        }
        finally
        {
            Environment.SetEnvironmentVariable("ELECTRON_RUN_AS_NODE", previousRunAsNode);
        }
        Check("不存在的主程序路径拒绝启动", !CdpHotPatcher.LaunchClientWithCdp(Path.Combine(Path.GetTempPath(), "not-exist-" + Guid.NewGuid().ToString("N") + ".exe")));

        await CheckSessionLifetimeAsync(page1, Check);
        Console.WriteLine($"cdp auto-attach tests: {checks - failures}/{checks} PASS");
        return failures;
    }

    private static async Task CheckSessionLifetimeAsync(CdpHotPatcher.PageTarget page, Action<string, bool> check)
    {
        using var operations = new SemaphoreSlim(1, 1);
        var injected = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
        var backend = new FakeBackend
        {
            Running = true,
            States = new() { new(page, false, false) },
            OnInject = () => injected.TrySetResult()
        };
        using (var service = new CdpAutoAttachService(backend, operations))
        using (var child = Process.Start(new ProcessStartInfo
        {
            FileName = Path.Combine(Environment.SystemDirectory, "cmd.exe"),
            Arguments = "/d /c \"set /p zhSessionTest=\"",
            UseShellExecute = false,
            RedirectStandardInput = true,
            CreateNoWindow = true
        })!)
        {
            var exit = child.WaitForExitAsync();
            var session = CdpSessionLauncher.AttachUntilExitAsync(exit, service, TimeSpan.FromSeconds(5));
            bool attached;
            try
            {
                await injected.Task.WaitAsync(TimeSpan.FromSeconds(5));
                check("中文启动会话注入后继续等待客户端", !session.IsCompleted && !child.HasExited);
            }
            finally
            {
                child.StandardInput.Close();
                attached = await session.WaitAsync(TimeSpan.FromSeconds(5));
            }
            check("客户端退出后关闭自动附着并释放操作锁", attached && exit.IsCompletedSuccessfully && operations.CurrentCount == 1);
        }

        using (var exitedService = new CdpAutoAttachService(backend, operations))
        {
            int calls = backend.InjectCalls;
            bool attached = await CdpSessionLauncher.AttachUntilExitAsync(Task.CompletedTask, exitedService, TimeSpan.FromSeconds(5));
            check("启动被已有实例接管时跳过注入", !attached && backend.InjectCalls == calls);
        }

        backend.ThrowInspect = new FileNotFoundException();
        using var waitingService = new CdpAutoAttachService(backend, operations, TimeSpan.FromMilliseconds(10));
        var pendingExit = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
        try
        {
            await CdpSessionLauncher.AttachUntilExitAsync(pendingExit.Task, waitingService, TimeSpan.FromMilliseconds(100))
                .WaitAsync(TimeSpan.FromSeconds(5));
            check("启动超时会停止自动附着", false);
        }
        catch (TimeoutException ex) when (ex.Message.Contains("未能加载临时汉化"))
        {
            check("启动超时会停止自动附着", operations.CurrentCount == 1 && !pendingExit.Task.IsCompleted);
        }
    }

    private sealed class FakeBackend : ICdpAutoAttachBackend
    {
        public bool Running { get; set; }
        public bool ThemeEnabled { get; set; } = true;
        public Exception? ThrowInspect { get; set; }
        public List<CdpHotPatcher.PageAttachStatus> States { get; set; } = new();
        public int InspectCalls { get; private set; }
        public int InjectCalls { get; private set; }
        public int ThemeSyncCalls { get; private set; }
        public List<CdpHotPatcher.PageTarget> LastInjectedTargets { get; private set; } = new();
        public Action? OnInject { get; set; }

        public bool IsClientRunning() => Running;
        public bool IsThemeEnabled() => ThemeEnabled;

        public Task<IReadOnlyList<CdpHotPatcher.PageAttachStatus>> InspectPageStatesAsync(CancellationToken token)
        {
            InspectCalls++;
            if (ThrowInspect != null) throw ThrowInspect;
            return Task.FromResult<IReadOnlyList<CdpHotPatcher.PageAttachStatus>>(States);
        }

        public Task<HotInjectResult> InjectTargetsAsync(IReadOnlyList<CdpHotPatcher.PageTarget> targets, Action<string>? log, CancellationToken token)
        {
            InjectCalls++;
            LastInjectedTargets = targets.ToList();
            OnInject?.Invoke();
            return Task.FromResult(new HotInjectResult { Success = true, TermCount = 8473, Message = "ok" });
        }

        public Task<bool> ApplyThemeToTargetsAsync(IReadOnlyList<CdpHotPatcher.PageTarget> targets, bool enable, Action<string>? log, CancellationToken token)
        {
            ThemeSyncCalls++;
            return Task.FromResult(true);
        }
    }
}
