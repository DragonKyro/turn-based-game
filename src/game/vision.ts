// Fog of war, Advance Wars style: the map and buildings are always known; enemy UNITS are
// hidden outside your team's vision. Forest / reef conceal units unless an enemy is adjacent;
// submarines (stealth) are hidden unless an enemy is adjacent, fog or not.
import { BUILDINGS, TERRAIN } from './data/terrain';
import { UNITS } from './data/units';
import { allied, idx, inBounds, manhattan, terrainAt } from './board';
import { revealsMap, unitMods } from './mods';
import type { GameState, Seat, Unit } from './types';

/** 1 = visible to `viewer`'s team. With fog off, everything is visible. */
export function visibleTiles(s: GameState, viewer: Seat): Uint8Array {
  const out = new Uint8Array(s.width * s.height);
  if (!s.settings.fog || teamReveals(s, viewer)) {
    out.fill(1);
    return out;
  }
  const mark = (ox: number, oy: number, r: number) => {
    for (let dy = -r; dy <= r; dy++) {
      const span = r - Math.abs(dy);
      for (let dx = -span; dx <= span; dx++) {
        const x = ox + dx;
        const y = oy + dy;
        if (inBounds(s, x, y)) out[idx(s, x, y)] = 1;
      }
    }
  };
  for (const u of s.units) {
    if (!allied(s, u.owner, viewer)) continue;
    const st = UNITS[u.kind];
    let r = st.vision + unitMods(s, u).vision;
    if (st.moveType === 'foot' || st.moveType === 'boot') r += TERRAIN[terrainAt(s, u.x, u.y)].visionBonus;
    mark(u.x, u.y, Math.max(1, r));
  }
  for (const b of s.buildings) {
    if (allied(s, b.owner, viewer)) mark(b.x, b.y, BUILDINGS[b.kind].vision);
  }
  return out;
}

function teamReveals(s: GameState, viewer: Seat): boolean {
  return s.players.some((p) => allied(s, p.seat, viewer) && revealsMap(s, p.seat));
}

function enemyAdjacent(s: GameState, u: Unit, viewer: Seat): boolean {
  return s.units.some((o) => allied(s, o.owner, viewer) && manhattan(o, u) === 1);
}

/** Can `viewer`'s team see unit `u`? Pass a precomputed visibleTiles for speed. */
export function canSee(s: GameState, viewer: Seat, u: Unit, vis?: Uint8Array): boolean {
  if (allied(s, u.owner, viewer)) return true;
  const st = UNITS[u.kind];
  if (st.stealth && !teamReveals(s, viewer)) return enemyAdjacent(s, u, viewer);
  if (!s.settings.fog || teamReveals(s, viewer)) return true;
  const v = vis ?? visibleTiles(s, viewer);
  if (!v[idx(s, u.x, u.y)]) return false;
  const onBuilding = s.buildings.some((b) => b.x === u.x && b.y === u.y);
  if (!onBuilding && TERRAIN[terrainAt(s, u.x, u.y)].concealing) return enemyAdjacent(s, u, viewer);
  return true;
}

/** Units `viewer` can see (own + allied + visible enemies). */
export function visibleUnits(s: GameState, viewer: Seat): Unit[] {
  const vis = visibleTiles(s, viewer);
  return s.units.filter((u) => canSee(s, viewer, u, vis));
}
