<p align="center">
    <img height="200" src="frontend/public/logo.svg" alt="PKVault logo" />
</p>

<h1 align="center">PKVault (fork by JohannFritzke)</h1>

<h6 align="center">
    <a href="https://github.com/JohannFritzke/PKVault/releases/latest"><b>RELEASES (Windows)</b></a>
    &nbsp;|&nbsp;
    <a href="https://github.com/Chnapy/PKVault"><b>ORIGINAL PROJECT</b></a>
</h6>

![License](https://img.shields.io/badge/License-GPLv3-green.svg)

## About this fork

This repository is a **fork** of [PKVault](https://github.com/Chnapy/PKVault), created by [Chnapy](https://github.com/Chnapy).
PKVault is a Pokémon storage and save manipulation tool based on [PKHeX](https://github.com/kwsch/PKHeX) by kwsch.
**All credit for the original app goes to its author.**

What this fork changes:

- a new, neutral visual design;
- automatic detection of saves;
- optional backups to a private server, with conflict resolution;
- friends, trades and notifications between approved users;
- self update of the Windows app from this repository's releases.

What this fork is:

- a **fan project** for the **personal use of a small group**, with **no commercial purpose**: nothing is sold, there are no ads, no donations are asked;
- **100% usable locally**: everything works on your computer without any account;
- the online features (server backups of saves and storage, friends, trades) need a login (Google or GitHub) and **manual approval by the server administrator** (the fork author). The server is private and is not offered to the public.

This fork does not distribute games, ROMs or save files.

## Sobre este fork (pt-br)

Este repositório é um **fork** do [PKVault](https://github.com/Chnapy/PKVault), criado por [Chnapy](https://github.com/Chnapy), que é baseado no [PKHeX](https://github.com/kwsch/PKHeX) (kwsch). **Todo o crédito do app original é do autor dele.**

Esta versão muda o visual e acrescenta alguns recursos: detecção automática de saves, backups num servidor, amigos, trocas, notificações e atualização automática no Windows.

É um **projeto de fã**, para **uso pessoal de um grupo pequeno**, **sem fins lucrativos**. O app funciona **100% localmente**. Só os backups no servidor, os amigos e as trocas exigem login e **aprovação do administrador** (o autor do fork). O servidor é particular e não é aberto ao público.

## Legal

- License: **GPLv3**, the same as the original project and PKHeX (see [LICENSE](./LICENSE) and [Licenses](#licenses)). The source code of every change is public in this repository.
- Pokémon and all related names, characters and images are trademarks and © of **Nintendo, The Pokémon Company and Game Freak**. This project is **not affiliated with, endorsed or sponsored by** them.
- No game files are included or distributed. Use the app only with saves of games you own.

---

> The sections below come from the original PKVault README and describe the **original project** (its downloads, Docker image and Steam usage), not this fork.

## Bulk features

- Storage & save manipulation
  - compatible with all pokémon games, from first generation to **Pokémon Legends: Z-A**
  - **move** pokémons between saves
  - **move** items between saves, inventories and pokémons held items
  - [**convert** pokémons to any generation](https://chnapy.github.io/PKVault/convert.html) (ex. G7 to G2)
  - **store** pokémons outside saves using banks & boxes
  - allow use of multiple **"variants"** for stored pokémons
  - move/delete actions
  - **edit** pokémon moves, EVs & nickname
  - **evolve** pokémons requiring trade or trade + held-item (ex. Kadabra -> Alakazam)
  - **link** a save pokémon with all his variants, sharing data like exp & EVs
  - use of **external PKM files**, outside PKVault environment
  - **backup** all saves & storage before any save action
    - backups listing
    - backups restore always possible
- Centralized **Pokédex** based on all listed saves
  - views with forms & genders
  - multiple filters: species name, seen/caught/owned/shiny/alpha, types, ...
    - possible living dex
    - possible shiny dex
- Dynamic saves listing based on paths & globs
- Dark mode & sprite sizing

Are you wondering about conversion reliability ?
Checkout [Convert Big View](https://chnapy.github.io/PKVault/convert.html).

## Desktop/SteamDeck/Mobile usage

You can find all executables in [releases](https://github.com/Chnapy/PKVault/releases/latest) page.

On Windows, just use `PKVault.exe` (probably the x64 one).

On Linux & SteamDeck, it's recommanded to get PKVault from Flathub: <a href='https://flathub.org/apps/details/io.github.chnapy.pkvault'><img width='110' alt='Download on Flathub' src='https://flathub.org/api/badge?locale=en' /></a><br/>
Otherwise there is plenty of Linux executables in [releases](https://github.com/Chnapy/PKVault/releases/latest) page.

On macOS, download `pkvault-osx-arm64.app.zip` (Apple Silicon) or `pkvault-osx-x64.app.zip` (Intel), unzip it, then open `PKVault.app`. Since the app isn't notarized, macOS will show "Apple could not verify 'PKVault' is free of malware that may harm your Mac or compromise your privacy." Go to **System Settings > Privacy & Security**, scroll down to find PKVault, and click "Open Anyway", then confirm in the dialog that appears.

On Android, just use `pkvault.apk`. You may have to allow install from unknown sources, nothing complex just google it.

### Steam-based usage

<img src="img/steam_1.png" alt="Steam cover" align="right" />

PKVault can be added to Steam as a non-steam game.
This is especially useful for SteamDeck, allowing to run the app in gaming mode.

Here are the steps to add the app in Steam, and customize with icons, covers etc:

- SteamDeck only: first ensure to be in desktop mode
- [Add PKVault as non-Steam game](https://help.steampowered.com/en/faqs/view/4B8B-9697-2338-40EC)
- Add icon, logo, covers, background:
  - Download & extract [steam-customize.zip](./steam-customize.zip)
  - Find PKVault in your library, right-click -> "Properties"
  - In "Shortcut" tab:
    - Click on empty icon at the very start, then select `steam-customize/icon.png`
  - In "Customization" tab, select for each form step:
    - Cover -> `steam-customize/cover.png`
    - Background -> `steam-customize/background.png`
    - Logo -> `steam-customize/logo.png`
    - Wide cover -> `steam-customize/cover-big.png`

<img src="img/steam_2.png" alt="Steam cover" align="center" />

### Data synchronization

Check [below](#online-data-synchronization).

## Docker usage

You can use a plug'n'play docker image, compatible `Linux x86_64` and `Linux ARM` (like Raspberry Pis).

`docker-compose.yml` example:

```yml
services:
  pkvault:
    image: ghcr.io/chnapy/pkvault:latest # or specific version, like 1.5.1
    restart: unless-stopped
    ports:
      - "3000:3000"
    environment:
      - LOG_FILE_COUNT_LIMIT=10     # removes extra log files, default: 10
      - BACKUP_FILE_COUNT_LIMIT=30  # removes extra backup files, default: no limit
    volumes:
      - ./path/to/pkvault/data:/pkvault

      # save paths sample
      - ./path/to/saves:/data/saves
      - ./path/to/other/saves:/data/other-saves
      
      # external-pkms path sample (optional)
      - ./path/to/external-pkms:/data/external-pkms
```

> Note: with this config sample, you can use in PKVault settings:
> - Saves files locations:
>   - /data/saves/ (or any subpath)
>   - /data/other-saves/ (or any subpath)
> - External PKM files locations:
>   - /data/external-pkms/ (or any subpath)

Perfect for homelab context.

Or using basic docker run:

```
docker run \
  -p 3000:3000 \
  -v ./path/to/pkvault/data:/pkvault \
  -v ./path/to/saves:/data/saves \
  ghcr.io/chnapy/pkvault:latest
```

## Online data synchronization

You may want to synchronize PKVault data between your devices, keeping your saves up-to-date everywhere, avoiding need of copy/paste and others manual actions.

PKVault is made to work 100% offline, and online features are considered out of project scope.
It is recommanded to use instead third-party solutions.

[syncthing](https://syncthing.net) works really well, whether for desktop or Docker.
Other known solutions may be adapted too, like Dropbox, Onedrive, etc. Choose following your needs.

## [Functional documentation](./docs/functional/en/README.md)

## [Technical documentation](./docs/technical/README.md)

Includes quick start.

## [Contribute](./.github/CONTRIBUTING.md)

## Licenses

This app (PKVault) is licensed under GPLv3 terms, as described in file [LICENSE](./LICENSE).
This fork keeps the same license; its changes are © JohannFritzke, also under GPLv3.
Your can use this app for your own projects following license restrictions.

- Backend / Desktop
  - [PKHeX (Core part)](https://github.com/kwsch/PKHeX/tree/master/PKHeX.Core) - License GPLv3
  - Versions & all others dependencies can be found into `*.csproj` files

- Frontend
  - Font "Pixel Operator" - from [onlinewebfonts](http://www.onlinewebfonts.com) - License CC BY 4.0
  - Icons "Input prompts" - from [Kenney](www.kenney.nl) - License CC0
  - Versions & all others dependencies can be found into [frontend/package.json](./frontend/package.json).

All image contents of game-icons, pokémons, types, items, move-categories are Copyright The Pokémon Company.
