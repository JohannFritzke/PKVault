using System.IO.Abstractions.TestingHelpers;
using System.IO.Compression;
using System.Net;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using PKVault.Core.Cloud;
using PKVault.Core.Cloud.SaveSync;

/// <summary>
/// Save sync between two computers (A and B) of one account, against an in-memory server
/// that applies the same rules as deploy/oracle/pb_hooks/vault_sync.pb.js.
/// </summary>
public class SaveSyncServiceTests
{
    private const string Server = "https://pb.test";
    private static CancellationToken Ct => TestContext.Current.CancellationToken;

    #region fakes

    /// <summary>Save file content for the fake: "id|playTime|owned|text".</summary>
    private static byte[] SaveBytes(string id, int play, int owned = 10, string text = "") =>
        Encoding.UTF8.GetBytes($"{id}|{play}|{owned}|{text}");

    private static string Sha(byte[] content) => Convert.ToHexStringLower(SHA256.HashData(content));

    private sealed class FakeVault : HttpMessageHandler
    {
        public record Version(string Id, string SaveId, byte[] Content, int PlayTime, string? Parent, string? Package, string Device, DateTime Created);
        public record Db(string Id, byte[] Content, string? Parent, string Device, DateTime Created, List<string> Saves);
        public class Save
        {
            public bool Enabled = true;
            public string? Head;
            public string FileName = "";
        }

        public readonly List<Db> Dbs = [];
        public readonly Dictionary<string, Save> Saves = [];
        public readonly Dictionary<string, Version> Versions = [];
        public int Commits;
        private int next;
        private DateTime clock = new(2026, 12, 4, 10, 0, 0, DateTimeKind.Utc);

        private string NewId(string prefix) => $"{prefix}{++next}";

        protected override async Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken ct)
        {
            var path = request.RequestUri!.AbsolutePath;
            lock (this)
                clock = clock.AddMinutes(1);

            if (request.Method == HttpMethod.Get && path == "/api/pokehome/vault/state")
                return Json(State());
            if (request.Method == HttpMethod.Post && path == "/api/pokehome/vault/commit")
                return await Commit((MultipartFormDataContent)request.Content!);
            if (request.Method == HttpMethod.Post && path == "/api/files/token")
                return Json("""{"token":"ft"}""");
            if (request.Method == HttpMethod.Get && path.StartsWith("/api/files/"))
            {
                var parts = path.Split('/');
                var id = parts[ 4 ];
                byte[]? content = parts[ 3 ] == PocketBaseClient.BackupsCollection
                    ? Dbs.FirstOrDefault(d => d.Id == id)?.Content
                    : Versions.GetValueOrDefault(id)?.Content;
                return content == null ? new(HttpStatusCode.NotFound) : new(HttpStatusCode.OK) { Content = new ByteArrayContent(CorruptNext ? [ .. content, 0 ] : content) };
            }
            if (path.StartsWith("/api/pokehome/vault/saves/"))
            {
                var saveId = path.Split('/')[ 5 ];
                if (!Saves.TryGetValue(saveId, out var save))
                    return new(HttpStatusCode.NotFound) { Content = new StringContent("{}") };
                if (request.Method == HttpMethod.Delete)
                {
                    if (save.Enabled)
                        return new(HttpStatusCode.BadRequest) { Content = new StringContent("{}") };
                    Saves.Remove(saveId);
                    foreach (var v in Versions.Values.Where(v => v.SaveId == saveId).ToList())
                        Versions.Remove(v.Id);
                    return Json("""{"deleted":true}""");
                }
                using var doc = JsonDocument.Parse(await request.Content!.ReadAsStringAsync(ct));
                save.Enabled = doc.RootElement.GetProperty("enabled").GetBoolean();
                return Json("{}");
            }
            return new(HttpStatusCode.NotFound) { Content = new StringContent("{}") };
        }

        public bool CorruptNext;

        public Db? Head => Dbs.LastOrDefault();

        private string State()
        {
            var sb = new StringBuilder("{\"db\":");
            sb.Append(Head == null ? "null" : DbJson(Head));
            sb.Append(",\"saves\":[");
            sb.Append(string.Join(",", Saves.Select(pair =>
                $$"""{"saveId":"{{pair.Key}}","enabled":{{(pair.Value.Enabled ? "true" : "false")}},"fileName":"{{pair.Value.FileName}}","version":3,"generation":3,"trainerName":"ASH","tid":1,"head":{{(pair.Value.Head == null ? "null" : VersionJson(Versions[ pair.Value.Head ]))}}}""")));
            sb.Append("]}");
            return sb.ToString();
        }

