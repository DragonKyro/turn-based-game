// Dev-only harness: freezes battle scenes / portraits / cut-ins for screenshots.
//   preview/battle.html?view=scenes[&t=1.2]   grid of matchups (per-cell default times)
//   preview/battle.html?view=units[&f=vardan] every battle sprite for a few factions
//   preview/battle.html?view=portraits        8 commanders x 8 moods + generic specs
//   preview/battle.html?view=cutin[&t=0.8]    power cut-in frames
import type { BattleInput } from '@/art/api';
import { getBattleSprite, META } from '@/art/battle/units';
import { COMMANDER_PORTRAITS, drawPortrait } from '@/art/portraits';
import type { Mood, PortraitSpec } from '@/art/portraitSpec';
import { BattleScene, PowerCutIn } from '@/render/battle/BattleScene';
import { COMMANDERS, COMMANDER_IDS } from '@/game/data/commanders';
import { FACTION_IDS } from '@/game/data/factions';
import type { FactionId, UnitKind } from '@/game/types';

const q = new URLSearchParams(location.search);
const view = q.get('view') ?? 'scenes';
const tParam = q.get('t');

const canvas = document.getElementById('c') as HTMLCanvasElement;
const W = window.innerWidth;
const H = window.innerHeight;
const dpr = window.devicePixelRatio || 1;
canvas.width = W * dpr;
canvas.height = H * dpr;
canvas.style.width = `${W}px`;
canvas.style.height = `${H}px`;
const ctx = canvas.getContext('2d')!;
ctx.scale(dpr, dpr);
ctx.fillStyle = '#1b1e28';
ctx.fillRect(0, 0, W, H);

function run(scene: { update(dt: number): void }, t: number): void {
  let acc = 0;
  while (acc < t - 1e-6) {
    const dt = Math.min(1 / 60, t - acc);
    scene.update(dt);
    acc += dt;
  }
}

const side = (kind: UnitKind, faction: FactionId, hpBefore: number, hpAfter: number, terrain: BattleInput['attacker']['terrain'], fires: boolean, damage = 30, crit = false, extra: Partial<BattleInput['attacker']> = {}) => ({
  kind,
  faction,
  hpBefore,
  hpAfter,
  terrain,
  damage,
  crit,
  fires,
  ...extra,
});

const SCENES: { input: BattleInput; t: number; label: string }[] = [
  { label: 'rifles vs rifles, plains, counter', t: 0.95, input: { biome: 'temperate', attacker: side('rifles', 'vardan', 100, 64, 'plains', true, 45), defender: side('rifles', 'isenmark', 100, 52, 'plains', true, 36) } },
  { label: 'light tank vs rockets, forest (crit)', t: 0.78, input: { biome: 'temperate', attacker: side('lighttank', 'sahrim', 90, 70, 'road', true, 60, true), defender: side('rockets', 'verdance', 100, 40, 'forest', true, 20) } },
  { label: 'artillery vs heavy tank, snow', t: 1.25, input: { biome: 'snow', attacker: side('artillery', 'kestrel', 100, 100, 'mountain', true, 40), defender: side('heavytank', 'isenmark', 100, 62, 'road', false, 0) } },
  { label: 'gunship vs AA counter, ash', t: 1.95, input: { biome: 'ash', attacker: side('gunship', 'halcyon', 100, 40, 'plains', true, 25), defender: side('antiair', 'ashfall', 100, 72, 'plains', true, 60) } },
  { label: 'fighter vs bomber, desert', t: 0.86, input: { biome: 'desert', attacker: side('fighter', 'corsa', 100, 100, 'plains', true, 100), defender: side('bomber', 'sahrim', 100, 0, 'plains', false, 0) } },
  { label: 'sub vs battleship, tropical', t: 1.12, input: { biome: 'tropical', attacker: side('submarine', 'corsa', 100, 100, 'sea', true, 65), defender: side('battleship', 'vardan', 100, 35, 'sea', false, 0) } },
  { label: 'rifles capture a city', t: 1.4, input: { biome: 'temperate', attacker: side('rifles', 'ashfall', 80, 80, 'plains', true, 30), building: { kind: 'city', faction: 'kestrel', hpBefore: 30, hpAfter: 0, captured: true } } },
  { label: 'commander vs commander', t: 1.05, input: { biome: 'temperate', attacker: side('commander', 'vardan', 100, 70, 'mountain', true, 40, false, { commander: 'calloway' }), defender: side('commander', 'isenmark', 100, 58, 'plains', true, 30, false, { commander: 'vehl', building: 'hq' }) } },
  { label: 'missiles vs destroyer', t: 1.3, input: { biome: 'temperate', attacker: side('missiles', 'halcyon', 100, 100, 'shoal', true, 50), defender: side('destroyer', 'kestrel', 100, 45, 'sea', false, 0) } },
];

