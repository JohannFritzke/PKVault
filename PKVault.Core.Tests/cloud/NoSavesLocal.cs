using PKVault.Core.Cloud.SaveSync;

/// <summary>A computer without saves, for cloud tests about the PKVault data only.</summary>
internal sealed class NoSavesLocal(string device = "PC-TEST") : ISaveSyncLocal
{
    public bool Pending { get; set; }
    public List<SaveSyncApply> Applied { get; } = [];

    public string Device => device;
    public string AppVersion => "9.9.9";

    public Task<IReadOnlyList<LocalSaveFile>> ListSaves() => Task.FromResult<IReadOnlyList<LocalSaveFile>>([]);
    public Task<SaveFileInfo> Inspect(byte[] content, string fileName) => throw new InvalidOperationException("no save expected");
    public bool HasPendingActions() => Pending;
    public Task<string?> FindInEmulators(string saveId) => Task.FromResult<string?>(null);
    public string ImportPath(string fileName) => $"C:/app/saves/{fileName}";

    public Task Apply(SaveSyncApply apply)
    {
        Applied.Add(apply);
        return Task.CompletedTask;
    }

    public Task AddSavePath(string path) => Task.CompletedTask;
}
