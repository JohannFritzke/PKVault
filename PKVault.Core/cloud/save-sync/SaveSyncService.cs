using System.IO.Compression;
using System.Security.Cryptography;
using Serilog;

namespace PKVault.Core.Cloud.SaveSync;

/// <summary>
/// Save sync with the server (docs/fork/save-sync.md). Runs inside the cloud sync lock:
/// <see cref="RunCycle"/> from the periodic sync, <see cref="CommitPackage"/> after a "Save" of PKVault.
/// The PKVault data (db) and the saves follow the same three-hash rules; a "Save" sends the db with
/// the saves it changed (package), applied together on the other computers.
/// </summary>
public sealed class SaveSyncService(PocketBaseClient client, SaveSyncStore store, CloudStore cloudStore, ISaveSyncLocal local)
{
    public record Session(string ServerUrl, string Token, string UserId);

    public record PullInfo(string Device, DateTime At);

    private readonly Lock gate = new();

    private SaveCloudStatusDTO[] statuses = [];
    private DbConflictDTO? dbConflict;
    private bool packageConflict;
    // changes only when sync wrote files here (the app reloads its data)
    private int revision;

    // user choices waiting for the next cycle / commit
    private readonly HashSet<string> forceLocal = [];
    private readonly HashSet<string> forceCloud = [];
    private bool forceLocalDb;
    private bool forceCloudDb;
    // R13: found in an emulator folder (save id -> path); declined = import into the PKVault folder instead
    private readonly Dictionary<string, string> found = [];
    private readonly HashSet<string> declinedFound = [];
    private readonly HashSet<string> imported = [];
    private readonly HashSet<string> sending = [];
    private readonly Dictionary<string, string> errors = [];
    // owned count of cloud versions, read once per version (choice modal)
    private readonly Dictionary<string, int> ownedByVersion = [];

    /// <summary>Last PKVault data received from another computer.</summary>
    public PullInfo? LastPull
    {
        get { lock (gate) return lastPull; }
    }
    private PullInfo? lastPull;

    public bool SaveBlocked
    {
        get { lock (gate) return dbConflict != null || packageConflict; }
    }

    /// <summary>A save in conflict cannot be changed by PKVault (no pokémon moved in or out).</summary>
    public bool IsReadOnly(uint saveId)
    {
        lock (gate)
            return statuses.Any(s => s.SaveId == saveId && s.State == SaveCloudState.CONFLICT);
    }

    public SaveSyncStatusDTO GetStatus()
    {
        lock (gate)
            return new(statuses, dbConflict != null || packageConflict, dbConflict, revision);
    }

    private sealed record Analysis(
        VaultState Vault,
        SaveSyncConfig Config,
        Dictionary<string, LocalSaveFile> Locals,
        Dictionary<string, CloudSave> Clouds,
        Dictionary<string, SaveSyncDecision> Decisions,
        bool DbLocalChanged,
        bool DbCloudChanged
    )
    {
        public bool Coupled(string saveId) =>
            Clouds.TryGetValue(saveId, out var cloud) && cloud.Head is { } head
            && (head.Package != null || Vault.Db?.Saves.Contains(head.Id) == true);

        public bool LocalChanged(string saveId) =>
            Locals.TryGetValue(saveId, out var l) && (!Config.Bases.TryGetValue(saveId, out var b) || b.Sha256 != l.Sha256);
    }

