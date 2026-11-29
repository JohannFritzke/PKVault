# Technical

## Requirements

- Windows 10 or 11, 64-bit, with WebView2 (included in Windows 11).
- A screen of at least 1280x800. Mouse and keyboard, or a gamepad.

This fork is only released for Windows. The original project also has Linux, macOS, Steam Deck, Android and Docker versions.

## Files and folders

On Windows, PKVault keeps its own files in the same folder as `PKVault.exe`:

- `config/pkvault.json`: the settings;
- `config/notifications.json`: the notifications of this computer;
- `storage/`: the files of the stored Pokémon (for example `storage/3/0132 - DITTO - xxxxx.pk3`);
- `db/`: the PKVault database;
- `backup/`: the `.zip` backups;
- `logs/`: logs, useful to investigate issues.

The path of each folder shows in **Settings → About**. Apart from these files, PKVault only touches the saves you added, and only when you click **Save**.

## What is sent outside

- Without an account: none of your data. The app only asks GitHub whether a new version exists, and loads the profile pictures of the **About** page from it.
- With the cloud account: the backup copies, the Pokémon in trades and your name for your friends, all on the group server.

## Issues and suggestions

Use the [repository issues](https://github.com/JohannFritzke/PKVault/issues) or talk to the group administrator.
