using Microsoft.Extensions.DependencyInjection;
using PKVault.Core.BackupProviders;
using PKVault.Core.Notifications;
using PKVault.Core.Trades;
using Serilog;

namespace PKVault.Core.Cloud;

/// <summary>
/// Automatic sync with the server: PKVault data and saves follow the rules of docs/fork/save-sync.md (<see cref="SaveSync.SaveSyncService"/>).
/// Runs when the app asks for the cloud status (at most every <see cref="Interval"/>), after login, or on demand.
/// Never runs while an upload is in progress; with unsaved actions nothing is downloaded.
/// </summary>
public sealed class CloudSyncService(
    CloudStore store, CloudAuthService auth, IServiceProvider sp, TimeProvider timeProvider
) : IDisposable
{
    public static readonly TimeSpan Interval = TimeSpan.FromMinutes(2);
    private static readonly TimeSpan RunTimeout = TimeSpan.FromMinutes(10);

    private readonly SemaphoreSlim running = new(1, 1);
    private readonly Lock gate = new();
    private DateTimeOffset lastRunAt = DateTimeOffset.MinValue;

    private CloudSyncState state = CloudSyncState.IDLE;
    private DateTime? lastSyncAt;
    private string? lastPulledDevice;
    private DateTime? lastPulledBackupAt;
    private int lastPulledSavesSkipped;
    private int revision;
    private CloudSyncError? error;
    private string? errorDetail;

    /// <summary>Overridable for tests.</summary>
    public Func<Task> PushSnapshot { get; set; } = null!;
    /// <summary>Runs after each successful sync, with the sync lock held. Default: store pokémon received by trade.</summary>
    public Func<string, CancellationToken, Task>? AfterSync { get; set; }

    public CloudSyncStatus GetStatus()
    {
        lock (gate)
        {
            return new(state, lastSyncAt, lastPulledDevice, lastPulledBackupAt, lastPulledSavesSkipped, revision, error, errorDetail);
        }
    }

    public record CloudSyncStatus(
        CloudSyncState State, DateTime? LastSyncAt, string? LastPulledDevice, DateTime? LastPulledBackupAt,
        int LastPulledSavesSkipped, int Revision, CloudSyncError? Error, string? ErrorDetail
    );

    /// <summary>Starts a sync in the background when the last one is old enough (or always with force).</summary>
    public void Trigger(bool force = false)
    {
        lock (gate)
        {
            var now = timeProvider.GetUtcNow();
            if (!force && now - lastRunAt < Interval)
                return;
            lastRunAt = now;
        }
        _ = Task.Run(Run);
    }

    public async Task Run()
    {
        if (!await running.WaitAsync(0))
            return;

        using var cts = new CancellationTokenSource(RunTimeout);
        try
        {
            if (!auth.IsLoggedIn)
            {
                SetState(CloudSyncState.IDLE);
                return;
            }

            var dispatcher = sp.GetService<BackupProviderDispatcher>();
            if (dispatcher != null && !dispatcher.IsIdle)
                return;     // an upload is running, check again later

            // uploads go on, downloads wait for the actions to be saved or undone
            SetState(HasNoPendingActions() ? CloudSyncState.CHECKING : CloudSyncState.WAITING_LOCAL_CHANGES);

            var token = await auth.GetValidToken(cts.Token);
            if (token == null)
            {
                SetState(CloudSyncState.IDLE);
                return;
            }

            // not approved by the server owner (yet): nothing to send or receive
            if (await auth.RefreshAccountStatus(token, cts.Token) != CloudAccountStatus.APPROVED)
            {
                SetState(CloudSyncState.WAITING_APPROVAL);
                return;
            }

            var config = store.Get();
            var saveSync = sp.GetRequiredService<SaveSync.SaveSyncService>();
            var pulledBefore = saveSync.LastPull;
            var needsPush = await saveSync.RunCycle(new(config.ServerUrl, token, config.UserId!), cts.Token);

            if (saveSync.LastPull is { } pull && pull != pulledBefore)
            {
                lock (gate)
                {
                    revision++;
                    lastPulledDevice = pull.Device;
                    lastPulledBackupAt = pull.At;
                    lastPulledSavesSkipped = 0;
                }
                sp.GetService<LocalNotificationStore>()?.Add(NotificationKind.CLOUD_PULLED, actorName: pull.Device);
            }

            // PKVault data saved here and not sent yet: a snapshot goes to the backup providers (save sync package)
            if (needsPush)
                await (PushSnapshot?.Invoke() ?? DefaultPushSnapshot());

            // after a pull, so received pokémon go into the newest data
            if (AfterSync != null)
                await AfterSync(token, cts.Token);
            else if (sp.GetService<TradeService>() is TradeService trades)
                await trades.ClaimPending(token, cts.Token);

            lock (gate)
            {
                state = CloudSyncState.IDLE;
                lastSyncAt = timeProvider.GetUtcNow().UtcDateTime;
                error = null;
                errorDetail = null;
            }
        }
        catch (Exception ex)
        {
            Log.Warning(ex, "Cloud sync failed");
            bool newError;
            lock (gate)
            {
                // only when it starts failing: not again every 2 minutes while offline
                newError = state != CloudSyncState.ERROR;
                state = CloudSyncState.ERROR;
                error = ex is CloudSyncException syncEx ? syncEx.Error : CloudSyncError.SERVER;
                errorDetail = ex.Message;
            }
            if (newError)
                sp.GetService<LocalNotificationStore>()?.Add(NotificationKind.CLOUD_SYNC_FAILED, detail: ex.Message);
        }
        finally
        {
            running.Release();
        }
    }

    /// <summary>
    /// Runs work that changes local data and the server (trades), never at the same time as a sync.
    /// </summary>
    public async Task<T> RunExclusive<T>(Func<Task<T>> work, CancellationToken ct)
    {
        await running.WaitAsync(ct);
        try
        {
            return await work();
        }
        finally
        {
            running.Release();
        }
    }

    private Task DefaultPushSnapshot()
    {
        var backupService = sp.GetService<BackupService>();
        return backupService == null ? Task.CompletedTask : BackupProviderHook.AfterSave(sp, backupService);
    }

    private bool HasNoPendingActions()
    {
        try
        {
            var session = sp.GetService<ISessionService>();
            return session == null || session.HasEmptyActionList();
        }
        catch (Exception)
        {
            // session not ready yet
            return false;
        }
    }

    private void SetState(CloudSyncState next)
    {
        lock (gate)
        {
            state = next;
        }
    }

    public void Dispose() => running.Dispose();
}
