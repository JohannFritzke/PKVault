using System.IO.Abstractions;
using Serilog;

namespace PKVault.Core.SampleSave;

/// <summary>
/// fork: the Emerald sample save is only for development. Installs of 3.0.0 still have it
/// in their save list and app folder: at start (release builds) it is backed up, removed
/// from the list and deleted. Never throws: a failure only skips the cleanup.
/// </summary>
public sealed class SampleSaveCleanup(ISettingsService settingsService, IFileSystem fileSystem, Func<Task> createBackup)
{
    public const string BackupName = "backup_before_sample_cleanup";

    /// <returns>true when the sample save was removed.</returns>
    public async Task<bool> Run()
    {
        try
        {
            var settings = settingsService.GetSettings().SettingsMutable;
            if (!settings.SAVE_GLOBS.Contains(SettingsService.DefaultSavePath))
                return false;

            var path = FileIOService.NormalizePath(SettingsService.DefaultSavePath);
            var fileExists = fileSystem.File.Exists(path);

            // the backup holds every save of the list, the sample included
            if (fileExists)
                await createBackup();

            await settingsService.UpdateSettings(
                settings with { SAVE_GLOBS = [ .. settings.SAVE_GLOBS.Where(glob => glob != SettingsService.DefaultSavePath) ] },
                restartSession: false,
                scanSaves: true,
                new()
            );

            if (fileExists)
                fileSystem.File.Delete(path);

            Log.Information("Sample save removed from the save list and the app folder");
            return true;
        }
        catch (Exception ex)
        {
            Log.Warning(ex, "Sample save cleanup failed, skipped");
            return false;
        }
    }
}
