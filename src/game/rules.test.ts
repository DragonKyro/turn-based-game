import { describe, expect, it } from 'vitest';
import { applyAction, isLegal } from './rules';
import { createGame, type GameSetup } from './create';
import { predictUnitAttack } from './combat';
import { reachable } from './movement';
import { canSee } from './vision';
import { idx, unitAt } from './board';
import { powerCost } from './mods';
import type { LevelDef } from './level';
import type { GameState } from './types';

// 8x5 test map. Seat 0 HQ at (0,2), seat 1 HQ at (7,2), neutral city at (4,0).
const LEVEL: LevelDef = {
  id: 'test',
  name: 'Test',
  biome: 'temperate',
  width: 8,
  height: 5,
  terrain: [
    '........',
    '...ff...',
    '........',
    '..mm....',
    '~~~~~~~~',
  ],
  buildings: [
    '........Cn......',
    '................',
    'Q0B0........B1Q1',
    '................',
    '................',
  ],
  units: [
    { kind: 'commander', x: 0, y: 0, owner: 0 },
    { kind: 'commander', x: 7, y: 0, owner: 1 },
  ],
  seats: [{ faction: 'vardan' }, { faction: 'isenmark' }],
  startFunds: 0,
};

const SETUP: GameSetup = {
  seats: [
    { name: 'A', faction: 'vardan', ai: false },
    { name: 'B', faction: 'isenmark', ai: false },
  ],
};

function game(extra: LevelDef['units'] = [], over: Partial<GameSetup> = {}): GameState {
  return createGame({ ...LEVEL, units: [...LEVEL.units, ...extra] }, { ...SETUP, ...over });
}

const at = (s: GameState, x: number, y: number) => unitAt(s, x, y)!;

describe('createGame', () => {
  it('parses grids, places commanders, pays turn-1 income', () => {
    const s = game();
    expect(s.terrain[idx(s, 3, 1)]).toBe('forest');
    expect(s.buildings).toHaveLength(5);
    expect(s.units.filter((u) => u.kind === 'commander')).toHaveLength(2);
    // HQ (1x) + barracks (0.5x) at 1000 per property, Vardan has no income bonus
    expect(s.players[0].funds).toBe(1500);
    expect(s.players[1].funds).toBe(0);
  });

  it('auto-places a missing commander at its HQ', () => {
    const s = createGame({ ...LEVEL, units: [] }, SETUP);
    const c = s.units.find((u) => u.owner === 1 && u.kind === 'commander')!;
    expect([c.x, c.y]).toEqual([7, 2]);
  });
});

describe('movement', () => {
  it('moves along a legal path and spends movement', () => {
    const s = game([{ kind: 'rifles', x: 2, y: 1, owner: 0 }]);
    const r = at(s, 2, 1);
    const { state } = applyAction(s, { type: 'move', unit: r.id, path: [{ x: 2, y: 1 }, { x: 3, y: 1 }, { x: 4, y: 1 }] });
    const moved = state.units.find((u) => u.id === r.id)!;
    expect([moved.x, moved.y, moved.moved, moved.stepsThisTurn]).toEqual([4, 1, true, 2]);
  });

  it('rejects paths that exceed movement or cross impassable terrain', () => {
    const s = game([{ kind: 'lighttank', x: 2, y: 2, owner: 0 }]);
    const t = at(s, 2, 2);
    expect(isLegal(s, { type: 'move', unit: t.id, path: [{ x: 2, y: 2 }, { x: 2, y: 3 }] })).toBe(false); // mountain
    expect(isLegal(s, { type: 'move', unit: t.id, path: [{ x: 2, y: 2 }, { x: 2, y: 3 }, { x: 2, y: 4 }] })).toBe(false);
  });

  it('enemy buildings block movement; own buildings do not', () => {
    const s = game([{ kind: 'rifles', x: 5, y: 2, owner: 0 }]);
    const r = at(s, 5, 2);
    expect(isLegal(s, { type: 'move', unit: r.id, path: [{ x: 5, y: 2 }, { x: 6, y: 2 }] })).toBe(false);
    const reach = reachable(s, r);
    expect(reach.dest.has(idx(s, 6, 2))).toBe(false);
  });

  it('springs an ambush on a hidden enemy in fog', () => {
    const s = game(
      [
        { kind: 'recon', x: 1, y: 1, owner: 0 },
        { kind: 'rifles', x: 4, y: 1, owner: 1 }, // in forest -> concealed unless adjacent
      ],
      { fog: true },
    );
    const recon = at(s, 1, 1);
    const enemy = at(s, 4, 1);
    expect(canSee(s, 0, enemy)).toBe(false);
    const path = [{ x: 1, y: 1 }, { x: 2, y: 1 }, { x: 3, y: 1 }, { x: 4, y: 1 }, { x: 5, y: 1 }];
    const { state, events } = applyAction(s, { type: 'move', unit: recon.id, path });
    const r2 = state.units.find((u) => u.id === recon.id)!;
    expect([r2.x, r2.y, r2.acted]).toEqual([3, 1, true]);
    expect(events.some((e) => e.type === 'ambush')).toBe(true);
  });
});

