// Faction style kit applied to vehicle / ship / aircraft bodies: hull silhouettes, camo
// patterns and trim details. Everything works on an axis-aligned box (x, y, w, h) with the
// FRONT of the machine on the right.
import type { FactionArt, FactionKit } from '@/art/factionArt';
import {
  type Ctx,
  alpha,
  circle,
  darken,
  ellipse,
  GOLD,
  GOLD_DARK,
  lighten,
  mix,
  poly,
  rng,
  vgrad,
  glowStroke,
} from './util';

export type Hull = FactionKit['hull'];

/** Build (but don't paint) a hull path for the given style inside the box. */
export function hullPath(ctx: Ctx, hull: Hull, x: number, y: number, w: number, h: number): void {
  const X = (t: number) => x + w * t;
  const Y = (t: number) => y + h * t;
  switch (hull) {
    case 'boxy':
      poly(ctx, [X(0), Y(0.12), X(0.04), Y(0), X(0.84), Y(0), X(1), Y(0.42), X(1), Y(1), X(0), Y(1)]);
      return;
    case 'sleek':
      poly(ctx, [X(0), Y(0.3), X(0.1), Y(0), X(0.62), Y(0), X(1), Y(0.5), X(0.97), Y(1), X(0.03), Y(1)]);
      return;
    case 'organic': {
      const r = Math.min(w, h) * 0.45;
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.lineTo(x + w - r * 1.4, y);
      ctx.quadraticCurveTo(x + w, y, x + w, y + h * 0.55);
      ctx.lineTo(x + w, y + h);
      ctx.lineTo(x, y + h);
      ctx.lineTo(x, y + r);
      ctx.quadraticCurveTo(x, y, x + r, y);
      ctx.closePath();
      return;
    }
    case 'ornate':
      ctx.beginPath();
      ctx.moveTo(x, y + h * 0.35);
      ctx.quadraticCurveTo(x + w * 0.04, y, x + w * 0.2, y);
      ctx.lineTo(x + w * 0.74, y);
      ctx.quadraticCurveTo(x + w * 0.96, y + h * 0.05, x + w, y + h * 0.5);
      ctx.quadraticCurveTo(x + w * 1.02, y + h * 0.85, x + w * 0.95, y + h);
      ctx.lineTo(x + w * 0.05, y + h);
      ctx.quadraticCurveTo(x - w * 0.02, y + h * 0.85, x, y + h * 0.35);
      ctx.closePath();
      return;
    case 'nautical':
      ctx.beginPath();
      ctx.moveTo(x, y + h * 0.3);
      ctx.quadraticCurveTo(x, y, x + w * 0.15, y);
      ctx.lineTo(x + w * 0.78, y);
      ctx.quadraticCurveTo(x + w * 1.02, y + h * 0.1, x + w, y + h * 0.62);
      ctx.quadraticCurveTo(x + w * 0.95, y + h, x + w * 0.8, y + h);
      ctx.lineTo(x + w * 0.12, y + h);
      ctx.quadraticCurveTo(x, y + h, x, y + h * 0.7);
      ctx.closePath();
      return;
    case 'angular':
      poly(ctx, [X(0), Y(0.38), X(0.1), Y(0), X(0.66), Y(0), X(0.8), Y(0.22), X(1), Y(0.4), X(0.94), Y(1), X(0.06), Y(1), X(0), Y(0.8)]);
      return;
    case 'scrap':
      poly(ctx, [
        X(0.01), Y(0.16), X(0.28), Y(-0.04), X(0.33), Y(0.08), X(0.72), Y(0), X(1.01), Y(0.34),
        X(0.97), Y(0.62), X(1), Y(1), X(0.36), Y(1.02), X(0), Y(1), X(-0.02), Y(0.58),
      ]);
      return;
    case 'alpine':
      poly(ctx, [X(0), Y(0.22), X(0.07), Y(0), X(0.8), Y(0), X(1), Y(0.36), X(1), Y(1), X(0), Y(1)]);
      return;
  }
}

