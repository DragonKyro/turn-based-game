# CLAUDE.md

Context for Claude working in this repo. Read it before making changes, and keep it current. Whenever you add or remove a module, update the "Where things live" table here and the layout tree in [README.md](README.md). Update the README roadmap as items land.

## What this is

**Gridfall**: a turn-based tactics game in the Advance Wars / Wargroove school, played in the browser.
- Modern-military theme with eight factions. They share one roster, but each has its own art style, colours and commander.
- Commanders are field units, with a passive trait and a charged Command Power.
- Fog of war, capture-by-attacking buildings, and Wargroove-style positional crits.
- Exact (dice-free) combat.
- Story campaigns told from different factions' points of view.
- Skirmish vs AI or hot-seat, plus online rooms.

It's hosted on GitHub Pages, and online play runs through a **shared** Firebase Realtime Database.

**History.** This repo started as **Embercrown**, a Python/arcade medieval prototype. It was ported to TypeScript and re-themed in Nov 2026. The last Python version is commit `629f158` (`git show 629f158:<path>`).

## Tech stack (locked)

- TypeScript, Vite, and React 19 for menus, HUD and dialogue.
- Zustand for stores.
- Hand-rolled **Canvas 2D** for the board and battle scenes. There's no game-engine library and no image or audio files: art is procedural Canvas code, and audio is synthesized with WebAudio.
- Vitest for tests.
- Firebase (Realtime Database + anonymous Auth) for online rooms, lazy-loaded.

**Keep it light.** This is an explicit user requirement: the browser must never lag.
- **Sprites are drawn once.** Every sprite is rendered into an offscreen canvas ([src/render/spriteCache.ts](src/render/spriteCache.ts)) keyed by all of its inputs, then blitted. Never redraw vector art per frame.
- **No `ctx.filter` or `shadowBlur`** in per-frame paths. Bake shadows into cached sprites.
- **Terrain is baked.** Ground plus decor goes into one canvas per map and tile size. Per frame, only the cheap water shimmer, fog rects, overlays and unit blits are drawn.
- **Frame pacing.** The loop runs every frame while something animates, about 30 fps when idle, and about 4 fps when idle animation is off. rAF stops in hidden tabs. A full board frame measured about 2.5 ms in headless software rendering.
- **React never re-renders per frame.** Animation state lives in the controller and renderer, not in React state.
- **Cap the extras.** Particles are capped (map effects 260, battle scene 160).
- **Lazy-load.** Everything past the title screen is lazy-loaded, including Firebase. The first load is about 114 KB gzipped.

## Architecture: the one rule

