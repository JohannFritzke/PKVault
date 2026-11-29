using System.Globalization;
using System.IO.Abstractions;
using System.Text;
using System.Text.Json;
using Serilog;

namespace PKVault.Core.Notifications;

/// <summary>
/// Notifications about this computer (sync and backup to the server), in config/notifications.json
/// next to cloud.json. Only the last <see cref="Keep"/> are kept. Written by hand (no reflection: the desktop app is trimmed).
/// </summary>
public class LocalNotificationStore(IFileSystem fileSystem, TimeProvider timeProvider, string? filePath = null)
{
    public const int Keep = 50;
    public const string IdPrefix = "local-";

    public static string DefaultFilePath => MatcherUtil.NormalizePath(
        Path.Combine(Path.GetDirectoryName(SettingsService.FilePath)!, "notifications.json")
    );

    private readonly string path = filePath ?? DefaultFilePath;
    private readonly Lock gate = new();
    private List<NotificationDTO>? cached;

    public List<NotificationDTO> GetAll()
    {
        lock (gate)
        {
            return [ .. cached ??= Read() ];
        }
    }

    public NotificationDTO Add(NotificationKind kind, string? actorName = null, string? detail = null, int count = 0)
    {
        var item = new NotificationDTO(
            Id: IdPrefix + Guid.NewGuid().ToString("N"),
            Kind: kind,
            Created: timeProvider.GetUtcNow().UtcDateTime,
            Read: false,
            ActorName: actorName,
            TradeId: null,
            TradeKind: null,
            Pokemon: null,
            OtherPokemon: null,
            Detail: detail,
            Count: count
        );

        lock (gate)
        {
            cached = [ item, .. (cached ??= Read()).Take(Keep - 1) ];
            Write(cached);
        }
        return item;
    }

    /// <returns>How many were not read yet.</returns>
    public int MarkRead(IEnumerable<string> ids)
    {
        var set = ids.ToHashSet();
        lock (gate)
        {
            var count = 0;
            cached = [ .. (cached ??= Read()).Select(item =>
            {
                if (item.Read || !set.Contains(item.Id))
                    return item;
                count++;
                return item with { Read = true };
            }) ];
            if (count > 0)
                Write(cached);
            return count;
        }
    }

    private List<NotificationDTO> Read()
    {
        try
        {
            if (!fileSystem.File.Exists(path))
                return [];

            using var doc = JsonDocument.Parse(fileSystem.File.ReadAllText(path));
            if (!doc.RootElement.TryGetProperty("items", out var items) || items.ValueKind != JsonValueKind.Array)
                return [];

            var result = new List<NotificationDTO>();
            foreach (var item in items.EnumerateArray())
            {
                string? Str(string name) => item.TryGetProperty(name, out var v) && v.ValueKind == JsonValueKind.String ? v.GetString() : null;

                if (Str("id") is not string id || !Enum.TryParse<NotificationKind>(Str("kind"), out var kind))
                    continue;

                result.Add(new(
                    Id: id,
                    Kind: kind,
                    Created: DateTime.TryParse(Str("created"), CultureInfo.InvariantCulture, DateTimeStyles.RoundtripKind, out var created)
                        ? created.ToUniversalTime()
                        : DateTime.UnixEpoch,
                    Read: item.TryGetProperty("read", out var read) && read.ValueKind == JsonValueKind.True,
                    ActorName: Str("actorName"),
                    TradeId: null,
                    TradeKind: null,
                    Pokemon: null,
                    OtherPokemon: null,
                    Detail: Str("detail"),
                    Count: item.TryGetProperty("count", out var count) && count.TryGetInt32(out var c) ? c : 0
                ));
            }
            return [ .. result.Take(Keep) ];
        }
        catch (Exception ex)
        {
            Log.Error(ex, $"Notifications: could not read {path}, starting empty");
            return [];
        }
    }

    private void Write(List<NotificationDTO> items)
    {
        try
        {
            using var stream = new MemoryStream();
            using (var writer = new Utf8JsonWriter(stream, new() { Indented = true }))
            {
                writer.WriteStartObject();
                writer.WriteStartArray("items");
                foreach (var item in items)
                {
                    writer.WriteStartObject();
                    writer.WriteString("id", item.Id);
                    writer.WriteString("kind", item.Kind.ToString());
                    writer.WriteString("created", item.Created.ToUniversalTime().ToString("o", CultureInfo.InvariantCulture));
                    writer.WriteBoolean("read", item.Read);
                    if (item.ActorName != null)
                        writer.WriteString("actorName", item.ActorName);
                    if (item.Detail != null)
                        writer.WriteString("detail", item.Detail);
                    if (item.Count != 0)
                        writer.WriteNumber("count", item.Count);
                    writer.WriteEndObject();
                }
                writer.WriteEndArray();
                writer.WriteEndObject();
            }

            var dir = Path.GetDirectoryName(path);
            if (!string.IsNullOrEmpty(dir))
                fileSystem.Directory.CreateDirectory(dir);
            fileSystem.File.WriteAllText(path, Encoding.UTF8.GetString(stream.ToArray()));
        }
        catch (Exception ex)
        {
            // a notification must never break what caused it
            Log.Error(ex, $"Notifications: could not write {path}");
        }
    }
}
