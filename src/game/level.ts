// Level files: the only data-driven surface. A level is a JSON-compatible object (levels
// live as .json under src/levels/ and are imported statically).
//
// Grid format (both grids are written TOP ROW FIRST, one string per row, y grows down):
//   terrain:   one char per tile, from TERRAIN[*].char
//                .  plains     f  forest     m  mountain    =  road     #  bridge
//                r  river      ~  sea        s  shoal       x  reef
//   buildings: same size, '.' (or space) = none, else BUILDINGS[*].char followed by owner:
//                each tile is TWO chars: kind char + owner char.
//                kind:  Q hq  C city  B barracks  V factory  A airbase  P port  T relay
//                owner: 0-3 = seat, n = neutral.   ".." = no building.
//              The terrain under a building is ignored by the rules (draw it as plains / shore).
//   units: explicit list (kind, x, y, owner seat, optional hp).
//
// Every seat gets a commander unit: either listed in `units` with kind 'commander', or
// auto-placed next to that seat's HQ by createGame.
import type { Biome, FactionId, UnitKind, VictoryCondition } from './types';

export interface LevelUnit {
  kind: UnitKind;
  x: number;
  y: number;
  owner: number;
  hp?: number;
}

export interface LevelSeat {
  /** Suggested faction (skirmish lets players change it; campaigns use it). */
  faction: FactionId;
  team?: number;
  funds?: number;
}

export interface LevelDef {
  id: string;
  name: string;
  /** One-line flavour shown in the map picker. */
  blurb?: string;
  biome: Biome;
  width: number;
  height: number;
  terrain: string[];
  buildings: string[];
  units: LevelUnit[];
  seats: LevelSeat[];
  startFunds?: number;
  fog?: boolean;
  victory?: VictoryCondition[];
  turnLimit?: number;
}
