// Validates every campaign mission's data: maps, units, seats, dialogue and triggers.
import { describe, expect, it } from 'vitest';
import { BUILDING_BY_CHAR, TERRAIN, TERRAIN_BY_CHAR } from '@/game/data/terrain';
import { UNITS } from '@/game/data/units';
import { COMMANDERS } from '@/game/data/commanders';
import type { LevelDef } from '@/game/level';
import type { BuildingKind, TerrainId, UnitKind } from '@/game/types';
import { CAMPAIGNS } from './campaigns';
import { CHARACTERS } from './characters';
import type { Mission, Scene } from './types';

interface Grid {
  terrain: TerrainId[][];
  buildings: ({ kind: BuildingKind; owner: number | null } | null)[][];
}

function parse(level: LevelDef): Grid {
  const terrain = level.terrain.map((row) => [...row].map((ch) => TERRAIN_BY_CHAR[ch]));
  const buildings = level.buildings.map((row) => {
    const out: ({ kind: BuildingKind; owner: number | null } | null)[] = [];
    for (let x = 0; x < row.length / 2; x++) {
      const k = row[x * 2];
      const o = row[x * 2 + 1];
      if (k === '.' || k === ' ') {
        out.push(null);
        continue;
      }
      out.push({ kind: BUILDING_BY_CHAR[k], owner: o === 'n' ? null : Number(o) });
    }
    return out;
  });
  return { terrain, buildings };
}

const inBounds = (l: LevelDef, x: number, y: number) => x >= 0 && y >= 0 && x < l.width && y < l.height;

/** Can a unit of `kind` stand on (x, y)? */
function canStand(g: Grid, kind: UnitKind, x: number, y: number): boolean {
  const moveType = UNITS[kind].moveType;
  const b = g.buildings[y][x];
  if (b) return moveType === 'sea' ? b.kind === 'port' : true;
  return TERRAIN[g.terrain[y][x]].cost[moveType] !== undefined;
}

function scenes(m: Mission): Scene[] {
  return [m.briefing, m.victoryScene, m.defeatScene ?? [], ...(m.triggers ?? []).map((t) => t.scene ?? [])];
}

const allMissions = CAMPAIGNS.flatMap((c) => c.missions.map((m) => ({ campaign: c.id, m })));

describe('campaign registry', () => {
  it('has unique campaign and mission ids', () => {
    const cids = CAMPAIGNS.map((c) => c.id);
    expect(new Set(cids).size).toBe(cids.length);
    const mids = allMissions.map(({ m }) => m.id);
    expect(new Set(mids).size).toBe(mids.length);
  });

  it('resolves protagonists and unlock requirements', () => {
    for (const c of CAMPAIGNS) {
      expect(CHARACTERS[c.protagonist], `${c.id} protagonist`).toBeDefined();
      for (const dep of c.unlockAfter ?? []) expect(cids()).toContain(dep);
      expect(c.missions.length + (c.plannedMissions?.length ?? 0), `${c.id} has no missions`).toBeGreaterThan(0);
    }
    function cids() {
      return CAMPAIGNS.map((c) => c.id);
    }
  });

  it('gives every character a portrait or a commander', () => {
    for (const [id, ch] of Object.entries(CHARACTERS)) {
      expect(ch.id).toBe(id);
      expect(Boolean(ch.portrait) || Boolean(ch.commander), `${id} needs a portrait or commander`).toBe(true);
      if (ch.commander) expect(COMMANDERS[ch.commander]).toBeDefined();
    }
  });
});

