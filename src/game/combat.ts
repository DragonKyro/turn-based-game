// Deterministic combat (no luck roll), so previews are exact. Itemised for the UI.
//
//   damage = base% x (100 + atk)/100 x crit x 100/(100 + def) x attackerHP/10
//            x (1 - stars x defenderHP/100)          (HP here = displayed HP, 1..10)
import { allied, buildingAt, displayHp, manhattan, terrainAt, tileStars, unitAt } from './board';
import { BUILDINGS } from './data/terrain';
import { baseDamage, UNITS, type CritRule } from './data/units';
import { COMMANDERS } from './data/commanders';
import { effectiveRange, unitMods } from './mods';
import type { Building, GameState, Unit } from './types';

export const CRIT_MULT = 1.5;

export interface Strike {
  attackerId: number;
  base: number;
  atkPct: number;
  defPct: number;
  stars: number;
  crit: boolean;
  critRule: CritRule;
  damage: number;
  hpBefore: number;
  hpAfter: number;
}

export interface UnitCombat {
  kind: 'unit';
  attackerId: number;
  defenderId: number;
  attack: Strike;
  counter: Strike | null;
}

export interface BuildingCombat {
  kind: 'building';
  attackerId: number;
  buildingId: number;
  attack: Strike;
  captured: boolean;
}

export type CombatResult = UnitCombat | BuildingCombat;

function adjacentUnits(s: GameState, x: number, y: number): Unit[] {
  return s.units.filter((o) => Math.abs(o.x - x) + Math.abs(o.y - y) === 1);
}

/** Wargroove-style positional crit. `target` is the unit or building being hit. */
export function critActive(s: GameState, a: Unit, target: Unit | Building, targetIsBuilding: boolean): boolean {
  const rule = UNITS[a.kind].crit;
  const tUnit = targetIsBuilding ? null : (target as Unit);
  switch (rule) {
    case 'flanking':
    case 'spotter':
      return adjacentUnits(s, target.x, target.y).some((o) => o.id !== a.id && allied(s, o.owner, a.owner));
    case 'ambush': {
      const t = terrainAt(s, a.x, a.y);
      return !buildingAt(s, a.x, a.y) && (t === 'forest' || t === 'mountain');
    }
    case 'charge':
      return a.stepsThisTurn >= 4;
    case 'openGround': {
      if (targetIsBuilding || buildingAt(s, target.x, target.y)) return false;
      const t = terrainAt(s, target.x, target.y);
      return t === 'plains' || t === 'road' || t === 'shoal' || t === 'sea';
    }
    case 'breakthrough':
      return target.hp <= 50;
    case 'maxRange':
      return manhattan(a, target) === effectiveRange(s, a)[1];
    case 'escort':
      return adjacentUnits(s, a.x, a.y).some((o) => allied(s, o.owner, a.owner));
    case 'isolated':
      if (!tUnit) return false;
      return !adjacentUnits(s, tUnit.x, tUnit.y).some((o) => o.id !== tUnit.id && allied(s, o.owner, tUnit.owner));
    case 'ace':
      return a.hp >= 100;
    case 'onProperty':
      return targetIsBuilding || !!buildingAt(s, target.x, target.y);
    case 'convoy':
      return adjacentUnits(s, a.x, a.y).some((o) => allied(s, o.owner, a.owner) && UNITS[o.kind].unitClass === 'naval');
    case 'silentRunning':
      return !adjacentUnits(s, a.x, a.y).some((o) => !allied(s, o.owner, a.owner) && o.id !== target.id);
    case 'shoreBombard':
      return !!tUnit && (UNITS[tUnit.kind].unitClass === 'infantry' || UNITS[tUnit.kind].unitClass === 'vehicle');
    case 'command': {
      const c = s.units.find((o) => o.owner === a.owner && o.kind === 'commander');
      return !!c && manhattan(c, a) === 1;
    }
  }
}

function ignoresTerrain(s: GameState, a: Unit): boolean {
  const p = s.players[a.owner];
  return p.powerActive && !!COMMANDERS[p.commander].flags?.ignoreTerrain;
}

