using PKVault.Core.Cloud;
using PKVault.Core.Cloud.SaveSync;

namespace PKVault.Core.cloud.savesync.routes;

/// <summary>
/// api/save-sync: saves in the cloud (docs/fork/save-sync.md).
/// Choices are applied by the next sync, started at once.
/// </summary>
[Route("api/save-sync")]
public class SaveSyncController(SaveSyncService saveSync, CloudSyncService cloudSync, CloudAuthService auth, CloudStore store)
{
    [HttpGet("status")]
    public SaveSyncStatusDTO Status()
    {
        return saveSync.GetStatus();
    }

    /// <summary>On or off for the account: off stops sending, the cloud versions stay.</summary>
    [HttpPost("saves/{saveId}/enabled")]
    public async Task<SaveSyncStatusDTO> Enabled(uint saveId, SaveSyncEnabledRequestDTO request)
    {
        var session = await GetSession();
        await cloudSync.RunExclusive(async () =>
        {
            await saveSync.SetEnabled(session, saveId, request.Enabled, CancellationToken.None);
            return true;
        }, CancellationToken.None);
        cloudSync.Trigger(force: true);
        return saveSync.GetStatus();
    }

    /// <summary>Deletes the cloud versions of a save turned off. The file on this computer is not touched.</summary>
    [HttpDelete("saves/{saveId}")]
    public async Task<SaveSyncStatusDTO> DeleteFromCloud(uint saveId)
    {
        var session = await GetSession();
        await cloudSync.RunExclusive(async () =>
        {
            await saveSync.DeleteFromCloud(session, saveId, CancellationToken.None);
            return true;
        }, CancellationToken.None);
        cloudSync.Trigger(force: true);
        return saveSync.GetStatus();
    }

    [HttpPost("saves/{saveId}/resolve")]
    public SaveSyncStatusDTO Resolve(uint saveId, SaveSyncResolveRequestDTO request)
    {
        saveSync.Resolve(saveId, request.Choice);
        cloudSync.Trigger(force: true);
        return saveSync.GetStatus();
    }

    /// <summary>Conflict on the PKVault data (storage): keep this computer's or use the cloud's.</summary>
    [HttpPost("db/resolve")]
    public SaveSyncStatusDTO ResolveDb(SaveSyncResolveRequestDTO request)
    {
        saveSync.ResolveDb(request.Choice);
        cloudSync.Trigger(force: true);
        return saveSync.GetStatus();
    }

    /// <summary>R13: use the save file found in an emulator folder, or import the cloud version into the PKVault folder.</summary>
    [HttpPost("saves/{saveId}/found")]
    public async Task<SaveSyncStatusDTO> Found(uint saveId, SaveSyncFoundRequestDTO request)
    {
        await cloudSync.RunExclusive(async () =>
        {
            await saveSync.UseFound(saveId, request.Use);
            return true;
        }, CancellationToken.None);
        cloudSync.Trigger(force: true);
        return saveSync.GetStatus();
    }

    private async Task<SaveSyncService.Session> GetSession()
    {
        var token = await auth.GetValidToken(CancellationToken.None)
            ?? throw new InvalidOperationException("Not logged in to the cloud");
        var config = store.Get();
        return new(config.ServerUrl, token, config.UserId!);
    }
}
