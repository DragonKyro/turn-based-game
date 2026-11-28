// Faction "kit" painters shared by every battle vehicle, aircraft and ship: hull profiles,
// camo patterns, trim details and running gear. All side views FACE RIGHT; y grows down,
// ground / waterline at y = 0.
import type { FactionArt, FactionKit, FactionPalette } from '@/art/factionArt';
import { drawInsignia, insigniaFg } from './insignia';
import { type Ctx, circle, rgba, rng, roundRectPath, shade } from './util';

export type PathFn = () => void;

/** Hull side profile from x0 (rear) to x1 (front), top..bot. */
export function hullPath(ctx: Ctx, style: FactionKit['hull'], x0: number, x1: number, top: number, bot: number, seed = 1): PathFn {
  const h = bot - top;
  const L = x1 - x0;
  switch (style) {
    case 'boxy':
      return () => {
        ctx.moveTo(x0, bot);
        ctx.lineTo(x0, top + h * 0.2);
        ctx.lineTo(x0 + L * 0.04, top);
        ctx.lineTo(x1 - L * 0.1, top);
        ctx.lineTo(x1, top + h * 0.45);
        ctx.lineTo(x1 - L * 0.02, bot);
        ctx.closePath();
      };
    case 'sleek':
      return () => {
        ctx.moveTo(x0 + L * 0.03, bot);
        ctx.lineTo(x0, top + h * 0.35);
        ctx.lineTo(x0 + L * 0.12, top);
        ctx.lineTo(x1 - L * 0.3, top);
        ctx.lineTo(x1, bot - h * 0.15);
        ctx.lineTo(x1 - L * 0.05, bot);
        ctx.closePath();
      };
    case 'organic':
      return () => {
        ctx.moveTo(x0 + L * 0.06, bot);
        ctx.quadraticCurveTo(x0 - L * 0.02, bot, x0, top + h * 0.45);
        ctx.quadraticCurveTo(x0 + L * 0.02, top, x0 + L * 0.16, top);
        ctx.lineTo(x1 - L * 0.22, top);
        ctx.quadraticCurveTo(x1 + L * 0.02, top + h * 0.05, x1, bot - h * 0.2);
        ctx.quadraticCurveTo(x1, bot, x1 - L * 0.08, bot);
        ctx.closePath();
      };
    case 'ornate':
      return () => {
        ctx.moveTo(x0 + L * 0.02, bot);
        ctx.lineTo(x0, top + h * 0.3);
        ctx.quadraticCurveTo(x0 + L * 0.08, top - h * 0.12, x0 + L * 0.2, top);
        ctx.lineTo(x1 - L * 0.28, top);
        ctx.quadraticCurveTo(x1 - L * 0.02, top + h * 0.05, x1 + L * 0.02, bot - h * 0.3);
        ctx.quadraticCurveTo(x1 - L * 0.01, bot, x1 - L * 0.1, bot);
        ctx.closePath();
      };
    case 'nautical':
      return () => {
        ctx.moveTo(x0 + L * 0.05, bot);
        ctx.quadraticCurveTo(x0 - L * 0.03, bot - h * 0.2, x0, top + h * 0.15);
        ctx.lineTo(x1 - L * 0.24, top);
        ctx.quadraticCurveTo(x1 + L * 0.04, top - h * 0.05, x1, bot - h * 0.4);
        ctx.quadraticCurveTo(x1 - L * 0.04, bot, x1 - L * 0.16, bot);
        ctx.closePath();
      };
    case 'angular':
      return () => {
        ctx.moveTo(x0 + L * 0.04, bot);
        ctx.lineTo(x0, top + h * 0.5);
        ctx.lineTo(x0 + L * 0.08, top + h * 0.1);
        ctx.lineTo(x0 + L * 0.2, top);
        ctx.lineTo(x1 - L * 0.36, top);
        ctx.lineTo(x1 - L * 0.16, top + h * 0.18);
        ctx.lineTo(x1, top + h * 0.55);
        ctx.lineTo(x1 - L * 0.06, bot);
        ctx.closePath();
      };
    case 'scrap': {
      const r = rng(seed * 7919 + 3);
      const j = () => (r() - 0.5) * h * 0.22;
      const pts: [number, number][] = [
        [x0 + L * 0.02, bot],
        [x0 + j() * 0.5, top + h * 0.55],
        [x0 + L * 0.05, top + h * 0.15 + j()],
        [x0 + L * 0.3, top + j() * 0.6],
        [x0 + L * 0.34, top + h * 0.08],
        [x1 - L * 0.24, top + j() * 0.6],
        [x1 - L * 0.06, top + h * 0.25 + j()],
        [x1 + j() * 0.3, bot - h * 0.3],
        [x1 - L * 0.03, bot],
      ];
      return () => {
        ctx.moveTo(pts[0][0], pts[0][1]);
        for (const p of pts.slice(1)) ctx.lineTo(p[0], p[1]);
        ctx.closePath();
      };
    }
    case 'alpine':
    default:
      return () => {
        ctx.moveTo(x0, bot);
        ctx.lineTo(x0, top + h * 0.25);
        ctx.lineTo(x0 + L * 0.08, top);
        ctx.lineTo(x1 - L * 0.18, top);
        ctx.lineTo(x1, top + h * 0.3);
        ctx.lineTo(x1, bot - h * 0.1);
        ctx.lineTo(x1 - L * 0.04, bot);
        ctx.closePath();
      };
  }
}

