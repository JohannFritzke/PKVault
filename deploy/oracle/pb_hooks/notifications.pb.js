/// <reference path="../pb_data/types.d.ts" />

// Bell notifications of the logged user.
//
//   GET  /api/pokehome/notifications        last 50, newest first: { items: [...], unread }
//   POST /api/pokehome/notifications/read   JSON { ids: [...] }: marks those (of the current user) as read

routerAdd("GET", "/api/pokehome/notifications", (e) => {
    const me = e.auth.id;
    const lib = require(`${__hooks}/notifications_lib.js`);

    const records = e.app.findRecordsByFilter("notifications", "user = {:me}", "-created,-id", lib.KEEP_PER_USER, 0, { me: me });

    const json = (record, name) => {
        const raw = record.getString(name);
        if (!raw) {
            return null;
        }
        try {
            const value = JSON.parse(raw);
            return value && typeof value === "object" ? value : null;
        } catch (_) {
            return null;
        }
    };

    let unread = 0;
    const items = records.map((record) => {
        const read = record.getBool("read");
        if (!read) {
            unread++;
        }
        return {
            id: record.id,
            kind: record.getString("kind"),
            actorName: record.getString("actorName"),
            trade: record.getString("trade"),
            tradeKind: record.getString("tradeKind"),
            pokemon: json(record, "pokemon"),
            otherPokemon: json(record, "otherPokemon"),
            read: read,
            created: record.getString("created"),
        };
    });

    return e.json(200, { items: items, unread: unread });
}, $apis.requireAuth("users"));

routerAdd("POST", "/api/pokehome/notifications/read", (e) => {
    const me = e.auth.id;
    const body = e.requestInfo().body || {};
    const ids = Array.isArray(body.ids) ? body.ids.map(String).filter(Boolean).slice(0, 100) : [];

    let count = 0;
    e.app.runInTransaction((txApp) => {
        for (const id of ids) {
            let record;
            try {
                record = txApp.findRecordById("notifications", id);
            } catch (_) {
                continue;
            }
            if (record.getString("user") !== me || record.getBool("read")) {
                continue;
            }
            record.set("read", true);
            txApp.save(record);
            count++;
        }
    });

    return e.json(200, { read: count });
}, $apis.requireAuth("users"));
