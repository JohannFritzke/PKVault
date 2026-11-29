using Microsoft.Extensions.DependencyInjection;
using PKVault.Core.friends.routes;

namespace PKVault.Core.Friends;

public static class FriendsServiceCollectionExtensions
{
    /// <summary>Registers the friends list (PocketBase). Requires AddCloud().</summary>
    public static IServiceCollection AddFriends(this IServiceCollection services)
    {
        services.AddSingleton<FriendsService>();
        services.AddScoped<FriendsController>();

        return services;
    }
}