    private async Task<Analysis> Analyze(Session session, CancellationToken ct)
    {
        var vault = await client.GetVaultState(session.ServerUrl, session.Token, ct);
        var config = store.Get(session.UserId);
        var locals = (await local.ListSaves()).ToDictionary(s => s.SaveId);
        var clouds = vault.Saves.ToDictionary(s => s.SaveId);
        var cloudConfig = cloudStore.Get();

        var decisions = new Dictionary<string, SaveSyncDecision>();
        foreach (var id in locals.Keys.Union(clouds.Keys))
        {
            locals.TryGetValue(id, out var l);
            clouds.TryGetValue(id, out var c);
            config.Bases.TryGetValue(id, out var b);
            var decision = SaveSyncEngine.Decide(l?.Hash, b, c, config.Excluded.Contains(id));

            lock (gate)
            {
                var enabled = c?.Enabled ?? !config.Excluded.Contains(id);
                if (enabled && forceCloud.Contains(id) && c?.Head != null && l?.Sha256 != c.Head.Sha256)
                    decision = l == null ? SaveSyncDecision.IMPORT : SaveSyncDecision.DOWNLOAD;
                else if (enabled && forceLocal.Contains(id) && l != null && l.Sha256 != c?.Head?.Sha256)
                    decision = SaveSyncDecision.UPLOAD;
            }
            decisions[ id ] = decision;
        }

        return new(
            vault, config, locals, clouds, decisions,
            DbLocalChanged: cloudConfig.PendingLocalSaveAt != null,
            DbCloudChanged: vault.Db != null && vault.Db.Id != cloudConfig.LastBackupRecordId
        );
    }

    /// <returns>true when the PKVault data changed here and must be sent (the caller builds a snapshot: <see cref="CommitPackage"/>).</returns>
    public async Task<bool> RunCycle(Session session, CancellationToken ct)
    {
        var a = await Analyze(session, ct);
        bool localDb, cloudDb;
        lock (gate)
        {
            localDb = forceLocalDb;
            cloudDb = forceCloudDb;
        }

        // R9: PKVault data changed here and on another computer
        var dbConflictNow = a.DbCloudChanged && a.DbLocalChanged && !localDb && !cloudDb;

        // the user chose the cloud data: every save changed here goes back to the cloud version
        if (cloudDb)
        {
            foreach (var (id, l) in a.Locals)
            {
                if (a.Clouds.TryGetValue(id, out var c) && c.Enabled && c.Head != null && c.Head.Sha256 != l.Sha256)
                    a.Decisions[ id ] = SaveSyncDecision.DOWNLOAD;
            }
        }

        // R10: a save in conflict touched by a "Save" of PKVault (in the cloud, or here and not sent yet)
        var conflicts = a.Decisions.Where(d => SaveSyncEngine.IsConflict(d.Value)).Select(d => d.Key).ToList();
        var packageConflictNow = !dbConflictNow && !localDb && !cloudDb && conflicts.Any(id =>
            (a.DbCloudChanged && a.Coupled(id)) || (a.DbLocalChanged && a.LocalChanged(id)));

        // same content on both sides / deleted from the cloud
        var config = a.Config;
        foreach (var (id, decision) in a.Decisions)
        {
            if (decision == SaveSyncDecision.LINK)
                config = config.WithBase(id, ToBase(a.Clouds[ id ].Head!));
            else if (decision == SaveSyncDecision.CLOUD_DELETED)
                config = config.WithBase(id, null).WithExcluded(id, true);
        }
        if (config != a.Config)
            config = store.Update(session.UserId, _ => config);

        // R13: before importing, look for the save in the emulator folders
        var importIds = new List<string>();
        foreach (var id in a.Decisions.Where(d => d.Value == SaveSyncDecision.IMPORT).Select(d => d.Key))
        {
            bool declined, known;
            lock (gate)
            {
                declined = declinedFound.Contains(id) || forceCloud.Contains(id);
                known = found.ContainsKey(id);
            }
            if (known)
                continue;
            if (!declined && await local.FindInEmulators(id) is string path)
            {
                lock (gate)
                    found[ id ] = path;
                continue;
            }
            importIds.Add(id);
        }

        // downloads: all together (db + saves), never with pending actions (R3) or an open conflict on the data
        var waiting = new HashSet<string>();
        var pullDb = cloudDb || (a.DbCloudChanged && !a.DbLocalChanged);
        var downloadIds = a.Decisions.Where(d => d.Value == SaveSyncDecision.DOWNLOAD).Select(d => d.Key).ToList();
        if (pullDb || downloadIds.Count > 0 || importIds.Count > 0)
        {
            if (local.HasPendingActions() || dbConflictNow || packageConflictNow)
            {
                waiting.UnionWith(downloadIds);
                waiting.UnionWith(importIds);
            }
            else
            {
                config = await Download(session, a, config, pullDb, downloadIds, importIds, ct);
            }
        }

        // uploads of changes made by the game only (a "Save" of PKVault sends its saves with the data)
        if (!a.DbLocalChanged && !localDb)
        {
            foreach (var id in a.Decisions.Where(d => d.Value == SaveSyncDecision.UPLOAD).Select(d => d.Key))
                config = await UploadOne(session, a, config, id, ct);
        }

        var needsDbPush = localDb || (a.DbLocalChanged && !a.DbCloudChanged && !packageConflictNow);

        lock (gate)
        {
            dbConflict = dbConflictNow
                ? new(cloudStore.Get().PendingLocalSaveAt, a.Vault.Db!.Device, a.Vault.Db.Created)
                : null;
            packageConflict = packageConflictNow;
        }
        await BuildStatuses(session, a, config, waiting, packageConflictNow, ct);
        return needsDbPush;
    }

