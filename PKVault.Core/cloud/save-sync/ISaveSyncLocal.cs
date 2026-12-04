namespace PKVault.Core.Cloud.SaveSync;

/// <summary>The main file of a save on this computer (R11: duplicates are never synced).</summary>
public record LocalSaveFile(
    string SaveId, string Path, byte[] Content, string Sha256, int PlayTime,
    int Version, int Generation, string TrainerName, int Tid, int OwnedCount, DateTime LastWriteTime
)
{
    public LocalSave Hash => new(Sha256, PlayTime);
    public string FileName => System.IO.Path.GetFileName(Path);
}

/// <summary>A save file read from bytes (cloud version), to check it before writing it.</summary>
public record SaveFileInfo(string SaveId, int PlayTime, int OwnedCount);

/// <summary>Files to write on this computer in one go, after a safety backup (R5, R6).</summary>
public record SaveSyncApply(
    /// <summary>PKVault data zip (db + storage files, saves ignored), or null.</summary>
    byte[]? Db,
    IReadOnlyList<(string Path, byte[] Content)> Saves,
    /// <summary>New save files (imports): added to the save list.</summary>
    IReadOnlyList<string> NewSavePaths
);

/// <summary>Everything the save sync needs from this computer. Fake in tests.</summary>
public interface ISaveSyncLocal
{
    Task<IReadOnlyList<LocalSaveFile>> ListSaves();
    Task<SaveFileInfo> Inspect(byte[] content, string fileName);
    bool HasPendingActions();
    /// <summary>R13: a save file with this id in the emulator folders, not in the save list yet.</summary>
    Task<string?> FindInEmulators(string saveId);
    /// <summary>Where an imported save goes when no emulator has it.</summary>
    string ImportPath(string fileName);
    Task Apply(SaveSyncApply apply);
    /// <summary>Adds a save file to the save list (R13 "use this file").</summary>
    Task AddSavePath(string path);
    string Device { get; }
    string AppVersion { get; }
}
