using System.IO.Abstractions;
using System.Text;
using System.Text.Json;
using Serilog;

namespace PKVault.Core.Cloud.SaveSync;

/// <summary>What this computer remembers about the save sync of one cloud account.</summary>
public record SaveSyncConfig
{
    public string? UserId { get; init; }
    /// <summary>Per save id: last version synced by this computer (R1 base).</summary>
    public IReadOnlyDictionary<string, SaveBase> Bases { get; init; } = new Dictionary<string, SaveBase>();
    /// <summary>Saves kept out of the cloud on this computer while the server has no copy of them.</summary>
    public IReadOnlySet<string> Excluded { get; init; } = new HashSet<string>();

    public SaveSyncConfig WithBase(string saveId, SaveBase? value)
    {
        var bases = new Dictionary<string, SaveBase>(Bases);
        if (value == null)
            bases.Remove(saveId);
        else
            bases[ saveId ] = value;
        return this with { Bases = bases };
    }

    public SaveSyncConfig WithExcluded(string saveId, bool excluded)
    {
        var set = new HashSet<string>(Excluded);
        if (excluded)
            set.Add(saveId);
        else
            set.Remove(saveId);
        return this with { Excluded = set };
    }
}

/// <summary>
/// cloud-saves.json, next to cloud.json. Reset when another account logs in.
/// JSON written by hand: no reflection (trimming).
/// </summary>
public class SaveSyncStore(IFileSystem fileSystem, string? filePath = null)
{
    public static string DefaultFilePath => MatcherUtil.NormalizePath(
        Path.Combine(Path.GetDirectoryName(SettingsService.FilePath)!, "cloud-saves.json")
    );

    private readonly string path = filePath ?? DefaultFilePath;
    private readonly Lock gate = new();
    private SaveSyncConfig? cached;

    /// <summary>The state of this user; empty when the file belongs to another account.</summary>
    public SaveSyncConfig Get(string userId)
    {
        lock (gate)
        {
            cached ??= Read();
            return cached.UserId == userId ? cached : new() { UserId = userId };
        }
    }

    public SaveSyncConfig Update(string userId, Func<SaveSyncConfig, SaveSyncConfig> change)
    {
        lock (gate)
        {
            cached ??= Read();
            var current = cached.UserId == userId ? cached : new() { UserId = userId };
            var next = change(current) with { UserId = userId };
            Write(next);
            cached = next;
            return next;
        }
    }

    private SaveSyncConfig Read()
    {
        try
        {
            if (!fileSystem.File.Exists(path))
                return new();

            using var doc = JsonDocument.Parse(fileSystem.File.ReadAllText(path));
            var root = doc.RootElement;

            var bases = new Dictionary<string, SaveBase>();
            if (root.TryGetProperty("bases", out var b) && b.ValueKind == JsonValueKind.Object)
            {
                foreach (var entry in b.EnumerateObject())
                {
                    var v = entry.Value;
                    bases[ entry.Name ] = new(
                        v.GetProperty("versionId").GetString()!,
                        v.GetProperty("sha256").GetString()!,
                        v.GetProperty("playTime").GetInt32()
                    );
                }
            }

            return new()
            {
                UserId = root.TryGetProperty("userId", out var u) ? u.GetString() : null,
                Bases = bases,
                Excluded = root.TryGetProperty("excluded", out var ex) && ex.ValueKind == JsonValueKind.Array
                    ? new HashSet<string>(ex.EnumerateArray().Select(x => x.GetString()!))
                    : new HashSet<string>(),
            };
        }
        catch (Exception ex)
        {
            Log.Error(ex, $"Save sync: could not read {path}, starting without bases (first contact for every save)");
            return new();
        }
    }

    private void Write(SaveSyncConfig config)
    {
        using var stream = new MemoryStream();
        using (var writer = new Utf8JsonWriter(stream, new() { Indented = true }))
        {
            writer.WriteStartObject();
            if (config.UserId != null)
                writer.WriteString("userId", config.UserId);

            writer.WriteStartObject("bases");
            foreach (var (saveId, value) in config.Bases.OrderBy(pair => pair.Key, StringComparer.Ordinal))
            {
                writer.WriteStartObject(saveId);
                writer.WriteString("versionId", value.VersionId);
                writer.WriteString("sha256", value.Sha256);
                writer.WriteNumber("playTime", value.PlayTime);
                writer.WriteEndObject();
            }
            writer.WriteEndObject();

            writer.WriteStartArray("excluded");
            foreach (var saveId in config.Excluded.Order(StringComparer.Ordinal))
                writer.WriteStringValue(saveId);
            writer.WriteEndArray();

            writer.WriteEndObject();
        }

        var dir = Path.GetDirectoryName(path);
        if (!string.IsNullOrEmpty(dir))
            fileSystem.Directory.CreateDirectory(dir);
        fileSystem.File.WriteAllText(path, Encoding.UTF8.GetString(stream.ToArray()));
    }
}
