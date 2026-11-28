# Gridfall

A turn-based tactics game for the browser, in the spirit of **Advance Wars** and **Wargroove**.

Forty years ago, eight nations signed the Meridian Accord and wired themselves together with the **Lattice**, a continental power grid run from the neutral city of Meridian. One night last winter the Lattice went dark. Three cities died with it, and every capital blamed another. Now the continent is at war, and nobody agrees on who turned out the lights.

## Features

- **Eight factions:** Vardan, Isenmark, Verdance, Sahrim, Corsa, Halcyon, Ashfall and Kestrel. They field the same roster, but each draws it in its own style (riveted Vardan armour, splinter-camo Isenmark, leafy Verdance, gold-trim Sahrim, nautical Corsa, glowing Halcyon, welded-scrap Ashfall, alpine Kestrel).
- **Commanders in the field.** Allies beside a commander fight harder, and losing your commander loses the battle. Each commander has a passive trait and a charged **Command Power** with a cut-in animation.
- **15 units** across infantry, vehicles, aircraft and ships, with rock-paper-scissors matchups and an **exact** damage forecast (no dice).
- **Positional critical hits**, Wargroove-style. Rifles crit when flanking, artillery when spotted, submarines when striking unseen.
- **Capture by force:** attack a building down to 0 HP and it's yours.
- **Fog of war,** with forests, reefs and diving submarines that spring ambushes.
- **Battle scenes:** split-screen fights with squads that shrink as they take damage, tracers, shells, missiles and explosions.
- **Campaigns** from four different factions' points of view, each a separate story that reveals a different piece of what happened the night of the Gridfall, plus a finale. Six missions are playable so far.
- **Skirmish** vs AI or **hot-seat**, and **online** play with friends through room codes or invite links.
- **Light by design:** no images, no audio files, procedural art cached to bitmaps, and about 114 KB gzipped on first load.

## Quick start

```bash
npm install
npm run fix-lock   # after any install that changed package-lock.json: keeps public npm URLs
npm run dev        # open http://localhost:5173/turn-based-game/
npm run test:run   # tests
npm run build      # production build (dist/)
```

### Controls

| Input | Action |
| --- | --- |
| Click a unit | Select it (blue = move, red = attack range) |
| Click a tile | Move there, then pick **Fire** / **Wait** |
| Click an enemy | Move into range and attack (the forecast shows exact damage first) |
| Click your empty factory / barracks / airbase / port | Build menu |
| `E` | End turn |
| `P` | Command Power (when charged) |
| `Tab` | Next ready unit |
| Drag / arrows / WASD | Pan |
| Wheel / `+` `-` / pinch | Zoom |
| `Esc` / right-click | Cancel |
| `Space` / click | Skip an animation |

## Project layout

```
index.html                 # app shell
src/
  game/                    # PURE engine: no DOM / canvas / React / network / randomness
    types.ts  board.ts  mods.ts  vision.ts  movement.ts  combat.ts
    actions.ts  rules.ts   # Action / GameEvent, applyAction (the only state mutation)
    level.ts  create.ts    # level format, level -> GameState
    data/                  # units (stats, damage table, crits), terrain + buildings, factions, commanders
  ai/                      # pure heuristic AI (planStep)
  art/                     # procedural Canvas art
    api.ts factionArt.ts portraitSpec.ts portraits.ts
    map/                   # units, commanders, buildings, terrain autotiling, emblems
    battle/                # battle-scene units + backdrops
  render/                  # board renderer, controller (input + playback + AI driver), camera, effects
    battle/                # BattleScene, PowerCutIn
  audio/                   # WebAudio SFX + music sequencer
  store/                   # Zustand: game session, board UI, options, online, nav
  net/                     # Firebase transport (lazy), wire types, identity
  campaign/                # campaign model, characters, missions, progress
  levels/                  # skirmish maps (+ campaign/ maps)
  ui/                      # React: screens, HUD, campaign dialogue, online layer
  dev/                     # dev-only art harness scripts (preview/*.html)
docs/STORY.md              # story bible: world, cast, mystery, campaign outlines
scripts/                   # map generator, rules merge, lockfile fix, headless screenshot / browser driver
database.rules.json        # Firebase rules for this app's `gridfall` key
```

## Level authoring

**Skirmish maps:** write the top half of a map in `scripts/maps/<id>.mjs`, run `node scripts/mkmap.mjs <id>` to generate a 180°-symmetric `src/levels/<id>.json`, then register it in [src/levels/index.ts](src/levels/index.ts).

**Campaign maps:** hand-written JSON in `src/levels/campaign/`, referenced by missions. The grid format is documented at the top of [src/game/level.ts](src/game/level.ts).

## Deployment

Pushing to `main` runs [.github/workflows/deploy.yml](.github/workflows/deploy.yml): tests, build, then GitHub Pages. In the repo settings, set Pages → Source to "GitHub Actions".

Online rooms live under the `gridfall` key of the shared Firebase Realtime Database (project `github-games-e7c7d`). `npm run deploy:rules` merges this app's rules into the live rules without touching the other apps.

## Roadmap

- [x] TypeScript port, new modern theme, Vite + GitHub Pages workflow, Firebase config
- [x] Engine: units, terrain, factions, commanders, combat, fog, ambushes, capture, victory (tested)
- [x] AI opponent (plays full AI-vs-AI games in tests)
- [x] Map art: terrain autotiling in 5 biomes, 15 units × 8 faction styles, commanders, buildings, emblems
- [x] Battle scenes, Command Power cut-ins, portraits with moods
- [x] Board renderer, input, movement / combat / capture animations
- [x] React UI: title, skirmish setup, HUD, build menu, info cards, exact forecast, options, how to play
- [x] Procedural audio
- [x] Autosave / Continue, manual save
- [x] Online rooms via Firebase (rules deployed, tested end to end with two devices)
- [x] Story bible + campaign framework + 6 playable missions
- [x] 3 skirmish maps (Crossroads, Sunscar Basin, Coldwater Sound)
- [ ] Remaining campaign missions (outlined in docs/STORY.md and listed in the campaign menu)
- [ ] Balance pass (unit costs, damage table, commander powers)
- [ ] More skirmish maps, including 3-4 player maps
- [ ] Second commanders per faction (needed by later campaign missions; see STORY.md §12)