**`src/game/` and `src/ai/` are pure TypeScript.** No DOM, canvas, React, network, `Math.random` or `Date.now`.
- `GameState` is plain JSON-serialisable data.
- `applyAction(state, action)` ([src/game/rules.ts](src/game/rules.ts)) is the only way state changes. It clones its input and returns `{ state, events }`.
- `applyBatch` applies a batch like `[move, attack]`, stopping quietly if a later action became illegal (for example, an ambush ended the unit's turn).
- The engine is **deterministic**, so an online game is just the start inputs plus the action log.

Verify the firewall:
```bash
grep -rnE "from 'react|document\.|window\.|Math\.random|Date\.now|firebase" src/game src/ai
# only comments should match
```

## Where things live

| Concern | Location |
| --- | --- |
| Core types (Coord, Unit, Building, Player, GameState, StatMods) | [src/game/types.ts](src/game/types.ts) |
| Unit stats, damage table, crit rules | [src/game/data/units.ts](src/game/data/units.ts) |
| Terrain + building stats, level chars | [src/game/data/terrain.ts](src/game/data/terrain.ts) |
| Factions (lore, which commanders) | [src/game/data/factions.ts](src/game/data/factions.ts) |
| Commanders (passive, Command Power, mechanics) | [src/game/data/commanders.ts](src/game/data/commanders.ts) |
| Board queries (occupancy, teams, step costs) | [src/game/board.ts](src/game/board.ts) |
| Stat modifiers (CO passive/power, aura, relays) | [src/game/mods.ts](src/game/mods.ts) |
| Fog of war | [src/game/vision.ts](src/game/vision.ts) |
| Pathfinding + path validation (ambush) | [src/game/movement.ts](src/game/movement.ts) |
| Combat math (exact, itemised) | [src/game/combat.ts](src/game/combat.ts) |
| Actions + events | [src/game/actions.ts](src/game/actions.ts) |
| applyAction / applyBatch, turns, income, repairs, victory | [src/game/rules.ts](src/game/rules.ts) |
| Level format (grid docs) | [src/game/level.ts](src/game/level.ts) |
| Level → GameState | [src/game/create.ts](src/game/create.ts) |
| Engine tests | [src/game/rules.test.ts](src/game/rules.test.ts) |
| Heuristic AI (`planStep`) + AI-vs-AI tests | [src/ai/ai.ts](src/ai/ai.ts), [src/ai/ai.test.ts](src/ai/ai.test.ts) |
| Skirmish map registry | [src/levels/index.ts](src/levels/index.ts) |
| Skirmish map sources (symmetric generator) | [scripts/mkmap.mjs](scripts/mkmap.mjs), [scripts/maps/](scripts/maps/) |
| Story bible | [docs/STORY.md](docs/STORY.md) |
| Campaign data model | [src/campaign/types.ts](src/campaign/types.ts) |
| Campaigns, missions, characters | [src/campaign/campaigns.ts](src/campaign/campaigns.ts), `src/campaign/<id>/missions.ts`, [src/campaign/characters.ts](src/campaign/characters.ts) |
| Campaign maps | [src/levels/campaign/](src/levels/campaign/) |
| Campaign progress + mission sessions | [src/campaign/progress.ts](src/campaign/progress.ts) |
| Campaign data validation test | [src/campaign/campaigns.test.ts](src/campaign/campaigns.test.ts) |
| Art contract (renderer ↔ art) | [src/art/api.ts](src/art/api.ts) |
| Faction palettes + art kits | [src/art/factionArt.ts](src/art/factionArt.ts) |
| Portrait spec | [src/art/portraitSpec.ts](src/art/portraitSpec.ts) |
| Map sprites (units, commanders, buildings, terrain, emblems) | [src/art/map/](src/art/map/) (entry `index.ts`) |
| Portraits (8 commanders + generic, 8 moods) | [src/art/portraits.ts](src/art/portraits.ts) |
| Battle-scene unit art + backdrops | [src/art/battle/](src/art/battle/) |
| Battle scene + Command Power cut-in | [src/render/battle/BattleScene.ts](src/render/battle/BattleScene.ts) |
| Board renderer (terrain bake, units, overlays, fog) | [src/render/boardRenderer.ts](src/render/boardRenderer.ts) |
| Board controller (input FSM, playback, AI driver) | [src/render/controller.ts](src/render/controller.ts) |
| Camera, sprite cache, map effects | [src/render/camera.ts](src/render/camera.ts), [src/render/spriteCache.ts](src/render/spriteCache.ts), [src/render/effects.ts](src/render/effects.ts) |
| Procedural audio (SFX + music) | [src/audio/audio.ts](src/audio/audio.ts) |
| Game store (session, dispatch, playback queue, autosave) | [src/store/gameStore.ts](src/store/gameStore.ts), [src/store/session.ts](src/store/session.ts) |
| HUD-facing UI state | [src/store/boardUi.ts](src/store/boardUi.ts) |
| Options (persisted) | [src/store/options.ts](src/store/options.ts) |
| Online store (lobby, start, log sync) | [src/store/online.ts](src/store/online.ts) |
| Firebase transport (lazy) + wire types + identity | [src/net/firebaseRoom.ts](src/net/firebaseRoom.ts), [src/net/types.ts](src/net/types.ts), [src/net/identity.ts](src/net/identity.ts) |
| DB rules (this app's `gridfall` key only) | [database.rules.json](database.rules.json) |
| Screens (title, skirmish, game, campaign, online, options, how-to) | [src/ui/screens/](src/ui/screens/) |
| HUD (top bar, info cards, forecast, menus, overlays) | [src/ui/hud/](src/ui/hud/) |
| Campaign UI (dialogue, mission runner) | [src/ui/campaign/](src/ui/campaign/) |
| Art React wrappers | [src/ui/art.tsx](src/ui/art.tsx), [src/ui/ArtCanvas.tsx](src/ui/ArtCanvas.tsx) |
| Rules merge for the shared DB | [scripts/merge-db-rules.mjs](scripts/merge-db-rules.mjs) |
| Lockfile registry fix (public npm URLs) | [scripts/fix-lockfile.mjs](scripts/fix-lockfile.mjs), [.npmrc](.npmrc) |
| Headless screenshot / browser driver | [scripts/shot.mjs](scripts/shot.mjs), [scripts/drive.mjs](scripts/drive.mjs) |
| Dev-only art harness pages | [preview/](preview/) + [src/dev/](src/dev/) (not in the production build) |

## Conventions

- **Coordinates.** `Coord = { x, y }`, origin **top-left**, y grows **down** (matches canvas). Level grids are written top row first, like the state. `GameState.terrain` is row-major (`y * width + x`).
- **HP is 1–100**, displayed as `ceil(hp / 10)`. Damage is computed from displayed HP, so 9.1 HP fights like 10.
- **Damage** = base% × (100+atk)/100 × crit(1.5) × 100/(100+def) × attackerHP/10 × (1 − stars × defenderHP/100). Air units get no terrain stars. There's no luck, so the forecast is exact.
- **Stats in code, levels in JSON.** Unit, terrain, building and commander stats live in typed TS records under `src/game/data/`. Levels are the only data-driven surface ([src/game/level.ts](src/game/level.ts) documents the grid format: one char per terrain tile, two chars per building tile).
- **Skirmish maps** are written as a top half in `scripts/maps/<id>.mjs` and generated with 180° symmetry by `node scripts/mkmap.mjs <id>`. Then add the map to [src/levels/index.ts](src/levels/index.ts). A river can't cross the centre line of a 180°-symmetric map cleanly (it forms a 2×2 loop), so use a lake or a bridge there.
- **Capture = attack the building.** There's no capture action.
  - Attack an unoccupied enemy or neutral building; at 0 HP it flips to the attacker with 50 HP and can't produce that turn.
  - A captured HQ becomes a city, and its old owner loses (when `hq` victory is on).
  - Enemy and neutral buildings block movement; your own and allied ones are walkable.
  - Owned buildings regenerate 10 HP per turn.
- **Production** spawns the unit **on** the empty production building (AW-style). It can't act that turn.
- **Commanders are field units** (kind `commander`, one per seat, auto-placed at the HQ unless the level lists one).
  - Allies adjacent to their commander get +10% atk/def. Commanders regenerate 10 HP per turn.
  - Losing the commander loses the game (`commander` victory).
  - The Command Power meter fills from damage value: the attacker gets half, the defender the full value. The cost grows 20% per use, and a power lasts until its owner's next turn.
- **Fog (AW-style).**
  - Terrain and buildings are always known; enemy units are hidden outside vision.
  - Forest and reef hide units unless an enemy is adjacent, and submarines are always hidden unless an enemy is adjacent.
  - Moving into an unseen enemy springs an **ambush**: the move stops early and the unit's turn ends. The renderer skips animating moves the viewer can't see.
- **Indirect units** (min range > 1) can't move and fire in one turn (Kestrel's power lifts this), never counter, and can't be countered.
- **View seat vs current seat.** `viewSeatFor(session, state)` is the human whose fog we draw (AI seats never count, even though an online host "owns" them). `state.current` is whose turn it is. In hot-seat with fog, a pass screen hides the board between humans.
- **Art is deterministic procedural Canvas 2D.** It's seeded and never uses `Math.random()`, so caches are stable. Map sprites face right, and the renderer flips them, bobs them, dims spent units, and adds the team ring and HP badge.
  - Kestrel's palette `accent` is near-black, so don't use `accent` as a glow colour. Use `light`, or `insigniaFg()` in the battle art.
- **Events → animation.** `dispatch` pushes one `Playback` per applied action (`before`, `after`, `events`). The controller turns events into steps: move paths, battle scenes, effects, banners. Input and the AI wait until the queue drains. New event types that need animation go in `BoardController.startItem`.
- **Campaign missions** are pure data ([src/campaign/types.ts](src/campaign/types.ts)).
  - `MissionLayer` runs the briefing, fires triggers after each dispatch, and dispatches `spawn` / `grantFunds` script actions. Reinforcements use the nearest free tile.
  - `turnStart` triggers without a seat fire on the player's turn.
  - Lieutenant seats reuse their faction commander's kit with a custom `MissionSeat.name`.
- **Firebase is shared.**
  - Project `github-games-e7c7d` is shared with the other web apps. This app's web app is "Turn Based Game".
  - Everything this app stores lives under the top-level key `gridfall` (`DB_ROOT`), and `database.rules.json` defines only that key.
  - Deploy rules with `npm run deploy:rules`. That runs `scripts/merge-db-rules.mjs`, which swaps only our key into the live rules. **Confirm with the user before deploying** (shared project). Never deploy a rules file that touches other apps' keys or grants anything at the root.
  - Changing the room layout means bumping `PROTOCOL_VERSION` and the `v` check in the rules together.
- **Online sync.**
  - The action log (`rooms/{CODE}/actions/aNNNNNN`, write-once slots) is the source of truth.
  - Each device runs `createGame(start)` and applies the log in order. Rejoining replays it silently.
  - Only the current seat's device writes (the host also writes for AI seats), so writes are serialised per device. Own writes are recognised by nonce.

## How actions flow

1. The player clicks the board. `BoardController` ([src/render/controller.ts](src/render/controller.ts)) runs the FSM:
   - idle → selected (blue move range, red attack range, path follows the cursor)
   - → pending (ghost at the destination plus the Fire/Wait menu)
   - → dispatch.
   Clicking an enemy directly auto-picks the best tile to attack from.
2. `useGame.dispatch(actions, source)` checks seat ownership for local input and calls `applyBatch`. It queues one `Playback` per applied action and notifies `onDispatch` hooks (online sync, mission runner).
3. The controller drains the queue: it animates each item from `before`, then shows `after`.
4. The AI (`planStep`) runs from the controller when the current seat is AI and nothing is animating. Online, it runs only on the host.

New rules go in `src/game/rules.ts`, with a new `Action` variant in `src/game/actions.ts`. The AI and the network log speak the same actions.

## Running and testing

```bash
npm install
npm run fix-lock   # after ANY install that changes package-lock.json (see below)
npm run dev        # http://localhost:5173/turn-based-game/
npm run test:run   # engine, AI-vs-AI and campaign-data tests
npm run build      # typecheck + production build to dist/
```

**The lockfile must only contain public `registry.npmjs.org` URLs, never `drwholdings`.**
- This machine installs through a corporate Artifactory mirror (`NPM_CONFIG_REGISTRY`), and npm records mirror URLs in package-lock.json.
- GitHub Actions can't reach the mirror, so those URLs break the deploy.
- `npm run fix-lock` swaps the host back to the public registry. The mirror serves byte-identical tarballs, so integrity hashes stay valid.
- The project `.npmrc` pins the public registry for CI. Locally, the environment variable still wins, so installs keep going through the mirror.
- Check with `grep -c drwholdings package-lock.json`; it should print 0.

Seeing the real app without a human:
- Dev-only URL hooks in [src/App.tsx](src/App.tsx):
  - `?screen=campaign|skirmish|online|options|howto`
  - `?autostart=<mapId>[&aivai=1][&fog=1]`
  - `window.__gf = { useGame, useBoardUi, useNav, ctl }`
- `node scripts/drive.mjs <url> --steps '<json>'` clicks, presses keys, evaluates JS, takes screenshots, and prints console errors.
- `node scripts/shot.mjs <url> <out.png>` is a quick screenshot.
- Two `drive.mjs` processes with `?fresh` act as two online devices.
- Note: Vite reloads the page the first time it optimises a new dependency, so warm it up before scripted online tests.
- Art harness pages: `preview/map-art.html` (`?section=units|commanders|buildings|terrain|emblems`) and `preview/battle.html` (`?view=scenes|units|portraits|cutin|perf&t=1.2`).

## Deployment

[.github/workflows/deploy.yml](.github/workflows/deploy.yml) tests, builds and deploys to GitHub Pages on push to `main`. The Vite `base` is `/turn-based-game/` to match the repo name; update it in [vite.config.ts](vite.config.ts) if the repo is renamed. GitHub Pages must be set to "GitHub Actions" in the repo settings.

## Scope

Don't invent large scope beyond the roadmap in README.md. Once the roadmap items are done, ask the user what to build next. [docs/STORY.md](docs/STORY.md) section 12 lists the story's own future needs, such as second commanders per faction for the civil-war missions.