    /// <summary>
    /// After a "Save" of PKVault: sends the data (db) and the saves changed here, in one commit (R8).
    /// Nothing is sent while the data or one of these saves is in conflict: the next cycle shows it.
    /// </summary>
    public async Task CommitPackage(Session session, byte[] snapshotZip, CancellationToken ct)
    {
        var a = await Analyze(session, ct);
        bool localDb;
        lock (gate)
            localDb = forceLocalDb;

        if (a.DbCloudChanged && !localDb)
        {
            Log.Information("Save sync: data changed on another computer, package not sent (conflict)");
            return;
        }

        var members = new List<LocalSaveFile>();
        foreach (var (id, l) in a.Locals)
        {
            var decision = a.Decisions.GetValueOrDefault(id);
            if (decision == SaveSyncDecision.UPLOAD
                || (localDb && a.LocalChanged(id) && decision is SaveSyncDecision.CONFLICT or SaveSyncDecision.CONFLICT_TIME or SaveSyncDecision.FIRST_CONTACT))
                members.Add(l);
            else if (!localDb && a.LocalChanged(id) && SaveSyncEngine.IsConflict(decision))
            {
                Log.Information($"Save sync: save {id} in conflict, package not sent");
                return;
            }
        }

        var db = StripSaves(snapshotZip);
        var dbSha = Convert.ToHexStringLower(SHA256.HashData(db));
        var dbParent = localDb ? a.Vault.Db?.Id : cloudStore.Get().LastBackupRecordId;

        lock (gate)
            sending.UnionWith(members.Select(m => m.SaveId));
        try
        {
            var result = await client.CommitVault(
                session.ServerUrl, session.Token, local.Device, local.AppVersion,
                new VaultCommitDb(dbParent, db, dbSha),
                [ .. members.Select(m => ToCommit(m, a.Clouds.GetValueOrDefault(m.SaveId)?.Head?.Id)) ],
                ct
            );

            cloudStore.Update(c => c.UserId == session.UserId ? c with { LastBackupRecordId = result.Db!.Id, PendingLocalSaveAt = null } : c);
            store.Update(session.UserId, config =>
            {
                foreach (var (id, version) in result.Saves)
                    config = config.WithBase(id, ToBase(version)).WithExcluded(id, false);
                return config;
            });
            lock (gate)
            {
                forceLocalDb = false;
                forceLocal.ExceptWith(result.Saves.Keys);
                foreach (var id in result.Saves.Keys)
                    errors.Remove(id);
            }
            Log.Information($"Save sync: data sent with {members.Count} saves ({result.Db!.Id})");
        }
        catch (VaultConflictException ex)
        {
            Log.Information($"Save sync: package refused, {ex.Message}");
        }
        finally
        {
            lock (gate)
                sending.ExceptWith(members.Select(m => m.SaveId));
        }
    }

    // --- user choices (the caller runs a cycle after them)

    public async Task SetEnabled(Session session, uint saveId, bool enabled, CancellationToken ct)
    {
        var id = saveId.ToString();
        var vault = await client.GetVaultState(session.ServerUrl, session.Token, ct);
        if (vault.Saves.Any(s => s.SaveId == id))
            await client.SetSaveEnabled(session.ServerUrl, session.Token, id, enabled, ct);
        store.Update(session.UserId, c => c.WithExcluded(id, !enabled));
        Patch(saveId, enabled ? SaveCloudState.SENDING : SaveCloudState.OFF);
    }

