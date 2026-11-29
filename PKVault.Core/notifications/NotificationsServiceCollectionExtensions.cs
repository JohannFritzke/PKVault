using System.IO.Abstractions;
using Microsoft.Extensions.DependencyInjection;
using PKVault.Core.BackupProviders;
using PKVault.Core.Cloud;
using PKVault.Core.notifications.routes;

namespace PKVault.Core.Notifications;

public static class NotificationsServiceCollectionExtensions
{
    /// <summary>Registers the bell notifications. Requires AddCloud() and AddBackupProviders().</summary>
    public static IServiceCollection AddNotifications(this IServiceCollection services)
    {
        services.AddSingleton(sp =>
        {
            var local = new LocalNotificationStore(sp.GetRequiredService<IFileSystem>(), sp.GetRequiredService<TimeProvider>());

            // a backup that could not be sent to the server, after the retries
            if (sp.GetService<BackupProviderDispatcher>() is BackupProviderDispatcher dispatcher)
                dispatcher.PushFailed += (providerId, error) =>
                {
                    if (providerId == PocketBaseBackupProvider.ProviderId)
                        local.Add(NotificationKind.CLOUD_BACKUP_FAILED, detail: error);
                };

            return local;
        });
        services.AddSingleton<NotificationsService>();
        services.AddScoped<NotificationsController>();

        return services;
    }
}
