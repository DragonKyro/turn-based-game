// A game session = the level + setup it was created from, the action log, and who plays
// which seat on this device. The GameState is derived: createGame(level, setup) + the log.
import type { Action } from '@/game/actions';
import type { GameSetup } from '@/game/create';
import type { LevelDef } from '@/game/level';
import type { GameState, Seat } from '@/game/types';

export type SessionKind = 'skirmish' | 'campaign' | 'online';

export interface Session {
  kind: SessionKind;
  level: LevelDef;
  setup: GameSetup;
  /** Seats a human on THIS device controls. */
  localSeats: Seat[];
  campaign?: { campaignId: string; missionId: string };
  online?: { room: string };
}

export interface SavedGame {
  v: 1;
  savedAt: number;
  session: Session;
  state: GameState;
  /** Campaign trigger ids that already fired. */
  firedTriggers?: string[];
}

const SAVE_KEY = 'gridfall.save.';

export function saveGame(slot: string, data: SavedGame) {
  try {
    localStorage.setItem(SAVE_KEY + slot, JSON.stringify(data));
  } catch {
    // quota exceeded: ignore (saves are best-effort)
  }
}

export function loadGame(slot: string): SavedGame | null {
  try {
    const raw = localStorage.getItem(SAVE_KEY + slot);
    if (!raw) return null;
    const g = JSON.parse(raw) as SavedGame;
    return g.v === 1 ? g : null;
  } catch {
    return null;
  }
}

export function deleteSave(slot: string) {
  localStorage.removeItem(SAVE_KEY + slot);
}

/** Which seat's eyes the board is drawn through (fog). */
export function viewSeatFor(session: Session, state: GameState): Seat {
  // Only human seats count: an online host also "owns" the AI seats it runs.
  const humans = session.localSeats.filter((seat) => !state.players[seat].ai);
  if (humans.includes(state.current)) return state.current;
  if (humans.length) {
    // The last human who played before the current (AI / remote) seat.
    for (let i = 1; i <= state.players.length; i++) {
      const seat = (state.current - i + state.players.length) % state.players.length;
      if (humans.includes(seat)) return seat;
    }
  }
  return state.current;
}

export type ActionSource = 'local' | 'ai' | 'remote' | 'script';

export interface Playback {
  id: number;
  before: GameState;
  after: GameState;
  events: import('@/game/actions').GameEvent[];
  action: Action;
  source: ActionSource;
}
