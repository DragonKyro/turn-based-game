// The single entry point that changes a GameState: applyAction(state, action).
// It never mutates its input; it returns a new state plus the events the UI animates.
import { IllegalAction, type Action, type GameEvent } from './actions';
import { allied, buildingAt, buildingById, commanderOf, DIRS, inBounds, livingSeats, stepCost, terrainAt, unitAt, unitById } from './board';
import {
  buildingAttackable,
  canCounter,
  canDamageBuilding,
  inRangeFrom,
  strikeBuilding,
  strikeUnit,
  type CombatResult,
} from './combat';
import { BUILDINGS } from './data/terrain';
import { COMMANDERS } from './data/commanders';
import { baseDamage, UNITS } from './data/units';
import { canFireAfterMoving, powerCost, powerReady } from './mods';
import { checkPath } from './movement';
import { canSee, visibleTiles } from './vision';
import type { Building, Coord, GameState, Seat, Unit, UnitKind } from './types';

export interface ApplyResult {
  state: GameState;
  events: GameEvent[];
}

export const REPAIR_HP = 20;
export const COMMANDER_REGEN = 10;
export const BUILDING_REGEN = 10;
export const CAPTURED_BUILDING_HP = 50;
/** Charge value of a commander (it has no cost). */
const COMMANDER_VALUE = 20000;

export function applyAction(state: GameState, action: Action): ApplyResult {
  const s = structuredClone(state);
  const events: GameEvent[] = [];
  applyInPlace(s, action, events);
  return { state: s, events };
}

/**
 * Apply a batch such as [move, attack]. The first action must be legal; a later one that
 * became illegal (an ambush in fog ended the unit's turn) ends the batch quietly.
 */
export function applyBatch(state: GameState, actions: Action[]): { results: ApplyResult[]; state: GameState } {
  const results: ApplyResult[] = [];
  let s = state;
  for (let i = 0; i < actions.length; i++) {
    try {
      const r = applyAction(s, actions[i]);
      results.push(r);
      s = r.state;
    } catch (e) {
      if (i > 0 && e instanceof IllegalAction) break;
      throw e;
    }
  }
  return { results, state: s };
}

/** Is the action legal right now? (Runs it on a copy.) */
export function isLegal(state: GameState, action: Action): boolean {
  try {
    applyAction(state, action);
    return true;
  } catch (e) {
    if (e instanceof IllegalAction) return false;
    throw e;
  }
}

function fail(msg: string): never {
  throw new IllegalAction(msg);
}

function ownUnit(s: GameState, id: number): Unit {
  const u = unitById(s, id);
  if (!u) fail('no such unit');
  if (u.owner !== s.current) fail("not this player's unit");
  return u;
}

export function applyInPlace(s: GameState, a: Action, ev: GameEvent[]): void {
  if (s.winner && a.type !== 'resign') fail('the game is over');
  switch (a.type) {
    case 'move':
      return doMove(s, a.unit, a.path, ev);
    case 'attack':
      return doAttack(s, a.unit, a.targetUnit, a.targetBuilding, ev);
    case 'wait': {
      const u = ownUnit(s, a.unit);
      if (u.acted) fail('unit already acted');
      u.moved = true;
      u.acted = true;
      ev.push({ type: 'wait', unit: u.id });
      return;
    }
    case 'build':
      return doBuild(s, a.building, a.kind, ev);
    case 'power':
      return doPower(s, ev);
    case 'endTurn':
      return endTurn(s, ev);
    case 'resign': {
      const p = s.players[a.seat];
      if (!p || p.defeated) fail('seat cannot resign');
      defeat(s, a.seat, 'resigned', ev);
      settle(s, ev);
      return;
    }
    case 'spawn': {
      const ids: number[] = [];
      for (const u of a.units) {
        // Scripted reinforcements: use the nearest free tile the unit can stand on.
        const spot = freeSpotNear(s, u.kind, a.owner, u.x, u.y);
        if (!spot) continue;
        const nu: Unit = { id: s.nextId++, kind: u.kind, owner: a.owner, x: spot.x, y: spot.y, hp: u.hp ?? 100, moved: false, acted: false, stepsThisTurn: 0 };
        s.units.push(nu);
        ids.push(nu.id);
      }
      ev.push({ type: 'spawned', units: ids });
      return;
    }
    case 'grantFunds':
      s.players[a.seat].funds += a.amount;
      ev.push({ type: 'funds', seat: a.seat, amount: a.amount });
      return;
  }
}

