import { useEffect, useState } from 'react';
import { FACTION_ART } from '@/art/factionArt';
import { CHARACTERS } from '@/campaign/characters';
import type { Scene } from '@/campaign/types';
import { sfx } from '@/audio/audio';
import { Portrait } from '../art';

/** Click-through dialogue with portraits and a typewriter reveal. */
export function Dialogue({ scene, onDone, dim = false }: { scene: Scene; onDone: () => void; dim?: boolean }) {
  const [i, setI] = useState(0);
  const [chars, setChars] = useState(0);
  const line = scene[i];
  const full = line?.text ?? '';
  useEffect(() => {
    setChars(0);
    if (!line) return;
    let n = 0;
    const id = window.setInterval(() => {
      n += 2;
      setChars(n);
      if (n >= full.length) clearInterval(id);
    }, 16);
    return () => clearInterval(id);
  }, [i, full, line]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        e.stopPropagation();
        advance();
      } else if (e.key === 'Escape') {
        e.stopPropagation();
        onDone();
      }
    };
    window.addEventListener('keydown', key, true);
    return () => window.removeEventListener('keydown', key, true);
  });
  if (!line) return null;
  function advance() {
    if (chars < full.length) {
      setChars(full.length);
      return;
    }
    sfx('click');
    if (i + 1 >= scene.length) onDone();
    else setI(i + 1);
  }
  const ch = line.who === 'narrator' ? null : CHARACTERS[line.who];
  const right = line.side === 'right';
  const accent = ch?.faction ? FACTION_ART[ch.faction].palette.primary : '#8a96b4';
  const portrait = ch ? <Portrait commander={ch.commander} spec={ch.portrait} mood={line.mood ?? 'neutral'} size={120} flip={right} className="portrait" /> : <div />;
  return (
    <>
      {dim && <div className="scene-backdrop" onClick={advance} />}
      <div className="panel dialogue" onClick={advance} style={{ borderTop: `3px solid ${accent}` }}>
        {right ? <div /> : portrait}
        <div style={{ textAlign: right ? 'right' : 'left' }}>
          {ch ? (
            <>
              <div className="who" style={{ color: accent }}>
                {ch.name}
              </div>
              <div className="role">{ch.title}</div>
            </>
          ) : (
            <div className="role">—</div>
          )}
          <div className="text" style={{ fontStyle: ch ? 'normal' : 'italic' }}>
            {full.slice(0, chars)}
          </div>
          <div className="next">
            {i + 1}/{scene.length} · click / space ▸
            <button
              className="btn small ghost"
              style={{ marginLeft: 8 }}
              onClick={(e) => {
                e.stopPropagation();
                onDone();
              }}
            >
              Skip
            </button>
          </div>
        </div>
        {right ? portrait : <div />}
      </div>
    </>
  );
}
