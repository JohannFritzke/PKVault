using Microsoft.Extensions.DependencyInjection;
using PKVault.Core.app_update.routes;

namespace PKVault.Core.AppUpdate;

public static class AppUpdateServiceCollectionExtensions
{
    /// <summary>Registers the self update from the fork's GitHub releases. Requires TimeProvider and ISessionService.</summary>
    public static IServiceCollection AddAppUpdate(this IServiceCollection services)
    {
        services.AddSingleton(sp =>
        {
            var service = new AppUpdateService(
                // downloads take time: the timeout is set per request inside the service
                new HttpClient { Timeout = Timeout.InfiniteTimeSpan },
                sp.GetRequiredService<TimeProvider>()
            )
            {
                CanLeave = () => Program.HasEmptyActionList(sp),
            };
            service.CleanupOldExe();
            return service;
        });
        services.AddScoped<AppUpdateController>();

        return services;
    }
}
