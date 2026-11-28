import { useEffect, useState } from 'react';
import { FACTION_ART } from '@/art/factionArt';
import { BUILDINGS } from '@/game/data/terrain';
import { UNIT_KINDS, UNITS } from '@/game/data/units';
import { canBuildAt } from '@/game/rules';
import { ctl } from '@/render/active';
import { useGame } from '@/store/gameStore';
import { useBoardUi } from '@/store/boardUi';
import { UnitIcon } from '../art';

function clampPos(sx: number, sy: number, w: number, h: number) {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  return { left: Math.max(6, Math.min(vw - w - 6, sx + 6)), top: Math.max(70, Math.min(vh - h - 6, sy)) };
}

export function ActionMenu() {
  const menu = useBoardUi((s) => s.menu);
  if (!menu) return null;
  const pos = clampPos(menu.sx, menu.sy, 130, 130);
  return (
    <div className="panel menu-pop" style={pos}>
      {menu.canAttack && (
        <button className="btn small" onClick={() => ctl()?.chooseFire()}>
          🎯 Fire
        </button>
      )}
      <button className="btn small" onClick={() => ctl()?.chooseWait()}>
        ✓ Wait
      </button>
      <button className="btn small ghost" onClick={() => ctl()?.cancel()}>
        ✕ Cancel
      </button>
    </div>
  );
}

export function BuildMenu() {
  const bm = useBoardUi((s) => s.buildMenu);
  const state = useGame((s) => s.state)!;
  if (!bm) return null;
  const b = state.buildings.find((x) => x.id === bm.buildingId);
  if (!b || b.owner === null) return null;
  const p = state.players[b.owner];
  const kinds = UNIT_KINDS.filter((k) => UNITS[k].buildable && UNITS[k].unitClass === BUILDINGS[b.kind].produces);
  const pos = clampPos(bm.sx, bm.sy - 40, 360, Math.min(window.innerHeight * 0.7, 70 + kinds.length * 52));
  return (
    <div className="panel build" style={{ ...pos, borderTop: `3px solid ${FACTION_ART[p.faction].palette.primary}` }}>
      <div className="row" style={{ marginBottom: 6 }}>
        <span className="label grow">{BUILDINGS[b.kind].name}</span>
        <span className="gold" style={{ fontWeight: 800 }}>
          {p.funds.toLocaleString()}
        </span>
        <button className="btn small ghost" onClick={() => useBoardUi.getState().set({ buildMenu: null })}>
          ✕
        </button>
      </div>
      {kinds.map((k) => {
        const why = canBuildAt(state, b, k);
        return (
          <button key={k} className="build-item" disabled={!!why} title={why ?? UNITS[k].blurb} onClick={() => ctl()?.build(b.id, k)}>
            <UnitIcon kind={k} faction={p.faction} size={44} />
            <span>
              <b>{UNITS[k].name}</b>
              <small>{UNITS[k].blurb}</small>
            </span>
            <span className="cost">{UNITS[k].cost.toLocaleString()}</span>
          </button>
        );
      })}
    </div>
  );
}

export function Banner() {
  const banner = useBoardUi((s) => s.banner);
  const state = useGame((s) => s.state);
  const [shown, setShown] = useState<number | null>(null);
  useEffect(() => {
    if (!banner) return;
    setShown(banner.id);
    const t = setTimeout(() => setShown(null), 1300);
    return () => clearTimeout(t);
  }, [banner]);
  if (!banner || shown !== banner.id || !state) return null;
  const color = banner.seat !== undefined ? FACTION_ART[state.players[banner.seat].faction].palette.primary : '#5aa0ff';
  return (
    <div className="banner" key={banner.id} style={{ ['--accent' as string]: color } as React.CSSProperties}>
      <div>
        <b>{banner.title.toUpperCase()}</b>
        {banner.subtitle && <span>{banner.subtitle}</span>}
      </div>
    </div>
  );
}

export function Toast() {
  const t = useBoardUi((s) => s.toast);
  const [vis, setVis] = useState<number | null>(null);
  useEffect(() => {
    if (!t) return;
    setVis(t.id);
    const h = setTimeout(() => setVis(null), 2600);
    return () => clearTimeout(h);
  }, [t]);
  if (!t || vis !== t.id) return null;
  return (
    <div className="panel toast" key={t.id}>
      {t.text}
    </div>
  );
}