if (view === 'perf') {
  // Measure per-frame draw cost at 1280x720 over a full playthrough of every scene.
  const lines: string[] = [];
  let worst = 0;
  for (const pass of [1])
  for (const s of SCENES) {
    const scene = new BattleScene(s.input);
    let frames = 0;
    let total = 0;
    let max = 0;
    let maxAt = 0;
    let first = 0;
    const t0 = performance.now();
    while (!scene.done && frames < 600) {
      scene.update(1 / 60);
      const a = performance.now();
      ctx.save();
      scene.draw(ctx, 1280, 720);
      ctx.restore();
      ctx.getImageData(0, 0, 1, 1); // force the canvas to rasterise this frame now
      const d = performance.now() - a;
      if (frames === 0) first = d;
      if (frames > 2) {
        total += d;
        if (d > max) {
          max = d;
          maxAt = frames / 60;
        }
      }
      frames++;
    }
    worst = Math.max(worst, max);
    lines.push(`p${pass} ${s.label}: ${(frames / 60).toFixed(2)}s, avg ${(total / Math.max(1, frames - 3)).toFixed(2)} ms, max ${max.toFixed(2)} ms @${maxAt.toFixed(2)}s, first ${first.toFixed(1)} ms, setup+run ${(performance.now() - t0).toFixed(0)} ms`);
  }
  ctx.fillStyle = '#1b1e28';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#ffffff';
  ctx.font = '16px monospace';
  lines.forEach((l, i) => ctx.fillText(l, 10, 24 + i * 22));
  ctx.fillText(`worst frame: ${worst.toFixed(2)} ms`, 10, 24 + lines.length * 22);
} else if (view === 'portrait') {
  const id = (q.get('c') ?? 'kastrin') as (typeof COMMANDER_IDS)[number];
  const moods = (q.get('m') ?? 'neutral,angry').split(',') as Mood[];
  const ps = Math.min(W / moods.length, H);
  moods.forEach((m, i) => {
    ctx.save();
    ctx.translate(i * ps, 0);
    ctx.fillStyle = '#2a3040';
    ctx.fillRect(0, 0, ps, ps);
    const over = q.get('o') ? (JSON.parse(q.get('o')!) as Partial<PortraitSpec>) : {};
    drawPortrait(ctx, { ...COMMANDER_PORTRAITS[id], ...over }, m, ps, q.get('plain') ? {} : { commander: id });
    ctx.restore();
  });
} else if (view === 'one') {
  const s = SCENES[Number(q.get('i') ?? 0)];
  const scene = new BattleScene(s.input);
  run(scene, tParam ? Number(tParam) : s.t);
  ctx.fillStyle = '#3a5a3a';
  ctx.fillRect(0, 0, W, H);
  scene.draw(ctx, W, H);
} else if (view === 'scenes') {
  const cols = 3;
  const cw = Math.floor(W / cols);
  const ch = Math.floor(cw * 9 / 16);
  SCENES.forEach((s, i) => {
    const scene = new BattleScene(s.input);
    run(scene, tParam ? Number(tParam) : s.t);
    const x = (i % cols) * cw;
    const y = Math.floor(i / cols) * (ch + 18);
    ctx.save();
    ctx.translate(x, y);
    ctx.beginPath();
    ctx.rect(0, 0, cw, ch);
    ctx.clip();
    scene.draw(ctx, cw, ch);
    ctx.restore();
    ctx.fillStyle = '#c8cce0';
    ctx.font = '12px system-ui';
    ctx.fillText(s.label, x + 6, y + ch + 13);
  });
} else if (view === 'units') {
  const kinds = Object.keys(META) as UnitKind[];
  const factions = (q.get('f')?.split(',') as FactionId[] | undefined) ?? FACTION_IDS;
  const cw = W / kinds.length;
  const rh = H / factions.length;
  factions.forEach((f, r) => {
    kinds.forEach((k, c) => {
      const m = META[k];
      const sc = Math.min(cw / (m.box[2] - m.box[0]), rh / (m.box[3] - m.box[1])) * 0.92;
      const sp = getBattleSprite(k, f, k === 'commander' ? (COMMANDER_IDS.find((id) => COMMANDERS[id].faction === f) ?? 'calloway') : undefined, 0, sc * dpr);
      const ax = c * cw + cw / 2 - ((m.box[0] + m.box[2]) / 2) * sc;
      const ay = r * rh + rh / 2 - ((m.box[1] + m.box[3]) / 2) * sc;
      ctx.fillStyle = (r + c) % 2 ? '#8fb7d8' : '#9dc4e0';
      ctx.fillRect(c * cw, r * rh, cw, rh);
      ctx.drawImage(sp.img, ax + sp.x0 * sc, ay + sp.y0 * sc, sp.w * sc, sp.h * sc);
    });
  });
} else if (view === 'portraits') {
  const moods: Mood[] = ['neutral', 'happy', 'angry', 'sad', 'surprised', 'determined', 'smug', 'worried'];
  const generic: PortraitSpec[] = [
    { skin: '#f3d2b8', hair: { style: 'long', color: '#e0b050' }, eyes: '#3a7ac8', age: 'young', outfit: { style: 'flightsuit', color: '#5a6a4a', trim: '#e0a030' }, headwear: 'goggles' },
    { skin: '#6e4429', hair: { style: 'locs', color: '#1a1412' }, eyes: '#5a3a20', age: 'adult', build: 'broad', outfit: { style: 'civilian', color: '#3a5a8a', trim: '#e8e8e8' }, accessory: 'earpiece' },
    { skin: '#e3b08a', hair: { style: 'mohawk', color: '#c83a3a' }, eyes: '#3a8a5a', facialHair: 'goatee', outfit: { style: 'worker', color: '#4a4240', trim: '#ff6a1f' }, accessory: 'eyepatch' },
    { skin: '#c98e63', hair: { style: 'braids', color: '#2a1b12' }, eyes: '#6a4a2a', age: 'young', outfit: { style: 'naval', color: '#1d2f3f', trim: '#e0e0e0' }, headwear: 'beret' },
    { skin: '#f0c49e', hair: { style: 'bald', color: '#8a8a8a' }, eyes: '#4a6a8a', age: 'elder', facialHair: 'beard', outfit: { style: 'coat', color: '#3a3436' }, accessory: 'monocle' },
    { skin: '#a06a45', hair: { style: 'buzz', color: '#1a1412' }, eyes: '#3a2a1a', build: 'broad', outfit: { style: 'fatigues', color: '#6a5a3a', trim: '#d23a2e' }, headwear: 'helmet' },
    { skin: '#f3d2b8', hair: { style: 'bob', color: '#2a1b12' }, eyes: '#6a4a8a', outfit: { style: 'labcoat', color: '#f4f4f0', trim: '#3a6ac8' }, accessory: 'glasses', headwear: 'none' },
    { skin: '#d9a077', hair: { style: 'short', color: '#4a3a2a' }, eyes: '#4a6a4a', outfit: { style: 'uniform', color: '#5d6b7d', trim: '#bff3ff' }, headwear: 'fur', accessory: 'cigar' },
  ];
  const rows = COMMANDER_IDS.length + 1;
  const ps = Math.min(W / moods.length, H / rows);
  COMMANDER_IDS.forEach((id, r) => {
    moods.forEach((m, c) => {
      ctx.save();
      ctx.translate(c * ps, r * ps);
      ctx.fillStyle = (r + c) % 2 ? '#2a3040' : '#323a4c';
      ctx.fillRect(0, 0, ps, ps);
      drawPortrait(ctx, COMMANDER_PORTRAITS[id], m, ps, { commander: id });
      ctx.restore();
    });
  });
  generic.forEach((spec, c) => {
    ctx.save();
    ctx.translate(c * ps, COMMANDER_IDS.length * ps);
    ctx.fillStyle = '#403a30';
    ctx.fillRect(0, 0, ps, ps);
    drawPortrait(ctx, spec, (['neutral', 'happy', 'angry', 'determined', 'smug', 'worried', 'surprised', 'sad'] as Mood[])[c], ps);
    ctx.restore();
  });
} else if (view === 'cutin') {
  const ids = q.get('c') ? [q.get('c') as (typeof COMMANDER_IDS)[number]] : (['calloway', 'kastrin', 'sarn', 'okal'] as const);
  const cols = ids.length > 1 ? 2 : 1;
  const cw = W / cols;
  const ch = H / Math.ceil(ids.length / cols);
  ids.forEach((id, i) => {
    const c = COMMANDERS[id];
    const cut = new PowerCutIn(id, c.faction, c.power.name, c.power.quote);
    run(cut, tParam ? Number(tParam) : 0.8);
    ctx.save();
    ctx.translate((i % cols) * cw, Math.floor(i / cols) * ch);
    ctx.beginPath();
    ctx.rect(0, 0, cw, ch);
    ctx.clip();
    ctx.fillStyle = '#5a7a4a';
    ctx.fillRect(0, 0, cw, ch);
    cut.draw(ctx, cw, ch);
    ctx.restore();
  });
}
