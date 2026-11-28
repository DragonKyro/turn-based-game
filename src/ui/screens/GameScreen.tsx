import { useEffect, useRef, useState } from 'react';
import { BoardController } from '@/render/controller';
import { setActiveController } from '@/render/active';
import { useGame } from '@/store/gameStore';
import { useBoardUi } from '@/store/boardUi';
import { useNav } from '@/store/nav';
import { viewSeatFor } from '@/store/session';
import { playMusic } from '@/audio/audio';
import { TopBar } from '../hud/TopBar';
import { InfoCards } from '../hud/InfoCards';
import { Forecast } from '../hud/Forecast';
import { ActionMenu, Banner, BuildMenu, Toast } from '../hud/Menus';
import { GameOver, PassScreen, PauseMenu } from '../hud/Overlays';
import { MissionLayer } from '../campaign/MissionLayer';
import { OnlineLayer } from '../online/OnlineLayer';

export default function GameScreen() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const session = useGame((s) => s.session);
  const state = useGame((s) => s.state);
  const go = useNav((s) => s.go);
  const [menu, setMenu] = useState(false);
  const inScene = useBoardUi((s) => s.inScene);

  useEffect(() => {
    if (!session) go('title');
  }, [session, go]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !useGame.getState().state) return;
    const c = new BoardController(canvas);
    setActiveController(c);
    c.attach();
    const ro = new ResizeObserver(() => c.resize());
    ro.observe(canvas);
    return () => {
      ro.disconnect();
      c.detach();
      setActiveController(null);
    };
    // one controller per mounted game
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session]);

  // Music follows the faction whose eyes we see through.
  const viewFaction = session && state ? state.players[viewSeatFor(session, state)].faction : null;
  useEffect(() => {
    if (viewFaction) playMusic(viewFaction);
  }, [viewFaction]);

  if (!session || !state) return null;
  const rematch =
    session.kind === 'skirmish'
      ? () => {
          useGame.getState().start(session);
        }
      : undefined;
  return (
    <div className="game">
      <canvas ref={canvasRef} className="board" />
      <div className="hud" style={{ opacity: inScene ? 0 : 1, pointerEvents: inScene ? 'none' : undefined }}>
        <TopBar onMenu={() => setMenu(true)} />
        <InfoCards />
        <Forecast />
        <ActionMenu />
        <BuildMenu />
      </div>
      <Banner />
      <Toast />
      {session.kind === 'campaign' && <MissionLayer />}
      {session.kind === 'online' && <OnlineLayer />}
      <PassScreen />
      <GameOver onRematch={rematch} />
      <PauseMenu open={menu} onClose={() => setMenu(false)} />
    </div>
  );
}