/** Turret / superstructure block profile. */
export function turretPath(ctx: Ctx, style: FactionKit['hull'], x0: number, x1: number, top: number, bot: number): PathFn {
  const h = bot - top;
  const L = x1 - x0;
  switch (style) {
    case 'sleek':
    case 'ornate':
      return () => {
        ctx.moveTo(x0, bot);
        ctx.lineTo(x0 + L * 0.06, top + h * 0.2);
        ctx.quadraticCurveTo(x0 + L * 0.2, top, x0 + L * 0.4, top);
        ctx.lineTo(x1 - L * 0.25, top);
        ctx.lineTo(x1, bot - h * 0.1);
        ctx.lineTo(x1, bot);
        ctx.closePath();
      };
    case 'organic':
    case 'nautical':
      return () => {
        ctx.moveTo(x0, bot);
        ctx.quadraticCurveTo(x0, top, x0 + L * 0.45, top);
        ctx.quadraticCurveTo(x1, top, x1, bot);
        ctx.closePath();
      };
    case 'angular':
      return () => {
        ctx.moveTo(x0, bot);
        ctx.lineTo(x0 + L * 0.12, top);
        ctx.lineTo(x1 - L * 0.32, top);
        ctx.lineTo(x1, top + h * 0.6);
        ctx.lineTo(x1 - L * 0.06, bot);
        ctx.closePath();
      };
    case 'scrap':
      return () => {
        ctx.moveTo(x0, bot);
        ctx.lineTo(x0 + L * 0.03, top + h * 0.25);
        ctx.lineTo(x0 + L * 0.22, top + h * 0.05);
        ctx.lineTo(x0 + L * 0.5, top + h * 0.12);
        ctx.lineTo(x1 - L * 0.15, top);
        ctx.lineTo(x1, top + h * 0.5);
        ctx.lineTo(x1, bot);
        ctx.closePath();
      };
    case 'boxy':
    case 'alpine':
    default:
      return () => {
        ctx.moveTo(x0, bot);
        ctx.lineTo(x0, top + h * 0.15);
        ctx.lineTo(x0 + L * 0.06, top);
        ctx.lineTo(x1 - L * 0.14, top);
        ctx.lineTo(x1, top + h * 0.4);
        ctx.lineTo(x1, bot);
        ctx.closePath();
      };
  }
}

