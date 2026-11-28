// Heuristic AI. Pure and deterministic; plays only on what its seat can see (no fog cheating).
//
// planStep(state) returns the NEXT batch of actions for the current seat (e.g. [move, attack]),
// so the UI can animate each batch before asking again. It always makes progress: a unit acts,
// a building builds, the power fires, or the turn ends.
import type { Action } from '@/game/actions';
import { allied, buildingAt, DIRS, idx, inBounds, manhattan, stepCost, unitAt } from '@/game/board';
import { canDamageBuilding, inRangeFrom, predictBuildingFrom, predictFrom } from '@/game/combat';
import { BUILDINGS } from '@/game/data/terrain';
import { baseDamage, UNIT_KINDS, UNITS } from '@/game/data/units';
import { effectiveMove, effectiveRange, powerReady } from '@/game/mods';
import { pathTo, reachable } from '@/game/movement';
import { canBuildAt, targetsFrom } from '@/game/rules';
import { canSee, visibleTiles } from '@/game/vision';
import type { Building, Coord, GameState, MoveType, Seat, Unit, UnitKind } from '@/game/types';

const COMMANDER_VALUE = 30000;
const KILL_COMMANDER = 1_000_000;
const CAPTURE_HQ = 1_000_000;

const value = (u: Unit) => (u.kind === 'commander' ? COMMANDER_VALUE : UNITS[u.kind].cost);

function buildingValue(b: Building): number {
  switch (b.kind) {
    case 'hq':
      return 20000;
    case 'city':
      return 4000;
    case 'relay':
      return 6000;
    default:
      return 5000; // production
  }
}

export function planStep(s: GameState): Action[] {
  const seat = s.current;
  if (s.winner) return [];
  const me = s.players[seat];
  if (powerReady(me) && engaged(s, seat)) return [{ type: 'power' }];

  const ctx = makeCtx(s, seat);
  const mine = s.units
    .filter((u) => u.owner === seat && !u.acted)
    .sort((a, b) => order(a) - order(b) || a.id - b.id);
  for (const u of mine) {
    const plan = planUnit(s, u, ctx);
    if (plan) return plan;
  }
  const build = planBuild(s, seat, ctx);
  if (build) return [build];
  return [{ type: 'endTurn' }];
}

/** Run the whole turn (tests / headless). */
export function playTurn(s: GameState, apply: (s: GameState, a: Action) => GameState, maxSteps = 400): GameState {
  const seat = s.current;
  for (let i = 0; i < maxSteps && s.current === seat && !s.winner; i++) {
    for (const a of planStep(s)) s = apply(s, a);
  }
  return s;
}

function order(u: Unit): number {
  if (UNITS[u.kind].indirect) return 0; // fire before others block lines
  if (u.kind === 'commander') return 3; // move last, behind the army
  if (UNITS[u.kind].unitClass === 'infantry') return 2;
  return 1;
}

function engaged(s: GameState, seat: Seat): boolean {
  const enemies = s.units.filter((u) => !allied(s, u.owner, seat) && canSee(s, seat, u));
  return s.units.some((u) => u.owner === seat && enemies.some((e) => manhattan(e, u) <= 4));
}

interface Ctx {
  vis: Uint8Array;
  enemies: Unit[];
  /** Per enemy: tiles it can hit next turn. */
  reachMasks: { e: Unit; hit: Uint8Array }[];
  /** Expected % damage a unit of kind K would take on each tile next turn (lazy per kind). */
  threatByKind: Map<UnitKind, Float32Array>;
  fields: Map<string, Int16Array>;
}

function makeCtx(s: GameState, seat: Seat): Ctx {
  const vis = visibleTiles(s, seat);
  const enemies = s.units.filter((u) => !allied(s, u.owner, seat) && canSee(s, seat, u, vis));
  const reachMasks: Ctx['reachMasks'] = [];
  for (const e of enemies) {
    const r = reachable(s, e, effectiveMove(s, e));
    const [lo, hi] = effectiveRange(s, e);
    const origins = UNITS[e.kind].indirect ? [idx(s, e.x, e.y)] : [...r.dest];
    const hit = new Uint8Array(s.width * s.height);
    for (const o of origins) {
      const ox = o % s.width;
      const oy = (o / s.width) | 0;
      for (let dy = -hi; dy <= hi; dy++) {
        for (let dx = -hi; dx <= hi; dx++) {
          const d = Math.abs(dx) + Math.abs(dy);
          if (d < lo || d > hi) continue;
          const x = ox + dx;
          const y = oy + dy;
          if (inBounds(s, x, y)) hit[idx(s, x, y)] = 1;
        }
      }
    }
    reachMasks.push({ e, hit });
  }
  return { vis, enemies, reachMasks, threatByKind: new Map(), fields: new Map() };
}