/** Fill a body path built by `path` with the faction gradient, camo, rim light and ink. */
export function paintBody(
  ctx: Ctx,
  art: FactionArt,
  path: () => void,
  x: number,
  y: number,
  w: number,
  h: number,
  opts: { camo?: boolean; seed?: number; lw?: number; tone?: 'primary' | 'metal' | 'secondary' } = {},
): void {
  const p = art.palette;
  const tone = opts.tone ?? 'primary';
  const base = tone === 'metal' ? mix(p.secondary, '#6f767f', 0.55) : tone === 'secondary' ? p.secondary : p.primary;
  const lt = tone === 'primary' ? p.light : lighten(base, 0.35);
  const dk = tone === 'primary' ? p.shade : darken(base, 0.35);
  path();
  ctx.fillStyle = vgrad(ctx, y, y + h, [
    [0, lt],
    [0.4, base],
    [1, dk],
  ]);
  ctx.fill();
  if (opts.camo !== false && tone === 'primary') {
    ctx.save();
    path();
    ctx.clip();
    drawCamo(ctx, art, x, y, w, h, opts.seed ?? 7);
    // rim light along the top and a soft under-shade
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(x - 2, y - 2, w + 4, h * 0.2 + 2);
    ctx.fillStyle = 'rgba(0,0,0,0.12)';
    ctx.fillRect(x - 2, y + h * 0.78, w + 4, h * 0.3);
    ctx.restore();
  } else {
    ctx.save();
    path();
    ctx.clip();
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(x - 2, y - 2, w + 4, h * 0.2 + 2);
    ctx.restore();
  }
  path();
  ctx.strokeStyle = p.ink;
  ctx.lineWidth = opts.lw ?? 2.6;
  ctx.stroke();
}

