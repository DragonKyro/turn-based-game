// Character portraits: a stylised, cel-shaded bust drawn from a PortraitSpec, with eight
// moods. Drawn in a 200 x 200 reference box (light from the upper left), scaled to `size`.
// Commanders get bespoke extra details via opts.commander. Deterministic and cache-friendly:
// callers should render once into an offscreen canvas per (spec, mood, size).
import type { Mood, PortraitSpec } from '@/art/portraitSpec';
import type { CommanderId } from '@/game/types';
import { FACTION_ART } from '@/art/factionArt';
import { drawInsignia, insigniaFg } from '@/art/battle/insignia';
import { type Ctx, circle, ellipse, mix, polyPath, rgba, roundRectPath, shade } from '@/art/battle/util';

export const COMMANDER_PORTRAITS: Record<CommanderId, PortraitSpec> = {
  calloway: {
    skin: '#ecbd98',
    hair: { style: 'ponytail', color: '#8a3b22' },
    eyes: '#5b8a3a',
    age: 'adult',
    build: 'average',
    outfit: { style: 'uniform', color: '#6e4a33', trim: '#d23a2e' },
    headwear: 'headset',
    accessory: 'none',
    note: 'Tanker jacket, red Vardani scarf, comms headset.',
  },
  vehl: {
    skin: '#f0cdb6',
    hair: { style: 'short', color: '#d2d6dc' },
    eyes: '#6a8aa8',
    facialHair: 'mustache',
    age: 'elder',
    build: 'broad',
    outfit: { style: 'officer', color: '#1c2d4a', trim: '#cfd8e6' },
    headwear: 'peaked',
    accessory: 'medals',
    note: 'Greatcoat with white fur collar, row of medals, grey moustache.',
  },
  thale: {
    skin: '#b07a52',
    hair: { style: 'curly', color: '#3a2416' },
    eyes: '#4f8a3a',
    age: 'young',
    build: 'slim',
    outfit: { style: 'fatigues', color: '#4f7a3a', trim: '#e8f27a' },
    headwear: 'none',
    accessory: 'none',
    note: 'Wide ranger hat, freckles, leaf pin.',
  },
  okal: {
    skin: '#7a4a2e',
    hair: { style: 'bun', color: '#1d1410' },
    eyes: '#a8742a',
    age: 'adult',
    build: 'slim',
    outfit: { style: 'suit', color: '#f3e6c4', trim: '#d4a52a' },
    headwear: 'none',
    accessory: 'earring',
    note: 'Elegant suit with gold trim, gold hoops, sun pendant.',
  },
  vasco: {
    skin: '#c98d62',
    hair: { style: 'swept', color: '#5a5048' },
    eyes: '#3a6a7a',
    facialHair: 'beard',
    age: 'older',
    build: 'broad',
    outfit: { style: 'naval', color: '#0d4a50', trim: '#f2cf5a' },
    headwear: 'cap',
    accessory: 'earring',
    note: 'Commodore coat with brass buttons, lucky coin on a cord.',
  },
  sarn: {
    skin: '#eccdb0',
    hair: { style: 'undercut', color: '#1e1a2a' },
    eyes: '#7a7f96',
    age: 'adult',
    build: 'slim',
    outfit: { style: 'labcoat', color: '#dfe3ee', trim: '#8a52d9' },
    headwear: 'none',
    accessory: 'visor',
    note: 'Halcyon high collar with a glowing seam, visor glasses.',
  },
  kastrin: {
    skin: '#c49a74',
    hair: { style: 'short', color: '#3b302b' },
    eyes: '#6a4a32',
    facialHair: 'stubble',
    age: 'older',
    build: 'broad',
    outfit: { style: 'worker', color: '#5b4a3c', trim: '#ff6a1f' },
    headwear: 'none',
    accessory: 'scar',
    note: 'Lattice line-worker jacket, hi-vis stripes, lamp pin, soot.',
  },
  hask: {
    skin: '#efd2bc',
    hair: { style: 'bob', color: '#c9b48a' },
    eyes: '#6a8a9a',
    age: 'older',
    build: 'average',
    outfit: { style: 'officer', color: '#6e737a', trim: '#f07c1e' },
    headwear: 'cap',
    accessory: 'none',
    note: 'Alpine cap with a kestrel feather, orange collar tabs, ledger.',
  },
};

// ---------------------------------------------------------------------------------------

const HX = 100;
const HY = 86;

interface Geo {
  w: number; // half face width
  jaw: number; // jaw control factor
  chin: number; // chin y offset
  ink: string;
  skinShadow: string;
  skinLight: string;
  hairShadow: string;
  hairLight: string;
}

function geometry(spec: PortraitSpec): Geo {
  const build = spec.build ?? 'average';
  const w = build === 'slim' ? 33 : build === 'broad' ? 38 : 35.5;
  const jaw = build === 'broad' ? 0.8 : build === 'slim' ? 0.55 : 0.66;
  const chin = spec.age === 'elder' || spec.age === 'older' ? 49 : spec.age === 'young' ? 45 : 47;
  return {
    w,
    jaw,
    chin,
    ink: mix(shade(spec.skin, -0.7), '#20140f', 0.5),
    skinShadow: mix(shade(spec.skin, -0.2), '#a0485a', 0.12),
    skinLight: shade(spec.skin, 0.25),
    hairShadow: shade(spec.hair.color, -0.38),
    hairLight: shade(spec.hair.color, 0.32),
  };
}

function facePath(ctx: Ctx, g: Geo): void {
  const { w, jaw, chin } = g;
  ctx.moveTo(HX - w, HY - 8);
  ctx.bezierCurveTo(HX - w, HY - 56, HX + w, HY - 56, HX + w, HY - 8);
  ctx.bezierCurveTo(HX + w, HY + 20, HX + w * jaw, HY + chin - 4, HX, HY + chin);
  ctx.bezierCurveTo(HX - w * jaw, HY + chin - 4, HX - w, HY + 20, HX - w, HY - 8);
  ctx.closePath();
}

function stroke(ctx: Ctx, color: string, w: number): void {
  ctx.strokeStyle = color;
  ctx.lineWidth = w;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.stroke();
}

// --- hair ---------------------------------------------------------------------------------

function hairBack(ctx: Ctx, spec: PortraitSpec, g: Geo): void {
  const c = spec.hair.color;
  const w = g.w;
  ctx.fillStyle = c;
  switch (spec.hair.style) {
    case 'long':
      ctx.beginPath();
      ctx.moveTo(HX - w - 8, HY - 20);
      ctx.bezierCurveTo(HX - w - 22, HY + 40, HX - w - 18, HY + 90, HX - w - 4, HY + 104);
      ctx.lineTo(HX + w + 4, HY + 104);
      ctx.bezierCurveTo(HX + w + 18, HY + 90, HX + w + 22, HY + 40, HX + w + 8, HY - 20);
      ctx.closePath();
      ctx.fill();
      stroke(ctx, g.ink, 2.4);
      break;
    case 'bob':
      ctx.beginPath();
      ctx.moveTo(HX - w - 8, HY - 24);
      ctx.bezierCurveTo(HX - w - 16, HY + 10, HX - w - 12, HY + 40, HX - w + 2, HY + 46);
      ctx.lineTo(HX + w - 2, HY + 46);
      ctx.bezierCurveTo(HX + w + 12, HY + 40, HX + w + 16, HY + 10, HX + w + 8, HY - 24);
      ctx.closePath();
      ctx.fill();
      stroke(ctx, g.ink, 2.4);
      break;
    case 'curly': {
      ctx.beginPath();
      const n = 13;
      for (let i = 0; i <= n; i++) {
        const a = Math.PI * 0.95 + (i / n) * Math.PI * 1.1;
        const r = w + 18 + (i % 2) * 5;
        const x = HX + Math.cos(a) * r;
        const y = HY - 10 + Math.sin(a) * (r + 2);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.quadraticCurveTo(HX + Math.cos(a - 0.12) * (r + 10), HY - 10 + Math.sin(a - 0.12) * (r + 12), x, y);
      }
      ctx.lineTo(HX + w + 14, HY + 30);
      ctx.quadraticCurveTo(HX, HY + 40, HX - w - 14, HY + 30);
      ctx.closePath();
      ctx.fill();
      stroke(ctx, g.ink, 2.4);
      break;
    }
    case 'locs':
      for (let i = 0; i < 9; i++) {
        const x = HX - w - 8 + (i * (w * 2 + 16)) / 8;
        ctx.beginPath();
        roundRectPath(ctx, x - 5, HY - 30, 10, 120 - Math.abs(i - 4) * 6, 5);
        ctx.fillStyle = i % 2 ? c : g.hairShadow;
        ctx.fill();
        stroke(ctx, g.ink, 1.8);
      }
      break;
    case 'ponytail':
      ctx.beginPath();
      ctx.moveTo(HX - w + 4, HY + 20);
      ctx.quadraticCurveTo(HX - w - 24, HY + 50, HX - w - 10, HY + 96);
      ctx.quadraticCurveTo(HX - w + 2, HY + 70, HX - w + 14, HY + 40);
      ctx.closePath();
      ctx.fill();
      stroke(ctx, g.ink, 2.2);
      break;
    case 'bun':
      circle(ctx, HX + 6, HY - 56, 17, c);
      ctx.beginPath();
      ctx.arc(HX + 6, HY - 56, 17, 0, Math.PI * 2);
      stroke(ctx, g.ink, 2.2);
      ctx.strokeStyle = g.hairShadow;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(HX + 6, HY - 56, 10, 0.4, 2.6);
      ctx.stroke();
      break;
    case 'braids':
      ctx.beginPath();
      ctx.moveTo(HX - w - 6, HY - 20);
      ctx.quadraticCurveTo(HX - w - 10, HY + 20, HX - w - 2, HY + 34);
      ctx.lineTo(HX + w + 2, HY + 34);
      ctx.quadraticCurveTo(HX + w + 10, HY + 20, HX + w + 6, HY - 20);
      ctx.closePath();
      ctx.fill();
      stroke(ctx, g.ink, 2.2);
      break;
    default:
      break;
  }
}

