// Map tokens for every buildable unit, in every faction's style. Drawn in a 100-box centred
// on (0,0), facing right. The renderer adds bob / flip / HP badge / dimming.
import type { FactionId, UnitKind } from '@/game/types';
import { FACTION_ART, type FactionArt } from '@/art/factionArt';
import type { MapPose } from '@/art/api';
import { decal } from './emblems';
import { drawFigure, soldierSpec } from './figures';
import { barrel, cupola, drawTrim, hasSkirts, hullPath, paintBody, type Hull } from './style';
import {
  type Ctx,
  TAU,
  GLASS,
  GLASS_DARK,
  METAL,
  METAL_DARK,
  METAL_LIGHT,
  TIRE,
  TRACK,
  alpha,
  circle,
  darken,
  ellipse,
  flag,
  lighten,
  normalised,
  poly,
  rrect,
  softShadow,
  vgrad,
} from './util';

interface UnitCtx {
  ctx: Ctx;
  art: FactionArt;
  faction: FactionId;
  pose: MapPose;
  phase: number;
}

type Drawer = (u: UnitCtx) => void;

// ---------------------------------------------------------------- shared parts

function groundShadow(ctx: Ctx, rx = 40, y = 33): void {
  softShadow(ctx, 0, y, rx, 7, 0.34);
}

function airShadow(ctx: Ctx, rx: number): void {
  softShadow(ctx, 0, 40, rx, 5, 0.22);
}

function exhaust(ctx: Ctx, x: number, y: number, phase: number, strength: number): void {
  for (let k = 0; k < 3; k++) {
    const q = (phase + k / 3) % 1;
    circle(ctx, x - q * 9, y - q * 11, 2 + q * 4.5);
    ctx.fillStyle = `rgba(120,120,125,${(0.55 * (1 - q) * strength).toFixed(3)})`;
    ctx.fill();
  }
}

function dust(ctx: Ctx, x: number, y: number, phase: number): void {
  for (let k = 0; k < 3; k++) {
    const q = (phase + k / 3) % 1;
    ellipse(ctx, x - q * 10, y - q * 4, 3 + q * 4, 2 + q * 2.5);
    ctx.fillStyle = `rgba(196,170,128,${(0.5 * (1 - q)).toFixed(3)})`;
    ctx.fill();
  }
}

function treads(ctx: Ctx, art: FactionArt, x0: number, x1: number, yTop: number, yBot: number, nWheels: number, pose: MapPose, phase: number): void {
  const h = yBot - yTop;
  const r = h / 2;
  const ink = art.palette.ink;
  rrect(ctx, x0, yTop, x1 - x0, h, r);
  ctx.fillStyle = vgrad(ctx, yTop, yBot, [
    [0, lighten(TRACK, 0.2)],
    [1, darken(TRACK, 0.2)],
  ]);
  ctx.fill();
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2.4;
  ctx.stroke();
  // moving tread links
  ctx.save();
  rrect(ctx, x0, yTop, x1 - x0, h, r);
  ctx.clip();
  const step = 5;
  const off = pose === 'move' ? phase * step * 2 : 0;
  ctx.strokeStyle = 'rgba(0,0,0,0.55)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  for (let x = x0 - step * 2 + (off % step); x < x1 + step; x += step) {
    ctx.moveTo(x, yTop);
    ctx.lineTo(x + 1, yTop + 2.6);
  }
  for (let x = x0 - step * 2 + (step - (off % step)); x < x1 + step; x += step) {
    ctx.moveTo(x, yBot);
    ctx.lineTo(x + 1, yBot - 2.6);
  }
  ctx.stroke();
  ctx.restore();
  // road wheels
  const span = x1 - x0 - r * 2;
  for (let i = 0; i < nWheels; i++) {
    const cx = x0 + r + (span * i) / Math.max(1, nWheels - 1);
    const cy = yTop + r;
    const wr = i === 0 || i === nWheels - 1 ? r * 0.58 : r * 0.68;
    circle(ctx, cx, cy, wr);
    ctx.fillStyle = vgrad(ctx, cy - wr, cy + wr, [
      [0, METAL_LIGHT],
      [1, METAL_DARK],
    ]);
    ctx.fill();
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.3;
    ctx.stroke();
    circle(ctx, cx, cy, wr * 0.35);
    ctx.fillStyle = art.kit.trim === 'gold' ? '#f6c542' : METAL;
    ctx.fill();
    const a = phase * TAU * (pose === 'move' ? 1 : 0);
    circle(ctx, cx + Math.cos(a) * wr * 0.62, cy + Math.sin(a) * wr * 0.62, 0.9);
    ctx.fillStyle = darken(METAL_DARK, 0.3);
    ctx.fill();
  }
}

function wheel(ctx: Ctx, art: FactionArt, cx: number, cy: number, r: number, pose: MapPose, phase: number): void {
  circle(ctx, cx, cy, r);
  ctx.fillStyle = vgrad(ctx, cy - r, cy + r, [
    [0, lighten(TIRE, 0.25)],
    [1, TIRE],
  ]);
  ctx.fill();
  ctx.strokeStyle = art.palette.ink;
  ctx.lineWidth = 1.8;
  ctx.stroke();
  circle(ctx, cx, cy, r * 0.48);
  ctx.fillStyle = art.kit.trim === 'gold' ? '#f6c542' : art.kit.hull === 'scrap' ? '#8a4a2a' : METAL_LIGHT;
  ctx.fill();
  ctx.lineWidth = 1;
  ctx.stroke();
  const a = pose === 'move' ? phase * TAU : 0.4;
  ctx.fillStyle = METAL_DARK;
  for (let k = 0; k < 4; k++) {
    const aa = a + (k * TAU) / 4;
    circle(ctx, cx + Math.cos(aa) * r * 0.28, cy + Math.sin(aa) * r * 0.28, 0.8);
    ctx.fill();
  }
}

