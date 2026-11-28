import { FACTION_ART } from '@/art/factionArt';
import { COMMANDERS, CHARGE_PER_BAR } from '@/game/data/commanders';
import { incomeFor } from '@/game/rules';
import { powerCost, powerReady } from '@/game/mods';
import type { Player } from '@/game/types';
import { ctl } from '@/render/active';
import { canLocalAct, useGame } from '@/store/gameStore';
import { useBoardUi } from '@/store/boardUi';
import { Emblem, Portrait } from '../art';

function Meter({ p }: { p: Player }) {
  const cost = powerCost(p);
  const bars = Math.max(1, Math.round(cost / CHARGE_PER_BAR));
  const per = cost / bars;
  const ready = powerReady(p);
  return (
    <div className={`meter ${ready ? 'ready' : ''}`} title={`${COMMANDERS[p.commander].power.name}: ${Math.floor((p.charge / cost) * 100)}%`}>
      {Array.from({ length: bars }, (_, i) => {
        const fill = Math.max(0, Math.min(1, (p.charge - i * per) / per));
        return (
          <i key={i}>
            <b style={{ transform: `scaleX(${p.powerActive ? 1 : fill})`, background: p.powerActive ? '#ff8a5a' : undefined }} />
          </i>
        );
      })}
    </div>
  );
}

export function TopBar({ onMenu }: { onMenu: () => void }) {
  const state = useGame((s) => s.state)!;
  const busy = useBoardUi((s) => s.busy);
  useGame((s) => s.animating);
  const me = state.players[state.current];
  const myTurn = canLocalAct();
  return (
    <div className="hud-top">
      {state.players.map((p) => {
        const art = FACTION_ART[p.faction].palette;
        const isCur = p.seat === state.current;
        const style = { '--accent': art.primary } as React.CSSProperties;
        return (
          <div key={p.seat} className={`panel player-chip ${isCur ? 'current' : 'hide-sm'} ${p.defeated ? 'defeated' : ''}`} style={style}>
            <Portrait commander={p.commander} size={40} />
            <div>
              <div className="row" style={{ gap: 6 }}>
                <Emblem faction={p.faction} size={16} />
                <span className="name">{p.name}</span>
                {p.ai && (
                  <span className="label" style={{ fontSize: 9 }}>
                    AI
                  </span>
                )}
                {p.powerActive && (
                  <span className="label" style={{ fontSize: 9, color: '#ff9a6a' }}>
                    POWER
                  </span>
                )}
              </div>
              <div className="row" style={{ gap: 6 }}>
                <span className="funds">{p.funds.toLocaleString()}</span>
                <span className="muted" style={{ fontSize: 11 }}>
                  +{incomeFor(state, p.seat).toLocaleString()}
                </span>
              </div>
              <Meter p={p} />
            </div>
          </div>
        );
      })}
      <div className="panel day">
        <span className="label">Day</span>
        <b>{state.turn}</b>
      </div>
      <div className="panel hud-actions">
        {myTurn && powerReady(me) && (
          <button className="btn primary small" onClick={() => ctl()?.activatePower()} title={COMMANDERS[me.commander].power.text}>
            ⚡ {COMMANDERS[me.commander].power.name}
            <span className="kbd">P</span>
          </button>
        )}
        <button className="btn small hide-sm" disabled={!myTurn || busy} onClick={() => ctl()?.nextUnit()} title="Next ready unit (Tab)">
          Next
        </button>
        <button className="btn small" disabled={!myTurn || busy} onClick={() => ctl()?.endTurn()}>
          End Turn<span className="kbd">E</span>
        </button>
        <button className="btn small" onClick={onMenu} aria-label="Menu">
          ☰
        </button>
      </div>
    </div>
  );
}
