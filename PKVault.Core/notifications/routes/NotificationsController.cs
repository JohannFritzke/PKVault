using PKVault.Core.Notifications;

namespace PKVault.Core.notifications.routes;

/// <summary>
/// api/notifications
/// </summary>
[Route("api/[controller]")]
public class NotificationsController(NotificationsService notificationsService)
{
    /// <summary>Bell notifications (server + this computer), newest first, with the unread count.</summary>
    [HttpGet]
    public async Task<NotificationsDTO> GetAll()
    {
        return await notificationsService.GetAll(CancellationToken.None);
    }

    /// <summary>These notifications were visible in the open bell dropdown.</summary>
    [HttpPost("read")]
    public async Task<NotificationsReadResultDTO> Read(NotificationsReadRequestDTO request)
    {
        return await notificationsService.MarkRead(request.Ids, CancellationToken.None);
    }
}
