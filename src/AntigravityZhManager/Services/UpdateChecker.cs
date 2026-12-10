using System;
using System.Net.Http;
using System.Text.Json;
using System.Text.RegularExpressions;
using System.Threading.Tasks;

namespace AntigravityZhManager.Services;

public class UpdateInfo
{
    public bool HasUpdate { get; set; }
    public string LatestVersion { get; set; } = UpdateChecker.CurrentVersion;
    public string ReleaseUrl { get; set; } = UpdateChecker.ProjectReleasesUrl;
    public string Message { get; set; } = string.Empty;
    public UpdatePackage? Package { get; set; }
}

public sealed record UpdatePackage(string Url, string FileName, long Size, string Sha256);

public static class UpdateChecker
{
    public static string CurrentVersion { get; } = typeof(UpdateChecker).Assembly.GetName().Version!.ToString(3);
    public const string ProjectReleasesUrl = "https://github.com/iMankoppai/Antigravity-ZH-Patch/releases";
    internal const string ExeAssetName = "AntigravityZhManager.exe";
    private const string GitHubApiUrl = "https://api.github.com/repos/iMankoppai/Antigravity-ZH-Patch/releases/latest";
    private const string MetadataUrl = "https://raw.githubusercontent.com/iMankoppai/Antigravity-ZH-Patch/main/dist/release-metadata.json";

    public static async Task<UpdateInfo> CheckUpdateAsync(Action<string>? log = null)
    {
        log?.Invoke("🌐 正在检查更新...");
        using var client = new HttpClient { Timeout = TimeSpan.FromSeconds(6) };
        client.DefaultRequestHeaders.UserAgent.ParseAdd($"AntigravityZhManager/{CurrentVersion}");

        var info = await FetchAsync(GitHubApiUrl, ParseGitHubRelease);
        if (info is null || (info.HasUpdate && info.Package is null))
        {
            var manifest = await FetchAsync(MetadataUrl, ParseReleaseManifest);
            if (info is null)
                info = manifest;
            else if (manifest?.LatestVersion == info.LatestVersion)
                info.Package = manifest.Package;
        }

        if (info is null)
        {
            const string error = "检查更新失败。请检查网络，或前往 GitHub Releases 页面查看。";
            log?.Invoke($"⚠️ {error}");
            return new UpdateInfo { Message = error };
        }

        if (info.HasUpdate)
        {
            log?.Invoke($"🎉 发现新版本：v{info.LatestVersion}！");
            if (info.Package is null) log?.Invoke("⚠️ 缺少可验证的更新资产，请在 GitHub Releases 手动下载。");
        }
        else
        {
            var knownVersions = BaselineManifest.KnownVersions();
            string support = knownVersions.Count > 0 ? $"已适配 Antigravity {knownVersions[^1]}。" : "";
            info.Message = $"当前版本 (v{CurrentVersion}) 已是最新版！{support}";
            log?.Invoke($"✅ {info.Message}");
        }
        return info;

        async Task<UpdateInfo?> FetchAsync(string url, Func<JsonElement, string, UpdateInfo?> parse)
        {
            try
            {
                using var document = JsonDocument.Parse(await client.GetStringAsync(url));
                return parse(document.RootElement, CurrentVersion);
            }
            catch (Exception ex) when (ex is HttpRequestException or OperationCanceledException or JsonException)
            {
                log?.Invoke($"⚠️ 无法读取 {new Uri(url).Host} 的发布信息：{ex.Message}");
                return null;
            }
        }
    }

    internal static UpdateInfo? ParseGitHubRelease(JsonElement root, string currentVersion)
    {
        if (!TryReadVersion(GetString(root, "tag_name"), out var version)) return null;
        var info = CreateInfo(version, currentVersion, GetString(root, "name"), GetString(root, "body"));
        if (!info.HasUpdate || !root.TryGetProperty("assets", out var assets) || assets.ValueKind != JsonValueKind.Array)
            return info;

        string zipName = ZipAssetName(version);
        foreach (var asset in assets.EnumerateArray())
        {
            string name = GetString(asset, "name");
            if (name != ExeAssetName && name != zipName) continue;

            string digest = GetString(asset, "digest");
            string expectedUrl = AssetUrl(version, name);
            if (!digest.StartsWith("sha256:", StringComparison.OrdinalIgnoreCase) ||
                !IsSha256(digest[7..]) ||
                GetString(asset, "browser_download_url") != expectedUrl) continue;

            long size = GetSize(asset, "size");
            if (size <= 0) continue;
            info.Package = new UpdatePackage(expectedUrl, name, size, digest[7..]);
            if (name == ExeAssetName) break;
        }
        return info;
    }

