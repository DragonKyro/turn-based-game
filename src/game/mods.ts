// Stat modifiers: commander passive + active power + command aura + Lattice relays.
import { buildingAt, commanderOf, manhattan } from './board';
import { COMMANDERS, CHARGE_PER_BAR, POWER_COST_GROWTH, type CommanderDef } from './data/commanders';
import { UNITS } from './data/units';
import type { GameState, Player, Seat, StatMods, Unit } from './types';

export const AURA_ATK = 10;
export const AURA_DEF = 10;
export const RELAY_ATK = 10;

export interface FullMods {
  atk: number;
  def: number;
  move: number;
  vision: number;
  rangeMax: number;
  stars: number;
}

function add(into: FullMods, m: StatMods) {
  into.atk += m.atk ?? 0;
  into.def += m.def ?? 0;
  into.move += m.move ?? 0;
  into.vision += m.vision ?? 0;
  into.rangeMax += m.rangeMax ?? 0;
  into.stars += m.stars ?? 0;
}

export function commanderDef(s: GameState, seat: Seat): CommanderDef {
  return COMMANDERS[s.players[seat].commander];
}

export function relaysOwned(s: GameState, seat: Seat): number {
  return s.buildings.filter((b) => b.kind === 'relay' && b.owner === seat).length;
}

export function unitMods(s: GameState, u: Unit): FullMods {
  const m: FullMods = { atk: 0, def: 0, move: 0, vision: 0, rangeMax: 0, stars: 0 };
  const p = s.players[u.owner];
  const co = COMMANDERS[p.commander];
  add(m, co.passiveMods(u, s));
  if (p.powerActive) add(m, co.powerMods(u, s));
  if (u.kind !== 'commander') {
    const c = commanderOf(s, u.owner);
    if (c && manhattan(c, u) === 1) {
      m.atk += AURA_ATK;
      m.def += AURA_DEF;
    }
  }
  m.atk += RELAY_ATK * relaysOwned(s, u.owner);
  return m;
}

export function effectiveMove(s: GameState, u: Unit): number {
  return Math.max(1, UNITS[u.kind].move + unitMods(s, u).move);
}

export function effectiveRange(s: GameState, u: Unit): [number, number] {
  const [lo, hi] = UNITS[u.kind].range;
  const extra = UNITS[u.kind].indirect ? unitMods(s, u).rangeMax : 0;
  return [lo, hi + extra];
}

/** Indirect units normally can't move and fire in one turn. */
export function canFireAfterMoving(s: GameState, u: Unit): boolean {
  if (!UNITS[u.kind].indirect) return true;
  const p = s.players[u.owner];
  return p.powerActive && !!COMMANDERS[p.commander].flags?.indirectMoveAndFire;
}

export function powerCost(p: Player): number {
  const base = COMMANDERS[p.commander].power.cost * CHARGE_PER_BAR;
  return Math.round(base * (1 + POWER_COST_GROWTH * p.powerUses));
}

export function powerReady(p: Player): boolean {
  return !p.powerActive && p.charge >= powerCost(p);
}

/** True if `seat`'s active power reveals the whole map. */
export function revealsMap(s: GameState, seat: Seat): boolean {
  const p = s.players[seat];
  return p.powerActive && !!COMMANDERS[p.commander].flags?.revealMap;
}

export function isOnBuilding(s: GameState, u: Unit): boolean {
  return !!buildingAt(s, u.x, u.y);
}
