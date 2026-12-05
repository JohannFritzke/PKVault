# Cloud and backups

## Backups on this PC

Before each **Save**, PKVault creates a `.zip` backup with the PKVault storage and all saves. Backups are in **Settings → Backups**.

- **Create backup now** creates a manual backup.
- **Restore** brings PKVault and the saves back to how they were in that backup. A new backup is created before restoring.
- The `.zip` files can be opened outside PKVault.

<img src="../img/backups.png" alt="Backups on this PC" />

## Cloud account

The cloud is optional. It keeps one more copy of your data on the group server and unlocks friends and trades.

1. Click your avatar, top right, then **Connect the cloud**. Or open **Settings → Cloud**.
2. Choose **Sign in with Google** or **Sign in with GitHub** and finish the login in the browser. Always use the same option: the other one creates a separate account.
3. The account is **Waiting for approval** until the server administrator approves it. Meanwhile, everything works on this PC.

The server is private. The administrator can refuse or block accounts. What is stored and who can see it is described in the server privacy policy.

<img src="../img/cloud.png" alt="Cloud settings" />

## Sync

With an approved account, PKVault syncs the **Storage** and the **saves** between your computers. It checks when the app opens, every 2 minutes and after each **Save**. Only you can see your data.

- **Save files**: every time the game writes the file, PKVault sends a new version. On your other computers, the file is updated where it is.
- **Storage**: a **Save** sends the Storage together with the saves it changed. On your other computers they arrive together, so no pokémon is lost or doubled.
- Before replacing anything on this PC, PKVault makes a local backup (**before_cloud_sync**). The cloud keeps the last 5 versions of each save.
- With pending actions, nothing is downloaded: the save stays **Waiting** until you save or undo.

### Conflicts

If the same save changed **on this PC and on another one** since the last sync, PKVault does not pick one by itself. The card turns amber, with **Resolve**. The dialog shows both versions (play time, date, pokémon and what changed it) and you choose which one stays. The other one goes to the backups.

These are conflicts too:

- a save with **less play time** than the cloud version (for example, an old backup that was restored);
- the **first sync** of a save that already exists on this PC and differs from the cloud one;
- the **Storage** saved on both computers.

While a save is in conflict it is **read only**. If the conflict involves the Storage, **Save** is blocked until you resolve it.

### Saves coming from another computer

If a save is in the cloud but not on this PC, PKVault looks in this PC's emulators. If it finds it, it asks **Use this file?**. If not, it puts the save in the `PKVault/saves` folder and tells you. To play, point your emulator there or move the file.

### Turning it on and off

Every save starts on. Click the cloud on the card to see its state or **Stop sending to the cloud**. Turning it off only stops sending: the cloud versions stay. When a save is off, the balloon shows **Delete cloud copies…**.

Deleting a save on this PC does **not** delete the cloud copy: with the cloud on, it comes back on the next sync. To remove it for good, turn its cloud off, then delete the file.

**Sync now** checks right away. This PC's backups stay the same: the cloud is an extra copy.

## Notifications

The bell, at the top, gathers:

- **Now**: warnings of this computer, like a save changed outside PKVault;
- trades, friend requests, backup or sync failures and new versions of the app.

Notifications become read when they show in the list. Click one to go to the right page. The bell keeps the last 50.

<img src="../img/notifications.png" alt="Notifications" />

## App updates

When a new version is out, it shows in the bell. On Windows, **Update** downloads the new version, closes the app and opens it again already updated. The button is locked while there are pending actions.
