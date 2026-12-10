using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.IO.Compression;
using System.Linq;
using System.Net.Http;
using System.Security.Cryptography;
using System.Text;
using System.Threading;
using System.Threading.Tasks;

namespace AntigravityZhManager.Services;

public static class AppUpdater
{
    internal const string FailureEnvironmentVariable = "ANTIGRAVITY_ZH_UPDATE_ERROR";

    public static List<string> BuildCandidateUrls(string directUrl)
    {
        if (string.IsNullOrWhiteSpace(directUrl)) return [];

        string clean = directUrl.Trim();
        var urls = new List<string> { clean };
        if (clean.StartsWith("https://github.com/", StringComparison.OrdinalIgnoreCase))
        {
            urls.Add("https://ghproxy.net/" + clean);
            urls.Add("https://ghfast.top/" + clean);
            urls.Add("https://gh-proxy.com/" + clean);
        }
        return urls;
    }

    public static async Task<bool> DownloadAndApplyUpdateAsync(
        UpdateInfo info,
        Action<double, string, string>? onProgress,
        Action<string>? log,
        CancellationToken cancellationToken = default)
    {
        if (info.Package is not { } package || !UpdateChecker.IsExpectedPackage(package, info.LatestVersion) ||
            UpdateChecker.CompareVersions(info.LatestVersion, UpdateChecker.CurrentVersion) <= 0)
        {
            log?.Invoke("❌ 缺少可验证的新版更新包。");
            return false;
        }

        string? currentExe = Environment.ProcessPath;
        if (currentExe is null || !File.Exists(currentExe))
        {
            log?.Invoke("❌ 无法定位当前管理器的安装路径。");
            return false;
        }

        string stagedExe = currentExe + $".{Guid.NewGuid():N}.update";
        bool handedOff = false;
        try
        {
            string downloadPath = Path.Combine(Path.GetTempPath(), $"AntigravityZhUpdate-{Guid.NewGuid():N}");
            using var download = new FileStream(downloadPath, FileMode.CreateNew, FileAccess.ReadWrite, FileShare.None,
                65536, FileOptions.Asynchronous | FileOptions.DeleteOnClose);
            using var client = new HttpClient();
            client.DefaultRequestHeaders.UserAgent.ParseAdd($"AntigravityZhManager/{UpdateChecker.CurrentVersion}");
            if (!await DownloadPackageAsync(client, package, download, onProgress, log, cancellationToken))
            {
                log?.Invoke("❌ 无法从任何节点下载并验证更新包。");
                return false;
            }

            onProgress?.Invoke(100, "", "已验证更新包，正在准备升级...");
            await StageExecutableAsync(package, download, stagedExe, cancellationToken);
            cancellationToken.ThrowIfCancellationRequested();

            using var helper = Process.Start(CreateReplacementProcess(currentExe, stagedExe, Environment.ProcessId))
                ?? throw new IOException("无法启动更新替换进程。");
            handedOff = true;
            log?.Invoke("更新已准备就绪，管理器退出后将替换并重新启动。");
            return true;
        }
        catch (OperationCanceledException) when (cancellationToken.IsCancellationRequested)
        {
            log?.Invoke("已取消更新。");
            return false;
        }
        catch (Exception ex)
        {
            log?.Invoke($"❌ 准备更新失败：{ex.Message}");
            return false;
        }
        finally
        {
            if (!handedOff)
            {
                try { File.Delete(stagedExe); }
                catch (Exception ex) when (ex is IOException or UnauthorizedAccessException)
                {
                    log?.Invoke($"⚠️ 无法清理临时文件：{ex.Message}");
                }
            }
        }
    }

