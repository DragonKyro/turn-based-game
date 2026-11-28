// Side-view aircraft, centred on (0, 0), facing right. Rotor blades and afterburners are
// drawn live by the scene (see units.ts meta) so the cached body stays static.
import type { FactionArt } from '@/art/factionArt';
import { decal, glass, paintCamo, paintTrim } from './kit';
import { type Ctx, polyPath, rgba, roundRectPath, shade } from './util';

function shadedPoly(ctx: Ctx, art: FactionArt, pts: [number, number][], top: number, bot: number, seed: number, opts: { camo?: boolean; trim?: boolean; base?: string } = {}): void {
  const p = art.palette;
  const xs = pts.map((q) => q[0]);
  const x0 = Math.min(...xs);
  const x1 = Math.max(...xs);
  ctx.beginPath();
  polyPath(ctx, pts);
  ctx.fillStyle = opts.base ?? p.primary;
  ctx.fill();
  ctx.save();
  ctx.beginPath();
  polyPath(ctx, pts);
  ctx.clip();
  if (opts.camo !== false) paintCamo(ctx, art.kit, p, x0, x1, top, bot, seed);
  const h = bot - top;
  ctx.fillStyle = 'rgba(255,255,255,0.24)';
  ctx.fillRect(x0 - 2, top - 2, x1 - x0 + 4, h * 0.3 + 2);
  ctx.fillStyle = rgba(p.ink, 0.3);
  ctx.fillRect(x0 - 2, bot - h * 0.32, x1 - x0 + 4, h * 0.32 + 2);
  ctx.restore();
  ctx.beginPath();
  polyPath(ctx, pts);
  ctx.strokeStyle = p.ink;
  ctx.lineWidth = 2;
  ctx.lineJoin = 'round';
  ctx.stroke();
  if (opts.trim) paintTrim(ctx, art.kit, p, x0, x1, top, bot, seed);
}

export const GUNSHIP_ROTOR = { x: 2, y: -24, r: 74 };
export const GUNSHIP_TAIL_ROTOR = { x: -80, y: -10, r: 10 };

export function drawGunship(ctx: Ctx, art: FactionArt): void {
  const p = art.palette;
  const k = art.kit.hull;
  // skids
  ctx.strokeStyle = p.ink;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(-26, 24);
  ctx.lineTo(28, 24);
  ctx.quadraticCurveTo(34, 24, 34, 19);
  ctx.moveTo(-14, 14);
  ctx.lineTo(-18, 24);
  ctx.moveTo(14, 14);
  ctx.lineTo(18, 24);
  ctx.stroke();
  // tail boom
  shadedPoly(ctx, art, [[-24, -10], [-80, -6], [-82, 1], [-24, 6]], -10, 6, 71, { camo: false, base: shade(p.primary, -0.05) });
  // tail fin
  const fin: [number, number][] = k === 'angular' ? [[-72, -4], [-86, -26], [-92, -26], [-86, 2]] : [[-72, -4], [-84, -24], [-90, -24], [-86, 2]];
  shadedPoly(ctx, art, fin, -26, 2, 72, { camo: false });
  // fuselage
  const nose = k === 'sleek' || k === 'angular' ? 48 : 42;
  const body: [number, number][] =
    k === 'boxy' || k === 'scrap'
      ? [[-30, -14], [16, -18], [36, -10], [nose, 4], [34, 14], [-24, 14], [-34, 4]]
      : [[-30, -12], [10, -18], [32, -12], [nose, 2], [36, 12], [-20, 14], [-34, 2]];
  shadedPoly(ctx, art, body, -18, 14, 73, { trim: true });
  // canopy
  glass(ctx, () => polyPath(ctx, [[12, -16], [30, -11], [nose - 4, 1], [16, 0]]), p.ink, '#7fc6ef', 26, -8, 16);
  // engine housing + mast
  ctx.beginPath();
  roundRectPath(ctx, -16, -24, 26, 8, 3);
  ctx.fillStyle = shade(p.primary, -0.2);
  ctx.fill();
  ctx.strokeStyle = p.ink;
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.fillStyle = p.ink;
  ctx.fillRect(0, -28, 4, 5);
  // stub wing + rocket pod
  ctx.fillStyle = shade(p.primary, -0.25);
  ctx.fillRect(-10, 3, 20, 4);
  ctx.beginPath();
  roundRectPath(ctx, -12, 7, 26, 7, 3.5);
  ctx.fillStyle = shade(p.secondary, -0.35);
  ctx.fill();
  ctx.strokeStyle = p.ink;
  ctx.lineWidth = 1.4;
  ctx.stroke();
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = p.ink;
    ctx.beginPath();
    ctx.arc(13, 8.6 + i * 2, 0.9, 0, Math.PI * 2);
    ctx.fill();
  }
  // chin gun
  ctx.fillStyle = p.ink;
  ctx.beginPath();
  ctx.arc(nose - 12, 14, 3.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(nose - 12, 13, 14, 2.2);
  decal(ctx, art, -10, -2, 5.4);
}

export const FIGHTER_BURNER = { x: -62, y: 0 };

