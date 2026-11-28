// Online play: lobby, seats, start, and keeping the game in step with the room's action log.
// Firebase loads lazily on first use (see src/net/firebaseRoom.ts).
import { create } from 'zustand';
import type { Action } from '@/game/actions';
import { createGame } from '@/game/create';
import { defaultCommander } from '@/game/data/commanders';
import { FACTIONS } from '@/game/data/factions';
import { SKIRMISH_MAPS, skirmishMap } from '@/levels';
import { deviceUuid, setRoomInUrl } from '@/net/identity';
import { fingerprint, newRoomCode, type LobbyState, type LoggedAction, type Presence, type StartRecord } from '@/net/types';
import type { Room } from '@/net/firebaseRoom';
import { onDispatch, useGame } from './gameStore';
import { toast } from './boardUi';
import { useNav } from './nav';

type Status = 'idle' | 'connecting' | 'lobby' | 'playing' | 'error';

interface OnlineStore {
  status: Status;
  error: string | null;
  code: string | null;
  isHost: boolean;
  lobby: LobbyState | null;
  presence: Presence[];
  connected: boolean;
  create: (name: string) => Promise<void>;
  join: (code: string, name: string) => Promise<void>;
  editLobby: (edit: (l: LobbyState) => LobbyState | null) => Promise<void>;
  startGame: () => Promise<void>;
  leave: () => void;
}

let room: Room | null = null;
let started = false;
let nextSeq = 0;
const myNonces = new Set<string>();
let writeChain: Promise<unknown> = Promise.resolve();
let unhook: (() => void) | null = null;

const nonce = () => Math.random().toString(36).slice(2, 10);

function defaultLobby(name: string): LobbyState {
  const map = SKIRMISH_MAPS[0];
  return {
    mapId: map.id,
    fog: map.fog ?? false,
    funds: map.startFunds ?? 3000,
    turnLimit: 0,
    seats: map.seats.map((s, i) => ({ uuid: i === 0 ? deviceUuid() : null, name: i === 0 ? name : '', faction: s.faction, ai: false })),
    started: false,
  };
}