        private static string DbJson(Db d) =>
            $$"""{"id":"{{d.Id}}","sha256":"{{Sha(d.Content)}}","parent":{{(d.Parent == null ? "null" : $"\"{d.Parent}\"")}},"device":"{{d.Device}}","file":"db.zip","created":"{{d.Created:yyyy-MM-dd HH:mm:ss.fff}}Z","saves":[{{string.Join(",", d.Saves.Select(s => $"\"{s}\""))}}]}""";

        private static string VersionJson(Version v) =>
            $$"""{"id":"{{v.Id}}","sha256":"{{Sha(v.Content)}}","playTime":{{v.PlayTime}},"parent":{{(v.Parent == null ? "null" : $"\"{v.Parent}\"")}},"package":{{(v.Package == null ? "null" : $"\"{v.Package}\"")}},"device":"{{v.Device}}","file":"s.sav","created":"{{v.Created:yyyy-MM-dd HH:mm:ss.fff}}Z"}""";

        private async Task<HttpResponseMessage> Commit(MultipartFormDataContent form)
        {
            var parts = new Dictionary<string, HttpContent>();
            foreach (var part in form)
                parts[ part.Headers.ContentDisposition!.Name!.Trim('"') ] = part;

            using var manifest = JsonDocument.Parse(await parts[ "manifest" ].ReadAsStringAsync());
            var root = manifest.RootElement;
            var device = root.GetProperty("device").GetString()!;
            var hasDb = root.TryGetProperty("db", out var dbEl) && dbEl.ValueKind == JsonValueKind.Object;
            var saves = root.GetProperty("saves").EnumerateArray().ToList();

            string? Parent(JsonElement e) => e.GetProperty("parent").ValueKind == JsonValueKind.Null ? null : e.GetProperty("parent").GetString();

            // R2
            var conflicts = new List<string>();
            if (hasDb && Head?.Id != Parent(dbEl))
                conflicts.Add("""{"kind":"DB"}""");
            foreach (var s in saves)
            {
                var id = s.GetProperty("saveId").GetString()!;
                Saves.TryGetValue(id, out var row);
                if (row != null && !row.Enabled)
                    conflicts.Add($$"""{"kind":"DISABLED","saveId":"{{id}}"}""");
                else if (row?.Head != Parent(s))
                    conflicts.Add($$"""{"kind":"SAVE","saveId":"{{id}}"}""");
            }
            if (conflicts.Count > 0)
                return new(HttpStatusCode.Conflict) { Content = new StringContent($$"""{"conflicts":[{{string.Join(",", conflicts)}}]}""") };

            Commits++;
            Db? db = null;
            if (hasDb)
            {
                db = new(NewId("db"), await parts[ "db" ].ReadAsByteArrayAsync(), Parent(dbEl), device, clock, []);
                Dbs.Add(db);
            }
            var created = new List<string>();
            foreach (var s in saves)
            {
                var id = s.GetProperty("saveId").GetString()!;
                if (!Saves.TryGetValue(id, out var row))
                    Saves[ id ] = row = new();
                row.FileName = s.GetProperty("fileName").GetString()!;
                var version = new Version(NewId("v"), id, await parts[ s.GetProperty("file").GetString()! ].ReadAsByteArrayAsync(),
                    s.GetProperty("playTime").GetInt32(), Parent(s), db?.Id, device, clock);
                Versions[ version.Id ] = version;
                row.Head = version.Id;
                db?.Saves.Add(version.Id);
                created.Add($$"""{"saveId":"{{id}}","version":{{VersionJson(version)}}}""");
            }
            return Json($$"""{"db":{{(db == null ? "null" : DbJson(db))}},"saves":[{{string.Join(",", created)}}]}""");
        }

