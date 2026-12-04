/// <reference path="../pb_data/types.d.ts" />

// Helpers of vault_sync.pb.js (docs/fork/save-sync.md).

const KEEP_SAVE_VERSIONS = 5;

function requireApproved(e) {
    if (!e.auth || e.auth.getString("status") !== "APPROVED") {
        throw new ForbiddenError("Your account is waiting for approval.");
    }
}

function readBodyValue(body, name) {
    const value = body[ name ];
    if (Array.isArray(value)) {
        return value.length > 0 ? value[ 0 ] : undefined;
    }
    return value;
}

function isSha256(value) {
    return typeof value === "string" && /^[a-f0-9]{64}$/.test(value);
}

/** Current PKVault data (newest vault_backups record) of a user, or null. */
function dbHead(app, owner) {
    const records = app.findRecordsByFilter("vault_backups", "owner = {:owner}", "-created", 1, 0, { owner: owner });
    return records.length > 0 ? records[ 0 ] : null;
}

function findSave(app, owner, saveId) {
    try {
        return app.findFirstRecordByFilter("vault_saves", "owner = {:owner} && saveId = {:saveId}", { owner: owner, saveId: saveId });
    } catch (_) {
        return null;
    }
}

function findVersion(app, id) {
    if (!id) {
        return null;
    }
    try {
        return app.findRecordById("vault_save_versions", id);
    } catch (_) {
        return null;
    }
}

function backupInfo(record) {
    if (!record) {
        return null;
    }
    return {
        id: record.id,
        sha256: record.getString("sha256"),
        parent: record.getString("parent") || null,
        device: record.getString("device"),
        appVersion: record.getString("appVersion"),
        file: record.getString("file"),
        created: record.getString("created"),
        saves: record.get("saves") || [],
    };
}

function versionInfo(record) {
    if (!record) {
        return null;
    }
    return {
        id: record.id,
        sha256: record.getString("sha256"),
        playTime: record.getInt("playTime"),
        parent: record.getString("parent") || null,
        package: record.getString("package") || null,
        device: record.getString("device"),
        appVersion: record.getString("appVersion"),
        file: record.getString("file"),
        created: record.getString("created"),
    };
}

function saveInfo(app, record) {
    return {
        saveId: record.getString("saveId"),
        enabled: record.getBool("enabled"),
        version: record.getInt("version"),
        generation: record.getInt("generation"),
        trainerName: record.getString("trainerName"),
        tid: record.getInt("tid"),
        fileName: record.getString("fileName"),
        head: versionInfo(findVersion(app, record.getString("head"))),
    };
}

/** Deletes the versions of a save beyond the newest KEEP_SAVE_VERSIONS (never the head). */
function pruneVersions(app, saveRecord) {
    const old = app.findRecordsByFilter(
        "vault_save_versions", "save = {:save}", "-created", 1000, KEEP_SAVE_VERSIONS, { save: saveRecord.id },
    );
    const head = saveRecord.getString("head");
    for (const record of old) {
        if (record.id !== head) {
            app.delete(record);
        }
    }
    return old.length;
}

module.exports = {
    KEEP_SAVE_VERSIONS,
    requireApproved,
    readBodyValue,
    isSha256,
    dbHead,
    findSave,
    findVersion,
    backupInfo,
    versionInfo,
    saveInfo,
    pruneVersions,
};
