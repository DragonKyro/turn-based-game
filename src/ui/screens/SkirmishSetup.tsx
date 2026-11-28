import { useMemo, useState } from 'react';
import { FACTION_ART } from '@/art/factionArt';
import { COMMANDERS, defaultCommander } from '@/game/data/commanders';
import { FACTIONS, FACTION_IDS } from '@/game/data/factions';
import { parseLevel } from '@/game/create';
import type { LevelDef } from '@/game/level';
import type { FactionId } from '@/game/types';
import { SKIRMISH_MAPS } from '@/levels';
import { useGame } from '@/store/gameStore';
import { useNav } from '@/store/nav';
import { sfx } from '@/audio/audio';
import { ArtCanvas } from '../ArtCanvas';
import { Emblem, Portrait } from '../art';

interface SeatChoice {
  faction: FactionId;
  ai: boolean;
  name: string;
}

const TERRAIN_COLORS: Record<string, string> = {
  plains: '#86b45a', forest: '#3f7a3a', mountain: '#8d7a64', road: '#c8b891', bridge: '#b19468',
  river: '#4f9fd6', sea: '#2d6aa8', shoal: '#e3d39a', reef: '#3a7f95',
};
const BIOME_TINT: Record<string, Partial<Record<string, string>>> = {
  snow: { plains: '#e6edf5', forest: '#5d7d74', mountain: '#9aa4b2', shoal: '#d6dde6' },
  desert: { plains: '#e2c48a', forest: '#8aa056', mountain: '#b2714a', shoal: '#f0dca8' },
  ash: { plains: '#9a918c', forest: '#5d5350', mountain: '#5e5658', shoal: '#b8aea3' },
  tropical: { plains: '#7cc45a', forest: '#2f8a46', mountain: '#6f8d5a' },
};

export function MiniMap({ level, size = 96 }: { level: LevelDef; size?: number }) {
  const parsed = useMemo(() => parseLevel(level), [level]);
  const cell = size / Math.max(level.width, level.height);
  const w = Math.round(level.width * cell);
  const h = Math.round(level.height * cell);
  return (
    <ArtCanvas
      width={w}
      height={h}
      deps={[level.id]}
      draw={(ctx) => {
        for (let y = 0; y < level.height; y++)
          for (let x = 0; x < level.width; x++) {
            const t = parsed.terrain[y * level.width + x];
            ctx.fillStyle = BIOME_TINT[level.biome]?.[t] ?? TERRAIN_COLORS[t] ?? '#777';
            ctx.fillRect(x * cell, y * cell, Math.ceil(cell), Math.ceil(cell));
          }
        for (const b of parsed.buildings) {
          ctx.fillStyle = b.owner === null ? '#e6e2d8' : FACTION_ART[level.seats[b.owner].faction].palette.primary;
          ctx.fillRect(x0(b.x), x0(b.y), Math.max(2, cell * 0.8), Math.max(2, cell * 0.8));
        }
        function x0(v: number) {
          return v * cell + cell * 0.1;
        }
      }}
    />
  );
}