/** Side skirt over the top of the tracks (sleek / angular / ornate / alpine kits). */
function skirt(u: UnitCtx, x: number, y: number, w: number, h: number): void {
  const { ctx, art } = u;
  const path = () => {
    if (art.kit.hull === 'angular') poly(ctx, [x, y, x + w, y, x + w - 4, y + h, x + 4, y + h]);
    else rrect(ctx, x, y, w, h, art.kit.hull === 'ornate' ? h / 2 : 2);
  };
  paintBody(ctx, art, path, x, y, w, h, { seed: 3, lw: 2.2 });
  if (art.kit.trim === 'gold' || art.kit.trim === 'chevron' || art.kit.trim === 'glow') drawTrim(ctx, art, x, y, w, h, true);
}

function glass(ctx: Ctx, ink: string, y0: number, y1: number): void {
  ctx.fillStyle = vgrad(ctx, y0, y1, [
    [0, '#ffffff'],
    [0.35, GLASS],
    [1, GLASS_DARK],
  ]);
  ctx.fill();
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.6;
  ctx.stroke();
}

function blink(phase: number, at = 0): boolean {
  const q = (phase + at) % 1;
  return q < 0.25;
}

// ---------------------------------------------------------------- infantry

const rifles: Drawer = (u) => {
  const { ctx, art, pose, phase } = u;
  groundShadow(ctx, 36, 33);
  const fp = (k: number) => ({ pose, phase: (phase + k * 0.33) % 1 });
  drawFigure(ctx, soldierSpec(art, 2, 'rifle'), -22, 27, 1.1, fp(2));
  drawFigure(ctx, soldierSpec(art, 0, 'rifle'), -3, 33, 1.24, fp(0));
  drawFigure(ctx, soldierSpec(art, 1, 'rifle'), 17, 29, 1.16, fp(1));
};

const rockets: Drawer = (u) => {
  const { ctx, art, pose, phase } = u;
  groundShadow(ctx, 34, 33);
  drawFigure(ctx, soldierSpec(art, 3, 'launcher'), -18, 28, 1.14, { pose, phase: (phase + 0.5) % 1 });
  drawFigure(ctx, soldierSpec(art, 1, 'launcher'), 2, 34, 1.26, { pose, phase, kneel: pose === 'idle' });
};

// ---------------------------------------------------------------- vehicles

const lighttank: Drawer = (u) => {
  const { ctx, art, pose, phase, faction } = u;
  const hull = art.kit.hull;
  groundShadow(ctx, 42);
  if (pose === 'move') {
    dust(ctx, -36, 30, phase);
    exhaust(ctx, -40, 2, phase, 1);
  }
  treads(ctx, art, -37, 35, 17, 32, 5, pose, phase);
  paintBody(ctx, art, () => hullPath(ctx, hull, -41, 1, 81, 19), -41, 1, 81, 19, { seed: 11 });
  if (hasSkirts(hull)) skirt(u, -38, 14, 74, 7);
  drawTrim(ctx, art, -41, 1, 81, 19);
  barrel(ctx, art, 10, -7, 34, 5);
  paintBody(ctx, art, () => hullPath(ctx, hull, -17, -15, 32, 17), -17, -15, 32, 17, { seed: 5 });
  drawTrim(ctx, art, -17, -15, 32, 17, true);
  cupola(ctx, art, -7, -15, 5.5);
  decal(ctx, faction, -1, -6, 5.2);
  // headlight
  rrect(ctx, 35, 4, 3.5, 3, 1);
  ctx.fillStyle = pose === 'move' ? '#fff6c4' : '#d9d2a0';
  ctx.fill();
};

const heavytank: Drawer = (u) => {
  const { ctx, art, pose, phase, faction } = u;
  const hull = art.kit.hull;
  groundShadow(ctx, 45);
  if (pose === 'move') {
    dust(ctx, -40, 30, phase);
    exhaust(ctx, -44, -2, phase, 1.2);
  }
  treads(ctx, art, -42, 39, 16, 33, 6, pose, phase);
  paintBody(ctx, art, () => hullPath(ctx, hull, -45, -3, 89, 21), -45, -3, 89, 21, { seed: 21 });
  // heavy side skirt for everyone
  skirt(u, -42, 12, 81, 9);
  drawTrim(ctx, art, -45, -3, 89, 21);
  barrel(ctx, art, 14, -13, 33, 7);
  // turret with bustle
  paintBody(ctx, art, () => hullPath(ctx, hull, -23, -23, 42, 21), -23, -23, 42, 21, { seed: 9 });
  drawTrim(ctx, art, -23, -23, 42, 21, true);
  // smoke dischargers
  ctx.fillStyle = METAL_DARK;
  for (const [x, y] of [
    [12, -21],
    [15, -19],
  ]) {
    circle(ctx, x, y, 1.6);
    ctx.fill();
  }
  cupola(ctx, art, -10, -23, 6.5);
  // antenna
  ctx.strokeStyle = art.palette.ink;
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  const sway = Math.sin(phase * TAU) * (pose === 'move' ? 3 : 1);
  ctx.moveTo(-18, -23);
  ctx.quadraticCurveTo(-20, -32, -22 + sway, -40);
  ctx.stroke();
  decal(ctx, faction, -4, -11, 6);
};

