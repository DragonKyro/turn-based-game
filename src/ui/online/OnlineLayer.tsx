// In-game online status: room code, who's connected, and a reconnecting banner.
import { useEffect, useState } from 'react';
import { useGame } from '@/store/gameStore';
import { useOnline } from '@/store/online';

export function OnlineLayer() {
  const o = useOnline();
  const session = useGame((s) => s.session);
  const state = useGame((s) => s.state);
  const [showDown, setShowDown] = useState(false);
  useEffect(() => {
    if (o.connected) {
      setShowDown(false);
      return;
    }
    const t = setTimeout(() => setShowDown(true), 2000);
    return () => clearTimeout(t);
  }, [o.connected]);
  if (!session || !state) return null;
  const online = new Set(o.presence.map((p) => p.name));
  const waitingOn = state.players[state.current];
  const remoteTurn = !session.localSeats.includes(state.current) && !waitingOn.ai;
  return (
    <>
      <div className="panel" style={{ position: 'absolute', right: 8, bottom: 8, padding: '6px 10px', fontSize: 12 }}>
        Room <b>{o.code}</b> · {o.presence.length} connected
        {remoteTurn && (
          <span className="muted">
            {' '}
            · waiting for {waitingOn.name}
            {online.has(waitingOn.name) ? '' : ' (away)'}
          </span>
        )}
      </div>
      {showDown && (
        <div className="panel toast" style={{ animation: 'none' }}>
          Reconnecting…
        </div>
      )}
    </>
  );
}
