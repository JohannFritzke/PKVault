using System.IO.Abstractions.TestingHelpers;
using System.Net;
using System.Text;
using Microsoft.Extensions.DependencyInjection;
using PKVault.Core.BackupProviders;
using PKVault.Core.Cloud;
using PKVault.Core.Cloud.SaveSync;

public class CloudTests
{
    private const string Server = "https://pb.test";
    private const string StorePath = "C:/app/config/cloud.json";

    /// <summary>Answers PocketBase requests from a route table and records them.</summary>
    private sealed class FakePocketBase : HttpMessageHandler
    {
        public List<(HttpMethod Method, string Url, string? Auth, string Body)> Requests { get; } = [];
        public Func<HttpRequestMessage, string, HttpResponseMessage?> Route { get; set; } = (_, _) => null;

        protected override async Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken ct)
        {
            var body = request.Content == null ? "" : await request.Content.ReadAsStringAsync(ct);
            request.Headers.TryGetValues("Authorization", out var auth);
            Requests.Add((request.Method, request.RequestUri!.ToString(), auth?.FirstOrDefault(), body));

            return Route(request, body) ?? new HttpResponseMessage(HttpStatusCode.NotFound)
            {
                Content = new StringContent("""{"message":"not found"}"""),
            };
        }

        public static HttpResponseMessage Json(string json, HttpStatusCode status = HttpStatusCode.OK) =>
            new(status) { Content = new StringContent(json, Encoding.UTF8, "application/json") };
    }

    private static string Jwt(DateTimeOffset expiresAt)
    {
        static string B64(string s) => Convert.ToBase64String(Encoding.UTF8.GetBytes(s)).TrimEnd('=').Replace('+', '-').Replace('/', '_');
        return $"{B64("""{"alg":"HS256"}""")}.{B64($$"""{"exp":{{expiresAt.ToUnixTimeSeconds()}}}""")}.sig";
    }

    private static (CloudStore store, MockFileSystem fs) NewStore()
    {
        var fs = new MockFileSystem();
        return (new CloudStore(fs, StorePath), fs);
    }

    private static CloudStore LoggedInStore(string token, string? lastBackup = null)
    {
        var (store, _) = NewStore();
        store.Update(c => c with { ServerUrl = Server, Token = token, UserId = "u1", UserName = "Ash", Provider = "google", LastBackupRecordId = lastBackup });
        return store;
    }

    [Fact]
    public void Store_RoundTrip_AndLogout_KeepsServerUrl()
    {
        var (store, fs) = NewStore();
        Assert.False(store.Get().IsLoggedIn);
        Assert.Equal(CloudStore.DefaultServerUrl, store.Get().ServerUrl);

        store.Update(c => c with { ServerUrl = Server, Token = "t", UserId = "u1", UserEmail = "a@b.c", LastBackupRecordId = "r1" });

        var reread = new CloudStore(fs, StorePath).Get();
        Assert.True(reread.IsLoggedIn);
        Assert.Equal(Server, reread.ServerUrl);
        Assert.Equal("a@b.c", reread.UserEmail);
        Assert.Equal("r1", reread.LastBackupRecordId);

        store.Update(c => c.LoggedOut());
        var after = new CloudStore(fs, StorePath).Get();
        Assert.False(after.IsLoggedIn);
        Assert.Null(after.LastBackupRecordId);
        Assert.Equal(Server, after.ServerUrl);
    }

    [Fact]
    public void Store_CorruptFile_StartsLoggedOut()
    {
        var (_, fs) = NewStore();
        fs.AddFile(StorePath, new MockFileData("{not json"));

        Assert.False(new CloudStore(fs, StorePath).Get().IsLoggedIn);
    }

    [Fact]
    public void BuildAuthUrl_AddsRedirect_AndReplacesState()
    {
        var provider = new PocketBaseOAuthProvider("google",
            "https://accounts.google.com/o/oauth2/auth?client_id=abc&state=xyz&response_type=code&redirect_uri=", "verifier");

        var url = PocketBaseClient.BuildAuthUrl(provider, PocketBaseClient.RedirectUrl(Server), "client-1");

        Assert.Equal(
            "https://accounts.google.com/o/oauth2/auth?client_id=abc&state=client-1&response_type=code&redirect_uri="
            + Uri.EscapeDataString("https://pb.test/api/oauth2-redirect"),
            url);
    }

    [Fact]
    public void GetTokenExpiration_ReadsExp_AndToleratesGarbage()
    {
        var exp = new DateTimeOffset(2026, 12, 1, 0, 0, 0, TimeSpan.Zero);

        Assert.Equal(exp, CloudAuthService.GetTokenExpiration(Jwt(exp)));
        Assert.Null(CloudAuthService.GetTokenExpiration("not-a-jwt"));
        Assert.Null(CloudAuthService.GetTokenExpiration("a.%%%.c"));
    }

    [Fact]
    public async Task Realtime_ParsesEvents()
    {
        var sse = "id:c1\nevent:PB_CONNECT\ndata:{\"clientId\":\"c1\"}\n\n: ping\n\nevent:@oauth2\ndata:{\"state\":\"c1\",\ndata:\"code\":\"abc\"}\n\n";
        using var realtime = new PocketBaseRealtime(new HttpResponseMessage(), new MemoryStream(Encoding.UTF8.GetBytes(sse)));

        var connect = await realtime.ReadEvent(CancellationToken.None);
        Assert.Equal("PB_CONNECT", connect!.Event);

        var result = await realtime.WaitForOAuthResult(CancellationToken.None);
        Assert.Equal("c1", result.State);
        Assert.Equal("abc", result.Code);
        Assert.Null(result.Error);
    }

    [Fact]
    public async Task Login_FullFlow_SavesAccount()
    {
        var handler = new FakePocketBase();
        var token = Jwt(DateTimeOffset.UtcNow.AddDays(7));
        handler.Route = (req, body) => (req.Method.Method, req.RequestUri!.AbsolutePath) switch
        {
            ("GET", "/api/collections/users/auth-methods") => FakePocketBase.Json(
                """{"oauth2":{"enabled":true,"providers":[{"name":"github","authURL":"https://github.com/login/oauth/authorize?client_id=x&state=s&redirect_uri=","codeVerifier":"v1"}]}}"""),
            ("GET", "/api/realtime") => new(HttpStatusCode.OK)
            {
                Content = new StringContent("event:PB_CONNECT\ndata:{\"clientId\":\"rc1\"}\n\nevent:@oauth2\ndata:{\"state\":\"rc1\",\"code\":\"the-code\"}\n\n"),
            },
            ("POST", "/api/realtime") when body.Contains("\"rc1\"") && body.Contains("@oauth2") => new(HttpStatusCode.NoContent),
            ("POST", "/api/collections/users/auth-with-oauth2") when body.Contains("\"the-code\"") && body.Contains("\"v1\"") => FakePocketBase.Json(
                $$$"""{"token":"{{{token}}}","record":{"id":"u9","email":"ash@test","name":""},"meta":{"name":"Ash K"}}"""),
            _ => null,
        };

        var (store, _) = NewStore();
        store.Update(c => c with { ServerUrl = Server });
        using var auth = new CloudAuthService(store, new PocketBaseClient(new HttpClient(handler)), new ServiceCollection().BuildServiceProvider(), TimeProvider.System);
        string? opened = null;
        auth.OpenBrowser = url => { opened = url; return true; };

        var start = await auth.StartLogin("github");

        Assert.True(start.BrowserOpened);
        Assert.Equal(start.AuthUrl, opened);
        Assert.Contains("state=rc1", start.AuthUrl);
        Assert.EndsWith(Uri.EscapeDataString("https://pb.test/api/oauth2-redirect"), start.AuthUrl);

        var deadline = DateTime.UtcNow.AddSeconds(5);
        while (!auth.IsLoggedIn && DateTime.UtcNow < deadline)
            await Task.Delay(10);

        var config = store.Get();
        Assert.True(config.IsLoggedIn);
        Assert.Equal("u9", config.UserId);
        Assert.Equal("Ash K", config.UserName);
        Assert.Equal("ash@test", config.UserEmail);
        Assert.Equal("github", config.Provider);

        var status = auth.GetStatus(null);
        Assert.Equal(CloudLoginState.IDLE, status.LoginState);
        Assert.True(status.LoggedIn);
    }

    [Fact]
    public async Task Login_DeniedOnProviderPage_ReportsError()
    {
        var handler = new FakePocketBase();
        handler.Route = (req, _) => (req.Method.Method, req.RequestUri!.AbsolutePath) switch
        {
            ("GET", "/api/collections/users/auth-methods") => FakePocketBase.Json(
                """{"oauth2":{"providers":[{"name":"google","authURL":"https://g/auth?state=s&redirect_uri=","codeVerifier":"v"}]}}"""),
            ("GET", "/api/realtime") => new(HttpStatusCode.OK)
            {
                Content = new StringContent("event:PB_CONNECT\ndata:{\"clientId\":\"rc\"}\n\nevent:@oauth2\ndata:{\"state\":\"rc\",\"error\":\"access_denied\"}\n\n"),
            },
            ("POST", "/api/realtime") => new(HttpStatusCode.NoContent),
            _ => null,
        };

        var (store, _) = NewStore();
        store.Update(c => c with { ServerUrl = Server });
        using var auth = new CloudAuthService(store, new PocketBaseClient(new HttpClient(handler)), new ServiceCollection().BuildServiceProvider(), TimeProvider.System);
        auth.OpenBrowser = _ => false;

        var start = await auth.StartLogin("google");
        Assert.False(start.BrowserOpened);

        var deadline = DateTime.UtcNow.AddSeconds(5);
        while (auth.GetStatus(null).LoginState == CloudLoginState.WAITING_BROWSER && DateTime.UtcNow < deadline)
            await Task.Delay(10);

        var status = auth.GetStatus(null);
        Assert.Equal(CloudLoginState.ERROR, status.LoginState);
        Assert.Equal(CloudLoginError.DENIED, status.LoginError);
        Assert.False(status.LoggedIn);
    }

    [Fact]
    public async Task Login_UnknownProvider_Throws()
    {
        var (store, _) = NewStore();
        using var auth = new CloudAuthService(store, new PocketBaseClient(new HttpClient(new FakePocketBase())), new ServiceCollection().BuildServiceProvider(), TimeProvider.System);

        await Assert.ThrowsAsync<ArgumentException>(() => auth.StartLogin("facebook"));
    }

    [Fact]
    public async Task GetValidToken_RefreshesSoonExpiredToken_AndLogsOutWhenRefused()
    {
        var oldToken = Jwt(DateTimeOffset.UtcNow.AddHours(5));
        var newToken = Jwt(DateTimeOffset.UtcNow.AddDays(7));
        var refuse = false;

        var handler = new FakePocketBase();
        handler.Route = (req, _) => req.RequestUri!.AbsolutePath == "/api/collections/users/auth-refresh"
            ? refuse
                ? FakePocketBase.Json("""{"message":"invalid token"}""", HttpStatusCode.Unauthorized)
                : FakePocketBase.Json($$$"""{"token":"{{{newToken}}}","record":{"id":"u1","email":"a@b"}}""")
            : null;

        var store = LoggedInStore(oldToken);
        using var auth = new CloudAuthService(store, new PocketBaseClient(new HttpClient(handler)), new ServiceCollection().BuildServiceProvider(), TimeProvider.System);

        Assert.Equal(newToken, await auth.GetValidToken(CancellationToken.None));
        Assert.Equal(oldToken, handler.Requests.Single().Auth);
        Assert.Equal("Ash", store.Get().UserName);     // kept when the server sends no name

        // fresh token: no request
        Assert.Equal(newToken, await auth.GetValidToken(CancellationToken.None));
        Assert.Single(handler.Requests);

        store.Update(c => c with { Token = oldToken });
        refuse = true;
        Assert.Null(await auth.GetValidToken(CancellationToken.None));
        Assert.False(store.Get().IsLoggedIn);
        Assert.Equal(CloudLoginError.EXPIRED, auth.GetStatus(null).LoginError);

        // the account stays known: the app asks to log in again, and the same account continues where it was
        var status = auth.GetStatus(null);
        Assert.True(status.SessionExpired);
        Assert.Equal("Ash", status.UserName);
        Assert.Equal("google", status.Provider);
        Assert.Equal("u1", store.Get().UserId);
    }

    private sealed class ManualTime(DateTimeOffset now) : TimeProvider
    {
        public DateTimeOffset Now { get; set; } = now;
        public override DateTimeOffset GetUtcNow() => Now;
    }

    [Fact]
    public async Task GetValidToken_RefreshesOnStart_ThenOnceADay()
    {
        var time = new ManualTime(DateTimeOffset.UtcNow);
        var token = Jwt(time.Now.AddDays(30));

        var handler = new FakePocketBase();
        handler.Route = (req, _) => req.RequestUri!.AbsolutePath == "/api/collections/users/auth-refresh"
            ? FakePocketBase.Json($$$"""{"token":"{{{token}}}","record":{"id":"u1"}}""")
            : null;

        var store = LoggedInStore(token);
        using var auth = new CloudAuthService(store, new PocketBaseClient(new HttpClient(handler)), new ServiceCollection().BuildServiceProvider(), time);

        // the token is good for 30 days, it is still refreshed once when the app starts
        Assert.Equal(token, await auth.GetValidToken(CancellationToken.None));
        Assert.Single(handler.Requests);

        time.Now = time.Now.AddHours(23);
        await auth.GetValidToken(CancellationToken.None);
        Assert.Single(handler.Requests);

        time.Now = time.Now.AddHours(1);
        await auth.GetValidToken(CancellationToken.None);
        Assert.Equal(2, handler.Requests.Count);
    }

    [Fact]
    public async Task GetValidToken_RefreshFailsOffline_KeepsTheStillValidToken()
    {
        var token = Jwt(DateTimeOffset.UtcNow.AddDays(20));
        var handler = new FakePocketBase();
        handler.Route = (_, _) => FakePocketBase.Json("""{"message":"bad gateway"}""", HttpStatusCode.BadGateway);

        var store = LoggedInStore(token);
        using var auth = new CloudAuthService(store, new PocketBaseClient(new HttpClient(handler)), new ServiceCollection().BuildServiceProvider(), TimeProvider.System);

        Assert.Equal(token, await auth.GetValidToken(CancellationToken.None));
        Assert.True(store.Get().IsLoggedIn);
        Assert.False(store.Get().SessionExpired);
    }

    [Fact]
    public void Store_KeepsSessionExpired_AndLogoutForgetsTheAccount()
    {
        var (store, fs) = NewStore();
        store.Update(c => c with { ServerUrl = Server, Token = "t", UserId = "u1", UserName = "Ash", Provider = "google" });
        store.Update(c => c.Expired());

        var reread = new CloudStore(fs, StorePath).Get();
        Assert.True(reread.SessionExpired);
        Assert.False(reread.IsLoggedIn);
        Assert.Equal("Ash", reread.UserName);

        using var auth = new CloudAuthService(store, new PocketBaseClient(new HttpClient(new FakePocketBase())), new ServiceCollection().BuildServiceProvider(), TimeProvider.System);
        auth.Logout();
        Assert.False(store.Get().SessionExpired);
        Assert.Null(store.Get().UserName);
        Assert.False(new CloudStore(fs, StorePath).Get().SessionExpired);
    }

    private static (PocketBaseBackupProvider provider, FakePocketBase handler, CloudStore store) NewProvider(string? lastBackup, string? serverHead = "r-parent")
    {
        var token = Jwt(DateTimeOffset.UtcNow.AddDays(7));
        var handler = new FakePocketBase();
        handler.Route = (req, _) => (req.Method.Method, req.RequestUri!.AbsolutePath) switch
        {
            ("GET", "/api/pokehome/vault/state") => FakePocketBase.Json(serverHead == null
                ? """{"db":null,"saves":[]}"""
                : $$"""{"db":{"id":"{{serverHead}}","created":"2026-11-21 10:00:00.000Z","device":"NOTEBOOK","file":"db.zip","sha256":"","saves":[]},"saves":[]}"""),
            ("POST", "/api/pokehome/vault/commit") => FakePocketBase.Json(
                """{"db":{"id":"new1","created":"2026-11-21 18:30:00.000Z","device":"PC-TEST","file":"db.zip","sha256":"","saves":[]},"saves":[]}"""),
            _ => null,
        };

        var fs = new MockFileSystem();
        var store = new CloudStore(fs, StorePath);
        store.Update(c => c with { ServerUrl = Server, Token = token, UserId = "u1", UserName = "Ash", Provider = "google", LastBackupRecordId = lastBackup });
        var client = new PocketBaseClient(new HttpClient(handler));
        var services = new ServiceCollection();
        services.AddSingleton(new SaveSyncService(client, new SaveSyncStore(fs, "C:/app/config/cloud-saves.json"), store, new NoSavesLocal()));
        services.AddSingleton(sp => new CloudSyncService(store, sp.GetRequiredService<CloudAuthService>(), sp, TimeProvider.System));
        services.AddSingleton(sp => new CloudAuthService(store, client, sp, TimeProvider.System) { RefreshOnStart = false });
        var sp = services.BuildServiceProvider();
        return (new PocketBaseBackupProvider(store, sp.GetRequiredService<CloudAuthService>(), sp), handler, store);
    }

    private static byte[] DbZip()
    {
        using var output = new MemoryStream();
        using (var zip = new System.IO.Compression.ZipArchive(output, System.IO.Compression.ZipArchiveMode.Create, true))
        {
            using (var w = new StreamWriter(zip.CreateEntry("db/pkvault.db").Open()))
                w.Write("db");
            using (var w = new StreamWriter(zip.CreateEntry("saves/1.sav").Open()))
                w.Write("save");
        }
        return output.ToArray();
    }

    private static readonly BackupArtifact artifact = new(
        Name: "after_save", CreatedAt: new DateTime(2026, 11, 21, 18, 30, 0, DateTimeKind.Utc),
        Content: DbZip(), Sha256: new string('b', 64)
    );

    [Fact]
    public async Task Provider_AccountNotApproved_KeepsSavePendingWithoutUploading()
    {
        var (provider, handler, store) = NewProvider(lastBackup: "r-parent");
        store.Update(c => c with { AccountStatus = CloudAccountStatus.PENDING });

        await Assert.ThrowsAsync<InvalidOperationException>(() => provider.Push(artifact, CancellationToken.None));

        Assert.Empty(handler.Requests);
        Assert.Equal(artifact.CreatedAt, store.Get().PendingLocalSaveAt);
    }

    [Fact]
    public void Store_KeepsAccountStatus()
    {
        var (store, fs) = NewStore();
        store.Update(c => c with { ServerUrl = Server, Token = "t", UserId = "u1", AccountStatus = CloudAccountStatus.PENDING });

        Assert.Equal(CloudAccountStatus.PENDING, new CloudStore(fs, StorePath).Get().AccountStatus);
    }

    [Fact]
    public async Task Provider_CommitsDataWithParent_AndRemembersRecord()
    {
        var (provider, handler, store) = NewProvider(lastBackup: "r-parent");

        Assert.True(provider.IsEnabled());
        await provider.Push(artifact, CancellationToken.None);

        var commit = handler.Requests.Single(r => r.Method == HttpMethod.Post);
        Assert.Contains("PC-TEST", commit.Body);
        Assert.Contains("9.9.9", commit.Body);
        Assert.Contains("\"parent\":\"r-parent\"", commit.Body);
        Assert.Equal("new1", store.Get().LastBackupRecordId);
        Assert.Null(store.Get().PendingLocalSaveAt);
    }

    [Fact]
    public async Task Provider_DataChangedOnAnotherComputer_IsNotSent_AndStaysPending()
    {
        var (provider, handler, store) = NewProvider(lastBackup: "r-parent", serverHead: "r-other");

        await provider.Push(artifact, CancellationToken.None);

        Assert.DoesNotContain(handler.Requests, r => r.Method == HttpMethod.Post);
        Assert.Equal("r-parent", store.Get().LastBackupRecordId);
        Assert.Equal(artifact.CreatedAt, store.Get().PendingLocalSaveAt);
    }

    [Fact]
    public async Task Provider_ServerError_Throws_WithServerMessage()
    {
        var (provider, handler, _) = NewProvider(lastBackup: null, serverHead: null);
        handler.Route = (_, _) => FakePocketBase.Json("""{"message":"Failed to create record.","data":{"file":{"message":"too big"}}}""", HttpStatusCode.BadRequest);

        var ex = await Assert.ThrowsAsync<PocketBaseException>(() => provider.Push(artifact, CancellationToken.None));
        Assert.Contains("too big", ex.Message);
    }

    [Fact]
    public void Provider_LoggedOut_IsDisabled()
    {
        var (store, _) = NewStore();
        var client = new PocketBaseClient(new HttpClient(new FakePocketBase()));
        using var auth = new CloudAuthService(store, client, new ServiceCollection().BuildServiceProvider(), TimeProvider.System);

        Assert.False(new PocketBaseBackupProvider(store, auth, new ServiceCollection().BuildServiceProvider()).IsEnabled());
    }
}
