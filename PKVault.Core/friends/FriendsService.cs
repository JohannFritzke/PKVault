using PKVault.Core.Cloud;
using Serilog;

namespace PKVault.Core.Friends;

/// <summary>
/// Friends list on the PocketBase server: requests, accept, remove, and online / away / offline.
/// Trades and gifts are only allowed between friends (checked by the server).
/// </summary>
public sealed class FriendsService(CloudStore store, CloudAuthService auth, PocketBaseClient client)
{
    public async Task<FriendsStatusDTO> GetStatus(CancellationToken ct)
    {
        var (token, error) = await GetToken(ct);
        if (token == null)
            return new(error != FriendsError.NOT_LOGGED_IN, [], [], [], error, null);

        try
        {
            return await client.GetFriends(store.Get().ServerUrl, token, ct);
        }
        catch (Exception ex)
        {
            Log.Warning(ex, "Friends: status failed");
            return new(true, [], [], [], FriendsError.SERVER, ex.Message);
        }
    }

    public async Task<FriendsSearchResultDTO> Search(string query, CancellationToken ct)
    {
        query = query.Trim();
        if (query.Length == 0)
            return new([], null, null);

        var (token, error) = await GetToken(ct);
        if (token == null)
            return new([], error, null);

        try
        {
            return new(await client.SearchUsers(store.Get().ServerUrl, token, query, ct), null, null);
        }
        catch (Exception ex)
        {
            Log.Warning(ex, "Friends: search failed");
            return new([], FriendsError.SERVER, ex.Message);
        }
    }

    public Task<FriendActionResultDTO> Request(string userId, CancellationToken ct) => Action(userId, "request", ct);

    public Task<FriendActionResultDTO> Accept(string userId, CancellationToken ct) => Action(userId, "accept", ct);

    /// <summary>Declines a request, cancels one sent, or removes a friend.</summary>
    public Task<FriendActionResultDTO> Remove(string userId, CancellationToken ct) => Action(userId, "remove", ct);

    /// <summary>The app is open; <paramref name="away"/> when it is idle or hidden. Errors are ignored (sent again soon).</summary>
    public async Task SendPresence(bool away, CancellationToken ct)
    {
        var (token, _) = await GetToken(ct);
        if (token == null)
            return;

        try
        {
            await client.SendPresence(store.Get().ServerUrl, token, away, ct);
        }
        catch (Exception ex)
        {
            Log.Debug(ex, "Friends: presence failed");
        }
    }

    private async Task<FriendActionResultDTO> Action(string userId, string action, CancellationToken ct)
    {
        var (token, error) = await GetToken(ct);
        if (token == null)
            return new(false, error, null);

        try
        {
            await client.FriendAction(store.Get().ServerUrl, token, userId, action, ct);
            return new(true, null, null);
        }
        catch (Exception ex)
        {
            Log.Warning(ex, "Friends: {Action} failed", action);
            return new(false, FriendsError.SERVER, ex.Message);
        }
    }

    private async Task<(string? Token, FriendsError? Error)> GetToken(CancellationToken ct)
    {
        var config = store.Get();
        if (!config.IsLoggedIn)
            return (null, FriendsError.NOT_LOGGED_IN);
        if (!config.IsApproved)
            return (null, FriendsError.NOT_APPROVED);

        var token = await auth.GetValidToken(ct);
        return token == null
            ? (null, FriendsError.NOT_LOGGED_IN)
            : (token, null);
    }
}
