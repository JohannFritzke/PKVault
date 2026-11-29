# Storage

**Storage** has two panels side by side. Each one shows the PKVault storage or one of your saves. Use the list at the top of each panel to choose what it shows. Click a Pokémon to open its details in a window.

<img src="../img/storage.png" alt="Storage with two panels" />

## Banks and boxes

- **Banks** are at the top of the page and organize the boxes. Each bank keeps a **view**: which boxes and saves show when it is chosen. The bank marked as **default** opens with the app.
- **Boxes** hold Pokémon, like in the games. You can create, rename, reorder, change the slot count and delete boxes. The box type (Box, Party, Daycare…) is only informative.
- **External files** banks are created from the folders of `.pk3`, `.pk4`… files and cannot be edited (see [Settings](./7-settings.md)).

Deleting a bank or a box also deletes the Pokémon inside it.

## One Pokémon, one place

Each Pokémon is **either** in a save **or** in the PKVault storage, never both. Moving from a save to PKVault takes the Pokémon out of the save, and moving from PKVault to a save takes it out of the storage.

## Variants

The PKVault storage does not depend on a generation. When you move a Pokémon to a save of a **newer generation**, PKVault creates a **variant** of it for that generation by itself. Moving to an **older** generation is not allowed, because Pokémon data would be lost.

- Each Pokémon can have one variant per generation, and one of them is the **main** one (**Set as main**, in the details).
- Variants share experience, level and EVs.
- The conversion may not be perfect and sometimes makes an illegal Pokémon. Issues show in the details, under **Legality (PKHeX)**, and can be fixed in PKHeX.

## Actions

Open a Pokémon and choose an action at the bottom of the details window:

- **Move**: inside the box, between boxes, from PKVault to a save, from a save to PKVault or between saves. If the target slot is taken, both Pokémon swap places. When the target is of a newer generation, PKVault creates the right variant.
- **Edit**: nickname, moves and EVs. With **Hide cheats when editing Pokémon** on, the options that make illegal Pokémon are hidden.
- **Evolve**: for Pokémon that evolve by trade. If the evolution needs an item, the Pokémon must hold it.
- **Release**: deletes the Pokémon. On a variant, deletes only that variant.
- **Offer in trade**: offers a trade or gives the Pokémon as a gift to a friend (see [Trades](./4-trades.md)).

<img src="../img/details.png" alt="Pokémon details" />

Box actions, in the menu of each box:

- **Sort pokémons**: sorts by national Pokédex, with the option to leave slots for missing species. Creates new boxes when there is not enough space.
- **Sync Pokédex**: copies what was seen and caught between the Pokédex of the chosen saves, taking forms, gender and shiny into account.

## Multi-selection

Select several Pokémon to act on all of them at once, for example to move a whole box.

<img src="../img/multi-select.png" alt="Multi-selection" />

## Pending actions and Save

Nothing is written right away. Each action goes to the list of **pending actions**, at the bottom of the page:

- **Undo** cancels the last action;
- **Save** creates a backup and writes everything to the storage and the saves.

Some things (trades, deleting a save, updating the app) need no pending actions. Save or discard them first.
