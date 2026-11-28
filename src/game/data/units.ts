// Unit stats live in code (typed, refactor-safe). Levels are the only data-driven surface.
import type { MoveType, UnitClass, UnitKind } from '../types';

export type CritRule =
  | 'flanking' // an allied unit is adjacent to the target
  | 'ambush' // attacking from forest or mountain
  | 'charge' // moved 4+ movement points this turn
  | 'openGround' // target stands on plains, road or shoal
  | 'breakthrough' // target at 50 HP or less
  | 'spotter' // an allied unit is adjacent to the target (indirect fire)
  | 'maxRange' // target at the unit's max range
  | 'escort' // an allied unit is adjacent to the attacker
  | 'isolated' // the target has no allies adjacent
  | 'ace' // attacker at full HP
  | 'onProperty' // target stands on a building
  | 'convoy' // another allied naval unit adjacent to the attacker
  | 'silentRunning' // no enemy unit was adjacent to the attacker before it struck
  | 'shoreBombard' // target is a land unit
  | 'command'; // attacker is adjacent to its own commander

export interface UnitStats {
  kind: UnitKind;
  name: string;
  short: string; // 2-4 letter label for compact UI
  unitClass: UnitClass;
  moveType: MoveType;
  cost: number;
  move: number;
  vision: number;
  range: readonly [min: number, max: number];
  /** Indirect units (min range > 1) cannot move and fire in the same turn and never counter. */
  indirect: boolean;
  crit: CritRule;
  /** Hidden from enemies unless an enemy unit is adjacent (submarine dive). */
  stealth: boolean;
  /** Can be produced (commander cannot). */
  buildable: boolean;
  blurb: string;
}

const U = (s: UnitStats) => s;

