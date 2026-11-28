// Core engine types. Everything under src/game/ is PURE TypeScript: no DOM, no
// canvas, no React, no network, no Math.random / Date.now. GameState is plain
// JSON-serialisable data so it can be cloned, saved, sent and replayed.

/** Grid coordinate. Origin is the TOP-LEFT tile, x grows right, y grows DOWN (matches canvas). */
export interface Coord {
  readonly x: number;
  readonly y: number;
}

export type Seat = number; // index into GameState.players

export type UnitKind =
  | 'rifles'
  | 'rockets'
  | 'commander'
  | 'recon'
  | 'lighttank'
  | 'heavytank'
  | 'artillery'
  | 'missiles'
  | 'antiair'
  | 'gunship'
  | 'fighter'
  | 'bomber'
  | 'gunboat'
  | 'destroyer'
  | 'submarine'
  | 'battleship';

/** Which production building makes it (and which property heals it). */
export type UnitClass = 'infantry' | 'vehicle' | 'air' | 'naval';

/** Movement profile: decides terrain costs. */
export type MoveType = 'foot' | 'boot' | 'treads' | 'tires' | 'air' | 'sea';

export type TerrainId =
  | 'plains'
  | 'forest'
  | 'mountain'
  | 'road'
  | 'bridge'
  | 'river'
  | 'sea'
  | 'shoal'
  | 'reef';

export type BuildingKind = 'hq' | 'city' | 'barracks' | 'factory' | 'airbase' | 'port' | 'relay';

export type FactionId =
  | 'vardan'
  | 'isenmark'
  | 'verdance'
  | 'sahrim'
  | 'corsa'
  | 'halcyon'
  | 'ashfall'
  | 'kestrel';

export type CommanderId =
  | 'calloway'
  | 'vehl'
  | 'thale'
  | 'okal'
  | 'vasco'
  | 'sarn'
  | 'kastrin'
  | 'hask';

/** Visual biome of a map. Purely cosmetic (art palette); never affects rules. */
export type Biome = 'temperate' | 'snow' | 'desert' | 'ash' | 'tropical';

export interface Unit {
  id: number;
  kind: UnitKind;
  owner: Seat;
  x: number;
  y: number;
  /** 1..100. Shown to players as ceil(hp / 10). */
  hp: number;
  moved: boolean;
  acted: boolean;
  /** Movement points spent this turn (Recon's crit reads it). */
  stepsThisTurn: number;
}

export interface Building {
  id: number;
  kind: BuildingKind;
  owner: Seat | null; // null = neutral
  x: number;
  y: number;
  /** 0..100. Attacking to 0 flips ownership (capture by force). */
  hp: number;
  /** Produced a unit this turn (also set the turn it was captured). */
  produced: boolean;
}

export interface Player {
  seat: Seat;
  name: string;
  faction: FactionId;
  commander: CommanderId;
  /** Seats on the same team are allies. Default: team = seat. */
  team: number;
  funds: number;
  /** Command Power meter, in charge points (see commanders.ts). */
  charge: number;
  /** True from activation until the start of this player's next turn. */
  powerActive: boolean;
  /** How many times this player has used their power (raises the cost). */
  powerUses: number;
  defeated: boolean;
  /** Controlled by the local AI (the host runs it in online games). */
  ai: boolean;
  /** Owned an HQ at the start (the 'hq' victory condition only applies to such seats). */
  hadHq: boolean;
}

export type VictoryCondition =
  | { type: 'hq' } // lose when you no longer own an HQ (if the map had one for you)
  | { type: 'rout' } // lose when you have no units left (checked after your first turn)
  | { type: 'commander' } // lose when your commander unit is destroyed
  | { type: 'survive'; seat: Seat; turns: number } // `seat` wins after surviving N full rounds
  | { type: 'capture'; seat: Seat; x: number; y: number }; // `seat` wins by owning that building

export interface GameSettings {
  fog: boolean;
  /** Funds per income property per turn (1000 default). */
  incomePerProperty: number;
  victory: VictoryCondition[];
  /** Turn limit (rounds); 0 = none. At the limit, most properties wins. */
  turnLimit: number;
}

export interface GameState {
  v: 1;
  mapId: string;
  mapName: string;
  biome: Biome;
  width: number;
  height: number;
  /** Row-major, index = y * width + x. */
  terrain: TerrainId[];
  units: Unit[];
  buildings: Building[];
  players: Player[];
  current: Seat;
  /** Round counter, starts at 1, increments when play wraps to seat 0. */
  turn: number;
  nextId: number;
  settings: GameSettings;
  winner: { team: number; reason: string } | null;
}

/** Stat modifiers, in percent points for atk/def (10 = +10%). */
export interface StatMods {
  atk?: number;
  def?: number;
  move?: number;
  vision?: number;
  rangeMax?: number;
  /** Extra terrain stars for the defender's tile. */
  stars?: number;
}
