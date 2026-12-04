using System.IO.Abstractions.TestingHelpers;
using System.IO.Compression;
using System.Net;
using System.Security.Cryptography;
using System.Text;
using Microsoft.Extensions.DependencyInjection;
using Moq;
using PKHeX.Core;
using PKVault.Core;
using PKVault.Core.Cloud;
using PKVault.Core.Cloud.SaveSync;

public class CloudSyncTests
{
    public CloudSyncTests()
    {
        Program.Initialize();
    }

    private const string Server = "https://pb.test";

    private static readonly DateTime T10 = new(2026, 11, 21, 10, 0, 0, DateTimeKind.Utc);
    private static readonly DateTime T11 = new(2026, 11, 21, 11, 0, 0, DateTimeKind.Utc);
    private static readonly DateTime T12 = new(2026, 11, 21, 12, 0, 0, DateTimeKind.Utc);

    private static byte[] Zip(Dictionary<string, byte[]> files)
    {
        using var memory = new MemoryStream();
        using (var archive = new ZipArchive(memory, ZipArchiveMode.Create, true))
        {
            foreach (var (name, content) in files)
            {
                using var stream = archive.CreateEntry(name).Open();
                stream.Write(content);
            }
        }
        return memory.ToArray();
    }

    private static byte[] Paths(string json) => Encoding.UTF8.GetBytes(json);

    private static Mock<ISavesLoadersService> SavesMock(string localSavePath)
    {
        static SaveFile Trainer()
        {
            var data = File.ReadAllBytes(Path.Combine(Program.InitialCurrentDirectory, "./assets/Pokemon - Version Saphir (France).srm"));
            SaveUtil.TryGetSaveFile(data, out var save);
            ArgumentNullException.ThrowIfNull(save);
            return save;
        }

        var localSav = Trainer();
        localSav.Metadata.SetExtraInfo(localSavePath);
        var local = new SaveWrapper(localSav);

        var mock = new Mock<ISavesLoadersService>();
        mock.Setup(m => m.GetSaveById()).Returns(new Dictionary<uint, SaveWrapper> { [ local.Id ] = local });
        mock.Setup(m => m.CheckSaveData(It.IsAny<byte[]>(), "known.sav", true)).ReturnsAsync(new SaveWrapper(Trainer()));
        mock.Setup(m => m.CheckSaveData(It.IsAny<byte[]>(), "unknown.sav", true)).ThrowsAsync(new ArgumentException("not a save"));
        return mock;
    }

    [Fact]
    public async Task BuildPlan_MapsDbToLocalDb_SavesByIdentity_AndStorageRelative()
    {
        var zip = Zip(new()
        {
            [ "_paths.json" ] = Paths("""{"db/pkvault.db":"./db/pkvault.db","saves/known.sav":"E:/other-pc/emerald.sav","saves/unknown.sav":"E:/other-pc/x.sav","main/storage/0025 - PIKACHU - 1.pk3":"./storage/0025 - PIKACHU - 1.pk3"}"""),
            [ "db/pkvault.db" ] = [ 1 ],
            [ "db/legacy.json" ] = [ 9 ],
            [ "saves/known.sav" ] = [ 2 ],
            [ "saves/unknown.sav" ] = [ 3 ],
            [ "main/storage/0025 - PIKACHU - 1.pk3" ] = [ 4 ],
        });

        var localSavePath = Path.GetTempFileName();
        try
        {
            var mock = SavesMock(localSavePath);
            var expectedPath = mock.Object.GetSaveById().Single().Value.Metadata.FilePath!;
            Assert.False(string.IsNullOrEmpty(expectedPath));

            var plan = await CloudBackupApplier.BuildPlan(zip, "C:/app/db/pkvault.db", mock.Object);

            Assert.Equal(1, plan.SavesUpdated);
            Assert.Equal(1, plan.SavesSkipped);

            var targets = plan.Files.ToDictionary(f => f.Target, f => f.Content[ 0 ]);
            Assert.Equal(3, targets.Count);
            Assert.Equal(1, targets[ "C:/app/db/pkvault.db" ]);
            Assert.Equal(2, targets[ expectedPath ]);
            Assert.Equal(4, Assert.Single(targets, t => t.Key.EndsWith("storage/0025 - PIKACHU - 1.pk3")).Value);
        }
        finally
        {
            File.Delete(localSavePath);
        }
    }

