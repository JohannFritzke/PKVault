using System.Net;
using System.Net.Http.Headers;
using System.Text;
using System.Text.Json;
using PKVault.Core.Cloud.SaveSync;

namespace PKVault.Core.Cloud;

/// <summary>Current PKVault data on the server (vault_backups head).</summary>
public record VaultDb(string Id, string Sha256, string? Parent, string Device, string File, DateTime Created, IReadOnlyList<string> Saves);

public record VaultState(VaultDb? Db, IReadOnlyList<CloudSave> Saves);

public record VaultCommitSave(
    string SaveId, string? Parent, byte[] Content, string Sha256, int PlayTime,
    int Version, int Generation, string TrainerName, int Tid, string FileName
);

public record VaultCommitDb(string? Parent, byte[] Content, string Sha256);

public record VaultCommitResult(VaultDb? Db, IReadOnlyDictionary<string, SaveVersion> Saves);

public enum VaultConflictKind { DB, SAVE, DISABLED }

public record VaultConflict(VaultConflictKind Kind, string? SaveId);

/// <summary>409 from /vault/commit: nothing was written.</summary>
public class VaultConflictException(IReadOnlyList<VaultConflict> conflicts)
    : Exception($"The server has newer versions ({string.Join(", ", conflicts.Select(c => c.SaveId ?? c.Kind.ToString()))})")
{
    public IReadOnlyList<VaultConflict> Conflicts { get; } = conflicts;
}

/// <summary>fork: save sync routes (deploy/oracle/pb_hooks/vault_sync.pb.js).</summary>
public partial class PocketBaseClient
{
    public const string SaveVersionsCollection = "vault_save_versions";

    public async Task<VaultState> GetVaultState(string serverUrl, string token, CancellationToken ct)
    {
        using var doc = await SendJson(HttpMethod.Get, $"{serverUrl}/api/pokehome/vault/state", null, token, ct);
        var root = doc.RootElement;
        var db = root.TryGetProperty("db", out var d) && d.ValueKind == JsonValueKind.Object ? ReadVaultDb(d) : null;
        var saves = root.GetProperty("saves").EnumerateArray().Select(ReadCloudSave).ToList();
        return new(db, saves);
    }

    public async Task<VaultCommitResult> CommitVault(
        string serverUrl, string token, string device, string appVersion,
        VaultCommitDb? db, IReadOnlyList<VaultCommitSave> saves, CancellationToken ct
    )
    {
        using var form = new MultipartFormDataContent();

        var manifest = Json(w =>
        {
            w.WriteString("device", device);
            w.WriteString("appVersion", appVersion);
            if (db != null)
            {
                w.WriteStartObject("db");
                WriteNullable(w, "parent", db.Parent);
                w.WriteString("sha256", db.Sha256);
                w.WriteEndObject();
            }
            w.WriteStartArray("saves");
            for (var i = 0; i < saves.Count; i++)
            {
                var s = saves[ i ];
                w.WriteStartObject();
                w.WriteString("saveId", s.SaveId);
                WriteNullable(w, "parent", s.Parent);
                w.WriteString("sha256", s.Sha256);
                w.WriteNumber("playTime", s.PlayTime);
                w.WriteString("file", $"save_{i}");
                w.WriteNumber("version", s.Version);
                w.WriteNumber("generation", s.Generation);
                w.WriteString("trainerName", s.TrainerName);
                w.WriteNumber("tid", s.Tid);
                w.WriteString("fileName", s.FileName);
                w.WriteEndObject();
            }
            w.WriteEndArray();
        });
        form.Add(new StringContent(Encoding.UTF8.GetString(await manifest.ReadAsByteArrayAsync(ct))), "manifest");

        if (db != null)
        {
            var file = new ByteArrayContent(db.Content);
            file.Headers.ContentType = new MediaTypeHeaderValue("application/zip");
            form.Add(file, "db", "pkvault.zip");
        }
        for (var i = 0; i < saves.Count; i++)
        {
            var file = new ByteArrayContent(saves[ i ].Content);
            file.Headers.ContentType = new MediaTypeHeaderValue("application/octet-stream");
            form.Add(file, $"save_{i}", string.IsNullOrWhiteSpace(saves[ i ].FileName) ? "save.sav" : saves[ i ].FileName);
        }

        using var timeoutCts = CancellationTokenSource.CreateLinkedTokenSource(ct);
        timeoutCts.CancelAfter(UploadTimeout);
        using var request = new HttpRequestMessage(HttpMethod.Post, $"{serverUrl}/api/pokehome/vault/commit") { Content = form };
        request.Headers.TryAddWithoutValidation("Authorization", token);
        using var response = await http.SendAsync(request, timeoutCts.Token);
        var text = await response.Content.ReadAsStringAsync(timeoutCts.Token);

        if (response.StatusCode == HttpStatusCode.Conflict)
            throw new VaultConflictException(ReadConflicts(text));
        if (!response.IsSuccessStatusCode)
            throw new PocketBaseException(response.StatusCode, ErrorMessage(response.StatusCode, text));

        using var doc = JsonDocument.Parse(text);
        var root = doc.RootElement;
        var resultDb = root.TryGetProperty("db", out var rd) && rd.ValueKind == JsonValueKind.Object ? ReadVaultDb(rd) : null;
        var versions = new Dictionary<string, SaveVersion>();
        foreach (var item in root.GetProperty("saves").EnumerateArray())
            versions[ item.GetProperty("saveId").GetString()! ] = ReadSaveVersion(item.GetProperty("version"));
        return new(resultDb, versions);
    }