    public async Task DeleteFromCloud(Session session, uint saveId, CancellationToken ct)
    {
        var id = saveId.ToString();
        await client.DeleteCloudSave(session.ServerUrl, session.Token, id, ct);
        store.Update(session.UserId, c => c.WithBase(id, null).WithExcluded(id, true));
        Patch(saveId, SaveCloudState.OFF);
    }

    /// <summary>Shown at once, until the next cycle builds the real status.</summary>
    private void Patch(uint saveId, SaveCloudState state)
    {
        lock (gate)
            statuses = [ .. statuses.Select(s => s.SaveId == saveId ? s with { State = state, ConflictKind = null, Local = null, Cloud = null } : s) ];
    }

    public void Resolve(uint saveId, SaveSyncChoice choice)
    {
        var id = saveId.ToString();
        lock (gate)
        {
            var status = statuses.FirstOrDefault(s => s.SaveId == saveId);
            if (status?.ConflictKind == SaveConflictKind.PACKAGE)
            {
                // the "Save" of PKVault goes with its saves: the data follows the same choice
                var ids = statuses.Where(s => s.ConflictKind == SaveConflictKind.PACKAGE).Select(s => s.SaveId.ToString());
                if (choice == SaveSyncChoice.LOCAL)
                {
                    forceLocalDb = true;
                    forceLocal.UnionWith(ids);
                }
                else
                {
                    forceCloudDb = true;
                    forceCloud.UnionWith(ids);
                }
            }
            else if (choice == SaveSyncChoice.LOCAL)
            {
                forceLocal.Add(id);
                forceCloud.Remove(id);
            }
            else
            {
                forceCloud.Add(id);
                forceLocal.Remove(id);
            }
        }
    }

    public void ResolveDb(SaveSyncChoice choice)
    {
        lock (gate)
        {
            forceLocalDb = choice == SaveSyncChoice.LOCAL;
            forceCloudDb = choice == SaveSyncChoice.CLOUD;
        }
    }

    /// <summary>R13: use the save file found in an emulator folder, or import the cloud version into the PKVault folder.</summary>
    public async Task UseFound(uint saveId, bool use)
    {
        var id = saveId.ToString();
        string? path;
        lock (gate)
        {
            found.Remove(id, out path);
            if (!use)
                declinedFound.Add(id);
            revision++;
        }
        if (use && path != null)
            await local.AddSavePath(path);
    }

    /// <summary>Forgets the choices of a logged out account.</summary>
    public void Reset()
    {
        lock (gate)
        {
            statuses = [];
            dbConflict = null;
            packageConflict = false;
            forceLocal.Clear();
            forceCloud.Clear();
            forceLocalDb = forceCloudDb = false;
            found.Clear();
            declinedFound.Clear();
            imported.Clear();
            errors.Clear();
        }
    }

    // --- steps

