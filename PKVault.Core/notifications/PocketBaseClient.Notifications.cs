using System.Text.Json;
using PKVault.Core.Notifications;
using PKVault.Core.Trades;

namespace PKVault.Core.Cloud;

/// <summary>
/// Bell notifications, through the routes of deploy/oracle/pb_hooks/notifications.pb.js
/// (the notifications collection is not readable by clients).
/// </summary>
public partial class PocketBaseClient
{
    public async Task<List<NotificationDTO>> GetNotifications(string serverUrl, string token, CancellationToken ct)
    {
        using var doc = await SendJson(HttpMethod.Get, $"{serverUrl}/api/pokehome/notifications", null, token, ct);

        return [ .. Items(doc.RootElement, "items")
            .Select(item => (item, kind: Enum.TryParse<NotificationKind>(Str(item, "kind"), out var kind) ? kind : (NotificationKind?)null))
            // a kind added on the server later: ignored by this version of the app
            .Where(x => x.kind != null)
            .Select(x => new NotificationDTO(
                Id: Str(x.item, "id") ?? "",
                Kind: x.kind!.Value,
                Created: OptionalDate(Str(x.item, "created")) ?? DateTime.UtcNow,
                Read: x.item.TryGetProperty("read", out var read) && read.ValueKind == JsonValueKind.True,
                ActorName: Str(x.item, "actorName"),
                TradeId: Str(x.item, "trade"),
                TradeKind: Enum.TryParse<TradeKind>(Str(x.item, "tradeKind"), out var tradeKind) ? tradeKind : null,
                Pokemon: ReadSummary(x.item, "pokemon"),
                OtherPokemon: ReadSummary(x.item, "otherPokemon"),
                Detail: null,
                Count: 0
            )) ];
    }

    public async Task MarkNotificationsRead(string serverUrl, string token, IEnumerable<string> ids, CancellationToken ct)
    {
        using var doc = await SendJson(HttpMethod.Post, $"{serverUrl}/api/pokehome/notifications/read",
            Json(w =>
            {
                w.WriteStartArray("ids");
                foreach (var id in ids)
                    w.WriteStringValue(id);
                w.WriteEndArray();
            }), token, ct);
    }
}
