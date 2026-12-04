/// <reference path="../pb_data/types.d.ts" />

// Save sync routes (docs/fork/save-sync.md). Clients never write vault_backups, vault_saves
// or vault_save_versions directly: every new version goes through /commit, which only accepts
// a version based on the current head (otherwise 409, nothing written).
//
//   GET    /api/pokehome/vault/state                     current PKVault data + every save with its head version
//   POST   /api/pokehome/vault/commit                    multipart: manifest (json) + optional "db" file + one file per save
//   POST   /api/pokehome/vault/saves/{saveId}/enabled    { enabled: bool }, for the whole account
//   DELETE /api/pokehome/vault/saves/{saveId}            only a disabled save: the save and all its versions
//
// manifest = {
//   device, appVersion,
//   db?: { parent: <vault_backups id> | null, sha256 },
//   saves: [ { saveId, parent: <vault_save_versions id> | null, sha256, playTime, file: <multipart field>,
//              version, generation, trainerName, tid, fileName } ]
// }
// With a db, the saves are the package of that "Save": all written together or nothing.

routerAdd("GET", "/api/pokehome/vault/state", (e) => {
    const lib = require(`${__hooks}/vault_sync_lib.js`);
    lib.requireApproved(e);
    const me = e.auth.id;

    const saves = e.app.findRecordsByFilter("vault_saves", "owner = {:owner}", "saveId", 1000, 0, { owner: me });
    return e.json(200, {
        db: lib.backupInfo(lib.dbHead(e.app, me)),
        saves: saves.map((record) => lib.saveInfo(e.app, record)),
    });
});