    internal static UpdateInfo? ParseReleaseManifest(JsonElement root, string currentVersion)
    {
        if (!TryReadVersion(GetString(root, "version"), out var version) ||
            GetString(root, "platform") != "win-x64") return null;

        var info = CreateInfo(version, currentVersion, "", "详情请查看 GitHub Release 发布页面。");
        string zipName = ZipAssetName(version);
        string digest = GetString(root, "zipSha256");
        long size = GetSize(root, "zipBytes");
        if (info.HasUpdate && GetString(root, "zip") == zipName && IsSha256(digest) && size > 0)
            info.Package = new UpdatePackage(AssetUrl(version, zipName), zipName, size, digest);
        return info;
    }

    private static UpdateInfo CreateInfo(string version, string currentVersion, string title, string body)
    {
        string preview = body.Length > 250 ? body[..250] + "..." : body;
        return new UpdateInfo
        {
            HasUpdate = CompareVersions(version, currentVersion) > 0,
            LatestVersion = version,
            ReleaseUrl = $"{ProjectReleasesUrl}/tag/v{version}",
            Message = $"🎉 发现新版本：v{version}（当前版本 v{currentVersion}）\n\n" +
                      (!string.IsNullOrWhiteSpace(title) ? $"【标题】{title}\n\n" : "") + preview
        };
    }

    internal static bool IsSha256(string digest) => Regex.IsMatch(digest, "\\A[0-9a-fA-F]{64}\\z");

    internal static bool IsExpectedPackage(UpdatePackage package, string releaseVersion) =>
        TryReadVersion(releaseVersion, out var version) &&
        (package.FileName == ExeAssetName || package.FileName == ZipAssetName(version)) &&
        package.Url == AssetUrl(version, package.FileName) && package.Size > 0 && IsSha256(package.Sha256);

    private static string ZipAssetName(string version) => $"Antigravity-ZH-{version}-Windows-x64.zip";
    private static string AssetUrl(string version, string fileName) => $"{ProjectReleasesUrl}/download/v{version}/{fileName}";

    private static bool TryReadVersion(string tag, out string version)
    {
        version = tag.Trim().TrimStart('v', 'V');
        return Version.TryParse(version, out var parsed) && parsed.Build >= 0 && parsed.Revision < 0 &&
               parsed.ToString(3) == version;
    }

    private static string GetString(JsonElement node, string key) =>
        node.ValueKind == JsonValueKind.Object && node.TryGetProperty(key, out var value) && value.ValueKind == JsonValueKind.String
            ? value.GetString()! : "";

    private static long GetSize(JsonElement node, string key) =>
        node.ValueKind == JsonValueKind.Object && node.TryGetProperty(key, out var value) &&
        value.ValueKind == JsonValueKind.Number && value.TryGetInt64(out long size) ? size : 0;

    public static int CompareVersions(string vA, string vB)
    {
        if (string.IsNullOrWhiteSpace(vA) && string.IsNullOrWhiteSpace(vB)) return 0;
        if (string.IsNullOrWhiteSpace(vA)) return -1;
        if (string.IsNullOrWhiteSpace(vB)) return 1;

        string cleanA = Regex.Match(vA, @"\d+(\.\d+)+").Value;
        string cleanB = Regex.Match(vB, @"\d+(\.\d+)+").Value;
        return Version.TryParse(cleanA, out var verA) && Version.TryParse(cleanB, out var verB)
            ? verA.CompareTo(verB)
            : string.Compare(vA, vB, StringComparison.OrdinalIgnoreCase);
    }
}
