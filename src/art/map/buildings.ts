// Properties. Centred horizontally on 0; the footprint is the tile [-50, 50] and tall parts
// rise up to y = -90 (0.4 tile above the tile top). Front-facing 3/4 view, top-left light.
import type { BuildingKind, FactionId } from '@/game/types';
import { FACTION_ART, NEUTRAL_PALETTE, type FactionArt, type FactionPalette } from '@/art/factionArt';
import { decal } from './emblems';
import {
  type Ctx,
  TAU,
  GLASS,
  GLASS_DARK,
  GOLD,
  GOLD_DARK,
  METAL,
  METAL_DARK,
  METAL_LIGHT,
  alpha,
  circle,
  darken,
  ellipse,
  flag,
  glowStroke,
  lighten,
  mix,

  normalised,
  poly,
  rrect,
  softShadow,
  vgrad,
} from './util';

const WALL = '#f1ebdf';
const WALL_SHADE = '#c9bea9';
const INK = '#2a2622';

interface B {
  ctx: Ctx;
  art: FactionArt | null;
  p: FactionPalette;
  faction: FactionId | null;
  phase: number;
  /** Facade colour, lightly tinted by the owner. */
  wall: string;
}

function roofFill(b: B, y0: number, y1: number): CanvasGradient {
  return vgrad(b.ctx, y0, y1, [
    [0, b.p.light],
    [0.5, b.p.primary],
    [1, b.p.shade],
  ]);
}

function pad(b: B, w = 88, y = 20, h = 24): void {
  const { ctx } = b;
  const top = b.faction ? mix('#ddd8cd', b.p.primary, 0.45) : '#ddd8cd';
  const bot = b.faction ? mix('#b7b1a5', b.p.shade, 0.5) : '#b7b1a5';
  softShadow(ctx, 2, y + h * 0.65, w * 0.56, h * 0.45, 0.28);
  rrect(ctx, -w / 2, y, w, h, 5);
  ctx.fillStyle = vgrad(ctx, y, y + h, [
    [0, top],
    [1, bot],
  ]);
  ctx.fill();
  ctx.strokeStyle = alpha(INK, 0.55);
  ctx.lineWidth = 1.6;
  ctx.stroke();
}

/** A 3/4 box: front face rect, a side face to the right and a roof top, offset (dx, -dy). */
function block(b: B, x: number, top: number, w: number, bottom: number, opts: { dx?: number; dy?: number; roof?: 'faction' | 'flat'; wall?: string } = {}): void {
  const { ctx } = b;
  const dx = opts.dx ?? 7;
  const dy = opts.dy ?? 6;
  const wall = opts.wall ?? b.wall;
  // side face
  poly(ctx, [x + w, top, x + w + dx, top - dy, x + w + dx, bottom - dy, x + w, bottom]);
  ctx.fillStyle = vgrad(ctx, top, bottom, [
    [0, darken(wall, 0.25)],
    [1, darken(wall, 0.38)],
  ]);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.8;
  ctx.stroke();
  // front face
  ctx.beginPath();
  ctx.rect(x, top, w, bottom - top);
  ctx.fillStyle = vgrad(ctx, top, bottom, [
    [0, lighten(wall, 0.3)],
    [1, darken(wall, 0.12)],
  ]);
  ctx.fill();
  ctx.stroke();
  // roof top
  poly(ctx, [x, top, x + w, top, x + w + dx, top - dy, x + dx, top - dy]);
  ctx.fillStyle = opts.roof === 'flat' ? darken(wall, 0.15) : roofFill(b, top - dy, top);
  ctx.fill();
  ctx.stroke();
}

function windows(ctx: Ctx, x: number, y: number, cols: number, rows: number, cw: number, rh: number, lit: number, litColor: string): void {
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const wx = x + c * cw;
      const wy = y + r * rh;
      rrect(ctx, wx, wy, cw * 0.62, rh * 0.58, 0.8);
      const on = ((r * 7 + c * 3 + lit) % 5) === 0;
      ctx.fillStyle = on
        ? litColor
        : vgrad(ctx, wy, wy + rh * 0.58, [
            [0, GLASS],
            [1, GLASS_DARK],
          ]);
      ctx.fill();
      ctx.strokeStyle = alpha(INK, 0.7);
      ctx.lineWidth = 0.9;
      ctx.stroke();
    }
  }
}

