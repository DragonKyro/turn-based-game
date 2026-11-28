// UI state the React HUD reads. Written by the board controller (src/render/controller.ts);
// never updated per frame, only when the interaction changes.
import { create } from 'zustand';
import type { UnitCombat, Strike } from '@/game/combat';
import type { Coord, Seat } from '@/game/types';

export interface Forecast {
  attackerId: number;
  /** Unit target or building target. */
  defenderId?: number;
  buildingId?: number;
  attack: Strike;
  counter: Strike | null;
  /** Tile the attacker would fire from. */
  from: Coord;
}

export interface ActionMenu {
  unitId: number;
  /** Screen position (CSS px) to anchor the menu near. */
  sx: number;
  sy: number;
  canAttack: boolean;
}

export interface Banner {
  id: number;
  title: string;
  subtitle?: string;
  seat?: Seat;
}

interface BoardUi {
  hover: Coord | null;
  selectedUnit: number | null;
  /** Unit being inspected (enemy range view). */
  inspectUnit: number | null;
  forecast: Forecast | null;
  menu: ActionMenu | null;
  buildMenu: { buildingId: number; sx: number; sy: number } | null;
  banner: Banner | null;
  /** Shown between turns in hot-seat games with fog, so players don't peek. */
  passTo: Seat | null;
  /** Something animating (blocks the End Turn button). */
  busy: boolean;
  /** A battle scene / power cut-in covers the board (HUD hides). */
  inScene: boolean;
  toast: { id: number; text: string } | null;
  set: (patch: Partial<Omit<BoardUi, 'set'>>) => void;
}

export const useBoardUi = create<BoardUi>((set) => ({
  hover: null,
  selectedUnit: null,
  inspectUnit: null,
  forecast: null,
  menu: null,
  buildMenu: null,
  banner: null,
  passTo: null,
  busy: false,
  inScene: false,
  toast: null,
  set: (patch) => set(patch),
}));

let toastId = 1;
export function toast(text: string) {
  useBoardUi.getState().set({ toast: { id: toastId++, text } });
}

export function forecastFromCombat(c: UnitCombat, from: Coord): Forecast {
  return { attackerId: c.attackerId, defenderId: c.defenderId, attack: c.attack, counter: c.counter, from };
}
