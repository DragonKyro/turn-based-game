import { COMMANDERS, COMMANDER_IDS } from '@/game/data/commanders';
import { FACTIONS } from '@/game/data/factions';
import { UNIT_KINDS, UNITS } from '@/game/data/units';
import { useNav } from '@/store/nav';
import { CRIT_TEXT } from '../hud/InfoCards';
import { Portrait, UnitIcon } from '../art';

export default function HowToScreen() {
  const nav = useNav();
  return (
    <div className="screen">
      <div className="screen-inner howto">
        <div className="screen-title">
          <button className="btn small" onClick={() => nav.go(nav.back === 'howto' ? 'title' : nav.back)}>
            ← Back
          </button>
          <h1>How to play</h1>
        </div>
        <h3>The basics</h3>
        <p>
          Click one of your units to see where it can move (blue) and what it could hit (red). Click a tile to move there, then choose <b>Fire</b> or <b>Wait</b>.
          Click an enemy directly to move into range and attack in one go; the forecast shows the exact damage first, since there are no dice in Gridfall.
          Press <b>End Turn</b> (E) when you're done.
        </p>
        <p>
          <b>Capture by force:</b> attack an enemy or neutral building until its HP hits 0 and it becomes yours. Buildings pay income every turn, and your own buildings repair the units standing on them.
          Click an empty factory, barracks, airbase or port to build. New units can act next turn.
        </p>
        <p>
          <b>Commanders</b> fight in the field. Allies next to their commander get +10% attack and defence. Lose your commander, or your HQ, and you lose.
          Dealing and taking damage charges the <b>Command Power</b> meter; press <b>P</b> when it's full.
        </p>
        <p>
          <b>Critical hits</b> come from position, not luck: each unit has one condition, listed below, that makes it hit 50% harder.
          <b> Fog of war</b> hides enemy units outside your vision. Forests and reefs hide units unless you're adjacent, and submarines are always hidden unless you're adjacent.
          Bump into a hidden enemy and your unit is <b>ambushed</b>: it stops and loses its action.
        </p>
        <p>
          <b>Controls:</b> drag or arrow keys/WASD to pan · wheel or +/− to zoom · Tab cycles ready units · Esc or right-click cancels · Space skips animations.
        </p>
        <h3>Units</h3>
        <table>
          <thead>
            <tr>
              <th />
              <th>Unit</th>
              <th>Cost</th>
              <th>Move</th>
              <th>Range</th>
              <th>Crit when…</th>
            </tr>
          </thead>
          <tbody>
            {UNIT_KINDS.filter((k) => UNITS[k].buildable).map((k) => (
              <tr key={k}>
                <td>
                  <UnitIcon kind={k} faction="vardan" size={32} />
                </td>
                <td>
                  <b>{UNITS[k].name}</b>
                </td>
                <td>{UNITS[k].cost.toLocaleString()}</td>
                <td>{UNITS[k].move}</td>
                <td>{UNITS[k].range[0] === UNITS[k].range[1] ? UNITS[k].range[0] : `${UNITS[k].range[0]}–${UNITS[k].range[1]}`}</td>
                <td>{CRIT_TEXT[UNITS[k].crit]}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <h3>Commanders</h3>
        {COMMANDER_IDS.map((id) => {
          const c = COMMANDERS[id];
          return (
            <div key={id} className="row" style={{ alignItems: 'flex-start', marginBottom: 12, gap: 12 }}>
              <Portrait commander={id} size={72} />
              <div>
                <b>{c.name}</b> <span className="muted">· {c.title} · {FACTIONS[c.faction].name}</span>
                <div>
                  <b>{c.passive.name}:</b> {c.passive.text}
                </div>
                <div>
                  <b className="gold">{c.power.name}</b> ({c.power.cost}★): {c.power.text}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