function door(ctx: Ctx, x: number, y: number, w: number, h: number, color: string): void {
  rrect(ctx, x, y, w, h, 1.2);
  ctx.fillStyle = vgrad(ctx, y, y + h, [
    [0, lighten(color, 0.15)],
    [1, darken(color, 0.25)],
  ]);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.4;
  ctx.stroke();
}

/** Faction flavour on a facade rect. */
function facadeTrim(b: B, x: number, y: number, w: number, h: number): void {
  const { ctx, art, p } = b;
  if (!art) return;
  switch (art.kit.trim) {
    case 'rivets': {
      ctx.fillStyle = METAL;
      ctx.fillRect(x, y + 2, w, 3);
      ctx.fillStyle = METAL_DARK;
      for (let i = 0; i < w / 6; i++) {
        circle(ctx, x + 3 + i * 6, y + 3.5, 0.9);
        ctx.fill();
      }
      return;
    }
    case 'frost': {
      // snow along the roof line
      ctx.beginPath();
      ctx.moveTo(x - 1, y + 1);
      const n = Math.max(3, Math.round(w / 7));
      for (let i = 1; i <= n; i++) ctx.quadraticCurveTo(x + (w * (i - 0.5)) / n, y - 3, x + (w * i) / n, y + 1);
      ctx.lineTo(x + w, y + 3.5);
      for (let i = n; i >= 0; i--) ctx.lineTo(x + (w * i) / n, y + 3 + (i % 2) * 1.6);
      ctx.closePath();
      ctx.fillStyle = '#f7faff';
      ctx.fill();
      ctx.strokeStyle = alpha('#7fa6d6', 0.9);
      ctx.lineWidth = 0.9;
      ctx.stroke();
      // icicles
      ctx.fillStyle = '#dff1ff';
      for (let i = 1; i < n; i += 2) {
        const ix = x + (w * i) / n;
        poly(ctx, [ix - 1.2, y + 4, ix + 1.2, y + 4, ix, y + 8]);
        ctx.fill();
      }
      return;
    }
    case 'netting': {
      // ivy creeping up the corners
      for (const [cx, dir] of [
        [x + 2, 1],
        [x + w - 2, -1],
      ] as const) {
        for (let i = 0; i < 4; i++) {
          ctx.fillStyle = i % 2 ? '#3f8f3a' : '#2c6b2a';
          ellipse(ctx, cx + dir * (i % 2) * 2.5, y + h - 4 - i * 5, 3.4, 2.6, dir * 0.4);
          ctx.fill();
        }
      }
      return;
    }
    case 'gold': {
      ctx.fillStyle = GOLD_DARK;
      ctx.fillRect(x - 1, y + 1, w + 2, 3.2);
      ctx.fillStyle = GOLD;
      ctx.fillRect(x - 1, y + 1.4, w + 2, 1.6);
      ctx.fillStyle = p.accent;
      for (let i = 0; i < w / 10; i++) {
        circle(ctx, x + 5 + i * 10, y + 2.6, 0.9);
        ctx.fill();
      }
      return;
    }
    case 'rope': {
      ctx.strokeStyle = '#6e4f24';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x, y + 4);
      ctx.quadraticCurveTo(x + w / 2, y + 8, x + w, y + 4);
      ctx.stroke();
      ctx.strokeStyle = '#d9b57a';
      ctx.lineWidth = 1;
      ctx.setLineDash([1.5, 1.5]);
      ctx.stroke();
      ctx.setLineDash([]);
      return;
    }
    case 'glow': {
      ctx.beginPath();
      ctx.moveTo(x + 2, y + 3);
      ctx.lineTo(x + w - 2, y + 3);
      ctx.moveTo(x + 2, y + h - 3);
      ctx.lineTo(x + w * 0.4, y + h - 3);
      glowStroke(ctx, p.accent, 0.9);
      return;
    }
    case 'scrapplate': {
      ctx.fillStyle = '#8a4a2a';
      poly(ctx, [x + w * 0.1, y + h * 0.3, x + w * 0.38, y + h * 0.27, x + w * 0.4, y + h * 0.6, x + w * 0.08, y + h * 0.62]);
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = '#7b7d76';
      poly(ctx, [x + w * 0.62, y + h * 0.12, x + w * 0.92, y + h * 0.16, x + w * 0.9, y + h * 0.42, x + w * 0.6, y + h * 0.38]);
      ctx.fill();
      ctx.stroke();
      // hazard band
      ctx.save();
      ctx.beginPath();
      ctx.rect(x, y + 1, w, 3.5);
      ctx.clip();
      ctx.fillStyle = p.secondary;
      ctx.fillRect(x, y + 1, w, 3.5);
      ctx.fillStyle = INK;
      for (let i = -1; i < w / 4; i++) {
        poly(ctx, [x + i * 4, y + 4.5, x + i * 4 + 2, y + 4.5, x + i * 4 + 5.5, y + 1, x + i * 4 + 3.5, y + 1]);
        ctx.fill();
      }
      ctx.restore();
      return;
    }
    case 'chevron': {
      ctx.fillStyle = p.primary;
      ctx.fillRect(x, y + 1, w, 4);
      ctx.strokeStyle = p.secondary;
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      for (let i = 0; i < w / 6 - 1; i++) {
        const cx = x + 4 + i * 6;
        ctx.moveTo(cx, y + 1.6);
        ctx.lineTo(cx + 2, y + 3);
        ctx.lineTo(cx, y + 4.4);
      }
      ctx.stroke();
      return;
    }
  }
}

