# Lilyword

A calm crossword you fill by swiping letters. No ads, no account, no tracking.

If you love Wordscapes but not the ads, play this instead.

**[Play it free in your browser](https://games.aretebase.com/lilyword/play/)**. You get the first 20 levels, a new puzzle every day and rooms for up to 4 friends on those levels. The full game has 2,400 levels in 12 places and seasonal events, and its rooms play every kind of board. It costs $2.99 once on [Google Play](https://play.google.com/store/apps/details?id=com.aretebase.wordjourney) and on the [App Store](https://apps.apple.com/app/id6851385344). [More about it](https://games.aretebase.com/lilyword/).

![A Lilyword board on a mountain lake](docs/board.webp)

## Run it

There is nothing to build. The game is plain JavaScript modules, HTML and CSS.

```
npm run serve     # http://127.0.0.1:8813
npm test          # Node 22 or newer, no packages needed
```

## Where things are

| Path | What it does |
|---|---|
| `www/js/game.js` | The rules of 1 board: words, bonus words, open squares |
| `www/js/layout.js` | Fits words together into a crossword |
| `www/js/levels.js` | Finds or makes the board you asked for |
| `www/js/pace.js` | Makes the next board easier or harder, based on how you play |
| `www/js/economy.js` | Ink, streaks and goals |
| `www/js/scene.js` | The WebGL painting: water, mist, light and falling petals |
| `www/js/audio.js` | Every sound, made in code with no sound files |
| `www/js/room.js`, `www/js/net/` | Friend rooms: encrypted messages through public Nostr relays, with no server of ours |
| `www/js/ui/` | The screens |
| `tools/` | The scripts that make the levels and the word meanings |

## Make your own levels

`tools/build-journey.mjs` makes 2,400 levels, each with 2 easier and 2 harder boards, from the [SCOWL](http://wordlist.aspell.net/) word lists. Download SCOWL, then run:

```
node tools/build-levels.mjs path/to/scowl/final
node tools/build-journey.mjs path/to/scowl/final
```

This copy is the browser version, so it stops after level 20. To open the rest of your own levels, take `data-edition="web"` out of `www/index.html`.

## What is not here

The other 2,380 levels, the seasonal paintings and the iPhone and Android projects are not in this repo. They are what the $2.99 pays for.

## Licence

The code is under the [GNU GPL, version 3](LICENSE). You can use it, change it and share it, as long as what you share stays open under the same licence.

The paintings, the icon, the levels and the name Lilyword are not covered by it. See [ART-LICENSE.md](ART-LICENSE.md). If you publish your own version, use your own name and pictures.

Other people's work in here, each with its licence beside it: the SCOWL word list, WordNet 3.1, the Libre Caslon and Cabin typefaces, and noble cryptography.

Wordscapes belongs to PeopleFun, which has no part in this game.
