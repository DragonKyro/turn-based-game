// Online rooms on Firebase Realtime Database (project github-games-e7c7d, SHARED with the
// other web apps). Loaded lazily, so the SDK only downloads when someone opens Play Online.
//
// The database is shared, so everything this app stores lives under one top-level key,
// DB_ROOT ("gridfall"), and database.rules.json only covers that key
// (scripts/merge-db-rules.mjs merges it into the live rules on deploy). Layout:
//
//   gridfall/rooms/{CODE}/
//     meta      { hostUuid, hostUid, createdAt, build, v }   written once, with the room
//     lobby     JSON string of LobbyState                    edited by transaction until start
//     start     JSON string of StartRecord                   written once, by the host
//     actions/  aNNNNNN -> JSON string {a, n, t}             write-once log slots
//     presence/ pushId  -> { uid, uuid, name }               removed by onDisconnect
//   gridfall/roomDays/{day}         -> end of that UTC day (clean-up index, no codes)
//   gridfall/roomIndex/{day}/{CODE} -> true (readable only a week after the day ends)
//
// Each device signs in anonymously and silently; the uid only ties writes to a device in the
// rules. The action log is the source of truth: every device runs createGame(start) and then
// applies the log in slot order (the engine is deterministic).
//
// Billing is by bytes stored / downloaded and open connections, so payloads stay tiny (a
// move is ~100 bytes) and the connection goes offline whenever no room is open.
import { getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import { browserLocalPersistence, browserSessionPersistence, initializeAuth, signInAnonymously, type Auth } from 'firebase/auth';
import {
  get,
  getDatabase,
  goOffline,
  goOnline,
  limitToFirst,
  onChildAdded,
  onDisconnect,
  onValue,
  orderByKey,
  orderByValue,
  push,
  query,
  ref,
  remove,
  runTransaction,
  set,
  startAfter,
  update,
  type Database,
  type Unsubscribe,
} from 'firebase/database';
import { freshTabMode } from './identity';
import { DAY_MS, parseSeq, PROTOCOL_VERSION, ROOM_LIFETIME_MS, seqKey, type LobbyState, type LoggedAction, type Presence, type RoomMeta, type StartRecord } from './types';

// Public by design: a web app's Firebase config identifies the project; it grants nothing.
// Access is decided by the security rules. ("Turn Based Game" web app in the project.)
export const FIREBASE_CONFIG = {
  apiKey: 'AIzaSyAmAirzwcz926PyKh-bfUUIn7OSkcve6tI',
  authDomain: 'github-games-e7c7d.firebaseapp.com',
  databaseURL: 'https://github-games-e7c7d-default-rtdb.firebaseio.com',
  projectId: 'github-games-e7c7d',
  appId: '1:879254296864:web:645ca5be24fda6b68f1f45',
};

/** This app's top-level key in the shared database (must match database.rules.json). */
export const DB_ROOT = 'gridfall';

const TIMEOUT_MS = 15000;
const SWEEP_DAYS = 5;

export class ServerUnreachableError extends Error {}

let app: FirebaseApp | null = null;
/** Rooms currently open on this device; the connection only goes offline at zero. */
let openRooms = 0;
let auth: Auth | null = null;
let db: Database | null = null;

function withTimeout<T>(p: Promise<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new ServerUnreachableError('The game server could not be reached.')), TIMEOUT_MS);
    p.then(
      (v) => (clearTimeout(t), resolve(v)),
      (e) => (clearTimeout(t), reject(e)),
    );
  });
}

async function connect(): Promise<{ db: Database; uid: string }> {
  if (!app) {
    app = getApps().find((a) => a.name === 'gridfall') ?? initializeApp(FIREBASE_CONFIG, 'gridfall');
    auth = initializeAuth(app, { persistence: freshTabMode() ? browserSessionPersistence : browserLocalPersistence });
    db = getDatabase(app);
  }
  goOnline(db!);
  openRooms++;
  const user = auth!.currentUser ?? (await withTimeout(signInAnonymously(auth!))).user;
  return { db: db!, uid: user.uid };
}

export interface RoomEvents {
  lobby: (l: LobbyState) => void;
  start: (s: StartRecord) => void;
  /** Log entries after the initial load, in slot order. */
  action: (seq: number, entry: LoggedAction) => void;
  presence: (people: Presence[]) => void;
  connected: (up: boolean) => void;
}

export interface Room {
  code: string;
  meta: RoomMeta;
  uid: string;
  updateLobby: (edit: (cur: LobbyState) => LobbyState | null) => Promise<LobbyState | null>;
  start: (rec: StartRecord) => Promise<void>;
  /** Initial log (call once, after `start` arrives); live entries then come via events.action. */
  loadLog: () => Promise<LoggedAction[]>;
  /** Claim slot `seq`; false when another device already took it. */
  append: (seq: number, entry: LoggedAction) => Promise<boolean>;
  leave: () => void;
}

const roomPath = (code: string) => `${DB_ROOT}/rooms/${code}`;