function ownedFlag(b: B, x: number, y: number, h: number, big = false): void {
  if (!b.faction || !b.art) return;
  const w = big ? 18 : 13;
  const fh = big ? 11 : 8;
  flag(b.ctx, x, y, h, w, fh, b.p.primary, b.p.secondary, b.p.ink, b.phase);
  if (big) decal(b.ctx, b.faction, x + w * 0.48, y - h + 1 + fh / 2 + Math.sin(b.phase * TAU + 3.3) * 0.6, 3.8);
}

// ---------------------------------------------------------------- kinds

function city(b: B): void {
  const { ctx } = b;
  pad(b);
  // tall block
  block(b, -38, -56, 32, 38);
  windows(ctx, -34, -50, 3, 7, 9.5, 11, 1, '#ffe08a');
  facadeTrim(b, -38, -56, 32, 94);
  // short block
  block(b, 2, -20, 34, 38);
  windows(ctx, 6, -14, 3, 2, 10, 11, 3, '#ffe08a');
  // shopfront awning in team colour
  poly(ctx, [2, 14, 36, 14, 39, 20, -1, 20]);
  ctx.fillStyle = roofFill(b, 14, 20);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.6)';
  for (let i = 0; i < 5; i++) ctx.fillRect(4 + i * 7, 15, 3, 4.4);
  door(ctx, 12, 24, 12, 14, '#6b5b4a');
  door(ctx, -26, 26, 9, 12, '#6b5b4a');
  facadeTrim(b, 2, -20, 34, 58);
  ownedFlag(b, -30, -62, 22);
}

function hq(b: B): void {
  const { ctx, p } = b;
  pad(b, 94, 20, 26);
  // main hall
  block(b, -42, -14, 78, 38, { dy: 7 });
  // pilasters
  for (let i = 0; i < 5; i++) {
    const x = -38 + i * 17.5;
    ctx.fillStyle = vgrad(ctx, -12, 38, [
      [0, '#ffffff'],
      [1, WALL_SHADE],
    ]);
    ctx.fillRect(x, -10, 5, 46);
    ctx.strokeStyle = alpha(INK, 0.5);
    ctx.lineWidth = 1;
    ctx.strokeRect(x, -10, 5, 46);
  }
  windows(ctx, -32, -4, 4, 2, 17.5, 13, 2, '#ffe08a');
  door(ctx, -9, 18, 16, 20, darken(p.shade, 0.15));
  // steps
  ctx.fillStyle = '#d8d2c4';
  ctx.fillRect(-14, 37, 26, 3);
  ctx.strokeStyle = alpha(INK, 0.6);
  ctx.strokeRect(-14, 37, 26, 3);
  facadeTrim(b, -42, -14, 78, 52);
  // central tower
  block(b, -15, -56, 26, -14, { dx: 6, dy: 5 });
  // emblem plaque
  circle(ctx, -2, -38, 10.5);
  ctx.fillStyle = WALL_SHADE;
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  if (b.faction) decal(ctx, b.faction, -2, -38, 9);
  else {
    circle(ctx, -2, -38, 7);
    ctx.fillStyle = METAL_LIGHT;
    ctx.fill();
  }
  // dome
  const domeCol = b.art?.kit.trim === 'gold' ? GOLD : null;
  ctx.beginPath();
  ctx.moveTo(-14, -58);
  ctx.quadraticCurveTo(-14, -72, 1, -72);
  ctx.quadraticCurveTo(16, -72, 16, -58);
  ctx.closePath();
  ctx.fillStyle = domeCol
    ? vgrad(ctx, -72, -58, [
        [0, '#fff1a8'],
        [1, GOLD_DARK],
      ])
    : roofFill(b, -72, -58);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.8;
  ctx.stroke();
  // beacon
  const on = (b.phase * 2) % 1 < 0.5;
  circle(ctx, 1, -74, 2.4);
  ctx.fillStyle = b.faction ? (on ? b.p.accent : darken(b.p.accent, 0.35)) : '#cfd3d8';
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1;
  ctx.stroke();
  ownedFlag(b, 26, -20, 66, true);
}