/** Camo overlay; caller has clipped to the body. */
export function drawCamo(ctx: Ctx, art: FactionArt, x: number, y: number, w: number, h: number, seed: number): void {
  const p = art.palette;
  const r = rng(seed * 7919 + 13);
  switch (art.kit.camo) {
    case 'none': {
      // Vardan: clean painted steel with panel seams
      ctx.strokeStyle = alpha(p.shade, 0.7);
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(x + w * 0.34, y + h * 0.15);
      ctx.lineTo(x + w * 0.34, y + h);
      ctx.moveTo(x + w * 0.7, y + h * 0.15);
      ctx.lineTo(x + w * 0.7, y + h);
      ctx.moveTo(x, y + h * 0.55);
      ctx.lineTo(x + w, y + h * 0.55);
      ctx.stroke();
      return;
    }
    case 'stripes': {
      // Kestrel: white upper deck + black pinstripe (alpine rescue livery)
      ctx.fillStyle = p.secondary;
      ctx.fillRect(x - 2, y - 2, w + 4, h * 0.42 + 2);
      ctx.fillStyle = p.accent;
      ctx.fillRect(x - 2, y + h * 0.42, w + 4, Math.max(1.4, h * 0.07));
      return;
    }
    case 'splinter': {
      // Isenmark: winter splinter shards
      for (let i = 0; i < 4; i++) {
        const cx = x + w * (0.1 + 0.27 * i + r() * 0.08);
        const cy = y + h * (0.2 + r() * 0.6);
        const s = h * (0.5 + r() * 0.35);
        ctx.fillStyle = i % 2 === 0 ? alpha(p.secondary, 0.92) : alpha(p.light, 0.75);
        poly(ctx, [cx - s * 0.9, cy - s * 0.2, cx + s * 0.2, cy - s * 0.55, cx + s * 0.7, cy + s * 0.1, cx - s * 0.3, cy + s * 0.45]);
        ctx.fill();
      }
      return;
    }
    case 'leaf': {
      // Verdance: blobby woodland camo
      const cols = [alpha(p.shade, 0.9), alpha(p.secondary, 0.85), alpha(lighten(p.primary, 0.25), 0.7)];
      for (let i = 0; i < 7; i++) {
        ctx.fillStyle = cols[i % 3];
        ellipse(ctx, x + w * r(), y + h * r(), w * (0.08 + r() * 0.07), h * (0.18 + r() * 0.14), r() * 3);
        ctx.fill();
      }
      return;
    }
    case 'sand': {
      // Sahrim: soft desert dapple
      for (let i = 0; i < 8; i++) {
        ctx.fillStyle = i % 2 ? alpha(p.secondary, 0.75) : alpha(p.light, 0.55);
        circle(ctx, x + w * r(), y + h * (0.15 + r() * 0.85), h * (0.08 + r() * 0.1));
        ctx.fill();
      }
      return;
    }
    case 'wave': {
      // Corsa: white wave band along the lower hull
      const yy = y + h * 0.58;
      ctx.fillStyle = p.secondary;
      ctx.beginPath();
      ctx.moveTo(x - 2, yy);
      const n = Math.max(3, Math.round(w / 12));
      for (let i = 0; i <= n; i++) {
        const xx = x + (w * i) / n;
        ctx.quadraticCurveTo(xx - w / n / 2, yy + (i % 2 ? -h * 0.12 : h * 0.12), xx, yy);
      }
      ctx.lineTo(x + w + 2, y + h * 0.82);
      ctx.lineTo(x - 2, y + h * 0.82);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = p.accent;
      ctx.fillRect(x - 2, y + h * 0.82, w + 4, Math.max(1.2, h * 0.06));
      return;
    }
    case 'circuit': {
      // Halcyon: glowing circuit traces
      ctx.save();
      ctx.lineWidth = 1;
      ctx.beginPath();
      const yy = y + h * 0.55;
      ctx.moveTo(x + w * 0.05, yy);
      ctx.lineTo(x + w * 0.4, yy);
      ctx.lineTo(x + w * 0.5, y + h * 0.3);
      ctx.lineTo(x + w * 0.85, y + h * 0.3);
      ctx.moveTo(x + w * 0.45, yy);
      ctx.lineTo(x + w * 0.55, y + h * 0.78);
      ctx.lineTo(x + w * 0.9, y + h * 0.78);
      glowStroke(ctx, p.accent, 0.9);
      ctx.fillStyle = lighten(p.accent, 0.5);
      for (const [cx, cy] of [
        [x + w * 0.85, y + h * 0.3],
        [x + w * 0.9, y + h * 0.78],
        [x + w * 0.05, yy],
      ]) {
        circle(ctx, cx, cy, 1.5);
        ctx.fill();
      }
      ctx.restore();
      return;
    }
    case 'patch': {
      // Ashfall: welded mismatched plates and a hazard band
      const cols = ['#8a4a2a', '#6b6a4a', '#8f9188', '#5a4f47'];
      for (let i = 0; i < 3; i++) {
        const px = x + w * (0.08 + i * 0.3 + r() * 0.06);
        const py = y + h * (0.12 + r() * 0.35);
        const pw = w * (0.18 + r() * 0.1);
        const ph = h * (0.35 + r() * 0.25);
        ctx.fillStyle = cols[(i + (seed % 3)) % cols.length];
        poly(ctx, [px, py + 1, px + pw, py, px + pw + 1, py + ph, px - 1, py + ph - 1]);
        ctx.fill();
        ctx.strokeStyle = alpha(p.ink, 0.6);
        ctx.lineWidth = 0.9;
        ctx.stroke();
      }
      // hazard stripes
      ctx.save();
      ctx.beginPath();
      ctx.rect(x + w * 0.72, y + h * 0.62, w * 0.24, h * 0.24);
      ctx.clip();
      ctx.fillStyle = p.secondary;
      ctx.fillRect(x + w * 0.72, y + h * 0.62, w * 0.24, h * 0.24);
      ctx.fillStyle = p.ink;
      for (let i = -2; i < 6; i++) {
        const sx = x + w * 0.72 + i * 5;
        poly(ctx, [sx, y + h * 0.86, sx + 2.5, y + h * 0.86, sx + 2.5 + h * 0.24, y + h * 0.62, sx + h * 0.24, y + h * 0.62]);
        ctx.fill();
      }
      ctx.restore();
      return;
    }
  }
}