const artillery: Drawer = (u) => {
  const { ctx, art, pose, phase, faction } = u;
  const hull = art.kit.hull;
  const p = art.palette;
  groundShadow(ctx, 42);
  if (pose === 'move') {
    dust(ctx, -34, 30, phase);
    exhaust(ctx, -36, 6, phase, 0.9);
  }
  // recoil spade
  poly(ctx, [-38, 10, -46, 26, -41, 29, -34, 16]);
  ctx.fillStyle = METAL_DARK;
  ctx.fill();
  ctx.strokeStyle = p.ink;
  ctx.lineWidth = 1.8;
  ctx.stroke();
  treads(ctx, art, -34, 33, 18, 32, 5, pose, phase);
  paintBody(ctx, art, () => hullPath(ctx, hull, -38, 5, 74, 16), -38, 5, 74, 16, { seed: 31 });
  if (hasSkirts(hull)) skirt(u, -34, 15, 66, 6);
  drawTrim(ctx, art, -38, 5, 74, 16);
  // barrel (raised)
  barrel(ctx, art, -4, -5, 46, 5.5, -0.42);
  // gun housing
  const house = () => poly(ctx, [-34, -10, 0, -10, 6, 5, -34, 5]);
  paintBody(ctx, art, house, -34, -10, 40, 15, { seed: 4 });
  drawTrim(ctx, art, -34, -10, 34, 15, true);
  circle(ctx, -3, -4, 3.8);
  ctx.fillStyle = METAL;
  ctx.fill();
  ctx.strokeStyle = p.ink;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // ammo crate
  rrect(ctx, 14, -1, 12, 7, 1.2);
  ctx.fillStyle = '#7a6a3e';
  ctx.fill();
  ctx.stroke();
  decal(ctx, faction, -20, -2, 5);
};

const missiles: Drawer = (u) => {
  const { ctx, art, pose, phase, faction } = u;
  const hull = art.kit.hull;
  const p = art.palette;
  groundShadow(ctx, 43);
  if (pose === 'move') {
    dust(ctx, -36, 30, phase);
    exhaust(ctx, -42, 12, phase, 0.8);
  }
  // chassis
  rrect(ctx, -42, 12, 82, 9, 2);
  ctx.fillStyle = METAL_DARK;
  ctx.fill();
  ctx.strokeStyle = p.ink;
  ctx.lineWidth = 2;
  ctx.stroke();
  // launcher pod (raised)
  ctx.save();
  ctx.translate(-12, 10);
  ctx.rotate(-0.33);
  // strut
  ctx.fillStyle = METAL;
  ctx.fillRect(4, 0, 4, 8);
  const pod = () => hullPath(ctx, hull === 'nautical' || hull === 'organic' ? 'boxy' : hull, -28, -16, 44, 16);
  paintBody(ctx, art, pod, -28, -16, 44, 16, { seed: 17 });
  drawTrim(ctx, art, -28, -16, 44, 16, true);
  // missile tips on the front face
  for (let r = 0; r < 2; r++) {
    for (let c = 0; c < 3; c++) {
      const cx = 17.5;
      const cy = -12.5 + c * 4.6 + r * 0.3;
      ctx.beginPath();
      ctx.moveTo(cx - 1.5, cy - 1.8);
      ctx.lineTo(cx + 2.8 - r * 1.2, cy);
      ctx.lineTo(cx - 1.5, cy + 1.8);
      ctx.closePath();
      ctx.fillStyle = r === 0 ? '#e9e4d8' : p.accent;
      ctx.fill();
      ctx.strokeStyle = p.ink;
      ctx.lineWidth = 0.9;
      ctx.stroke();
    }
  }
  ctx.restore();
  // cab
  const cab = () => hullPath(ctx, hull, 14, -6, 26, 21);
  paintBody(ctx, art, cab, 14, -6, 26, 21, { seed: 2 });
  poly(ctx, [24, -3, 34, -3, 38, 5, 24, 5]);
  glass(ctx, p.ink, -3, 5);
  drawTrim(ctx, art, 14, -6, 26, 21, true);
  // wheels
  for (const x of [-27, -11, 25]) wheel(ctx, art, x, 25, 7.5, pose, phase);
  decal(ctx, faction, 19, 9, 4.2);
  if (blink(phase)) {
    circle(ctx, 30, -7, 1.6);
    ctx.fillStyle = '#ff9a3c';
    ctx.fill();
  }
};

const antiair: Drawer = (u) => {
  const { ctx, art, pose, phase, faction } = u;
  const hull = art.kit.hull;
  const p = art.palette;
  groundShadow(ctx, 40);
  if (pose === 'move') {
    dust(ctx, -32, 30, phase);
    exhaust(ctx, -38, 4, phase, 0.9);
  }
  treads(ctx, art, -33, 33, 18, 32, 5, pose, phase);
  paintBody(ctx, art, () => hullPath(ctx, hull, -37, 4, 73, 18), -37, 4, 73, 18, { seed: 41 });
  if (hasSkirts(hull)) skirt(u, -33, 15, 66, 7);
  drawTrim(ctx, art, -37, 4, 73, 18);
  // twin cannons
  barrel(ctx, art, 6, -9, 30, 3.2, -0.72, false);
  barrel(ctx, art, 9, -5, 30, 3.2, -0.72, false);
  // turret
  paintBody(ctx, art, () => hullPath(ctx, hull, -16, -11, 31, 16), -16, -11, 31, 16, { seed: 8 });
  drawTrim(ctx, art, -16, -11, 31, 16, true);
  // radar on a mast, always spinning
  ctx.strokeStyle = p.ink;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-9, -11);
  ctx.lineTo(-9, -21);
  ctx.stroke();
  const c = Math.cos(phase * TAU);
  ellipse(ctx, -9, -24, 1.5 + Math.abs(c) * 7, 4.6);
  ctx.fillStyle = c > 0 ? lighten(p.secondary, 0.2) : darken(METAL_LIGHT, 0.15);
  ctx.fill();
  ctx.strokeStyle = p.ink;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  decal(ctx, faction, -2, -3, 4.6);
};

