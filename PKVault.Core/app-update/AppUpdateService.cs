using System.Diagnostics;
using System.Globalization;
using System.Net.Http.Headers;
using System.Security.Cryptography;
using System.Text.Json;
using Serilog;

namespace PKVault.Core.AppUpdate;

/// <summary>
/// Updates of the PokéHome fork from its GitHub releases (Windows desktop app only).
/// Install = download PKVault-&lt;version&gt;-x64.exe next to the running exe, check size and sha256,
/// rename the running exe to .old (Windows allows it), put the new one in its place, start it and quit.
/// The .old file is deleted at the next start.
/// </summary>
public sealed class AppUpdateService
{
    public const string Repository = "JohannFritzke/PKVault";
    public const string ReleaseUrl = $"https://github.com/{Repository}/releases/latest";
    private const string LatestApiUrl = $"https://api.github.com/repos/{Repository}/releases/latest";
    private static readonly TimeSpan CheckInterval = TimeSpan.FromHours(1);

    private readonly HttpClient http;
    private readonly TimeProvider timeProvider;
    private readonly Lock gate = new();

    private DateTimeOffset lastCheckAt = DateTimeOffset.MinValue;
    private Release? latest;
    private AppUpdateState state = AppUpdateState.IDLE;
    private int progress;
    private AppUpdateError? error;
    private string? errorDetail;

    public string CurrentVersion { get; init; } = SettingsService.GetBuildInfo().Version;

    /// <summary>The running exe. Null when it cannot update itself (not the Windows desktop app).</summary>
    public string? ExePath { get; init; } = GetDefaultExePath();

    /// <summary>True when there are no unsaved actions.</summary>
    public Func<bool> CanLeave { get; init; } = () => true;

    /// <summary>Starts the new exe once this process is gone, then quits. Overridable for tests.</summary>
    public Action<string> Restart { get; init; } = DefaultRestart;

    public record Release(string Version, DateTime? PublishedAt, string? AssetUrl, long AssetSize, string? AssetSha256);

    public AppUpdateService(HttpClient http, TimeProvider timeProvider)
    {
        this.http = http;
        this.timeProvider = timeProvider;
    }

    /// <summary>Deletes the exe replaced by the last update.</summary>
    public void CleanupOldExe()
    {
        if (ExePath == null)
            return;
        try
        {
            var old = ExePath + ".old";
            if (File.Exists(old))
                File.Delete(old);
        }
        catch (Exception ex)
        {
            Log.Debug(ex, "App update: could not delete the old exe yet");
        }
    }

    public async Task<AppUpdateStatusDTO> GetStatus(bool force, CancellationToken ct)
    {
        bool check;
        lock (gate)
        {
            var now = timeProvider.GetUtcNow();
            check = force || now - lastCheckAt >= CheckInterval;
            if (check)
                lastCheckAt = now;
        }

        if (check)
        {
            try
            {
                var release = await FetchLatest(ct);
                lock (gate)
                    latest = release;
            }
            catch (Exception ex)
            {
                // offline or GitHub limit: try again at the next check
                Log.Debug(ex, "App update: check failed");
            }
        }

        return BuildStatus();
    }

    private AppUpdateStatusDTO BuildStatus()
    {
        lock (gate)
        {
            var available = latest != null && IsNewer(latest.Version, CurrentVersion);
            return new(
                CurrentVersion: CurrentVersion,
                LatestVersion: latest?.Version,
                PublishedAt: latest?.PublishedAt,
                Available: available,
                CanInstall: available && ExePath != null && latest?.AssetUrl != null,
                ReleaseUrl: ReleaseUrl,
                State: state,
                Progress: progress,
                Error: error,
                ErrorDetail: errorDetail
            );
        }
    }