function threatFor(s: GameState, ctx: Ctx, kind: UnitKind): Float32Array {
  let t = ctx.threatByKind.get(kind);
  if (t) return t;
  t = new Float32Array(s.width * s.height);
  for (const { e, hit } of ctx.reachMasks) {
    const pct = baseDamage(e.kind, kind) * (Math.ceil(e.hp / 10) / 10);
    if (pct <= 0) continue;
    for (let i = 0; i < hit.length; i++) if (hit[i]) t[i] += pct;
  }
  ctx.threatByKind.set(kind, t);
  return t;
}

/** Multi-turn distance (movement cost, ignoring units) from every tile to `goal` for a move type. */
function field(s: GameState, ctx: Ctx, mt: MoveType, seat: Seat, goals: Coord[]): Int16Array {
  const key = `${mt}|${goals.map((g) => g.x + ',' + g.y).join(';')}`;
  const cached = ctx.fields.get(key);
  if (cached) return cached;
  const n = s.width * s.height;
  const dist = new Int16Array(n).fill(32000);
  const open: number[] = [];
  for (const g of goals) {
    // Goals are often buildings we must attack: seed their passable neighbours.
    for (const d of [{ x: 0, y: 0 }, ...DIRS]) {
      const x = g.x + d.x;
      const y = g.y + d.y;
      if (!inBounds(s, x, y)) continue;
      if (stepCost(s, mt, x, y, seat) === undefined) continue;
      const i = idx(s, x, y);
      dist[i] = 0;
      open.push(i);
    }
  }
  while (open.length) {
    let bi = 0;
    for (let i = 1; i < open.length; i++) if (dist[open[i]] < dist[open[bi]]) bi = i;
    const cur = open[bi];
    open[bi] = open[open.length - 1];
    open.pop();
    const cx = cur % s.width;
    const cy = (cur / s.width) | 0;
    for (const d of DIRS) {
      const x = cx + d.x;
      const y = cy + d.y;
      if (!inBounds(s, x, y)) continue;
      // cost of stepping from (x,y) into cur equals cost of entering cur
      const c = stepCost(s, mt, cx, cy, seat);
      if (c === undefined) continue;
      if (stepCost(s, mt, x, y, seat) === undefined) continue;
      const ni = idx(s, x, y);
      const nd = dist[cur] + c;
      if (nd < dist[ni]) {
        dist[ni] = nd;
        open.push(ni);
      }
    }
  }
  ctx.fields.set(key, dist);
  return dist;
}

