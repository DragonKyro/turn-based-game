// Level + setup -> initial GameState. Deterministic: the same inputs give the same state on
// every device (online games only exchange these inputs, never the state).
import { BUILDING_BY_CHAR, TERRAIN_BY_CHAR } from './data/terrain';
import { defaultCommander } from './data/commanders';
import { UNITS } from './data/units';
import { idx, inBounds, stepCost, unitAt } from './board';
import { beginTurn } from './rules';
import type { LevelDef } from './level';
import type { Building, CommanderId, FactionId, GameState, Player, Unit, VictoryCondition } from './types';

export interface SeatSetup {
  name: string;
  faction: FactionId;
  commander?: CommanderId;
  team?: number;
  ai: boolean;
}

export interface GameSetup {
  seats: SeatSetup[];
  fog?: boolean;
  startFunds?: number;
  incomePerProperty?: number;
  victory?: VictoryCondition[];
  turnLimit?: number;
}

export const DEFAULT_VICTORY: VictoryCondition[] = [{ type: 'hq' }, { type: 'commander' }, { type: 'rout' }];

export function parseLevel(level: LevelDef): { terrain: GameState['terrain']; buildings: Building[] } {
  if (level.terrain.length !== level.height) throw new Error(`${level.id}: terrain has ${level.terrain.length} rows, expected ${level.height}`);
  if (level.buildings.length !== level.height) throw new Error(`${level.id}: buildings has ${level.buildings.length} rows, expected ${level.height}`);
  const terrain: GameState['terrain'] = [];
  for (let y = 0; y < level.height; y++) {
    const row = level.terrain[y];
    if (row.length !== level.width) throw new Error(`${level.id}: terrain row ${y} has ${row.length} chars, expected ${level.width}`);
    for (const ch of row) {
      const t = TERRAIN_BY_CHAR[ch];
      if (!t) throw new Error(`${level.id}: unknown terrain char '${ch}' in row ${y}`);
      terrain.push(t);
    }
  }
  const buildings: Building[] = [];
  let id = 1;
  for (let y = 0; y < level.height; y++) {
    const row = level.buildings[y];
    if (row.length !== level.width * 2) throw new Error(`${level.id}: buildings row ${y} has ${row.length} chars, expected ${level.width * 2}`);
    for (let x = 0; x < level.width; x++) {
      const k = row[x * 2];
      const o = row[x * 2 + 1];
      if (k === '.' || k === ' ') continue;
      const kind = BUILDING_BY_CHAR[k];
      if (!kind) throw new Error(`${level.id}: unknown building char '${k}' at ${x},${y}`);
      const owner = o === 'n' ? null : Number(o);
      if (owner !== null && !(owner >= 0 && owner < level.seats.length)) throw new Error(`${level.id}: bad owner '${o}' at ${x},${y}`);
      buildings.push({ id: id++, kind, owner, x, y, hp: 100, produced: false });
    }
  }
  return { terrain, buildings };
}

export function createGame(level: LevelDef, setup: GameSetup): GameState {
  if (setup.seats.length !== level.seats.length) throw new Error(`${level.id} needs ${level.seats.length} seats`);
  const { terrain, buildings } = parseLevel(level);
  const players: Player[] = setup.seats.map((seat, i) => ({
    seat: i,
    name: seat.name,
    faction: seat.faction,
    commander: seat.commander ?? defaultCommander(seat.faction),
    team: seat.team ?? level.seats[i].team ?? i,
    funds: level.seats[i].funds ?? setup.startFunds ?? level.startFunds ?? 0,
    charge: 0,
    powerActive: false,
    powerUses: 0,
    defeated: false,
    ai: seat.ai,
    hadHq: buildings.some((b) => b.kind === 'hq' && b.owner === i),
  }));
  const s: GameState = {
    v: 1,
    mapId: level.id,
    mapName: level.name,
    biome: level.biome,
    width: level.width,
    height: level.height,
    terrain,
    units: [],
    buildings,
    players,
    current: 0,
    turn: 1,
    nextId: 1000,
    settings: {
      fog: setup.fog ?? level.fog ?? false,
      incomePerProperty: setup.incomePerProperty ?? 1000,
      victory: setup.victory ?? level.victory ?? DEFAULT_VICTORY,
      turnLimit: setup.turnLimit ?? level.turnLimit ?? 0,
    },
    winner: null,
  };
  for (const lu of level.units) {
    if (!inBounds(s, lu.x, lu.y)) throw new Error(`${level.id}: unit off map at ${lu.x},${lu.y}`);
    if (unitAt(s, lu.x, lu.y)) throw new Error(`${level.id}: two units at ${lu.x},${lu.y}`);
    s.units.push(newUnit(s, lu.kind, lu.owner, lu.x, lu.y, lu.hp ?? 100));
  }
  // Every seat fields a commander: auto-place one at the HQ if the level didn't.
  for (const p of players) {
    if (s.units.some((u) => u.owner === p.seat && u.kind === 'commander')) continue;
    const spot = commanderSpot(s, p.seat);
    if (spot) s.units.push(newUnit(s, 'commander', p.seat, spot.x, spot.y, 100));
  }
  beginTurn(s, []);
  return s;
}

export function newUnit(s: GameState, kind: Unit['kind'], owner: number, x: number, y: number, hp: number): Unit {
  return { id: s.nextId++, kind, owner, x, y, hp, moved: false, acted: false, stepsThisTurn: 0 };
}

/** HQ tile if free, else the nearest tile a commander can stand on (BFS from the HQ / first property / first unit). */
function commanderSpot(s: GameState, seat: number): { x: number; y: number } | null {
  const origin =
    s.buildings.find((b) => b.owner === seat && b.kind === 'hq') ??
    s.buildings.find((b) => b.owner === seat) ??
    s.units.find((u) => u.owner === seat);
  if (!origin) return null;
  const seen = new Set<number>([idx(s, origin.x, origin.y)]);
  const queue = [{ x: origin.x, y: origin.y }];
  while (queue.length) {
    const c = queue.shift()!;
    const standable = stepCost(s, UNITS.commander.moveType, c.x, c.y, seat) !== undefined;
    if (standable && !unitAt(s, c.x, c.y)) return c;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const n = { x: c.x + dx, y: c.y + dy };
      if (!inBounds(s, n.x, n.y) || seen.has(idx(s, n.x, n.y))) continue;
      seen.add(idx(s, n.x, n.y));
      queue.push(n);
    }
  }
  return null;
}
