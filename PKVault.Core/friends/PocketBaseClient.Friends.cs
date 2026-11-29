using System.Globalization;
using System.Text.Json;
using PKVault.Core.Friends;

namespace PKVault.Core.Cloud;

/// <summary>
/// Friends calls. Everything goes through the routes of deploy/oracle/pb_hooks/friends.pb.js:
/// the friendships and presence collections are not readable by clients.
/// </summary>
public partial class PocketBaseClient
{
    public async Task<FriendsStatusDTO> GetFriends(string serverUrl, string token, CancellationToken ct)
    {
        using var doc = await SendJson(HttpMethod.Get, $"{serverUrl}/api/pokehome/friends", null, token, ct);
        var root = doc.RootElement;

        return new(
            LoggedIn: true,
            Friends: [ .. Items(root, "friends").Select(item => new FriendDTO(
                UserId: Str(item, "userId") ?? "",
                Name: Str(item, "name") ?? "",
                Status: Enum.TryParse<FriendPresence>(Str(item, "status"), out var status) ? status : FriendPresence.OFFLINE,
                LastSeen: OptionalDate(Str(item, "lastSeen")),
                AwaySince: OptionalDate(Str(item, "awaySince"))
            )) ],
            Received: [ .. Items(root, "received").Select(ReadRequest) ],
            Sent: [ .. Items(root, "sent").Select(ReadRequest) ],
            Error: null,
            ErrorDetail: null
        );
    }

    public async Task<List<FriendSearchUserDTO>> SearchUsers(string serverUrl, string token, string query, CancellationToken ct)
    {
        using var doc = await SendJson(HttpMethod.Get,
            $"{serverUrl}/api/pokehome/friends/search?q={Uri.EscapeDataString(query)}", null, token, ct);

        return [ .. Items(doc.RootElement, "users").Select(item => new FriendSearchUserDTO(
            UserId: Str(item, "userId") ?? "",
            Name: Str(item, "name") ?? "",
            Relation: Enum.TryParse<FriendRelation>(Str(item, "relation"), out var relation) ? relation : FriendRelation.NONE
        )) ];
    }

    /// <summary><paramref name="action"/>: request, accept or remove.</summary>
    public async Task FriendAction(string serverUrl, string token, string userId, string action, CancellationToken ct)
    {
        using var doc = await SendJson(HttpMethod.Post,
            $"{serverUrl}/api/pokehome/friends/{Uri.EscapeDataString(userId)}/{action}", null, token, ct);
    }

    public async Task SendPresence(string serverUrl, string token, bool away, CancellationToken ct)
    {
        using var doc = await SendJson(HttpMethod.Post, $"{serverUrl}/api/pokehome/presence",
            Json(w => w.WriteBoolean("away", away)), token, ct);
    }

    private static IEnumerable<JsonElement> Items(JsonElement root, string name) =>
        root.TryGetProperty(name, out var items) && items.ValueKind == JsonValueKind.Array
            ? items.EnumerateArray()
            : [];

    private static FriendRequestDTO ReadRequest(JsonElement item) => new(
        UserId: Str(item, "userId") ?? "",
        Name: Str(item, "name") ?? "",
        Created: OptionalDate(Str(item, "created")) ?? DateTime.UtcNow
    );

    private static DateTime? OptionalDate(string? value) =>
        value != null && DateTime.TryParse(value, CultureInfo.InvariantCulture, DateTimeStyles.AdjustToUniversal | DateTimeStyles.AssumeUniversal, out var date)
            ? date
            : null;
}
