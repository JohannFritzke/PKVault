using PKVault.Core.Friends;

namespace PKVault.Core.friends.routes;

/// <summary>
/// api/friends
/// </summary>
[Route("api/[controller]")]
public class FriendsController(FriendsService friendsService)
{
    /// <summary>Friends with online / away / offline, and the requests received and sent.</summary>
    [HttpGet("status")]
    public async Task<FriendsStatusDTO> Status()
    {
        return await friendsService.GetStatus(CancellationToken.None);
    }

    /// <summary>Approved users whose name contains the query, with the current user's relation to each.</summary>
    [HttpGet("search")]
    public async Task<FriendsSearchResultDTO> Search(string query)
    {
        return await friendsService.Search(query, CancellationToken.None);
    }

    /// <summary>Asks to be friends (accepts at once if that user already asked).</summary>
    [HttpPost("{userId}/request")]
    public async Task<FriendActionResultDTO> Request(string userId)
    {
        return await friendsService.Request(userId, CancellationToken.None);
    }

    [HttpPost("{userId}/accept")]
    public async Task<FriendActionResultDTO> Accept(string userId)
    {
        return await friendsService.Accept(userId, CancellationToken.None);
    }

    /// <summary>Declines a request, cancels one sent, or removes a friend.</summary>
    [HttpPost("{userId}/remove")]
    public async Task<FriendActionResultDTO> Remove(string userId)
    {
        return await friendsService.Remove(userId, CancellationToken.None);
    }

    /// <summary>The app is open (away = idle or hidden). Sent about every minute.</summary>
    [HttpPost("presence")]
    public async Task<FriendActionResultDTO> Presence(bool away)
    {
        await friendsService.SendPresence(away, CancellationToken.None);
        return new(true, null, null);
    }
}
