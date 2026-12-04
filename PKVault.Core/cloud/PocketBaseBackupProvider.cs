using Microsoft.Extensions.DependencyInjection;
using PKVault.Core.BackupProviders;
using PKVault.Core.Cloud.SaveSync;

namespace PKVault.Core.Cloud;

/// <summary>
/// Sends after-save snapshots to the user's PocketBase server: the PKVault data with the saves it changed,
/// as one package (docs/fork/save-sync.md, R8). Runs inside the cloud sync lock.
/// </summary>
public class PocketBaseBackupProvider(CloudStore store, CloudAuthService auth, IServiceProvider sp) : IBackupProvider
{
    public const string ProviderId = "pocketbase";

    public string Id => ProviderId;

    public bool IsEnabled() => auth.IsLoggedIn;

    public async Task Push(BackupArtifact artifact, CancellationToken cancellationToken)
    {
        var token = await auth.GetValidToken(cancellationToken)
            ?? throw new InvalidOperationException("Not logged in to the cloud");

        var config = store.Get();

        // remembered until the upload succeeds, so sync knows this computer has newer unsent data
        if (config.PendingLocalSaveAt == null || config.PendingLocalSaveAt < artifact.CreatedAt)
            config = store.Update(c => c with { PendingLocalSaveAt = artifact.CreatedAt });

        // kept as pending (above) and sent by the sync once the account is approved
        if (!config.IsApproved)
            throw new InvalidOperationException("Cloud account waiting for approval");

        var saveSync = sp.GetRequiredService<SaveSyncService>();
        await sp.GetRequiredService<CloudSyncService>().RunExclusive(async () =>
        {
            await saveSync.CommitPackage(new(config.ServerUrl, token, config.UserId!), artifact.Content, cancellationToken);
            return true;
        }, cancellationToken);
    }
}