export const UNITS: Record<UnitKind, UnitStats> = {
  rifles: U({ kind: 'rifles', name: 'Rifles', short: 'RIF', unitClass: 'infantry', moveType: 'foot', cost: 1000, move: 3, vision: 2, range: [1, 1], indirect: false, crit: 'flanking', stealth: false, buildable: true, blurb: 'Cheap line infantry. Crits when an ally flanks the target.' }),
  rockets: U({ kind: 'rockets', name: 'Rocket Team', short: 'RKT', unitClass: 'infantry', moveType: 'boot', cost: 2500, move: 2, vision: 2, range: [1, 1], indirect: false, crit: 'ambush', stealth: false, buildable: true, blurb: 'Anti-armour infantry. Crits when firing from forest or mountain.' }),
  commander: U({ kind: 'commander', name: 'Commander', short: 'CO', unitClass: 'infantry', moveType: 'boot', cost: 0, move: 4, vision: 3, range: [1, 1], indirect: false, crit: 'ace', stealth: false, buildable: false, blurb: 'Your commander in the field. Allies beside them fight harder; lose them and you lose.' }),
  recon: U({ kind: 'recon', name: 'Recon', short: 'RCN', unitClass: 'vehicle', moveType: 'tires', cost: 3500, move: 8, vision: 5, range: [1, 1], indirect: false, crit: 'charge', stealth: false, buildable: true, blurb: 'Fast scout car with long sight. Crits after a long drive.' }),
  lighttank: U({ kind: 'lighttank', name: 'Light Tank', short: 'LTK', unitClass: 'vehicle', moveType: 'treads', cost: 6500, move: 6, vision: 3, range: [1, 1], indirect: false, crit: 'openGround', stealth: false, buildable: true, blurb: 'Versatile armour. Crits on targets caught in the open.' }),
  heavytank: U({ kind: 'heavytank', name: 'Heavy Tank', short: 'HTK', unitClass: 'vehicle', moveType: 'treads', cost: 15000, move: 5, vision: 2, range: [1, 1], indirect: false, crit: 'breakthrough', stealth: false, buildable: true, blurb: 'Main battle tank. Crits against weakened targets.' }),
  artillery: U({ kind: 'artillery', name: 'Artillery', short: 'ART', unitClass: 'vehicle', moveType: 'treads', cost: 6000, move: 5, vision: 1, range: [2, 3], indirect: true, crit: 'spotter', stealth: false, buildable: true, blurb: 'Self-propelled guns, range 2-3. Crits when an ally spots the target.' }),
  missiles: U({ kind: 'missiles', name: 'Missile Launcher', short: 'MSL', unitClass: 'vehicle', moveType: 'tires', cost: 14000, move: 4, vision: 1, range: [3, 5], indirect: true, crit: 'maxRange', stealth: false, buildable: true, blurb: 'Rocket artillery, range 3-5. Crits at maximum range.' }),
  antiair: U({ kind: 'antiair', name: 'Anti-Air', short: 'AA', unitClass: 'vehicle', moveType: 'treads', cost: 8000, move: 6, vision: 2, range: [1, 1], indirect: false, crit: 'escort', stealth: false, buildable: true, blurb: 'Flak tracks that shred aircraft and infantry. Crits with an escort beside it.' }),
  gunship: U({ kind: 'gunship', name: 'Gunship', short: 'GSP', unitClass: 'air', moveType: 'air', cost: 9000, move: 6, vision: 2, range: [1, 1], indirect: false, crit: 'isolated', stealth: false, buildable: true, blurb: 'Attack helicopter. Crits on isolated targets.' }),
  fighter: U({ kind: 'fighter', name: 'Fighter', short: 'FTR', unitClass: 'air', moveType: 'air', cost: 20000, move: 9, vision: 3, range: [1, 1], indirect: false, crit: 'ace', stealth: false, buildable: true, blurb: 'Air superiority jet; only hits aircraft. Crits at full health.' }),
  bomber: U({ kind: 'bomber', name: 'Bomber', short: 'BMB', unitClass: 'air', moveType: 'air', cost: 22000, move: 7, vision: 2, range: [1, 1], indirect: false, crit: 'onProperty', stealth: false, buildable: true, blurb: 'Heavy bomber; only hits ground and sea. Crits on targets in buildings.' }),
  gunboat: U({ kind: 'gunboat', name: 'Gunboat', short: 'GBT', unitClass: 'naval', moveType: 'sea', cost: 6000, move: 7, vision: 2, range: [1, 1], indirect: false, crit: 'openGround', stealth: false, buildable: true, blurb: 'Cheap patrol craft that can hit the shore. Crits on targets in the open.' }),
  destroyer: U({ kind: 'destroyer', name: 'Destroyer', short: 'DST', unitClass: 'naval', moveType: 'sea', cost: 16000, move: 6, vision: 3, range: [1, 1], indirect: false, crit: 'convoy', stealth: false, buildable: true, blurb: 'Escort ship that hunts subs and aircraft. Crits sailing in convoy.' }),
  submarine: U({ kind: 'submarine', name: 'Submarine', short: 'SUB', unitClass: 'naval', moveType: 'sea', cost: 18000, move: 5, vision: 4, range: [1, 1], indirect: false, crit: 'silentRunning', stealth: true, buildable: true, blurb: 'Hidden unless an enemy is adjacent. Crits when it strikes unseen.' }),
  battleship: U({ kind: 'battleship', name: 'Battleship', short: 'BSH', unitClass: 'naval', moveType: 'sea', cost: 25000, move: 5, vision: 2, range: [2, 6], indirect: true, crit: 'shoreBombard', stealth: false, buildable: true, blurb: 'Capital ship, range 2-6. Crits bombarding land targets.' }),
};

export const UNIT_KINDS = Object.keys(UNITS) as UnitKind[];

// Base damage (percent of a full-HP target) by a full-HP attacker with no modifiers.
// 0 / missing = cannot attack that target. Rows = attacker, columns = defender.
// "bld" is damage against buildings (capture by force).
type Row = Partial<Record<UnitKind | 'bld', number>>;