function barracks(b: B): void {
  const { ctx, p } = b;
  pad(b);
  // long hall with pitched roof
  block(b, -42, -4, 62, 38, { roof: 'flat' });
  // pitched roof over the hall
  poly(ctx, [-46, -2, 24, -2, 30, -9, 16, -24, -38, -24, -46, -2]);
  ctx.fillStyle = roofFill(b, -24, -2);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.8;
  ctx.stroke();
  ctx.strokeStyle = alpha(p.ink, 0.35);
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = 1; i < 8; i++) {
    ctx.moveTo(-46 + i * 9, -2);
    ctx.lineTo(-38 + i * 7.5, -24);
  }
  ctx.stroke();
  windows(ctx, -38, 4, 5, 1, 11, 12, 4, '#ffe08a');
  door(ctx, -4, 20, 12, 18, '#5d4d3c');
  // stencilled star
  ctx.save();
  ctx.translate(-24, 26);
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? 2.2 : 5;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  ctx.closePath();
  ctx.fillStyle = b.faction ? p.primary : METAL;
  ctx.fill();
  ctx.restore();
  facadeTrim(b, -42, -4, 62, 42);
  // watchtower
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(28, 38);
  ctx.lineTo(31, -22);
  ctx.moveTo(44, 38);
  ctx.lineTo(41, -22);
  ctx.moveTo(29, 20);
  ctx.lineTo(43, 2);
  ctx.moveTo(43, 20);
  ctx.lineTo(29, 2);
  ctx.stroke();
  ctx.strokeStyle = '#8a6b46';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  block(b, 27, -34, 18, -22, { dx: 4, dy: 4 });
  poly(ctx, [25, -34, 47, -34, 42, -44, 30, -44]);
  ctx.fillStyle = roofFill(b, -44, -34);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.6;
  ctx.stroke();
  // sandbags
  for (let i = 0; i < 4; i++) {
    ellipse(ctx, -40 + i * 7, 40, 4.2, 2.6);
    ctx.fillStyle = '#c9b48a';
    ctx.fill();
    ctx.strokeStyle = alpha(INK, 0.7);
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  ownedFlag(b, 36, -44, 26);
}

