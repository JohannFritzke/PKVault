/// <reference path="../pb_data/types.d.ts" />

// Notifications of the bell: trades and friends events, written by pb_hooks (notifications_lib.js).
// Each user keeps only the last 50. "read" = it was visible in the open bell dropdown.
// Clients never read or write this collection directly: everything goes through pb_hooks/notifications.pb.js.
migrate((app) => {
    const users = app.findCollectionByNameOrId("users");

    const notifications = new Collection({
        type: "base",
        name: "notifications",
        listRule: null,
        viewRule: null,
        createRule: null,
        updateRule: null,
        deleteRule: null,
        fields: [
            { type: "relation", name: "user", required: true, collectionId: users.id, maxSelect: 1, cascadeDelete: true },
            // TRADE_OFFERED, TRADE_COUNTERED, TRADE_ACCEPTED, TRADE_DECLINED, TRADE_CANCELLED, TRADE_EXPIRED,
            // FRIEND_REQUEST, FRIEND_ACCEPTED
            { type: "text", name: "kind", required: true, max: 40 },
            // name of the other user when the event happened
            { type: "text", name: "actorName", max: 200 },
            { type: "text", name: "trade", max: 40 },
            // TRADE or GIFT
            { type: "text", name: "tradeKind", max: 10 },
            // pokémon summaries (same shape as trades.offeredSummary)
            { type: "json", name: "pokemon", maxSize: 4000 },
            { type: "json", name: "otherPokemon", maxSize: 4000 },
            { type: "bool", name: "read" },
            { type: "autodate", name: "created", onCreate: true, onUpdate: false },
        ],
        indexes: [
            "CREATE INDEX idx_notifications_user_created ON notifications (user, created)",
        ],
    });
    app.save(notifications);
}, (app) => {
    app.delete(app.findCollectionByNameOrId("notifications"));
});
