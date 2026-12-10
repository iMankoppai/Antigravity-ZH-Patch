using System.Diagnostics;
using System.IO;

namespace AntigravityZhManager.Services;

internal static class CdpSessionLauncher
{
    public static async Task RunAsync()
    {
        var options = new ManagerSettingsStore().Load();
        var info = await Task.Run(() => AntigravityDetector.Detect(options.PreferredExePath, inspectArchive: false));
        if (string.IsNullOrEmpty(info.ExePath))
            throw new FileNotFoundException("未找到 Antigravity。请先在汉化管理器中选择 Antigravity.exe 的位置。");

        string portFile = CdpHotPatcher.DevToolsPortFile;
        var previousPortFileWrite = File.GetLastWriteTimeUtc(portFile);
        var startInfo = CdpHotPatcher.BuildClientLaunchStartInfo(info.ExePath);
        // 客户端的日志输出应由本次汉化会话接收，避免继承外部命令已关闭的管道。
        startInfo.RedirectStandardOutput = true;
        startInfo.RedirectStandardError = true;
        using var client = Process.Start(startInfo)
            ?? throw new InvalidOperationException("未能启动 Antigravity。");
        client.BeginOutputReadLine();
        client.BeginErrorReadLine();
        using var operations = new SemaphoreSlim(1, 1);
        // 等待本次启动写出调试端口，避免拾取上一轮会话留下的文件。
        var backend = new CdpAutoAttachBackend(() => !client.HasExited &&
            File.Exists(portFile) && File.GetLastWriteTimeUtc(portFile) != previousPortFileWrite);
        using var autoAttach = new CdpAutoAttachService(backend, operations);
        bool attached = await AttachUntilExitAsync(client.WaitForExitAsync(), autoAttach, TimeSpan.FromSeconds(45));
        if (!attached && client.ExitCode != 0)
            throw new InvalidOperationException($"Antigravity 在加载临时汉化前退出（代码 {client.ExitCode}）。");
        // 退出后可能残留同名工作进程。是否已有客户端实例由 Antigravity 自己判断。
        if (!attached && info.IsRunning)
            throw new InvalidOperationException("未能启动新的中文会话。如果 Antigravity 已在运行，请从托盘退出后重试。");
    }

    internal static async Task<bool> AttachUntilExitAsync(Task clientExit, CdpAutoAttachService autoAttach, TimeSpan startupTimeout)
    {
        if (clientExit.IsCompleted)
        {
            await clientExit;
            return false;
        }

        using var timerCancellation = new CancellationTokenSource();
        var deadline = Task.Delay(startupTimeout, timerCancellation.Token);
        var ready = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
        autoAttach.SetEnabled(true);
        autoAttach.Start(onStateChanged: state =>
        {
            if (state.AllPagesHealthy) ready.TrySetResult();
        });

        try
        {
            await Task.WhenAny(clientExit, ready.Task, deadline);
            timerCancellation.Cancel();
            if (deadline.IsCompletedSuccessfully && !ready.Task.IsCompleted && !clientExit.IsCompleted)
                throw new TimeoutException($"Antigravity 已启动，但在 {startupTimeout.TotalSeconds:0} 秒内未能加载临时汉化。请退出客户端后重试。");
            await clientExit;
        }
        finally
        {
            await autoAttach.StopAsync();
        }
        return ready.Task.IsCompletedSuccessfully;
    }
}
