/// <reference path="../pb_data/types.d.ts" />

// Friends list.
// - friendships: one request from a user to another; PENDING until the other accepts (ACCEPTED).
//   Trades and gifts are only allowed between friends (pb_hooks/trades.pb.js).
// - presence: when each user's app last said it is open, and since when it is idle ("away").
//   Only friends see it, through GET /api/pokehome/friends.
// Clients never read or write these collections directly: everything goes through pb_hooks/friends.pb.js.
migrate((app) => {
    const users = app.findCollectionByNameOrId("users");

    const friendships = new Collection({
        type: "base",
        name: "friendships",
        listRule: null,
        viewRule: null,
        createRule: null,
        updateRule: null,
        deleteRule: null,
        fields: [
            { type: "relation", name: "requester", required: true, collectionId: users.id, maxSelect: 1, cascadeDelete: true },
            { type: "relation", name: "addressee", required: true, collectionId: users.id, maxSelect: 1, cascadeDelete: true },
            { type: "select", name: "status", required: true, maxSelect: 1, values: [ "PENDING", "ACCEPTED" ] },
            { type: "autodate", name: "created", onCreate: true, onUpdate: false },
            { type: "autodate", name: "updated", onCreate: true, onUpdate: true },
        ],
        indexes: [
            "CREATE UNIQUE INDEX idx_friendships_pair ON friendships (requester, addressee)",
            "CREATE INDEX idx_friendships_addressee ON friendships (addressee)",
        ],
    });
    app.save(friendships);

    const presence = new Collection({
        type: "base",
        name: "presence",
        listRule: null,
        viewRule: null,
        createRule: null,
        updateRule: null,
        deleteRule: null,
        fields: [
            { type: "relation", name: "user", required: true, collectionId: users.id, maxSelect: 1, cascadeDelete: true },
            // milliseconds since 1970 (Date.now() of the server)
            { type: "number", name: "lastSeenMs", onlyInt: true, min: 0 },
            // 0 = active; otherwise when the app became idle or hidden
            { type: "number", name: "awaySinceMs", onlyInt: true, min: 0 },
        ],
        indexes: [
            "CREATE UNIQUE INDEX idx_presence_user ON presence (user)",
        ],
    });
    app.save(presence);
}, (app) => {
    app.delete(app.findCollectionByNameOrId("presence"));
    app.delete(app.findCollectionByNameOrId("friendships"));
});
