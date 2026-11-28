// Side-view battle vehicles. Ground at y = 0, facing right. Each drawer paints its own
// soft ground shadow so the cached sprite drops straight onto any backdrop.
import type { FactionArt } from '@/art/factionArt';
import { decal, drawBarrel, drawTracks, drawWheel, glass, hullPath, paintHull, turretPath } from './kit';
import { type Ctx, circle, ellipse, polyPath, rgba, roundRectPath, shade } from './util';

function groundShadow(ctx: Ctx, x0: number, x1: number): void {
  ellipse(ctx, (x0 + x1) / 2, 0, (x1 - x0) / 2 + 6, 5, 'rgba(0,0,0,0.28)');
}

function exhaust(ctx: Ctx, art: FactionArt, x: number, y: number): void {
  ctx.beginPath();
  roundRectPath(ctx, x - 6, y - 3, 7, 6, 2);
  ctx.fillStyle = shade(art.palette.ink, 0.3);
  ctx.fill();
  ctx.strokeStyle = art.palette.ink;
  ctx.lineWidth = 1.2;
  ctx.stroke();
}

function hatch(ctx: Ctx, art: FactionArt, x: number, y: number, w: number): void {
  ctx.beginPath();
  roundRectPath(ctx, x, y - 6, w, 7, 2.5);
  ctx.fillStyle = shade(art.palette.primary, -0.15);
  ctx.fill();
  ctx.strokeStyle = art.palette.ink;
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function antenna(ctx: Ctx, art: FactionArt, x: number, y: number, h: number): void {
  ctx.strokeStyle = art.palette.ink;
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.quadraticCurveTo(x - 3, y - h * 0.6, x - 7, y - h);
  ctx.stroke();
  circle(ctx, x - 7, y - h, 1.4, art.palette.accent);
}

export function drawLightTank(ctx: Ctx, art: FactionArt): void {
  const k = art.kit.hull;
  groundShadow(ctx, -56, 56);
  drawTracks(ctx, art, -54, 54, 20, 5);
  paintHull(ctx, art, hullPath(ctx, k, -58, 58, -36, -16, 11), -58, 58, -36, -16, 11);
  exhaust(ctx, art, -56, -30);
  drawBarrel(ctx, art, 16, -46, 46, 5, 0, false);
  paintHull(ctx, art, turretPath(ctx, k, -26, 24, -56, -36), -26, 24, -56, -36, 12);
  hatch(ctx, art, -16, -56, 11);
  decal(ctx, art, -4, -45, 5.2);
  if (k === 'angular' || k === 'sleek') antenna(ctx, art, -20, -56, 18);
}

export function drawHeavyTank(ctx: Ctx, art: FactionArt): void {
  const k = art.kit.hull;
  groundShadow(ctx, -66, 66);
  drawTracks(ctx, art, -64, 64, 24, 6);
  // side skirts
  paintHull(ctx, art, hullPath(ctx, k, -64, 64, -26, -13, 21), -64, 64, -26, -13, 21, { trim: false, base: shade(art.palette.primary, -0.08) });
  paintHull(ctx, art, hullPath(ctx, k, -68, 66, -44, -24, 22), -68, 66, -44, -24, 22);
  exhaust(ctx, art, -66, -36);
  drawBarrel(ctx, art, 24, -56, 60, 7, 0, true);
  paintHull(ctx, art, turretPath(ctx, k, -36, 32, -68, -44), -36, 32, -68, -44, 23);
  hatch(ctx, art, -24, -68, 14);
  // coaxial MG + periscope
  ctx.fillStyle = art.palette.ink;
  ctx.fillRect(-12, -76, 3, 8);
  decal(ctx, art, -6, -55, 6.2);
  antenna(ctx, art, -30, -68, 24);
}

export function drawRecon(ctx: Ctx, art: FactionArt): void {
  const k = art.kit.hull;
  groundShadow(ctx, -48, 50);
  drawWheel(ctx, art, -28, -11, 11);
  drawWheel(ctx, art, 28, -11, 11);
  const body = hullPath(ctx, k, -50, 50, -38, -14, 31);
  paintHull(ctx, art, body, -50, 50, -38, -14, 31);
  // wheel arches
  ctx.fillStyle = shade(art.palette.ink, 0.1);
  for (const x of [-28, 28]) {
    ctx.beginPath();
    ctx.arc(x, -13, 13, Math.PI, Math.PI * 2);
    ctx.lineTo(x + 13, -14);
    ctx.fill();
  }
  drawWheel(ctx, art, -28, -11, 11);
  drawWheel(ctx, art, 28, -11, 11);
  // windscreen slit
  glass(ctx, () => polyPath(ctx, [[24, -36], [38, -36], [44, -28], [26, -28]]), art.palette.ink, '#6ab0d8', 30, -32, 12);
  // ring mount + MG
  drawBarrel(ctx, art, 6, -45, 24, 2.8, 0, false);
  paintHull(ctx, art, turretPath(ctx, k, -14, 10, -48, -37), -14, 10, -48, -37, 32, { trim: false });
  decal(ctx, art, -26, -26, 5);
  antenna(ctx, art, -40, -38, 22);
}

export const ARTILLERY_ANGLE = -0.55;

export function drawArtillery(ctx: Ctx, art: FactionArt): void {
  const k = art.kit.hull;
  groundShadow(ctx, -56, 56);
  drawTracks(ctx, art, -54, 54, 20, 5);
  paintHull(ctx, art, hullPath(ctx, k, -58, 56, -36, -16, 41), -58, 56, -36, -16, 41);
  drawBarrel(ctx, art, 12, -52, 54, 6, ARTILLERY_ANGLE, true);
  // recoil cylinders
  ctx.save();
  ctx.translate(12, -52);
  ctx.rotate(ARTILLERY_ANGLE);
  ctx.fillStyle = shade(art.palette.primary, -0.35);
  ctx.fillRect(0, 3, 20, 4);
  ctx.restore();
  paintHull(ctx, art, turretPath(ctx, 'boxy', -44, 20, -62, -36), -44, 20, -62, -36, 42);
  hatch(ctx, art, -36, -62, 12);
  decal(ctx, art, -14, -48, 6);
  // stowed spade at the rear
  ctx.fillStyle = shade(art.palette.ink, 0.25);
  ctx.fillRect(-64, -26, 6, 16);
}

export const MISSILE_ANGLE = -0.62;
export const MISSILE_PIVOT: [number, number] = [-20, -32];
export const MISSILE_BOX = 58;

export function drawMissiles(ctx: Ctx, art: FactionArt): void {
  const k = art.kit.hull;
  const p = art.palette;
  groundShadow(ctx, -58, 58);
  // chassis frame
  ctx.beginPath();
  roundRectPath(ctx, -58, -26, 114, 12, 3);
  ctx.fillStyle = shade(p.secondary, k === 'alpine' || k === 'nautical' || k === 'ornate' ? -0.55 : -0.1);
  ctx.fill();
  ctx.strokeStyle = p.ink;
  ctx.lineWidth = 1.8;
  ctx.stroke();
  for (const x of [-40, -18, 36]) drawWheel(ctx, art, x, -10, 10);
  // cab
  const cab = hullPath(ctx, k, 22, 58, -50, -20, 51);
  paintHull(ctx, art, cab, 22, 58, -50, -20, 51, { trim: false });
  glass(ctx, () => polyPath(ctx, [[40, -46], [52, -46], [56, -34], [42, -34]]), p.ink, '#6ab0d8', 46, -40, 10);
  // launcher box on its pivot
  ctx.save();
  ctx.translate(MISSILE_PIVOT[0], MISSILE_PIVOT[1]);
  ctx.rotate(MISSILE_ANGLE);
  const box = hullPath(ctx, 'boxy', -6, MISSILE_BOX, -12, 12, 52);
  paintHull(ctx, art, box, -6, MISSILE_BOX, -12, 12, 52);
  // missile noses
  for (let i = 0; i < 3; i++) {
    const y = -7 + i * 7;
    ctx.beginPath();
    ctx.moveTo(MISSILE_BOX - 1, y - 2.6);
    ctx.lineTo(MISSILE_BOX + 5, y);
    ctx.lineTo(MISSILE_BOX - 1, y + 2.6);
    ctx.closePath();
    ctx.fillStyle = '#e8e4da';
    ctx.fill();
    ctx.strokeStyle = p.ink;
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = p.primary;
    ctx.fillRect(MISSILE_BOX - 1, y - 2.6, 1.6, 5.2);
  }
  decal(ctx, art, 22, 0, 5.4);
  ctx.restore();
  // lift ram
  ctx.strokeStyle = shade(p.ink, 0.35);
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(4, -24);
  ctx.lineTo(10, -48);
  ctx.stroke();
}

export const AA_ANGLE = -0.5;

export function drawAntiAir(ctx: Ctx, art: FactionArt): void {
  const k = art.kit.hull;
  const p = art.palette;
  groundShadow(ctx, -54, 54);
  drawTracks(ctx, art, -52, 52, 20, 5);
  paintHull(ctx, art, hullPath(ctx, k, -56, 54, -36, -16, 61), -56, 54, -36, -16, 61);
  drawBarrel(ctx, art, 14, -50, 42, 3.4, AA_ANGLE, false);
  drawBarrel(ctx, art, 16, -44, 42, 3.4, AA_ANGLE, false);
  paintHull(ctx, art, turretPath(ctx, k, -22, 22, -56, -36), -22, 22, -56, -36, 62);
  // radar dish on a mast
  ctx.strokeStyle = p.ink;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-14, -56);
  ctx.lineTo(-14, -64);
  ctx.stroke();
  ctx.save();
  ctx.translate(-14, -68);
  ctx.rotate(-0.45);
  // parabolic dish seen edge-on, with a feed horn
  ctx.beginPath();
  ctx.moveTo(-2, -11);
  ctx.quadraticCurveTo(7, 0, -2, 11);
  ctx.quadraticCurveTo(2, 0, -2, -11);
  ctx.closePath();
  ctx.fillStyle = shade(p.secondary, -0.05);
  ctx.fill();
  ctx.strokeStyle = p.ink;
  ctx.lineWidth = 1.3;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(3, 0);
  ctx.lineTo(10, 0);
  ctx.stroke();
  ctx.restore();
  decal(ctx, art, -2, -46, 5);
  circle(ctx, 18, -58, 1.8, rgba(p.accent, 0.95));
}