describe('combat', () => {
  it('is deterministic and matches the prediction, with counters', () => {
    const s = game([
      { kind: 'rifles', x: 2, y: 2, owner: 0 },
      { kind: 'rifles', x: 3, y: 2, owner: 1 },
    ]);
    const a = at(s, 2, 2);
    const d = at(s, 3, 2);
    const p = predictUnitAttack(s, a, d);
    const { state, events } = applyAction(s, { type: 'attack', unit: a.id, targetUnit: d.id });
    const ev = events.find((e) => e.type === 'combat')!;
    expect(ev.type === 'combat' && ev.result.kind === 'unit' && ev.result.attack.damage).toBe(p.attack.damage);
    // Vardan rifles (no inf bonus) vs Isenmark rifles (+10% def) on plains (1 star):
    // 55 * 1.0 * 100/110 * 1.0 * 0.9 = 45
    expect(p.attack.damage).toBe(45);
    expect(p.counter).not.toBeNull();
    expect(state.units.find((u) => u.id === d.id)!.hp).toBe(55);
  });

  it('flanking crit for rifles', () => {
    const s = game([
      { kind: 'rifles', x: 2, y: 2, owner: 0 },
      { kind: 'rifles', x: 3, y: 1, owner: 0 },
      { kind: 'rifles', x: 3, y: 2, owner: 1 },
    ]);
    const p = predictUnitAttack(s, at(s, 2, 2), at(s, 3, 2));
    expect(p.attack.crit).toBe(true);
  });

  it('indirect units cannot move and fire, and are never countered', () => {
    const s = game([
      { kind: 'artillery', x: 2, y: 2, owner: 0 },
      { kind: 'rifles', x: 4, y: 2, owner: 1 },
    ]);
    const art = at(s, 2, 2);
    const tgt = at(s, 4, 2);
    const p = predictUnitAttack(s, art, tgt);
    expect(p.counter).toBeNull();
    const moved = applyAction(s, { type: 'move', unit: art.id, path: [{ x: 2, y: 2 }, { x: 2, y: 1 }] }).state;
    expect(isLegal(moved, { type: 'attack', unit: art.id, targetUnit: tgt.id })).toBe(false);
    expect(isLegal(s, { type: 'attack', unit: art.id, targetUnit: tgt.id })).toBe(true);
  });
});