export function drawFighter(ctx: Ctx, art: FactionArt): void {
  const p = art.palette;
  const k = art.kit.hull;
  // far wing (darker)
  shadedPoly(ctx, art, [[-30, 2], [10, 2], [-14, -10], [-30, -10]], -10, 2, 81, { camo: false, base: shade(p.primary, -0.3) });
  // vertical tail
  const tail: [number, number][] = k === 'angular' ? [[-38, -6], [-58, -32], [-66, -32], [-60, -4]] : [[-36, -6], [-56, -30], [-64, -30], [-60, -4]];
  shadedPoly(ctx, art, tail, -32, -4, 82, { camo: false });
  // fuselage
  const body: [number, number][] =
    k === 'boxy' || k === 'scrap' || k === 'alpine'
      ? [[66, 1], [44, -5], [20, -8], [-42, -8], [-60, -6], [-60, 6], [-30, 8], [40, 7]]
      : [[70, 1], [44, -5], [20, -9], [-40, -7], [-60, -5], [-60, 5], [-30, 7], [40, 6]];
  shadedPoly(ctx, art, body, -9, 8, 83, { trim: true });
  // canopy
  glass(ctx, () => {
    ctx.moveTo(14, -8);
    ctx.quadraticCurveTo(28, -18, 44, -5);
    ctx.lineTo(14, -6);
    ctx.closePath();
  }, p.ink, '#8fd0f5', 30, -10, 12);
  // intake
  ctx.fillStyle = p.ink;
  ctx.fillRect(4, -2, 12, 5);
  // near wing
  shadedPoly(ctx, art, [[-36, 3], [12, 3], [-10, 15], [-38, 15]], 3, 15, 84, { camo: false, base: shade(p.primary, -0.08) });
  // stabiliser
  shadedPoly(ctx, art, [[-46, 2], [-60, 2], [-66, 9], [-54, 9]], 2, 9, 85, { camo: false, base: shade(p.primary, -0.12) });
  // missile on wing rail
  ctx.fillStyle = '#e8e4da';
  ctx.fillRect(-14, 16, 26, 3);
  ctx.fillStyle = p.primary;
  ctx.fillRect(10, 16, 4, 3);
  ctx.strokeStyle = p.ink;
  ctx.lineWidth = 0.9;
  ctx.strokeRect(-14, 16, 26, 3);
  // nozzle
  ctx.beginPath();
  roundRectPath(ctx, -64, -4, 6, 8, 1.5);
  ctx.fillStyle = shade(p.ink, 0.35);
  ctx.fill();
  ctx.stroke();
  decal(ctx, art, -26, -1, 4.6);
}

export const BOMBER_BURNERS = [{ x: -16, y: 12 }, { x: 14, y: 12 }];

export function drawBomber(ctx: Ctx, art: FactionArt): void {
  const p = art.palette;
  const k = art.kit.hull;
  // far wing
  shadedPoly(ctx, art, [[-30, -6], [30, -6], [6, -16], [-36, -16]], -16, -6, 91, { camo: false, base: shade(p.primary, -0.32) });
  // tail fin
  shadedPoly(ctx, art, [[-62, -8], [-82, -40], [-92, -40], [-88, -6]], -40, -6, 92, { camo: false });
  // fuselage
  const body: [number, number][] =
    k === 'sleek' || k === 'angular' || k === 'ornate'
      ? [[86, 2], [66, -10], [30, -15], [-60, -12], [-90, -6], [-90, 4], [-50, 12], [60, 13]]
      : [[84, 0], [70, -12], [30, -15], [-60, -13], [-90, -8], [-90, 4], [-50, 13], [64, 14]];
  shadedPoly(ctx, art, body, -15, 14, 93, { trim: true });
  // glass nose + cockpit
  glass(ctx, () => {
    ctx.moveTo(70, -11);
    ctx.quadraticCurveTo(86, -6, 86, 2);
    ctx.lineTo(72, 2);
    ctx.closePath();
  }, p.ink, '#8fd0f5', 78, -4, 10);
  glass(ctx, () => polyPath(ctx, [[46, -14], [62, -12], [64, -6], [46, -7]]), p.ink, '#8fd0f5', 54, -10, 8);
  // bomb bay
  ctx.strokeStyle = rgba(p.ink, 0.7);
  ctx.lineWidth = 1.2;
  ctx.strokeRect(-24, 8, 40, 5);
  // near wing + engines
  shadedPoly(ctx, art, [[-36, 0], [36, 0], [10, 10], [-42, 10]], 0, 10, 94, { camo: false, base: shade(p.primary, -0.06) });
  for (const e of BOMBER_BURNERS) {
    ctx.beginPath();
    roundRectPath(ctx, e.x - 6, e.y - 4, 26, 9, 4.5);
    ctx.fillStyle = shade(p.secondary, -0.4);
    ctx.fill();
    ctx.strokeStyle = p.ink;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = p.ink;
    ctx.fillRect(e.x - 7, e.y - 3, 3, 7);
  }
  // stabiliser
  shadedPoly(ctx, art, [[-70, -2], [-90, -2], [-96, 6], [-78, 6]], -2, 6, 95, { camo: false, base: shade(p.primary, -0.14) });
  decal(ctx, art, -44, -2, 6);
}
