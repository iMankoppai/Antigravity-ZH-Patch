using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Net.Http;
using System.Threading;
using System.Threading.Tasks;

namespace AntigravityZhManager.Services;

public enum AutoAttachTickKind
{
    Disabled,
    Paused,
    ClientNotRunning,
    BusySkipped,
    CdpUnavailable,
    AlreadyHealthy,
    ThemeSynced,
    Injected,
    Failed
}

public sealed record AutoAttachSnapshot(
    bool ClientRunning,
    bool AllPagesHealthy,
    int PageCount,
    bool CdpAvailable,
    bool PausedByManualRestore);

public sealed record AutoAttachTickOutcome(
    AutoAttachTickKind Kind,
    int InjectedCount = 0,
    int ThemeSyncedCount = 0,
    string Message = "");

public interface ICdpAutoAttachBackend
{
    bool IsClientRunning();
    bool IsThemeEnabled();
    Task<IReadOnlyList<CdpHotPatcher.PageAttachStatus>> InspectPageStatesAsync(CancellationToken token);
    Task<HotInjectResult> InjectTargetsAsync(IReadOnlyList<CdpHotPatcher.PageTarget> targets, Action<string>? log, CancellationToken token);
    Task<bool> ApplyThemeToTargetsAsync(IReadOnlyList<CdpHotPatcher.PageTarget> targets, bool enable, Action<string>? log, CancellationToken token);
}

public sealed class CdpAutoAttachBackend : ICdpAutoAttachBackend
{
    private readonly Func<bool> _isClientRunning;

    public CdpAutoAttachBackend(Func<string?> getInstallDir)
        : this(() => ClientProcessGuard.CountRunningClientProcesses(getInstallDir(), includeAllAntigravityNamed: true) > 0) { }

    internal CdpAutoAttachBackend(Func<bool> isClientRunning) => _isClientRunning = isClientRunning;

    public bool IsClientRunning() => _isClientRunning();

    public bool IsThemeEnabled() => CdpHotPatcher.IsThemeEnabled();

    public Task<IReadOnlyList<CdpHotPatcher.PageAttachStatus>> InspectPageStatesAsync(CancellationToken token) =>
        CdpHotPatcher.InspectPageStatesAsync(token);

    public Task<HotInjectResult> InjectTargetsAsync(IReadOnlyList<CdpHotPatcher.PageTarget> targets, Action<string>? log, CancellationToken token) =>
        CdpHotPatcher.InjectTargetsAsync(targets, log, token);

    public Task<bool> ApplyThemeToTargetsAsync(IReadOnlyList<CdpHotPatcher.PageTarget> targets, bool enable, Action<string>? log, CancellationToken token) =>
        CdpHotPatcher.ApplyThemeToTargetsAsync(targets, enable, log, token);
}

// 免改包 CDP 自动附着守护：
// 仅在管理器运行且开关开启时轻量轮询本地 DevToolsActivePort，
// 自动汉化刚启动/刷新/新开的 Antigravity 窗口，不改动 app.asar；
// 遇到已永久安装或已健康的窗口则安静跳过，不重复注入、不干扰用户操作。
public sealed class CdpAutoAttachService : IDisposable
{
    private readonly ICdpAutoAttachBackend _backend;
    private readonly SemaphoreSlim _operations;
    private readonly TimeSpan _pollInterval;
    private CancellationTokenSource? _cts;
    private Task? _loopTask;

    private volatile bool _enabled;
    private volatile bool _pausedByManualRestore;
    private int _consecutiveCdpMisses;
    private bool _cdpUnavailableLogged;
    private string? _lastErrorLogged;
    private AutoAttachSnapshot? _lastSnapshot;

    public bool Enabled => _enabled;
    public bool PausedByManualRestore => _pausedByManualRestore;

    public CdpAutoAttachService(
        ICdpAutoAttachBackend backend,
        SemaphoreSlim operationsLock,
        TimeSpan? pollInterval = null)
    {
        _backend = backend;
        _operations = operationsLock;
        _pollInterval = pollInterval ?? TimeSpan.FromMilliseconds(2500);
    }

    public void SetEnabled(bool enabled)
    {
        _enabled = enabled;
        if (enabled)
        {
            _pausedByManualRestore = false;
            ResetNoticeState();
        }
    }

    public void PauseForManualRestore()
    {
        _pausedByManualRestore = true;
        ResetNoticeState();
    }

    public void ResumeFromManualAction()
    {
        _pausedByManualRestore = false;
        ResetNoticeState();
    }

    private void ResetNoticeState()
    {
        _consecutiveCdpMisses = 0;
        _cdpUnavailableLogged = false;
        _lastErrorLogged = null;
    }

    public void Start(Action<string>? log = null, Action<AutoAttachSnapshot>? onStateChanged = null)
    {
        if (_loopTask != null && !_loopTask.IsCompleted) return;
        _cts?.Dispose();
        _cts = new CancellationTokenSource();
        var token = _cts.Token;
        _loopTask = Task.Run(() => RunLoopAsync(log, onStateChanged, token), token);
    }

    public async Task StopAsync()
    {
        var cts = _cts;
        var task = _loopTask;
        if (cts == null) return;
        try { cts.Cancel(); } catch { }
        if (task != null)
        {
            try { await task; }
            catch (OperationCanceledException) { }
            catch { }
        }
        cts.Dispose();
        _cts = null;
        _loopTask = null;
    }

