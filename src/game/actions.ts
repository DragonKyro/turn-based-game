// Reified player actions: the UI, the AI, the network log and tests all speak these.
import type { CombatResult } from './combat';
import type { Coord, Seat, UnitKind } from './types';

export type Action =
  /** Move along `path` (path[0] = current tile). A one-tile path = stay put. */
  | { type: 'move'; unit: number; path: Coord[] }
  /** Attack a unit or a building from the unit's current tile. */
  | { type: 'attack'; unit: number; targetUnit?: number; targetBuilding?: number }
  /** End this unit's action for the turn. */
  | { type: 'wait'; unit: number }
  /** Produce a unit on an owned, empty production building. */
  | { type: 'build'; building: number; kind: UnitKind }
  /** Activate the current player's Command Power. */
  | { type: 'power' }
  | { type: 'endTurn' }
  /** A seat concedes (allowed at any time, for its own seat). */
  | { type: 'resign'; seat: Seat }
  // --- script actions (campaign mission runner only; never sent by players) ---
  | { type: 'spawn'; owner: Seat; units: { kind: UnitKind; x: number; y: number; hp?: number }[] }
  | { type: 'grantFunds'; seat: Seat; amount: number };

export type GameEvent =
  | { type: 'move'; unit: number; path: Coord[] }
  | { type: 'ambush'; unit: number; by: number; at: Coord }
  | { type: 'wait'; unit: number }
  | { type: 'combat'; result: CombatResult }
  | { type: 'destroyed'; unit: number; kind: UnitKind; owner: Seat; at: Coord }
  | { type: 'captured'; building: number; from: Seat | null; to: Seat }
  | { type: 'built'; unit: number; kind: UnitKind; at: Coord; cost: number }
  | { type: 'power'; seat: Seat }
  | { type: 'powerEffect'; seat: Seat; healed: { unit: number; amount: number }[]; damaged: { unit: number; amount: number }[]; funds: number }
  | { type: 'turnStart'; seat: Seat; turn: number; income: number; repairs: { unit: number; amount: number; cost: number }[] }
  | { type: 'spawned'; units: number[] }
  | { type: 'funds'; seat: Seat; amount: number }
  | { type: 'defeated'; seat: Seat; reason: string }
  | { type: 'victory'; team: number; reason: string };

export class IllegalAction extends Error {}
