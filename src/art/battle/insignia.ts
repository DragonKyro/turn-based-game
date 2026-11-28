// Compact faction insignia for battle sprites, HUD plates and portraits (the map layer has
// its own drawEmblem; this one is tuned for small decals on hulls and collars).
import type { FactionKit, FactionPalette } from '@/art/factionArt';
import { type Ctx, hexToRgb, polyPath } from './util';

/** A light foreground for insignia on dark discs (Kestrel's accent is near-black). */
export function insigniaFg(pal: FactionPalette): string {
  const [r, g, b] = hexToRgb(pal.accent);
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return lum > 0.35 ? pal.accent : pal.secondary;
}

/** Draws the emblem centred on (0,0) fitting radius r. `fg` defaults to the accent. */
export function drawInsignia(ctx: Ctx, emblem: FactionKit['emblem'], r: number, pal: FactionPalette, fg?: string, bg?: string): void {
  const f = fg ?? pal.accent;
  ctx.save();
  if (bg) {
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fillStyle = bg;
    ctx.fill();
    ctx.strokeStyle = pal.ink;
    ctx.lineWidth = Math.max(1, r * 0.14);
    ctx.stroke();
  }
  const k = bg ? 0.68 : 1;
  const s = r * k;
  ctx.fillStyle = f;
  ctx.strokeStyle = f;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  switch (emblem) {
    case 'cogstar': {
      // five-point star inside a cog ring
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = -Math.PI / 2 + (i * Math.PI) / 5;
        const rr = i % 2 === 0 ? s * 0.72 : s * 0.3;
        ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
      }
      ctx.closePath();
      ctx.fill();
      ctx.lineWidth = s * 0.14;
      ctx.beginPath();
      ctx.arc(0, 0, s * 0.9, 0, Math.PI * 2);
      ctx.stroke();
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        ctx.fillRect(Math.cos(a) * s * 0.9 - s * 0.09, Math.sin(a) * s * 0.9 - s * 0.09, s * 0.18, s * 0.18);
      }
      break;
    }
    case 'crystal': {
      ctx.lineWidth = s * 0.16;
      for (let i = 0; i < 3; i++) {
        const a = (i * Math.PI) / 3;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * s, Math.sin(a) * s);
        ctx.lineTo(-Math.cos(a) * s, -Math.sin(a) * s);
        ctx.stroke();
      }
      ctx.beginPath();
      polyPath(ctx, [[0, -s * 0.45], [s * 0.3, 0], [0, s * 0.45], [-s * 0.3, 0]]);
      ctx.fill();
      break;
    }
    case 'oak': {
      ctx.beginPath();
      ctx.moveTo(0, -s);
      ctx.bezierCurveTo(s * 0.9, -s * 0.6, s * 0.8, s * 0.4, 0, s * 0.75);
      ctx.bezierCurveTo(-s * 0.8, s * 0.4, -s * 0.9, -s * 0.6, 0, -s);
      ctx.fill();
      ctx.strokeStyle = pal.ink;
      ctx.lineWidth = s * 0.1;
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.6);
      ctx.lineTo(0, s);
      ctx.moveTo(0, -s * 0.1);
      ctx.lineTo(s * 0.35, -s * 0.35);
      ctx.moveTo(0, s * 0.25);
      ctx.lineTo(-s * 0.35, 0);
      ctx.stroke();
      break;
    }
    case 'sun': {
      ctx.beginPath();
      ctx.arc(0, 0, s * 0.42, 0, Math.PI * 2);
      ctx.fill();
      for (let i = 0; i < 12; i++) {
        const a = (i * Math.PI) / 6;
        const r0 = s * 0.55;
        const r1 = i % 2 ? s * 0.8 : s;
        ctx.beginPath();
        polyPath(ctx, [
          [Math.cos(a - 0.12) * r0, Math.sin(a - 0.12) * r0],
          [Math.cos(a) * r1, Math.sin(a) * r1],
          [Math.cos(a + 0.12) * r0, Math.sin(a + 0.12) * r0],
        ]);
        ctx.fill();
      }
      break;
    }
    case 'anchor': {
      ctx.lineWidth = s * 0.17;
      ctx.beginPath();
      ctx.arc(0, -s * 0.72, s * 0.18, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.54);
      ctx.lineTo(0, s * 0.85);
      ctx.moveTo(-s * 0.4, -s * 0.3);
      ctx.lineTo(s * 0.4, -s * 0.3);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, s * 0.15, s * 0.7, Math.PI * 0.15, Math.PI * 0.85);
      ctx.stroke();
      break;
    }
    case 'eye': {
      ctx.lineWidth = s * 0.13;
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = Math.PI / 6 + (i * Math.PI) / 3;
        ctx.lineTo(Math.cos(a) * s, Math.sin(a) * s);
      }
      ctx.closePath();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-s * 0.6, 0);
      ctx.quadraticCurveTo(0, -s * 0.55, s * 0.6, 0);
      ctx.quadraticCurveTo(0, s * 0.55, -s * 0.6, 0);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(0, 0, s * 0.18, 0, Math.PI * 2);
      ctx.fillStyle = pal.ink;
      ctx.fill();
      break;
    }
    case 'brokenring': {
      ctx.lineWidth = s * 0.26;
      ctx.lineCap = 'butt';
      ctx.beginPath();
      ctx.arc(0, 0, s * 0.68, -Math.PI * 0.38, Math.PI * 0.55);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, s * 0.68, Math.PI * 0.72, Math.PI * 1.48);
      ctx.stroke();
      ctx.beginPath();
      polyPath(ctx, [[s * 0.05, -s * 0.5], [-s * 0.22, s * 0.08], [0, s * 0.08], [-s * 0.08, s * 0.55], [s * 0.24, -s * 0.06], [s * 0.02, -s * 0.06]]);
      ctx.fill();
      break;
    }
    case 'kestrel': {
      ctx.beginPath();
      ctx.moveTo(-s, -s * 0.25);
      ctx.quadraticCurveTo(-s * 0.4, -s * 0.2, -s * 0.1, s * 0.1);
      ctx.lineTo(0, -s * 0.15);
      ctx.lineTo(s * 0.1, s * 0.1);
      ctx.quadraticCurveTo(s * 0.4, -s * 0.2, s, -s * 0.25);
      ctx.quadraticCurveTo(s * 0.45, s * 0.25, s * 0.12, s * 0.35);
      ctx.lineTo(s * 0.22, s * 0.9);
      ctx.lineTo(0, s * 0.62);
      ctx.lineTo(-s * 0.22, s * 0.9);
      ctx.lineTo(-s * 0.12, s * 0.35);
      ctx.quadraticCurveTo(-s * 0.45, s * 0.25, -s, -s * 0.25);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(0, -s * 0.32, s * 0.2, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
  }
  ctx.restore();
}