describe.each(allMissions.map(({ campaign, m }) => [`${campaign} / ${m.id}`, m] as const))('%s', (_name, m) => {
  const l = m.level;
  const g = parse(l);

  it('has well-formed grids', () => {
    expect(l.terrain.length).toBe(l.height);
    expect(l.buildings.length).toBe(l.height);
    l.terrain.forEach((row, y) => {
      expect(row.length, `terrain row ${y}`).toBe(l.width);
      for (const ch of row) expect(TERRAIN_BY_CHAR[ch], `terrain char '${ch}' row ${y}`).toBeDefined();
    });
    l.buildings.forEach((row, y) => {
      expect(row.length, `buildings row ${y}`).toBe(l.width * 2);
      for (let x = 0; x < l.width; x++) {
        const k = row[x * 2];
        const o = row[x * 2 + 1];
        if (k === '.' || k === ' ') continue;
        expect(BUILDING_BY_CHAR[k], `building char '${k}' at ${x},${y}`).toBeDefined();
        expect(/^[0-3n]$/.test(o), `owner char '${o}' at ${x},${y}`).toBe(true);
        if (o !== 'n') expect(Number(o), `owner seat at ${x},${y}`).toBeLessThan(l.seats.length);
      }
    });
  });

  it('places units legally', () => {
    const taken = new Set<string>();
    const commanders = new Map<number, number>();
    for (const u of l.units) {
      expect(UNITS[u.kind], `unit kind ${u.kind}`).toBeDefined();
      expect(inBounds(l, u.x, u.y), `${u.kind} at ${u.x},${u.y} in bounds`).toBe(true);
      expect(u.owner, `${u.kind} owner`).toBeLessThan(l.seats.length);
      expect(canStand(g, u.kind, u.x, u.y), `${u.kind} can stand on ${u.x},${u.y}`).toBe(true);
      const key = `${u.x},${u.y}`;
      expect(taken.has(key), `two units on ${key}`).toBe(false);
      taken.add(key);
      if (u.hp !== undefined) expect(u.hp >= 1 && u.hp <= 100).toBe(true);
      if (u.kind === 'commander') commanders.set(u.owner, (commanders.get(u.owner) ?? 0) + 1);
    }
    for (const [seat, n] of commanders) expect(n, `seat ${seat} commanders`).toBe(1);
  });

  it('gives every seat an HQ or a commander', () => {
    l.seats.forEach((_s, seat) => {
      const hasHq = g.buildings.some((row) => row.some((b) => b?.kind === 'hq' && b.owner === seat));
      const hasCo = l.units.some((u) => u.kind === 'commander' && u.owner === seat);
      expect(hasHq || hasCo, `seat ${seat}`).toBe(true);
    });
  });

  it('has consistent seats', () => {
    expect(m.seats.length).toBe(l.seats.length);
    expect(m.playerSeat).toBeGreaterThanOrEqual(0);
    expect(m.playerSeat).toBeLessThan(m.seats.length);
    m.seats.forEach((s, i) => {
      expect(s.faction, `seat ${i} faction matches level`).toBe(l.seats[i].faction);
      expect(COMMANDERS[s.commander].faction, `seat ${i} commander faction`).toBe(s.faction);
    });
    expect(m.objectives.length).toBeGreaterThan(0);
  });

  it('has valid victory conditions', () => {
    const conds = m.victory ?? l.victory ?? [];
    for (const v of conds) {
      if (v.type === 'capture') {
        expect(inBounds(l, v.x, v.y)).toBe(true);
        expect(g.buildings[v.y][v.x], `capture target at ${v.x},${v.y}`).not.toBeNull();
        expect(v.seat).toBeLessThan(m.seats.length);
      }
      if (v.type === 'survive') {
        expect(v.seat).toBeLessThan(m.seats.length);
        expect(v.turns).toBeGreaterThan(0);
      }
    }
  });

  it('only uses known speakers', () => {
    for (const scene of scenes(m)) {
      for (const line of scene) {
        if (line.who === 'narrator') continue;
        expect(CHARACTERS[line.who], `speaker '${line.who}'`).toBeDefined();
        expect(line.text.length).toBeGreaterThan(0);
      }
    }
    expect(m.briefing.length).toBeGreaterThan(0);
    expect(m.victoryScene.length).toBeGreaterThan(0);
  });

  it('has valid triggers', () => {
    const ids = new Set<string>();
    for (const t of m.triggers ?? []) {
      expect(ids.has(t.id), `duplicate trigger ${t.id}`).toBe(false);
      ids.add(t.id);
      const w = t.when;
      switch (w.type) {
        case 'turnStart':
          expect(w.turn).toBeGreaterThan(0);
          if (w.seat !== undefined) expect(w.seat).toBeLessThan(m.seats.length);
          break;
        case 'unitsLeft':
        case 'commanderHp':
          expect(w.seat).toBeLessThan(m.seats.length);
          break;
        case 'captured':
          expect(inBounds(l, w.x, w.y), `${t.id} coords`).toBe(true);
          expect(g.buildings[w.y][w.x], `${t.id}: no building at ${w.x},${w.y}`).not.toBeNull();
          if (w.by !== undefined) expect(w.by).toBeLessThan(m.seats.length);
          break;
        case 'unitInArea':
          expect(w.seat).toBeLessThan(m.seats.length);
          expect(inBounds(l, w.x1, w.y1) && inBounds(l, w.x2, w.y2), `${t.id} rect`).toBe(true);
          expect(w.x1 <= w.x2 && w.y1 <= w.y2, `${t.id} rect order`).toBe(true);
          break;
      }
      for (const r of t.reinforcements ?? []) {
        expect(r.owner).toBeLessThan(m.seats.length);
        for (const u of r.units) {
          expect(u.kind).not.toBe('commander');
          expect(inBounds(l, u.x, u.y), `${t.id}: ${u.kind} at ${u.x},${u.y}`).toBe(true);
          expect(canStand(g, u.kind, u.x, u.y), `${t.id}: ${u.kind} can stand on ${u.x},${u.y}`).toBe(true);
        }
      }
      for (const f of t.funds ?? []) {
        expect(f.seat).toBeLessThan(m.seats.length);
        expect(f.amount).toBeGreaterThan(0);
      }
    }
  });
});