    public async Task SetSaveEnabled(string serverUrl, string token, string saveId, bool enabled, CancellationToken ct)
    {
        var body = Json(w => w.WriteBoolean("enabled", enabled));
        using var _ = await SendJson(HttpMethod.Post, $"{serverUrl}/api/pokehome/vault/saves/{Uri.EscapeDataString(saveId)}/enabled", body, token, ct);
    }

    public async Task DeleteCloudSave(string serverUrl, string token, string saveId, CancellationToken ct)
    {
        using var _ = await SendJson(HttpMethod.Delete, $"{serverUrl}/api/pokehome/vault/saves/{Uri.EscapeDataString(saveId)}", null, token, ct);
    }

    /// <summary>Downloads a protected file (needs a short-lived file token).</summary>
    public async Task<byte[]> DownloadFile(string serverUrl, string token, string collection, string recordId, string fileName, CancellationToken ct)
    {
        string fileToken;
        using (var doc = await SendJson(HttpMethod.Post, $"{serverUrl}/api/files/token", null, token, ct))
            fileToken = doc.RootElement.GetProperty("token").GetString()!;

        using var timeoutCts = CancellationTokenSource.CreateLinkedTokenSource(ct);
        timeoutCts.CancelAfter(UploadTimeout);

        var url = $"{serverUrl}/api/files/{Uri.EscapeDataString(collection)}/{Uri.EscapeDataString(recordId)}/{Uri.EscapeDataString(fileName)}"
            + $"?token={Uri.EscapeDataString(fileToken)}";
        using var response = await http.GetAsync(url, timeoutCts.Token);
        if (!response.IsSuccessStatusCode)
            throw new PocketBaseException(response.StatusCode, $"Server error {(int)response.StatusCode}: download failed");

        return await response.Content.ReadAsByteArrayAsync(timeoutCts.Token);
    }

    private static void WriteNullable(Utf8JsonWriter w, string name, string? value)
    {
        if (value == null)
            w.WriteNull(name);
        else
            w.WriteString(name, value);
    }

    private static string? OptString(JsonElement e, string name) =>
        e.TryGetProperty(name, out var v) && v.ValueKind == JsonValueKind.String && v.GetString() is { Length: > 0 } s ? s : null;

    private static int OptInt(JsonElement e, string name) =>
        e.TryGetProperty(name, out var v) && v.ValueKind == JsonValueKind.Number ? v.GetInt32() : 0;

    public static VaultDb ReadVaultDb(JsonElement e) => new(
        e.GetProperty("id").GetString()!,
        OptString(e, "sha256") ?? "",
        OptString(e, "parent"),
        OptString(e, "device") ?? "",
        OptString(e, "file") ?? "",
        ParseDate(OptString(e, "created")),
        e.TryGetProperty("saves", out var s) && s.ValueKind == JsonValueKind.Array
            ? [ .. s.EnumerateArray().Where(x => x.ValueKind == JsonValueKind.String).Select(x => x.GetString()!) ]
            : []
    );

    public static SaveVersion ReadSaveVersion(JsonElement e) => new(
        e.GetProperty("id").GetString()!,
        OptString(e, "sha256") ?? "",
        OptInt(e, "playTime"),
        OptString(e, "parent"),
        OptString(e, "package"),
        OptString(e, "device") ?? "",
        OptString(e, "file") ?? "",
        ParseDate(OptString(e, "created"))
    );

    public static CloudSave ReadCloudSave(JsonElement e) => new(
        e.GetProperty("saveId").GetString()!,
        e.TryGetProperty("enabled", out var en) && en.ValueKind == JsonValueKind.True,
        e.TryGetProperty("head", out var h) && h.ValueKind == JsonValueKind.Object ? ReadSaveVersion(h) : null,
        OptInt(e, "version"),
        OptInt(e, "generation"),
        OptString(e, "trainerName") ?? "",
        OptInt(e, "tid"),
        OptString(e, "fileName") ?? ""
    );

    public static IReadOnlyList<VaultConflict> ReadConflicts(string text)
    {
        try
        {
            using var doc = JsonDocument.Parse(text);
            return [ .. doc.RootElement.GetProperty("conflicts").EnumerateArray().Select(c => new VaultConflict(
                Enum.TryParse<VaultConflictKind>(OptString(c, "kind"), out var kind) ? kind : VaultConflictKind.SAVE,
                OptString(c, "saveId")
            )) ];
        }
        catch (Exception)
        {
            return [ new(VaultConflictKind.SAVE, null) ];
        }
    }
}