    /// <summary>Starts the download and install in the background; follow it with <see cref="GetStatus"/>.</summary>
    public AppUpdateStatusDTO Install()
    {
        Release release;
        lock (gate)
        {
            if (state is AppUpdateState.DOWNLOADING or AppUpdateState.RESTARTING)
                return BuildStatus();

            if (ExePath == null)
                return Fail(AppUpdateError.NOT_SUPPORTED, null);
            if (latest == null || !IsNewer(latest.Version, CurrentVersion) || latest.AssetUrl == null)
                return Fail(AppUpdateError.NO_UPDATE, null);
            if (!CanLeave())
                return Fail(AppUpdateError.PENDING_ACTIONS, null);

            release = latest;
            state = AppUpdateState.DOWNLOADING;
            progress = 0;
            error = null;
            errorDetail = null;
        }

        _ = Task.Run(() => DownloadAndSwap(release));
        return BuildStatus();

        AppUpdateStatusDTO Fail(AppUpdateError reason, string? detail)
        {
            state = AppUpdateState.ERROR;
            error = reason;
            errorDetail = detail;
            return BuildStatus();
        }
    }

    public async Task DownloadAndSwap(Release release)
    {
        var exe = ExePath!;
        var downloaded = exe + ".download";
        try
        {
            using var cts = new CancellationTokenSource(TimeSpan.FromMinutes(15));
            using (var response = await http.GetAsync(release.AssetUrl, HttpCompletionOption.ResponseHeadersRead, cts.Token))
            {
                response.EnsureSuccessStatusCode();
                var total = response.Content.Headers.ContentLength ?? release.AssetSize;

                await using var input = await response.Content.ReadAsStreamAsync(cts.Token);
                await using var output = File.Create(downloaded);
                var buffer = new byte[ 81920 ];
                long done = 0;
                int read;
                while ((read = await input.ReadAsync(buffer, cts.Token)) > 0)
                {
                    await output.WriteAsync(buffer.AsMemory(0, read), cts.Token);
                    done += read;
                    if (total > 0)
                        lock (gate)
                            progress = (int)Math.Min(99, done * 100 / total);
                }
            }

            var info = new FileInfo(downloaded);
            if (release.AssetSize > 0 && info.Length != release.AssetSize)
                throw new AppUpdateException(AppUpdateError.INVALID_FILE, $"size {info.Length}, expected {release.AssetSize}");
            if (release.AssetSha256 != null)
            {
                await using var file = File.OpenRead(downloaded);
                var sha = Convert.ToHexStringLower(await SHA256.HashDataAsync(file));
                if (sha != release.AssetSha256)
                    throw new AppUpdateException(AppUpdateError.INVALID_FILE, "sha256 does not match");
            }
        }
        catch (Exception ex)
        {
            TryDelete(downloaded);
            SetError(ex is AppUpdateException up ? up.Error : AppUpdateError.DOWNLOAD, ex.Message);
            Log.Warning(ex, "App update: download failed");
            return;
        }

        try
        {
            var old = exe + ".old";
            TryDelete(old);
            File.Move(exe, old);
            try
            {
                File.Move(downloaded, exe);
            }
            catch
            {
                // put the running exe back
                File.Move(old, exe);
                throw;
            }
        }
        catch (Exception ex)
        {
            TryDelete(downloaded);
            SetError(AppUpdateError.INSTALL, ex.Message);
            Log.Error(ex, "App update: could not replace the exe");
            return;
        }

        lock (gate)
        {
            state = AppUpdateState.RESTARTING;
            progress = 100;
        }
        Log.Information($"App update: {CurrentVersion} -> {release.Version}, restarting");

        // the app gets the RESTARTING status before it closes
        await Task.Delay(TimeSpan.FromMilliseconds(1500), timeProvider);
        Restart(exe);
    }

    private void SetError(AppUpdateError reason, string? detail)
    {
        lock (gate)
        {
            state = AppUpdateState.ERROR;
            error = reason;
            errorDetail = detail;
            progress = 0;
        }
    }

