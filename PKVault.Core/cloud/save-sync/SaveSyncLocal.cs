using System.Security.Cryptography;
using Microsoft.Extensions.DependencyInjection;
using PKVault.Core.SaveDiscovery;
using Serilog;

namespace PKVault.Core.Cloud.SaveSync;

/// <summary>The real computer for <see cref="SaveSyncService"/>: loaded saves, files, session and settings.</summary>
public sealed class SaveSyncLocal(IServiceProvider sp) : ISaveSyncLocal
{
    public const string BackupName = "before_cloud_sync";
    public const string ImportFolder = "saves";
    private static readonly TimeSpan ScanTimeout = TimeSpan.FromSeconds(60);

    public string Device { get; init; } = Environment.MachineName;
    public string AppVersion { get; init; } = SettingsService.GetBuildInfo().Version;

    private ISavesLoadersService Loaders => sp.GetRequiredService<ISavesLoadersService>();
    private IFileIOService Files => sp.GetRequiredService<IFileIOService>();

    public async Task<IReadOnlyList<LocalSaveFile>> ListSaves()
    {
        var list = new List<LocalSaveFile>();
        // main file of each save only (R11)
        foreach (var save in Loaders.GetSaveById().Values)
        {
            var path = save.Metadata.FilePath;
            if (string.IsNullOrEmpty(path) || !Files.Exists(path))
                continue;

            // the file on disk, not the loaded save: the game may have written it since
            var content = await Files.ReadBytes(path);
            SaveWrapper disk;
            try
            {
                disk = await Loaders.CheckSaveData(content, Path.GetFileName(path), overwrite: true);
            }
            catch (Exception ex)
            {
                Log.Warning(ex, $"Save sync: cannot read {path}, skipped");
                continue;
            }

            list.Add(new(
                SaveId: disk.Id.ToString(),
                Path: path,
                Content: content,
                Sha256: Convert.ToHexStringLower(SHA256.HashData(content)),
                PlayTime: disk.PlayTimeInSeconds,
                Version: (int)disk.Version,
                Generation: disk.Generation,
                TrainerName: disk.OT,
                Tid: (int)disk.TID,
                OwnedCount: disk.GetAllPKM().Count,
                LastWriteTime: Files.GetLastWriteTimeUtc(path)
            ));
        }
        return list;
    }

    public async Task<SaveFileInfo> Inspect(byte[] content, string fileName)
    {
        var save = await Loaders.CheckSaveData(content, fileName, overwrite: true);
        return new(save.Id.ToString(), save.PlayTimeInSeconds, save.GetAllPKM().Count);
    }

    public bool HasPendingActions()
    {
        try
        {
            return !sp.GetRequiredService<ISessionService>().HasEmptyActionList();
        }
        catch (Exception)
        {
            // session not ready yet
            return true;
        }
    }

    public Task<string?> FindInEmulators(string saveId)
    {
        using var cts = new CancellationTokenSource(ScanTimeout);
        var result = sp.GetRequiredService<SaveDiscoveryService>().Discover(null, cts.Token);
        var match = result.Saves.FirstOrDefault(s =>
            s.SaveId.ToString() == saveId && !s.AlreadyAdded && s.IsDuplicateOf == null);
        return Task.FromResult(match?.Path);
    }

    public string ImportPath(string fileName)
    {
        var folder = MatcherUtil.NormalizePath(Path.Combine(SettingsService.AppDirectory, ImportFolder));
        var name = Path.GetFileName(fileName);
        var path = MatcherUtil.NormalizePath(Path.Combine(folder, name));
        // never over another file
        for (var i = 2; Files.Exists(path); i++)
            path = MatcherUtil.NormalizePath(Path.Combine(folder, $"{Path.GetFileNameWithoutExtension(name)} ({i}){Path.GetExtension(name)}"));
        return path;
    }

    public async Task Apply(SaveSyncApply apply)
    {
        var backupService = sp.GetRequiredService<BackupService>();
        var sessionService = sp.GetRequiredService<ISessionService>();
        var settingsService = sp.GetRequiredService<ISettingsService>();
        var fileIO = Files;
        var flags = new DataUpdateFlags();

        // checked before anything is written
        var plan = apply.Db != null
            ? await CloudBackupApplier.BuildPlan(apply.Db, sessionService.MainDbPath, Loaders, includeSaves: false)
            : null;

        // R5: everything replaced here stays in a local backup
        var safeBackupTime = await backupService.CreateBackup(BackupName, flags);

        try
        {
            if (plan != null)
            {
                fileIO.Delete(sessionService.MainDbPath);
                DataNormalizeAction.GetLegacyFilepaths(settingsService.GetSettings().GetDbPath())
                    .ForEach(filepath => fileIO.Delete(filepath));
                foreach (var (target, content) in plan.Files)
                    await fileIO.WriteBytes(target, content);
            }

            // R6: written next to the target, then swapped
            foreach (var (path, content) in apply.Saves)
            {
                var dir = Path.GetDirectoryName(path);
                if (!string.IsNullOrEmpty(dir))
                    fileIO.CreateDirectoryIfAny(dir);
                var temp = path + ".pkvault-download";
                await fileIO.WriteBytes(temp, content);
                fileIO.Move(temp, path, overwrite: true);
            }

            if (apply.NewSavePaths.Count > 0)
            {
                var settings = settingsService.GetSettings().SettingsMutable;
                await settingsService.UpdateSettings(
                    settings with { SAVE_GLOBS = [ .. settings.SAVE_GLOBS, .. apply.NewSavePaths ] },
                    restartSession: false, scanSaves: false, flags
                );
            }

            Loaders.Clear();
            await sessionService.StartNewSession(checkInitialActions: true, flags);
        }
        catch (Exception ex)
        {
            Log.Error(ex, "Save sync: apply failed, rollback to the local safety backup");
            await backupService.RestoreBackup(safeBackupTime, withSafeBackup: false, flags);
            throw;
        }
    }

    public async Task AddSavePath(string path)
    {
        var settingsService = sp.GetRequiredService<ISettingsService>();
        var (saveGlobs, addedPaths) = sp.GetRequiredService<SaveDiscoveryService>().PrepareAddPaths([ path ]);
        if (addedPaths.Length == 0)
            return;

        var flags = new DataUpdateFlags();
        var settingsMutable = settingsService.GetSettings().SettingsMutable with { SAVE_GLOBS = saveGlobs };
        var (restartSession, scanSaves) = settingsService.GetUpdateDiff(settingsMutable, flags);
        await settingsService.UpdateSettings(settingsMutable, restartSession, scanSaves, flags);
    }
}
