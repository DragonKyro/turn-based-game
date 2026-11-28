// Runs a campaign mission on top of the game screen: briefing, in-mission triggers
// (dialogue, reinforcements, funds), objectives, and the victory / defeat scenes.
import { useEffect, useRef, useState } from 'react';
import type { GameEvent } from '@/game/actions';
import { commanderOf } from '@/game/board';
import type { GameState } from '@/game/types';
import { findMission, markComplete, missionSession, missionUnlocked } from '@/campaign/progress';
import type { MissionTrigger, Scene } from '@/campaign/types';
import { ctl } from '@/render/active';
import { onDispatch, useGame } from '@/store/gameStore';
import { useNav } from '@/store/nav';
import { Dialogue } from './Dialogue';

function conditionMet(t: MissionTrigger, s: GameState, player: number, turnStarts: GameEvent[]): boolean {
  const w = t.when;
  switch (w.type) {
    case 'turnStart': {
      const seat = w.seat ?? player;
      return turnStarts.some((e) => e.type === 'turnStart' && e.seat === seat && e.turn >= w.turn);
    }
    case 'unitsLeft':
      return s.units.filter((u) => u.owner === w.seat).length <= w.atMost;
    case 'captured': {
      const b = s.buildings.find((x) => x.x === w.x && x.y === w.y);
      return !!b && b.owner === (w.by ?? player);
    }
    case 'commanderHp': {
      const c = commanderOf(s, w.seat);
      return !c || c.hp <= w.atMost;
    }
    case 'unitInArea': {
      const x1 = Math.min(w.x1, w.x2);
      const x2 = Math.max(w.x1, w.x2);
      const y1 = Math.min(w.y1, w.y2);
      const y2 = Math.max(w.y1, w.y2);
      return s.units.some((u) => u.owner === w.seat && u.x >= x1 && u.x <= x2 && u.y >= y1 && u.y <= y2);
    }
  }
}

export function MissionLayer() {
  const session = useGame((s) => s.session)!;
  const state = useGame((s) => s.state)!;
  const animating = useGame((s) => s.animating);
  const queueLen = useGame((s) => s.queue.length);
  const go = useNav((s) => s.go);
  const found = session.campaign ? findMission(session.campaign.campaignId, session.campaign.missionId) : null;
  const mission = found?.mission;
  const [scenes, setScenes] = useState<Scene[]>([]);
  const [phase, setPhase] = useState<'briefing' | 'play' | 'outro' | 'result'>(() => (state.turn === 1 && state.current === mission?.playerSeat && !useGame.getState().firedTriggers.length ? 'briefing' : 'play'));
  const [showObjectives, setShowObjectives] = useState(true);
  const outroShown = useRef(false);

  // Fire triggers on every dispatch.
  useEffect(() => {
    if (!mission) return;
    const check = (events: GameEvent[]) => {
      const g = useGame.getState();
      const s = g.state;
      if (!s || s.winner) return;
      for (const t of mission.triggers ?? []) {
        if (useGame.getState().firedTriggers.includes(t.id)) continue;
        if (!conditionMet(t, s, mission.playerSeat, events)) continue;
        g.markTrigger(t.id);
        if (t.scene?.length) setScenes((q) => [...q, t.scene!]);
        for (const r of t.reinforcements ?? []) g.dispatch([{ type: 'spawn', owner: r.owner, units: r.units }], 'script');
        for (const f of t.funds ?? []) g.dispatch([{ type: 'grantFunds', seat: f.seat, amount: f.amount }], 'script');
      }
    };
    const off = onDispatch((_a, source, items) => {
      if (source === 'script') return;
      check(items.flatMap((i) => i.events));
    });
    if (phase === 'play') {
      // Turn-1 triggers (createGame's own turn start never goes through dispatch).
      const s = useGame.getState().state!;
      check([{ type: 'turnStart', seat: s.current, turn: s.turn, income: 0, repairs: [] }]);
    }
    return off;
  }, [mission, phase]);

  const blocking = phase === 'briefing' || (phase === 'play' && scenes.length > 0 && !animating && queueLen === 0) || phase === 'outro';
  useEffect(() => {
    ctl()?.setPaused('dialogue', blocking || phase === 'result');
    return () => ctl()?.setPaused('dialogue', false);
  }, [blocking, phase]);

  // End of mission
  const over = !!state.winner && !animating && queueLen === 0;
  const won = over && !!mission && state.players[mission.playerSeat].team === state.winner!.team;
  useEffect(() => {
    if (over && mission && !outroShown.current) {
      outroShown.current = true;
      if (won) markComplete(mission.id);
      setPhase('outro');
    }
  }, [over, won, mission]);

  if (!found || !mission) return null;

  const retry = () => {
    useGame.getState().start(missionSession(found.campaign, mission));
    outroShown.current = false;
    setScenes([]);
    setPhase('briefing');
  };
  const next = found.campaign.missions[found.index + 1];

  return (
    <>
      {phase === 'briefing' && (
        <>
          <div className="panel briefing-card">
            <div className="label">
              {found.campaign.title} · {mission.chapter}
            </div>
            <h2>{mission.title}</h2>
            <div className="muted" style={{ fontSize: 13 }}>
              {mission.summary}
            </div>
          </div>
          <Dialogue scene={mission.briefing} dim onDone={() => setPhase('play')} />
        </>
      )}
      {phase === 'play' && scenes.length > 0 && !animating && queueLen === 0 && (
        <Dialogue key={scenes.length} scene={scenes[0]} onDone={() => setScenes((q) => q.slice(1))} />
      )}
      {phase === 'play' && showObjectives && (
        <div className="panel card" style={{ position: 'absolute', right: 8, bottom: 8, maxWidth: 300, pointerEvents: 'auto' }} onClick={() => setShowObjectives(false)}>
          <div className="label">Objectives</div>
          {mission.objectives.map((o, i) => (
            <div key={i} style={{ fontSize: 12.5, marginTop: 4 }}>
              ▸ {o}
            </div>
          ))}
        </div>
      )}
      {phase === 'play' && !showObjectives && (
        <button className="btn small" style={{ position: 'absolute', right: 8, bottom: 8 }} onClick={() => setShowObjectives(true)}>
          Objectives
        </button>
      )}
      {phase === 'outro' && <Dialogue scene={won ? mission.victoryScene : mission.defeatScene ?? []} dim onDone={() => setPhase('result')} />}
      {phase === 'result' && (
        <div className="overlay">
          <div className="panel">
            <div className="label">
              {found.campaign.title} · {mission.chapter}
            </div>
            <h2 className={won ? 'win' : 'lose'}>{won ? 'MISSION COMPLETE' : 'MISSION FAILED'}</h2>
            <p className="muted">{mission.title}</p>
            <div className="row" style={{ justifyContent: 'center', marginTop: 12 }}>
              {!won && (
                <button className="btn primary" onClick={retry}>
                  Retry
                </button>
              )}
              {won && next && missionUnlocked(found.campaign, found.index + 1) && (
                <button
                  className="btn primary"
                  onClick={() => {
                    useGame.getState().start(missionSession(found.campaign, next));
                    outroShown.current = false;
                    setScenes([]);
                    setPhase('briefing');
                  }}
                >
                  Next: {next.title} ▸
                </button>
              )}
              <button
                className="btn"
                onClick={() => {
                  useGame.getState().quit();
                  go('campaign');
                }}
              >
                Campaign menu
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