    private async Task<SaveSyncConfig> Download(
        Session session, Analysis a, SaveSyncConfig config, bool pullDb,
        List<string> downloadIds, List<string> importIds, CancellationToken ct
    )
    {
        byte[]? db = null;
        if (pullDb && a.Vault.Db is { } head)
        {
            db = await client.DownloadFile(session.ServerUrl, session.Token, PocketBaseClient.BackupsCollection, head.Id, head.File, ct);
            if (head.Sha256 != "" && Sha(db) != head.Sha256)
                throw new CloudSyncException(CloudSyncError.INVALID_BACKUP, "Downloaded data does not match its sha256");
        }

        var writes = new List<(string Path, byte[] Content)>();
        var newPaths = new List<string>();
        var bases = new Dictionary<string, SaveVersion>();
        foreach (var id in downloadIds.Concat(importIds))
        {
            var cloud = a.Clouds[ id ];
            var version = cloud.Head!;
            var content = await client.DownloadFile(session.ServerUrl, session.Token, PocketBaseClient.SaveVersionsCollection, version.Id, version.File, ct);

            // R6: same bytes as sent, and really this save
            if (Sha(content) != version.Sha256)
                throw new CloudSyncException(CloudSyncError.INVALID_BACKUP, $"Downloaded save {id} does not match its sha256");
            var info = await local.Inspect(content, cloud.FileName is { Length: > 0 } name ? name : "save.sav");
            if (info.SaveId != id)
                throw new CloudSyncException(CloudSyncError.INVALID_BACKUP, $"Downloaded save {id} is another save ({info.SaveId})");

            if (a.Locals.TryGetValue(id, out var l))
                writes.Add((l.Path, content));
            else
            {
                var path = local.ImportPath(cloud.FileName is { Length: > 0 } fileName ? fileName : $"{id}.sav");
                writes.Add((path, content));
                newPaths.Add(path);
            }
            bases[ id ] = version;
        }

        await local.Apply(new(db, writes, newPaths));

        if (db != null)
            cloudStore.Update(c => c.UserId == session.UserId ? c with { LastBackupRecordId = a.Vault.Db!.Id, PendingLocalSaveAt = null } : c);
        config = store.Update(session.UserId, c =>
        {
            foreach (var (id, version) in bases)
                c = c.WithBase(id, ToBase(version)).WithExcluded(id, false);
            return c;
        });

        lock (gate)
        {
            if (db != null)
            {
                forceCloudDb = false;
                lastPull = new(a.Vault.Db!.Device, a.Vault.Db.Created);
            }
            forceCloud.ExceptWith(bases.Keys);
            imported.UnionWith(importIds);
            revision++;
        }
        Log.Information($"Save sync: applied {(db != null ? "data + " : "")}{downloadIds.Count} saves, {importIds.Count} imported");
        return config;
    }

    private async Task<SaveSyncConfig> UploadOne(Session session, Analysis a, SaveSyncConfig config, string id, CancellationToken ct)
    {
        var l = a.Locals[ id ];
        lock (gate)
            sending.Add(id);
        try
        {
            var result = await client.CommitVault(
                session.ServerUrl, session.Token, local.Device, local.AppVersion,
                null, [ ToCommit(l, a.Clouds.GetValueOrDefault(id)?.Head?.Id) ], ct
            );
            config = store.Update(session.UserId, c => c.WithBase(id, ToBase(result.Saves[ id ])).WithExcluded(id, false));
            lock (gate)
            {
                forceLocal.Remove(id);
                errors.Remove(id);
            }
        }
        catch (VaultConflictException ex)
        {
            // another computer sent a version meanwhile: the next cycle sees it
            Log.Information($"Save sync: save {id} refused, {ex.Message}");
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            Log.Warning(ex, $"Save sync: save {id} upload failed");
            lock (gate)
                errors[ id ] = ex.Message;
        }
        finally
        {
            lock (gate)
                sending.Remove(id);
        }
        return config;
    }