function factory(b: B): void {
  const { ctx, p, phase } = b;
  pad(b);
  // smoke (behind)
  for (let k = 0; k < 3; k++) {
    const q = (phase + k / 3) % 1;
    circle(ctx, -31 + q * 10, -66 - q * 16, 3.5 + q * 6);
    ctx.fillStyle = `rgba(150,150,156,${(0.55 * (1 - q)).toFixed(3)})`;
    ctx.fill();
  }
  // smokestack
  rrect(ctx, -37, -66, 11, 60, 1.5);
  ctx.fillStyle = hgradLocal(ctx, -37, -26, '#c96a4a', '#7d3a28');
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.8;
  ctx.stroke();
  for (const y of [-60, -48]) {
    ctx.fillStyle = b.faction ? p.primary : METAL_LIGHT;
    ctx.fillRect(-37, y, 11, 3.5);
    ctx.strokeRect(-37, y, 11, 3.5);
  }
  // hall
  block(b, -42, -10, 76, 38, { roof: 'flat', wall: '#dcd6ca' });
  // sawtooth roof
  for (let i = 0; i < 3; i++) {
    const x = -42 + i * 25.3;
    poly(ctx, [x, -10, x + 25.3, -10, x + 25.3, -24]);
    ctx.fillStyle = roofFill(b, -24, -10);
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.6;
    ctx.stroke();
    poly(ctx, [x + 25.3, -10, x + 25.3, -24, x + 22.5, -22.4, x + 22.5, -10]);
    ctx.fillStyle = GLASS;
    ctx.fill();
    ctx.stroke();
  }
  // hazard header
  ctx.save();
  ctx.beginPath();
  ctx.rect(-8, 0, 34, 4);
  ctx.clip();
  ctx.fillStyle = '#f2c230';
  ctx.fillRect(-8, 0, 34, 4);
  ctx.fillStyle = INK;
  for (let i = -1; i < 10; i++) poly(ctx, [-8 + i * 4, 4, -6 + i * 4, 4, -2 + i * 4, 0, -4 + i * 4, 0]);
  ctx.fill();
  ctx.restore();
  // roller door
  rrect(ctx, -6, 5, 30, 33, 1);
  ctx.fillStyle = vgrad(ctx, 5, 38, [
    [0, METAL_LIGHT],
    [1, METAL],
  ]);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.strokeStyle = alpha(INK, 0.35);
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  for (let y = 8; y < 38; y += 3.5) {
    ctx.moveTo(-5, y);
    ctx.lineTo(23, y);
  }
  ctx.stroke();
  windows(ctx, -38, 4, 2, 2, 13, 13, 0, '#ffe08a');
  facadeTrim(b, -42, -10, 76, 48);
  if (b.faction) decal(ctx, b.faction, 30, 8, 5);
  ownedFlag(b, 30, -10, 24);
}

function hgradLocal(ctx: Ctx, x0: number, x1: number, a: string, c: string): CanvasGradient {
  const g = ctx.createLinearGradient(x0, 0, x1, 0);
  g.addColorStop(0, a);
  g.addColorStop(1, c);
  return g;
}

function airbase(b: B): void {
  const { ctx, p, phase } = b;
  pad(b, 94, 20, 26);
  // runway markings
  ctx.fillStyle = '#4a4d52';
  ctx.fillRect(-44, 36, 88, 7);
  ctx.fillStyle = '#f4f4f0';
  for (let i = 0; i < 6; i++) ctx.fillRect(-40 + i * 15, 38.8, 8, 1.6);
  // hangar: back roof
  const arch = (ox: number, oy: number) => {
    ctx.beginPath();
    ctx.moveTo(-42 + ox, 30 + oy);
    ctx.lineTo(-42 + ox, 4 + oy);
    ctx.quadraticCurveTo(-42 + ox, -26 + oy, -12 + ox, -26 + oy);
    ctx.quadraticCurveTo(18 + ox, -26 + oy, 18 + ox, 4 + oy);
    ctx.lineTo(18 + ox, 30 + oy);
    ctx.closePath();
  };
  arch(8, -6);
  ctx.fillStyle = roofFill(b, -32, 24);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.8;
  ctx.stroke();
  arch(0, 0);
  ctx.fillStyle = vgrad(ctx, -26, 30, [
    [0, lighten(p.primary, 0.25)],
    [1, p.shade],
  ]);
  ctx.fill();
  ctx.stroke();
  // big door
  ctx.beginPath();
  ctx.moveTo(-36, 30);
  ctx.lineTo(-36, 6);
  ctx.quadraticCurveTo(-36, -16, -12, -16);
  ctx.quadraticCurveTo(12, -16, 12, 6);
  ctx.lineTo(12, 30);
  ctx.closePath();
  ctx.fillStyle = vgrad(ctx, -16, 30, [
    [0, '#2c3036'],
    [1, '#4a4f57'],
  ]);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.strokeStyle = alpha('#ffffff', 0.25);
  ctx.beginPath();
  for (let x = -30; x < 12; x += 8) {
    ctx.moveTo(x, -8);
    ctx.lineTo(x, 30);
  }
  ctx.stroke();
  // control tower
  block(b, 24, -24, 12, 32, { dx: 4, dy: 3, roof: 'flat' });
  poly(ctx, [21, -24, 41, -24, 43, -36, 19, -36]);
  ctx.fillStyle = vgrad(ctx, -36, -24, [
    [0, '#ffffff'],
    [1, b.art?.kit.trim === 'glow' ? p.accent : GLASS_DARK],
  ]);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  poly(ctx, [18, -36, 44, -36, 40, -41, 22, -41]);
  ctx.fillStyle = roofFill(b, -41, -36);
  ctx.fill();
  ctx.stroke();
  // windsock
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(31, -41);
  ctx.lineTo(31, -56);
  ctx.stroke();
  const sway = Math.sin(phase * TAU) * 2;
  poly(ctx, [31, -57, 31, -51, 43, -53 + sway * 0.5, 43, -55 + sway * 0.5]);
  ctx.fillStyle = '#ff7a3c';
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  poly(ctx, [35, -56.3 + sway * 0.15, 35, -51.6 + sway * 0.15, 38.5, -52.2 + sway * 0.3, 38.5, -55.8 + sway * 0.3]);
  ctx.fill();
  facadeTrim(b, 24, -24, 12, 56);
  if (b.faction) decal(ctx, b.faction, -12, -20, 5);
}

