using Microsoft.Extensions.DependencyInjection;

namespace PKVault.Core.Cloud.SaveSync;

/// <summary>Refuses a "Save" of PKVault while the cloud has a conflict on what it would write (R9, R10).</summary>
public static class SaveSyncGuard
{
    public static void EnsureCanSave(IServiceProvider sp, ISavesLoadersService loaders)
    {
        if (sp.GetService<SaveSyncService>() is not SaveSyncService sync)
            return;

        if (sync.SaveBlocked)
            throw new InvalidOperationException("Save blocked: conflicting changes between this computer and another device");

        var touched = loaders.GetAllLoaders()
            .Where(l => l.HasWritten && sync.IsReadOnly(l.Save.Id))
            .Select(l => l.Save.Id)
            .ToList();
        if (touched.Count > 0)
            throw new InvalidOperationException($"Save blocked: save {string.Join(", ", touched)} is in conflict with the cloud");
    }
}
