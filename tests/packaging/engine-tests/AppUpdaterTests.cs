using System.Diagnostics;
using System.Net;
using System.Security.Cryptography;
using System.Text.Json;
using AntigravityZhManager.Services;

internal static class AppUpdaterTests
{
    public static async Task<int> RunAsync()
    {
        const string version = "1.6.0";
        const string zipName = "Antigravity-ZH-1.6.0-Windows-x64.zip";
        const string baseUrl = UpdateChecker.ProjectReleasesUrl + "/download/v1.6.0/";
        byte[] expected = [1, 2, 3, 4];
        string digest = Convert.ToHexString(SHA256.HashData(expected)).ToLowerInvariant();
        var package = new UpdatePackage(baseUrl + zipName, zipName, expected.Length, digest);
        int failures = 0;

        void Check(string label, bool passed, string detail = "")
        {
            Console.WriteLine($"[{(passed ? "PASS" : "FAIL")}] 自更新：{label}{(detail.Length == 0 ? "" : " - " + detail)}");
            if (!passed) failures++;
        }

        var githubRelease = JsonSerializer.SerializeToElement(new
        {
            tag_name = "v" + version,
            assets = new[]
            {
                new { name = UpdateChecker.ExeAssetName, browser_download_url = baseUrl + UpdateChecker.ExeAssetName,
                    size = expected.Length, digest = "" },
                new { name = zipName, browser_download_url = package.Url, size = expected.Length, digest = "sha256:" + digest }
            }
        });
        Check("GitHub 只选有可信摘要的已知资产", UpdateChecker.ParseGitHubRelease(githubRelease, "1.5.0")?.Package == package);
        Check("当前版本不提供更新资产", UpdateChecker.ParseGitHubRelease(githubRelease, version) is { HasUpdate: false, Package: null });
        Check("新版本缺少摘要时只允许手动下载", UpdateChecker.ParseGitHubRelease(
            JsonSerializer.SerializeToElement(new { tag_name = "v1.7.0" }), version) is { HasUpdate: true, Package: null });
        Check("备用元数据必须提供同名资产和 SHA-256", UpdateChecker.ParseReleaseManifest(
            JsonSerializer.SerializeToElement(new { version, platform = "win-x64", zip = zipName, zipSha256 = digest, zipBytes = expected.Length }),
            "1.5.0")?.Package == package);

        var requests = new List<string>();
        using (var client = new HttpClient(new DownloadFixture(url =>
        {
            requests.Add(url.Host);
            return url.Host == "github.com" ? [4, 3, 2, 1] : expected;
        })))
        using (var target = new MemoryStream())
        {
            bool result = await AppUpdater.DownloadPackageAsync(client, package, target, null, null, CancellationToken.None);
            Check("直连优先，摘要错误后尝试镜像且仅返回已验证内容",
                result && requests.SequenceEqual(new[] { "github.com", "ghproxy.net" }) &&
                target.Position == 0 && target.ToArray().SequenceEqual(expected));
        }

        foreach (byte[] bad in new byte[][] { [4, 3, 2, 1], [1, 2], [1, 2, 3, 4, 5] })
        {
            using var client = new HttpClient(new DownloadFixture(_ => bad));
            using var target = new MemoryStream();
            bool result = await AppUpdater.DownloadPackageAsync(client, package, target, null, null, CancellationToken.None);
            Check($"拒绝错误摘要或长度（{bad.Length} 字节）", !result && target.Length == 0);
        }

        string directory = Path.Combine(Path.GetTempPath(), $"Antigravity 更新测试 ' [] {Guid.NewGuid():N}");
        Directory.CreateDirectory(directory);
        try
        {
            string executable = Environment.ProcessPath!;
            foreach (string extension in new[] { ".dll", ".deps.json", ".runtimeconfig.json" })
            {
                string supportingFile = "BaselineManifestTests" + extension;
                File.Copy(Path.Combine(AppContext.BaseDirectory, supportingFile), Path.Combine(directory, supportingFile));
            }
            string current = Path.Combine(directory, "管理器 ' [].exe");
            string staged = current + ".update";
            string marker = Path.Combine(directory, "launched.txt");
            byte[] previous = File.ReadAllBytes(executable);
            byte[] next = [.. previous, 0x5a];

            File.WriteAllBytes(current, previous);
            File.WriteAllBytes(staged, next);
            var success = await Replace();
            bool installed = success.ExitCode == 0 &&
                File.ReadAllBytes(current).SequenceEqual(next) && ReadMarker() == "new" &&
                !File.Exists(staged) && !File.Exists(staged + ".previous");
            Check("成功替换并实际启动新版 EXE", installed, installed ? "" : success.Error);

            File.WriteAllBytes(current, previous);
            var missing = await Replace();
            Check("替换失败后保留并重启旧版", missing.ExitCode == 1 &&
                File.ReadAllBytes(current).SequenceEqual(previous) && ReadMarker() == "restored",
                ReadMarker() == "restored" ? "" : missing.Error);

            File.WriteAllText(staged, "not an executable");
            var badExe = await Replace();
            Check("新版启动失败后回滚并实际启动旧版", badExe.ExitCode == 1 &&
                File.ReadAllBytes(current).SequenceEqual(previous) && ReadMarker() == "restored" &&
                !File.Exists(staged) && !File.Exists(staged + ".previous"),
                ReadMarker() == "restored" ? "" : badExe.Error);

            string ReadMarker() => File.Exists(marker) ? File.ReadAllText(marker) : "";

            async Task<(int ExitCode, string Error)> Replace()
            {
                File.Delete(marker);
                var start = AppUpdater.CreateReplacementProcess(current, staged, int.MaxValue);
                start.RedirectStandardError = true;
                start.Environment["ANTIGRAVITY_ZH_UPDATE_TEST_MARKER"] = marker;
                using var process = Process.Start(start) ?? throw new IOException("无法启动替换测试进程。");
                var error = process.StandardError.ReadToEndAsync();
                using var timeout = new CancellationTokenSource(TimeSpan.FromSeconds(40));
                await process.WaitForExitAsync(timeout.Token);
                for (int retry = 0; retry < 100 && !File.Exists(marker); retry++) await Task.Delay(50);
                return (process.ExitCode, await error.WaitAsync(timeout.Token));
            }
        }
        finally
        {
            Directory.Delete(directory, recursive: true);
        }
        return failures;
    }

    private sealed class DownloadFixture(Func<Uri, byte[]> content) : HttpMessageHandler
    {
        protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken) =>
            Task.FromResult(new HttpResponseMessage(HttpStatusCode.OK) { Content = new ByteArrayContent(content(request.RequestUri!)) });
    }
}