function hairFront(ctx: Ctx, spec: PortraitSpec, g: Geo): void {
  const c = spec.hair.color;
  const w = g.w;
  const top = HY - 50;
  const style = spec.hair.style;
  if (style === 'bald') {
    ctx.fillStyle = rgba('#ffffff', 0.35);
    ctx.beginPath();
    ctx.ellipse(HX - 12, HY - 38, 12, 6, -0.4, 0, Math.PI * 2);
    ctx.fill();
    // fringe of hair at the sides
    ctx.fillStyle = c;
    for (const sx of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(HX + sx * (w - 2), HY - 4, 6, 14, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    return;
  }
  const cap = (fringeY: number, jag: number, part: number) => {
    ctx.beginPath();
    ctx.moveTo(HX - w - 3, HY - 2);
    ctx.bezierCurveTo(HX - w - 6, top - 14, HX + w + 6, top - 14, HX + w + 3, HY - 2);
    // fringe zigzag from right to left
    const n = 7;
    for (let i = n; i >= 0; i--) {
      const x = HX - w + (i / n) * w * 2;
      const y = fringeY + (i % 2 ? jag : 0) + Math.abs(x - (HX + part)) * 0.1;
      ctx.lineTo(x, y);
    }
    ctx.closePath();
  };
  ctx.fillStyle = c;
  switch (style) {
    case 'buzz': {
      ctx.beginPath();
      ctx.moveTo(HX - w + 1, HY - 12);
      ctx.bezierCurveTo(HX - w, top - 8, HX + w, top - 8, HX + w - 1, HY - 12);
      ctx.quadraticCurveTo(HX, HY - 34, HX - w + 1, HY - 12);
      ctx.fillStyle = rgba(c, 0.92);
      ctx.fill();
      stroke(ctx, g.ink, 2);
      return;
    }
    case 'mohawk': {
      ctx.beginPath();
      ctx.moveTo(HX - w + 1, HY - 12);
      ctx.bezierCurveTo(HX - w, top - 8, HX + w, top - 8, HX + w - 1, HY - 12);
      ctx.quadraticCurveTo(HX, HY - 34, HX - w + 1, HY - 12);
      ctx.fillStyle = rgba(shade(c, -0.2), 0.45);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(HX - 12, HY - 34);
      ctx.lineTo(HX - 8, top - 30);
      ctx.lineTo(HX + 2, top - 20);
      ctx.lineTo(HX + 6, top - 34);
      ctx.lineTo(HX + 14, HY - 34);
      ctx.closePath();
      ctx.fillStyle = c;
      ctx.fill();
      stroke(ctx, g.ink, 2.2);
      return;
    }
    case 'undercut': {
      // shaved sides
      ctx.fillStyle = rgba(shade(c, -0.1), 0.5);
      for (const sx of [-1, 1]) {
        ctx.beginPath();
        ctx.ellipse(HX + sx * (w - 6), HY - 18, 8, 16, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.beginPath();
      ctx.moveTo(HX - w + 4, HY - 22);
      ctx.bezierCurveTo(HX - w - 2, top - 20, HX + w + 10, top - 22, HX + w + 4, HY - 26);
      ctx.quadraticCurveTo(HX + 14, HY - 40, HX - 12, HY - 26);
      ctx.quadraticCurveTo(HX - w + 6, HY - 30, HX - w + 4, HY - 22);
      ctx.fillStyle = c;
      ctx.fill();
      stroke(ctx, g.ink, 2.4);
      break;
    }
    case 'swept': {
      ctx.beginPath();
      ctx.moveTo(HX - w - 3, HY - 4);
      ctx.bezierCurveTo(HX - w - 8, top - 16, HX + w + 10, top - 18, HX + w + 4, HY - 6);
      ctx.quadraticCurveTo(HX + w - 6, HY - 26, HX + 8, HY - 30);
      ctx.quadraticCurveTo(HX - 18, HY - 22, HX - w + 2, HY - 14);
      ctx.closePath();
      ctx.fill();
      stroke(ctx, g.ink, 2.4);
      break;
    }
    case 'curly': {
      ctx.beginPath();
      ctx.moveTo(HX - w - 4, HY - 4);
      ctx.bezierCurveTo(HX - w - 8, top - 14, HX + w + 8, top - 14, HX + w + 4, HY - 4);
      for (let i = 6; i >= 0; i--) {
        const x = HX - w + (i / 6) * w * 2;
        ctx.quadraticCurveTo(x + 6, HY - 18, x, HY - 26 + (i % 2) * 4);
      }
      ctx.closePath();
      ctx.fill();
      stroke(ctx, g.ink, 2.4);
      // curl marks
      ctx.strokeStyle = g.hairShadow;
      ctx.lineWidth = 1.6;
      for (let i = 0; i < 6; i++) {
        ctx.beginPath();
        ctx.arc(HX - w + 8 + i * 11, HY - 40 + (i % 2) * 6, 4, 0.5, 3.6);
        ctx.stroke();
      }
      break;
    }
    case 'bob': {
      cap(HY - 22, 3, 0);
      ctx.fill();
      stroke(ctx, g.ink, 2.4);
      // side panels to the jaw
      for (const sx of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(HX + sx * (w + 3), HY - 6);
        ctx.quadraticCurveTo(HX + sx * (w + 8), HY + 24, HX + sx * (w - 2), HY + 44);
        ctx.lineTo(HX + sx * (w - 9), HY + 40);
        ctx.quadraticCurveTo(HX + sx * (w - 4), HY + 10, HX + sx * (w - 6), HY - 12);
        ctx.closePath();
        ctx.fillStyle = c;
        ctx.fill();
        stroke(ctx, g.ink, 2);
      }
      break;
    }
    case 'long':
    case 'ponytail':
    case 'bun':
    case 'braids':
    case 'locs': {
      // centre/side part with framing locks
      ctx.beginPath();
      ctx.moveTo(HX - w - 3, HY + 6);
      ctx.bezierCurveTo(HX - w - 8, top - 14, HX + w + 8, top - 14, HX + w + 3, HY + 6);
      ctx.quadraticCurveTo(HX + w - 4, HY - 22, HX + 6, HY - 32);
      ctx.quadraticCurveTo(HX - 8, HY - 16, HX - w + 6, HY - 10);
      ctx.quadraticCurveTo(HX - w + 2, HY - 2, HX - w - 3, HY + 6);
      ctx.closePath();
      ctx.fill();
      stroke(ctx, g.ink, 2.4);
      if (style === 'braids') {
        for (const sx of [-1, 1]) {
          for (let k = 0; k < 6; k++) {
            ctx.beginPath();
            ctx.ellipse(HX + sx * (w + 2), HY + 30 + k * 13, 7, 8, sx * 0.3, 0, Math.PI * 2);
            ctx.fillStyle = k % 2 ? c : g.hairShadow;
            ctx.fill();
            stroke(ctx, g.ink, 1.6);
          }
        }
      }
      if (style === 'locs') {
        for (const sx of [-1, 1]) {
          ctx.beginPath();
          roundRectPath(ctx, HX + sx * (w + 1) - 5, HY - 10, 10, 70, 5);
          ctx.fillStyle = c;
          ctx.fill();
          stroke(ctx, g.ink, 1.6);
        }
      }
      break;
    }
    case 'short':
    default: {
      cap(HY - 26, 5, -8);
      ctx.fill();
      stroke(ctx, g.ink, 2.4);
      // sideburns
      ctx.fillStyle = c;
      for (const sx of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(HX + sx * (w + 1), HY - 12);
        ctx.lineTo(HX + sx * (w - 1), HY + 8);
        ctx.lineTo(HX + sx * (w - 6), HY + 6);
        ctx.lineTo(HX + sx * (w - 5), HY - 14);
        ctx.closePath();
        ctx.fill();
      }
    }
  }
  // anime shine: a few short curved highlight strokes following the crown
  {
    ctx.strokeStyle = rgba(g.hairLight, 0.85);
    ctx.lineCap = 'round';
    const R = w - 6;
    const arcs: [number, number, number][] = [[-2.35, -2.05, 3.2], [-1.98, -1.7, 3.2], [-1.62, -1.45, 2.4]];
    for (const [a0, a1, lw] of arcs) {
      ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.arc(HX - 2, HY - 10, R, a0, a1);
      ctx.stroke();
    }
  }
}

// --- face -----------------------------------------------------------------------------------

interface EyeParams {
  open: number;
  innerTilt: number; // + = inner corner lower (angry), - = inner higher (sad)
  lookX: number;
  lookY: number;
  smile: boolean;
  iris: number;
}

const EYES: Record<Mood, EyeParams> = {
  neutral: { open: 1, innerTilt: 0, lookX: 0, lookY: 0, smile: false, iris: 5.4 },
  happy: { open: 1, innerTilt: 0, lookX: 0, lookY: 0, smile: true, iris: 5.4 },
  angry: { open: 0.78, innerTilt: 3, lookX: 0, lookY: 0, smile: false, iris: 5 },
  sad: { open: 0.72, innerTilt: -2.5, lookX: 0, lookY: 2, smile: false, iris: 5.2 },
  surprised: { open: 1.32, innerTilt: 0, lookX: 0, lookY: 0, smile: false, iris: 4.2 },
  determined: { open: 0.86, innerTilt: 1.6, lookX: 0.6, lookY: 0, smile: false, iris: 5.2 },
  smug: { open: 0.55, innerTilt: -0.5, lookX: 1.8, lookY: 0.5, smile: false, iris: 5.2 },
  worried: { open: 1.06, innerTilt: -2, lookX: -0.5, lookY: -0.6, smile: false, iris: 5 },
};

function eye(ctx: Ctx, spec: PortraitSpec, g: Geo, side: -1 | 1, p: EyeParams): void {
  const cx = HX + side * 15.5;
  const cy = HY + 4;
  const ew = 9.5;
  const eh = 6.4 * p.open;
  const inner = cx - side * ew;
  const outer = cx + side * ew;
  const tiltIn = p.innerTilt;
  if (p.smile) {
    ctx.beginPath();
    ctx.moveTo(inner, cy + 2);
    ctx.quadraticCurveTo(cx, cy - 8, outer, cy + 2);
    stroke(ctx, g.ink, 3);
    return;
  }
  const sclera = () => {
    ctx.moveTo(inner, cy + tiltIn * 0.4);
    ctx.quadraticCurveTo(cx, cy - eh * 1.25 + tiltIn * 0.5, outer, cy - 1);
    ctx.quadraticCurveTo(cx + side * 2, cy + eh * 0.95, inner, cy + tiltIn * 0.4);
    ctx.closePath();
  };
  ctx.beginPath();
  sclera();
  ctx.fillStyle = '#fbf8f4';
  ctx.fill();
  ctx.save();
  ctx.beginPath();
  sclera();
  ctx.clip();
  const ix = cx + p.lookX * side * 0 + p.lookX + side * 0.5;
  const iy = cy + p.lookY;
  const iris = spec.eyes ?? '#5a4030';
  circle(ctx, ix, iy, p.iris, iris);
  ctx.fillStyle = shade(iris, -0.45);
  ctx.beginPath();
  ctx.arc(ix, iy, p.iris, Math.PI, Math.PI * 2);
  ctx.fill();
  circle(ctx, ix, iy + 1, p.iris * 0.62, shade(iris, 0.18));
  circle(ctx, ix, iy, p.iris * 0.42, '#140c0a');
  circle(ctx, ix - 1.8, iy - 2, 1.6, '#ffffff');
  circle(ctx, ix + 1.8, iy + 2, 0.8, rgba('#ffffff', 0.8));
  // lid shadow
  ctx.fillStyle = rgba(g.skinShadow, 0.45);
  ctx.fillRect(cx - 12, cy - eh * 1.4, 24, 3);
  ctx.restore();
  // upper lid line, thick with a small wing
  ctx.beginPath();
  ctx.moveTo(inner, cy + tiltIn * 0.4);
  ctx.quadraticCurveTo(cx, cy - eh * 1.25 + tiltIn * 0.5, outer, cy - 1);
  ctx.lineTo(outer + side * 2.4, cy - 2.8);
  stroke(ctx, g.ink, 3);
  ctx.beginPath();
  ctx.moveTo(inner + side * 2, cy + eh * 0.55);
  ctx.quadraticCurveTo(cx + side * 2, cy + eh * 0.95, outer - side * 1, cy + 1.5);
  stroke(ctx, rgba(g.ink, 0.55), 1.2);
  if (spec.age === 'older' || spec.age === 'elder') {
    ctx.beginPath();
    ctx.moveTo(outer + side * 3, cy + 1);
    ctx.lineTo(outer + side * 7, cy - 1);
    ctx.moveTo(outer + side * 3, cy + 3.5);
    ctx.lineTo(outer + side * 7, cy + 4.5);
    stroke(ctx, rgba(g.ink, 0.35), 1);
    ctx.beginPath();
    ctx.moveTo(cx - 6, cy + eh + 3.5);
    ctx.quadraticCurveTo(cx, cy + eh + 5.5, cx + 6, cy + eh + 3.5);
    stroke(ctx, rgba(g.ink, 0.25), 1);
  }
}

function brows(ctx: Ctx, spec: PortraitSpec, g: Geo, mood: Mood, thick: number): void {
  const color = shade(spec.hair.style === 'bald' ? '#5a4a3a' : spec.hair.color, -0.25);
  const by = HY - 9;
  const shapes: Record<Mood, [number, number, number]> = {
    // inner y offset, outer y offset, arch
    neutral: [0, -1, -2],
    happy: [-3, -3, -3],
    angry: [5, -4, 0],
    sad: [-5, 2, -1],
    surprised: [-8, -6, -4],
    determined: [3, -2, -1],
    smug: [-1, -2, -2],
    worried: [-6, 1, -1],
  };
  for (const side of [-1, 1] as const) {
    let [iy, oy, arch] = shapes[mood];
    if (mood === 'smug' && side === -1) {
      iy -= 5;
      oy -= 6;
      arch -= 2;
    }
    const ix = HX + side * 7;
    const ox = HX + side * 26;
    ctx.beginPath();
    ctx.moveTo(ix, by + iy);
    ctx.quadraticCurveTo((ix + ox) / 2, by + (iy + oy) / 2 + arch - 1, ox, by + oy);
    ctx.lineTo(ox - side * 1, by + oy + 2);
    ctx.quadraticCurveTo((ix + ox) / 2, by + (iy + oy) / 2 + arch + thick, ix, by + iy + thick + 0.6);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
    stroke(ctx, rgba(g.ink, 0.6), 1);
  }
}

function mouth(ctx: Ctx, g: Geo, mood: Mood, lips?: string): void {
  const mx = HX + 1;
  const my = HY + 31;
  const dark = '#5a1e22';
  ctx.lineJoin = 'round';
  switch (mood) {
    case 'happy': {
      ctx.beginPath();
      ctx.moveTo(mx - 13, my - 2);
      ctx.quadraticCurveTo(mx, my + 1, mx + 13, my - 2);
      ctx.quadraticCurveTo(mx, my + 16, mx - 13, my - 2);
      ctx.closePath();
      ctx.fillStyle = dark;
      ctx.fill();
      ctx.save();
      ctx.clip();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(mx - 14, my - 3, 28, 4.5);
      ellipse(ctx, mx, my + 10, 7, 4, '#d8606a');
      ctx.restore();
      ctx.beginPath();
      ctx.moveTo(mx - 13, my - 2);
      ctx.quadraticCurveTo(mx, my + 1, mx + 13, my - 2);
      ctx.quadraticCurveTo(mx, my + 16, mx - 13, my - 2);
      stroke(ctx, g.ink, 2);
      break;
    }
    case 'angry': {
      ctx.beginPath();
      ctx.moveTo(mx - 12, my + 3);
      ctx.quadraticCurveTo(mx, my - 4, mx + 12, my + 3);
      ctx.lineTo(mx + 9, my + 8);
      ctx.quadraticCurveTo(mx, my + 5, mx - 9, my + 8);
      ctx.closePath();
      ctx.fillStyle = dark;
      ctx.fill();
      ctx.save();
      ctx.clip();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(mx - 13, my - 4, 26, 5.5);
      ctx.fillRect(mx - 13, my + 5.5, 26, 3);
      ctx.restore();
      ctx.beginPath();
      ctx.moveTo(mx - 12, my + 3);
      ctx.quadraticCurveTo(mx, my - 4, mx + 12, my + 3);
      ctx.lineTo(mx + 9, my + 8);
      ctx.quadraticCurveTo(mx, my + 5, mx - 9, my + 8);
      ctx.closePath();
      stroke(ctx, g.ink, 2);
      break;
    }
    case 'surprised':
      ctx.beginPath();
      ctx.ellipse(mx, my + 3, 5.5, 7, 0, 0, Math.PI * 2);
      ctx.fillStyle = dark;
      ctx.fill();
      stroke(ctx, g.ink, 2);
      break;
    case 'sad':
      ctx.beginPath();
      ctx.moveTo(mx - 9, my + 5);
      ctx.quadraticCurveTo(mx, my - 2, mx + 9, my + 5);
      stroke(ctx, g.ink, 2.2);
      break;
    case 'smug':
      ctx.beginPath();
      ctx.moveTo(mx - 9, my + 2);
      ctx.quadraticCurveTo(mx + 2, my + 5, mx + 11, my - 3);
      stroke(ctx, g.ink, 2.2);
      ctx.beginPath();
      ctx.moveTo(mx + 11, my - 3);
      ctx.lineTo(mx + 13, my - 1);
      stroke(ctx, g.ink, 1.4);
      break;
    case 'worried':
      ctx.beginPath();
      ctx.moveTo(mx - 9, my + 3);
      ctx.quadraticCurveTo(mx - 4, my, mx, my + 3);
      ctx.quadraticCurveTo(mx + 4, my + 6, mx + 9, my + 2);
      stroke(ctx, g.ink, 2);
      break;
    case 'determined':
      ctx.beginPath();
      ctx.moveTo(mx - 10, my + 2);
      ctx.quadraticCurveTo(mx, my + 0.5, mx + 10, my + 2.5);
      stroke(ctx, g.ink, 2.4);
      ctx.beginPath();
      ctx.moveTo(mx + 10, my + 2.5);
      ctx.lineTo(mx + 12, my + 4.5);
      stroke(ctx, rgba(g.ink, 0.6), 1.2);
      break;
    case 'neutral':
    default:
      ctx.beginPath();
      ctx.moveTo(mx - 9, my + 2);
      ctx.quadraticCurveTo(mx, my + 4, mx + 9, my + 1.5);
      stroke(ctx, g.ink, 2.2);
  }
  if (lips && mood !== 'happy' && mood !== 'angry' && mood !== 'surprised') {
    ctx.beginPath();
    ctx.ellipse(mx, my + 5.5, 7, 2.6, 0, 0, Math.PI * 2);
    ctx.fillStyle = rgba(lips, 0.85);
    ctx.fill();
  }
  // shadow under the lip
  ctx.fillStyle = rgba(g.skinShadow, 0.5);
  ctx.beginPath();
  ctx.ellipse(mx, my + 11, 5, 1.6, 0, 0, Math.PI * 2);
  ctx.fill();
}

function facialHair(ctx: Ctx, spec: PortraitSpec, g: Geo): void {
  const fh = spec.facialHair ?? 'none';
  if (fh === 'none') return;
  const c = shade(spec.hair.color, -0.08);
  const w = g.w;
  if (fh === 'stubble') {
    ctx.save();
    ctx.beginPath();
    facePath(ctx, g);
    ctx.clip();
    const sg = ctx.createLinearGradient(0, HY + 20, 0, HY + 44);
    sg.addColorStop(0, rgba(shade(spec.hair.color, -0.2), 0));
    sg.addColorStop(1, rgba(shade(spec.hair.color, -0.2), 0.3));
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.moveTo(HX - w, HY + 26);
    ctx.quadraticCurveTo(HX - 14, HY + 20, HX, HY + 24);
    ctx.quadraticCurveTo(HX + 14, HY + 20, HX + w, HY + 26);
    ctx.lineTo(HX + w, HY + 60);
    ctx.lineTo(HX - w, HY + 60);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    return;
  }
  if (fh === 'beard') {
    ctx.beginPath();
    ctx.moveTo(HX - w + 1, HY + 2);
    ctx.quadraticCurveTo(HX - w + 2, HY + 38, HX, HY + g.chin + 9);
    ctx.quadraticCurveTo(HX + w - 2, HY + 38, HX + w - 1, HY + 2);
    ctx.lineTo(HX + w - 5, HY + 6);
    ctx.quadraticCurveTo(HX + w - 8, HY + 24, HX + 13, HY + 27);
    ctx.quadraticCurveTo(HX, HY + 25, HX - 13, HY + 27);
    ctx.quadraticCurveTo(HX - w + 8, HY + 24, HX - w + 5, HY + 6);
    ctx.closePath();
    ctx.fillStyle = c;
    ctx.fill();
    stroke(ctx, g.ink, 2);
    ctx.strokeStyle = rgba(shade(c, 0.3), 0.6);
    ctx.lineWidth = 1.2;
    for (let i = -3; i <= 3; i++) {
      ctx.beginPath();
      ctx.moveTo(HX + i * 7, HY + 30);
      ctx.lineTo(HX + i * 6, HY + 42 - Math.abs(i) * 2);
      ctx.stroke();
    }
  }
  if (fh === 'beard' || fh === 'mustache') {
    ctx.beginPath();
    ctx.moveTo(HX - 15, HY + 30);
    ctx.quadraticCurveTo(HX - 8, HY + 20, HX + 1, HY + 25);
    ctx.quadraticCurveTo(HX + 10, HY + 20, HX + 17, HY + 30);
    ctx.quadraticCurveTo(HX + 8, HY + 28, HX + 1, HY + 29);
    ctx.quadraticCurveTo(HX - 7, HY + 28, HX - 15, HY + 30);
    ctx.closePath();
    ctx.fillStyle = c;
    ctx.fill();
    stroke(ctx, g.ink, 1.8);
  }
  if (fh === 'goatee') {
    ctx.beginPath();
    ctx.moveTo(HX - 8, HY + 38);
    ctx.quadraticCurveTo(HX, HY + g.chin + 8, HX + 8, HY + 38);
    ctx.quadraticCurveTo(HX, HY + 42, HX - 8, HY + 38);
    ctx.fillStyle = c;
    ctx.fill();
    stroke(ctx, g.ink, 1.6);
  }
}

// --- body / outfit ------------------------------------------------------------------------

function body(ctx: Ctx, spec: PortraitSpec, g: Geo): void {
  const o = spec.outfit;
  const build = spec.build ?? 'average';
  const sw = build === 'broad' ? 92 : build === 'slim' ? 78 : 85;
  const base = o.color;
  const trim = o.trim ?? shade(base, 0.35);
  const top = 154;
  const outline = mix(shade(base, -0.65), '#14100c', 0.4);
  // neck
  ctx.beginPath();
  ctx.moveTo(HX - 13, HY + 30);
  ctx.lineTo(HX - 14, top + 6);
  ctx.lineTo(HX + 14, top + 6);
  ctx.lineTo(HX + 13, HY + 30);
  ctx.closePath();
  ctx.fillStyle = spec.skin;
  ctx.fill();
  ctx.fillStyle = g.skinShadow;
  ctx.beginPath();
  ctx.moveTo(HX - 13, HY + 34);
  ctx.quadraticCurveTo(HX, HY + 54, HX + 13, HY + 34);
  ctx.lineTo(HX + 14, HY + 58);
  ctx.lineTo(HX - 14, HY + 58);
  ctx.closePath();
  ctx.fill();
  // shoulders
  const shoulders = () => {
    ctx.moveTo(HX - sw - 14, 202);
    ctx.quadraticCurveTo(HX - sw - 8, top + 12, HX - sw + 24, top + 2);
    ctx.quadraticCurveTo(HX - 30, top - 6, HX - 14, top - 2);
    ctx.lineTo(HX + 14, top - 2);
    ctx.quadraticCurveTo(HX + 30, top - 6, HX + sw - 24, top + 2);
    ctx.quadraticCurveTo(HX + sw + 8, top + 12, HX + sw + 14, 202);
    ctx.closePath();
  };
  ctx.beginPath();
  shoulders();
  ctx.fillStyle = base;
  ctx.fill();
  ctx.save();
  ctx.beginPath();
  shoulders();
  ctx.clip();
  ctx.fillStyle = rgba('#ffffff', 0.16);
  ctx.beginPath();
  ctx.ellipse(HX - sw * 0.6, top + 10, 34, 12, -0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = rgba(shade(base, -0.6), 0.35);
  ctx.beginPath();
  ctx.moveTo(HX + 18, top);
  ctx.quadraticCurveTo(HX + sw * 0.7, top + 30, HX + sw + 20, 202);
  ctx.lineTo(HX + 18, 202);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.beginPath();
  shoulders();
  stroke(ctx, outline, 2.6);

  const collarV = (depth: number, inner: string) => {
    ctx.beginPath();
    ctx.moveTo(HX - 18, top - 2);
    ctx.lineTo(HX, top + depth);
    ctx.lineTo(HX + 18, top - 2);
    ctx.closePath();
    ctx.fillStyle = inner;
    ctx.fill();
    stroke(ctx, outline, 2);
  };
  const lapels = (color: string, w = 26, depth = 44) => {
    for (const sx of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(HX + sx * 16, top - 4);
      ctx.lineTo(HX + sx * (w + 8), top + 10);
      ctx.lineTo(HX + sx * (w - 2), top + 18);
      ctx.lineTo(HX + sx * 2, top + depth);
      ctx.lineTo(HX + sx * 4, top + 6);
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
      stroke(ctx, outline, 1.8);
    }
  };
  const buttons = (x: number, n: number, color: string, from = top + 16) => {
    for (let i = 0; i < n; i++) circle(ctx, x, from + i * 11, 2.6, color, outline, 1);
  };
  switch (o.style) {
    case 'uniform': {
      collarV(16, shade(base, -0.3));
      // standing collar tabs
      for (const sx of [-1, 1]) {
        ctx.beginPath();
        polyPath(ctx, [[HX + sx * 14, top - 6], [HX + sx * 30, top + 2], [HX + sx * 24, top + 12], [HX + sx * 6, top + 6]]);
        ctx.fillStyle = shade(base, 0.08);
        ctx.fill();
        stroke(ctx, outline, 1.8);
        ctx.fillStyle = trim;
        ctx.fillRect(HX + sx * 20 - 3, top + 2, 6, 3);
      }
      buttons(HX, 3, shade(trim, 0.1), top + 22);
      for (const sx of [-1, 1]) {
        ctx.fillStyle = trim;
        ctx.fillRect(HX + sx * (sw - 30) - 11, top + 2, 22, 5);
      }
      break;
    }
    case 'officer': {
      collarV(30, '#f4f2ee');
      ctx.beginPath();
      polyPath(ctx, [[HX - 4, top + 6], [HX + 4, top + 6], [HX + 6, top + 36], [HX, top + 42], [HX - 6, top + 36]]);
      ctx.fillStyle = shade(base, -0.35);
      ctx.fill();
      lapels(shade(base, 0.12), 28, 46);
      for (const sx of [-1, 1]) {
        ctx.beginPath();
        roundRectPath(ctx, HX + sx * (sw - 30) - 14, top - 1, 28, 8, 3);
        ctx.fillStyle = trim;
        ctx.fill();
        stroke(ctx, outline, 1.4);
      }
      // braid cord
      ctx.strokeStyle = '#f2cf5a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(HX - sw + 26, top + 6);
      ctx.quadraticCurveTo(HX - 40, top + 34, HX - 22, top + 26);
      ctx.stroke();
      break;
    }
    case 'fatigues': {
      collarV(14, shade(base, -0.4));
      ctx.fillStyle = rgba(shade(base, -0.3), 0.6);
      for (let i = 0; i < 6; i++) {
        ctx.beginPath();
        ctx.ellipse(HX - 60 + i * 24, top + 26 + (i % 2) * 14, 10, 6, i, 0, Math.PI * 2);
        ctx.fill();
      }
      for (const sx of [-1, 1]) {
        ctx.beginPath();
        roundRectPath(ctx, HX + sx * 34 - 12, top + 22, 24, 18, 3);
        ctx.fillStyle = shade(base, 0.06);
        ctx.fill();
        stroke(ctx, outline, 1.6);
      }
      ctx.fillStyle = trim;
      ctx.fillRect(HX - sw + 18, top + 14, 14, 5);
      break;
    }
    case 'suit': {
      collarV(38, '#fbfaf6');
      lapels(shade(base, -0.08), 30, 50);
      ctx.strokeStyle = trim;
      ctx.lineWidth = 1.8;
      for (const sx of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(HX + sx * 16, top - 3);
        ctx.lineTo(HX + sx * 37, top + 10);
        ctx.stroke();
      }
      ctx.fillStyle = trim;
      ctx.beginPath();
      polyPath(ctx, [[HX + 40, top + 24], [HX + 52, top + 22], [HX + 50, top + 28], [HX + 42, top + 29]]);
      ctx.fill();
      break;
    }
    case 'labcoat': {
      collarV(26, shade(spec.outfit.trim ?? '#3b3f52', -0.4));
      lapels(shade(base, -0.06), 30, 50);
      ctx.fillStyle = trim;
      for (const sx of [-1, 1]) ctx.fillRect(HX + sx * 8 - 1, top + 30, 2, 22);
      break;
    }
    case 'worker': {
      collarV(10, shade(base, -0.35));
      for (const sx of [-1, 1]) {
        ctx.beginPath();
        polyPath(ctx, [[HX + sx * 14, top - 6], [HX + sx * 34, top], [HX + sx * 30, top + 12], [HX + sx * 10, top + 6]]);
        ctx.fillStyle = shade(base, -0.15);
        ctx.fill();
        stroke(ctx, outline, 1.8);
      }
      ctx.fillStyle = trim;
      ctx.fillRect(HX - sw, top + 30, sw * 2, 7);
      ctx.fillStyle = '#d9d2c4';
      ctx.fillRect(HX - sw, top + 38, sw * 2, 3);
      ctx.strokeStyle = shade(base, -0.5);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(HX + 2, top + 6);
      ctx.lineTo(HX + 2, 202);
      ctx.stroke();
      break;
    }
    case 'flightsuit': {
      collarV(12, shade(base, -0.3));
      ctx.strokeStyle = shade(base, -0.5);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(HX, top + 8);
      ctx.lineTo(HX, 202);
      ctx.stroke();
      for (const sx of [-1, 1]) {
        ctx.beginPath();
        ctx.arc(HX + sx * (sw - 34), top + 22, 9, 0, Math.PI * 2);
        ctx.fillStyle = trim;
        ctx.fill();
        stroke(ctx, outline, 1.4);
      }
      break;
    }
    case 'naval': {
      ctx.beginPath();
      roundRectPath(ctx, HX - 20, top - 8, 40, 14, 4);
      ctx.fillStyle = shade(base, -0.1);
      ctx.fill();
      stroke(ctx, outline, 1.8);
      ctx.fillStyle = trim;
      ctx.fillRect(HX - 20, top + 2, 40, 2);
      for (const sx of [-1, 1]) buttons(HX + sx * 16, 4, trim, top + 16);
      for (const sx of [-1, 1]) {
        ctx.beginPath();
        roundRectPath(ctx, HX + sx * (sw - 30) - 14, top - 1, 28, 8, 3);
        ctx.fillStyle = shade(base, -0.2);
        ctx.fill();
        stroke(ctx, outline, 1.2);
        ctx.fillStyle = trim;
        ctx.fillRect(HX + sx * (sw - 30) - 12, top + 2, 24, 2);
      }
      break;
    }
    case 'coat': {
      for (const sx of [-1, 1]) {
        ctx.beginPath();
        polyPath(ctx, [[HX + sx * 12, top - 16], [HX + sx * 40, top - 2], [HX + sx * 36, top + 20], [HX + sx * 4, top + 30]]);
        ctx.fillStyle = shade(base, 0.08);
        ctx.fill();
        stroke(ctx, outline, 1.8);
      }
      break;
    }
    case 'civilian':
    default: {
      ctx.beginPath();
      ctx.moveTo(HX - 22, top - 2);
      ctx.quadraticCurveTo(HX, top + 18, HX + 22, top - 2);
      stroke(ctx, outline, 2.4);
      ctx.strokeStyle = trim;
      ctx.lineWidth = 1.6;
      for (const sx of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(HX + sx * 8, top + 8);
        ctx.lineTo(HX + sx * 9, top + 30);
        ctx.stroke();
      }
    }
  }
}

// --- headwear & accessories --------------------------------------------------------------

function headwearBack(ctx: Ctx, spec: PortraitSpec, g: Geo): void {
  if (spec.headwear !== 'hood' && spec.headwear !== 'fur') return;
  const w = g.w;
  const c = spec.headwear === 'fur' ? shade(spec.outfit.color, 0.05) : spec.outfit.trim ?? spec.outfit.color;
  ctx.beginPath();
  ctx.moveTo(HX - w - 16, HY + 54);
  ctx.bezierCurveTo(HX - w - 26, HY - 70, HX + w + 26, HY - 70, HX + w + 16, HY + 54);
  ctx.closePath();
  ctx.fillStyle = c;
  ctx.fill();
  stroke(ctx, g.ink, 2.4);
}

function headwear(ctx: Ctx, spec: PortraitSpec, g: Geo): void {
  const w = g.w;
  const hw = spec.headwear ?? 'none';
  const base = spec.outfit.color;
  const trim = spec.outfit.trim ?? '#f2cf5a';
  const ink = g.ink;
  switch (hw) {
    case 'beret':
      ctx.beginPath();
      ctx.ellipse(HX - 6, HY - 44, w + 14, 15, -0.18, 0, Math.PI * 2);
      ctx.fillStyle = shade(base, -0.05);
      ctx.fill();
      stroke(ctx, ink, 2.4);
      ctx.fillStyle = shade(base, -0.35);
      ctx.fillRect(HX - w - 2, HY - 36, w * 2 + 4, 5);
      circle(ctx, HX + 16, HY - 42, 5, trim, ink, 1.4);
      break;
    case 'cap':
      ctx.beginPath();
      ctx.moveTo(HX - w - 2, HY - 26);
      ctx.bezierCurveTo(HX - w, HY - 72, HX + w, HY - 72, HX + w + 2, HY - 26);
      ctx.closePath();
      ctx.fillStyle = shade(base, -0.05);
      ctx.fill();
      stroke(ctx, ink, 2.4);
      ctx.beginPath();
      ctx.moveTo(HX - w - 6, HY - 26);
      ctx.quadraticCurveTo(HX, HY - 14, HX + w + 6, HY - 26);
      ctx.quadraticCurveTo(HX, HY - 32, HX - w - 6, HY - 26);
      ctx.fillStyle = shade(base, -0.4);
      ctx.fill();
      stroke(ctx, ink, 2);
      ctx.fillStyle = trim;
      ctx.fillRect(HX - w, HY - 33, w * 2, 3.5);
      break;
    case 'peaked':
      ctx.beginPath();
      ctx.moveTo(HX - w - 2, HY - 28);
      ctx.lineTo(HX - w - 12, HY - 54);
      ctx.quadraticCurveTo(HX, HY - 74, HX + w + 12, HY - 54);
      ctx.lineTo(HX + w + 2, HY - 28);
      ctx.closePath();
      ctx.fillStyle = base;
      ctx.fill();
      stroke(ctx, ink, 2.4);
      ctx.fillStyle = shade(base, -0.4);
      ctx.fillRect(HX - w - 2, HY - 38, w * 2 + 4, 10);
      ctx.fillStyle = trim;
      ctx.fillRect(HX - w - 2, HY - 38, w * 2 + 4, 2);
      ctx.beginPath();
      ctx.moveTo(HX - w, HY - 28);
      ctx.quadraticCurveTo(HX, HY - 16, HX + w, HY - 28);
      ctx.quadraticCurveTo(HX, HY - 24, HX - w, HY - 28);
      ctx.fillStyle = '#16181e';
      ctx.fill();
      stroke(ctx, ink, 1.8);
      circle(ctx, HX, HY - 48, 7, '#f2cf5a', ink, 1.6);
      break;
    case 'helmet':
      ctx.beginPath();
      ctx.moveTo(HX - w - 8, HY - 14);
      ctx.bezierCurveTo(HX - w - 8, HY - 76, HX + w + 8, HY - 76, HX + w + 8, HY - 14);
      ctx.quadraticCurveTo(HX, HY - 26, HX - w - 8, HY - 14);
      ctx.fillStyle = shade(base, -0.05);
      ctx.fill();
      stroke(ctx, ink, 2.4);
      ctx.fillStyle = rgba('#ffffff', 0.25);
      ctx.beginPath();
      ctx.ellipse(HX - 14, HY - 52, 12, 6, -0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = shade(base, -0.5);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(HX - w - 4, HY - 12);
      ctx.lineTo(HX - w + 6, HY + 36);
      ctx.moveTo(HX + w + 4, HY - 12);
      ctx.lineTo(HX + w - 6, HY + 36);
      ctx.stroke();
      break;
    case 'hood':
      ctx.beginPath();
      ctx.moveTo(HX - w - 10, HY + 50);
      ctx.bezierCurveTo(HX - w - 20, HY - 66, HX + w + 20, HY - 66, HX + w + 10, HY + 50);
      ctx.lineTo(HX + w + 2, HY + 50);
      ctx.bezierCurveTo(HX + w + 8, HY - 52, HX - w - 8, HY - 52, HX - w - 2, HY + 50);
      ctx.closePath();
      ctx.fillStyle = shade(spec.outfit.trim ?? spec.outfit.color, -0.08);
      ctx.fill();
      stroke(ctx, ink, 2.2);
      break;
    case 'fur': {
      ctx.beginPath();
      ctx.moveTo(HX - w - 8, HY - 22);
      ctx.bezierCurveTo(HX - w - 14, HY - 86, HX + w + 14, HY - 86, HX + w + 8, HY - 22);
      ctx.closePath();
      ctx.fillStyle = shade(base, 0.05);
      ctx.fill();
      stroke(ctx, ink, 2.2);
      ctx.beginPath();
      roundRectPath(ctx, HX - w - 12, HY - 34, w * 2 + 24, 16, 8);
      ctx.fillStyle = '#efe6da';
      ctx.fill();
      stroke(ctx, ink, 2);
      break;
    }
    case 'bandana':
      ctx.beginPath();
      ctx.moveTo(HX - w - 2, HY - 26);
      ctx.quadraticCurveTo(HX, HY - 40, HX + w + 2, HY - 26);
      ctx.lineTo(HX + w + 1, HY - 16);
      ctx.quadraticCurveTo(HX, HY - 30, HX - w - 1, HY - 16);
      ctx.closePath();
      ctx.fillStyle = trim;
      ctx.fill();
      stroke(ctx, ink, 2);
      ctx.beginPath();
      polyPath(ctx, [[HX + w, HY - 22], [HX + w + 18, HY - 30], [HX + w + 14, HY - 14]]);
      ctx.fill();
      stroke(ctx, ink, 1.6);
      break;
    case 'headset':
      ctx.beginPath();
      ctx.arc(HX, HY - 8, w + 7, Math.PI * 1.05, Math.PI * 1.95);
      stroke(ctx, '#2e3136', 5);
      for (const sx of [-1, 1]) {
        ctx.beginPath();
        roundRectPath(ctx, HX + sx * (w + 4) - 7, HY - 10, 14, 24, 6);
        ctx.fillStyle = '#2e3136';
        ctx.fill();
        stroke(ctx, ink, 1.8);
        circle(ctx, HX + sx * (w + 4), HY + 2, 3, trim);
      }
      ctx.beginPath();
      ctx.moveTo(HX - w - 4, HY + 10);
      ctx.quadraticCurveTo(HX - w + 2, HY + 36, HX - 14, HY + 34);
      stroke(ctx, '#2e3136', 2.4);
      circle(ctx, HX - 13, HY + 34, 3.2, '#2e3136');
      break;
    case 'goggles':
      ctx.strokeStyle = '#2e2a26';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(HX - w - 2, HY - 26);
      ctx.lineTo(HX + w + 2, HY - 26);
      ctx.stroke();
      for (const sx of [-1, 1]) {
        ctx.beginPath();
        ctx.ellipse(HX + sx * 13, HY - 28, 10, 8, 0, 0, Math.PI * 2);
        ctx.fillStyle = '#4a4440';
        ctx.fill();
        stroke(ctx, ink, 1.8);
        ctx.beginPath();
        ctx.ellipse(HX + sx * 13, HY - 28, 7, 5.5, 0, 0, Math.PI * 2);
        ctx.fillStyle = '#8fd0f5';
        ctx.fill();
        circle(ctx, HX + sx * 13 - 2, HY - 30, 1.6, '#ffffff');
      }
      break;
    case 'tricorn':
      ctx.beginPath();
      ctx.moveTo(HX - w - 22, HY - 32);
      ctx.quadraticCurveTo(HX, HY - 22, HX + w + 22, HY - 32);
      ctx.quadraticCurveTo(HX + w, HY - 50, HX + 10, HY - 72);
      ctx.quadraticCurveTo(HX, HY - 60, HX - 10, HY - 72);
      ctx.quadraticCurveTo(HX - w, HY - 50, HX - w - 22, HY - 32);
      ctx.fillStyle = shade(base, -0.2);
      ctx.fill();
      stroke(ctx, ink, 2.4);
      ctx.strokeStyle = trim;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(HX - w - 18, HY - 33);
      ctx.quadraticCurveTo(HX, HY - 25, HX + w + 18, HY - 33);
      ctx.stroke();
      break;
    case 'scarf':
      ctx.beginPath();
      ctx.moveTo(HX - 30, 150);
      ctx.quadraticCurveTo(HX, 172, HX + 30, 150);
      ctx.lineTo(HX + 26, 164);
      ctx.quadraticCurveTo(HX, 184, HX - 26, 164);
      ctx.closePath();
      ctx.fillStyle = trim;
      ctx.fill();
      stroke(ctx, ink, 2);
      break;
    default:
      break;
  }
}

function accessory(ctx: Ctx, spec: PortraitSpec, g: Geo): void {
  const a = spec.accessory ?? 'none';
  const ink = g.ink;
  const w = g.w;
  switch (a) {
    case 'glasses':
      for (const sx of [-1, 1]) {
        ctx.beginPath();
        roundRectPath(ctx, HX + sx * 15.5 - 11, HY - 3, 22, 15, 4);
        ctx.fillStyle = 'rgba(200,230,255,0.18)';
        ctx.fill();
        stroke(ctx, '#2a2a30', 2.2);
      }
      ctx.beginPath();
      ctx.moveTo(HX - 4.5, HY + 2);
      ctx.lineTo(HX + 4.5, HY + 2);
      stroke(ctx, '#2a2a30', 2);
      break;
    case 'visor': {
      ctx.beginPath();
      roundRectPath(ctx, HX - 30, HY - 3, 60, 13, 4);
      ctx.fillStyle = rgba('#5ef2ff', 0.38);
      ctx.fill();
      stroke(ctx, '#1a1a24', 2.2);
      ctx.fillStyle = rgba('#ffffff', 0.65);
      ctx.fillRect(HX - 26, HY - 1, 18, 2);
      ctx.fillStyle = '#5ef2ff';
      ctx.fillRect(HX - 30, HY + 10, 60, 1.2);
      break;
    }
    case 'eyepatch':
      ctx.beginPath();
      ctx.moveTo(HX - w - 2, HY - 16);
      ctx.lineTo(HX + w + 2, HY + 4);
      stroke(ctx, '#1a1614', 2.4);
      ctx.beginPath();
      ctx.ellipse(HX + 15.5, HY + 4, 11, 9, 0.1, 0, Math.PI * 2);
      ctx.fillStyle = '#1a1614';
      ctx.fill();
      break;
    case 'scar':
      ctx.beginPath();
      ctx.moveTo(HX + 18, HY - 20);
      ctx.lineTo(HX + 29, HY + 22);
      stroke(ctx, rgba('#a04a4a', 0.55), 2.2);
      for (let i = 0; i < 4; i++) {
        const t = i / 3;
        const x = HX + 18 + 11 * t;
        const y = HY - 20 + 42 * t;
        ctx.beginPath();
        ctx.moveTo(x - 3, y + 1);
        ctx.lineTo(x + 3, y - 1);
        stroke(ctx, rgba('#8a3a3a', 0.6), 1.2);
      }
      break;
    case 'earpiece':
      circle(ctx, HX - w - 2, HY + 6, 4, '#2e3136', ink, 1.2);
      ctx.beginPath();
      ctx.moveTo(HX - w - 2, HY + 10);
      ctx.quadraticCurveTo(HX - w - 4, HY + 30, HX - w + 2, HY + 44);
      stroke(ctx, '#d8d8d8', 1.2);
      break;
    case 'monocle':
      ctx.beginPath();
      ctx.arc(HX + 15.5, HY + 4, 11, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(200,230,255,0.15)';
      ctx.fill();
      stroke(ctx, '#c8a24a', 2.2);
      ctx.beginPath();
      ctx.moveTo(HX + 26, HY + 6);
      ctx.quadraticCurveTo(HX + 32, HY + 40, HX + 24, HY + 64);
      stroke(ctx, '#c8a24a', 1.2);
      break;
    case 'cigar':
      ctx.beginPath();
      roundRectPath(ctx, HX + 6, HY + 30, 22, 5, 2);
      ctx.fillStyle = '#6a4a2a';
      ctx.fill();
      stroke(ctx, ink, 1.2);
      circle(ctx, HX + 28, HY + 32.5, 2.4, '#ff8a3a');
      break;
    case 'medals': {
      const cols = ['#ffd34d', '#cfd8e6', '#d23a2e', '#4a8ad8'];
      cols.forEach((c, i) => {
        const x = HX - 56 + i * 11;
        ctx.fillStyle = i % 2 ? '#3a5aa8' : '#a83a3a';
        ctx.fillRect(x - 4, 172, 8, 9);
        circle(ctx, x, 186, 4, c, ink, 1);
      });
      break;
    }
    case 'mask':
      ctx.beginPath();
      ctx.moveTo(HX - w + 2, HY + 14);
      ctx.quadraticCurveTo(HX, HY + 8, HX + w - 2, HY + 14);
      ctx.quadraticCurveTo(HX + w - 6, HY + 44, HX, HY + g.chin + 2);
      ctx.quadraticCurveTo(HX - w + 6, HY + 44, HX - w + 2, HY + 14);
      ctx.fillStyle = '#3a3436';
      ctx.fill();
      stroke(ctx, ink, 2);
      circle(ctx, HX - 10, HY + 34, 5, '#5a5052', ink, 1);
      circle(ctx, HX + 10, HY + 34, 5, '#5a5052', ink, 1);
      break;
    case 'earring':
      for (const sx of [-1, 1]) {
        ctx.beginPath();
        ctx.arc(HX + sx * (w + 1), HY + 18, 4.5, 0, Math.PI * 2);
        stroke(ctx, '#f2cf5a', 2);
      }
      break;
    default:
      break;
  }
}

function moodExtras(ctx: Ctx, mood: Mood, g: Geo): void {
  if (mood === 'worried' || mood === 'surprised') {
    ctx.beginPath();
    ctx.moveTo(HX + g.w + 6, HY - 26);
    ctx.quadraticCurveTo(HX + g.w + 12, HY - 12, HX + g.w + 6, HY - 8);
    ctx.quadraticCurveTo(HX + g.w, HY - 12, HX + g.w + 6, HY - 26);
    ctx.fillStyle = 'rgba(170,220,255,0.9)';
    ctx.fill();
    stroke(ctx, rgba('#3a6a9a', 0.8), 1.2);
  }
  if (mood === 'angry') {
    ctx.strokeStyle = '#d23a2e';
    ctx.lineWidth = 2.4;
    const x = HX - g.w + 2;
    const y = HY - 40;
    ctx.beginPath();
    ctx.moveTo(x - 6, y - 2);
    ctx.quadraticCurveTo(x - 1, y - 1, x - 2, y - 6);
    ctx.moveTo(x + 2, y - 6);
    ctx.quadraticCurveTo(x + 1, y - 1, x + 6, y - 2);
    ctx.moveTo(x + 6, y + 2);
    ctx.quadraticCurveTo(x + 1, y + 1, x + 2, y + 6);
    ctx.moveTo(x - 2, y + 6);
    ctx.quadraticCurveTo(x - 1, y + 1, x - 6, y + 2);
    ctx.stroke();
  }
  if (mood === 'happy' || mood === 'smug') {
    ctx.fillStyle = 'rgba(240,110,110,0.28)';
    for (const sx of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(HX + sx * 22, HY + 20, 7, 3.5, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

// --- commander bespoke ---------------------------------------------------------------------

function bespokeBack(ctx: Ctx, id: CommanderId, spec: PortraitSpec, g: Geo): void {
  if (id === 'vehl') {
    // white fur collar: scalloped clumps along the neckline, neck left clear
    const fur = '#eef2f7';
    for (const sx of [-1, 1]) {
      ctx.beginPath();
      const pts: [number, number][] = [];
      for (let i = 0; i <= 6; i++) {
        const t = i / 6;
        pts.push([HX + sx * (16 + t * 66), 150 + t * 6 + Math.sin(t * Math.PI) * -8]);
      }
      ctx.moveTo(pts[0][0], pts[0][1] + 12);
      for (const [x, y] of pts) ctx.lineTo(x, y);
      ctx.lineTo(pts[6][0], pts[6][1] + 18);
      for (let i = 6; i >= 0; i--) ctx.lineTo(pts[i][0] - sx * 2, pts[i][1] + 16 + (i % 2) * 5);
      ctx.closePath();
      ctx.fillStyle = fur;
      ctx.fill();
      stroke(ctx, g.ink, 2);
      ctx.strokeStyle = rgba('#9aa8b8', 0.8);
      ctx.lineWidth = 1.2;
      for (let i = 1; i < 6; i++) {
        const [x, y] = pts[i];
        ctx.beginPath();
        ctx.moveTo(x, y + 3);
        ctx.quadraticCurveTo(x + sx * 3, y + 9, x, y + 14);
        ctx.stroke();
      }
    }
  }
  void spec;
}

function bespoke(ctx: Ctx, id: CommanderId, spec: PortraitSpec, g: Geo, mood: Mood): void {
  const art = FACTION_ART[FACTION_OF[id]];
  const pal = art.palette;
  const ink = g.ink;
  const w = g.w;
  const pin = (x: number, y: number, r: number) => {
    ctx.save();
    ctx.translate(x, y);
    drawInsignia(ctx, art.kit.emblem, r, pal, insigniaFg(pal), pal.ink);
    ctx.restore();
  };
  switch (id) {
    case 'calloway': {
      // red scarf knotted at the throat
      ctx.beginPath();
      ctx.moveTo(HX - 32, 150);
      ctx.quadraticCurveTo(HX, 170, HX + 32, 150);
      ctx.lineTo(HX + 28, 166);
      ctx.quadraticCurveTo(HX, 182, HX - 28, 166);
      ctx.closePath();
      ctx.fillStyle = pal.primary;
      ctx.fill();
      stroke(ctx, ink, 2);
      ctx.beginPath();
      polyPath(ctx, [[HX + 6, 168], [HX + 20, 200], [HX + 6, 202], [HX - 2, 172]]);
      ctx.fillStyle = pal.shade;
      ctx.fill();
      stroke(ctx, ink, 1.8);
      pin(HX - 52, 176, 7);
      break;
    }
    case 'vehl': {
      pin(HX + 0, HY - 49, 5);
      break;
    }
    case 'thale': {
      // wide ranger hat
      ctx.beginPath();
      ctx.ellipse(HX, HY - 34, w + 36, 13, -0.04, 0, Math.PI * 2);
      ctx.fillStyle = '#7a6a3e';
      ctx.fill();
      stroke(ctx, ink, 2.4);
      ctx.beginPath();
      ctx.moveTo(HX - w - 2, HY - 36);
      ctx.bezierCurveTo(HX - w + 2, HY - 84, HX + w - 2, HY - 84, HX + w + 2, HY - 36);
      ctx.quadraticCurveTo(HX, HY - 30, HX - w - 2, HY - 36);
      ctx.fillStyle = '#8a7a4a';
      ctx.fill();
      stroke(ctx, ink, 2.4);
      ctx.fillStyle = pal.primary;
      ctx.fillRect(HX - w, HY - 46, w * 2, 6);
      ellipse(ctx, HX + w - 8, HY - 50, 7, 4, '#7cbc4e');
      ellipse(ctx, HX + w - 2, HY - 46, 6, 3.5, '#5a9a3a');
      // freckles
      ctx.fillStyle = rgba('#6a3a1a', 0.55);
      for (const [x, y] of [[-20, 18], [-15, 21], [-24, 22], [-11, 18], [14, 18], [19, 21], [24, 18], [11, 21]] as const) {
        ctx.beginPath();
        ctx.arc(HX + x, HY + y, 1.1, 0, Math.PI * 2);
        ctx.fill();
      }
      // leaf pin
      ellipse(ctx, HX - 48, 178, 6, 3.5, pal.accent);
      break;
    }
    case 'okal': {
      // sun pendant + deep lip colour handled in mouth; gold hair pin
      ctx.strokeStyle = '#d4a52a';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(HX - 16, 150);
      ctx.quadraticCurveTo(HX, 176, HX + 16, 150);
      ctx.stroke();
      ctx.save();
      ctx.translate(HX, 176);
      drawInsignia(ctx, 'sun', 6.5, pal, '#f7d36a');
      ctx.restore();
      ctx.strokeStyle = '#f7d36a';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(HX - 12, HY - 64);
      ctx.lineTo(HX + 26, HY - 48);
      ctx.stroke();
      circle(ctx, HX - 12, HY - 64, 3, '#f7d36a', '#8a6410', 1);
      break;
    }
    case 'vasco': {
      // lucky coin on a cord + anchor cap badge
      ctx.strokeStyle = '#c8a24a';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(HX - 20, 152);
      ctx.quadraticCurveTo(HX - 6, 178, HX + 6, 176);
      ctx.stroke();
      circle(ctx, HX + 8, 180, 7, '#f7d36a', '#8a6410', 1.6);
      ctx.strokeStyle = '#b8891e';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(HX + 8, 180, 4, 0, Math.PI * 2);
      ctx.stroke();
      ctx.save();
      ctx.translate(HX, HY - 48);
      drawInsignia(ctx, 'anchor', 7, pal, '#f2cf5a');
      ctx.restore();
      break;
    }
    case 'sarn': {
      // high Halcyon collar with a glowing seam
      for (const sx of [-1, 1]) {
        ctx.beginPath();
        polyPath(ctx, [[HX + sx * 14, 132], [HX + sx * 32, 142], [HX + sx * 34, 166], [HX + sx * 10, 158]]);
        ctx.fillStyle = pal.primary;
        ctx.fill();
        stroke(ctx, ink, 2);
        ctx.strokeStyle = pal.accent;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(HX + sx * 16, 137);
        ctx.lineTo(HX + sx * 31, 146);
        ctx.lineTo(HX + sx * 32, 162);
        ctx.stroke();
      }
      pin(HX - 50, 180, 7);
      break;
    }
    case 'kastrin': {
      // lamp pin with glow + soot smudges
      ctx.fillStyle = rgba('#ffd57a', 0.3);
      ctx.beginPath();
      ctx.arc(HX - 46, 178, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      roundRectPath(ctx, HX - 51, 170, 10, 14, 3);
      ctx.fillStyle = '#ffe9a8';
      ctx.fill();
      stroke(ctx, '#4a3a20', 1.6);
      ctx.fillStyle = '#4a3a20';
      ctx.fillRect(HX - 52, 168, 12, 3);
      ctx.fillStyle = rgba('#2a2220', 0.16);
      ctx.beginPath();
      ctx.ellipse(HX - 24, HY + 24, 5, 2.4, 0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(HX + 25, HY - 20, 4, 2, -0.3, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'hask': {
      // kestrel feather in the cap, orange collar tabs, ledger edge in the pocket
      ctx.beginPath();
      ctx.moveTo(HX + w - 4, HY - 40);
      ctx.quadraticCurveTo(HX + w + 16, HY - 70, HX + w + 4, HY - 86);
      ctx.quadraticCurveTo(HX + w + 2, HY - 64, HX + w - 8, HY - 42);
      ctx.closePath();
      ctx.fillStyle = '#f6f3ee';
      ctx.fill();
      stroke(ctx, ink, 1.6);
      ctx.strokeStyle = pal.primary;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(HX + w + 1, HY - 76);
      ctx.lineTo(HX + w + 6, HY - 72);
      ctx.moveTo(HX + w - 1, HY - 66);
      ctx.lineTo(HX + w + 5, HY - 62);
      ctx.stroke();
      ctx.save();
      ctx.translate(HX, HY - 47);
      drawInsignia(ctx, 'kestrel', 6, pal, pal.primary);
      ctx.restore();
      for (const sx of [-1, 1]) {
        ctx.fillStyle = pal.primary;
        ctx.fillRect(HX + sx * 24 - 5, 158, 10, 6);
      }
      ctx.beginPath();
      roundRectPath(ctx, HX + 30, 178, 22, 26, 2);
      ctx.fillStyle = '#5a3a1a';
      ctx.fill();
      stroke(ctx, ink, 1.6);
      ctx.fillStyle = '#e8dcc0';
      ctx.fillRect(HX + 33, 180, 16, 3);
      break;
    }
  }
  void spec;
  void mood;
}

const FACTION_OF: Record<CommanderId, keyof typeof FACTION_ART> = {
  calloway: 'vardan',
  vehl: 'isenmark',
  thale: 'verdance',
  okal: 'sahrim',
  vasco: 'corsa',
  sarn: 'halcyon',
  kastrin: 'ashfall',
  hask: 'kestrel',
};

// ---------------------------------------------------------------------------------------

/** Bust portrait in [0,size] x [0,size]. */
export function drawPortrait(ctx: Ctx, spec: PortraitSpec, mood: Mood, size: number, opts: { flip?: boolean; commander?: CommanderId } = {}): void {
  const g = geometry(spec);
  ctx.save();
  if (opts.flip) {
    ctx.translate(size, 0);
    ctx.scale(-1, 1);
  }
  ctx.scale(size / 200, size / 200);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  headwearBack(ctx, spec, g);
  hairBack(ctx, spec, g);
  body(ctx, spec, g);
  if (opts.commander) bespokeBack(ctx, opts.commander, spec, g);

  // ears
  for (const sx of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(HX + sx * (g.w + 1), HY + 6, 6, 10, sx * 0.15, 0, Math.PI * 2);
    ctx.fillStyle = spec.skin;
    ctx.fill();
    stroke(ctx, g.ink, 2);
    ctx.beginPath();
    ctx.ellipse(HX + sx * (g.w + 1), HY + 6, 2.6, 5, sx * 0.15, 0, Math.PI * 2);
    ctx.fillStyle = g.skinShadow;
    ctx.fill();
  }
  // face + cel shading
  ctx.beginPath();
  facePath(ctx, g);
  ctx.fillStyle = spec.skin;
  ctx.fill();
  ctx.save();
  ctx.beginPath();
  facePath(ctx, g);
  ctx.clip();
  ctx.fillStyle = g.skinShadow;
  ctx.beginPath();
  ctx.ellipse(HX + g.w * 1.05, HY + 16, g.w * 0.42, 46, 0.08, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(HX - g.w, HY - 34, g.w * 2, 7); // hairline shadow
  ctx.fillStyle = rgba(g.skinLight, 0.5);
  ctx.beginPath();
  ctx.ellipse(HX - 16, HY + 16, 10, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.beginPath();
  facePath(ctx, g);
  stroke(ctx, g.ink, 2.6);

  // features
  const ep = EYES[mood];
  eye(ctx, spec, g, -1, ep);
  eye(ctx, spec, g, 1, ep);
  brows(ctx, spec, g, mood, spec.age === 'elder' || (spec.build ?? 'average') === 'broad' ? 3.6 : 2.8);
  // nose
  ctx.beginPath();
  ctx.moveTo(HX + 2, HY + 10);
  ctx.quadraticCurveTo(HX + 6, HY + 18, HX + 3, HY + 21);
  ctx.lineTo(HX - 2, HY + 21);
  stroke(ctx, rgba(g.ink, 0.7), 1.6);
  ctx.fillStyle = rgba(g.skinShadow, 0.8);
  ctx.beginPath();
  ctx.ellipse(HX + 4, HY + 17, 2.5, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  if (spec.age === 'older' || spec.age === 'elder') {
    for (const sx of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(HX + sx * 9, HY + 20);
      ctx.quadraticCurveTo(HX + sx * 14, HY + 28, HX + sx * 13, HY + 34);
      stroke(ctx, rgba(g.ink, 0.3), 1.2);
    }
    if (spec.age === 'elder') {
      ctx.beginPath();
      ctx.moveTo(HX - 14, HY - 20);
      ctx.quadraticCurveTo(HX, HY - 23, HX + 14, HY - 20);
      stroke(ctx, rgba(g.ink, 0.22), 1.1);
    }
  }
  facialHair(ctx, spec, g);
  mouth(ctx, g, mood, opts.commander === 'okal' ? '#7a2038' : undefined);
  moodExtras(ctx, mood, g);
  hairFront(ctx, spec, g);
  headwear(ctx, spec, g);
  accessory(ctx, spec, g);
  if (opts.commander) bespoke(ctx, opts.commander, spec, g, mood);
  ctx.restore();
}