    [Fact]
    public async Task BuildPlan_AbsoluteStoragePath_IsRefused()
    {
        var zip = Zip(new()
        {
            [ "_paths.json" ] = Paths("""{"db/pkvault.db":"./db/pkvault.db","main/storage/a.pk3":"F:/MyStorage/a.pk3"}"""),
            [ "db/pkvault.db" ] = [ 1 ],
            [ "main/storage/a.pk3" ] = [ 4 ],
        });

        var ex = await Assert.ThrowsAsync<CloudSyncException>(() => CloudBackupApplier.BuildPlan(zip, "C:/app/db/pkvault.db", SavesMock("D:/x.sav").Object));
        Assert.Equal(CloudSyncError.UNSUPPORTED_PATHS, ex.Error);
    }

    [Fact]
    public async Task BuildPlan_WithoutDb_IsRefused()
    {
        var zip = Zip(new() { [ "_paths.json" ] = Paths("{}") });

        var ex = await Assert.ThrowsAsync<CloudSyncException>(() => CloudBackupApplier.BuildPlan(zip, "C:/app/db/pkvault.db", SavesMock("D:/x.sav").Object));
        Assert.Equal(CloudSyncError.INVALID_BACKUP, ex.Error);
    }

    private sealed class FakeServer(Func<HttpRequestMessage, HttpResponseMessage?> route) : HttpMessageHandler
    {
        public List<string> Requests { get; } = [];

        protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken ct)
        {
            Requests.Add($"{request.Method} {request.RequestUri!.AbsolutePath}");
            return Task.FromResult(route(request) ?? new HttpResponseMessage(HttpStatusCode.NotFound) { Content = new StringContent("{}") });
        }
    }

    private static string Jwt()
    {
        static string B64(string s) => Convert.ToBase64String(Encoding.UTF8.GetBytes(s)).TrimEnd('=').Replace('+', '-').Replace('/', '_');
        return $"{B64("{}")}.{B64($$"""{"exp":{{DateTimeOffset.UtcNow.AddDays(7).ToUnixTimeSeconds()}}}""")}.sig";
    }

    private static (CloudSyncService sync, CloudStore store, FakeServer server, NoSavesLocal local) NewSync(
        byte[] remoteZip, string remoteSha, string? lastBackupRecordId, string accountStatus = "APPROVED"
    )
    {
        var server = new FakeServer(req => (req.Method.Method, req.RequestUri!.AbsolutePath) switch
        {
            ("GET", "/api/collections/users/records/u1") => Json($$"""{"id":"u1","status":"{{accountStatus}}"}"""),
            ("GET", "/api/pokehome/vault/state") => Json(
                $$$"""{"db":{"id":"r2","created":"2026-11-21 11:00:00.000Z","device":"NOTEBOOK","file":"after_save_r2.zip","sha256":"{{{remoteSha}}}","saves":[]},"saves":[]}"""),
            ("POST", "/api/files/token") => Json("""{"token":"ft"}"""),
            ("GET", "/api/files/vault_backups/r2/after_save_r2.zip") => new(HttpStatusCode.OK) { Content = new ByteArrayContent(remoteZip) },
            _ => null,
        });

        var fs = new MockFileSystem();
        var store = new CloudStore(fs, "C:/app/config/cloud.json");
        store.Update(c => c with { ServerUrl = Server, Token = Jwt(), UserId = "u1", LastBackupRecordId = lastBackupRecordId });

        var local = new NoSavesLocal();
        var client = new PocketBaseClient(new HttpClient(server));
        var services = new ServiceCollection();
        services.AddSingleton(new SaveSyncService(client, new SaveSyncStore(fs, "C:/app/config/cloud-saves.json"), store, local));
        var sp = services.BuildServiceProvider();

        var auth = new CloudAuthService(store, client, sp, TimeProvider.System) { RefreshOnStart = false };
        return (new CloudSyncService(store, auth, sp, TimeProvider.System), store, server, local);
    }

    private static HttpResponseMessage Json(string json) => new(HttpStatusCode.OK) { Content = new StringContent(json, Encoding.UTF8, "application/json") };

    [Fact]
    public async Task Run_NewerDataFromOtherComputer_IsDownloadedAndApplied()
    {
        byte[] zip = [ 1, 2, 3 ];
        var (sync, store, _, local) = NewSync(zip, Convert.ToHexStringLower(SHA256.HashData(zip)), lastBackupRecordId: "r1");
        sync.PushSnapshot = () => throw new InvalidOperationException("must not push");

        await sync.Run();

        Assert.Equal(zip, Assert.Single(local.Applied).Db);
        Assert.Equal("r2", store.Get().LastBackupRecordId);

        var status = sync.GetStatus();
        Assert.Equal(CloudSyncState.IDLE, status.State);
        Assert.Equal(1, status.Revision);
        Assert.Equal("NOTEBOOK", status.LastPulledDevice);
        Assert.Equal(T11, status.LastPulledBackupAt);
    }

    [Fact]
    public async Task Run_CorruptDownload_IsNotApplied()
    {
        var (sync, store, _, local) = NewSync([ 1, 2, 3 ], new string('f', 64), lastBackupRecordId: "r1");

        await sync.Run();

        var status = sync.GetStatus();
        Assert.Equal(CloudSyncState.ERROR, status.State);
        Assert.Equal(CloudSyncError.INVALID_BACKUP, status.Error);
        Assert.Equal("r1", store.Get().LastBackupRecordId);
        Assert.Empty(local.Applied);
    }

    [Fact]
    public async Task Run_WithUnsavedActions_DoesNotDownload()
    {
        var (sync, store, _, local) = NewSync([ 1 ], "", lastBackupRecordId: "r1");
        local.Pending = true;

        await sync.Run();

        Assert.Empty(local.Applied);
        Assert.Equal("r1", store.Get().LastBackupRecordId);
    }

    [Fact]
    public async Task Run_InSync_DoesNothing()
    {
        var (sync, _, server, local) = NewSync([ 1 ], "", lastBackupRecordId: "r2");
        sync.PushSnapshot = () => throw new InvalidOperationException("must not push");

        await sync.Run();

        Assert.Equal(CloudSyncState.IDLE, sync.GetStatus().State);
        Assert.Equal(0, sync.GetStatus().Revision);
        Assert.Empty(local.Applied);
        Assert.Equal([ "GET /api/collections/users/records/u1", "GET /api/pokehome/vault/state" ], server.Requests);
    }

    [Fact]
    public async Task Run_UnsentLocalSave_PushesSnapshot()
    {
        var (sync, store, _, _) = NewSync([ 1 ], "", lastBackupRecordId: "r2");
        store.Update(c => c with { PendingLocalSaveAt = T12 });
        var pushed = false;
        sync.PushSnapshot = () => { pushed = true; return Task.CompletedTask; };

        await sync.Run();

        Assert.True(pushed);
    }

    [Theory]
    [InlineData("PENDING", CloudAccountStatus.PENDING)]
    [InlineData("BLOCKED", CloudAccountStatus.BLOCKED)]
    public async Task Run_AccountNotApproved_NeitherPullsNorPushes(string serverStatus, CloudAccountStatus expected)
    {
        var (sync, store, server, _) = NewSync([ 1 ], "", lastBackupRecordId: "r1", accountStatus: serverStatus);
        sync.PushSnapshot = () => throw new InvalidOperationException("must not push");

        await sync.Run();

        Assert.Equal(CloudSyncState.WAITING_APPROVAL, sync.GetStatus().State);
        Assert.Equal(expected, store.Get().AccountStatus);
        Assert.False(store.Get().IsApproved);
        Assert.Equal([ "GET /api/collections/users/records/u1" ], server.Requests);
    }

    [Fact]
    public async Task Run_AccountApprovedLater_SyncsAgain()
    {
        var (sync, store, _, _) = NewSync([ 1 ], "", lastBackupRecordId: "r2");
        store.Update(c => c with { AccountStatus = CloudAccountStatus.PENDING });

        await sync.Run();

        Assert.Equal(CloudSyncState.IDLE, sync.GetStatus().State);
        Assert.True(store.Get().IsApproved);
    }

    [Fact]
    public async Task Run_LoggedOut_DoesNothing()
    {
        var (sync, store, server, _) = NewSync([ 1 ], "", lastBackupRecordId: "r1");
        store.Update(c => c.LoggedOut());

        await sync.Run();

        Assert.Empty(server.Requests);
    }
}
