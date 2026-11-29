namespace PKVault.Core.Friends;

public enum FriendPresence
{
    ONLINE,
    /// <summary>App open but idle or hidden.</summary>
    AWAY,
    OFFLINE,
}

/// <summary>How the current user relates to someone found by a search.</summary>
public enum FriendRelation
{
    NONE,
    FRIEND,
    /// <summary>The current user asked, waiting for an answer.</summary>
    SENT,
    /// <summary>That user asked the current user.</summary>
    RECEIVED,
}

public enum FriendsError
{
    NOT_LOGGED_IN,
    /// <summary>The server owner has not approved this account (or blocked it).</summary>
    NOT_APPROVED,
    SERVER,
}

public record FriendDTO(
    string UserId,
    string Name,
    FriendPresence Status,
    /// <summary>When the friend's app last said it was open (null = never).</summary>
    DateTime? LastSeen,
    /// <summary>Since when the friend is away (AWAY only).</summary>
    DateTime? AwaySince
);

public record FriendRequestDTO(string UserId, string Name, DateTime Created);

public record FriendsStatusDTO(
    bool LoggedIn,
    List<FriendDTO> Friends,
    /// <summary>Requests other users sent to the current user.</summary>
    List<FriendRequestDTO> Received,
    /// <summary>Requests of the current user, waiting for an answer.</summary>
    List<FriendRequestDTO> Sent,
    FriendsError? Error,
    string? ErrorDetail
);

public record FriendSearchUserDTO(string UserId, string Name, FriendRelation Relation);

public record FriendsSearchResultDTO(List<FriendSearchUserDTO> Users, FriendsError? Error, string? ErrorDetail);

public record FriendActionResultDTO(bool Success, FriendsError? Error, string? ErrorDetail);