const recon: Drawer = (u) => {
  const { ctx, art, pose, phase, faction } = u;
  const hull = art.kit.hull;
  const p = art.palette;
  groundShadow(ctx, 41);
  if (pose === 'move') {
    dust(ctx, -36, 30, phase);
    exhaust(ctx, -40, 12, phase, 0.7);
    // headlight beam
    poly(ctx, [37, 5, 50, 1, 50, 13]);
    ctx.fillStyle = 'rgba(255,246,196,0.35)';
    ctx.fill();
  }
  // antenna (behind body)
  const sway = Math.sin(phase * TAU) * (pose === 'move' ? 4 : 1.5);
  ctx.strokeStyle = p.ink;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(-30, 0);
  ctx.quadraticCurveTo(-31, -18, -34 + sway, -36);
  ctx.stroke();
  circle(ctx, -34 + sway, -36, 1.6);
  ctx.fillStyle = blink(phase) ? p.accent : darken(p.accent, 0.3);
  ctx.fill();
  // spare wheel
  circle(ctx, -40, 8, 6);
  ctx.fillStyle = TIRE;
  ctx.fill();
  ctx.strokeStyle = p.ink;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  paintBody(ctx, art, () => hullPath(ctx, hull === 'nautical' ? 'organic' : hull, -40, -2, 80, 24), -40, -2, 80, 24, { seed: 51 });
  // windshield slit
  poly(ctx, [16, 2, 28, 2, 32, 8, 16, 8]);
  glass(ctx, p.ink, 2, 8);
  drawTrim(ctx, art, -40, -2, 80, 24);
  // turret + MG
  barrel(ctx, art, 8, -9, 22, 2.6, -0.04, false);
  paintBody(ctx, art, () => hullPath(ctx, hull, -12, -15, 22, 13), -12, -15, 22, 13, { seed: 6 });
  // wheels
  wheel(ctx, art, -22, 24, 9, pose, phase);
  wheel(ctx, art, 22, 24, 9, pose, phase);
  rrect(ctx, 36, 5, 3.5, 3.4, 1);
  ctx.fillStyle = pose === 'move' ? '#fff6c4' : '#d9d2a0';
  ctx.fill();
  decal(ctx, faction, -14, 8, 4.8);
};

// ---------------------------------------------------------------- aircraft

const gunship: Drawer = (u) => {
  const { ctx, art, pose, phase, faction } = u;
  const p = art.palette;
  airShadow(ctx, 30);
  const lift = pose === 'move' ? -2 : 0;
  ctx.save();
  ctx.translate(0, lift);
  // skids
  ctx.strokeStyle = p.ink;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(-14, 15);
  ctx.lineTo(22, 15);
  ctx.quadraticCurveTo(28, 15, 29, 11);
  ctx.moveTo(-6, 6);
  ctx.lineTo(-7, 15);
  ctx.moveTo(14, 6);
  ctx.lineTo(15, 15);
  ctx.stroke();
  ctx.strokeStyle = METAL_LIGHT;
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(-14, 15);
  ctx.lineTo(22, 15);
  ctx.stroke();
  // tail boom + fin
  const boom = () => poly(ctx, [-10, -12, -44, -14, -45, -8, -10, 0]);
  paintBody(ctx, art, boom, -45, -14, 35, 14, { seed: 61 });
  const fin = () => poly(ctx, [-44, -13, -49, -27, -43, -27, -38, -12]);
  paintBody(ctx, art, fin, -49, -27, 11, 15, { seed: 2, camo: false });
  // tail rotor
  ellipse(ctx, -46, -11, 7, 7);
  ctx.fillStyle = 'rgba(220,225,232,0.22)';
  ctx.fill();
  const ta = phase * TAU * 2;
  ctx.strokeStyle = p.ink;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-46 + Math.cos(ta) * 7, -11 + Math.sin(ta) * 7);
  ctx.lineTo(-46 - Math.cos(ta) * 7, -11 - Math.sin(ta) * 7);
  ctx.stroke();
  // fuselage
  const body = () => {
    ctx.beginPath();
    ctx.moveTo(35, -2);
    ctx.quadraticCurveTo(30, -19, 8, -20);
    ctx.lineTo(-10, -16);
    ctx.quadraticCurveTo(-19, -9, -14, 3);
    ctx.lineTo(14, 7);
    ctx.quadraticCurveTo(34, 7, 35, -2);
    ctx.closePath();
  };
  paintBody(ctx, art, body, -19, -20, 54, 27, { seed: 62 });
  drawTrim(ctx, art, -14, -18, 44, 22, true);
  // canopy
  ctx.beginPath();
  ctx.moveTo(17, -17);
  ctx.quadraticCurveTo(29, -14, 33, -2);
  ctx.lineTo(17, -3);
  ctx.closePath();
  glass(ctx, p.ink, -17, -2);
  // engine housing
  rrect(ctx, -7, -25, 22, 6.5, 2.5);
  ctx.fillStyle = vgrad(ctx, -25, -18, [
    [0, p.light],
    [1, p.shade],
  ]);
  ctx.fill();
  ctx.strokeStyle = p.ink;
  ctx.lineWidth = 1.6;
  ctx.stroke();
  // stub wing + rocket pod
  rrect(ctx, -4, -1, 18, 3.5, 1.2);
  ctx.fillStyle = darken(p.shade, 0.1);
  ctx.fill();
  ctx.stroke();
  rrect(ctx, 0, 1.5, 15, 6, 3);
  ctx.fillStyle = METAL_DARK;
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = p.accent;
  circle(ctx, 15, 4.5, 1.6);
  ctx.fill();
  decal(ctx, faction, -27, -8, 4);
  // main rotor
  ctx.strokeStyle = p.ink;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(4, -25);
  ctx.lineTo(4, -30);
  ctx.stroke();
  ellipse(ctx, 4, -31, 42, 5.5);
  ctx.fillStyle = 'rgba(210,218,228,0.2)';
  ctx.fill();
  const th = phase * Math.PI;
  for (const off of [0, Math.PI / 2]) {
    const a = th + off;
    const dx = Math.cos(a) * 42;
    const dy = Math.sin(a) * 5.5;
    ctx.beginPath();
    ctx.moveTo(4 - dx, -31 - dy);
    ctx.lineTo(4 + dx, -31 + dy);
    ctx.strokeStyle = alpha(p.ink, 0.85);
    ctx.lineWidth = 2.4;
    ctx.stroke();
  }
  circle(ctx, 4, -31, 2.4);
  ctx.fillStyle = METAL_DARK;
  ctx.fill();
  ctx.restore();
};

