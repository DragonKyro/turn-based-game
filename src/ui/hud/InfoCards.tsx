import { FACTION_ART } from '@/art/factionArt';
import { buildingAt, displayHp, unitAt } from '@/game/board';
import { BUILDINGS, TERRAIN } from '@/game/data/terrain';
import { UNITS, type CritRule } from '@/game/data/units';
import { COMMANDERS } from '@/game/data/commanders';
import { effectiveMove, effectiveRange } from '@/game/mods';
import { canSee } from '@/game/vision';
import { useGame } from '@/store/gameStore';
import { useBoardUi } from '@/store/boardUi';
import { viewSeatFor } from '@/store/session';
import { UnitIcon } from '../art';

export const CRIT_TEXT: Record<CritRule, string> = {
  flanking: 'an ally is beside the target',
  ambush: 'firing from forest or mountain',
  charge: 'after moving 4+',
  openGround: 'target in the open',
  breakthrough: 'target at half HP or less',
  spotter: 'an ally spots the target',
  maxRange: 'target at max range',
  escort: 'an ally is beside it',
  isolated: 'target has no allies near',
  ace: 'at full HP',
  onProperty: 'target in a building',
  convoy: 'another ship beside it',
  silentRunning: 'only the target is near',
  shoreBombard: 'target on land',
  command: 'beside its commander',
};

export function InfoCards() {
  const hover = useBoardUi((s) => s.hover);
  const state = useGame((s) => s.state)!;
  const session = useGame((s) => s.session)!;
  if (!hover) return null;
  const viewer = viewSeatFor(session, state);
  const t = TERRAIN[state.terrain[hover.y * state.width + hover.x]];
  const b = buildingAt(state, hover.x, hover.y);
  const u0 = unitAt(state, hover.x, hover.y);
  const u = u0 && canSee(state, viewer, u0) ? u0 : undefined;
  const stars = b ? BUILDINGS[b.kind].stars : t.stars;
  return (
    <div className="info">
      <div className="panel card">
        <h4>{b ? BUILDINGS[b.kind].name : t.name}</h4>
        <div className="stars">
          {'★'.repeat(stars)}
          {'☆'.repeat(Math.max(0, 4 - stars))}
        </div>
        {b && (
          <>
            <div className="muted" style={{ fontSize: 12 }}>
              {b.owner === null ? 'Neutral' : state.players[b.owner].name} · {b.hp}/100
            </div>
            <div className="hpbar">
              <b style={{ width: `${b.hp}%` }} />
            </div>
            <div className="blurb">{BUILDINGS[b.kind].blurb}</div>
          </>
        )}
        {!b && t.concealing && <div className="blurb">Hides units in fog unless an enemy is adjacent.</div>}
      </div>
      {u &&
        (() => {
          const st = UNITS[u.kind];
          const p = state.players[u.owner];
          const [lo, hi] = effectiveRange(state, u);
          const name = u.kind === 'commander' ? COMMANDERS[p.commander].name : st.name;
          return (
            <div className="panel card" style={{ borderTop: `3px solid ${FACTION_ART[p.faction].palette.primary}` }}>
              <h4>
                <UnitIcon kind={u.kind} faction={p.faction} commander={p.commander} size={30} />
                <span>
                  {name}
                  <div className="muted" style={{ fontSize: 11, fontWeight: 500 }}>
                    {p.name}
                    {u.acted && u.owner === state.current ? ' · done' : ''}
                  </div>
                </span>
              </h4>
              <div className="row" style={{ gap: 6, fontSize: 12 }}>
                HP <b>{displayHp(u.hp)}</b>/10
                <div className="hpbar grow" style={{ marginTop: 0 }}>
                  <b style={{ width: `${u.hp}%` }} />
                </div>
              </div>
              <div className="stats">
                <span>Move</span>
                <span>
                  {effectiveMove(state, u)} · {st.moveType}
                </span>
                <span>Range</span>
                <span>{lo === hi ? lo : `${lo}–${hi}`}</span>
                <span>Vision</span>
                <span>{st.vision}</span>
                <span>Crit</span>
                <span>{CRIT_TEXT[st.crit]}</span>
              </div>
            </div>
          );
        })()}
    </div>
  );
}
