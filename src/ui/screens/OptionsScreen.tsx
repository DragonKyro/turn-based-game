import { useOptions, type Options } from '@/store/options';
import { useNav } from '@/store/nav';
import { sfx } from '@/audio/audio';

function Seg<T extends string | number>({ value, options, onChange }: { value: T; options: [T, string][]; onChange: (v: T) => void }) {
  return (
    <div className="seg">
      {options.map(([v, label]) => (
        <button key={String(v)} className={v === value ? 'on' : ''} onClick={() => onChange(v)}>
          {label}
        </button>
      ))}
    </div>
  );
}

export default function OptionsScreen() {
  const o = useOptions();
  const nav = useNav();
  const set = (p: Partial<Options>) => o.set(p);
  return (
    <div className="screen">
      <div className="screen-inner">
        <div className="screen-title">
          <button className="btn small" onClick={() => nav.go(nav.back === 'options' ? 'title' : nav.back)}>
            ← Back
          </button>
          <h1>Options</h1>
        </div>
        <div className="panel opts">
          <div className="opt">
            <span>Music volume</span>
            <input type="range" min={0} max={1} step={0.05} value={o.musicVolume} onChange={(e) => set({ musicVolume: Number(e.target.value) })} />
          </div>
          <div className="opt">
            <span>Sound effects</span>
            <input type="range" min={0} max={1} step={0.05} value={o.sfxVolume} onChange={(e) => set({ sfxVolume: Number(e.target.value) })} onMouseUp={() => sfx('select')} />
          </div>
          <div className="opt">
            <span>Battle scenes</span>
            <Seg value={o.battleScenes} options={[['on', 'All'], ['mine', 'Mine only'], ['off', 'Off']]} onChange={(v) => set({ battleScenes: v })} />
          </div>
          <div className="opt">
            <span>Animation speed</span>
            <Seg value={o.animSpeed} options={[[1, '1×'], [1.5, '1.5×'], [2, '2×']]} onChange={(v) => set({ animSpeed: v })} />
          </div>
          <div className="opt">
            <span>Idle animation (bobbing, water)</span>
            <Seg value={o.idleAnim ? 1 : 0} options={[[1, 'On'], [0, 'Off (lightest)']]} onChange={(v) => set({ idleAnim: v === 1 })} />
          </div>
          <div className="opt">
            <span>Render resolution</span>
            <Seg value={o.maxDpr} options={[[1, 'Low'], [1.5, 'Medium'], [2, 'High']]} onChange={(v) => set({ maxDpr: v })} />
          </div>
          <div className="opt">
            <span>Grid lines</span>
            <Seg value={o.grid ? 1 : 0} options={[[1, 'On'], [0, 'Off']]} onChange={(v) => set({ grid: v === 1 })} />
          </div>
        </div>
      </div>
    </div>
  );
}