        private static HttpResponseMessage Json(string json) => new(HttpStatusCode.OK) { Content = new StringContent(json, Encoding.UTF8, "application/json") };
    }

    private sealed class FakeLocal(string device) : ISaveSyncLocal
    {
        public readonly Dictionary<string, byte[]> Files = [];   // path -> content, the save list
        public readonly Dictionary<string, byte[]> Emulator = [];   // found by R13, not in the list
        public readonly List<SaveSyncApply> Applied = [];
        public byte[]? Db;
        public bool Pending;

        public string Device => device;
        public string AppVersion => "test";

        private static (string Id, int Play, int Owned) Parse(byte[] content)
        {
            var parts = Encoding.UTF8.GetString(content).Split('|');
            return (parts[ 0 ], int.Parse(parts[ 1 ]), int.Parse(parts[ 2 ]));
        }

        public string PathOf(string saveId) => Files.First(f => Parse(f.Value).Id == saveId).Key;
        public byte[]? ContentOf(string saveId) => Files.Where(f => Parse(f.Value).Id == saveId).Select(f => f.Value).FirstOrDefault();

        public Task<IReadOnlyList<LocalSaveFile>> ListSaves() => Task.FromResult<IReadOnlyList<LocalSaveFile>>([ .. Files.Select(f =>
        {
            var (id, play, owned) = Parse(f.Value);
            return new LocalSaveFile(id, f.Key, f.Value, Sha(f.Value), play, 3, 3, "ASH", 1, owned, DateTime.UnixEpoch);
        }) ]);

        public Task<SaveFileInfo> Inspect(byte[] content, string fileName)
        {
            var (id, play, owned) = Parse(content);
            return Task.FromResult(new SaveFileInfo(id, play, owned));
        }

        public bool HasPendingActions() => Pending;

        public Task<string?> FindInEmulators(string saveId) =>
            Task.FromResult(Emulator.Where(f => Parse(f.Value).Id == saveId).Select(f => f.Key).FirstOrDefault());

        public string ImportPath(string fileName) => $"C:/{device}/PKVault/saves/{fileName}";

        public Task Apply(SaveSyncApply apply)
        {
            Applied.Add(apply);
            if (apply.Db != null)
                Db = apply.Db;
            foreach (var (path, content) in apply.Saves)
                Files[ path ] = content;
            return Task.CompletedTask;
        }

        public Task AddSavePath(string path)
        {
            Files[ path ] = Emulator[ path ];
            Emulator.Remove(path);
            return Task.CompletedTask;
        }
    }

    private sealed class Pc(SaveSyncService sync, FakeLocal local, CloudStore cloud)
    {
        public SaveSyncService Sync => sync;
        public FakeLocal Local => local;
        public CloudStore Cloud => cloud;
        public SaveSyncService.Session Session => new(Server, "token", "u1");

        public Task<bool> Cycle() => sync.RunCycle(Session, Ct);

        /// <summary>A "Save" of PKVault: PKVault data changed here, then the snapshot is sent.</summary>
        public async Task SaveInPkvault(string dbText)
        {
            cloud.Update(c => c with { PendingLocalSaveAt = DateTime.UtcNow });
            await sync.CommitPackage(Session, Snapshot(dbText), Ct);
        }

        public SaveCloudStatusDTO Status(string saveId) => sync.GetStatus().Saves.Single(s => s.SaveId.ToString() == saveId);
    }

    private static byte[] Snapshot(string dbText)
    {
        using var output = new MemoryStream();
        using (var zip = new ZipArchive(output, ZipArchiveMode.Create, true))
        {
            using (var w = new StreamWriter(zip.CreateEntry("db/pkvault.db").Open()))
                w.Write(dbText);
            using (var w = new StreamWriter(zip.CreateEntry("saves/1.sav").Open()))
                w.Write("save in the snapshot");
        }
        return output.ToArray();
    }

    private static string DbText(byte[] zip)
    {
        using var archive = new ZipArchive(new MemoryStream(zip));
        using var r = new StreamReader(archive.GetEntry("db/pkvault.db")!.Open());
        return r.ReadToEnd();
    }

    private static (FakeVault vault, Pc a, Pc b) Setup()
    {
        var vault = new FakeVault();
        var client = new PocketBaseClient(new HttpClient(vault));
        Pc NewPc(string name)
        {
            var fs = new MockFileSystem();
            var cloud = new CloudStore(fs, $"C:/{name}/cloud.json");
            cloud.Update(c => c with { ServerUrl = Server, Token = "token", UserId = "u1" });
            var local = new FakeLocal(name);
            return new(new SaveSyncService(client, new SaveSyncStore(fs, $"C:/{name}/cloud-saves.json"), cloud, local), local, cloud);
        }
        return (vault, NewPc("A"), NewPc("B"));
    }

    #endregion

    [Fact]
    public async Task NewSave_IsSent_ThenImportedOnAnotherComputer()
    {
        var (vault, a, b) = Setup();
        a.Local.Files[ "D:/mGBA/emerald.sav" ] = SaveBytes("1", 100);

        await a.Cycle();
        Assert.Single(vault.Versions);
        Assert.Equal(SaveCloudState.ON, a.Status("1").State);

        await b.Cycle();
        Assert.Equal(SaveBytes("1", 100), b.Local.Files[ "C:/B/PKVault/saves/emerald.sav" ]);
        Assert.Equal([ "C:/B/PKVault/saves/emerald.sav" ], b.Local.Applied.Single().NewSavePaths);
        Assert.True(b.Status("1").Imported);

        // nothing more to do on either side
        await a.Cycle();
        await b.Cycle();
        Assert.Single(vault.Versions);
    }

    [Fact]
    public async Task GameChange_TravelsToTheOtherComputer_AfterPendingActions()
    {
        var (vault, a, b) = Setup();
        a.Local.Files[ "D:/a.sav" ] = SaveBytes("1", 100);
        b.Local.Files[ "D:/b.sav" ] = SaveBytes("1", 100);
        await a.Cycle();
        await b.Cycle();    // same content: linked, nothing asked

        a.Local.Files[ "D:/a.sav" ] = SaveBytes("1", 200);
        await a.Cycle();
        Assert.Equal(2, vault.Versions.Count);

        b.Local.Pending = true;
        await b.Cycle();
        Assert.Equal(SaveCloudState.WAITING, b.Status("1").State);
        Assert.Equal(SaveBytes("1", 100), b.Local.Files[ "D:/b.sav" ]);

        b.Local.Pending = false;
        await b.Cycle();
        Assert.Equal(SaveBytes("1", 200), b.Local.Files[ "D:/b.sav" ]);
        Assert.Equal(SaveCloudState.ON, b.Status("1").State);
    }

    [Theory]
    [InlineData(300)]   // this computer has more play time
    [InlineData(150)]   // the cloud has more play time
    public async Task ChangedOnBothComputers_IsAConflict_WhateverThePlayTime(int bPlay)
    {
        var (vault, a, b) = Setup();
        a.Local.Files[ "D:/a.sav" ] = SaveBytes("1", 100);
        b.Local.Files[ "D:/b.sav" ] = SaveBytes("1", 100);
        await a.Cycle();
        await b.Cycle();

        a.Local.Files[ "D:/a.sav" ] = SaveBytes("1", 200);
        await a.Cycle();
        b.Local.Files[ "D:/b.sav" ] = SaveBytes("1", bPlay);
        await b.Cycle();

        var status = b.Status("1");
        Assert.Equal(SaveCloudState.CONFLICT, status.State);
        Assert.Equal(SaveConflictKind.GAME, status.ConflictKind);
        Assert.Equal(bPlay, status.Local!.PlayTime);
        Assert.Equal(200, status.Cloud!.PlayTime);
        Assert.Equal("A", status.Cloud.Device);
        Assert.True(b.Sync.IsReadOnly(1));
        Assert.False(b.Sync.SaveBlocked);
        // nothing written, nothing sent
        Assert.Equal(SaveBytes("1", bPlay), b.Local.Files[ "D:/b.sav" ]);
        Assert.Equal(2, vault.Versions.Count);
    }

    [Fact]
    public async Task Conflict_KeepLocal_ReplacesTheCloudVersion()
    {
        var (vault, a, b) = await ConflictOnB();

        b.Sync.Resolve(1, SaveSyncChoice.LOCAL);
        await b.Cycle();
        Assert.Equal(SaveCloudState.ON, b.Status("1").State);
        Assert.Equal(SaveBytes("1", 150), vault.Versions[ vault.Saves[ "1" ].Head! ].Content);

        await a.Cycle();
        Assert.Equal(SaveBytes("1", 150), a.Local.Files[ "D:/a.sav" ]);
    }

    [Fact]
    public async Task Conflict_UseCloud_ReplacesTheLocalFile()
    {
        var (vault, _, b) = await ConflictOnB();

        b.Sync.Resolve(1, SaveSyncChoice.CLOUD);
        await b.Cycle();
        Assert.Equal(SaveCloudState.ON, b.Status("1").State);
        Assert.Equal(SaveBytes("1", 200), b.Local.Files[ "D:/b.sav" ]);
        Assert.Equal(2, vault.Versions.Count);
    }

    private static async Task<(FakeVault, Pc, Pc)> ConflictOnB()
    {
        var (vault, a, b) = Setup();
        a.Local.Files[ "D:/a.sav" ] = SaveBytes("1", 100);
        b.Local.Files[ "D:/b.sav" ] = SaveBytes("1", 100);
        await a.Cycle();
        await b.Cycle();
        a.Local.Files[ "D:/a.sav" ] = SaveBytes("1", 200);
        await a.Cycle();
        b.Local.Files[ "D:/b.sav" ] = SaveBytes("1", 150);
        await b.Cycle();
        Assert.Equal(SaveCloudState.CONFLICT, b.Status("1").State);
        return (vault, a, b);
    }

    [Fact]
    public async Task PlayTimeWentDown_IsNotSent()
    {
        var (vault, a, _) = Setup();
        a.Local.Files[ "D:/a.sav" ] = SaveBytes("1", 100);
        await a.Cycle();

        a.Local.Files[ "D:/a.sav" ] = SaveBytes("1", 40, text: "older backup");
        await a.Cycle();

        Assert.Equal(SaveConflictKind.TIME, a.Status("1").ConflictKind);
        Assert.Single(vault.Versions);
    }

    [Fact]
    public async Task FirstContact_Different_AsksOnce()
    {
        var (vault, a, b) = Setup();
        a.Local.Files[ "D:/a.sav" ] = SaveBytes("1", 100);
        b.Local.Files[ "D:/b.sav" ] = SaveBytes("1", 90, text: "other copy");
        await a.Cycle();
        await b.Cycle();

        Assert.Equal(SaveConflictKind.FIRST, b.Status("1").ConflictKind);
        Assert.Single(vault.Versions);
    }

    [Fact]
    public async Task Package_TravelsWithTheData_AllTogether()
    {
        var (vault, a, b) = Setup();
        a.Local.Files[ "D:/a.sav" ] = SaveBytes("1", 100, owned: 10);
        b.Local.Files[ "D:/b.sav" ] = SaveBytes("1", 100, owned: 10);
        await a.Cycle();
        await b.Cycle();

        // A moves 3 pokémon out of the save into its storage, then "Save"
        a.Local.Files[ "D:/a.sav" ] = SaveBytes("1", 100, owned: 7);
        await a.SaveInPkvault("db with 3 more pokémon");

        var db = vault.Head!;
        Assert.Equal(2, vault.Versions.Count);
        Assert.Equal(db.Id, vault.Versions[ vault.Saves[ "1" ].Head! ].Package);
        Assert.Null(a.Cloud.Get().PendingLocalSaveAt);
        Assert.Equal(db.Id, a.Cloud.Get().LastBackupRecordId);
        // the cloud copy of the data carries no save
        Assert.Null(new ZipArchive(new MemoryStream(db.Content)).GetEntry("saves/1.sav"));

        await b.Cycle();
        var applied = Assert.Single(b.Local.Applied);
        Assert.NotNull(applied.Db);
        Assert.Equal("db with 3 more pokémon", DbText(b.Local.Db!));
        Assert.Equal(SaveBytes("1", 100, owned: 7), b.Local.Files[ "D:/b.sav" ]);
        Assert.Equal(db.Id, b.Cloud.Get().LastBackupRecordId);
        Assert.Equal("A", b.Sync.LastPull!.Device);
    }

    [Fact]
    public async Task Package_AgainstAGameChange_WaitsWhole_AndBlocksSave()
    {
        var (vault, a, b) = Setup();
        a.Local.Files[ "D:/a.sav" ] = SaveBytes("1", 100, owned: 10);
        b.Local.Files[ "D:/b.sav" ] = SaveBytes("1", 100, owned: 10);
        await a.Cycle();
        await b.Cycle();

        a.Local.Files[ "D:/a.sav" ] = SaveBytes("1", 100, owned: 7);
        await a.SaveInPkvault("db A");
        b.Local.Files[ "D:/b.sav" ] = SaveBytes("1", 170, owned: 10);   // played on B meanwhile
        await b.Cycle();

        var status = b.Status("1");
        Assert.Equal(SaveConflictKind.PACKAGE, status.ConflictKind);
        Assert.Equal(SaveChangedBy.PKVAULT, status.Cloud!.ChangedBy);
        Assert.Equal(SaveChangedBy.GAME, status.Local!.ChangedBy);
        Assert.True(b.Sync.SaveBlocked);
        // neither the data nor the save was written
        Assert.Empty(b.Local.Applied);

        // keep B: its save and its data replace the package
        b.Sync.Resolve(1, SaveSyncChoice.LOCAL);
        Assert.True(await b.Cycle());   // data must be sent
        await b.SaveInPkvault("db B");
        Assert.False(b.Sync.SaveBlocked);
        Assert.Equal("db B", DbText(vault.Head!.Content));
        Assert.Equal(SaveBytes("1", 170, owned: 10), vault.Versions[ vault.Saves[ "1" ].Head! ].Content);

        // A follows
        await a.Cycle();
        Assert.Equal("db B", DbText(a.Local.Db!));
        Assert.Equal(SaveBytes("1", 170, owned: 10), a.Local.Files[ "D:/a.sav" ]);
    }

    [Fact]
    public async Task Package_UseCloud_AppliesDataAndSave()
    {
        var (_, a, b) = Setup();
        a.Local.Files[ "D:/a.sav" ] = SaveBytes("1", 100, owned: 10);
        b.Local.Files[ "D:/b.sav" ] = SaveBytes("1", 100, owned: 10);
        await a.Cycle();
        await b.Cycle();
        a.Local.Files[ "D:/a.sav" ] = SaveBytes("1", 100, owned: 7);
        await a.SaveInPkvault("db A");
        b.Local.Files[ "D:/b.sav" ] = SaveBytes("1", 170, owned: 10);
        await b.Cycle();

        b.Sync.Resolve(1, SaveSyncChoice.CLOUD);
        await b.Cycle();

        Assert.Equal("db A", DbText(b.Local.Db!));
        Assert.Equal(SaveBytes("1", 100, owned: 7), b.Local.Files[ "D:/b.sav" ]);
        Assert.False(b.Sync.SaveBlocked);
    }

    [Fact]
    public async Task DataChangedOnBothComputers_IsAConflict()
    {
        var (vault, a, b) = Setup();
        await a.SaveInPkvault("db A1");
        await b.Cycle();
        Assert.Equal("db A1", DbText(b.Local.Db!));

        await a.SaveInPkvault("db A2");
        // B saved too, before receiving A2: not sent
        await b.SaveInPkvault("db B");
        Assert.Equal("db A2", DbText(vault.Head!.Content));

        await b.Cycle();
        var status = b.Sync.GetStatus();
        Assert.NotNull(status.DbConflict);
        Assert.Equal("A", status.DbConflict.CloudDevice);
        Assert.True(status.SaveBlocked);

        b.Sync.ResolveDb(SaveSyncChoice.CLOUD);
        await b.Cycle();
        Assert.Equal("db A2", DbText(b.Local.Db!));
        Assert.Null(b.Sync.GetStatus().DbConflict);
        Assert.Null(b.Cloud.Get().PendingLocalSaveAt);
    }

    [Fact]
    public async Task TurnedOff_NeitherSentNorImported_ThenDeletedStaysOff()
    {
        var (vault, a, b) = Setup();
        a.Local.Files[ "D:/a.sav" ] = SaveBytes("1", 100);
        await a.Cycle();

        await a.Sync.SetEnabled(a.Session, 1, false, Ct);
        a.Local.Files[ "D:/a.sav" ] = SaveBytes("1", 200);
        await a.Cycle();
        await b.Cycle();
        Assert.Single(vault.Versions);
        Assert.Empty(b.Local.Files);
        Assert.Equal(SaveCloudState.OFF, a.Status("1").State);

        await a.Sync.DeleteFromCloud(a.Session, 1, Ct);
        Assert.Empty(vault.Saves);
        await a.Cycle();
        Assert.Empty(vault.Versions);
        Assert.Equal(SaveCloudState.OFF, a.Status("1").State);

        // on again: a new first version
        await a.Sync.SetEnabled(a.Session, 1, true, Ct);
        await a.Cycle();
        Assert.Single(vault.Versions);
    }

    [Fact]
    public async Task DeletedOnAnotherComputerCloud_TurnsOffHere()
    {
        var (vault, a, b) = Setup();
        a.Local.Files[ "D:/a.sav" ] = SaveBytes("1", 100);
        b.Local.Files[ "D:/b.sav" ] = SaveBytes("1", 100);
        await a.Cycle();
        await b.Cycle();

        await a.Sync.SetEnabled(a.Session, 1, false, Ct);
        await a.Sync.DeleteFromCloud(a.Session, 1, Ct);
        await b.Cycle();
        await b.Cycle();

        Assert.Equal(SaveCloudState.OFF, b.Status("1").State);
        Assert.Empty(vault.Versions);
    }

    [Fact]
    public async Task RemovedHereWhileOn_ComesBack()
    {
        var (_, a, _) = Setup();
        a.Local.Files[ "D:/a.sav" ] = SaveBytes("1", 100);
        await a.Cycle();

        a.Local.Files.Clear();
        await a.Cycle();

        Assert.Equal(SaveBytes("1", 100), a.Local.Files[ "C:/A/PKVault/saves/a.sav" ]);
    }

    [Fact]
    public async Task FoundInEmulator_AsksBeforeImporting()
    {
        var (_, a, b) = Setup();
        a.Local.Files[ "D:/a.sav" ] = SaveBytes("1", 100);
        await a.Cycle();
        b.Local.Emulator[ "C:/melonDS/p.sav" ] = SaveBytes("1", 100);

        await b.Cycle();
        var status = b.Status("1");
        Assert.Equal(SaveCloudState.FOUND, status.State);
        Assert.Equal("C:/melonDS/p.sav", status.FoundPath);
        Assert.Empty(b.Local.Applied);

        await b.Sync.UseFound(1, use: true);
        await b.Cycle();
        Assert.Equal(SaveCloudState.ON, b.Status("1").State);   // same content: linked
        Assert.Empty(b.Local.Applied);
        Assert.True(b.Local.Files.ContainsKey("C:/melonDS/p.sav"));
    }

    [Fact]
    public async Task FoundInEmulator_Declined_ImportsIntoThePkvaultFolder()
    {
        var (_, a, b) = Setup();
        a.Local.Files[ "D:/a.sav" ] = SaveBytes("1", 100);
        await a.Cycle();
        b.Local.Emulator[ "C:/melonDS/p.sav" ] = SaveBytes("1", 100);
        await b.Cycle();

        await b.Sync.UseFound(1, use: false);
        await b.Cycle();
        Assert.True(b.Local.Files.ContainsKey("C:/B/PKVault/saves/a.sav"));
    }

    [Fact]
    public async Task CorruptDownload_IsNotApplied()
    {
        var (vault, a, b) = Setup();
        a.Local.Files[ "D:/a.sav" ] = SaveBytes("1", 100);
        await a.Cycle();

        vault.CorruptNext = true;
        await Assert.ThrowsAsync<CloudSyncException>(() => b.Cycle());
        Assert.Empty(b.Local.Applied);
    }

    [Fact]
    public async Task UploadRace_IsRefused_ThenAConflict()
    {
        var (vault, a, b) = Setup();
        a.Local.Files[ "D:/a.sav" ] = SaveBytes("1", 100);
        b.Local.Files[ "D:/b.sav" ] = SaveBytes("1", 100);
        await a.Cycle();
        await b.Cycle();

        a.Local.Files[ "D:/a.sav" ] = SaveBytes("1", 200);
        b.Local.Files[ "D:/b.sav" ] = SaveBytes("1", 210);
        await a.Cycle();
        await b.Cycle();

        Assert.Equal(2, vault.Versions.Count);
        Assert.Equal(SaveCloudState.CONFLICT, b.Status("1").State);
    }

    [Fact]
    public void StripSaves_KeepsEverythingButSaves()
    {
        var stripped = new ZipArchive(new MemoryStream(SaveSyncService.StripSaves(Snapshot("x"))));
        Assert.Equal([ "db/pkvault.db" ], stripped.Entries.Select(e => e.FullName));
    }
}
