// Commanders: one field unit per player (kind 'commander') plus a passive and a charged
// Command Power. Mechanics are pure functions of (state, unit) so the engine, the damage
// preview and the AI all read the same numbers.
import type { CommanderId, FactionId, GameState, StatMods, Unit } from '../types';
import { UNITS } from './units';

export type PowerEffect =
  | { kind: 'heal'; amount: number } // all own units +amount HP
  | { kind: 'damageEnemies'; amount: number; minHp: number; onlyOnTerrain?: ('sea' | 'shoal' | 'reef')[] } // all enemy units
  | { kind: 'funds'; incomeTurns: number } // gain N turns of income
  | { kind: 'refreshMove' }; // (unused hook; reserved)

export interface CommanderDef {
  id: CommanderId;
  name: string;
  title: string;
  faction: FactionId;
  /** Age + a few words of personality, for menus, the story bible and portrait art. */
  bio: string;
  quote: string;
  passive: { name: string; text: string };
  power: { name: string; text: string; cost: number; quote: string };
  /** Always-on modifiers for this commander's units. */
  passiveMods: (u: Unit, s: GameState) => StatMods;
  /** Extra modifiers while the power is active. */
  powerMods: (u: Unit, s: GameState) => StatMods;
  /** Instant effects on activation. */
  onActivate: PowerEffect[];
  /** Special rule flags read by the engine. */
  flags?: {
    indirectMoveAndFire?: boolean; // while power active
    revealMap?: boolean; // while power active
    ignoreTerrain?: boolean; // while power active: targets get no terrain stars
    buildingDamageMult?: number; // while power active
    incomeBonusPct?: number; // passive
  };
}

/** Charge needed per "bar" of the meter. Damage worth N funds gives N charge (defender) or N/2 (attacker). */
export const CHARGE_PER_BAR = 9000;
/** Each use raises the next cost by this fraction of the base. */
export const POWER_COST_GROWTH = 0.2;

const cls = (u: Unit) => UNITS[u.kind].unitClass;
const isVehicle = (u: Unit) => cls(u) === 'vehicle';
const isIndirect = (u: Unit) => UNITS[u.kind].indirect;
const isNaval = (u: Unit) => cls(u) === 'naval';
const isAir = (u: Unit) => cls(u) === 'air';
const isInf = (u: Unit) => cls(u) === 'infantry';
const terrainAt = (s: GameState, u: Unit) => s.terrain[u.y * s.width + u.x];
const none = (): StatMods => ({});

