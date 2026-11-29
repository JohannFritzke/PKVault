using System.IO.Abstractions.TestingHelpers;
using System.Net;
using System.Text;
using Microsoft.Extensions.DependencyInjection;
using PKVault.Core;
using PKVault.Core.Cloud;
using PKVault.Core.Friends;

public class FriendsTests
{
    private const string Server = "https://pb.test";

    public FriendsTests()
    {
        Program.Initialize();
    }

    /// <summary>Answers like deploy/oracle/pb_hooks/friends.pb.js.</summary>
    private sealed class FakeFriendsServer : HttpMessageHandler
    {
        public List<string> Requests { get; } = [];
        public List<string> Bodies { get; } = [];
        public bool Fail { get; set; }

        protected override async Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken ct)
        {
            var uri = request.RequestUri!;
            Requests.Add($"{request.Method} {uri.PathAndQuery}");
            Bodies.Add(request.Content == null ? "" : await request.Content.ReadAsStringAsync(ct));

            if (Fail)
                return Json("""{"message":"Request already sent."}""", HttpStatusCode.BadRequest);

            switch (request.Method.Method, uri.AbsolutePath)
            {
                case ("GET", "/api/pokehome/friends"):
                    return Json("""
                    {"friends":[
                        {"userId":"u2","name":"Brock","status":"ONLINE","lastSeen":"2026-11-29T12:00:00.000Z","awaySince":""},
                        {"userId":"u3","name":"Misty","status":"AWAY","lastSeen":"2026-11-29T12:00:00.000Z","awaySince":"2026-11-29T11:48:00.000Z"},
                        {"userId":"u4","name":"Dawn","status":"OFFLINE","lastSeen":"","awaySince":""}],
                     "received":[{"userId":"u5","name":"Gary","created":"2026-11-29 10:00:00.000Z"}],
                     "sent":[{"userId":"u6","name":"May","created":"2026-11-28 10:00:00.000Z"}]}
                    """);

                case ("GET", "/api/pokehome/friends/search"):
                    return Json("""{"users":[{"userId":"u6","name":"May","relation":"SENT"},{"userId":"u7","name":"Max","relation":"NONE"}]}""");

                case ("POST", "/api/pokehome/presence"):
                    return Json("""{"ok":true}""");
            }

            if (request.Method == HttpMethod.Post && uri.AbsolutePath.StartsWith("/api/pokehome/friends/"))
                return Json("""{"result":"OK"}""");

            return Json("""{"message":"not found"}""", HttpStatusCode.NotFound);
        }

        private static HttpResponseMessage Json(string json, HttpStatusCode status = HttpStatusCode.OK) =>
            new(status) { Content = new StringContent(json, Encoding.UTF8, "application/json") };
    }

    private static string Jwt()
    {
        static string B64(string s) => Convert.ToBase64String(Encoding.UTF8.GetBytes(s)).TrimEnd('=').Replace('+', '-').Replace('/', '_');
        return $"{B64("{}")}.{B64($$"""{"exp":{{DateTimeOffset.UtcNow.AddDays(7).ToUnixTimeSeconds()}}}""")}.sig";
    }

    private static (FriendsService friends, FakeFriendsServer server) NewFriends(bool loggedIn = true)
    {
        var server = new FakeFriendsServer();
        var store = new CloudStore(new MockFileSystem(), "C:/app/config/cloud.json");
        if (loggedIn)
            store.Update(c => c with { ServerUrl = Server, Token = Jwt(), UserId = "u1", UserName = "Ash" });

        var sp = new ServiceCollection().BuildServiceProvider();
        var client = new PocketBaseClient(new HttpClient(server));
        var auth = new CloudAuthService(store, client, sp, TimeProvider.System) { RefreshOnStart = false };
        return (new FriendsService(store, auth, client), server);
    }

    [Fact]
    public async Task Status_ReadsFriendsPresenceAndRequests()
    {
        var (friends, _) = NewFriends();

        var status = await friends.GetStatus(TestContext.Current.CancellationToken);

        Assert.True(status.LoggedIn);
        Assert.Null(status.Error);
        Assert.Equal([ "Brock", "Misty", "Dawn" ], status.Friends.Select(f => f.Name));
        Assert.Equal([ FriendPresence.ONLINE, FriendPresence.AWAY, FriendPresence.OFFLINE ], status.Friends.Select(f => f.Status));
        Assert.Equal(new DateTime(2026, 11, 29, 11, 48, 0, DateTimeKind.Utc), status.Friends[ 1 ].AwaySince);
        Assert.Null(status.Friends[ 0 ].AwaySince);
        Assert.Null(status.Friends[ 2 ].LastSeen);
        Assert.Equal("u5", Assert.Single(status.Received).UserId);
        Assert.Equal("u6", Assert.Single(status.Sent).UserId);
    }

    [Fact]
    public async Task Status_NotLoggedIn_DoesNotCallTheServer()
    {
        var (friends, server) = NewFriends(loggedIn: false);

        var status = await friends.GetStatus(TestContext.Current.CancellationToken);

        Assert.False(status.LoggedIn);
        Assert.Equal(FriendsError.NOT_LOGGED_IN, status.Error);
        Assert.Empty(server.Requests);
    }

    [Fact]
    public async Task Search_SendsTheQueryAndReadsRelations()
    {
        var (friends, server) = NewFriends();

        var result = await friends.Search(" Ma ", TestContext.Current.CancellationToken);

        Assert.Equal("GET /api/pokehome/friends/search?q=Ma", Assert.Single(server.Requests));
        Assert.Equal([ FriendRelation.SENT, FriendRelation.NONE ], result.Users.Select(u => u.Relation));
    }

    [Fact]
    public async Task Search_EmptyQuery_DoesNotCallTheServer()
    {
        var (friends, server) = NewFriends();

        var result = await friends.Search("  ", TestContext.Current.CancellationToken);

        Assert.Empty(result.Users);
        Assert.Empty(server.Requests);
    }

    [Fact]
    public async Task Actions_PostToTheUserRoute()
    {
        var (friends, server) = NewFriends();
        var ct = TestContext.Current.CancellationToken;

        Assert.True((await friends.Request("u7", ct)).Success);
        Assert.True((await friends.Accept("u5", ct)).Success);
        Assert.True((await friends.Remove("u2", ct)).Success);

        Assert.Equal([
            "POST /api/pokehome/friends/u7/request",
            "POST /api/pokehome/friends/u5/accept",
            "POST /api/pokehome/friends/u2/remove",
        ], server.Requests);
    }

    [Fact]
    public async Task Action_ServerRefusal_ReturnsTheMessage()
    {
        var (friends, server) = NewFriends();
        server.Fail = true;

        var result = await friends.Request("u6", TestContext.Current.CancellationToken);

        Assert.False(result.Success);
        Assert.Equal(FriendsError.SERVER, result.Error);
        Assert.Contains("Request already sent.", result.ErrorDetail);
    }

    [Fact]
    public async Task Presence_SendsAway()
    {
        var (friends, server) = NewFriends();

        await friends.SendPresence(true, TestContext.Current.CancellationToken);

        Assert.Equal("POST /api/pokehome/presence", Assert.Single(server.Requests));
        Assert.Equal("""{"away":true}""", Assert.Single(server.Bodies));
    }

    [Fact]
    public async Task Presence_ServerError_IsIgnored()
    {
        var (friends, server) = NewFriends();
        server.Fail = true;

        await friends.SendPresence(false, TestContext.Current.CancellationToken);

        Assert.Single(server.Requests);
    }
}
