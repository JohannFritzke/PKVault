namespace PKVault.Core.AppUpdate;

public enum AppUpdateState
{
    IDLE,
    DOWNLOADING,
    /// <summary>Downloaded and swapped: the app is restarting.</summary>
    RESTARTING,
    ERROR,
}

public enum AppUpdateError
{
    /// <summary>Only the Windows desktop app updates itself.</summary>
    NOT_SUPPORTED,
    /// <summary>Unsaved actions: save or discard first.</summary>
    PENDING_ACTIONS,
    NO_UPDATE,
    DOWNLOAD,
    /// <summary>Size or sha256 of the download does not match the release.</summary>
    INVALID_FILE,
    /// <summary>The exe could not be replaced.</summary>
    INSTALL,
}

public record AppUpdateStatusDTO(
    string CurrentVersion,
    /// <summary>Newest release of the fork on GitHub (like "3.0.1"), null when unknown.</summary>
    string? LatestVersion,
    DateTime? PublishedAt,
    /// <summary>LatestVersion is newer than this app.</summary>
    bool Available,
    /// <summary>This app can download and install it by itself (Windows desktop app).</summary>
    bool CanInstall,
    string ReleaseUrl,
    AppUpdateState State,
    /// <summary>0 to 100 while downloading.</summary>
    int Progress,
    AppUpdateError? Error,
    string? ErrorDetail
);