function freeSpotNear(s: GameState, kind: UnitKind, owner: Seat, x0: number, y0: number): Coord | null {
  const mt = UNITS[kind].moveType;
  const seen = new Set<number>();
  const queue: Coord[] = [{ x: x0, y: y0 }];
  while (queue.length) {
    const c = queue.shift()!;
    const k = c.y * s.width + c.x;
    if (seen.has(k) || !inBounds(s, c.x, c.y)) continue;
    seen.add(k);
    if (!unitAt(s, c.x, c.y) && stepCost(s, mt, c.x, c.y, owner) !== undefined) return c;
    if (seen.size > 64) return null;
    for (const d of DIRS) queue.push({ x: c.x + d.x, y: c.y + d.y });
  }
  return null;
}

// ---------------------------------------------------------------- move

function doMove(s: GameState, unitId: number, path: Coord[], ev: GameEvent[]) {
  const u = ownUnit(s, unitId);
  if (u.moved || u.acted) fail('unit already moved');
  const check = checkPath(s, u, path);
  if (!check.ok) fail(check.reason ?? 'illegal path');
  u.x = check.end.x;
  u.y = check.end.y;
  u.moved = true;
  u.stepsThisTurn = check.cost;
  ev.push({ type: 'move', unit: u.id, path: check.walked });
  if (check.ambushedBy !== undefined) {
    u.acted = true; // trapped: the unit's turn is over
    ev.push({ type: 'ambush', unit: u.id, by: check.ambushedBy, at: check.end });
  }
}

// ---------------------------------------------------------------- attack

function doAttack(s: GameState, unitId: number, targetUnit: number | undefined, targetBuilding: number | undefined, ev: GameEvent[]) {
  const a = ownUnit(s, unitId);
  if (a.acted) fail('unit already acted');
  if (a.moved && a.stepsThisTurn > 0 && !canFireAfterMoving(s, a)) fail('indirect units cannot move and fire');
  if ((targetUnit === undefined) === (targetBuilding === undefined)) fail('pick exactly one target');

  if (targetUnit !== undefined) {
    const d = unitById(s, targetUnit);
    if (!d) fail('no such target');
    if (allied(s, d.owner, a.owner)) fail('cannot attack allies');
    if (!canSee(s, a.owner, d)) fail('target not visible');
    if (!inRangeFrom(s, a, a.x, a.y, d.x, d.y)) fail('target out of range');
    const attack = strikeUnit(s, a, d);
    if (attack.base <= 0) fail('this unit cannot damage that target');
    d.hp = attack.hpAfter;
    gainCharge(s, a, d, attack.damage);
    let counter = null;
    if (canCounter(s, a, d, d.hp)) {
      counter = strikeUnit(s, d, a);
      a.hp = counter.hpAfter;
      gainCharge(s, d, a, counter.damage);
    }
    a.moved = true;
    a.acted = true;
    const result: CombatResult = { kind: 'unit', attackerId: a.id, defenderId: d.id, attack, counter };
    ev.push({ type: 'combat', result });
    removeDead(s, ev);
    settle(s, ev);
    return;
  }

  const b = buildingById(s, targetBuilding!);
  if (!b) fail('no such building');
  if (!buildingAttackable(s, a.owner, b)) fail('that building cannot be attacked');
  if (!canDamageBuilding(a)) fail('this unit cannot damage buildings');
  if (!inRangeFrom(s, a, a.x, a.y, b.x, b.y)) fail('building out of range');
  const attack = strikeBuilding(s, a, b);
  b.hp = attack.hpAfter;
  a.moved = true;
  a.acted = true;
  let captured = false;
  if (b.hp <= 0) {
    captured = true;
    capture(b, a.owner, ev);
  }
  ev.push({ type: 'combat', result: { kind: 'building', attackerId: a.id, buildingId: b.id, attack, captured } });
  if (captured) {
    // the captured event is more useful to the UI after the fight
    const i = ev.findIndex((e) => e.type === 'captured' && e.building === b.id);
    if (i >= 0) ev.push(...ev.splice(i, 1));
  }
  settle(s, ev);
}

