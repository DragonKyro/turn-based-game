// The live game: session + authoritative state + the playback queue the renderer animates.
// React components read small slices; the renderer pulls playback items imperatively.
import { create } from 'zustand';
import type { Action } from '@/game/actions';
import { IllegalAction } from '@/game/actions';
import { createGame } from '@/game/create';
import { applyAction, applyBatch } from '@/game/rules';
import type { GameState } from '@/game/types';
import { saveGame, type ActionSource, type Playback, type SavedGame, type Session } from './session';

export const AUTOSAVE_SLOT = 'auto';

type DispatchHook = (actions: Action[], source: ActionSource, results: Playback[]) => void;

interface GameStore {
  session: Session | null;
  state: GameState | null;
  /** Items waiting to be animated (oldest first). */
  queue: Playback[];
  /** True while the renderer plays back events or a dialogue/overlay blocks input. */
  animating: boolean;
  /** Bumped on every dispatch so the renderer can notice new work cheaply. */
  version: number;
  lastError: string | null;
  firedTriggers: string[];

  start: (session: Session) => void;
  resume: (saved: SavedGame) => void;
  quit: () => void;
  /** Apply actions. Returns false (and sets lastError) when the first action is illegal. */
  dispatch: (actions: Action[], source: ActionSource) => boolean;
  /** Apply a log without animating it (online rejoin / resync). */
  applySilently: (actions: Action[]) => void;
  takePlayback: () => Playback | undefined;
  setAnimating: (on: boolean) => void;
  markTrigger: (id: string) => void;
}

let playbackId = 1;
const hooks = new Set<DispatchHook>();

/** Observe successful dispatches (online sync, mission runner, audio). */
export function onDispatch(h: DispatchHook): () => void {
  hooks.add(h);
  return () => hooks.delete(h);
}

export const useGame = create<GameStore>((set, get) => ({
  session: null,
  state: null,
  queue: [],
  animating: false,
  version: 0,
  lastError: null,
  firedTriggers: [],

  start: (session) => {
    const state = createGame(session.level, session.setup);
    set({ session, state, queue: [], animating: false, version: get().version + 1, lastError: null, firedTriggers: [] });
    autosave();
  },

  resume: (saved) => {
    set({
      session: saved.session,
      state: saved.state,
      queue: [],
      animating: false,
      version: get().version + 1,
      lastError: null,
      firedTriggers: saved.firedTriggers ?? [],
    });
  },

  quit: () => set({ session: null, state: null, queue: [], animating: false, lastError: null }),

  dispatch: (actions, source) => {
    const { state, session } = get();
    if (!state || !session || !actions.length) return false;
    if (source === 'local') {
      const own = actions[0].type === 'resign' ? session.localSeats.includes(actions[0].seat) : session.localSeats.includes(state.current);
      if (!own) {
        set({ lastError: "It's not your turn." });
        return false;
      }
    }
    let results;
    try {
      results = applyBatch(state, actions).results;
    } catch (e) {
      if (e instanceof IllegalAction) {
        set({ lastError: e.message });
        return false;
      }
      throw e;
    }
    let before = state;
    const items: Playback[] = results.map((r, i) => {
      const item: Playback = { id: playbackId++, before, after: r.state, events: r.events, action: actions[i], source };
      before = r.state;
      return item;
    });
    set({ state: before, queue: [...get().queue, ...items], version: get().version + 1, lastError: null });
    const applied = actions.slice(0, results.length);
    for (const h of hooks) h(applied, source, items);
    if (applied.some((a) => a.type === 'endTurn') || before.winner) autosave();
    return true;
  },

  applySilently: (actions) => {
    let s = get().state;
    if (!s) return;
    for (const a of actions) {
      try {
        s = applyAction(s, a).state;
      } catch (e) {
        if (!(e instanceof IllegalAction)) throw e;
        console.warn('skipped illegal logged action', a, e.message);
      }
    }
    set({ state: s, queue: [], version: get().version + 1 });
  },

  takePlayback: () => {
    const q = get().queue;
    if (!q.length) return undefined;
    const [head, ...rest] = q;
    set({ queue: rest });
    return head;
  },

  setAnimating: (on) => {
    if (get().animating !== on) set({ animating: on });
  },

  markTrigger: (id) => set({ firedTriggers: [...get().firedTriggers, id] }),
}));

function autosave() {
  const { session, state, firedTriggers } = useGame.getState();
  if (!session || !state || session.kind === 'online') return;
  if (state.winner) {
    // finished games don't need a Continue slot
    localStorage.removeItem('gridfall.save.' + AUTOSAVE_SLOT);
    return;
  }
  saveGame(AUTOSAVE_SLOT, { v: 1, savedAt: Date.now(), session, state, firedTriggers });
}

/** True when the board should accept input from this device right now. */
export function canLocalAct(): boolean {
  const { session, state, animating, queue } = useGame.getState();
  if (!session || !state || state.winner || animating || queue.length) return false;
  return session.localSeats.includes(state.current) && !state.players[state.current].ai;
}