export const COMMANDERS: Record<CommanderId, CommanderDef> = {
  calloway: {
    id: 'calloway',
    name: 'Rhea Calloway',
    title: 'Major, 3rd Vardani Armoured',
    faction: 'vardan',
    bio: '31. Earnest, brave, by-the-book until the book stops making sense. Lost her younger brother Tomas in the Gridfall. Believes in the Republic more than the Republic believes in itself.',
    quote: 'Engines hot. We move together or not at all.',
    passive: { name: 'Steel Doctrine', text: 'Vehicles +10% attack.' },
    power: { name: 'Full Throttle', text: 'Vehicles +2 movement and +20% attack.', cost: 3, quote: 'Full throttle! Nobody stops till we\'re through!' },
    passiveMods: (u) => (isVehicle(u) ? { atk: 10 } : {}),
    powerMods: (u) => (isVehicle(u) ? { atk: 20, move: 2 } : {}),
    onActivate: [],
  },
  vehl: {
    id: 'vehl',
    name: 'Oskar Vehl',
    title: 'Marshal of the Isenmark Compact',
    faction: 'isenmark',
    bio: '61. Stern, honourable, tired. Helped draft the Meridian Accord and its sealed military annex. Carries a secret about the Lattice that he has told no one, not even his own Council.',
    quote: 'Patience wins winters. Hold.',
    passive: { name: 'Bulwark', text: 'All units +10% defence.' },
    power: { name: 'Winter Line', text: 'All units +30% defence and repair 2 HP.', cost: 3, quote: 'Dig in. Let them break themselves on us.' },
    passiveMods: () => ({ def: 10 }),
    powerMods: () => ({ def: 30 }),
    onActivate: [{ kind: 'heal', amount: 20 }],
  },
  thale: {
    id: 'thale',
    name: 'Juniper "Juno" Thale',
    title: 'Warden of the Verdant Rangers',
    faction: 'verdance',
    bio: '27. Former park ranger turned resistance leader. Cheerful, stubborn, terrible at chain of command, brilliant in the woods. Would rather be planting trees.',
    quote: 'You want my forest? Come and get lost in it.',
    passive: { name: 'Deep Roots', text: 'Infantry +15% attack. Units in forest get +1 defence star.' },
    power: { name: 'Overgrowth', text: 'Every tile counts as forest cover (+2 stars) for your units; infantry +1 movement.', cost: 3, quote: 'Everybody down. Let the woods do the work.' },
    passiveMods: (u, s) => ({ atk: isInf(u) ? 15 : 0, stars: terrainAt(s, u) === 'forest' ? 1 : 0 }),
    powerMods: (u) => ({ stars: 2, move: isInf(u) ? 1 : 0 }),
    onActivate: [],
  },
  okal: {
    id: 'okal',
    name: 'Seraphine Okal',
    title: 'Chair of the Sahrim Consortium',
    faction: 'sahrim',
    bio: '44. Elegant, witty, ruthlessly pragmatic. Treats every battle as a negotiation she intends to win. Loyal only to the bottom line, until she realises the bottom line is people.',
    quote: 'Everyone has a price. Yours just went up.',
    passive: { name: 'Dividends', text: '+15% income. Air units +10% attack.' },
    power: { name: 'Hostile Takeover', text: 'Attacks on buildings deal double damage; collect one turn of income now.', cost: 3, quote: 'Sign here. And here. And... there. Thank you.' },
    passiveMods: (u) => (isAir(u) ? { atk: 10 } : {}),
    powerMods: none,
    onActivate: [{ kind: 'funds', incomeTurns: 1 }],
    flags: { incomeBonusPct: 15, buildingDamageMult: 2 },
  },
  vasco: {
    id: 'vasco',
    name: 'Teodor "Teo" Vasco',
    title: 'Commodore of the Tidewater League',
    faction: 'corsa',
    bio: '52. Booming laugh, superstitious, loves his crews like family. Smuggler turned admiral. Keeps a lucky coin he swears came from the bottom of the Inner Sea.',
    quote: 'Wind\'s with us, lads. It always is, if you ask nicely.',
    passive: { name: 'Sea Legs', text: 'Naval units +1 movement and +10% attack.' },
    power: { name: 'Riptide', text: 'Naval units +2 movement and +25% attack. Enemy units at sea take 1 HP damage.', cost: 3, quote: 'Here comes the tide. Hold onto something!' },
    passiveMods: (u) => (isNaval(u) ? { move: 1, atk: 10 } : {}),
    powerMods: (u) => (isNaval(u) ? { move: 2, atk: 25 } : {}),
    onActivate: [{ kind: 'damageEnemies', amount: 10, minHp: 1, onlyOnTerrain: ['sea', 'shoal', 'reef'] }],
  },
  sarn: {
    id: 'sarn',
    name: 'Lio Sarn',
    title: 'Director of Systems, Halcyon',
    faction: 'halcyon',
    bio: '38. Soft-spoken, unsettlingly calm, brilliant. Sees war as an optimisation problem and people as variables, but he was the engineer on shift the night the Lattice failed, and it haunts him.',
    quote: 'I have modelled this. You lose in nine moves.',
    passive: { name: 'Telemetry', text: 'All units +1 vision. Indirect units +10% attack.' },
    power: { name: 'Overwatch', text: 'Fog lifts for you. Your attacks ignore terrain defence.', cost: 3, quote: 'Total awareness. There is nowhere left to hide.' },
    passiveMods: (u) => ({ vision: 1, atk: isIndirect(u) ? 10 : 0 }),
    powerMods: () => ({ atk: 5 }),
    onActivate: [],
    flags: { revealMap: true, ignoreTerrain: true },
  },
  kastrin: {
    id: 'kastrin',
    name: 'Ivo Kastrin',
    title: '"The Lamplighter", Voice of the Collective',
    faction: 'ashfall',
    bio: '46. Former Lattice line-worker who walked out of the Blackout Zone carrying three children. Charismatic, warm, furious. Has started believing his own legend, and his followers would follow him into fire.',
    quote: 'You turned out our lights. We learned to see in the dark.',
    passive: { name: 'Nothing to Lose', text: 'Units at 50 HP or less get +25% attack.' },
    power: { name: 'Lights Out', text: 'All enemy units take 2 HP damage (cannot destroy).', cost: 5, quote: 'Lights out, everyone. Let\'s see how you fight blind.' },
    passiveMods: (u) => (u.hp <= 50 ? { atk: 25 } : {}),
    powerMods: () => ({ atk: 10 }),
    onActivate: [{ kind: 'damageEnemies', amount: 20, minHp: 1 }],
  },
  hask: {
    id: 'hask',
    name: 'Petra Hask',
    title: 'Colonel, Kestrel Contract Artillery',
    faction: 'kestrel',
    bio: '49. Laconic, precise, dry as mountain air. Has never broken a contract. Keeps a ledger of every shell she has fired and every life it cost.',
    quote: 'Coordinates confirmed. Invoice to follow.',
    passive: { name: 'High Ground', text: 'Indirect units +15% attack. Units on mountains +15% attack.' },
    power: { name: 'Fire for Effect', text: 'Indirect units may move and fire this turn, with +1 range.', cost: 4, quote: 'All batteries. Fire for effect.' },
    passiveMods: (u, s) => ({ atk: (isIndirect(u) ? 15 : 0) + (terrainAt(s, u) === 'mountain' ? 15 : 0) }),
    powerMods: (u) => (isIndirect(u) ? { rangeMax: 1, atk: 5 } : {}),
    onActivate: [],
    flags: { indirectMoveAndFire: true },
  },
};

export const COMMANDER_IDS = Object.keys(COMMANDERS) as CommanderId[];

export function defaultCommander(faction: FactionId): CommanderId {
  const c = (Object.values(COMMANDERS) as CommanderDef[]).find((d) => d.faction === faction);
  if (!c) throw new Error(`No commander for faction ${faction}`);
  return c.id;
}