function afterburner(ctx: Ctx, x: number, y: number, len: number, h: number): void {
  const g = ctx.createLinearGradient(x, 0, x - len, 0);
  g.addColorStop(0, 'rgba(255,255,240,0.95)');
  g.addColorStop(0.3, 'rgba(255,214,90,0.9)');
  g.addColorStop(0.7, 'rgba(255,120,40,0.6)');
  g.addColorStop(1, 'rgba(255,80,20,0)');
  ctx.beginPath();
  ctx.moveTo(x, y - h);
  ctx.quadraticCurveTo(x - len * 0.6, y - h * 0.8, x - len, y);
  ctx.quadraticCurveTo(x - len * 0.6, y + h * 0.8, x, y + h);
  ctx.closePath();
  ctx.fillStyle = g;
  ctx.fill();
}

const fighter: Drawer = (u) => {
  const { ctx, art, pose, phase, faction } = u;
  const p = art.palette;
  airShadow(ctx, 32);
  ctx.save();
  ctx.translate(0, -4);
  const flick = 0.5 + 0.5 * Math.sin(phase * TAU * 2);
  afterburner(ctx, -40, -4, pose === 'move' ? 12 + flick * 5 : 5 + flick * 2, 3.4);
  // far wing
  poly(ctx, [-2, -10, -20, -25, -28, -25, -18, -9]);
  ctx.fillStyle = vgrad(ctx, -25, -9, [
    [0, p.shade],
    [1, darken(p.shade, 0.2)],
  ]);
  ctx.fill();
  ctx.strokeStyle = p.ink;
  ctx.lineWidth = 2;
  ctx.stroke();
  // tail fin
  const fin = () => poly(ctx, [-24, -9, -36, -29, -43, -29, -38, -7]);
  paintBody(ctx, art, fin, -43, -29, 19, 22, { seed: 3 });
  // fuselage
  const body = () => {
    ctx.beginPath();
    ctx.moveTo(47, -4);
    ctx.quadraticCurveTo(34, -12, 14, -12);
    ctx.lineTo(-30, -10);
    ctx.lineTo(-41, -7);
    ctx.lineTo(-41, -1);
    ctx.lineTo(-28, 2);
    ctx.lineTo(20, 3);
    ctx.quadraticCurveTo(38, 2, 47, -4);
    ctx.closePath();
  };
  paintBody(ctx, art, body, -41, -12, 88, 15, { seed: 71 });
  drawTrim(ctx, art, -30, -12, 60, 15, true);
  // canopy
  ctx.beginPath();
  ctx.moveTo(4, -11);
  ctx.quadraticCurveTo(14, -22, 28, -11);
  ctx.closePath();
  glass(ctx, p.ink, -20, -11);
  // intake
  poly(ctx, [6, -3, 16, -3, 14, 2, 6, 2]);
  ctx.fillStyle = darken(p.ink, 0.1);
  ctx.fill();
  // near wing + stab
  const wing = () => poly(ctx, [10, 0, -12, 15, -26, 15, -15, 0]);
  paintBody(ctx, art, wing, -26, 0, 36, 15, { seed: 5, camo: true });
  const stab = () => poly(ctx, [-30, 0, -40, 8, -47, 8, -41, -2]);
  paintBody(ctx, art, stab, -47, -2, 17, 10, { seed: 6, camo: false });
  // wingtip missile
  rrect(ctx, -10, 10, 14, 2.6, 1.3);
  ctx.fillStyle = '#e9e7e0';
  ctx.fill();
  ctx.strokeStyle = p.ink;
  ctx.lineWidth = 1;
  ctx.stroke();
  decal(ctx, faction, -36, -18, 4.4);
  if (blink(phase, 0.5)) {
    circle(ctx, -24, 14, 1.4);
    ctx.fillStyle = '#ff4d4d';
    ctx.fill();
  }
  ctx.restore();
};

function propeller(ctx: Ctx, ink: string, x: number, y: number, r: number, phase: number): void {
  ellipse(ctx, x, y, 2.2, r);
  ctx.fillStyle = 'rgba(220,226,234,0.28)';
  ctx.fill();
  const a = phase * TAU;
  ctx.strokeStyle = alpha(ink, 0.85);
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(x, y - Math.cos(a) * r);
  ctx.lineTo(x, y + Math.cos(a) * r);
  ctx.moveTo(x + 0.5, y - Math.sin(a) * r);
  ctx.lineTo(x + 0.5, y + Math.sin(a) * r);
  ctx.stroke();
}

