using System.Net;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using PKVault.Core;
using PKVault.Core.AppUpdate;

public class AppUpdateTests : IDisposable
{
    private readonly string dir = Path.Combine(Path.GetTempPath(), "pkvault-update-tests-" + Guid.NewGuid().ToString("N"));

    public AppUpdateTests()
    {
        Program.Initialize();
        Directory.CreateDirectory(dir);
    }

    public void Dispose()
    {
        try { Directory.Delete(dir, true); } catch { }
    }

    private static readonly byte[] NewExe = Encoding.UTF8.GetBytes("new exe content");

    /// <summary>GitHub API + asset download.</summary>
    private sealed class FakeGitHub(string version, byte[] exe, string? digest) : HttpMessageHandler
    {
        public List<string> Requests { get; } = [];
        public bool Offline { get; set; }

        protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken ct)
        {
            Requests.Add(request.RequestUri!.AbsoluteUri);
            if (Offline)
                throw new HttpRequestException("offline");

            if (request.RequestUri!.AbsoluteUri == "https://api.github.com/repos/JohannFritzke/PKVault/releases/latest")
            {
                var json = $$"""
                {"tag_name":"v{{version}}","published_at":"2026-11-30T10:00:00Z","assets":[
                  {"name":"PKVault-{{version}}-x64.exe","size":{{NewExe.Length}},"browser_download_url":"https://dl.test/PKVault-{{version}}-x64.exe"{{(digest == null ? "" : $",\"digest\":\"{digest}\"")}}},
                  {"name":"other.zip","size":1,"browser_download_url":"https://dl.test/other.zip"}]}
                """;
                return Task.FromResult(new HttpResponseMessage(HttpStatusCode.OK) { Content = new StringContent(json, Encoding.UTF8, "application/json") });
            }
            if (request.RequestUri.AbsoluteUri == $"https://dl.test/PKVault-{version}-x64.exe")
                return Task.FromResult(new HttpResponseMessage(HttpStatusCode.OK) { Content = new ByteArrayContent(exe) });

            return Task.FromResult(new HttpResponseMessage(HttpStatusCode.NotFound));
        }
    }

    private static string Sha(byte[] data) => "sha256:" + Convert.ToHexStringLower(SHA256.HashData(data));

    private (AppUpdateService service, FakeGitHub github, List<string> restarts, string exe) New(
        string latest = "3.0.1", string current = "3.0.0", bool desktop = true, bool canLeave = true, byte[]? served = null, string? digest = "auto")
    {
        var exe = Path.Combine(dir, "PKVault.exe");
        File.WriteAllText(exe, "old exe content");
        var github = new FakeGitHub(latest, served ?? NewExe, digest == "auto" ? Sha(NewExe) : digest);
        var restarts = new List<string>();
        var service = new AppUpdateService(new HttpClient(github), TimeProvider.System)
        {
            CurrentVersion = current,
            ExePath = desktop ? exe : null,
            CanLeave = () => canLeave,
            Restart = restarts.Add,
        };
        return (service, github, restarts, exe);
    }

    [Theory]
    [InlineData("3.0.1", "3.0.0", true)]
    [InlineData("3.0.10", "3.0.9", true)]
    [InlineData("3.1", "3.0.5", true)]
    [InlineData("3.0.0", "3.0.0", false)]
    [InlineData("2.9.9", "3.0.0", false)]
    public void IsNewer_ComparesNumbers(string candidate, string current, bool expected)
    {
        Assert.Equal(expected, AppUpdateService.IsNewer(candidate, current));
    }

    [Fact]
    public void ParseRelease_FindsTheWindowsExe()
    {
        using var doc = JsonDocument.Parse("""
        {"tag_name":"v3.2.0","published_at":"2026-11-30T10:00:00Z","assets":[
          {"name":"PKVault-3.2.0-x64.exe","size":42,"browser_download_url":"https://x/a.exe","digest":"sha256:ABCD"}]}
        """);

        var release = AppUpdateService.ParseRelease(doc.RootElement);

        Assert.Equal("3.2.0", release.Version);
        Assert.Equal("https://x/a.exe", release.AssetUrl);
        Assert.Equal(42, release.AssetSize);
        Assert.Equal("abcd", release.AssetSha256);
        Assert.Equal(new DateTime(2026, 11, 30, 10, 0, 0, DateTimeKind.Utc), release.PublishedAt);
    }

    [Fact]
    public async Task Status_NewerRelease_Available()
    {
        var (service, github, _, _) = New();

        var status = await service.GetStatus(false, TestContext.Current.CancellationToken);

        Assert.True(status.Available);
        Assert.True(status.CanInstall);
        Assert.Equal("3.0.1", status.LatestVersion);
        Assert.Equal("https://github.com/JohannFritzke/PKVault/releases/latest", status.ReleaseUrl);

        // checked at most every hour
        await service.GetStatus(false, TestContext.Current.CancellationToken);
        Assert.Single(github.Requests);
        await service.GetStatus(true, TestContext.Current.CancellationToken);
        Assert.Equal(2, github.Requests.Count);
    }

    [Fact]
    public async Task Status_SameVersion_NotAvailable()
    {
        var (service, _, _, _) = New(latest: "3.0.0");

        var status = await service.GetStatus(false, TestContext.Current.CancellationToken);

        Assert.False(status.Available);
        Assert.False(status.CanInstall);
    }

    [Fact]
    public async Task Status_Offline_NoError()
    {
        var (service, github, _, _) = New();
        github.Offline = true;

        var status = await service.GetStatus(false, TestContext.Current.CancellationToken);

        Assert.False(status.Available);
        Assert.Null(status.LatestVersion);
        Assert.Null(status.Error);
    }

    [Fact]
    public async Task Status_NotDesktop_AvailableButCannotInstall()
    {
        var (service, _, _, _) = New(desktop: false);

        var status = await service.GetStatus(false, TestContext.Current.CancellationToken);

        Assert.True(status.Available);
        Assert.False(status.CanInstall);
        Assert.Equal(AppUpdateError.NOT_SUPPORTED, service.Install().Error);
    }

    [Fact]
    public async Task Install_PendingActions_Refused()
    {
        var (service, github, restarts, exe) = New(canLeave: false);
        await service.GetStatus(false, TestContext.Current.CancellationToken);

        var status = service.Install();

        Assert.Equal(AppUpdateError.PENDING_ACTIONS, status.Error);
        Assert.Single(github.Requests);
        Assert.Empty(restarts);
        Assert.Equal("old exe content", File.ReadAllText(exe));
    }

    [Fact]
    public async Task Install_NoUpdate_Refused()
    {
        var (service, _, _, _) = New(latest: "3.0.0");
        await service.GetStatus(false, TestContext.Current.CancellationToken);

        Assert.Equal(AppUpdateError.NO_UPDATE, service.Install().Error);
    }

    private static async Task<AppUpdateStatusDTO> WaitDone(AppUpdateService service)
    {
        for (var i = 0; i < 100; i++)
        {
            var status = await service.GetStatus(false, TestContext.Current.CancellationToken);
            if (status.State is AppUpdateState.RESTARTING or AppUpdateState.ERROR)
                return status;
            await Task.Delay(50, TestContext.Current.CancellationToken);
        }
        throw new TimeoutException();
    }

    [Fact]
    public async Task Install_DownloadsSwapsAndRestarts()
    {
        var (service, _, restarts, exe) = New();
        await service.GetStatus(false, TestContext.Current.CancellationToken);

        Assert.Equal(AppUpdateState.DOWNLOADING, service.Install().State);
        var status = await WaitDone(service);

        Assert.Equal(AppUpdateState.RESTARTING, status.State);
        Assert.Equal(100, status.Progress);
        Assert.Equal(NewExe, File.ReadAllBytes(exe));
        Assert.Equal("old exe content", File.ReadAllText(exe + ".old"));
        Assert.False(File.Exists(exe + ".download"));

        for (var i = 0; i < 60 && restarts.Count == 0; i++)
            await Task.Delay(50, TestContext.Current.CancellationToken);
        Assert.Equal([ exe ], restarts);

        // next start: the old exe goes away
        service.CleanupOldExe();
        Assert.False(File.Exists(exe + ".old"));
    }

    [Fact]
    public async Task Install_WrongSha_KeepsTheRunningExe()
    {
        var (service, _, restarts, exe) = New(digest: "sha256:" + new string('0', 64));
        await service.GetStatus(false, TestContext.Current.CancellationToken);

        service.Install();
        var status = await WaitDone(service);

        Assert.Equal(AppUpdateState.ERROR, status.State);
        Assert.Equal(AppUpdateError.INVALID_FILE, status.Error);
        Assert.Equal("old exe content", File.ReadAllText(exe));
        Assert.False(File.Exists(exe + ".old"));
        Assert.False(File.Exists(exe + ".download"));
        Assert.Empty(restarts);
    }

    [Fact]
    public async Task Install_WrongSize_KeepsTheRunningExe()
    {
        // the release says NewExe.Length bytes, the download is shorter
        var (service, _, _, exe) = New(served: [ 1, 2, 3 ], digest: null);
        await service.GetStatus(false, TestContext.Current.CancellationToken);

        service.Install();
        var status = await WaitDone(service);

        Assert.Equal(AppUpdateError.INVALID_FILE, status.Error);
        Assert.Equal("old exe content", File.ReadAllText(exe));
    }
}