function planUnit(s: GameState, u: Unit, ctx: Ctx): Action[] | null {
  const st = UNITS[u.kind];
  const reach = reachable(s, u);
  const dests = [...reach.dest];
  let best: { score: number; dest: number; target?: { unit?: number; building?: number } } | null = null;

  // 1. Attacks
  for (const di of dests) {
    const x = di % s.width;
    const y = (di / s.width) | 0;
    const targets = targetsFrom(s, u, x, y, ctx.vis);
    for (const t of targets) {
      let score: number;
      if (t.unit) {
        const p = predictFrom(s, u, x, y, t.unit);
        const dealt = (p.attack.damage / 100) * value(t.unit);
        const kill = p.attack.hpAfter <= 0;
        const taken = p.counter ? (p.counter.damage / 100) * value(u) * (u.kind === 'commander' ? 3 : 1) : 0;
        score = dealt - taken + (kill ? value(t.unit) * 0.4 : 0);
        if (kill && t.unit.kind === 'commander') score += KILL_COMMANDER;
        if (p.counter && p.counter.hpAfter <= 0) score -= value(u) * (u.kind === 'commander' ? 50 : 0.5);
      } else {
        const b = t.building!;
        const strike = predictBuildingFrom(s, u, x, y, b);
        const captures = strike.hpAfter <= 0;
        score = (strike.damage / 100) * buildingValue(b) * 0.6 + (captures ? buildingValue(b) : 0);
        if (captures && b.kind === 'hq') score += CAPTURE_HQ;
        if (b.owner === null) score *= 0.8;
      }
      score -= (Math.min(150, threatFor(s, ctx, u.kind)[di]) / 100) * value(u) * (u.kind === 'commander' ? 8 : 0.5);
      if (score > 0 && (!best || score > best.score)) best = { score, dest: di, target: t.unit ? { unit: t.unit.id } : { building: t.building!.id } };
    }
  }
  if (best) {
    const to = { x: best.dest % s.width, y: (best.dest / s.width) | 0 };
    const out: Action[] = [];
    if (to.x !== u.x || to.y !== u.y) out.push({ type: 'move', unit: u.id, path: pathTo(s, reach, to) });
    out.push({ type: 'attack', unit: u.id, targetUnit: best.target!.unit, targetBuilding: best.target!.building });
    return out;
  }

  // 2. Reposition
  if (u.moved) return [{ type: 'wait', unit: u.id }];
  const goal = chooseGoal(s, u, ctx);
  if (!goal || st.move === 0) return [{ type: 'wait', unit: u.id }];
  const f = field(s, ctx, st.moveType, u.owner, goal.coords);
  let bestDest = idx(s, u.x, u.y);
  let bestScore = Infinity;
  for (const di of dests) {
    let sc = f[di] * 10;
    const x = di % s.width;
    const y = (di / s.width) | 0;
    sc += Math.min(150, threatFor(s, ctx, u.kind)[di]) * (u.kind === 'commander' ? 12 : goal.cautious ? 2 : u.hp <= 40 ? 1 : 0.25);
    // Indirect units like to end in range of something next turn but out of direct reach.
    if (st.indirect) sc -= ctx.enemies.some((e) => inRangeFrom(s, u, x, y, e.x, e.y)) ? 40 : 0;
    // Prefer defensive terrain slightly; avoid parking on own production buildings.
    const b = buildingAt(s, x, y);
    if (b && b.owner === u.owner && BUILDINGS[b.kind].produces && !goal.repair) sc += 25;
    if (goal.repair && b && b.owner === u.owner && BUILDINGS[b.kind].repairs.includes(st.unitClass)) sc -= 200;
    if (sc < bestScore || (sc === bestScore && di < bestDest)) {
      bestScore = sc;
      bestDest = di;
    }
  }
  const to = { x: bestDest % s.width, y: (bestDest / s.width) | 0 };
  if (to.x === u.x && to.y === u.y) return [{ type: 'wait', unit: u.id }];
  return [
    { type: 'move', unit: u.id, path: pathTo(s, reach, to) },
    { type: 'wait', unit: u.id },
  ];
}

function chooseGoal(s: GameState, u: Unit, ctx: Ctx): { coords: Coord[]; cautious: boolean; repair?: boolean } | null {
  const st = UNITS[u.kind];
  const seat = u.owner;
  // Damaged: head home for repairs.
  if (u.hp <= 40 && u.kind !== 'commander') {
    const homes = s.buildings.filter((b) => b.owner === seat && BUILDINGS[b.kind].repairs.includes(st.unitClass) && !unitAt(s, b.x, b.y));
    if (homes.length) return { coords: homes.map((b) => ({ x: b.x, y: b.y })), cautious: true, repair: true };
  }
  if (u.kind === 'commander') {
    // Stay with the army, a step behind the front.
    const army = s.units.filter((o) => o.owner === seat && o.id !== u.id);
    if (!army.length) return { coords: s.buildings.filter((b) => b.owner === seat).map((b) => ({ x: b.x, y: b.y })), cautious: true };
    const cx = Math.round(army.reduce((a, o) => a + o.x, 0) / army.length);
    const cy = Math.round(army.reduce((a, o) => a + o.y, 0) / army.length);
    return { coords: [{ x: cx, y: cy }], cautious: true };
  }
  const hostile = s.buildings.filter((b) => !allied(s, b.owner, seat));
  if (st.unitClass === 'infantry' && hostile.length && canDamageBuilding(u)) {
    const ranked = hostile
      .map((b) => ({ b, d: manhattan(b, u) - (b.kind === 'hq' ? 4 : 0) - (b.owner === null ? 1 : 0) }))
      .sort((a, b) => a.d - b.d || a.b.id - b.b.id)
      .slice(0, 2);
    return { coords: ranked.map((r) => ({ x: r.b.x, y: r.b.y })), cautious: false };
  }
  const prey = ctx.enemies
    .filter((e) => baseDamage(u.kind, e.kind) >= 25)
    .sort((a, b) => manhattan(a, u) - manhattan(b, u) || a.id - b.id)
    .slice(0, 3);
  if (prey.length) return { coords: prey.map((e) => ({ x: e.x, y: e.y })), cautious: st.indirect };
  // Nothing visible: push toward enemy HQ / buildings to scout.
  const enemyHq = s.buildings.filter((b) => b.kind === 'hq' && !allied(s, b.owner, seat));
  const targets = enemyHq.length ? enemyHq : hostile;
  if (targets.length) return { coords: targets.slice(0, 3).map((b) => ({ x: b.x, y: b.y })), cautious: st.indirect };
  return null;
}