    private async Task BuildStatuses(Session session, Analysis a, SaveSyncConfig config, HashSet<string> waiting, bool packageConflictNow, CancellationToken ct)
    {
        var list = new List<SaveCloudStatusDTO>();
        foreach (var (id, decision) in a.Decisions)
        {
            if (!uint.TryParse(id, out var saveId))
                continue;
            a.Locals.TryGetValue(id, out var l);
            a.Clouds.TryGetValue(id, out var c);
            string? foundPath, error;
            bool isSending, isImported;
            lock (gate)
            {
                found.TryGetValue(id, out foundPath);
                errors.TryGetValue(id, out error);
                isSending = sending.Contains(id);
                isImported = imported.Contains(id);
            }

            var conflict = decision switch
            {
                SaveSyncDecision.CONFLICT => SaveConflictKind.GAME,
                SaveSyncDecision.CONFLICT_TIME => SaveConflictKind.TIME,
                SaveSyncDecision.FIRST_CONTACT => SaveConflictKind.FIRST,
                _ => (SaveConflictKind?)null,
            };
            if (conflict != null && packageConflictNow && ((a.DbCloudChanged && a.Coupled(id)) || (a.DbLocalChanged && a.LocalChanged(id))))
                conflict = SaveConflictKind.PACKAGE;

            var state = decision switch
            {
                _ when foundPath != null && l == null => SaveCloudState.FOUND,
                _ when conflict != null => SaveCloudState.CONFLICT,
                SaveSyncDecision.DISABLED or SaveSyncDecision.EXCLUDED or SaveSyncDecision.CLOUD_DELETED => SaveCloudState.OFF,
                _ when error != null => SaveCloudState.ERROR,
                _ when isSending => SaveCloudState.SENDING,
                _ when waiting.Contains(id) => SaveCloudState.WAITING,
                _ => SaveCloudState.ON,
            };

            SaveSyncSideDTO? localSide = null, cloudSide = null;
            if (state == SaveCloudState.CONFLICT)
            {
                localSide = new(l!.PlayTime, l.LastWriteTime, l.OwnedCount, local.Device,
                    a.DbLocalChanged && a.LocalChanged(id) ? SaveChangedBy.PKVAULT : SaveChangedBy.GAME, l.Path);
                cloudSide = c?.Head is { } h
                    ? new(h.PlayTime, h.Created, await CloudOwnedCount(session, c, ct), h.Device,
                        a.Coupled(id) ? SaveChangedBy.PKVAULT : SaveChangedBy.GAME, null)
                    : null;
            }

            list.Add(new(
                SaveId: saveId,
                State: state,
                ConflictKind: state == SaveCloudState.CONFLICT ? conflict : null,
                CloudUpdatedAt: c?.Head?.Created,
                CloudDevice: c?.Head?.Device,
                ErrorDetail: error,
                FoundPath: foundPath,
                Imported: isImported,
                Local: localSide,
                Cloud: cloudSide,
                Version: c?.Version ?? l?.Version ?? 0,
                Generation: c?.Generation ?? l?.Generation ?? 0,
                TrainerName: c?.TrainerName ?? l?.TrainerName ?? "",
                Tid: c?.Tid ?? l?.Tid ?? 0
            ));
        }

        lock (gate)
        {
            statuses = [ .. list.OrderBy(s => s.SaveId) ];
        }
    }

    private async Task<int?> CloudOwnedCount(Session session, CloudSave cloud, CancellationToken ct)
    {
        var head = cloud.Head!;
        lock (gate)
        {
            if (ownedByVersion.TryGetValue(head.Id, out var known))
                return known;
        }
        try
        {
            var content = await client.DownloadFile(session.ServerUrl, session.Token, PocketBaseClient.SaveVersionsCollection, head.Id, head.File, ct);
            var info = await local.Inspect(content, cloud.FileName is { Length: > 0 } name ? name : "save.sav");
            lock (gate)
                ownedByVersion[ head.Id ] = info.OwnedCount;
            return info.OwnedCount;
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            Log.Warning(ex, $"Save sync: cannot read cloud version {head.Id}");
            return null;
        }
    }

    private static VaultCommitSave ToCommit(LocalSaveFile l, string? parent) => new(
        l.SaveId, parent, l.Content, l.Sha256, l.PlayTime, l.Version, l.Generation, l.TrainerName, l.Tid, l.FileName
    );

    private static SaveBase ToBase(SaveVersion version) => new(version.Id, version.Sha256, version.PlayTime);

    private static string Sha(byte[] content) => Convert.ToHexStringLower(SHA256.HashData(content));

    /// <summary>The cloud copy of the PKVault data carries no save: saves travel as their own versions.</summary>
    public static byte[] StripSaves(byte[] zip)
    {
        using var input = new ZipArchive(new MemoryStream(zip), ZipArchiveMode.Read);
        using var output = new MemoryStream();
        using (var archive = new ZipArchive(output, ZipArchiveMode.Create, true))
        {
            foreach (var entry in input.Entries)
            {
                if (entry.FullName.Replace('\\', '/').StartsWith("saves/", StringComparison.Ordinal))
                    continue;
                var copy = archive.CreateEntry(entry.FullName, CompressionLevel.Optimal);
                using var from = entry.Open();
                using var to = copy.Open();
                from.CopyTo(to);
            }
        }
        return output.ToArray();
    }
}