export const DAMAGE: Record<UnitKind, Row> = {
  rifles:     { rifles: 55, rockets: 45, commander: 30, recon: 14, lighttank: 6, heavytank: 1, artillery: 15, missiles: 26, antiair: 5, gunship: 8, bld: 30 },
  rockets:    { rifles: 65, rockets: 55, commander: 40, recon: 85, lighttank: 55, heavytank: 25, artillery: 70, missiles: 85, antiair: 65, gunship: 10, bld: 30 },
  commander:  { rifles: 75, rockets: 65, commander: 50, recon: 55, lighttank: 40, heavytank: 20, artillery: 60, missiles: 65, antiair: 45, gunship: 15, bld: 40 },
  recon:      { rifles: 70, rockets: 65, commander: 40, recon: 35, lighttank: 8, heavytank: 1, artillery: 45, missiles: 55, antiair: 5, gunship: 12, bld: 20 },
  lighttank:  { rifles: 75, rockets: 70, commander: 50, recon: 85, lighttank: 55, heavytank: 15, artillery: 70, missiles: 85, antiair: 65, gunship: 10, gunboat: 12, destroyer: 5, submarine: 1, battleship: 1, bld: 35 },
  heavytank:  { rifles: 95, rockets: 90, commander: 70, recon: 105, lighttank: 85, heavytank: 55, artillery: 105, missiles: 105, antiair: 105, gunship: 12, gunboat: 35, destroyer: 30, submarine: 25, battleship: 20, bld: 45 },
  artillery:  { rifles: 90, rockets: 85, commander: 60, recon: 80, lighttank: 70, heavytank: 45, artillery: 75, missiles: 80, antiair: 75, gunboat: 55, destroyer: 50, submarine: 60, battleship: 40, bld: 40 },
  missiles:   { rifles: 95, rockets: 90, commander: 70, recon: 90, lighttank: 80, heavytank: 55, artillery: 80, missiles: 85, antiair: 85, gunboat: 85, destroyer: 60, submarine: 85, battleship: 55, bld: 50 },
  antiair:    { rifles: 105, rockets: 105, commander: 70, recon: 60, lighttank: 25, heavytank: 10, artillery: 50, missiles: 55, antiair: 45, gunship: 105, fighter: 65, bomber: 75, bld: 15 },
  gunship:    { rifles: 75, rockets: 75, commander: 50, recon: 55, lighttank: 55, heavytank: 25, artillery: 65, missiles: 65, antiair: 25, gunship: 65, gunboat: 55, destroyer: 25, submarine: 25, battleship: 25, bld: 30 },
  fighter:    { gunship: 100, fighter: 55, bomber: 100 },
  bomber:     { rifles: 110, rockets: 110, commander: 80, recon: 105, lighttank: 105, heavytank: 95, artillery: 105, missiles: 105, antiair: 95, gunboat: 95, destroyer: 85, submarine: 95, battleship: 75, bld: 60 },
  gunboat:    { rifles: 45, rockets: 40, commander: 25, recon: 30, lighttank: 20, heavytank: 8, artillery: 30, missiles: 30, antiair: 20, gunship: 30, gunboat: 55, destroyer: 25, submarine: 30, battleship: 10, bld: 20 },
  destroyer:  { gunship: 115, fighter: 55, bomber: 65, gunboat: 85, destroyer: 45, submarine: 90, battleship: 30, bld: 10 },
  submarine:  { gunboat: 95, destroyer: 25, submarine: 55, battleship: 65 },
  battleship: { rifles: 95, rockets: 90, commander: 70, recon: 90, lighttank: 85, heavytank: 55, artillery: 80, missiles: 85, antiair: 85, gunboat: 95, destroyer: 85, submarine: 80, battleship: 50, bld: 45 },
};

export function baseDamage(attacker: UnitKind, target: UnitKind | 'bld'): number {
  return DAMAGE[attacker][target] ?? 0;
}
