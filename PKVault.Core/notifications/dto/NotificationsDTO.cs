using PKVault.Core.Trades;

namespace PKVault.Core.Notifications;

public enum NotificationKind
{
    // from the server (another user did something)
    TRADE_OFFERED,
    TRADE_COUNTERED,
    TRADE_ACCEPTED,
    TRADE_DECLINED,
    TRADE_CANCELLED,
    TRADE_EXPIRED,
    FRIEND_REQUEST,
    FRIEND_ACCEPTED,

    // from this computer
    CLOUD_SYNC_FAILED,
    CLOUD_BACKUP_FAILED,
    /// <summary>Data saved on another computer replaced the data of this one.</summary>
    CLOUD_PULLED,
}

public enum NotificationsError
{
    NOT_LOGGED_IN,
    NOT_APPROVED,
    SERVER,
}

public record NotificationDTO(
    /// <summary>Server record id, or "local-..." for events of this computer.</summary>
    string Id,
    NotificationKind Kind,
    DateTime Created,
    bool Read,
    /// <summary>Other user (trades, friends) or other computer (CLOUD_PULLED).</summary>
    string? ActorName,
    string? TradeId,
    TradeKind? TradeKind,
    /// <summary>The pokémon the notification is about (received, coming back...).</summary>
    TradePokemonSummaryDTO? Pokemon,
    /// <summary>The other pokémon of the trade (the one given, or the one asked for).</summary>
    TradePokemonSummaryDTO? OtherPokemon,
    /// <summary>Error message (CLOUD_SYNC_FAILED, CLOUD_BACKUP_FAILED).</summary>
    string? Detail,
    /// <summary>CLOUD_PULLED: saves of the other computer not found here.</summary>
    int Count
);

/// <summary>Server and local notifications together, newest first (server: last 50; local: last 50).</summary>
public record NotificationsDTO(
    List<NotificationDTO> Items,
    int Unread,
    /// <summary>Server notifications could not be read (the local ones are still there).</summary>
    NotificationsError? ServerError
);

public record NotificationsReadRequestDTO(List<string> Ids);

public record NotificationsReadResultDTO(int Read);