function port(b: B): void {
  const { ctx, p, phase } = b;
  softShadow(ctx, 2, 36, 50, 10, 0.25);
  // wooden pier deck
  rrect(ctx, -46, 24, 92, 20, 3);
  ctx.fillStyle = vgrad(ctx, 24, 44, [
    [0, '#b98d5a'],
    [1, '#8a6238'],
  ]);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.strokeStyle = alpha(INK, 0.35);
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  for (let x = -42; x < 46; x += 6) {
    ctx.moveTo(x, 25);
    ctx.lineTo(x, 43);
  }
  ctx.stroke();
  // bollards
  for (const x of [-38, -10, 20]) {
    rrect(ctx, x, 38, 4, 4, 1.4);
    ctx.fillStyle = '#2e3036';
    ctx.fill();
  }
  // warehouse
  block(b, -42, -6, 44, 28, { roof: 'flat' });
  poly(ctx, [-45, -4, 5, -4, 9, -10, 0, -22, -38, -22, -45, -4]);
  ctx.fillStyle = roofFill(b, -22, -4);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.6;
  ctx.stroke();
  door(ctx, -30, 6, 18, 22, '#5d4d3c');
  facadeTrim(b, -42, -6, 44, 34);
  // gantry crane
  const craneCol = b.faction ? p.secondary : '#e2b33a';
  const legs = () => {
    ctx.beginPath();
    ctx.moveTo(14, 30);
    ctx.lineTo(16, -48);
    ctx.moveTo(40, 30);
    ctx.lineTo(38, -48);
    ctx.moveTo(15, 0);
    ctx.lineTo(39, -24);
    ctx.moveTo(39, 0);
    ctx.lineTo(15, -24);
  };
  legs();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4.2;
  ctx.stroke();
  legs();
  ctx.strokeStyle = craneCol;
  ctx.lineWidth = 2.2;
  ctx.stroke();
  rrect(ctx, 4, -54, 44, 7, 1.5);
  ctx.fillStyle = vgrad(ctx, -54, -47, [
    [0, lighten(craneCol, 0.3)],
    [1, darken(craneCol, 0.2)],
  ]);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.6;
  ctx.stroke();
  // hanging container
  const swing = Math.sin(phase * TAU) * 1.6;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(30, -47);
  ctx.lineTo(30 + swing, -24);
  ctx.stroke();
  rrect(ctx, 22 + swing, -24, 16, 9, 1);
  ctx.fillStyle = b.faction ? roofFill(b, -24, -15) : '#b05a3a';
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.3;
  ctx.stroke();
  // crates
  for (const [x, y, c] of [
    [4, 26, '#a2783f'],
    [12, 26, b.faction ? p.primary : '#7d8a9a'],
    [8, 18, '#a2783f'],
  ] as const) {
    rrect(ctx, x, y, 8, 8, 0.8);
    ctx.fillStyle = c;
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.1;
    ctx.stroke();
  }
  // life ring
  circle(ctx, -6, 14, 3.4);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.4;
  ctx.stroke();
  ctx.strokeStyle = '#ff7a59';
  ctx.lineWidth = 1.8;
  ctx.stroke();
  ownedFlag(b, -36, -22, 18);
}