function unitValue(u: Unit): number {
  return u.kind === 'commander' ? COMMANDER_VALUE : UNITS[u.kind].cost;
}

function gainCharge(s: GameState, attacker: Unit, defender: Unit, damage: number) {
  if (damage <= 0) return;
  const value = (damage / 100) * unitValue(defender);
  bump(s, attacker.owner, value * 0.5);
  bump(s, defender.owner, value);
}

function bump(s: GameState, seat: Seat, amount: number) {
  const p = s.players[seat];
  if (p.powerActive) return;
  p.charge = Math.min(powerCost(p), Math.round(p.charge + amount));
}

function capture(b: Building, to: Seat, ev: GameEvent[]) {
  const from = b.owner;
  b.owner = to;
  b.hp = CAPTURED_BUILDING_HP;
  b.produced = true;
  if (b.kind === 'hq') b.kind = 'city'; // a captured HQ becomes an ordinary city
  ev.push({ type: 'captured', building: b.id, from, to });
}

function removeDead(s: GameState, ev: GameEvent[]) {
  const dead = s.units.filter((u) => u.hp <= 0);
  if (!dead.length) return;
  s.units = s.units.filter((u) => u.hp > 0);
  for (const u of dead) ev.push({ type: 'destroyed', unit: u.id, kind: u.kind, owner: u.owner, at: { x: u.x, y: u.y } });
}

// ---------------------------------------------------------------- build

export function canBuildAt(s: GameState, b: Building, kind: UnitKind): string | null {
  const st = UNITS[kind];
  if (b.owner !== s.current) return 'not your building';
  const produces = BUILDINGS[b.kind].produces;
  if (!st.buildable || produces !== st.unitClass) return `${BUILDINGS[b.kind].name} cannot build ${st.name}`;
  if (b.produced) return 'already produced this turn';
  if (unitAt(s, b.x, b.y)) return 'the building is occupied';
  if (s.players[s.current].funds < st.cost) return 'not enough funds';
  return null;
}

function doBuild(s: GameState, buildingId: number, kind: UnitKind, ev: GameEvent[]) {
  const b = buildingById(s, buildingId);
  if (!b) fail('no such building');
  const why = canBuildAt(s, b, kind);
  if (why) fail(why);
  const cost = UNITS[kind].cost;
  s.players[s.current].funds -= cost;
  b.produced = true;
  const u: Unit = { id: s.nextId++, kind, owner: s.current, x: b.x, y: b.y, hp: 100, moved: true, acted: true, stepsThisTurn: 0 };
  s.units.push(u);
  ev.push({ type: 'built', unit: u.id, kind, at: { x: b.x, y: b.y }, cost });
}

// ---------------------------------------------------------------- power

