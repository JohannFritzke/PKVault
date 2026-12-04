/// <reference path="../pb_data/types.d.ts" />

// Save sync (docs/fork/save-sync.md):
// - vault_saves: one row per save of an account (save id = PKVault save id), with its current version (head)
//   and whether the save is synced (enabled, for the whole account).
// - vault_save_versions: the versions of each save (newest 5 kept), each based on a parent version.
// - vault_backups becomes the PKVault data (db + storage files, without saves). `saves` lists the save versions
//   sent in the same "Save" (package). Same content twice is allowed now (a revert is a new version).
// Clients only read these collections (files included). Every write goes through pb_hooks/vault_sync.pb.js,
// which only accepts a version based on the current head.
const APPROVED = "@request.auth.status = 'APPROVED'";
const OWNER_READ = `${APPROVED} && owner = @request.auth.id`;

migrate((app) => {
    const users = app.findCollectionByNameOrId("users");
    const backups = app.findCollectionByNameOrId("vault_backups");

    const saves = new Collection({
        type: "base",
        name: "vault_saves",
        listRule: OWNER_READ,
        viewRule: OWNER_READ,
        createRule: null,
        updateRule: null,
        deleteRule: null,
        fields: [
            { type: "relation", name: "owner", required: true, collectionId: users.id, maxSelect: 1, cascadeDelete: true },
            { type: "text", name: "saveId", required: true, max: 20 },
            { type: "bool", name: "enabled" },
            // display only
            { type: "number", name: "version" },
            { type: "number", name: "generation" },
            { type: "text", name: "trainerName", max: 50 },
            { type: "number", name: "tid" },
            // file name on the computer that sent it: kept when the save is imported on another computer
            { type: "text", name: "fileName", max: 200 },
            { type: "autodate", name: "created", onCreate: true, onUpdate: false },
            { type: "autodate", name: "updated", onCreate: true, onUpdate: true },
        ],
        indexes: [
            "CREATE UNIQUE INDEX idx_vault_saves_owner_save ON vault_saves (owner, saveId)",
        ],
    });
    app.save(saves);

    const versions = new Collection({
        type: "base",
        name: "vault_save_versions",
        listRule: OWNER_READ,
        viewRule: OWNER_READ,
        createRule: null,
        updateRule: null,
        deleteRule: null,
        fields: [
            { type: "relation", name: "owner", required: true, collectionId: users.id, maxSelect: 1, cascadeDelete: true },
            { type: "relation", name: "save", required: true, collectionId: saves.id, maxSelect: 1, cascadeDelete: true },
            { type: "file", name: "file", required: true, maxSelect: 1, maxSize: 32 * 1024 * 1024, protected: true },
            { type: "text", name: "sha256", required: true, min: 64, max: 64, pattern: "^[a-f0-9]{64}$" },
            { type: "number", name: "playTime" },
            // the "Save" (vault_backups record) this version was sent with; empty = changed by the game only
            { type: "relation", name: "package", collectionId: backups.id, maxSelect: 1, cascadeDelete: false },
            { type: "text", name: "device", required: true, max: 100 },
            { type: "text", name: "appVersion", max: 50 },
            { type: "autodate", name: "created", onCreate: true, onUpdate: false },
        ],
        indexes: [
            "CREATE INDEX idx_vault_save_versions_save_created ON vault_save_versions (save, created)",
        ],
    });
    app.save(versions);

    // self relation and head: need the collection ids, added after the first save
    versions.fields.add(new RelationField({ name: "parent", collectionId: versions.id, maxSelect: 1, cascadeDelete: false }));
    app.save(versions);
    saves.fields.add(new RelationField({ name: "head", collectionId: versions.id, maxSelect: 1, cascadeDelete: false }));
    app.save(saves);

    backups.fields.add(new JSONField({ name: "saves", maxSize: 20000 }));
    backups.createRule = null;
    backups.updateRule = null;
    backups.deleteRule = null;
    backups.indexes = [
        "CREATE INDEX idx_vault_backups_owner_created ON vault_backups (owner, created)",
        "CREATE INDEX idx_vault_backups_owner_sha256 ON vault_backups (owner, sha256)",
    ];
    app.save(backups);
}, (app) => {
    const backups = app.findCollectionByNameOrId("vault_backups");
    backups.fields.removeByName("saves");
    backups.createRule = `${APPROVED} && owner = @request.auth.id`;
    backups.deleteRule = `${APPROVED} && owner = @request.auth.id`;
    backups.indexes = [
        "CREATE INDEX idx_vault_backups_owner_created ON vault_backups (owner, created)",
        "CREATE UNIQUE INDEX idx_vault_backups_owner_sha256 ON vault_backups (owner, sha256)",
    ];
    app.save(backups);

    const saves = app.findCollectionByNameOrId("vault_saves");
    saves.fields.removeByName("head");
    app.save(saves);
    app.delete(app.findCollectionByNameOrId("vault_save_versions"));
    app.delete(app.findCollectionByNameOrId("vault_saves"));
});
