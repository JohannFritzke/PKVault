using System.IO.Abstractions.TestingHelpers;
using System.Net;
using System.Text;
using Microsoft.Extensions.DependencyInjection;
using PKVault.Core;
using PKVault.Core.BackupProviders;
using PKVault.Core.Cloud;
using PKVault.Core.Notifications;
using PKVault.Core.Trades;

public class NotificationsTests
{
    private const string Server = "https://pb.test";

    public NotificationsTests()
    {
        Program.Initialize();
    }

    /// <summary>Answers like deploy/oracle/pb_hooks/notifications.pb.js.</summary>
    private sealed class FakeNotificationsServer : HttpMessageHandler
    {
        public List<string> Requests { get; } = [];
        public List<string> Bodies { get; } = [];
        public bool Fail { get; set; }

        protected override async Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken ct)
        {
            var uri = request.RequestUri!;
            Requests.Add($"{request.Method} {uri.PathAndQuery}");
            Bodies.Add(request.Content == null ? "" : await request.Content.ReadAsStringAsync(ct));

            if (Fail)
                return Json("""{"message":"boom"}""", HttpStatusCode.InternalServerError);

            switch (request.Method.Method, uri.AbsolutePath)
            {
                case ("GET", "/api/pokehome/notifications"):
                    return Json("""
                    {"unread":2,"items":[
                        {"id":"n1","kind":"TRADE_COUNTERED","actorName":"Brock","trade":"t1","tradeKind":"TRADE",
                         "pokemon":{"species":133,"form":0,"nickname":"EEVEE","level":20,"shiny":false,"gender":1,"otName":"B","tid":1,"version":3,"format":"PK3","fingerprint":"fp-e"},
                         "otherPokemon":{"species":25,"form":0,"nickname":"PIKA","level":25,"shiny":true,"gender":0,"otName":"A","tid":2,"version":3,"format":"PK3","fingerprint":"fp-p"},
                         "read":false,"created":"2026-11-29 12:00:00.000Z"},
                        {"id":"n2","kind":"FRIEND_REQUEST","actorName":"Gary","trade":"","tradeKind":"","pokemon":null,"otherPokemon":null,"read":true,"created":"2026-11-29 10:00:00.000Z"},
                        {"id":"n3","kind":"SOMETHING_NEW","actorName":"","read":false,"created":"2026-11-29 09:00:00.000Z"}]}
                    """);

                case ("POST", "/api/pokehome/notifications/read"):
                    return Json("""{"read":1}""");
            }

            return Json("""{"message":"not found"}""", HttpStatusCode.NotFound);
        }