    private async Task<Release> FetchLatest(CancellationToken ct)
    {
        using var request = new HttpRequestMessage(HttpMethod.Get, LatestApiUrl);
        request.Headers.UserAgent.Add(new ProductInfoHeaderValue("PKVault-fork", CurrentVersion));
        request.Headers.Accept.Add(new MediaTypeWithQualityHeaderValue("application/vnd.github+json"));

        using var cts = CancellationTokenSource.CreateLinkedTokenSource(ct);
        cts.CancelAfter(TimeSpan.FromSeconds(15));
        using var response = await http.SendAsync(request, cts.Token);
        response.EnsureSuccessStatusCode();
        using var doc = JsonDocument.Parse(await response.Content.ReadAsStringAsync(cts.Token));
        return ParseRelease(doc.RootElement);
    }

    /// <summary>GitHub "latest release" JSON: tag v3.0.1, asset PKVault-3.0.1-x64.exe (digest "sha256:...").</summary>
    public static Release ParseRelease(JsonElement root)
    {
        static string? Str(JsonElement el, string name) =>
            el.TryGetProperty(name, out var v) && v.ValueKind == JsonValueKind.String ? v.GetString() : null;

        var version = (Str(root, "tag_name") ?? Str(root, "name") ?? "").TrimStart('v', 'V');
        DateTime? published = DateTime.TryParse(Str(root, "published_at"), CultureInfo.InvariantCulture,
            DateTimeStyles.AdjustToUniversal | DateTimeStyles.AssumeUniversal, out var date) ? date : null;

        string? url = null, sha = null;
        long size = 0;
        if (root.TryGetProperty("assets", out var assets) && assets.ValueKind == JsonValueKind.Array)
        {
            foreach (var asset in assets.EnumerateArray())
            {
                if (!string.Equals(Str(asset, "name"), $"PKVault-{version}-x64.exe", StringComparison.OrdinalIgnoreCase))
                    continue;
                url = Str(asset, "browser_download_url");
                size = asset.TryGetProperty("size", out var s) && s.TryGetInt64(out var n) ? n : 0;
                var digest = Str(asset, "digest");
                sha = digest != null && digest.StartsWith("sha256:") ? digest["sha256:".Length..].ToLowerInvariant() : null;
            }
        }
        return new(version, published, url, size, sha);
    }

    /// <summary>"3.0.10" > "3.0.9".</summary>
    public static bool IsNewer(string candidate, string current)
    {
        static int[] Parts(string v) => [ .. v.Split('.').Select(p => int.TryParse(p, out var n) ? n : 0) ];
        var a = Parts(candidate);
        var b = Parts(current);
        for (var i = 0; i < Math.Max(a.Length, b.Length); i++)
        {
            var x = i < a.Length ? a[ i ] : 0;
            var y = i < b.Length ? b[ i ] : 0;
            if (x != y)
                return x > y;
        }
        return false;
    }

    private static string? GetDefaultExePath()
    {
        // only the Windows desktop app (single PKVault.exe), never the dev/backend host
        if (SettingsService.RuntimeSystem != RuntimeSystem.WINDOWS)
            return null;
        var path = Environment.ProcessPath;
        return path != null && string.Equals(Path.GetFileName(path), "PKVault.exe", StringComparison.OrdinalIgnoreCase)
            ? path
            : null;
    }

    private static void DefaultRestart(string exe)
    {
        // waits for this process to end (the exe and its local server are free), then opens the new version
        var script = $"Wait-Process -Id {Environment.ProcessId} -Timeout 30 -ErrorAction SilentlyContinue; Start-Process -FilePath '{exe.Replace("'", "''")}'";
        Process.Start(new ProcessStartInfo
        {
            FileName = "powershell.exe",
            ArgumentList = { "-NoProfile", "-NonInteractive", "-WindowStyle", "Hidden", "-Command", script },
            CreateNoWindow = true,
            UseShellExecute = false,
        });
        Environment.Exit(0);
    }

    private static void TryDelete(string path)
    {
        try
        {
            if (File.Exists(path))
                File.Delete(path);
        }
        catch (Exception ex)
        {
            Log.Debug(ex, $"App update: could not delete {path}");
        }
    }

    private sealed class AppUpdateException(AppUpdateError error, string message) : Exception(message)
    {
        public AppUpdateError Error { get; } = error;
    }
}
