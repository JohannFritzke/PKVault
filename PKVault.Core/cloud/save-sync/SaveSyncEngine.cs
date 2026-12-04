namespace PKVault.Core.Cloud.SaveSync;

/// <summary>A save file on this computer: content hash and play time.</summary>
public record LocalSave(string Sha256, int PlayTime);

/// <summary>Last version of a save this computer synced (docs/fork/save-sync.md: "base").</summary>
public record SaveBase(string VersionId, string Sha256, int PlayTime);

/// <summary>A save version on the server.</summary>
public record SaveVersion(
    string Id, string Sha256, int PlayTime, string? Parent, string? Package,
    string Device, string File, DateTime Created
);

/// <summary>A save of the account on the server, with its current version (head).</summary>
public record CloudSave(
    string SaveId, bool Enabled, SaveVersion? Head,
    int Version = 0, int Generation = 0, string TrainerName = "", int Tid = 0, string FileName = ""
);

public enum SaveSyncDecision
{
    /// <summary>Nothing changed.</summary>
    NOTHING,
    /// <summary>Only this computer changed (or the save is new on the server): send a version based on the head.</summary>
    UPLOAD,
    /// <summary>Only the server changed: write the head here.</summary>
    DOWNLOAD,
    /// <summary>Both sides have the same content: only remember the head as base.</summary>
    LINK,
    /// <summary>R1: changed here and on the server.</summary>
    CONFLICT,
    /// <summary>R4: changed only here, but its play time went down.</summary>
    CONFLICT_TIME,
    /// <summary>R12: first time this computer meets this save, both sides differ.</summary>
    FIRST_CONTACT,
    /// <summary>R13: on the server, not on this computer.</summary>
    IMPORT,
    /// <summary>Cloud turned off for this save (whole account).</summary>
    DISABLED,
    /// <summary>The save was deleted from the server after this computer synced it: turn it off here.</summary>
    CLOUD_DELETED,
    /// <summary>Turned off on this computer and not on the server (no server copy).</summary>
    EXCLUDED,
}

/// <summary>
/// Pure decision of the save sync rules (docs/fork/save-sync.md, R1 R4 R12 R13).
/// Waiting for pending actions, packages and the R13 emulator lookup are handled by the caller.
/// </summary>
public static class SaveSyncEngine
{
    /// <param name="local">The main file of the save on this computer, null when absent.</param>
    /// <param name="baseVersion">Last synced version on this computer, null on first contact.</param>
    /// <param name="cloud">The save on the server, null when the server never had it.</param>
    /// <param name="excluded">This computer keeps the save out of the cloud (no server copy to turn off).</param>
    public static SaveSyncDecision Decide(LocalSave? local, SaveBase? baseVersion, CloudSave? cloud, bool excluded)
    {
        if (cloud != null && !cloud.Enabled)
            return SaveSyncDecision.DISABLED;

        var head = cloud?.Head;

        if (local == null)
            return head == null ? SaveSyncDecision.NOTHING : SaveSyncDecision.IMPORT;

        if (head == null)
        {
            if (excluded)
                return SaveSyncDecision.EXCLUDED;
            // the server copy was deleted on purpose (only possible when turned off): stays off here
            return baseVersion != null ? SaveSyncDecision.CLOUD_DELETED : SaveSyncDecision.UPLOAD;
        }

        if (baseVersion == null)
            return local.Sha256 == head.Sha256 ? SaveSyncDecision.LINK : SaveSyncDecision.FIRST_CONTACT;

        var localChanged = local.Sha256 != baseVersion.Sha256;
        var cloudChanged = head.Sha256 != baseVersion.Sha256;

        return (localChanged, cloudChanged) switch
        {
            (false, false) => head.Id == baseVersion.VersionId ? SaveSyncDecision.NOTHING : SaveSyncDecision.LINK,
            (true, false) => local.PlayTime < baseVersion.PlayTime ? SaveSyncDecision.CONFLICT_TIME : SaveSyncDecision.UPLOAD,
            (false, true) => SaveSyncDecision.DOWNLOAD,
            (true, true) => local.Sha256 == head.Sha256 ? SaveSyncDecision.LINK : SaveSyncDecision.CONFLICT,
        };
    }

    /// <summary>Decisions that need the user's choice.</summary>
    public static bool IsConflict(SaveSyncDecision decision) => decision
        is SaveSyncDecision.CONFLICT or SaveSyncDecision.CONFLICT_TIME or SaveSyncDecision.FIRST_CONTACT;
}
