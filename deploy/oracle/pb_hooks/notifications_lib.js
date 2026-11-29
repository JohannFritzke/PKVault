// Shared code to write bell notifications (loaded with require from the trades and friends hooks).

const KEEP_PER_USER = 50;

function userName(txApp, userId) {
    try {
        return txApp.findRecordById("users", userId).getString("name");
    } catch (_) {
        return "";
    }
}

/**
 * Adds a notification for `userId` about something `actorId` did, and keeps only the last 50 of that user.
 * Never throws: a notification must not break the action that caused it.
 * fields: { trade, tradeKind, pokemon, otherPokemon }
 */
function notify(txApp, userId, kind, actorId, fields) {
    try {
        const record = new Record(txApp.findCollectionByNameOrId("notifications"));
        record.set("user", userId);
        record.set("kind", kind);
        record.set("actorName", actorId ? userName(txApp, actorId) : "");
        record.set("read", false);
        const f = fields || {};
        if (f.trade) record.set("trade", f.trade);
        if (f.tradeKind) record.set("tradeKind", f.tradeKind);
        if (f.pokemon) record.set("pokemon", f.pokemon);
        if (f.otherPokemon) record.set("otherPokemon", f.otherPokemon);
        txApp.save(record);

        const old = txApp.findRecordsByFilter("notifications", "user = {:user}", "-created,-id", 100, KEEP_PER_USER, { user: userId });
        for (const item of old) {
            txApp.delete(item);
        }
    } catch (err) {
        txApp.logger().error("notification failed", "kind", kind, "user", userId, "error", String(err));
    }
}

module.exports = {
    KEEP_PER_USER,
    notify,
};