function relay(b: B): void {
  const { ctx, p, phase } = b;
  const lum = (c: string) => { const n = parseInt(c.slice(1), 16); return ((n >> 16) & 255) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11; };
  const glowCol = b.faction ? (lum(p.accent) > 110 ? p.accent : p.light) : '#9fe8ff';
  pad(b, 60, 24, 18);
  // lattice pylon
  const L = (y: number) => -20 + ((y - 34) / (-62 - 34)) * 15; // left leg x at height y
  const R = (y: number) => -L(y);
  const truss = () => {
    ctx.beginPath();
    ctx.moveTo(-20, 34);
    ctx.lineTo(-5, -62);
    ctx.moveTo(20, 34);
    ctx.lineTo(5, -62);
    const lv = [34, 10, -12, -32, -48, -62];
    for (let i = 0; i < lv.length - 1; i++) {
      const y0 = lv[i];
      const y1 = lv[i + 1];
      ctx.moveTo(L(y0), y0);
      ctx.lineTo(R(y1), y1);
      ctx.moveTo(R(y0), y0);
      ctx.lineTo(L(y1), y1);
      ctx.moveTo(L(y1), y1);
      ctx.lineTo(R(y1), y1);
    }
    // cross arm
    ctx.moveTo(-26, -38);
    ctx.lineTo(26, -38);
  };
  truss();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.6;
  ctx.stroke();
  truss();
  ctx.strokeStyle = METAL_LIGHT;
  ctx.lineWidth = 1.6;
  ctx.stroke();
  // team band
  ctx.fillStyle = b.faction ? p.primary : METAL;
  poly(ctx, [L(-20), -20, R(-20), -20, R(-26), -26, L(-26), -26]);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.2;
  ctx.stroke();
  // insulators + sagging cables
  for (const x of [-24, 24]) {
    rrect(ctx, x - 1.6, -38, 3.2, 7, 1.2);
    ctx.fillStyle = '#d7e3ea';
    ctx.fill();
    ctx.stroke();
  }
  ctx.strokeStyle = alpha(INK, 0.75);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(-24, -31);
  ctx.quadraticCurveTo(-38, -24, -50, -28);
  ctx.moveTo(24, -31);
  ctx.quadraticCurveTo(38, -24, 50, -28);
  ctx.stroke();
  // glowing node
  const pulse = 0.5 + 0.5 * Math.sin(phase * TAU);
  const g = ctx.createRadialGradient(0, -72, 1, 0, -72, 15 + pulse * 5);
  g.addColorStop(0, alpha(lighten(glowCol, 0.6), b.faction ? 0.9 : 0.55));
  g.addColorStop(0.45, alpha(glowCol, b.faction ? 0.45 : 0.25));
  g.addColorStop(1, alpha(glowCol, 0));
  ctx.fillStyle = g;
  circle(ctx, 0, -72, 15 + pulse * 5);
  ctx.fill();
  poly(ctx, [0, -84, 7, -72, 0, -61, -7, -72]);
  ctx.fillStyle = vgrad(ctx, -84, -61, [
    [0, '#ffffff'],
    [0.5, lighten(glowCol, 0.3)],
    [1, darken(glowCol, 0.3)],
  ]);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.8)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(-3.5, -72);
  ctx.lineTo(0, -80);
  ctx.stroke();
  // ring
  ellipse(ctx, 0, -72, 12, 3.4);
  ctx.strokeStyle = alpha(glowCol, 0.45 + pulse * 0.4);
  ctx.lineWidth = 1.4;
  ctx.stroke();
  if (b.faction) decal(ctx, b.faction, 0, 14, 5);
}

const KINDS: Record<BuildingKind, (b: B) => void> = { hq, city, barracks, factory, airbase, port, relay };

export function drawBuilding(ctx: Ctx, kind: BuildingKind, faction: FactionId | null, size: number, phase: number): void {
  const art = faction ? FACTION_ART[faction] : null;
  normalised(ctx, size, () => {
    const p = art ? art.palette : NEUTRAL_PALETTE;
    KINDS[kind]({ ctx, art, p, faction, phase: ((phase % 1) + 1) % 1, wall: art ? mix(WALL, p.primary, 0.16) : WALL });
  });
}

