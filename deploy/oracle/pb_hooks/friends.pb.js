/// <reference path="../pb_data/types.d.ts" />

// Friends routes (approved users only). Every change happens here.
//
//   GET  /api/pokehome/friends                    my friends (with online / away / offline), requests received and sent
//   GET  /api/pokehome/friends/search?q=          approved users whose name contains q, with my relation to each
//   POST /api/pokehome/friends/{userId}/request   ask to be friends (accepts at once if that user already asked me)
//   POST /api/pokehome/friends/{userId}/accept    accept a request received from that user
//   POST /api/pokehome/friends/{userId}/remove    decline a request, cancel mine, or remove a friend
//   POST /api/pokehome/presence                   the app is open (JSON: away = idle or hidden)

routerAdd("GET", "/api/pokehome/friends", (e) => {
    require(`${__hooks}/trades_lib.js`).requireApproved(e);
    const lib = require(`${__hooks}/friends_lib.js`);
    const me = e.auth.id;
    const nowMs = Date.now();

    const friendships = e.app.findRecordsByFilter("friendships",
        "requester = {:me} || addressee = {:me}", "-created", 500, 0, { me: me });

    const friends = [];
    const received = [];
    const sent = [];
    for (const friendship of friendships) {
        const isRequester = friendship.getString("requester") === me;
        const otherId = isRequester ? friendship.getString("addressee") : friendship.getString("requester");
        let other = null;
        try {
            other = e.app.findRecordById("users", otherId);
        } catch (_) { }
        if (!other || other.getString("status") !== "APPROVED") {
            continue;
        }
        const name = other.getString("name");

        if (friendship.getString("status") === "ACCEPTED") {
            let presence = null;
            try {
                presence = e.app.findFirstRecordByFilter("presence", "user = {:u}", { u: otherId });
            } catch (_) { }
            friends.push({
                userId: otherId,
                name: name,
                status: lib.presenceStatus(presence, nowMs),
                lastSeen: lib.isoOrEmpty(presence ? presence.getInt("lastSeenMs") : 0),
                awaySince: lib.isoOrEmpty(presence ? presence.getInt("awaySinceMs") : 0),
            });
        } else if (isRequester) {
            sent.push({ userId: otherId, name: name, created: friendship.getString("created") });
        } else {
            received.push({ userId: otherId, name: name, created: friendship.getString("created") });
        }
    }

    const order = { ONLINE: 0, AWAY: 1, OFFLINE: 2 };
    friends.sort((a, b) => (order[ a.status ] - order[ b.status ]) || a.name.localeCompare(b.name));

    return e.json(200, { friends: friends, received: received, sent: sent });
}, $apis.requireAuth("users"));

routerAdd("GET", "/api/pokehome/friends/search", (e) => {
    require(`${__hooks}/trades_lib.js`).requireApproved(e);
    const lib = require(`${__hooks}/friends_lib.js`);
    const me = e.auth.id;
    const q = String(e.request.url.query().get("q") || "").trim().slice(0, 50);
    if (!q) {
        return e.json(200, { users: [] });
    }

    const users = e.app.findRecordsByFilter("users",
        "status = 'APPROVED' && id != {:me} && name ~ {:q}", "name", lib.SEARCH_LIMIT, 0, { me: me, q: q });

    return e.json(200, {
        users: users.map(user => {
            const friendship = lib.findFriendship(e.app, me, user.id);
            let relation = "NONE";
            if (friendship) {
                relation = friendship.getString("status") === "ACCEPTED"
                    ? "FRIEND"
                    : friendship.getString("requester") === me ? "SENT" : "RECEIVED";
            }
            return { userId: user.id, name: user.getString("name"), relation: relation };
        }),
    });
}, $apis.requireAuth("users"));

