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

## Backup and sync

With an approved account:

- after each **Save**, a copy of PKVault (storage and saves) is sent to the server. Only you can see your copies;
- when the app opens, and every few minutes, PKVault brings the newest version saved on **another computer**. Before that it creates a local backup (**before syncing**);
- if there are pending actions, the sync waits until you save or discard them;
- saves that exist on the other computer but not on this one are not copied.

**Sync now** checks right away. The backups of this PC stay the same: the cloud is one more copy.

## Notifications

The bell, at the top, gathers:

- **Now**: warnings of this computer, like a save changed outside PKVault;
- trades, friend requests, backup or sync failures and new versions of the app.

Notifications become read when they show in the list. Click one to go to the right page. The bell keeps the last 50.

<img src="../img/notifications.png" alt="Notifications" />

## App updates

When a new version is out, it shows in the bell. On Windows, **Update** downloads the new version, closes the app and opens it again already updated. The button is locked while there are pending actions.
