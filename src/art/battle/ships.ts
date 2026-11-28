// Side-view ships. Waterline at y = 0 (hull continues a few units below so the scene's
// water band can lap over it), facing right.
import type { FactionArt, FactionKit } from '@/art/factionArt';
import { decal, drawBarrel, paintHull, turretPath } from './kit';
import { type Ctx, circle, rgba, roundRectPath, shade } from './util';

const BELOW = 6;

function shipHull(ctx: Ctx, style: FactionKit['hull'], x0: number, x1: number, deck: number, bow: number): () => void {
  const L = x1 - x0;
  switch (style) {
    case 'boxy':
    case 'alpine':
      return () => {
        ctx.moveTo(x0, BELOW);
        ctx.lineTo(x0, deck);
        ctx.lineTo(x1 - L * 0.12, deck);
        ctx.lineTo(x1, bow);
        ctx.lineTo(x1 - L * 0.07, BELOW);
        ctx.closePath();
      };
    case 'sleek':
    case 'ornate':
      return () => {
        ctx.moveTo(x0 + L * 0.02, BELOW);
        ctx.lineTo(x0, deck + 2);
        ctx.lineTo(x0 + L * 0.5, deck);
        ctx.quadraticCurveTo(x1 - L * 0.15, deck, x1 + L * 0.02, bow);
        ctx.lineTo(x1 - L * 0.12, BELOW);
        ctx.closePath();
      };
    case 'angular':
      return () => {
        ctx.moveTo(x0 + L * 0.03, BELOW);
        ctx.lineTo(x0, deck + 3);
        ctx.lineTo(x0 + L * 0.06, deck);
        ctx.lineTo(x1 - L * 0.2, deck);
        ctx.lineTo(x1, bow + 2);
        ctx.lineTo(x1 - L * 0.16, BELOW);
        ctx.closePath();
      };
    case 'scrap':
      return () => {
        ctx.moveTo(x0, BELOW);
        ctx.lineTo(x0 + 2, deck + 3);
        ctx.lineTo(x0 + L * 0.3, deck + 1);
        ctx.lineTo(x0 + L * 0.32, deck - 1);
        ctx.lineTo(x1 - L * 0.14, deck);
        ctx.lineTo(x1 - 2, bow);
        ctx.lineTo(x1 - L * 0.08, BELOW);
        ctx.closePath();
      };
    case 'organic':
    case 'nautical':
    default:
      return () => {
        ctx.moveTo(x0 + L * 0.03, BELOW);
        ctx.quadraticCurveTo(x0 - L * 0.02, deck * 0.4, x0, deck + 1);
        ctx.quadraticCurveTo(x0 + L * 0.5, deck + 3, x1 - L * 0.06, bow);
        ctx.lineTo(x1 + L * 0.01, bow - 1);
        ctx.quadraticCurveTo(x1 - L * 0.04, deck * 0.3, x1 - L * 0.14, BELOW);
        ctx.closePath();
      };
  }
}

function block(ctx: Ctx, art: FactionArt, x0: number, x1: number, top: number, bot: number, seed: number, base?: string): void {
  paintHull(ctx, art, turretPath(ctx, art.kit.hull === 'scrap' ? 'scrap' : art.kit.hull === 'angular' ? 'angular' : 'boxy', x0, x1, top, bot), x0, x1, top, bot, seed, {
    camo: false,
    base: base ?? shade(art.palette.secondary, art.kit.hull === 'scrap' ? -0.2 : 0.05),
  });
}

function windows(ctx: Ctx, x0: number, x1: number, y: number, ink: string): void {
  ctx.fillStyle = '#1c2a3a';
  for (let x = x0; x < x1; x += 6) ctx.fillRect(x, y, 3.6, 2.6);
  ctx.fillStyle = 'rgba(160,220,255,0.6)';
  for (let x = x0; x < x1; x += 6) ctx.fillRect(x, y, 1.2, 1);
  void ink;
}

function mast(ctx: Ctx, art: FactionArt, x: number, y0: number, h: number): void {
  ctx.strokeStyle = art.palette.ink;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x, y0);
  ctx.lineTo(x, y0 - h);
  ctx.moveTo(x - 8, y0 - h * 0.7);
  ctx.lineTo(x + 8, y0 - h * 0.7);
  ctx.stroke();
  circle(ctx, x, y0 - h, 1.8, art.palette.accent);
}

function deckTurret(ctx: Ctx, art: FactionArt, x: number, y: number, w: number, barrel: number, thick: number, angle = 0, twin = false, h = 13): void {
  const back = Math.cos(angle) < 0;
  const ox = back ? x - w * 0.3 : x + w * 0.3;
  drawBarrel(ctx, art, ox, y - h * 0.38, barrel, thick, angle, false);
  if (twin) drawBarrel(ctx, art, ox, y - h * 0.7, barrel, thick, angle, false);
  const style = art.kit.hull === 'angular' || art.kit.hull === 'scrap' ? art.kit.hull : 'organic';
  paintHull(ctx, art, turretPath(ctx, style, x - w / 2, x + w / 2, y - h, y), x - w / 2, x + w / 2, y - h, y, Math.round(x), { trim: false, camo: false, base: shade(art.palette.primary, -0.12) });
  ctx.fillStyle = shade(art.palette.ink, 0.25);
  ctx.fillRect(x - w * 0.2, y - h - 2, w * 0.18, 2.5);
}