routerAdd("POST", "/api/pokehome/friends/{userId}/request", (e) => {
    require(`${__hooks}/trades_lib.js`).requireApproved(e);
    const lib = require(`${__hooks}/friends_lib.js`);
    const me = e.auth.id;
    const other = lib.findOtherApprovedUser(e.app, me, e.request.pathValue("userId"));

    let result = "SENT";
    e.app.runInTransaction((txApp) => {
        const existing = lib.findFriendship(txApp, me, other.id);
        if (existing) {
            if (existing.getString("status") === "ACCEPTED") {
                throw new BadRequestError("You are already friends.");
            }
            if (existing.getString("requester") === me) {
                throw new BadRequestError("Request already sent.");
            }
            // that user already asked me: asking back accepts it
            existing.set("status", "ACCEPTED");
            txApp.save(existing);
            require(`${__hooks}/notifications_lib.js`).notify(txApp, other.id, "FRIEND_ACCEPTED", me);
            result = "ACCEPTED";
            return;
        }

        const pending = txApp.countRecords("friendships",
            $dbx.exp("requester = {:me} AND status = 'PENDING'", { me: me }));
        if (pending >= lib.MAX_PENDING_SENT) {
            throw new BadRequestError("Too many requests waiting for an answer.");
        }

        const friendship = new Record(txApp.findCollectionByNameOrId("friendships"));
        friendship.set("requester", me);
        friendship.set("addressee", other.id);
        friendship.set("status", "PENDING");
        txApp.save(friendship);
        require(`${__hooks}/notifications_lib.js`).notify(txApp, other.id, "FRIEND_REQUEST", me);
    });

    return e.json(200, { result: result });
}, $apis.requireAuth("users"));

routerAdd("POST", "/api/pokehome/friends/{userId}/accept", (e) => {
    require(`${__hooks}/trades_lib.js`).requireApproved(e);
    const lib = require(`${__hooks}/friends_lib.js`);
    const me = e.auth.id;
    const other = lib.findOtherApprovedUser(e.app, me, e.request.pathValue("userId"));

    e.app.runInTransaction((txApp) => {
        const friendship = lib.findFriendship(txApp, me, other.id);
        if (!friendship || friendship.getString("status") !== "PENDING" || friendship.getString("addressee") !== me) {
            throw new BadRequestError("No request from this user.");
        }
        friendship.set("status", "ACCEPTED");
        txApp.save(friendship);
        require(`${__hooks}/notifications_lib.js`).notify(txApp, other.id, "FRIEND_ACCEPTED", me);
    });

    return e.json(200, { result: "ACCEPTED" });
}, $apis.requireAuth("users"));

routerAdd("POST", "/api/pokehome/friends/{userId}/remove", (e) => {
    require(`${__hooks}/trades_lib.js`).requireApproved(e);
    const lib = require(`${__hooks}/friends_lib.js`);
    const me = e.auth.id;
    const userId = e.request.pathValue("userId");
    if (!userId || userId === me) {
        throw new BadRequestError("Choose another user.");
    }

    const friendship = lib.findFriendship(e.app, me, userId);
    if (!friendship) {
        throw new NotFoundError("No friendship with this user.");
    }
    e.app.delete(friendship);

    return e.json(200, { result: "REMOVED" });
}, $apis.requireAuth("users"));

routerAdd("POST", "/api/pokehome/presence", (e) => {
    require(`${__hooks}/trades_lib.js`).requireApproved(e);
    const me = e.auth.id;
    const away = e.requestInfo().body.away === true;
    const nowMs = Date.now();

    let presence = null;
    try {
        presence = e.app.findFirstRecordByFilter("presence", "user = {:me}", { me: me });
    } catch (_) {
        presence = new Record(e.app.findCollectionByNameOrId("presence"));
        presence.set("user", me);
    }

    const awaySince = presence.getInt("awaySinceMs");
    presence.set("lastSeenMs", nowMs);
    presence.set("awaySinceMs", away ? (awaySince > 0 ? awaySince : nowMs) : 0);
    e.app.save(presence);

    return e.json(200, { ok: true });
}, $apis.requireAuth("users"));
