import { lazy, Suspense, useEffect } from 'react';
import { useNav } from './store/nav';
import { TitleScreen } from './ui/screens/TitleScreen';
import { unlockAudio } from './audio/audio';

// Everything past the title screen loads on demand, so the first paint stays light.
const SkirmishSetup = lazy(() => import('./ui/screens/SkirmishSetup'));
const GameScreen = lazy(() => import('./ui/screens/GameScreen'));
const OptionsScreen = lazy(() => import('./ui/screens/OptionsScreen'));
const HowToScreen = lazy(() => import('./ui/screens/HowToScreen'));
const CampaignScreen = lazy(() => import('./ui/screens/CampaignScreen'));
const OnlineScreen = lazy(() => import('./ui/screens/OnlineScreen'));

// Dev-only URL hooks for headless screenshots (scripts/shot.mjs):
//   ?screen=campaign|skirmish|options|howto|online
//   ?autostart=<mapId>[&aivai=1][&fog=1]   start a skirmish straight away
if (import.meta.env.DEV) {
  void Promise.all([import('./store/gameStore'), import('./store/boardUi'), import('./render/active')]).then(([gs, ui, act]) => {
    (window as unknown as Record<string, unknown>).__gf = { useGame: gs.useGame, useBoardUi: ui.useBoardUi, useNav, ctl: act.ctl };
  });
  const q = new URLSearchParams(location.search);
  const scr = q.get('screen');
  const auto = q.get('autostart');
  if (auto) {
    void Promise.all([import('./levels'), import('./store/gameStore')]).then(([lv, gs]) => {
      const level = lv.skirmishMap(auto);
      if (!level) return;
      const aivai = q.has('aivai');
      gs.useGame.getState().start({
        kind: 'skirmish',
        level,
        setup: {
          seats: level.seats.map((s, i) => ({ name: s.faction, faction: s.faction, ai: aivai || i > 0 })),
          fog: q.has('fog'),
        },
        localSeats: [0],
      });
      useNav.getState().go('game');
    });
  } else if (scr) useNav.setState({ screen: scr as never });
}

export default function App() {
  const screen = useNav((s) => s.screen);
  useEffect(() => {
    const unlock = () => unlockAudio();
    window.addEventListener('pointerdown', unlock);
    window.addEventListener('keydown', unlock);
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, []);
  return (
    <div className="app">
      <Suspense fallback={<div className="screen" />}>
        {screen === 'title' && <TitleScreen />}
        {screen === 'skirmish' && <SkirmishSetup />}
        {screen === 'game' && <GameScreen />}
        {screen === 'options' && <OptionsScreen />}
        {screen === 'howto' && <HowToScreen />}
        {screen === 'campaign' && <CampaignScreen />}
        {screen === 'online' && <OnlineScreen />}
      </Suspense>
    </div>
  );
}
