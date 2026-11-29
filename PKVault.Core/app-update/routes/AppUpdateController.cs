using PKVault.Core.AppUpdate;

namespace PKVault.Core.app_update.routes;

/// <summary>
/// api/app-update
/// </summary>
[Route("api/app-update")]
public class AppUpdateController(AppUpdateService appUpdateService)
{
    /// <summary>Newest release of the fork on GitHub (checked at most every hour, or now with force) and the install progress.</summary>
    [HttpGet("status")]
    public async Task<AppUpdateStatusDTO> Status(bool force = false)
    {
        return await appUpdateService.GetStatus(force, CancellationToken.None);
    }

    /// <summary>Downloads the new version, replaces the exe and restarts the app (Windows desktop app only).</summary>
    [HttpPost("install")]
    public AppUpdateStatusDTO Install()
    {
        return appUpdateService.Install();
    }
}