// ---------------------------------------------------------------- production

function planBuild(s: GameState, seat: Seat, ctx: Ctx): Action | null {
  const me = s.players[seat];
  const sites = s.buildings
    .filter((b) => b.owner === seat && BUILDINGS[b.kind].produces && !b.produced && !unitAt(s, b.x, b.y))
    .sort((a, b) => prodPriority(a) - prodPriority(b) || a.id - b.id);
  if (!sites.length) return null;
  const myUnits = s.units.filter((u) => u.owner === seat && u.kind !== 'commander');
  const infCount = myUnits.filter((u) => UNITS[u.kind].unitClass === 'infantry').length;
  const neutral = s.buildings.filter((b) => b.owner === null).length;
  const wantInf = Math.max(3, Math.min(6, Math.ceil(neutral / 2) + 2));
  // What the enemy fields (by value), or a generic land mix when nothing is visible.
  const mix: Record<string, number> = { infantry: 0, vehicle: 0, air: 0, naval: 0 };
  for (const e of ctx.enemies) if (e.kind !== 'commander') mix[UNITS[e.kind].unitClass] += value(e);
  if (mix.infantry + mix.vehicle + mix.air + mix.naval === 0) Object.assign(mix, { infantry: 3000, vehicle: 6000, air: 0, naval: 0 });
  const income = s.buildings.filter((b) => b.owner === seat).length * s.settings.incomePerProperty * 0.8;

  /** How useful a unit kind is against the current enemy mix, per unit (not per cost). */
  const usefulness = (k: UnitKind) => {
    let hit = 0;
    let hurt = 0;
    let total = 0;
    for (const ek of UNIT_KINDS) {
      if (ek === 'commander') continue;
      const w = mix[UNITS[ek].unitClass] / UNITS[ek].cost;
      if (!w) continue;
      total += w;
      hit += baseDamage(k, ek) * w;
      hurt += baseDamage(ek, k) * w;
    }
    if (!total) return 0;
    hit /= total;
    hurt /= total;
    return hit * (UNITS[k].cost / 1000) ** 0.55 * (1 - Math.min(0.8, hurt / 150));
  };

  for (const b of sites) {
    const options = UNIT_KINDS.filter((k) => UNITS[k].buildable && BUILDINGS[b.kind].produces === UNITS[k].unitClass);
    const infantrySite = BUILDINGS[b.kind].produces === 'infantry';
    if (infantrySite && infCount < wantInf) {
      const k: UnitKind = mix.vehicle > mix.infantry * 1.5 && me.funds >= UNITS.rockets.cost && infCount >= 2 ? 'rockets' : 'rifles';
      if (!canBuildAt(s, b, k)) return { type: 'build', building: b.id, kind: k };
      continue;
    }
    let best: UnitKind | null = null;
    let bestScore = 0;
    let dream = 0; // best score among units we can't afford yet
    for (const k of options) {
      const sc = usefulness(k);
      if (UNITS[k].cost > me.funds) {
        if (UNITS[k].cost <= me.funds + income) dream = Math.max(dream, sc);
        continue;
      }
      if (canBuildAt(s, b, k)) continue; // returns a reason when illegal
      if (sc > bestScore) {
        bestScore = sc;
        best = k;
      }
    }
    // Save up when a much better unit is one turn away and the army is not thin.
    if (best && dream > bestScore * 1.6 && myUnits.length >= 4) continue;
    if (best && !(infantrySite && myUnits.length >= 6 && me.funds < 8000)) return { type: 'build', building: b.id, kind: best };
  }
  return null;
}

function prodPriority(b: Building): number {
  switch (b.kind) {
    case 'factory':
      return 0;
    case 'airbase':
      return 1;
    case 'port':
      return 2;
    default:
      return 3;
  }
}