/** Paint the camo pattern inside the current clip region (caller clips to the hull). */
export function paintCamo(ctx: Ctx, kit: FactionKit, pal: FactionPalette, x0: number, x1: number, top: number, bot: number, seed: number): void {
  const r = rng(seed * 31 + 17);
  const w = x1 - x0;
  const h = bot - top;
  ctx.save();
  switch (kit.camo) {
    case 'stripes': {
      ctx.fillStyle = rgba(pal.secondary, 0.9);
      for (let x = x0 - h; x < x1 + h; x += 34) {
        ctx.beginPath();
        ctx.moveTo(x, bot);
        ctx.lineTo(x + 9, bot);
        ctx.lineTo(x + 9 + h * 0.7, top);
        ctx.lineTo(x + h * 0.7, top);
        ctx.closePath();
        ctx.fill();
      }
      break;
    }
    case 'splinter': {
      const n = Math.max(3, Math.round(w / 26));
      for (let i = 0; i < n; i++) {
        const cx = x0 + (i + r() * 0.6) * (w / n);
        const cy = top + r() * h;
        const s = 6 + r() * 10;
        ctx.fillStyle = i % 3 === 0 ? rgba(pal.shade, 0.85) : rgba(pal.secondary, 0.85);
        ctx.beginPath();
        ctx.moveTo(cx - s, cy);
        ctx.lineTo(cx - s * 0.2, cy - s * 0.7);
        ctx.lineTo(cx + s * 1.2, cy - s * 0.2);
        ctx.lineTo(cx + s * 0.3, cy + s * 0.6);
        ctx.closePath();
        ctx.fill();
      }
      break;
    }
    case 'leaf': {
      const n = Math.max(4, Math.round(w / 18));
      for (let i = 0; i < n; i++) {
        const cx = x0 + r() * w;
        const cy = top + r() * h;
        const s = 4 + r() * 7;
        ctx.fillStyle = i % 2 ? rgba(pal.secondary, 0.75) : rgba(pal.shade, 0.8);
        ctx.beginPath();
        ctx.ellipse(cx, cy, s * 1.4, s, r() * 3, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'sand': {
      const n = Math.max(6, Math.round(w / 9));
      for (let i = 0; i < n; i++) {
        ctx.fillStyle = i % 3 === 0 ? rgba(pal.shade, 0.5) : rgba(pal.secondary, 0.55);
        ctx.beginPath();
        ctx.arc(x0 + r() * w, top + r() * h, 1.5 + r() * 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'wave': {
      ctx.strokeStyle = rgba(pal.secondary, 0.85);
      ctx.lineWidth = 2.2;
      for (let y = top + h * 0.35; y < bot; y += h * 0.32) {
        ctx.beginPath();
        for (let x = x0; x <= x1; x += 4) {
          const yy = y + Math.sin((x - x0) * 0.18) * 2.4;
          if (x === x0) ctx.moveTo(x, yy);
          else ctx.lineTo(x, yy);
        }
        ctx.stroke();
      }
      break;
    }
    case 'circuit': {
      ctx.strokeStyle = rgba(pal.accent, 0.7);
      ctx.fillStyle = pal.accent;
      ctx.lineWidth = 1.2;
      const n = Math.max(2, Math.round(w / 30));
      for (let i = 0; i < n; i++) {
        let x = x0 + (i + 0.2 + r() * 0.5) * (w / n);
        let y = top + h * (0.3 + r() * 0.5);
        ctx.beginPath();
        ctx.moveTo(x, y);
        const seg = 2 + Math.floor(r() * 2);
        for (let k = 0; k < seg; k++) {
          if (k % 2 === 0) x += 8 + r() * 10;
          else y += (r() > 0.5 ? 1 : -1) * (4 + r() * 5);
          ctx.lineTo(x, y);
        }
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(x, y, 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'patch': {
      const n = Math.max(3, Math.round(w / 24));
      const tones = [shade(pal.primary, 0.18), '#7a5a3a', shade(pal.primary, -0.25), '#5e6a62'];
      for (let i = 0; i < n; i++) {
        const pw = 10 + r() * 16;
        const ph = 6 + r() * 10;
        const px = x0 + r() * (w - pw);
        const py = top + r() * (h - ph);
        ctx.fillStyle = tones[i % tones.length];
        ctx.fillRect(px, py, pw, ph);
        ctx.fillStyle = rgba(pal.ink, 0.6);
        ctx.fillRect(px + 1.5, py + 1.5, 1.6, 1.6);
        ctx.fillRect(px + pw - 3, py + ph - 3, 1.6, 1.6);
      }
      if (r() > 0.2) {
        ctx.fillStyle = rgba(pal.secondary, 0.85);
        ctx.fillRect(x0 + w * (0.2 + r() * 0.4), top + h * 0.15, w * 0.12, h * 0.16);
      }
      break;
    }
    case 'none':
    default:
      break;
  }
  ctx.restore();
}

/** Trim detail on top of an outlined hull. */
export function paintTrim(ctx: Ctx, kit: FactionKit, pal: FactionPalette, x0: number, x1: number, top: number, bot: number, seed: number): void {
  const r = rng(seed * 13 + 5);
  const w = x1 - x0;
  const h = bot - top;
  ctx.save();
  switch (kit.trim) {
    case 'rivets': {
      ctx.fillStyle = shade(pal.primary, -0.45);
      for (let x = x0 + 6; x < x1 - 6; x += 9) {
        ctx.beginPath();
        ctx.arc(x, top + 4, 1.3, 0, Math.PI * 2);
        ctx.arc(x, bot - 4, 1.3, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.strokeStyle = rgba(pal.ink, 0.5);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x0 + w * 0.45, top + 2);
      ctx.lineTo(x0 + w * 0.45, bot - 2);
      ctx.stroke();
      break;
    }
    case 'frost': {
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x0 + w * 0.08, top + 1.5);
      ctx.lineTo(x1 - w * 0.25, top + 1.5);
      ctx.stroke();
      ctx.fillStyle = 'rgba(235,248,255,0.95)';
      for (let x = x0 + 8; x < x1 - 10; x += 11 + r() * 6) {
        const l = 3 + r() * 4;
        ctx.beginPath();
        ctx.moveTo(x, bot - 0.5);
        ctx.lineTo(x + 2.2, bot - 0.5);
        ctx.lineTo(x + 1.1, bot + l);
        ctx.closePath();
        ctx.fill();
      }
      break;
    }
    case 'netting': {
      ctx.strokeStyle = rgba('#3a3020', 0.6);
      ctx.lineWidth = 0.9;
      for (let x = x0; x < x1; x += 6) {
        ctx.beginPath();
        ctx.moveTo(x, top);
        ctx.lineTo(x + 6, top + h * 0.45);
        ctx.moveTo(x + 6, top);
        ctx.lineTo(x, top + h * 0.45);
        ctx.stroke();
      }
      for (let i = 0; i < Math.round(w / 16); i++) {
        const cx = x0 + r() * w;
        const cy = top + r() * h * 0.3;
        ctx.fillStyle = i % 2 ? '#4d8a3a' : '#6aa84a';
        ctx.beginPath();
        ctx.ellipse(cx, cy, 4, 2.4, r() * 3, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'gold': {
      ctx.strokeStyle = '#f7d36a';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(x0 + w * 0.05, top + h * 0.55);
      ctx.lineTo(x1 - w * 0.08, top + h * 0.55);
      ctx.stroke();
      ctx.strokeStyle = '#b8891e';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x0 + w * 0.05, top + h * 0.55 + 2);
      ctx.lineTo(x1 - w * 0.08, top + h * 0.55 + 2);
      ctx.stroke();
      circle(ctx, x1 - w * 0.12, top + h * 0.3, 2.4, '#f7d36a', '#8a6410', 0.8);
      break;
    }
    case 'rope': {
      ctx.strokeStyle = '#d9c391';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x0 + w * 0.08, top + h * 0.35);
      ctx.quadraticCurveTo(x0 + w * 0.3, top + h * 0.6, x0 + w * 0.5, top + h * 0.35);
      ctx.quadraticCurveTo(x0 + w * 0.7, top + h * 0.6, x1 - w * 0.12, top + h * 0.35);
      ctx.stroke();
      const cx = x0 + w * 0.2;
      const cy = top + h * 0.15;
      ctx.lineWidth = 1.6;
      for (let k = 0; k < 3; k++) {
        ctx.beginPath();
        ctx.ellipse(cx, cy, 5 - k * 1.3, 2.4 - k * 0.5, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      break;
    }
    case 'glow': {
      const y = top + h * 0.62;
      ctx.strokeStyle = rgba(pal.accent, 0.35);
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(x0 + w * 0.1, y);
      ctx.lineTo(x1 - w * 0.15, y);
      ctx.stroke();
      ctx.strokeStyle = pal.accent;
      ctx.lineWidth = 1.6;
      ctx.stroke();
      break;
    }
    case 'scrapplate': {
      const pw = w * 0.26;
      const px = x0 + w * (0.15 + r() * 0.3);
      const py = top + h * 0.22;
      ctx.fillStyle = '#6d5a48';
      ctx.strokeStyle = pal.ink;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(px + pw, py + 2);
      ctx.lineTo(px + pw - 2, py + h * 0.5);
      ctx.lineTo(px + 1, py + h * 0.46);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#c8b9a6';
      for (const [bx, by] of [[px + 3, py + 3], [px + pw - 4, py + 4], [px + 3, py + h * 0.4], [px + pw - 5, py + h * 0.42]]) {
        ctx.beginPath();
        ctx.arc(bx, by, 1.2, 0, Math.PI * 2);
        ctx.fill();
      }
      // rust streak
      ctx.fillStyle = rgba('#a4532a', 0.55);
      ctx.fillRect(px + pw * 0.6, py + h * 0.46, 2, h * 0.3);
      break;
    }
    case 'chevron': {
      ctx.lineWidth = 3;
      for (let k = 0; k < 2; k++) {
        ctx.strokeStyle = k === 0 ? pal.secondary : pal.accent;
        const cx = x1 - w * 0.14 - k * 7;
        ctx.beginPath();
        ctx.moveTo(cx - 4, top + h * 0.25);
        ctx.lineTo(cx + 2, top + h * 0.5);
        ctx.lineTo(cx - 4, top + h * 0.75);
        ctx.stroke();
      }
      break;
    }
  }
  ctx.restore();
}

/** A shaded, outlined, camo'd, trimmed hull block in one call. */
export function paintHull(
  ctx: Ctx,
  art: FactionArt,
  path: PathFn,
  x0: number,
  x1: number,
  top: number,
  bot: number,
  seed: number,
  opts: { camo?: boolean; trim?: boolean; base?: string } = {},
): void {
  const pal = art.palette;
  const base = opts.base ?? pal.primary;
  ctx.beginPath();
  path();
  ctx.fillStyle = base;
  ctx.fill();
  ctx.save();
  ctx.beginPath();
  path();
  ctx.clip();
  if (opts.camo !== false) paintCamo(ctx, art.kit, pal, x0, x1, top, bot, seed);
  const h = bot - top;
  ctx.fillStyle = rgba('#ffffff', 0.22);
  ctx.fillRect(x0 - 5, top - 5, x1 - x0 + 10, h * 0.22 + 5);
  ctx.fillStyle = rgba(pal.ink, 0.28);
  ctx.fillRect(x0 - 5, bot - h * 0.3, x1 - x0 + 10, h * 0.3 + 5);
  ctx.restore();
  ctx.beginPath();
  path();
  ctx.strokeStyle = pal.ink;
  ctx.lineWidth = 2.2;
  ctx.lineJoin = 'round';
  ctx.stroke();
  if (opts.trim !== false) paintTrim(ctx, art.kit, pal, x0, x1, top, bot, seed);
}

/** Tank tracks with road wheels, ground at y = 0. */
export function drawTracks(ctx: Ctx, art: FactionArt, x0: number, x1: number, height: number, wheels: number): void {
  const pal = art.palette;
  const top = -height;
  const tread = shade(pal.ink, 0.22);
  ctx.beginPath();
  roundRectPath(ctx, x0, top, x1 - x0, height, height / 2);
  ctx.fillStyle = tread;
  ctx.fill();
  ctx.strokeStyle = pal.ink;
  ctx.lineWidth = 2;
  ctx.stroke();
  // tread links
  ctx.strokeStyle = rgba('#000000', 0.35);
  ctx.lineWidth = 1;
  for (let x = x0 + 4; x < x1 - 2; x += 5) {
    ctx.beginPath();
    ctx.moveTo(x, -1.5);
    ctx.lineTo(x, -3.5);
    ctx.moveTo(x, top + 1.5);
    ctx.lineTo(x, top + 3.5);
    ctx.stroke();
  }
  const wr = height * 0.34;
  const span = x1 - x0 - height;
  const hub = art.kit.hull === 'scrap' ? '#8a7a66' : shade(pal.secondary, art.kit.hull === 'alpine' ? -0.5 : 0);
  for (let i = 0; i < wheels; i++) {
    const cx = x0 + height / 2 + (span * i) / Math.max(1, wheels - 1);
    const cy = top + height / 2;
    circle(ctx, cx, cy, wr, shade(pal.ink, 0.42), pal.ink, 1.2);
    circle(ctx, cx, cy, wr * 0.45, hub);
  }
}

/** Wheel with tyre + hub, centre (cx, cy). */
export function drawWheel(ctx: Ctx, art: FactionArt, cx: number, cy: number, r: number): void {
  circle(ctx, cx, cy, r, shade(art.palette.ink, 0.18), art.palette.ink, 1.6);
  circle(ctx, cx, cy, r * 0.55, shade(art.palette.secondary, -0.15), art.palette.ink, 1);
  circle(ctx, cx, cy, r * 0.18, art.palette.ink);
}

/** Barrel from (x, y) at angle (radians, 0 = forward/right, negative = up). */
export function drawBarrel(ctx: Ctx, art: FactionArt, x: number, y: number, len: number, thick: number, angle: number, brake = false): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.beginPath();
  ctx.rect(0, -thick / 2, len, thick);
  ctx.fillStyle = shade(art.palette.primary, -0.2);
  ctx.fill();
  ctx.fillStyle = rgba('#ffffff', 0.25);
  ctx.fillRect(0, -thick / 2, len, thick * 0.3);
  ctx.strokeStyle = art.palette.ink;
  ctx.lineWidth = 1.6;
  ctx.strokeRect(0, -thick / 2, len, thick);
  if (brake) {
    ctx.fillStyle = shade(art.palette.ink, 0.3);
    ctx.fillRect(len - thick * 1.4, -thick * 0.85, thick * 1.4, thick * 1.7);
    ctx.strokeRect(len - thick * 1.4, -thick * 0.85, thick * 1.4, thick * 1.7);
  }
  ctx.restore();
}

/** Faction decal on a hull side. */
export function decal(ctx: Ctx, art: FactionArt, x: number, y: number, r: number): void {
  ctx.save();
  ctx.translate(x, y);
  drawInsignia(ctx, art.kit.emblem, r, art.palette, insigniaFg(art.palette), art.palette.ink);
  ctx.restore();
}

/** Glass canopy / window. */
export function glass(ctx: Ctx, path: PathFn, ink: string, tint = '#7fc6ef', x = 0, y = 0, w = 40): void {
  ctx.beginPath();
  path();
  ctx.fillStyle = tint;
  ctx.fill();
  ctx.save();
  ctx.beginPath();
  path();
  ctx.clip();
  ctx.fillStyle = 'rgba(20,40,70,0.35)';
  ctx.fillRect(x - w, y, w * 3, w);
  ctx.fillStyle = 'rgba(255,255,255,0.6)';
  ctx.beginPath();
  ctx.moveTo(x - w * 0.1, y - w);
  ctx.lineTo(x + w * 0.12, y - w);
  ctx.lineTo(x - w * 0.15, y + w);
  ctx.lineTo(x - w * 0.37, y + w);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.beginPath();
  path();
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.8;
  ctx.stroke();
}
