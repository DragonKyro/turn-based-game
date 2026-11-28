import { useEffect } from 'react';
import { FACTION_ART } from '@/art/factionArt';
import { COMMANDERS } from '@/game/data/commanders';
import { ctl } from '@/render/active';
import { useGame } from '@/store/gameStore';
import { useBoardUi } from '@/store/boardUi';
import { saveGame } from '@/store/session';
import { useNav } from '@/store/nav';
import { sfx } from '@/audio/audio';
import { Portrait } from '../art';

export function PassScreen() {
  const passTo = useBoardUi((s) => s.passTo);
  const state = useGame((s) => s.state);
  if (passTo === null || !state) return null;
  const p = state.players[passTo];
  return (
    <div className="overlay" style={{ background: '#070b14' }}>
      <div className="panel" style={{ borderTop: `4px solid ${FACTION_ART[p.faction].palette.primary}` }}>
        <Portrait commander={p.commander} size={120} mood="determined" />
        <div className="label" style={{ marginTop: 10 }}>
          Day {state.turn}
        </div>
        <h2 style={{ fontSize: 26, letterSpacing: '0.12em' }}>{p.name}</h2>
        <p className="muted">Pass the device. Everyone else, look away.</p>
        <button className="btn primary" onClick={() => ctl()?.resumeAfterPass()}>
          I'm ready
        </button>
      </div>
    </div>
  );
}

export function GameOver({ onRematch }: { onRematch?: () => void }) {
  const state = useGame((s) => s.state);
  const session = useGame((s) => s.session);
  const animating = useGame((s) => s.animating);
  const queue = useGame((s) => s.queue.length);
  const go = useNav((s) => s.go);
  const won = !!state?.winner && !!session && session.localSeats.some((seat) => state.players[seat].team === state.winner!.team);
  const done = !!state?.winner && !animating && queue === 0;
  useEffect(() => {
    if (done) sfx(won ? 'victory' : 'defeat');
  }, [done, won]);
  if (!state || !session || !done || session.kind === 'campaign') return null;
  const winners = state.players.filter((p) => p.team === state.winner!.team);
  const lead = winners[0];
  const hotseat = session.localSeats.length > 1;
  return (
    <div className="overlay">
      <div className="panel">
        {lead && <Portrait commander={lead.commander} size={130} mood={won || hotseat ? 'happy' : 'smug'} />}
        <h2 className={won || hotseat ? 'win' : 'lose'}>{hotseat ? 'VICTORY' : won ? 'VICTORY' : 'DEFEAT'}</h2>
        <p>
          <b>{winners.map((p) => p.name).join(' & ')}</b> {state.winner!.reason} on day {state.turn}.
        </p>
        {lead && <p className="muted" style={{ fontStyle: 'italic' }}>"{COMMANDERS[lead.commander].quote}"</p>}
        <div className="row" style={{ justifyContent: 'center', marginTop: 12 }}>
          {onRematch && (
            <button className="btn" onClick={onRematch}>
              Rematch
            </button>
          )}
          <button
            className="btn primary"
            onClick={() => {
              useGame.getState().quit();
              go('title');
            }}
          >
            Main menu
          </button>
        </div>
      </div>
    </div>
  );
}

export function PauseMenu({ open, onClose }: { open: boolean; onClose: () => void }) {
  const go = useNav((s) => s.go);
  const session = useGame((s) => s.session);
  const state = useGame((s) => s.state);
  if (!open || !session || !state) return null;
  const save = () => {
    saveGame('manual', { v: 1, savedAt: Date.now(), session, state, firedTriggers: useGame.getState().firedTriggers });
    useBoardUi.getState().set({ toast: { id: Date.now(), text: 'Game saved.' } });
    onClose();
  };
  const concede = () => {
    const seat = session.localSeats.includes(state.current) ? state.current : session.localSeats[0];
    useGame.getState().dispatch([{ type: 'resign', seat }], 'local');
    onClose();
  };
  return (
    <div className="overlay" onClick={onClose}>
      <div className="panel col" style={{ minWidth: 260 }} onClick={(e) => e.stopPropagation()}>
        <h2 style={{ fontSize: 22 }}>PAUSED</h2>
        <button className="btn" onClick={onClose}>
          Resume
        </button>
        {session.kind !== 'online' && (
          <button className="btn" onClick={save}>
            Save game
          </button>
        )}
        <button className="btn" onClick={() => go('options')}>
          Options
        </button>
        {!state.winner && (
          <button className="btn danger" onClick={concede}>
            Concede
          </button>
        )}
        <button
          className="btn"
          onClick={() => {
            useGame.getState().quit();
            go('title');
          }}
        >
          Quit to title
        </button>
        <p className="muted" style={{ fontSize: 12, margin: '4px 0 0' }}>
          Local games autosave every turn (Continue on the title screen).
        </p>
      </div>
    </div>
  );
}