const bomber: Drawer = (u) => {
  const { ctx, art, phase, faction } = u;
  const p = art.palette;
  airShadow(ctx, 38);
  ctx.save();
  ctx.translate(0, -4);
  // far wing
  poly(ctx, [8, -13, -6, -30, -20, -30, -12, -12]);
  ctx.fillStyle = vgrad(ctx, -30, -12, [
    [0, p.shade],
    [1, darken(p.shade, 0.25)],
  ]);
  ctx.fill();
  ctx.strokeStyle = p.ink;
  ctx.lineWidth = 2;
  ctx.stroke();
  // far engine prop
  rrect(ctx, -4, -26, 12, 5, 2.5);
  ctx.fillStyle = METAL_DARK;
  ctx.fill();
  ctx.stroke();
  propeller(ctx, p.ink, 9, -23.5, 5.5, phase + 0.2);
  // twin tail fins
  const fin = () => poly(ctx, [-34, -13, -42, -31, -49, -31, -45, -11]);
  paintBody(ctx, art, fin, -49, -31, 15, 20, { seed: 3 });
  // fuselage
  const body = () => {
    ctx.beginPath();
    ctx.moveTo(45, -3);
    ctx.quadraticCurveTo(42, -17, 22, -17);
    ctx.lineTo(-34, -14);
    ctx.quadraticCurveTo(-47, -12, -47, -5);
    ctx.lineTo(-40, 4);
    ctx.lineTo(20, 6);
    ctx.quadraticCurveTo(43, 6, 45, -3);
    ctx.closePath();
  };
  paintBody(ctx, art, body, -47, -17, 92, 23, { seed: 81 });
  drawTrim(ctx, art, -36, -16, 70, 21, true);
  // nose glazing
  ctx.beginPath();
  ctx.moveTo(30, -15);
  ctx.quadraticCurveTo(42, -13, 44, -4);
  ctx.lineTo(32, -6);
  ctx.closePath();
  glass(ctx, p.ink, -15, -4);
  // bomb bay
  ctx.strokeStyle = alpha(p.ink, 0.7);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(-14, 4);
  ctx.lineTo(10, 5);
  ctx.moveTo(-2, 0);
  ctx.lineTo(-2, 5);
  ctx.stroke();
  // near wing
  const wing = () => poly(ctx, [16, 1, -6, 21, -28, 21, -14, 1]);
  paintBody(ctx, art, wing, -28, 1, 44, 20, { seed: 7 });
  // engines on the near wing
  for (const [ex, ey] of [
    [0, 7],
    [-12, 14],
  ]) {
    rrect(ctx, ex, ey, 15, 6, 3);
    ctx.fillStyle = vgrad(ctx, ey, ey + 6, [
      [0, METAL_LIGHT],
      [1, METAL_DARK],
    ]);
    ctx.fill();
    ctx.strokeStyle = p.ink;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    propeller(ctx, p.ink, ex + 16, ey + 3, 7, phase + ex * 0.01);
  }
  decal(ctx, faction, -40, -21, 4.4);
  ctx.restore();
};

// ---------------------------------------------------------------- ships

function shipHull(ctx: Ctx, hull: Hull, x0: number, x1: number, yd: number, yk: number): void {
  const H = yk - yd;
  switch (hull) {
    case 'boxy':
      poly(ctx, [x0, yd, x1 - 10, yd, x1, yd - 2, x1 - 7, yk, x0 + 4, yk, x0, yd + H * 0.45]);
      return;
    case 'sleek':
      poly(ctx, [x0 - 1, yd, x1 - 14, yd, x1 + 1, yd - 3.5, x1 - 12, yk, x0 + 7, yk, x0 - 2, yd + H * 0.3]);
      return;
    case 'angular':
      poly(ctx, [x0, yd, x1 - 12, yd, x1, yd - 3, x1 - 5, yd + H * 0.45, x1 - 13, yk, x0 + 6, yk, x0, yd + H * 0.55]);
      return;
    case 'scrap':
      poly(ctx, [x0, yd + 1, x0 + (x1 - x0) * 0.4, yd - 1, x0 + (x1 - x0) * 0.45, yd + 1.5, x1 - 9, yd, x1 + 1, yd - 2, x1 - 6, yd + H * 0.6, x1 - 11, yk, x0 + 3, yk + 0.5, x0 - 1, yd + H * 0.5]);
      return;
    default: {
      // nautical / organic / ornate / alpine: curved sheer and rounded bow
      ctx.beginPath();
      ctx.moveTo(x0, yd);
      ctx.quadraticCurveTo((x0 + x1) / 2, yd + 1.5, x1 - 4, yd - 2.5);
      ctx.quadraticCurveTo(x1 + 2, yd - 3, x1, yd);
      ctx.quadraticCurveTo(x1 - 4, yk, x1 - 16, yk);
      ctx.lineTo(x0 + 7, yk);
      ctx.quadraticCurveTo(x0, yk, x0, yd + H * 0.4);
      ctx.closePath();
    }
  }
}

function ship(u: UnitCtx, x0: number, x1: number, yd: number, yk: number, seed: number): void {
  const { ctx, art } = u;
  const hull = art.kit.hull;
  paintBody(ctx, art, () => shipHull(ctx, hull, x0, x1, yd, yk), x0, yd - 3, x1 - x0, yk - yd + 3, { seed });
  // deck plane
  ctx.save();
  shipHull(ctx, hull, x0, x1, yd, yk);
  ctx.clip();
  ctx.fillStyle = alpha(lighten(art.palette.secondary, 0.3), 0.55);
  ctx.fillRect(x0 - 2, yd - 4, x1 - x0 + 4, 3.6);
  ctx.restore();
  drawTrim(ctx, art, x0 + 4, yd, x1 - x0 - 12, yk - yd);
}