export async function createRoom(code: string, hostUuid: string, lobby: LobbyState, me: Omit<Presence, 'uid'>, events: RoomEvents): Promise<Room | null> {
  const { db, uid } = await connect();
  void sweepStaleRooms(db);
  const now = Date.now();
  const day = Math.floor(now / DAY_MS);
  const meta: RoomMeta = { hostUuid, hostUid: uid, createdAt: now, build: __APP_BUILD__, v: PROTOCOL_VERSION };
  try {
    await withTimeout(
      update(ref(db), {
        [`${roomPath(code)}/meta`]: meta,
        [`${roomPath(code)}/lobby`]: JSON.stringify(lobby),
        [`${DB_ROOT}/roomIndex/${day}/${code}`]: true,
        [`${DB_ROOT}/roomDays/${day}`]: (day + 1) * DAY_MS,
      }),
    );
  } catch (e) {
    openRooms = Math.max(0, openRooms - 1);
    if (e instanceof ServerUnreachableError) throw e;
    return null; // code taken (rules refuse writes over an existing room)
  }
  return open(db, uid, code, meta, me, events);
}

export async function joinRoom(code: string, me: Omit<Presence, 'uid'>, events: RoomEvents): Promise<Room | null> {
  const { db, uid } = await connect();
  const snap = await withTimeout(get(ref(db, `${roomPath(code)}/meta`)));
  if (!snap.exists()) {
    openRooms = Math.max(0, openRooms - 1);
    return null;
  }
  return open(db, uid, code, snap.val() as RoomMeta, me, events);
}

function open(db: Database, uid: string, code: string, meta: RoomMeta, me: Omit<Presence, 'uid'>, events: RoomEvents): Room {
  const base = roomPath(code);
  const offs: Unsubscribe[] = [];
  offs.push(
    onValue(ref(db, `${base}/lobby`), (s) => {
      if (s.exists()) events.lobby(JSON.parse(s.val() as string) as LobbyState);
    }),
  );
  offs.push(
    onValue(ref(db, `${base}/start`), (s) => {
      if (s.exists()) events.start(JSON.parse(s.val() as string) as StartRecord);
    }),
  );
  offs.push(
    onValue(ref(db, `${base}/presence`), (s) => {
      const people: Presence[] = [];
      s.forEach((c) => {
        people.push(c.val() as Presence);
      });
      events.presence(people);
    }),
  );
  offs.push(onValue(ref(db, '.info/connected'), (s) => events.connected(!!s.val())));
  const presRef = push(ref(db, `${base}/presence`));
  void onDisconnect(presRef)
    .remove()
    .then(() => set(presRef, { uid, uuid: me.uuid, name: me.name.slice(0, 40) }));
  let lastKey: string | null = null;
  let liveOff: Unsubscribe | null = null;

  return {
    code,
    meta,
    uid,
    updateLobby: async (edit) => {
      let result: LobbyState | null = null;
      const r = await runTransaction(ref(db, `${base}/lobby`), (cur: string | null) => {
        if (cur === null) return cur; // not loaded yet: the SDK retries with the server value
        const next = edit(JSON.parse(cur) as LobbyState);
        if (!next) return undefined;
        result = next;
        return JSON.stringify(next);
      });
      return r.committed ? result : null;
    },
    start: async (rec) => {
      await set(ref(db, `${base}/start`), JSON.stringify(rec));
    },
    loadLog: async () => {
      const snap = await withTimeout(get(query(ref(db, `${base}/actions`), orderByKey())));
      const out: LoggedAction[] = [];
      snap.forEach((c) => {
        out[parseSeq(c.key!)] = JSON.parse(c.val() as string) as LoggedAction;
        lastKey = c.key;
      });
      const q = lastKey ? query(ref(db, `${base}/actions`), orderByKey(), startAfter(lastKey)) : query(ref(db, `${base}/actions`), orderByKey());
      liveOff = onChildAdded(q, (c) => events.action(parseSeq(c.key!), JSON.parse(c.val() as string) as LoggedAction));
      return out.filter(Boolean);
    },
    append: async (seq, entry) => {
      const r = await runTransaction(
        ref(db, `${base}/actions/${seqKey(seq)}`),
        (cur: string | null) => (cur === null ? JSON.stringify(entry) : undefined),
        { applyLocally: false },
      );
      return r.committed;
    },
    leave: () => {
      for (const off of offs) off();
      liveOff?.();
      void remove(presRef).catch(() => {});
      openRooms = Math.max(0, openRooms - 1);
      setTimeout(() => {
        if (openRooms === 0) goOffline(db);
      }, 300);
    },
  };
}

/** Delete rooms whose day ended over a week ago and that nobody is connected to. */
async function sweepStaleRooms(db: Database) {
  try {
    const days = await get(query(ref(db, `${DB_ROOT}/roomDays`), orderByValue(), limitToFirst(SWEEP_DAYS)));
    const now = Date.now();
    const work: Promise<unknown>[] = [];
    days.forEach((d) => {
      if ((d.val() as number) > now - ROOM_LIFETIME_MS) return;
      const day = d.key!;
      work.push(
        (async () => {
          const idx = await get(ref(db, `${DB_ROOT}/roomIndex/${day}`));
          const codes: string[] = [];
          idx.forEach((c) => {
            codes.push(c.key!);
          });
          for (const code of codes) {
            await remove(ref(db, roomPath(code))).catch(() => {});
            await remove(ref(db, `${DB_ROOT}/roomIndex/${day}/${code}`)).catch(() => {});
          }
          await remove(ref(db, `${DB_ROOT}/roomDays/${day}`)).catch(() => {});
        })(),
      );
    });
    await Promise.all(work);
  } catch {
    // best effort
  }
}