export function drawGunboat(ctx: Ctx, art: FactionArt): void {
  const p = art.palette;
  paintHull(ctx, art, shipHull(ctx, art.kit.hull, -54, 58, -14, -22), -54, 58, -22, BELOW, 101);
  block(ctx, art, -26, 14, -32, -14, 102);
  windows(ctx, -18, 10, -27, p.ink);
  deckTurret(ctx, art, 34, -17, 16, 18, 3.4);
  // MG on the cabin roof
  ctx.fillStyle = p.ink;
  ctx.fillRect(-8, -36, 4, 4);
  ctx.fillRect(-6, -35, 14, 1.8);
  mast(ctx, art, -12, -32, 18);
  decal(ctx, art, -36, -6, 4.6);
}

export function drawDestroyer(ctx: Ctx, art: FactionArt): void {
  const p = art.palette;
  paintHull(ctx, art, shipHull(ctx, art.kit.hull, -86, 90, -18, -28), -86, 90, -28, BELOW, 111);
  // superstructure + bridge
  block(ctx, art, -34, 22, -40, -18, 112);
  block(ctx, art, -4, 22, -54, -40, 113);
  windows(ctx, 0, 20, -50, p.ink);
  // funnel
  ctx.beginPath();
  roundRectPath(ctx, -46, -50, 14, 32, 3);
  ctx.fillStyle = shade(p.primary, -0.15);
  ctx.fill();
  ctx.strokeStyle = p.ink;
  ctx.lineWidth = 1.8;
  ctx.stroke();
  ctx.fillStyle = p.ink;
  ctx.fillRect(-46, -50, 14, 4);
  mast(ctx, art, -12, -40, 34);
  // radar
  ctx.fillStyle = shade(p.secondary, -0.1);
  ctx.fillRect(-20, -68, 16, 3);
  deckTurret(ctx, art, 54, -21, 22, 28, 4.4);
  // AA mount aft
  deckTurret(ctx, art, -64, -19, 14, 16, 2.4, -0.6, true);
  // depth-charge rack
  ctx.fillStyle = '#3a3c40';
  for (let i = 0; i < 3; i++) ctx.fillRect(-84 + i * 5, -24, 4, 6);
  decal(ctx, art, 30, -8, 5);
}

export function drawSubmarine(ctx: Ctx, art: FactionArt): void {
  const p = art.palette;
  // long low hull mostly below the waterline
  const hull = () => {
    ctx.moveTo(-86, 4);
    ctx.quadraticCurveTo(-90, -6, -70, -8);
    ctx.lineTo(70, -8);
    ctx.quadraticCurveTo(92, -6, 92, 4);
    ctx.quadraticCurveTo(80, 14, 60, 14);
    ctx.lineTo(-70, 14);
    ctx.quadraticCurveTo(-86, 12, -86, 4);
    ctx.closePath();
  };
  paintHull(ctx, art, hull, -90, 92, -8, 14, 121, { base: shade(p.primary, -0.25) });
  // sail / conning tower
  const sail = () => {
    ctx.moveTo(-18, -8);
    ctx.lineTo(-12, -34);
    ctx.lineTo(16, -34);
    ctx.quadraticCurveTo(26, -32, 24, -8);
    ctx.closePath();
  };
  paintHull(ctx, art, sail, -18, 26, -34, -8, 122, { base: shade(p.primary, -0.15) });
  // dive planes
  ctx.fillStyle = shade(p.primary, -0.4);
  ctx.fillRect(-6, -24, 24, 3);
  // periscope + mast
  ctx.fillStyle = p.ink;
  ctx.fillRect(2, -48, 2.4, 14);
  ctx.fillRect(2, -48, 6, 2.4);
  ctx.fillRect(10, -42, 1.6, 8);
  // propeller housing
  ctx.fillStyle = shade(p.ink, 0.3);
  ctx.fillRect(-92, 0, 6, 8);
  decal(ctx, art, 2, -21, 4.6);
  // waterline shimmer
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.fillRect(-70, -8, 140, 1.4);
}

export function drawBattleship(ctx: Ctx, art: FactionArt): void {
  const p = art.palette;
  paintHull(ctx, art, shipHull(ctx, art.kit.hull, -110, 114, -22, -32), -110, 114, -32, BELOW, 131);
  // main superstructure tower
  block(ctx, art, -42, 26, -44, -22, 132);
  block(ctx, art, -24, 18, -62, -44, 133);
  block(ctx, art, -12, 12, -78, -62, 134);
  windows(ctx, -8, 10, -73, p.ink);
  windows(ctx, -20, 16, -56, p.ink);
  // funnel
  ctx.beginPath();
  roundRectPath(ctx, -60, -58, 16, 36, 3);
  ctx.fillStyle = shade(p.primary, -0.18);
  ctx.fill();
  ctx.strokeStyle = p.ink;
  ctx.lineWidth = 1.8;
  ctx.stroke();
  ctx.fillStyle = p.ink;
  ctx.fillRect(-60, -58, 16, 4);
  mast(ctx, art, 0, -78, 22);
  // main turrets (all trained forward)
  deckTurret(ctx, art, 46, -34, 32, 48, 4.2, -0.08, true, 15);
  deckTurret(ctx, art, 74, -25, 32, 46, 4.2, -0.04, true, 15);
  deckTurret(ctx, art, -80, -25, 30, 36, 4.2, Math.PI + 0.1, true, 15);
  // secondary guns
  ctx.fillStyle = shade(p.secondary, -0.2);
  for (const x of [-30, 34]) ctx.fillRect(x, -30, 8, 5);
  decal(ctx, art, -88, -10, 6);
  ctx.fillStyle = rgba(p.ink, 0.35);
  for (let x = -100; x < 100; x += 14) ctx.fillRect(x, -4, 6, 1.6);
}