function waterline(ctx: Ctx, x0: number, x1: number, y: number, pose: MapPose, phase: number, depth = 7): void {
  // translucent water over the lower hull, plus foam
  ctx.beginPath();
  ctx.moveTo(x0 - 1, y);
  const n = 8;
  for (let i = 0; i <= n; i++) {
    const x = x0 - 1 + ((x1 - x0 + 2) * i) / n;
    ctx.lineTo(x, y + Math.sin(phase * TAU + i * 1.3) * 0.9);
  }
  ctx.lineTo(x1 + 1, y + depth);
  ctx.lineTo(x0 - 1, y + depth);
  ctx.closePath();
  ctx.fillStyle = 'rgba(38,110,190,0.42)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  for (let i = 0; i <= n; i++) {
    const x = x0 - 1 + ((x1 - x0 + 2) * i) / n;
    const yy = y + Math.sin(phase * TAU + i * 1.3) * 0.9;
    if (i === 0) ctx.moveTo(x, yy);
    else ctx.lineTo(x, yy);
  }
  ctx.stroke();
  // bow wave and wake
  const m = pose === 'move' ? 1 : 0.45;
  ctx.strokeStyle = `rgba(255,255,255,${0.85 * m})`;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  const bw = 3 + Math.sin(phase * TAU) * 1.2;
  ctx.moveTo(x1 - 2, y - 1);
  ctx.quadraticCurveTo(x1 + 1 + bw * 0.6, y + 1, x1 + bw * 0.6, y + 4);
  ctx.stroke();
  if (pose === 'move') {
    for (let k = 0; k < 3; k++) {
      const q = (phase + k / 3) % 1;
      ctx.strokeStyle = `rgba(255,255,255,${(0.8 * (1 - q)).toFixed(3)})`;
      ctx.beginPath();
      ctx.moveTo(x0 + 10 - q * 10, y + 2 + q * 2);
      ctx.lineTo(x0 + 5 - q * 10, y + 2 + q * 3);
      ctx.stroke();
    }
  }
}

function smoke(ctx: Ctx, x: number, y: number, phase: number): void {
  for (let k = 0; k < 3; k++) {
    const q = (phase + k / 3) % 1;
    circle(ctx, x - q * 8, y - q * 12, 2.2 + q * 4);
    ctx.fillStyle = `rgba(90,92,98,${(0.5 * (1 - q)).toFixed(3)})`;
    ctx.fill();
  }
}

function deckBlock(u: UnitCtx, x: number, y: number, w: number, h: number, windows: number): void {
  const { ctx, art } = u;
  const p = art.palette;
  const tone = art.kit.hull === 'scrap' ? 'metal' : 'secondary';
  paintBody(ctx, art, () => rrect(ctx, x, y, w, h, art.kit.hull === 'angular' ? 0.5 : 2), x, y, w, h, { tone, lw: 2 });
  if (windows > 0) {
    const ww = (w - 4) / windows;
    for (let i = 0; i < windows; i++) {
      rrect(ctx, x + 2 + i * ww + 0.6, y + 2, ww - 1.4, Math.min(3.2, h * 0.35), 0.8);
      ctx.fillStyle = art.kit.trim === 'glow' ? p.accent : GLASS_DARK;
      ctx.fill();
    }
  }
}

function deckGun(u: UnitCtx, x: number, y: number, len: number, barrels = 1, big = false): void {
  const { ctx, art } = u;
  const t = big ? 2.4 : 2.6;
  for (let b = 0; b < barrels; b++) barrel(ctx, art, x + 2, y - 2 + (b - (barrels - 1) / 2) * (big ? 2.1 : 2.4), len, t, -0.03, false);
  const w = big ? 16 : 10;
  const h = big ? 8 : 6;
  paintBody(ctx, art, () => {
    ctx.beginPath();
    ctx.moveTo(x - w / 2, y + h / 2);
    ctx.lineTo(x - w / 2, y - h / 4);
    ctx.quadraticCurveTo(x - w / 2, y - h / 2, x, y - h / 2);
    ctx.lineTo(x + w / 2, y - h / 2 + 1);
    ctx.lineTo(x + w / 2 + 1, y + h / 2);
    ctx.closePath();
  }, x - w / 2, y - h / 2, w, h, { seed: 2, lw: 1.8 });
}

const gunboat: Drawer = (u) => {
  const { ctx, art, pose, phase, faction } = u;
  const p = art.palette;
  ellipse(ctx, 0, 27, 44, 6);
  ctx.fillStyle = 'rgba(10,40,80,0.25)';
  ctx.fill();
  // mast + flag (behind cabin)
  flag(ctx, -12, -6, 24, 11, 7, p.primary, p.secondary, p.ink, phase);
  ship(u, -40, 43, 8, 25, 91);
  deckBlock(u, -20, -6, 24, 15, 3);
  deckGun(u, 24, 4, 14);
  // life ring
  circle(ctx, -28, 13, 3.4);
  ctx.strokeStyle = p.ink;
  ctx.lineWidth = 3.6;
  ctx.stroke();
  ctx.strokeStyle = '#ff7a59';
  ctx.lineWidth = 2;
  ctx.stroke();
  decal(ctx, faction, 8, 15, 4.2);
  waterline(ctx, -40, 43, 21, pose, phase, 7);
};

const destroyer: Drawer = (u) => {
  const { ctx, art, pose, phase, faction } = u;
  const p = art.palette;
  ellipse(ctx, 0, 27, 48, 6);
  ctx.fillStyle = 'rgba(10,40,80,0.25)';
  ctx.fill();
  smoke(ctx, -20, -18, phase);
  // mast with spinning radar
  ctx.strokeStyle = p.ink;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(4, -12);
  ctx.lineTo(4, -32);
  ctx.moveTo(-1, -25);
  ctx.lineTo(9, -25);
  ctx.stroke();
  const c = Math.cos(phase * TAU);
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(4 - 8 * c, -33);
  ctx.lineTo(4 + 8 * c, -33);
  ctx.stroke();
  ship(u, -45, 45, 6, 24, 93);
  // funnel
  paintBody(ctx, art, () => poly(ctx, [-26, 5, -24, -14, -15, -14, -14, 5]), -26, -14, 12, 19, { seed: 3, lw: 2 });
  ctx.fillStyle = p.ink;
  ctx.fillRect(-24.5, -14, 9.5, 2.6);
  deckBlock(u, -12, -12, 26, 18, 4);
  deckBlock(u, -7, -19, 14, 8, 2);
  deckGun(u, 28, 2, 15);
  // VLS / torpedo box
  rrect(ctx, -40, -1, 12, 7, 1.2);
  ctx.fillStyle = METAL;
  ctx.fill();
  ctx.strokeStyle = p.ink;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  decal(ctx, faction, 20, 13, 4.4);
  waterline(ctx, -45, 45, 20, pose, phase, 8);
};

