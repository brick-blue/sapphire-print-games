# Printed games: the catalog and its modules

What Sapphire's Printed Games skill can be given without a new version of the app. This folder is what's published
as `github.com/brick-blue/sapphire-print-games` (the app reads `catalog.json`, `catalog.json.sig` and the modules from
its `main` branch). The design: `docs/design/print-games.md`.

## A game

- `games/<id>/game.json` — what it's called and what it uses (title, the words it's asked for by, whether it takes a
  difficulty, a number, answers, words from the model).
- `games/<id>/<version>/game.js` — its module: one file, no imports, at most 256 KB, that defines

  ```js
  function level(input, random) { … return { subtitle, rule, note, plain, field, answer }; }
  ```

  `input`: `{ api, seed, difficulty: "easy|medium|hard", variant, language: "ru|en", words: [{word, clue}], paper }`.
  `field` and `answer` are drawings: `{ height, items }`, made with `sapphire.canvas(input.paper)` (see
  `sdk/sapphire.js`: `text`, `label`, `grid`, `line`, `fill`, `space`, `done`). Units are the printer's dots (8 to a
  millimetre); words are at least 18 dots, a letter alone in a cell at least 12.

  A module has no network, no clock, no storage and nothing of the app's. Its chance comes from `random` (and
  `Math.random`), which is the seed's: the same number makes the same sheet. To say it can't make a level
  (words missing), it throws `new Error("…")` — the words reach the model.

The app draws the heading, the number, the line to cut along and the sheet of answers; a module draws the field and
the answer only. `plain: true` leaves the heading, the number and the rule off: the sheet is the field alone. Everything it gives back is checked before it's drawn (nothing beside the paper, nothing too small,
not too much).

## Checking

```
node check.js            # every game, as the app runs it
node check.js sudoku     # one
```

Each game is run for several numbers, difficulties, variants and papers: the same number must give the same sheet,
everything must be on the paper and large enough to read, and the game must keep its own promises — a sudoku has one
solution, a maze one way through, ships don't touch, a crossword's words cross on the same letters, sums add up. A
module gives `data` beside its drawing for that (the app ignores it). `publish.py` runs the check first and signs
nothing if a game fails.

## Publishing

```
./publish.py            # catalog.json with the next sequence number, signed
./publish.py --check    # the catalog is the games as they are, and its signature holds
```

The signature is Ed25519 over the catalog's bytes, by the developer's key (`~/.sapphire/print-games-signing.key`, in
no repository). The app trusts two public keys (`PrintGameCatalog.trustedKeys`: the one in use and a spare). The
catalog names each module's length and SHA-256, so a module is trusted through it.

- A new version of a game: a new `<version>` folder and the version in `game.json`; the app replaces the one it has.
- To withdraw a version: add `"<id>@<version>"` to `revoked` in `catalog.json`, then publish; the app removes it.
- The sequence number only goes up: the app refuses a catalog older than one it has seen.

Every game is a module — the ones that come with the app too: the app carries this catalog and its modules as they
were when it was built (so they work with no network), and takes newer versions and new games from here.

In the app's own repository the modules are also run in the app's sandbox (`DeviceKitTests/PrintGameModuleTests`), and
`publish.py` copies the signed catalog into the app.

## Pictures (contract 2)

A game may draw pictures from packs named in its `game.json` (`"api": 2`, `"packs": ["tarot-rws"]`):
`canvas.image(pack, name, x, y, width, height, { turn: 180 })`. For OpenMoji, `sapphire.emoji("🐱")` gives an icon's
name. A game that prints the model's own words gets them in `input.text` (the function's `text` argument): the usual
way is to throw an error that tells the model what was drawn and asks it to call again with the same seed and `text`
(see `games/tarot`).

A pack is one file, `packs/<id>/<id>-<version>.pack`, built by `packs/build.py` and named in the catalog with its
SHA-256, licence and attribution, like a module. The app fetches a pack the first time a picture from it is needed and
keeps it; nothing of a pack comes with the app.

| Pack | What | Licence |
| --- | --- | --- |
| `openmoji-black`, `openmoji-color` | OpenMoji 17.0.0, SVG, with an `index` entry (code, emoji, name, tags, group) | CC BY-SA 4.0 — openmoji.org |
| `tarot-rws` | The Rider–Waite–Smith deck's line drawings (1909), 1-bit PNG, `0`…`77` | Public domain |

`"bundled": false` in `game.json` keeps a game out of the app's own copy (it's fetched at the first request); games
with packs are never bundled.