function doPower(s: GameState, ev: GameEvent[]) {
  const p = s.players[s.current];
  if (!powerReady(p)) fail('power not ready');
  p.charge = 0;
  p.powerActive = true;
  p.powerUses += 1;
  ev.push({ type: 'power', seat: p.seat });
  const co = COMMANDERS[p.commander];
  const healed: { unit: number; amount: number }[] = [];
  const damaged: { unit: number; amount: number }[] = [];
  let funds = 0;
  for (const eff of co.onActivate) {
    if (eff.kind === 'heal') {
      for (const u of s.units) {
        if (u.owner !== p.seat) continue;
        const amt = Math.min(eff.amount, 100 - u.hp);
        if (amt > 0) {
          u.hp += amt;
          healed.push({ unit: u.id, amount: amt });
        }
      }
    } else if (eff.kind === 'damageEnemies') {
      for (const u of s.units) {
        if (allied(s, u.owner, p.seat)) continue;
        if (eff.onlyOnTerrain && (buildingAt(s, u.x, u.y) || !eff.onlyOnTerrain.includes(terrainAt(s, u.x, u.y) as 'sea'))) continue;
        const amt = Math.max(0, Math.min(eff.amount, u.hp - eff.minHp));
        if (amt > 0) {
          u.hp -= amt;
          damaged.push({ unit: u.id, amount: amt });
        }
      }
    } else if (eff.kind === 'funds') {
      funds += incomeFor(s, p.seat) * eff.incomeTurns;
    }
  }
  if (funds) p.funds += funds;
  ev.push({ type: 'powerEffect', seat: p.seat, healed, damaged, funds });
  removeDead(s, ev);
  settle(s, ev);
}

// ---------------------------------------------------------------- turns

export function incomeFor(s: GameState, seat: Seat): number {
  let total = 0;
  for (const b of s.buildings) if (b.owner === seat) total += BUILDINGS[b.kind].income * s.settings.incomePerProperty;
  const bonus = COMMANDERS[s.players[seat].commander].flags?.incomeBonusPct ?? 0;
  return Math.round((total * (100 + bonus)) / 100 / 10) * 10;
}

function endTurn(s: GameState, ev: GameEvent[]) {
  const seats = s.players.length;
  let next = s.current;
  for (let i = 0; i < seats; i++) {
    next = (next + 1) % seats;
    if (next === 0) s.turn += 1;
    if (!s.players[next].defeated) break;
  }
  s.current = next;
  beginTurn(s, ev);
  settle(s, ev);
}

/** Start-of-turn upkeep for s.current (also used by createGame for turn 1). */
export function beginTurn(s: GameState, ev: GameEvent[]) {
  const p = s.players[s.current];
  p.powerActive = false;
  for (const u of s.units) {
    if (u.owner !== p.seat) continue;
    u.moved = false;
    u.acted = false;
    u.stepsThisTurn = 0;
  }
  for (const b of s.buildings) {
    if (b.owner !== p.seat) continue;
    b.produced = false;
    b.hp = Math.min(100, b.hp + BUILDING_REGEN);
  }
  const income = incomeFor(s, p.seat);
  p.funds += income;
  const repairs: { unit: number; amount: number; cost: number }[] = [];
  for (const u of s.units) {
    if (u.owner !== p.seat) continue;
    if (u.kind === 'commander' && u.hp < 100) {
      const amt = Math.min(COMMANDER_REGEN, 100 - u.hp);
      u.hp += amt;
      repairs.push({ unit: u.id, amount: amt, cost: 0 });
      continue;
    }
    const b = buildingAt(s, u.x, u.y);
    if (!b || b.owner !== p.seat || u.hp >= 100) continue;
    if (!BUILDINGS[b.kind].repairs.includes(UNITS[u.kind].unitClass)) continue;
    const amt = Math.min(REPAIR_HP, 100 - u.hp);
    const cost = Math.round((UNITS[u.kind].cost * amt) / 100);
    if (p.funds < cost) continue;
    p.funds -= cost;
    u.hp += amt;
    repairs.push({ unit: u.id, amount: amt, cost });
  }
  ev.push({ type: 'turnStart', seat: p.seat, turn: s.turn, income, repairs });
}

// ---------------------------------------------------------------- outcome