/** Trim details drawn AFTER the ink outline (they sit on top). */
export function drawTrim(ctx: Ctx, art: FactionArt, x: number, y: number, w: number, h: number, small = false): void {
  const p = art.palette;
  switch (art.kit.trim) {
    case 'rivets': {
      ctx.fillStyle = darken(p.shade, 0.25);
      const n = Math.max(3, Math.round(w / (small ? 9 : 7)));
      for (let i = 0; i < n; i++) {
        const xx = x + (w * (i + 0.5)) / n;
        circle(ctx, xx, y + h * 0.28, 1.05);
        ctx.fill();
        if (!small) {
          circle(ctx, xx, y + h * 0.82, 1.05);
          ctx.fill();
        }
      }
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      for (let i = 0; i < n; i++) {
        const xx = x + (w * (i + 0.5)) / n;
        circle(ctx, xx - 0.35, y + h * 0.28 - 0.35, 0.4);
        ctx.fill();
      }
      return;
    }
    case 'frost': {
      // snow lumps along the top edge
      const r = rng(Math.round(x * 13 + w));
      ctx.beginPath();
      ctx.moveTo(x + w * 0.06, y + 0.5);
      const n = Math.max(3, Math.round(w / 8));
      for (let i = 1; i <= n; i++) {
        const xx = x + w * 0.06 + ((w * 0.8) * i) / n;
        ctx.quadraticCurveTo(xx - (w * 0.4) / n, y - 2.2 - r() * 1.5, xx, y + 0.5);
      }
      ctx.lineTo(x + w * 0.86, y + 2.5);
      for (let i = n; i >= 0; i--) {
        const xx = x + w * 0.06 + ((w * 0.8) * i) / n;
        ctx.lineTo(xx, y + 2 + (i % 2) * 1.2);
      }
      ctx.closePath();
      ctx.fillStyle = '#f5f9ff';
      ctx.fill();
      ctx.strokeStyle = alpha('#7fa6d6', 0.9);
      ctx.lineWidth = 0.9;
      ctx.stroke();
      return;
    }
    case 'netting': {
      ctx.save();
      ctx.beginPath();
      ctx.rect(x + w * 0.08, y + 1.5, w * 0.8, h * 0.5);
      ctx.clip();
      ctx.strokeStyle = alpha('#2b2a17', 0.45);
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      for (let i = -2; i < w / 5; i++) {
        ctx.moveTo(x + i * 5, y);
        ctx.lineTo(x + i * 5 + h * 0.5, y + h * 0.5);
        ctx.moveTo(x + i * 5 + h * 0.5, y);
        ctx.lineTo(x + i * 5, y + h * 0.5);
      }
      ctx.stroke();
      ctx.restore();
      // leafy tufts
      const tufts = small ? 2 : 3;
      for (let i = 0; i < tufts; i++) {
        const cx = x + w * (0.2 + i * (0.6 / Math.max(1, tufts - 1)));
        const cy = y + 0.5;
        ctx.fillStyle = '#356f2c';
        ellipse(ctx, cx, cy, 4.2, 2.6, -0.3);
        ctx.fill();
        ctx.fillStyle = '#6cbf4f';
        ellipse(ctx, cx + 1.2, cy - 0.9, 2.6, 1.6, -0.3);
        ctx.fill();
        ctx.strokeStyle = alpha(p.ink, 0.6);
        ctx.lineWidth = 0.8;
        ellipse(ctx, cx, cy, 4.2, 2.6, -0.3);
        ctx.stroke();
      }
      return;
    }
    case 'gold': {
      ctx.strokeStyle = GOLD_DARK;
      ctx.lineWidth = small ? 1.6 : 2.4;
      ctx.beginPath();
      ctx.moveTo(x + w * 0.05, y + h * 0.52);
      ctx.lineTo(x + w * 0.93, y + h * 0.52);
      ctx.stroke();
      ctx.strokeStyle = GOLD;
      ctx.lineWidth = small ? 0.9 : 1.3;
      ctx.stroke();
      // filigree studs
      ctx.fillStyle = GOLD;
      for (const t of [0.2, 0.5, 0.8]) {
        circle(ctx, x + w * t, y + h * 0.52, small ? 1.2 : 1.7);
        ctx.fill();
      }
      ctx.fillStyle = p.accent;
      circle(ctx, x + w * 0.5, y + h * 0.52, small ? 0.6 : 0.9);
      ctx.fill();
      return;
    }
    case 'rope': {
      const yy = y + h * 0.3;
      ctx.strokeStyle = '#6e4f24';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(x + w * 0.08, yy);
      ctx.quadraticCurveTo(x + w * 0.5, yy + 3, x + w * 0.9, yy);
      ctx.stroke();
      ctx.strokeStyle = '#d9b57a';
      ctx.lineWidth = 1.2;
      ctx.setLineDash([1.6, 1.6]);
      ctx.stroke();
      ctx.setLineDash([]);
      return;
    }
    case 'glow': {
      ctx.beginPath();
      ctx.moveTo(x + w * 0.12, y + h * 0.4);
      ctx.lineTo(x + w * 0.78, y + h * 0.4);
      glowStroke(ctx, p.accent, small ? 0.8 : 1.1);
      return;
    }
    case 'scrapplate': {
      ctx.fillStyle = '#7b7d76';
      poly(ctx, [x + w * 0.55, y + h * 0.1, x + w * 0.82, y + h * 0.14, x + w * 0.8, y + h * 0.5, x + w * 0.53, y + h * 0.46]);
      ctx.fill();
      ctx.strokeStyle = p.ink;
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = '#2a2324';
      for (const [bx, by] of [
        [0.58, 0.18],
        [0.78, 0.2],
        [0.77, 0.42],
        [0.57, 0.4],
      ]) {
        circle(ctx, x + w * bx, y + h * by, 0.8);
        ctx.fill();
      }
      // weld seam
      ctx.strokeStyle = alpha(p.secondary, 0.85);
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      const sy = y + h * 0.66;
      ctx.moveTo(x + w * 0.1, sy);
      for (let i = 1; i < 8; i++) ctx.lineTo(x + w * (0.1 + i * 0.05), sy + (i % 2 ? -1.1 : 1.1));
      ctx.stroke();
      return;
    }
    case 'chevron': {
      ctx.strokeStyle = p.secondary;
      ctx.lineWidth = small ? 1.6 : 2.4;
      const cx = x + w * 0.62;
      const cy = y + h * 0.66;
      const s = Math.min(h * 0.22, 5);
      ctx.beginPath();
      for (const dx of [0, s * 1.4]) {
        ctx.moveTo(cx + dx - s, cy - s);
        ctx.lineTo(cx + dx, cy);
        ctx.lineTo(cx + dx - s, cy + s);
      }
      ctx.stroke();
      return;
    }
  }
}

