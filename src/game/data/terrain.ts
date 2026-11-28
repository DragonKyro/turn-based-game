import type { BuildingKind, MoveType, TerrainId, UnitClass } from '../types';

/** Movement cost per move type; undefined = impassable. */
export type MoveCosts = Partial<Record<MoveType, number>>;

export interface TerrainStats {
  id: TerrainId;
  name: string;
  /** Defence stars: each star cuts damage by 10% x (defender HP / 100). */
  stars: number;
  cost: MoveCosts;
  /** Units standing here are hidden from enemies unless an enemy is adjacent. */
  concealing: boolean;
  /** Bonus vision for foot / boot units standing here. */
  visionBonus: number;
  /** Level-file character. */
  char: string;
}

const LAND = { foot: 1, boot: 1, treads: 1, tires: 1, air: 1 } as const;

export const TERRAIN: Record<TerrainId, TerrainStats> = {
  plains:   { id: 'plains', name: 'Plains', stars: 1, cost: { foot: 1, boot: 1, treads: 1, tires: 2, air: 1 }, concealing: false, visionBonus: 0, char: '.' },
  forest:   { id: 'forest', name: 'Forest', stars: 2, cost: { foot: 1, boot: 1, treads: 2, tires: 3, air: 1 }, concealing: true, visionBonus: 0, char: 'f' },
  mountain: { id: 'mountain', name: 'Mountain', stars: 4, cost: { foot: 2, boot: 1, air: 1 }, concealing: false, visionBonus: 2, char: 'm' },
  road:     { id: 'road', name: 'Road', stars: 0, cost: { ...LAND }, concealing: false, visionBonus: 0, char: '=' },
  bridge:   { id: 'bridge', name: 'Bridge', stars: 0, cost: { ...LAND }, concealing: false, visionBonus: 0, char: '#' },
  river:    { id: 'river', name: 'River', stars: 0, cost: { foot: 2, boot: 1, air: 1 }, concealing: false, visionBonus: 0, char: 'r' },
  sea:      { id: 'sea', name: 'Sea', stars: 0, cost: { air: 1, sea: 1 }, concealing: false, visionBonus: 0, char: '~' },
  shoal:    { id: 'shoal', name: 'Shoal', stars: 0, cost: { ...LAND }, concealing: false, visionBonus: 0, char: 's' },
  reef:     { id: 'reef', name: 'Reef', stars: 1, cost: { air: 1, sea: 2 }, concealing: true, visionBonus: 0, char: 'x' },
};

export const TERRAIN_BY_CHAR: Record<string, TerrainId> = Object.fromEntries(
  Object.values(TERRAIN).map((t) => [t.char, t.id]),
);

export interface BuildingStats {
  kind: BuildingKind;
  name: string;
  stars: number;
  /** Funds per turn for the owner, as a multiple of settings.incomePerProperty. */
  income: number;
  produces: UnitClass | null;
  /** Units of this class standing on an owned building of this kind are repaired. */
  repairs: readonly UnitClass[];
  vision: number;
  /** Damage vs this building is scaled by 100 / armor (HQ is sturdier). */
  armor: number;
  /** Level-file character for the building grid. */
  char: string;
  blurb: string;
}

export const BUILDINGS: Record<BuildingKind, BuildingStats> = {
  hq:       { kind: 'hq', name: 'Headquarters', stars: 4, income: 1, produces: 'infantry', repairs: ['infantry', 'vehicle'], vision: 2, armor: 150, char: 'Q', blurb: 'Lose it and you lose. Produces infantry and pays 1x income.' },
  city:     { kind: 'city', name: 'City', stars: 3, income: 1, produces: null, repairs: ['infantry', 'vehicle'], vision: 1, armor: 100, char: 'C', blurb: 'Pays 1x income and repairs ground units.' },
  barracks: { kind: 'barracks', name: 'Barracks', stars: 3, income: 0.5, produces: 'infantry', repairs: ['infantry'], vision: 1, armor: 100, char: 'B', blurb: 'Trains infantry.' },
  factory:  { kind: 'factory', name: 'Factory', stars: 3, income: 0.5, produces: 'vehicle', repairs: ['infantry', 'vehicle'], vision: 1, armor: 100, char: 'V', blurb: 'Builds vehicles.' },
  airbase:  { kind: 'airbase', name: 'Airbase', stars: 3, income: 0.5, produces: 'air', repairs: ['air'], vision: 1, armor: 100, char: 'A', blurb: 'Builds and repairs aircraft.' },
  port:     { kind: 'port', name: 'Port', stars: 3, income: 0.5, produces: 'naval', repairs: ['naval'], vision: 1, armor: 100, char: 'P', blurb: 'Builds and repairs ships. Ships may dock on it.' },
  relay:    { kind: 'relay', name: 'Lattice Relay', stars: 3, income: 0, produces: null, repairs: [], vision: 3, armor: 100, char: 'T', blurb: 'A node of the old Lattice grid. Each one you hold gives all your units +10% attack.' },
};

export const BUILDING_BY_CHAR: Record<string, BuildingKind> = Object.fromEntries(
  Object.values(BUILDINGS).map((b) => [b.char, b.kind]),
);