    public void Dispose()
    {
        try { _cts?.Cancel(); } catch { }
        _cts?.Dispose();
        _cts = null;
        _loopTask = null;
    }

    private async Task RunLoopAsync(Action<string>? log, Action<AutoAttachSnapshot>? onStateChanged, CancellationToken token)
    {
        using var timer = new PeriodicTimer(_pollInterval);
        try
        {
            await TickOnceAsync(log, onStateChanged, token);
            while (await timer.WaitForNextTickAsync(token))
            {
                await TickOnceAsync(log, onStateChanged, token);
            }
        }
        catch (OperationCanceledException) { }
    }

    private void PublishSnapshot(AutoAttachSnapshot snapshot, Action<AutoAttachSnapshot>? onStateChanged)
    {
        if (_lastSnapshot == snapshot) return;
        _lastSnapshot = snapshot;
        onStateChanged?.Invoke(snapshot);
    }

    public async Task<AutoAttachTickOutcome> TickOnceAsync(
        Action<string>? log = null,
        Action<AutoAttachSnapshot>? onStateChanged = null,
        CancellationToken token = default)
    {
        if (!_enabled) return new(AutoAttachTickKind.Disabled);
        if (_pausedByManualRestore) return new(AutoAttachTickKind.Paused);

        if (!_backend.IsClientRunning())
        {
            ResetNoticeState();
            PublishSnapshot(new(false, false, 0, false, _pausedByManualRestore), onStateChanged);
            return new(AutoAttachTickKind.ClientNotRunning);
        }

        if (!await _operations.WaitAsync(0, token))
            return new(AutoAttachTickKind.BusySkipped);

        try
        {
            IReadOnlyList<CdpHotPatcher.PageAttachStatus> states;
            try
            {
                using var inspectTimeout = CancellationTokenSource.CreateLinkedTokenSource(token);
                inspectTimeout.CancelAfter(TimeSpan.FromSeconds(5));
                states = await _backend.InspectPageStatesAsync(inspectTimeout.Token);
            }
            catch (OperationCanceledException) when (token.IsCancellationRequested)
            {
                throw;
            }
            catch (Exception ex) when (ex is FileNotFoundException or DirectoryNotFoundException or InvalidDataException or IOException or HttpRequestException or OperationCanceledException)
            {
                _consecutiveCdpMisses++;
                PublishSnapshot(new(true, false, 0, false, _pausedByManualRestore), onStateChanged);
                if (!_cdpUnavailableLogged && _consecutiveCdpMisses >= 2)
                {
                    _cdpUnavailableLogged = true;
                    log?.Invoke("ℹ️ 免改包自动附着等待中：未检测到可用 CDP 调试端口（请确认 Antigravity 带 --remote-debugging-port=0 启动，就绪后将自动汉化）。");
                }
                return new(AutoAttachTickKind.CdpUnavailable, Message: ex.Message);
            }

            _consecutiveCdpMisses = 0;
            _cdpUnavailableLogged = false;
            _lastErrorLogged = null;

            if (states.Count == 0)
            {
                PublishSnapshot(new(true, false, 0, true, _pausedByManualRestore), onStateChanged);
                return new(AutoAttachTickKind.CdpUnavailable, Message: "主应用窗口尚未就绪。");
            }

            var needInject = states.Where(s => !s.IsHealthy).Select(s => s.Target).ToList();
            if (needInject.Count > 0)
            {
                var injected = await _backend.InjectTargetsAsync(needInject, null, token);
                if (injected.Success)
                {
                    log?.Invoke($"⚡ 免改包自动附着：已自动汉化 {needInject.Count} 个窗口（含原生右键菜单）。");
                    PublishSnapshot(new(true, true, states.Count, true, _pausedByManualRestore), onStateChanged);
                    return new(AutoAttachTickKind.Injected, InjectedCount: needInject.Count, Message: injected.Message);
                }

                if (_lastErrorLogged != injected.Message)
                {
                    _lastErrorLogged = injected.Message;
                    log?.Invoke("⚠️ 免改包自动附着暂未成功：" + injected.Message);
                }
                PublishSnapshot(new(true, false, states.Count, true, _pausedByManualRestore), onStateChanged);
                return new(AutoAttachTickKind.Failed, Message: injected.Message);
            }

            var needTheme = states.Where(s => !s.ThemeMatches).Select(s => s.Target).ToList();
            if (needTheme.Count > 0)
            {
                bool enableTheme = _backend.IsThemeEnabled();
                bool ok = await _backend.ApplyThemeToTargetsAsync(needTheme, enableTheme, log, token);
                PublishSnapshot(new(true, true, states.Count, true, _pausedByManualRestore), onStateChanged);
                if (ok)
                    return new(AutoAttachTickKind.ThemeSynced, ThemeSyncedCount: needTheme.Count);
                return new(AutoAttachTickKind.Failed, Message: "天青蓝气泡样式同步失败");
            }

            PublishSnapshot(new(true, true, states.Count, true, _pausedByManualRestore), onStateChanged);
            return new(AutoAttachTickKind.AlreadyHealthy);
        }
        finally
        {
            _operations.Release();
        }
    }
}
