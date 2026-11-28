// Wire types for online rooms. Payloads go over the wire as JSON strings because the
// Realtime Database drops empty arrays / objects and turns arrays into keyed objects.
import type { Action } from '@/game/actions';
import type { GameSetup } from '@/game/create';
import type { FactionId } from '@/game/types';

/** Bump with the `v` check in database.rules.json whenever the room layout changes. */
export const PROTOCOL_VERSION = 1;

export interface RoomMeta {
  hostUuid: string;
  hostUid: string;
  createdAt: number;
  build: string;
  v: number;
}

export interface LobbySeat {
  /** Device that owns this seat; null = open (or AI). */
  uuid: string | null;
  name: string;
  faction: FactionId;
  ai: boolean;
}

export interface LobbyState {
  mapId: string;
  fog: boolean;
  funds: number;
  turnLimit: number;
  seats: LobbySeat[];
  started: boolean;
}

export interface StartRecord {
  mapId: string;
  setup: GameSetup;
  seatUuids: (string | null)[];
  startedAt: number;
  /** Fingerprint of the initial GameState, to spot devices on a different build. */
  check: string;
}

export interface LoggedAction {
  a: Action;
  /** Nonce so a device recognises its own writes. */
  n: string;
  t: number;
}

export interface Presence {
  uid: string;
  uuid: string;
  name: string;
}

export const DAY_MS = 86_400_000;
export const ROOM_LIFETIME_MS = 7 * DAY_MS;

export const seqKey = (n: number) => 'a' + String(n).padStart(6, '0');
export const parseSeq = (k: string) => Number(k.slice(1));

/** Short room codes without look-alike characters. */
export function newRoomCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let s = '';
  const buf = new Uint32Array(5);
  crypto.getRandomValues(buf);
  for (const v of buf) s += alphabet[v % alphabet.length];
  return s;
}

export function fingerprint(text: string): string {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return (h >>> 0).toString(36);
}