const submarine: Drawer = (u) => {
  const { ctx, art, pose, phase, faction } = u;
  const p = art.palette;
  ellipse(ctx, 0, 26, 48, 6);
  ctx.fillStyle = 'rgba(10,40,80,0.3)';
  ctx.fill();
  const hullFn = () => {
    ctx.beginPath();
    ctx.moveTo(-47, 16);
    ctx.quadraticCurveTo(-47, 8, -30, 8);
    ctx.lineTo(28, 8);
    ctx.quadraticCurveTo(48, 9, 47, 17);
    ctx.quadraticCurveTo(43, 26, 22, 26);
    ctx.lineTo(-36, 26);
    ctx.quadraticCurveTo(-47, 25, -47, 16);
    ctx.closePath();
  };
  // periscope (raises and turns)
  const up = 0.5 + 0.5 * Math.sin(phase * TAU);
  ctx.strokeStyle = p.ink;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(10, -9);
  ctx.lineTo(10, -16 - up * 5);
  ctx.stroke();
  rrect(ctx, Math.cos(phase * TAU) > 0 ? 9 : 6, -19 - up * 5, 5, 3, 1);
  ctx.fillStyle = METAL_DARK;
  ctx.fill();
  paintBody(ctx, art, hullFn, -47, 8, 94, 18, { seed: 95 });
  // sail
  const sail = () => {
    if (art.kit.hull === 'angular' || art.kit.hull === 'sleek') poly(ctx, [-8, 9, -3, -10, 15, -10, 18, 9]);
    else {
      ctx.beginPath();
      ctx.moveTo(-8, 9);
      ctx.lineTo(-5, -6);
      ctx.quadraticCurveTo(-4, -10, 2, -10);
      ctx.lineTo(13, -10);
      ctx.quadraticCurveTo(17, -9, 17, -4);
      ctx.lineTo(18, 9);
      ctx.closePath();
    }
  };
  paintBody(ctx, art, sail, -8, -10, 26, 19, { seed: 96 });
  drawTrim(ctx, art, -8, -10, 26, 19, true);
  // dive planes
  poly(ctx, [-6, -1, -15, 0, -15, 2, -6, 2]);
  ctx.fillStyle = p.shade;
  ctx.fill();
  ctx.strokeStyle = p.ink;
  ctx.lineWidth = 1.4;
  ctx.stroke();
  decal(ctx, faction, 5, -1, 3.8);
  waterline(ctx, -47, 47, 16, pose, phase, 12);
  // bubbles
  for (let k = 0; k < 3; k++) {
    const q = (phase + k / 3) % 1;
    circle(ctx, -44 - k * 2, 22 - q * 10, 1 + q * 1.2);
    ctx.strokeStyle = `rgba(255,255,255,${(0.8 * (1 - q)).toFixed(3)})`;
    ctx.lineWidth = 0.9;
    ctx.stroke();
  }
};

const battleship: Drawer = (u) => {
  const { ctx, art, pose, phase, faction } = u;
  const p = art.palette;
  ellipse(ctx, 0, 27, 50, 6.5);
  ctx.fillStyle = 'rgba(10,40,80,0.28)';
  ctx.fill();
  smoke(ctx, -18, -24, phase);
  // mast + radar
  ctx.strokeStyle = p.ink;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(2, -22);
  ctx.lineTo(2, -38);
  ctx.moveTo(-4, -31);
  ctx.lineTo(8, -31);
  ctx.stroke();
  const c = Math.cos(phase * TAU);
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(2 - 7 * c, -39);
  ctx.lineTo(2 + 7 * c, -39);
  ctx.stroke();
  ship(u, -46, 46, 4, 25, 97);
  // funnel
  paintBody(ctx, art, () => poly(ctx, [-25, 3, -23, -22, -13, -22, -12, 3]), -25, -22, 13, 25, { seed: 5, lw: 2 });
  ctx.fillStyle = p.ink;
  ctx.fillRect(-23.5, -22, 10.5, 3);
  // superstructure tiers
  deckBlock(u, -11, -11, 26, 15, 4);
  deckBlock(u, -7, -22, 18, 12, 3);
  // main turrets (front and rear) with triple barrels
  deckGun(u, 25, -3, 19, 3, true);
  deckGun(u, -36, -3, 11, 3, true);
  // secondary gun
  deckGun(u, 14, 4, 8);
  decal(ctx, faction, -30, 12, 4.6);
  if (blink(phase, 0.25)) {
    circle(ctx, 2, -38, 1.5);
    ctx.fillStyle = '#ff4d4d';
    ctx.fill();
  }
  waterline(ctx, -46, 46, 20, pose, phase, 8);
};

const DRAWERS: Record<Exclude<UnitKind, 'commander'>, Drawer> = {
  rifles,
  rockets,
  recon,
  lighttank,
  heavytank,
  artillery,
  missiles,
  antiair,
  gunship,
  fighter,
  bomber,
  gunboat,
  destroyer,
  submarine,
  battleship,
};

/**
 * Draw one unit token. Commanders are drawn by drawCommanderMapUnit; asking for kind
 * 'commander' here draws a generic officer in the faction's colours.
 */
export function drawMapUnit(ctx: Ctx, kind: UnitKind, faction: FactionId, size: number, pose: MapPose, phase: number): void {
  const art = FACTION_ART[faction];
  normalised(ctx, size, () => {
    const u: UnitCtx = { ctx, art, faction, pose, phase: ((phase % 1) + 1) % 1 };
    if (kind === 'commander') {
      groundShadow(ctx, 22, 34);
      drawFigure(ctx, { ...soldierSpec(art, 0, 'pistol'), arm: 'point' }, 0, 34, 1.45, { pose, phase: u.phase });
      return;
    }
    DRAWERS[kind](u);
  });
}