/** Does this kit hide the upper tracks behind a side skirt? */
export function hasSkirts(hull: Hull): boolean {
  return hull === 'sleek' || hull === 'angular' || hull === 'ornate' || hull === 'alpine';
}

/** Gun barrel from (x0,y) to (x1,y) of thickness t, rotated by `ang` around (x0,y). */
export function barrel(ctx: Ctx, art: FactionArt, x0: number, y: number, len: number, t: number, ang = 0, brake = true): void {
  const p = art.palette;
  ctx.save();
  ctx.translate(x0, y);
  ctx.rotate(ang);
  const metal = art.kit.hull === 'scrap' ? '#6e655e' : mix(p.shade, '#5b6068', 0.55);
  ctx.beginPath();
  ctx.rect(0, -t / 2, len, t);
  ctx.fillStyle = vgrad(ctx, -t / 2, t / 2, [
    [0, lighten(metal, 0.35)],
    [0.5, metal],
    [1, darken(metal, 0.35)],
  ]);
  ctx.fill();
  ctx.strokeStyle = p.ink;
  ctx.lineWidth = 2;
  ctx.stroke();
  if (art.kit.hull === 'scrap') {
    // mismatched sleeve
    ctx.fillStyle = '#8a4a2a';
    ctx.fillRect(len * 0.35, -t / 2 - 0.6, len * 0.2, t + 1.2);
    ctx.strokeRect(len * 0.35, -t / 2 - 0.6, len * 0.2, t + 1.2);
  }
  if (art.kit.trim === 'glow') {
    ctx.beginPath();
    ctx.moveTo(len * 0.2, 0);
    ctx.lineTo(len * 0.8, 0);
    glowStroke(ctx, p.accent, 0.7);
  }
  if (brake) {
    ctx.beginPath();
    ctx.rect(len - 3, -t / 2 - 1.4, 4.5, t + 2.8);
    ctx.fillStyle = darken(metal, 0.2);
    ctx.fill();
    ctx.strokeStyle = p.ink;
    ctx.lineWidth = 1.6;
    ctx.stroke();
  }
  ctx.restore();
}

/** Simple gold-trimmed or plain hatch / cupola. */
export function cupola(ctx: Ctx, art: FactionArt, cx: number, cy: number, r: number): void {
  const p = art.palette;
  ctx.beginPath();
  ctx.ellipse(cx, cy, r, r * 0.6, 0, Math.PI, 0);
  ctx.closePath();
  ctx.fillStyle = art.kit.trim === 'gold' ? GOLD : mix(p.shade, '#555b63', 0.4);
  ctx.fill();
  ctx.strokeStyle = p.ink;
  ctx.lineWidth = 1.6;
  ctx.stroke();
}