function defeat(s: GameState, seat: Seat, reason: string, ev: GameEvent[]) {
  const p = s.players[seat];
  if (p.defeated) return;
  p.defeated = true;
  p.powerActive = false;
  s.units = s.units.filter((u) => u.owner !== seat);
  for (const b of s.buildings) if (b.owner === seat) b.owner = null;
  ev.push({ type: 'defeated', seat, reason });
}

/** Check every victory condition; defeat seats, declare a winner, skip a defeated current player. */
export function settle(s: GameState, ev: GameEvent[]) {
  if (s.winner) return;
  const conds = s.settings.victory;
  const has = (t: string) => conds.some((c) => c.type === t);
  for (const p of s.players) {
    if (p.defeated) continue;
    if (has('hq') && p.hadHq && !s.buildings.some((b) => b.kind === 'hq' && b.owner === p.seat)) defeat(s, p.seat, 'lost their HQ', ev);
    else if (has('commander') && !commanderOf(s, p.seat)) defeat(s, p.seat, 'lost their commander', ev);
    else if (has('rout') && !s.units.some((u) => u.owner === p.seat) && s.turn > 1) defeat(s, p.seat, 'was routed', ev);
  }
  for (const c of conds) {
    if (c.type === 'capture') {
      const b = s.buildings.find((x) => x.x === c.x && x.y === c.y);
      if (b && b.owner === c.seat && !s.players[c.seat].defeated) return win(s, s.players[c.seat].team, 'captured the objective', ev);
    }
    if (c.type === 'survive' && s.turn > c.turns && !s.players[c.seat].defeated) {
      return win(s, s.players[c.seat].team, `held out for ${c.turns} days`, ev);
    }
  }
  if (s.settings.turnLimit > 0 && s.turn > s.settings.turnLimit) {
    const score = new Map<number, number>();
    for (const b of s.buildings) if (b.owner !== null) score.set(s.players[b.owner].team, (score.get(s.players[b.owner].team) ?? 0) + 1);
    const best = [...score.entries()].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0];
    if (best) return win(s, best[0], 'held the most ground at the turn limit', ev);
  }
  const teams = new Set(livingSeats(s).map((seat) => s.players[seat].team));
  if (teams.size === 1) return win(s, [...teams][0], 'is the last force standing', ev);
  if (teams.size === 0) return win(s, -1, 'mutual destruction', ev);
  if (s.players[s.current].defeated) endTurn(s, ev);
}

function win(s: GameState, team: number, reason: string, ev: GameEvent[]) {
  s.winner = { team, reason };
  ev.push({ type: 'victory', team, reason });
}

// ---------------------------------------------------------------- queries for UI / AI

export interface TargetOption {
  unit?: Unit;
  building?: Building;
  x: number;
  y: number;
}

/** What `u` could attack if it stood at (x, y) this turn (respects fog, damage tables, indirect rules). */
export function targetsFrom(s: GameState, u: Unit, x: number, y: number, vis?: Uint8Array): TargetOption[] {
  const moving = x !== u.x || y !== u.y || u.stepsThisTurn > 0;
  if (moving && !canFireAfterMoving(s, u)) return [];
  const out: TargetOption[] = [];
  const v = vis ?? visibleTiles(s, u.owner);
  for (const d of s.units) {
    if (allied(s, d.owner, u.owner)) continue;
    if (!inRangeFrom(s, u, x, y, d.x, d.y)) continue;
    if (!canSee(s, u.owner, d, v)) continue;
    if (baseDamage(u.kind, d.kind) <= 0) continue;
    out.push({ unit: d, x: d.x, y: d.y });
  }
  if (canDamageBuilding(u)) {
    for (const b of s.buildings) {
      if (!inRangeFrom(s, u, x, y, b.x, b.y)) continue;
      if (allied(s, b.owner, u.owner)) continue;
      const occ = unitAt(s, b.x, b.y);
      if (occ && occ.id !== u.id) continue;
      if (b.x === x && b.y === y) continue;
      out.push({ building: b, x: b.x, y: b.y });
    }
  }
  return out;
}