routerAdd("POST", "/api/pokehome/vault/commit", (e) => {
    const lib = require(`${__hooks}/vault_sync_lib.js`);
    lib.requireApproved(e);
    const me = e.auth.id;
    const body = e.requestInfo().body;

    let manifest;
    try {
        manifest = JSON.parse(String(lib.readBodyValue(body, "manifest") || ""));
    } catch (_) {
        throw new BadRequestError("Invalid manifest.");
    }
    const device = String(manifest.device || "").slice(0, 100);
    const appVersion = String(manifest.appVersion || "").slice(0, 50);
    const db = manifest.db || null;
    const saves = Array.isArray(manifest.saves) ? manifest.saves : [];
    if (!device) {
        throw new BadRequestError("Missing device.");
    }
    if (!db && saves.length === 0) {
        throw new BadRequestError("Nothing to commit.");
    }

    const fileOf = (field) => {
        const files = e.findUploadedFiles(field);
        if (!files || files.length !== 1) {
            throw new BadRequestError(`A single file is required for "${field}".`);
        }
        return files[ 0 ];
    };

    if (db && !lib.isSha256(db.sha256)) {
        throw new BadRequestError("Invalid db sha256.");
    }
    const dbFile = db ? fileOf("db") : null;
    const seen = {};
    const items = saves.map((s) => {
        const saveId = String(s.saveId || "");
        if (!/^[0-9]{1,20}$/.test(saveId) || seen[ saveId ]) {
            throw new BadRequestError("Invalid or repeated saveId.");
        }
        seen[ saveId ] = true;
        if (!lib.isSha256(s.sha256)) {
            throw new BadRequestError("Invalid save sha256.");
        }
        return { input: s, saveId: saveId, file: fileOf(String(s.file || "")) };
    });

    let conflicts = [];
    let result = null;

    e.app.runInTransaction((txApp) => {
        // R2: every parent must be the current head
        const head = lib.dbHead(txApp, me);
        if (db && (head ? head.id : null) !== (db.parent || null)) {
            conflicts.push({ kind: "DB", head: lib.backupInfo(head) });
        }
        for (const item of items) {
            const row = lib.findSave(txApp, me, item.saveId);
            const headId = row ? (row.getString("head") || null) : null;
            if (row && !row.getBool("enabled")) {
                conflicts.push({ kind: "DISABLED", saveId: item.saveId });
            } else if (headId !== (item.input.parent || null)) {
                conflicts.push({ kind: "SAVE", saveId: item.saveId, head: lib.versionInfo(lib.findVersion(txApp, headId)) });
            }
            item.row = row;
        }
        if (conflicts.length > 0) {
            return;     // nothing written
        }

        let dbRecord = null;
        if (db) {
            dbRecord = new Record(txApp.findCollectionByNameOrId("vault_backups"));
            dbRecord.set("owner", me);
            dbRecord.set("file", dbFile);
            dbRecord.set("sha256", db.sha256);
            dbRecord.set("device", device);
            dbRecord.set("appVersion", appVersion);
            if (db.parent) {
                dbRecord.set("parent", db.parent);
            }
            dbRecord.set("saves", []);
            txApp.save(dbRecord);
        }

        const versionsCollection = txApp.findCollectionByNameOrId("vault_save_versions");
        const created = [];
        for (const item of items) {
            const s = item.input;
            let row = item.row;
            if (!row) {
                row = new Record(txApp.findCollectionByNameOrId("vault_saves"));
                row.set("owner", me);
                row.set("saveId", item.saveId);
                row.set("enabled", true);
            }
            row.set("version", parseInt(s.version, 10) || 0);
            row.set("generation", parseInt(s.generation, 10) || 0);
            row.set("trainerName", String(s.trainerName || "").slice(0, 50));
            row.set("tid", parseInt(s.tid, 10) || 0);
            row.set("fileName", String(s.fileName || "").replace(/[\\/:*?"<>|]/g, "_").slice(0, 200));
            txApp.save(row);

            const version = new Record(versionsCollection);
            version.set("owner", me);
            version.set("save", row.id);
            version.set("file", item.file);
            version.set("sha256", s.sha256);
            version.set("playTime", parseInt(s.playTime, 10) || 0);
            version.set("device", device);
            version.set("appVersion", appVersion);
            if (s.parent) {
                version.set("parent", s.parent);
            }
            if (dbRecord) {
                version.set("package", dbRecord.id);
            }
            txApp.save(version);

            row.set("head", version.id);
            txApp.save(row);
            item.row = row;
            created.push({ saveId: item.saveId, version: lib.versionInfo(version) });
        }

        if (dbRecord && created.length > 0) {
            dbRecord.set("saves", created.map((c) => c.version.id));
            txApp.save(dbRecord);
        }

        result = { db: lib.backupInfo(dbRecord), saves: created };
    });

    if (conflicts.length > 0) {
        return e.json(409, { message: "The server has newer versions.", conflicts: conflicts });
    }

    for (const item of items) {
        try {
            lib.pruneVersions(e.app, item.row);
        } catch (err) {
            e.app.logger().error("vault_save_versions prune failed", "save", item.saveId, "error", String(err));
        }
    }
    return e.json(200, result);
});

routerAdd("POST", "/api/pokehome/vault/saves/{saveId}/enabled", (e) => {
    const lib = require(`${__hooks}/vault_sync_lib.js`);
    lib.requireApproved(e);
    const row = lib.findSave(e.app, e.auth.id, e.request.pathValue("saveId"));
    if (!row) {
        throw new NotFoundError("Unknown save.");
    }
    const enabled = lib.readBodyValue(e.requestInfo().body, "enabled");
    row.set("enabled", enabled === true || enabled === "true");
    e.app.save(row);
    return e.json(200, lib.saveInfo(e.app, row));
});

routerAdd("DELETE", "/api/pokehome/vault/saves/{saveId}", (e) => {
    const lib = require(`${__hooks}/vault_sync_lib.js`);
    lib.requireApproved(e);
    const row = lib.findSave(e.app, e.auth.id, e.request.pathValue("saveId"));
    if (!row) {
        throw new NotFoundError("Unknown save.");
    }
    if (row.getBool("enabled")) {
        throw new BadRequestError("Turn the cloud off for this save before deleting it.");
    }
    // versions go with the save (cascade)
    e.app.delete(row);
    return e.json(200, { deleted: true });
});
