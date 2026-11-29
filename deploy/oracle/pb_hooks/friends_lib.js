// Shared code of pb_hooks/friends.pb.js and pb_hooks/trades.pb.js (loaded with require: PocketBase runs each handler in isolation).

/** The app says it is open about every minute: older than this = offline. */
const ONLINE_WINDOW_MS = 150 * 1000;
const MAX_PENDING_SENT = 30;
const SEARCH_LIMIT = 20;

/** The friendship between two users, whoever asked; null if none. */
function findFriendship(app, a, b) {
    try {
        return app.findFirstRecordByFilter("friendships",
            "(requester = {:a} && addressee = {:b}) || (requester = {:b} && addressee = {:a})", { a: a, b: b });
    } catch (_) {
        return null;
    }
}

function areFriends(app, a, b) {
    const friendship = findFriendship(app, a, b);
    return !!friendship && friendship.getString("status") === "ACCEPTED";
}

/** An approved user other than me, or a 400 error. */
function findOtherApprovedUser(app, me, userId) {
    if (!userId || userId === me) {
        throw new BadRequestError("Choose another user.");
    }
    let user = null;
    try {
        user = app.findRecordById("users", userId);
    } catch (_) { }
    if (!user || user.getString("status") !== "APPROVED") {
        throw new BadRequestError("This user does not exist.");
    }
    return user;
}

/** ONLINE / AWAY / OFFLINE of a presence record (null = never seen). */
function presenceStatus(presence, nowMs) {
    if (!presence) {
        return "OFFLINE";
    }
    const lastSeen = presence.getInt("lastSeenMs");
    if (!lastSeen || nowMs - lastSeen > ONLINE_WINDOW_MS) {
        return "OFFLINE";
    }
    return presence.getInt("awaySinceMs") > 0 ? "AWAY" : "ONLINE";
}

function isoOrEmpty(ms) {
    return ms > 0 ? new Date(ms).toISOString() : "";
}

module.exports = {
    ONLINE_WINDOW_MS,
    MAX_PENDING_SENT,
    SEARCH_LIMIT,
    findFriendship,
    areFriends,
    findOtherApprovedUser,
    presenceStatus,
    isoOrEmpty,
};
