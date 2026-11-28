import { useEffect, useState } from 'react';
import { FACTION_IDS } from '@/game/data/factions';
import { useNav } from '@/store/nav';
import { useGame, AUTOSAVE_SLOT } from '@/store/gameStore';
import { loadGame } from '@/store/session';
import { playMusic, sfx } from '@/audio/audio';
import { Emblem } from '../art';

export function TitleScreen() {
  const go = useNav((s) => s.go);
  const [save] = useState(() => loadGame(AUTOSAVE_SLOT));
  useEffect(() => playMusic('title'), []);
  const click = (fn: () => void) => () => {
    sfx('click');
    fn();
  };
  return (
    <div className="screen">
      <div className="grid-bg" />
      <div className="title">
        <div className="logo">
          <h1>
            GRID<span className="bolt">F</span>ALL
          </h1>
          <p>The night the lights went out</p>
        </div>
        <div className="emblem-ring">
          {FACTION_IDS.map((f) => (
            <Emblem key={f} faction={f} size={34} />
          ))}
        </div>
        <div className="title-menu">
          {save && (
            <button
              className="btn primary"
              onClick={click(() => {
                useGame.getState().resume(save);
                go('game');
              })}
            >
              Continue <small>{save.state.mapName} · Day {save.state.turn}</small>
            </button>
          )}
          <button className={save ? 'btn' : 'btn primary'} onClick={click(() => go('campaign'))}>
            Campaign <small>The war, four ways</small>
          </button>
          <button className="btn" onClick={click(() => go('skirmish'))}>
            Skirmish <small>vs AI or hot-seat</small>
          </button>
          <button className="btn" onClick={click(() => go('online'))}>
            Play Online <small>room codes</small>
          </button>
          <div className="row">
            <button className="btn grow" onClick={click(() => go('howto'))}>
              How to play
            </button>
            <button className="btn grow" onClick={click(() => go('options'))}>
              Options
            </button>
          </div>
        </div>
      </div>
      <div className="footer-note">build {__APP_BUILD__}</div>
    </div>
  );
}