export function strikeUnit(s: GameState, a: Unit, d: Unit, attackerHp = a.hp, defenderHp = d.hp): Strike {
  const base = baseDamage(a.kind, d.kind);
  const am = unitMods(s, a);
  const dm = unitMods(s, d);
  const atkPct = 100 + am.atk;
  const defPct = Math.max(10, 100 + dm.def);
  const stars = ignoresTerrain(s, a) || UNITS[d.kind].moveType === 'air' ? 0 : Math.max(0, tileStars(s, d) + dm.stars);
  const crit = base > 0 && critActive(s, a, { ...d, hp: defenderHp }, false);
  const dmg =
    base *
    (atkPct / 100) *
    (crit ? CRIT_MULT : 1) *
    (100 / defPct) *
    (displayHp(attackerHp) / 10) *
    Math.max(0, 1 - (stars * displayHp(defenderHp)) / 100);
  const damage = Math.min(defenderHp, Math.max(0, Math.floor(dmg + 1e-9)));
  return {
    attackerId: a.id,
    base,
    atkPct,
    defPct,
    stars,
    crit,
    critRule: UNITS[a.kind].crit,
    damage,
    hpBefore: defenderHp,
    hpAfter: defenderHp - damage,
  };
}

export function strikeBuilding(s: GameState, a: Unit, b: Building): Strike {
  const base = baseDamage(a.kind, 'bld');
  const am = unitMods(s, a);
  const p = s.players[a.owner];
  const mult = p.powerActive ? COMMANDERS[p.commander].flags?.buildingDamageMult ?? 1 : 1;
  const atkPct = 100 + am.atk;
  const bs = BUILDINGS[b.kind];
  const defPct = bs.armor;
  const stars = ignoresTerrain(s, a) ? 0 : bs.stars;
  const crit = base > 0 && critActive(s, a, b, true);
  const dmg =
    base *
    mult *
    (atkPct / 100) *
    (crit ? CRIT_MULT : 1) *
    (100 / defPct) *
    (displayHp(a.hp) / 10) *
    Math.max(0, 1 - (stars * displayHp(b.hp)) / 100);
  const damage = Math.min(b.hp, Math.max(base > 0 ? 1 : 0, Math.floor(dmg + 1e-9)));
  return {
    attackerId: a.id,
    base,
    atkPct,
    defPct,
    stars,
    crit,
    critRule: UNITS[a.kind].crit,
    damage,
    hpBefore: b.hp,
    hpAfter: b.hp - damage,
  };
}

/** Would `d` fire back at `a` (after taking `hpAfter` damage)? */
export function canCounter(s: GameState, a: Unit, d: Unit, dHpAfter: number): boolean {
  if (dHpAfter <= 0) return false;
  if (UNITS[d.kind].indirect || UNITS[a.kind].indirect) return false;
  const [lo, hi] = effectiveRange(s, d);
  const dist = manhattan(a, d);
  if (dist < lo || dist > hi) return false;
  return baseDamage(d.kind, a.kind) > 0;
}

/** Full prediction of an attack from the attacker's CURRENT position. Never mutates. */
export function predictUnitAttack(s: GameState, a: Unit, d: Unit): UnitCombat {
  const attack = strikeUnit(s, a, d);
  let counter: Strike | null = null;
  if (canCounter(s, a, d, attack.hpAfter)) {
    counter = strikeUnit(s, d, a, attack.hpAfter, a.hp);
  }
  return { kind: 'unit', attackerId: a.id, defenderId: d.id, attack, counter };
}

/**
 * Predict as if the attacker stood at (x, y). Used by hover previews and the AI.
 * Cheap: moves a shallow copy of the unit inside a shallow copy of the state.
 */
export function predictFrom(s: GameState, a: Unit, x: number, y: number, d: Unit): UnitCombat {
  const moved: Unit = { ...a, x, y };
  const s2: GameState = { ...s, units: s.units.map((u) => (u.id === a.id ? moved : u)) };
  return predictUnitAttack(s2, moved, d);
}

export function predictBuildingFrom(s: GameState, a: Unit, x: number, y: number, b: Building): Strike {
  const moved: Unit = { ...a, x, y };
  const s2: GameState = { ...s, units: s.units.map((u) => (u.id === a.id ? moved : u)) };
  return strikeBuilding(s2, moved, b);
}

/** Can `a`, standing at (x, y), hit the unit/building at target coords at all? */
export function inRangeFrom(s: GameState, a: Unit, x: number, y: number, tx: number, ty: number): boolean {
  const [lo, hi] = effectiveRange(s, { ...a, x, y });
  const d = Math.abs(x - tx) + Math.abs(y - ty);
  return d >= lo && d <= hi;
}

export function canDamageUnit(a: Unit, d: Unit): boolean {
  return baseDamage(a.kind, d.kind) > 0;
}

export function canDamageBuilding(a: Unit): boolean {
  return baseDamage(a.kind, 'bld') > 0;
}

/** A building can be attacked only while nobody stands on it. */
export function buildingAttackable(s: GameState, attackerSeat: number, b: Building): boolean {
  return !allied(s, b.owner, attackerSeat) && !unitAt(s, b.x, b.y);
}