        private static HttpResponseMessage Json(string json, HttpStatusCode status = HttpStatusCode.OK) =>
            new(status) { Content = new StringContent(json, Encoding.UTF8, "application/json") };
    }

    private static string Jwt()
    {
        static string B64(string s) => Convert.ToBase64String(Encoding.UTF8.GetBytes(s)).TrimEnd('=').Replace('+', '-').Replace('/', '_');
        return $"{B64("{}")}.{B64($$"""{"exp":{{DateTimeOffset.UtcNow.AddDays(7).ToUnixTimeSeconds()}}}""")}.sig";
    }

    private const string LocalPath = "C:/app/config/notifications.json";

    private static (NotificationsService service, LocalNotificationStore local, FakeNotificationsServer server, MockFileSystem fs) New(bool loggedIn = true)
    {
        var fs = new MockFileSystem();
        var server = new FakeNotificationsServer();
        var store = new CloudStore(fs, "C:/app/config/cloud.json");
        if (loggedIn)
            store.Update(c => c with { ServerUrl = Server, Token = Jwt(), UserId = "u1", UserName = "Ash" });

        var sp = new ServiceCollection().BuildServiceProvider();
        var client = new PocketBaseClient(new HttpClient(server));
        var auth = new CloudAuthService(store, client, sp, TimeProvider.System) { RefreshOnStart = false };
        var local = new LocalNotificationStore(fs, TimeProvider.System, LocalPath);
        return (new NotificationsService(store, auth, client, local), local, server, fs);
    }

    [Fact]
    public async Task GetAll_ReadsServerNotificationsAndSkipsUnknownKinds()
    {
        var (service, _, _, _) = New();

        var result = await service.GetAll(TestContext.Current.CancellationToken);

        Assert.Null(result.ServerError);
        Assert.Equal([ "n1", "n2" ], result.Items.Select(i => i.Id));
        Assert.Equal(1, result.Unread);

        var counter = result.Items[ 0 ];
        Assert.Equal(NotificationKind.TRADE_COUNTERED, counter.Kind);
        Assert.Equal("Brock", counter.ActorName);
        Assert.Equal("t1", counter.TradeId);
        Assert.Equal(TradeKind.TRADE, counter.TradeKind);
        Assert.Equal(133, counter.Pokemon!.Species);
        Assert.True(counter.OtherPokemon!.Shiny);
        Assert.Equal(new DateTime(2026, 11, 29, 12, 0, 0, DateTimeKind.Utc), counter.Created);

        Assert.Null(result.Items[ 1 ].Pokemon);
        Assert.Null(result.Items[ 1 ].TradeKind);
    }

    [Fact]
    public async Task GetAll_MergesLocalNotificationsNewestFirst()
    {
        var (service, local, _, _) = New();
        var pulled = local.Add(NotificationKind.CLOUD_PULLED, actorName: "PC-SALA", count: 2);

        var result = await service.GetAll(TestContext.Current.CancellationToken);

        Assert.Equal([ pulled.Id, "n1", "n2" ], result.Items.Select(i => i.Id));
        Assert.Equal(2, result.Unread);
        Assert.StartsWith(LocalNotificationStore.IdPrefix, pulled.Id);
    }

    [Fact]
    public async Task GetAll_LoggedOut_OnlyLocal()
    {
        var (service, local, server, _) = New(loggedIn: false);
        local.Add(NotificationKind.CLOUD_SYNC_FAILED, detail: "offline");

        var result = await service.GetAll(TestContext.Current.CancellationToken);

        Assert.Equal(NotificationsError.NOT_LOGGED_IN, result.ServerError);
        Assert.Single(result.Items);
        Assert.Equal("offline", result.Items[ 0 ].Detail);
        Assert.Empty(server.Requests);
    }

    [Fact]
    public async Task GetAll_ServerDown_KeepsLocal()
    {
        var (service, local, server, _) = New();
        local.Add(NotificationKind.CLOUD_BACKUP_FAILED, detail: "timeout");
        server.Fail = true;

        var result = await service.GetAll(TestContext.Current.CancellationToken);

        Assert.Equal(NotificationsError.SERVER, result.ServerError);
        Assert.Single(result.Items);
    }

    [Fact]
    public async Task MarkRead_SplitsLocalAndServerIds()
    {
        var (service, local, server, _) = New();
        var item = local.Add(NotificationKind.CLOUD_PULLED, actorName: "PC");

        var result = await service.MarkRead([ item.Id, "n1" ], TestContext.Current.CancellationToken);

        Assert.Equal(2, result.Read);
        Assert.True(local.GetAll()[ 0 ].Read);
        Assert.Equal([ "POST /api/pokehome/notifications/read" ], server.Requests);
        Assert.Equal("""{"ids":["n1"]}""", server.Bodies[ 0 ]);
    }

    [Fact]
    public async Task MarkRead_OnlyLocal_NoServerCall()
    {
        var (service, local, server, _) = New();
        var item = local.Add(NotificationKind.CLOUD_PULLED);

        await service.MarkRead([ item.Id ], TestContext.Current.CancellationToken);

        Assert.Empty(server.Requests);
    }

    [Fact]
    public void LocalStore_PersistsAndKeepsLast50()
    {
        var fs = new MockFileSystem();
        var store = new LocalNotificationStore(fs, TimeProvider.System, LocalPath);
        for (var i = 0; i < 55; i++)
            store.Add(NotificationKind.CLOUD_SYNC_FAILED, detail: $"e{i}", count: i);
        store.MarkRead([ store.GetAll()[ 0 ].Id ]);

        var reloaded = new LocalNotificationStore(fs, TimeProvider.System, LocalPath).GetAll();

        Assert.Equal(LocalNotificationStore.Keep, reloaded.Count);
        Assert.Equal("e54", reloaded[ 0 ].Detail);
        Assert.Equal(54, reloaded[ 0 ].Count);
        Assert.True(reloaded[ 0 ].Read);
        Assert.False(reloaded[ 1 ].Read);
        Assert.Equal("e5", reloaded[ ^1 ].Detail);
    }

    [Fact]
    public void LocalStore_BrokenFile_StartsEmpty()
    {
        var fs = new MockFileSystem(new Dictionary<string, MockFileData> { [ LocalPath ] = new("{not json") });

        var store = new LocalNotificationStore(fs, TimeProvider.System, LocalPath);

        Assert.Empty(store.GetAll());
        store.Add(NotificationKind.CLOUD_PULLED);
        Assert.Single(store.GetAll());
    }

    private sealed class FailingProvider : IBackupProvider
    {
        public string Id => PocketBaseBackupProvider.ProviderId;
        public bool IsEnabled() => true;
        public Task Push(BackupArtifact artifact, CancellationToken ct) => throw new InvalidOperationException("server down");
    }

    [Fact]
    public async Task BackupPushFailure_AddsLocalNotification()
    {
        var services = new ServiceCollection();
        services.AddSingleton<System.IO.Abstractions.IFileSystem>(new MockFileSystem());
        services.AddSingleton(TimeProvider.System);
        await using var dispatcher = new BackupProviderDispatcher([ new FailingProvider() ], TimeProvider.System, []);
        services.AddSingleton(dispatcher);
        services.AddNotifications();
        using var sp = services.BuildServiceProvider();
        var local = sp.GetRequiredService<LocalNotificationStore>();

        dispatcher.Enqueue(new BackupArtifact("b.zip", DateTime.UtcNow, [ 1, 2, 3 ], new string('a', 64)));
        await dispatcher.WaitForIdle(TestContext.Current.CancellationToken);

        var item = Assert.Single(local.GetAll());
        Assert.Equal(NotificationKind.CLOUD_BACKUP_FAILED, item.Kind);
        Assert.Equal("server down", item.Detail);
    }
}
