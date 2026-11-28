import { useEffect, useState } from 'react';
import { FACTION_ART } from '@/art/factionArt';
import { COMMANDERS, defaultCommander } from '@/game/data/commanders';
import { FACTIONS, FACTION_IDS } from '@/game/data/factions';
import { SKIRMISH_MAPS } from '@/levels';
import { deviceUuid, inviteLink, roomFromUrl, savedName, saveName } from '@/net/identity';
import { useOnline } from '@/store/online';
import { useNav } from '@/store/nav';
import { Emblem, Portrait } from '../art';
import { MiniMap } from './SkirmishSetup';

let autoJoinTried = false;

export default function OnlineScreen() {
  const go = useNav((s) => s.go);
  const o = useOnline();
  const [name, setName] = useState(savedName());
  const [code, setCode] = useState(roomFromUrl() ?? '');

  // Invite links / reloads rejoin automatically once a name is known.
  useEffect(() => {
    const r = roomFromUrl();
    if (r && savedName() && o.status === 'idle' && !autoJoinTried) {
      autoJoinTried = true;
      void o.join(r, savedName());
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const named = name.trim().length > 0;
  const remember = () => saveName(name.trim());

  if (o.status === 'lobby' && o.lobby) return <Lobby />;

  return (
    <div className="screen">
      <div className="screen-inner">
        <div className="screen-title">
          <button
            className="btn small"
            onClick={() => {
              o.leave();
              go('title');
            }}
          >
            ← Back
          </button>
          <h1>Play online</h1>
        </div>
        <div className="panel opts">
          <p className="muted" style={{ margin: 0 }}>
            Make a room and send the code (or link) to a friend. No account needed.
          </p>
          <div className="opt">
            <span>Your name</span>
            <input type="text" value={name} maxLength={24} onChange={(e) => setName(e.target.value)} placeholder="Commander" />
          </div>
          <div className="row">
            <button
              className="btn primary"
              disabled={!named || o.status === 'connecting'}
              onClick={() => {
                remember();
                void o.create(name.trim());
              }}
            >
              Create room
            </button>
            <span className="muted">or</span>
            <input type="text" value={code} maxLength={6} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="CODE" style={{ width: 100, letterSpacing: '0.2em' }} />
            <button
              className="btn"
              disabled={!named || code.length < 4 || o.status === 'connecting'}
              onClick={() => {
                remember();
                void o.join(code, name.trim());
              }}
            >
              Join
            </button>
          </div>
          {o.status === 'connecting' && <div className="muted">Connecting…</div>}
          {o.error && <div style={{ color: 'var(--bad)' }}>{o.error}</div>}
        </div>
      </div>
    </div>
  );
}

function Lobby() {
  const o = useOnline();
  const go = useNav((s) => s.go);
  const l = o.lobby!;
  const me = deviceUuid();
  const online = new Set(o.presence.map((p) => p.uuid));
  const [copied, setCopied] = useState(false);
  const map = SKIRMISH_MAPS.find((m) => m.id === l.mapId) ?? SKIRMISH_MAPS[0];
  return (
    <div className="screen">
      <div className="screen-inner">
        <div className="screen-title">
          <button
            className="btn small"
            onClick={() => {
              o.leave();
              go('title');
            }}
          >
            ← Leave
          </button>
          <h1>Room {o.code}</h1>
          <button
            className="btn small"
            onClick={() => {
              void navigator.clipboard?.writeText(inviteLink(o.code!));
              setCopied(true);
            }}
          >
            {copied ? 'Link copied ✓' : 'Copy invite link'}
          </button>
        </div>
        <div className="setup">
          <div className="panel map-list">
            <div className="label">Map {o.isHost ? '' : '(host picks)'}</div>
            {SKIRMISH_MAPS.map((m) => (
              <button
                key={m.id}
                className={`map-card ${m.id === l.mapId ? 'on' : ''}`}
                disabled={!o.isHost}
                onClick={() =>
                  void o.editLobby((cur) => ({
                    ...cur,
                    mapId: m.id,
                    fog: m.fog ?? false,
                    funds: m.startFunds ?? 3000,
                    seats: m.seats.map((s, i) => cur.seats[i] ?? { uuid: null, name: '', faction: s.faction, ai: false }),
                  }))
                }
              >
                <MiniMap level={m} size={72} />
                <div>
                  <b>{m.name}</b>
                  <small>
                    {m.width}×{m.height} · {m.seats.length} players
                  </small>
                </div>
              </button>
            ))}
          </div>
          <div>
            {l.seats.map((s, i) => {
              const mine = s.uuid === me;
              const co = COMMANDERS[defaultCommander(s.faction)];
              const canEdit = mine || (o.isHost && s.ai);
              return (
                <div key={i} className="panel seat" style={{ borderLeftColor: FACTION_ART[s.faction].palette.primary }}>
                  <Portrait commander={co.id} size={84} />
                  <div className="col">
                    <div className="row">
                      <span className="label">Player {i + 1}</span>
                      <b>{s.ai ? `AI (${FACTIONS[s.faction].short})` : s.uuid ? s.name || 'Player' : 'Open seat'}</b>
                      {s.uuid && !s.ai && <span style={{ color: online.has(s.uuid) ? 'var(--good)' : 'var(--muted)', fontSize: 12 }}>● {online.has(s.uuid) ? 'online' : 'away'}</span>}
                      {mine && <span className="label">you</span>}
                      <div className="grow" />
                      {o.isHost && !mine && (
                        <div className="seg">
                          <button className={!s.ai ? 'on' : ''} onClick={() => void o.editLobby((cur) => ({ ...cur, seats: cur.seats.map((x, j) => (j === i ? { ...x, ai: false } : x)) }))}>
                            Human
                          </button>
                          <button className={s.ai ? 'on' : ''} onClick={() => void o.editLobby((cur) => ({ ...cur, seats: cur.seats.map((x, j) => (j === i ? { ...x, ai: true, uuid: null } : x)) }))}>
                            AI
                          </button>
                        </div>
                      )}
                    </div>
                    <div className="faction-picks">
                      {FACTION_IDS.map((f) => (
                        <button
                          key={f}
                          disabled={!canEdit}
                          className={`faction-pick ${f === s.faction ? 'on' : ''}`}
                          title={FACTIONS[f].name}
                          onClick={() => void o.editLobby((cur) => ({ ...cur, seats: cur.seats.map((x, j) => (j === i ? { ...x, faction: f } : x)) }))}
                        >
                          <Emblem faction={f} size={26} />
                        </button>
                      ))}
                    </div>
                    <div className="muted" style={{ fontSize: 12 }}>
                      {co.name}: <b>{co.power.name}</b>, {co.power.text}
                    </div>
                  </div>
                </div>
              );
            })}
            <div className="panel settings-row">
              <label className="row">
                <input type="checkbox" checked={l.fog} disabled={!o.isHost} onChange={(e) => void o.editLobby((cur) => ({ ...cur, fog: e.target.checked }))} /> Fog of war
              </label>
              <label className="row">
                Funds
                <select value={l.funds} disabled={!o.isHost} className="btn small" onChange={(e) => void o.editLobby((cur) => ({ ...cur, funds: Number(e.target.value) }))}>
                  {[0, 1000, 3000, 5000, 10000].map((f) => (
                    <option key={f} value={f}>
                      {f.toLocaleString()}
                    </option>
                  ))}
                </select>
              </label>
              <div className="grow" />
              {o.isHost ? (
                <button className="btn primary" onClick={() => void o.startGame()}>
                  Start ▸
                </button>
              ) : (
                <span className="muted">Waiting for the host to start ({map.name})…</span>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