    internal static async Task<bool> DownloadPackageAsync(HttpClient client, UpdatePackage package, Stream destination,
        Action<double, string, string>? onProgress, Action<string>? log, CancellationToken cancellationToken)
    {
        var buffer = new byte[65536];
        foreach (string url in BuildCandidateUrls(package.Url))
        {
            cancellationToken.ThrowIfCancellationRequested();
            string host = new Uri(url).Host;
            using var attempt = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
            attempt.CancelAfter(TimeSpan.FromMinutes(5));
            try
            {
                destination.SetLength(0);
                destination.Position = 0;
                log?.Invoke($"🌐 正在从 [{host}] 下载更新...");
                onProgress?.Invoke(0, "", $"正在连接 [{host}]...");
                using var response = await client.GetAsync(url, HttpCompletionOption.ResponseHeadersRead, attempt.Token);
                response.EnsureSuccessStatusCode();
                if (response.Content.Headers.ContentLength is long size && size != package.Size)
                    throw new InvalidDataException($"下载长度不符（{size} / {package.Size} 字节）。");

                using var source = await response.Content.ReadAsStreamAsync(attempt.Token);
                using var hash = IncrementalHash.CreateHash(HashAlgorithmName.SHA256);
                long totalRead = 0, previousBytes = 0, previousTime = 0;
                var watch = Stopwatch.StartNew();
                int read;
                while ((read = await source.ReadAsync(buffer.AsMemory(), attempt.Token)) != 0)
                {
                    totalRead += read;
                    if (totalRead > package.Size) throw new InvalidDataException("下载长度超出发布资产大小。");
                    hash.AppendData(buffer, 0, read);
                    await destination.WriteAsync(buffer.AsMemory(0, read), attempt.Token);
                    long elapsed = watch.ElapsedMilliseconds;
                    if (elapsed - previousTime < 300) continue;
                    double percent = totalRead * 100.0 / package.Size;
                    double speed = (totalRead - previousBytes) * 1000.0 / (elapsed - previousTime);
                    onProgress?.Invoke(percent, $"{FormatSize(speed)}/s", $"{percent:F1}% ({FormatSize(totalRead)} / {FormatSize(package.Size)})");
                    previousBytes = totalRead;
                    previousTime = elapsed;
                }

                if (totalRead != package.Size) throw new InvalidDataException("下载不完整。");
                if (!Convert.ToHexString(hash.GetHashAndReset()).Equals(package.Sha256, StringComparison.OrdinalIgnoreCase))
                    throw new InvalidDataException("SHA-256 与发布资产不符。");

                await destination.FlushAsync(attempt.Token);
                destination.Position = 0;
                return true;
            }
            catch (Exception ex) when (!cancellationToken.IsCancellationRequested &&
                ex is HttpRequestException or IOException or InvalidDataException or OperationCanceledException)
            {
                log?.Invoke($"⚠️ [{host}] 更新包下载或验证失败：{ex.Message}");
            }
        }
        destination.SetLength(0);
        return false;
    }

    private static async Task StageExecutableAsync(UpdatePackage package, Stream download, string stagedExe,
        CancellationToken cancellationToken)
    {
        using var staged = new FileStream(stagedExe, FileMode.CreateNew, FileAccess.Write, FileShare.None, 65536, true);
        if (package.FileName.EndsWith(".exe", StringComparison.OrdinalIgnoreCase))
        {
            await download.CopyToAsync(staged, cancellationToken);
            return;
        }

        using var archive = new ZipArchive(download, ZipArchiveMode.Read, leaveOpen: true);
        var executables = archive.Entries.Where(entry => entry.Name.EndsWith(".exe", StringComparison.OrdinalIgnoreCase)).ToArray();
        if (executables.Length != 1 || executables[0].Name is not (UpdateChecker.ExeAssetName or
            "Antigravity汉化管理器.exe" or "Antigravity 汉化管理器.exe"))
            throw new InvalidDataException("更新包必须包含唯一的管理器 EXE。");

        using var executable = executables[0].Open();
        await executable.CopyToAsync(staged, cancellationToken);
    }

