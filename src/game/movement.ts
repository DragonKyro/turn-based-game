// Pathfinding (Dijkstra) from the mover's point of view: visible enemies block, hidden ones
// don't (moving into one springs an ambush and stops the move early). Allied units can be
// passed through but not stopped on. Enemy / neutral buildings block (attack them to capture).
import { allied, idx, inBounds, DIRS, stepCost, unitAt } from './board';
import { UNITS } from './data/units';
import { effectiveMove } from './mods';
import { canSee, visibleTiles } from './vision';
import type { Coord, GameState, Unit } from './types';

export interface Reach {
  /** cost to arrive, by tile index; -1 = unreachable */
  cost: Int16Array;
  prev: Int32Array;
  /** tiles the unit may END on (excludes occupied tiles; includes its own tile) */
  dest: Set<number>;
}

/**
 * Reachable tiles for `u` as its owner knows the board. `budget` defaults to the unit's
 * effective move (0 if it has already moved).
 */
export function reachable(s: GameState, u: Unit, budget?: number): Reach {
  const n = s.width * s.height;
  const cost = new Int16Array(n).fill(-1);
  const prev = new Int32Array(n).fill(-1);
  const dest = new Set<number>();
  const mt = UNITS[u.kind].moveType;
  const max = budget ?? (u.moved ? 0 : effectiveMove(s, u));
  const vis = visibleTiles(s, u.owner);
  // Enemy units the mover can see block; build a quick lookup.
  const blocked = new Uint8Array(n);
  const occupied = new Uint8Array(n);
  for (const o of s.units) {
    const i = idx(s, o.x, o.y);
    if (o.id !== u.id) occupied[i] = 1;
    if (!allied(s, o.owner, u.owner) && canSee(s, u.owner, o, vis)) blocked[i] = 1;
  }
  const start = idx(s, u.x, u.y);
  cost[start] = 0;
  // Small grids: a simple bucket queue by cost is plenty.
  const open: number[] = [start];
  while (open.length) {
    // pop lowest cost
    let bi = 0;
    for (let i = 1; i < open.length; i++) if (cost[open[i]] < cost[open[bi]]) bi = i;
    const cur = open[bi];
    open[bi] = open[open.length - 1];
    open.pop();
    const cx = cur % s.width;
    const cy = (cur / s.width) | 0;
    for (const d of DIRS) {
      const x = cx + d.x;
      const y = cy + d.y;
      if (!inBounds(s, x, y)) continue;
      const ni = idx(s, x, y);
      if (blocked[ni]) continue;
      const step = stepCost(s, mt, x, y, u.owner);
      if (step === undefined) continue;
      const c = cost[cur] + step;
      if (c > max) continue;
      if (cost[ni] === -1 || c < cost[ni]) {
        cost[ni] = c;
        prev[ni] = cur;
        open.push(ni);
      }
    }
  }
  for (let i = 0; i < n; i++) if (cost[i] >= 0 && !occupied[i]) dest.add(i);
  dest.add(start);
  return { cost, prev, dest };
}

export function pathTo(s: GameState, r: Reach, to: Coord): Coord[] {
  let i = idx(s, to.x, to.y);
  if (r.cost[i] < 0) return [];
  const out: Coord[] = [];
  while (i !== -1) {
    out.push({ x: i % s.width, y: (i / s.width) | 0 });
    i = r.prev[i];
  }
  return out.reverse();
}

export interface PathCheck {
  ok: boolean;
  reason?: string;
  /** Where the unit actually stops (an ambush can cut the path short). */
  end: Coord;
  /** Steps actually walked, including the start tile. */
  walked: Coord[];
  cost: number;
  ambushedBy?: number;
}

/** Validate a submitted move path against the real board (including hidden units). */
export function checkPath(s: GameState, u: Unit, path: Coord[]): PathCheck {
  const fail = (reason: string): PathCheck => ({ ok: false, reason, end: u, walked: [u], cost: 0 });
  if (path.length === 0 || path[0].x !== u.x || path[0].y !== u.y) return fail('path must start at the unit');
  const mt = UNITS[u.kind].moveType;
  const max = effectiveMove(s, u);
  const vis = visibleTiles(s, u.owner);
  let cost = 0;
  const walked: Coord[] = [path[0]];
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1];
    const b = path[i];
    if (Math.abs(a.x - b.x) + Math.abs(a.y - b.y) !== 1) return fail('path steps must be adjacent');
    if (!inBounds(s, b.x, b.y)) return fail('path leaves the map');
    const occupant = unitAt(s, b.x, b.y);
    if (occupant && !allied(s, occupant.owner, u.owner)) {
      if (canSee(s, u.owner, occupant, vis)) return fail('path runs through an enemy');
      // Ambush: stop on the last tile we could stand on.
      let stop = walked.length - 1;
      while (stop > 0 && unitAt(s, walked[stop].x, walked[stop].y) && !(walked[stop].x === u.x && walked[stop].y === u.y)) stop--;
      const kept = walked.slice(0, stop + 1);
      return { ok: true, end: kept[kept.length - 1], walked: kept, cost, ambushedBy: occupant.id };
    }
    const step = stepCost(s, mt, b.x, b.y, u.owner);
    if (step === undefined) return fail('impassable tile on path');
    cost += step;
    if (cost > max) return fail('not enough movement');
    walked.push(b);
  }
  const end = walked[walked.length - 1];
  const occ = unitAt(s, end.x, end.y);
  if (occ && occ.id !== u.id) return fail('destination is occupied');
  return { ok: true, end, walked, cost };
}
