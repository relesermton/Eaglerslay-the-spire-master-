# Slay the Spire — Browser Port (`/build`)

This folder is completely flat: the HTML page, stylesheet, scripts, all original
artwork and the soundtrack live directly in `/build` with no subfolders.

Open `index.html` in a modern browser, or serve the folder:

```sh
cd build
python3 -m http.server 8000
# http://localhost:8000
```

Files: `index.html`, `style.css`, `data.js`, `game.js`, `ui.js`, `irmakAski.wav`,
and the image assets (e.g. `ironcladPortrait.png`, `Anger.png`, `chest.png`).

Controls: menu → Play → pick a character → click glowing map nodes to advance.
In combat, click cards to play them, click potions in the top bar to drink them,
and click End Turn when finished. Draw/discard piles, Compendium and Settings
are all clickable.

## Credits

Original JavaFX game: CS 319 course project, Bilkent University, group 1A-SS:
Gamze Burcu Ayhan, Ekin Doğaç Öztürk, Farid Mirzayev, Okan Alp Ünver,
Nihat Bartu Serttaş.

Browser port (EaglerSlayTheSpire): relesermton.
Slay the Spire is originally by Mega Crit Games.