    internal static ProcessStartInfo CreateReplacementProcess(string currentExe, string stagedExe, int parentId)
    {
        var start = new ProcessStartInfo
        {
            FileName = Path.Combine(Environment.SystemDirectory, @"WindowsPowerShell\v1.0\powershell.exe"),
            UseShellExecute = false,
            CreateNoWindow = true
        };
        foreach (string argument in new[] { "-NoProfile", "-NonInteractive", "-EncodedCommand",
                     Convert.ToBase64String(Encoding.Unicode.GetBytes(ReplacementScript)) })
            start.ArgumentList.Add(argument);

        start.Environment["ANTIGRAVITY_ZH_UPDATE_PID"] = parentId.ToString(System.Globalization.CultureInfo.InvariantCulture);
        start.Environment["ANTIGRAVITY_ZH_UPDATE_CURRENT"] = currentExe;
        start.Environment["ANTIGRAVITY_ZH_UPDATE_STAGED"] = stagedExe;
        start.Environment.Remove(FailureEnvironmentVariable);
        return start;
    }

    private const string ReplacementScript = """
        $ErrorActionPreference = 'Stop'
        $ProgressPreference = 'SilentlyContinue'
        $parentId = [int]$env:ANTIGRAVITY_ZH_UPDATE_PID
        $current = $env:ANTIGRAVITY_ZH_UPDATE_CURRENT
        $staged = $env:ANTIGRAVITY_ZH_UPDATE_STAGED
        $env:ANTIGRAVITY_ZH_UPDATE_PID = $null
        $env:ANTIGRAVITY_ZH_UPDATE_CURRENT = $null
        $env:ANTIGRAVITY_ZH_UPDATE_STAGED = $null
        $backup = $staged + '.previous'
        $parentExited = $false
        function Start-ManagerExecutable {
            $startInfo = [Diagnostics.ProcessStartInfo]::new()
            $startInfo.FileName = $current
            $startInfo.WorkingDirectory = [IO.Path]::GetDirectoryName($current)
            $startInfo.UseShellExecute = $false
            $startInfo.CreateNoWindow = $true
            return [Diagnostics.Process]::Start($startInfo)
        }
        try {
            $parent = Get-Process -Id $parentId -ErrorAction SilentlyContinue
            if ($null -ne $parent -and -not $parent.WaitForExit(30000)) {
                throw 'The current manager did not exit within 30 seconds.'
            }
            $parentExited = $true

            for ($attempt = 0; ; $attempt++) {
                try {
                    [IO.File]::Replace($staged, $current, $backup)
                    break
                } catch {
                    if ($attempt -ge 9 -or [IO.File]::Exists($backup) -or -not [IO.File]::Exists($staged)) { throw }
                    Start-Sleep -Milliseconds 250
                }
            }
            $next = Start-ManagerExecutable
            if ($next.WaitForExit(1500) -and $next.ExitCode -ne 0) {
                throw "The new manager exited with code $($next.ExitCode)."
            }
            try { [IO.File]::Delete($backup) } catch {}
        } catch {
            $failure = $_.Exception.Message
            try {
                if ([IO.File]::Exists($backup)) {
                    if ([IO.File]::Exists($current)) {
                        $failed = $staged + '.failed'
                        [IO.File]::Replace($backup, $current, $failed)
                        try { [IO.File]::Delete($failed) } catch {}
                    }
                    else { [IO.File]::Move($backup, $current) }
                }
                if ($parentExited) {
                    $env:ANTIGRAVITY_ZH_UPDATE_ERROR = $failure
                    Start-ManagerExecutable | Out-Null
                }
            } catch {
                $failure += " Recovery failed: $($_.Exception.Message). Backup: $backup"
            }
            try { [IO.File]::AppendAllText($current + '.update.log', "$(Get-Date -Format o) $failure`r`n") } catch {}
            [Console]::Error.WriteLine($failure)
            exit 1
        } finally {
            try { [IO.File]::Delete($staged) } catch {}
        }
        """;

    private static string FormatSize(double bytes) => bytes switch
    {
        < 1024 => $"{bytes:F0} B",
        < 1024 * 1024 => $"{bytes / 1024:F1} KB",
        _ => $"{bytes / 1024 / 1024:F1} MB"
    };
}
