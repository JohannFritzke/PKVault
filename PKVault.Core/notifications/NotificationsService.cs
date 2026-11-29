using PKVault.Core.Cloud;
using Serilog;

namespace PKVault.Core.Notifications;

/// <summary>
/// Bell notifications: events from the server (trades, friends) and from this computer (sync, backups), newest first.
/// "Read" = it was visible in the open bell dropdown; stored on the server, or locally for the local ones.
/// </summary>
public sealed class NotificationsService(CloudStore store, CloudAuthService auth, PocketBaseClient client, LocalNotificationStore local)
{
    public async Task<NotificationsDTO> GetAll(CancellationToken ct)
    {
        var items = local.GetAll();
        NotificationsError? serverError = null;

        var (token, error) = await GetToken(ct);
        if (token == null)
        {
            serverError = error;
        }
        else
        {
            try
            {
                items.AddRange(await client.GetNotifications(store.Get().ServerUrl, token, ct));
            }
            catch (Exception ex)
            {
                Log.Warning(ex, "Notifications: list failed");
                serverError = NotificationsError.SERVER;
            }
        }

        items = [ .. items.OrderByDescending(item => item.Created) ];
        return new(items, items.Count(item => !item.Read), serverError);
    }

    public async Task<NotificationsReadResultDTO> MarkRead(IReadOnlyCollection<string> ids, CancellationToken ct)
    {
        var count = local.MarkRead(ids.Where(id => id.StartsWith(LocalNotificationStore.IdPrefix)));

        var serverIds = ids.Where(id => !id.StartsWith(LocalNotificationStore.IdPrefix)).Take(100).ToList();
        if (serverIds.Count == 0)
            return new(count);

        var (token, _) = await GetToken(ct);
        if (token == null)
            return new(count);

        try
        {
            await client.MarkNotificationsRead(store.Get().ServerUrl, token, serverIds, ct);
            count += serverIds.Count;
        }
        catch (Exception ex)
        {
            // shown again as new: marked next time they are seen
            Log.Warning(ex, "Notifications: mark read failed");
        }
        return new(count);
    }

    private async Task<(string? Token, NotificationsError? Error)> GetToken(CancellationToken ct)
    {
        var config = store.Get();
        if (!config.IsLoggedIn)
            return (null, NotificationsError.NOT_LOGGED_IN);
        if (!config.IsApproved)
            return (null, NotificationsError.NOT_APPROVED);

        var token = await auth.GetValidToken(ct);
        return token == null
            ? (null, NotificationsError.NOT_LOGGED_IN)
            : (token, null);
    }
}