export default function SkirmishSetup() {
  const go = useNav((s) => s.go);
  const [mapId, setMapId] = useState(SKIRMISH_MAPS[0].id);
  const level = SKIRMISH_MAPS.find((m) => m.id === mapId)!;
  const [seats, setSeats] = useState<SeatChoice[]>(() => defaultSeats(level));
  const [fog, setFog] = useState(level.fog ?? false);
  const [funds, setFunds] = useState<number>(level.startFunds ?? 3000);
  const [turnLimit, setTurnLimit] = useState(0);

  const pickMap = (l: LevelDef) => {
    setMapId(l.id);
    setSeats(defaultSeats(l));
    setFog(l.fog ?? false);
    setFunds(l.startFunds ?? 3000);
    sfx('click');
  };

  const update = (i: number, patch: Partial<SeatChoice>) => setSeats((ss) => ss.map((s, j) => (j === i ? { ...s, ...patch } : s)));

  const start = () => {
    const humans = seats.map((s, i) => (!s.ai ? i : -1)).filter((i) => i >= 0);
    useGame.getState().start({
      kind: 'skirmish',
      level,
      setup: {
        seats: seats.map((s) => ({ name: s.name || FACTIONS[s.faction].short, faction: s.faction, commander: defaultCommander(s.faction), ai: s.ai })),
        fog,
        startFunds: funds,
        turnLimit,
      },
      localSeats: humans.length ? humans : [0],
    });
    sfx('turn');
    go('game');
  };

  return (
    <div className="screen">
      <div className="screen-inner">
        <div className="screen-title">
          <button className="btn small" onClick={() => go('title')}>
            ← Back
          </button>
          <h1>Skirmish</h1>
        </div>
        <div className="setup">
          <div className="panel map-list">
            <div className="label">Map</div>
            {SKIRMISH_MAPS.map((m) => (
              <button key={m.id} className={`map-card ${m.id === mapId ? 'on' : ''}`} onClick={() => pickMap(m)}>
                <MiniMap level={m} size={72} />
                <div>
                  <b>{m.name}</b>
                  <small>
                    {m.width}×{m.height} · {m.seats.length} players · {m.biome}
                  </small>{' '}
                  <small>{m.blurb}</small>
                </div>
              </button>
            ))}
          </div>
          <div>
            {seats.map((s, i) => {
              const co = COMMANDERS[defaultCommander(s.faction)];
              return (
                <div key={i} className="panel seat" style={{ borderLeftColor: FACTION_ART[s.faction].palette.primary }}>
                  <Portrait commander={co.id} size={96} />
                  <div className="col">
                    <div className="row">
                      <span className="label">Player {i + 1}</span>
                      <div className="seg">
                        <button className={!s.ai ? 'on' : ''} onClick={() => update(i, { ai: false })}>
                          Human
                        </button>
                        <button className={s.ai ? 'on' : ''} onClick={() => update(i, { ai: true })}>
                          AI
                        </button>
                      </div>
                      <input type="text" value={s.name} maxLength={18} onChange={(e) => update(i, { name: e.target.value })} placeholder="Name" style={{ width: 130 }} />
                    </div>
                    <div className="faction-picks">
                      {FACTION_IDS.map((f) => (
                        <button key={f} className={`faction-pick ${f === s.faction ? 'on' : ''}`} title={FACTIONS[f].name} onClick={() => update(i, { faction: f, name: s.name === FACTIONS[s.faction].short ? FACTIONS[f].short : s.name })}>
                          <Emblem faction={f} size={30} />
                        </button>
                      ))}
                    </div>
                    <div className="co-card">
                      <div>
                        <h3>
                          {co.name} <span className="muted" style={{ fontWeight: 500, fontSize: 12 }}>· {FACTIONS[s.faction].name}</span>
                        </h3>
                        <p>
                          <b>{co.passive.name}:</b> {co.passive.text}
                        </p>
                        <p>
                          <span className="power">{co.power.name}</span> ({co.power.cost}★): {co.power.text}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
            <div className="panel settings-row">
              <label className="row">
                <input type="checkbox" checked={fog} onChange={(e) => setFog(e.target.checked)} /> Fog of war
              </label>
              <label className="row">
                Starting funds
                <select value={funds} onChange={(e) => setFunds(Number(e.target.value))} className="btn small">
                  {[0, 1000, 3000, 5000, 10000, 20000].map((f) => (
                    <option key={f} value={f}>
                      {f.toLocaleString()}
                    </option>
                  ))}
                </select>
              </label>
              <label className="row">
                Day limit
                <select value={turnLimit} onChange={(e) => setTurnLimit(Number(e.target.value))} className="btn small">
                  {[0, 15, 20, 30].map((f) => (
                    <option key={f} value={f}>
                      {f === 0 ? 'None' : f}
                    </option>
                  ))}
                </select>
              </label>
              <div className="grow" />
              <button className="btn primary" onClick={start}>
                Deploy ▸
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function defaultSeats(level: LevelDef): SeatChoice[] {
  return level.seats.map((s, i) => ({ faction: s.faction, ai: i > 0, name: FACTIONS[s.faction].short }));
}