describe('capture by force', () => {
  it('flips a building at 0 HP', () => {
    let s = game([{ kind: 'heavytank', x: 4, y: 1, owner: 0 }]);
    const city = s.buildings.find((b) => b.kind === 'city')!;
    s = { ...s, buildings: s.buildings.map((b) => (b.id === city.id ? { ...b, hp: 5 } : b)) };
    const tank = at(s, 4, 1);
    const { state, events } = applyAction(s, { type: 'attack', unit: tank.id, targetBuilding: city.id });
    const c2 = state.buildings.find((b) => b.id === city.id)!;
    expect(c2.owner).toBe(0);
    expect(c2.hp).toBe(50);
    expect(events.some((e) => e.type === 'captured')).toBe(true);
  });

  it('capturing the enemy HQ wins', () => {
    let s = game([{ kind: 'heavytank', x: 6, y: 1, owner: 0 }]);
    const hq = s.buildings.find((b) => b.kind === 'hq' && b.owner === 1)!;
    // HQ tile is empty (commander placed elsewhere in the level)
    s = { ...s, buildings: s.buildings.map((b) => (b.id === hq.id ? { ...b, hp: 1 } : b)) };
    const tank = at(s, 6, 1);
    expect(isLegal(s, { type: 'attack', unit: tank.id, targetBuilding: hq.id })).toBe(false); // out of range (diagonal)
    const moved = applyAction(s, { type: 'move', unit: tank.id, path: [{ x: 6, y: 1 }, { x: 7, y: 1 }] }).state;
    const { state } = applyAction(moved, { type: 'attack', unit: tank.id, targetBuilding: hq.id });
    expect(state.winner?.team).toBe(0);
    expect(state.players[1].defeated).toBe(true);
  });
});

describe('production, turns, powers', () => {
  it('builds on the building, pays, and the unit waits a turn', () => {
    const s = game();
    const barracks = s.buildings.find((b) => b.kind === 'barracks' && b.owner === 0)!;
    const { state } = applyAction(s, { type: 'build', building: barracks.id, kind: 'rifles' });
    expect(state.players[0].funds).toBe(500);
    const u = unitAt(state, barracks.x, barracks.y)!;
    expect(u.kind).toBe('rifles');
    expect(u.acted).toBe(true);
    expect(isLegal(state, { type: 'build', building: barracks.id, kind: 'rifles' })).toBe(false);
    expect(isLegal(s, { type: 'build', building: barracks.id, kind: 'lighttank' })).toBe(false); // barracks: infantry only
  });

  it('end turn rotates, pays income, resets units', () => {
    const s = game([{ kind: 'rifles', x: 2, y: 2, owner: 1 }]);
    const { state, events } = applyAction(s, { type: 'endTurn' });
    expect(state.current).toBe(1);
    expect(state.players[1].funds).toBe(1500);
    expect(events.some((e) => e.type === 'turnStart' && e.seat === 1)).toBe(true);
    const back = applyAction(state, { type: 'endTurn' }).state;
    expect(back.current).toBe(0);
    expect(back.turn).toBe(2);
  });

  it('a charged power applies and expires next turn', () => {
    let s = game([{ kind: 'rifles', x: 2, y: 2, owner: 0 }], {
      seats: [
        { name: 'A', faction: 'isenmark', ai: false },
        { name: 'B', faction: 'vardan', ai: false },
      ],
    });
    s = { ...s, units: s.units.map((u) => (u.kind === 'rifles' ? { ...u, hp: 50 } : u)) };
    s.players[0] = { ...s.players[0], charge: powerCost(s.players[0]) };
    const { state } = applyAction(s, { type: 'power' });
    expect(state.players[0].powerActive).toBe(true);
    expect(state.units.find((u) => u.kind === 'rifles')!.hp).toBe(70); // Winter Line repairs 2 HP
    const later = applyAction(applyAction(state, { type: 'endTurn' }).state, { type: 'endTurn' }).state;
    expect(later.players[0].powerActive).toBe(false);
  });

  it('losing the commander loses the game', () => {
    let s = game([{ kind: 'heavytank', x: 6, y: 0, owner: 0 }]);
    s = { ...s, units: s.units.map((u) => (u.kind === 'commander' && u.owner === 1 ? { ...u, hp: 5 } : u)) };
    const tank = at(s, 6, 0);
    const co = at(s, 7, 0);
    const { state } = applyAction(s, { type: 'attack', unit: tank.id, targetUnit: co.id });
    expect(state.winner?.team).toBe(0);
  });

  it('never mutates its input', () => {
    const s = game([{ kind: 'rifles', x: 2, y: 2, owner: 0 }]);
    const before = JSON.stringify(s);
    applyAction(s, { type: 'endTurn' });
    applyAction(s, { type: 'move', unit: at(s, 2, 2).id, path: [{ x: 2, y: 2 }, { x: 2, y: 1 }] });
    expect(JSON.stringify(s)).toBe(before);
  });
});
