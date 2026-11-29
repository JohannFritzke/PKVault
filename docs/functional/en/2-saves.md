# Saves

The **Saves** page shows the save files PKVault manages, grouped by generation. PKVault reads the saves **where they are**: it does not copy or move the files.

<img src="../img/saves.png" alt="Saves page" />

## Finding saves

- **Find saves**: PKVault looks into the installed emulators (for example mGBA, melonDS, DeSmuME, Citra, Azahar, RetroArch) and lists the saves it found. Check the ones you want and click **Add selected**.
  - **Already added**: the save is already in the list.
  - **Duplicate save**: it is a copy of a save already in the list.
- **Search a folder**: pick the folder of your saves or of the emulator. Very large folders, the root of a drive and system folders are refused: pick a more specific folder.
- **Upload save file**: drag the files onto the window or click to choose them. They are copied to the `saves-uploads` folder of the app.
- In **Settings → Main → Save folders and files** you can add or remove folders and files by hand.

## The save card

Each card shows the game, the trainer (name, gender and TID), how many Pokémon the save has, the play time and the file path. Click the card to open it in **Storage**.

In the card menu:

- **Open in Storage**
- **Open the file folder**
- **Download a copy of the file**
- **Delete the save file**: deletes the file from the disk. It cannot be undone, but the Pokémon already in the PKVault storage stay there. Only possible without pending actions.

## When the game and PKVault use the same save

PKVault only writes to the save when you click **Save**. To avoid losing progress:

- do not play and use PKVault with the same save at the same time;
- after saving in the game, click **Reload saves & data** (at the top) so PKVault reads the save again.

If the file changes while PKVault is open, a warning shows in **Now**, in the notifications bell.
