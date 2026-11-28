// Board queries: coordinates, occupancy, terrain, teams. Pure reads over GameState.
import { BUILDINGS, TERRAIN } from './data/terrain';
import { UNITS } from './data/units';
import type { Building, Coord, GameState, MoveType, Seat, TerrainId, Unit } from './types';

export const DIRS: readonly Coord[] = [
  { x: 0, y: -1 },
  { x: 1, y: 0 },
  { x: 0, y: 1 },
  { x: -1, y: 0 },
];

export const idx = (s: GameState, x: number, y: number) => y * s.width + x;
export const inBounds = (s: GameState, x: number, y: number) => x >= 0 && y >= 0 && x < s.width && y < s.height;
export const manhattan = (a: Coord, b: Coord) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
export const sameCoord = (a: Coord, b: Coord) => a.x === b.x && a.y === b.y;

export function terrainAt(s: GameState, x: number, y: number): TerrainId {
  return s.terrain[idx(s, x, y)];
}

export function unitAt(s: GameState, x: number, y: number): Unit | undefined {
  return s.units.find((u) => u.x === x && u.y === y);
}

export function buildingAt(s: GameState, x: number, y: number): Building | undefined {
  return s.buildings.find((b) => b.x === x && b.y === y);
}

export function unitById(s: GameState, id: number): Unit | undefined {
  return s.units.find((u) => u.id === id);
}

export function buildingById(s: GameState, id: number): Building | undefined {
  return s.buildings.find((b) => b.id === id);
}

export function teamOf(s: GameState, seat: Seat | null): number | null {
  return seat === null ? null : s.players[seat].team;
}

/** Same team (a seat is always allied with itself). Neutral (null) is nobody's ally. */
export function allied(s: GameState, a: Seat | null, b: Seat | null): boolean {
  if (a === null || b === null) return false;
  return s.players[a].team === s.players[b].team;
}

export function commanderOf(s: GameState, seat: Seat): Unit | undefined {
  return s.units.find((u) => u.owner === seat && u.kind === 'commander');
}

/** Movement cost for a move type entering (x, y), as seen by `seat`; undefined = impassable. */
export function stepCost(s: GameState, moveType: MoveType, x: number, y: number, seat: Seat): number | undefined {
  const b = buildingAt(s, x, y);
  if (b) {
    if (!allied(s, b.owner, seat)) return undefined; // enemy / neutral buildings must be attacked
    if (moveType === 'sea') return b.kind === 'port' ? 1 : undefined;
    return 1;
  }
  return TERRAIN[terrainAt(s, x, y)].cost[moveType];
}

/** Defence stars of the tile a unit stands on (air units get none). */
export function tileStars(s: GameState, u: Unit): number {
  if (UNITS[u.kind].moveType === 'air') return 0;
  const b = buildingAt(s, u.x, u.y);
  if (b) return BUILDINGS[b.kind].stars;
  return TERRAIN[terrainAt(s, u.x, u.y)].stars;
}

export function displayHp(hp: number): number {
  return Math.max(0, Math.ceil(hp / 10));
}

export function livingSeats(s: GameState): Seat[] {
  return s.players.filter((p) => !p.defeated).map((p) => p.seat);
}
