namespace PKVault.Core.Cloud.SaveSync;

public enum SaveCloudState
{
    /// <summary>Synced.</summary>
    ON,
    /// <summary>Not sent to the cloud (turned off for the account, or kept out on this computer).</summary>
    OFF,
    SENDING,
    /// <summary>A newer version waits until there are no pending actions.</summary>
    WAITING,
    /// <summary>Needs the user's choice (see <see cref="SaveConflictKind"/>).</summary>
    CONFLICT,
    ERROR,
    /// <summary>R13: found in an emulator folder, waiting for "use this file?".</summary>
    FOUND,
}

public enum SaveConflictKind
{
    /// <summary>R1: changed here and on another computer.</summary>
    GAME,
    /// <summary>R4: play time went down here.</summary>
    TIME,
    /// <summary>R12: first sync of this save on this computer, both differ.</summary>
    FIRST,
    /// <summary>R10: changed here, while the cloud has a "Save" of PKVault touching it.</summary>
    PACKAGE,
}

public enum SaveSyncChoice
{
    /// <summary>Keep the version of this computer (it replaces the cloud one).</summary>
    LOCAL,
    /// <summary>Use the cloud version (it replaces the one of this computer).</summary>
    CLOUD,
}

public enum SaveChangedBy { GAME, PKVAULT }

/// <summary>One side of the choice modal.</summary>
public record SaveSyncSideDTO(
    int PlayTime,
    DateTime? Modified,
    int? OwnedCount,
    string? Device,
    SaveChangedBy? ChangedBy,
    string? Path
);

public record SaveCloudStatusDTO(
    uint SaveId,
    SaveCloudState State,
    SaveConflictKind? ConflictKind,
    /// <summary>Last version on the server.</summary>
    DateTime? CloudUpdatedAt,
    string? CloudDevice,
    string? ErrorDetail,
    string? FoundPath,
    /// <summary>Imported from the cloud into the PKVault saves folder (no emulator had it).</summary>
    bool Imported,
    SaveSyncSideDTO? Local,
    SaveSyncSideDTO? Cloud,
    // display, for saves not on this computer
    int Version,
    int Generation,
    string TrainerName,
    int Tid
);

public record DbConflictDTO(
    DateTime? LocalSavedAt,
    string CloudDevice,
    DateTime CloudSavedAt
);

public record SaveSyncStatusDTO(
    SaveCloudStatusDTO[] Saves,
    /// <summary>R10 / R9: "Save" refused until the conflict is resolved.</summary>
    bool SaveBlocked,
    DbConflictDTO? DbConflict,
    int Revision
);

public record SaveSyncEnabledRequestDTO(bool Enabled);

public record SaveSyncResolveRequestDTO(SaveSyncChoice Choice);

public record SaveSyncFoundRequestDTO(bool Use);