export const useOnline = create<OnlineStore>((set, get) => {
  const events = {
    lobby: (l: LobbyState) => set({ lobby: l }),
    presence: (p: Presence[]) => set({ presence: p }),
    connected: (up: boolean) => set({ connected: up }),
    start: (rec: StartRecord) => void onStart(rec),
    action: (seq: number, e: LoggedAction) => onRemote(seq, e),
  };

  async function load() {
    return import('@/net/firebaseRoom');
  }

  async function onStart(rec: StartRecord) {
    if (started || !room) return;
    started = true;
    const level = skirmishMap(rec.mapId);
    if (!level) {
      set({ status: 'error', error: `This room uses a map this build doesn't have (${rec.mapId}). Update and reload.` });
      return;
    }
    const me = deviceUuid();
    const isHost = room.meta.hostUuid === me;
    const localSeats = rec.seatUuids.map((u, i) => (u === me || (isHost && rec.setup.seats[i].ai) ? i : -1)).filter((i) => i >= 0);
    const check = fingerprint(JSON.stringify(createGame(level, rec.setup)));
    useGame.getState().start({ kind: 'online', level, setup: rec.setup, localSeats, online: { room: room.code } });
    if (check !== rec.check) toast('Warning: the host is on a different version of the game. Reload both devices.');
    const log = await room.loadLog();
    nextSeq = log.length;
    useGame.getState().applySilently(log.map((l) => l.a));
    hook();
    set({ status: 'playing', isHost });
    useNav.getState().go('game');
  }

  function onRemote(seq: number, e: LoggedAction) {
    nextSeq = Math.max(nextSeq, seq + 1);
    if (myNonces.delete(e.n)) return; // our own write coming back
    useGame.getState().dispatch([e.a], 'remote');
  }

  function hook() {
    unhook?.();
    unhook = onDispatch((actions, source) => {
      if (!room || (source !== 'local' && source !== 'ai')) return;
      for (const a of actions) push(a);
    });
  }

  function push(a: Action) {
    const r = room;
    if (!r) return;
    const entry: LoggedAction = { a, n: nonce(), t: Date.now() };
    myNonces.add(entry.n);
    writeChain = writeChain.then(async () => {
      const seq = nextSeq++;
      try {
        const ok = await r.append(seq, entry);
        if (!ok) toast('Another move reached the server first. Rejoin the room if the board looks wrong.');
      } catch {
        toast("Couldn't reach the server; your move may not have been sent.");
      }
    });
  }

  function reset() {
    room?.leave();
    room = null;
    started = false;
    nextSeq = 0;
    myNonces.clear();
    unhook?.();
    unhook = null;
  }

  return {
    status: 'idle',
    error: null,
    code: null,
    isHost: false,
    lobby: null,
    presence: [],
    connected: true,

    create: async (name) => {
      reset();
      set({ status: 'connecting', error: null });
      try {
        const net = await load();
        for (let i = 0; i < 5; i++) {
          const code = newRoomCode();
          const lobby = defaultLobby(name);
          const r = await net.createRoom(code, deviceUuid(), lobby, { uuid: deviceUuid(), name }, events);
          if (r) {
            room = r;
            setRoomInUrl(code);
            set({ status: 'lobby', code, isHost: true, lobby });
            return;
          }
        }
        set({ status: 'error', error: 'Could not create a room. Try again.' });
      } catch (e) {
        set({ status: 'error', error: (e as Error).message || 'Could not reach the server.' });
      }
    },

    join: async (code, name) => {
      reset();
      set({ status: 'connecting', error: null });
      try {
        const net = await load();
        const r = await net.joinRoom(code, { uuid: deviceUuid(), name }, events);
        if (!r) {
          setRoomInUrl(null);
          set({ status: 'error', error: `No room with code ${code}.` });
          return;
        }
        room = r;
        setRoomInUrl(code);
        set({ status: 'lobby', code, isHost: r.meta.hostUuid === deviceUuid() });
        // Take an open seat (or refresh my name on mine) while the lobby is open.
        await r.updateLobby((l) => {
          if (l.started) return null;
          const me = deviceUuid();
          const mine = l.seats.findIndex((s) => s.uuid === me);
          if (mine >= 0) return l.seats[mine].name === name ? null : { ...l, seats: l.seats.map((s, i) => (i === mine ? { ...s, name } : s)) };
          const open = l.seats.findIndex((s) => !s.uuid && !s.ai);
          if (open < 0) return null;
          return { ...l, seats: l.seats.map((s, i) => (i === open ? { ...s, uuid: me, name } : s)) };
        });
      } catch (e) {
        set({ status: 'error', error: (e as Error).message || 'Could not reach the server.' });
      }
    },

    editLobby: async (edit) => {
      if (!room) return;
      await room.updateLobby((l) => (l.started ? null : edit(l)));
    },

    startGame: async () => {
      const r = room;
      const l = get().lobby;
      if (!r || !l || !get().isHost) return;
      const level = skirmishMap(l.mapId);
      if (!level) return;
      if (l.seats.some((s) => !s.ai && !s.uuid)) {
        toast('Every human seat needs a player (or switch it to AI).');
        return;
      }
      const setup = {
        seats: l.seats.map((s) => ({ name: s.name || FACTIONS[s.faction].short, faction: s.faction, commander: defaultCommander(s.faction), ai: s.ai })),
        fog: l.fog,
        startFunds: l.funds,
        turnLimit: l.turnLimit,
      };
      const rec: StartRecord = {
        mapId: l.mapId,
        setup,
        seatUuids: l.seats.map((s) => (s.ai ? null : s.uuid)),
        startedAt: Date.now(),
        check: fingerprint(JSON.stringify(createGame(level, setup))),
      };
      await r.updateLobby((cur) => ({ ...cur, started: true }));
      await r.start(rec);
    },

    leave: () => {
      reset();
      setRoomInUrl(null);
      set({ status: 'idle', code: null, lobby: null, presence: [], isHost: false, error: null });
    },
  };
});

// Quitting the game screen leaves the room.
useGame.subscribe((s, prev) => {
  if (prev.session?.kind === 'online' && !s.session && useOnline.getState().status === 'playing') useOnline.getState().leave();
});
