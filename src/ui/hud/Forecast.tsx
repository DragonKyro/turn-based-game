import { displayHp } from '@/game/board';
import { BUILDINGS } from '@/game/data/terrain';
import { UNITS } from '@/game/data/units';
import { useGame } from '@/store/gameStore';
import { useBoardUi } from '@/store/boardUi';

/** Exact damage forecast (combat has no luck roll). */
export function Forecast() {
  const f = useBoardUi((s) => s.forecast);
  const state = useGame((s) => s.state)!;
  if (!f) return null;
  const a = state.units.find((u) => u.id === f.attackerId);
  if (!a) return null;
  const d = f.defenderId !== undefined ? state.units.find((u) => u.id === f.defenderId) : undefined;
  const b = f.buildingId !== undefined ? state.buildings.find((x) => x.id === f.buildingId) : undefined;
  const ko = f.attack.hpAfter <= 0;
  return (
    <div className="panel forecast">
      <div className="side">
        <div className="label">{UNITS[a.kind].name}</div>
        <div className="pct">{f.attack.damage}%</div>
        {f.attack.crit && <div className="crit">CRITICAL</div>}
        {ko && <div className="ko">{b ? 'CAPTURE' : 'DESTROY'}</div>}
      </div>
      <div className="vs">VS</div>
      <div className="side">
        <div className="label">{d ? UNITS[d.kind].name : b ? BUILDINGS[b.kind].name : ''}</div>
        <div className="pct" style={{ color: f.counter ? undefined : 'var(--muted)' }}>
          {f.counter ? `${f.counter.damage}%` : '—'}
        </div>
        {f.counter?.crit && <div className="crit">CRITICAL</div>}
        <div className="muted" style={{ fontSize: 11 }}>
          {d ? `${displayHp(f.attack.hpBefore)} → ${displayHp(f.attack.hpAfter)} HP` : b ? `${f.attack.hpBefore} → ${Math.max(0, f.attack.hpAfter)}` : ''}
        </div>
      </div>
    </div>
  );
}
