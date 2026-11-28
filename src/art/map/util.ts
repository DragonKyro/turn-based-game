// Small drawing helpers shared by the map-art modules. All art is drawn in a normalised
// 100 x 100 box (callers scale by size / 100), so numbers below are "tile percent".

export type Ctx = CanvasRenderingContext2D;
export const TAU = Math.PI * 2;

const rgbCache = new Map<string, [number, number, number]>();

export function rgb(hex: string): [number, number, number] {
  let v = rgbCache.get(hex);
  if (v) return v;
  let h = hex.replace('#', '');
  if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
  const n = parseInt(h, 16);
  v = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  rgbCache.set(hex, v);
  return v;
}

const hx = (n: number) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0');

export function mix(a: string, b: string, t: number): string {
  const [r1, g1, b1] = rgb(a);
  const [r2, g2, b2] = rgb(b);
  return `#${hx(r1 + (r2 - r1) * t)}${hx(g1 + (g2 - g1) * t)}${hx(b1 + (b2 - b1) * t)}`;
}

export const darken = (c: string, t: number) => mix(c, '#000000', t);
export const lighten = (c: string, t: number) => mix(c, '#ffffff', t);

export function alpha(c: string, a: number): string {
  const [r, g, b] = rgb(c);
  return `rgba(${r},${g},${b},${a})`;
}

/** mulberry32: tiny deterministic PRNG. */
export function rng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hash(...ns: number[]): number {
  let h = 2166136261;
  for (const n of ns) {
    h ^= n | 0;
    h = Math.imul(h, 16777619);
    h ^= h >>> 13;
  }
  return h >>> 0;
}

/** Path from a flat coordinate list. Does not fill or stroke. */
export function poly(ctx: Ctx, pts: readonly number[], close = true): void {
  ctx.beginPath();
  ctx.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
  if (close) ctx.closePath();
}

export function rrect(ctx: Ctx, x: number, y: number, w: number, h: number, r: number): void {
  const rr = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.lineTo(x + w - rr, y);
  ctx.arcTo(x + w, y, x + w, y + rr, rr);
  ctx.lineTo(x + w, y + h - rr);
  ctx.arcTo(x + w, y + h, x + w - rr, y + h, rr);
  ctx.lineTo(x + rr, y + h);
  ctx.arcTo(x, y + h, x, y + h - rr, rr);
  ctx.lineTo(x, y + rr);
  ctx.arcTo(x, y, x + rr, y, rr);
  ctx.closePath();
}

export function ellipse(ctx: Ctx, cx: number, cy: number, rx: number, ry: number, rot = 0): void {
  ctx.beginPath();
  ctx.ellipse(cx, cy, Math.max(0.01, rx), Math.max(0.01, ry), rot, 0, TAU);
}

export function circle(ctx: Ctx, cx: number, cy: number, r: number): void {
  ctx.beginPath();
  ctx.arc(cx, cy, Math.max(0.01, r), 0, TAU);
}

export function fillStroke(ctx: Ctx, fill: string | CanvasGradient | null, stroke: string | null, lw = 2.4): void {
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lw;
    ctx.stroke();
  }
}

export function vgrad(ctx: Ctx, y0: number, y1: number, stops: [number, string][]): CanvasGradient {
  const g = ctx.createLinearGradient(0, y0, 0, y1);
  for (const [o, c] of stops) g.addColorStop(o, c);
  return g;
}

export function hgrad(ctx: Ctx, x0: number, x1: number, stops: [number, string][]): CanvasGradient {
  const g = ctx.createLinearGradient(x0, 0, x1, 0);
  for (const [o, c] of stops) g.addColorStop(o, c);
  return g;
}

/** Soft contact shadow (radial gradient, no blur filter). */
export function softShadow(ctx: Ctx, cx: number, cy: number, rx: number, ry: number, a = 0.3): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(1, ry / rx);
  const g = ctx.createRadialGradient(0, 0, rx * 0.2, 0, 0, rx);
  g.addColorStop(0, `rgba(10,14,20,${a})`);
  g.addColorStop(0.7, `rgba(10,14,20,${a * 0.55})`);
  g.addColorStop(1, 'rgba(10,14,20,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, rx, 0, TAU);
  ctx.fill();
  ctx.restore();
}

/** Fake glow: a wide translucent stroke under a thin bright one (current path). */
export function glowStroke(ctx: Ctx, color: string, w: number): void {
  ctx.strokeStyle = alpha(color, 0.28);
  ctx.lineWidth = w * 3;
  ctx.stroke();
  ctx.strokeStyle = alpha(color, 0.55);
  ctx.lineWidth = w * 1.8;
  ctx.stroke();
  ctx.strokeStyle = lighten(color, 0.55);
  ctx.lineWidth = w;
  ctx.stroke();
}

/** 5-point star path. */
export function star(ctx: Ctx, cx: number, cy: number, r: number, inner = 0.45, rot = -Math.PI / 2): void {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const rr = i % 2 === 0 ? r : r * inner;
    const a = rot + (i * Math.PI) / 5;
    const x = cx + Math.cos(a) * rr;
    const y = cy + Math.sin(a) * rr;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

export const GOLD = '#f6c542';
export const GOLD_DARK = '#b8860b';
export const GOLD_LIGHT = '#fff1a8';
export const METAL = '#6f767f';
export const METAL_DARK = '#454a52';
export const METAL_LIGHT = '#aeb5be';
export const GLASS = '#bfe8ff';
export const GLASS_DARK = '#3d6f96';
export const TRACK = '#33363c';
export const TIRE = '#2a2c30';

/** Gold rank star with outline. */
export function goldStar(ctx: Ctx, cx: number, cy: number, r: number): void {
  star(ctx, cx, cy, r);
  ctx.fillStyle = vgrad(ctx, cy - r, cy + r, [
    [0, GOLD_LIGHT],
    [0.5, GOLD],
    [1, GOLD_DARK],
  ]);
  ctx.fill();
  ctx.strokeStyle = '#4a3206';
  ctx.lineWidth = Math.max(1.2, r * 0.22);
  ctx.stroke();
}

/** Waving flag on a pole. Pole base at (x, y), pole height h, flag w x fh. */
export function flag(
  ctx: Ctx,
  x: number,
  y: number,
  h: number,
  w: number,
  fh: number,
  fill: string,
  stripe: string | null,
  ink: string,
  phase: number,
): void {
  // pole
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x, y - h);
  ctx.stroke();
  ctx.strokeStyle = '#d9dde3';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x, y - h);
  ctx.stroke();
  const top = y - h + 1;
  const segs = 6;
  const wave = (i: number) => Math.sin(phase * TAU + i * 1.1) * (fh * 0.12) * (i / segs);
  ctx.beginPath();
  ctx.moveTo(x, top);
  for (let i = 1; i <= segs; i++) ctx.lineTo(x + (w * i) / segs, top + wave(i));
  for (let i = segs; i >= 0; i--) ctx.lineTo(x + (w * i) / segs, top + fh + wave(i));
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (stripe) {
    ctx.save();
    ctx.clip();
    ctx.fillStyle = stripe;
    ctx.beginPath();
    ctx.moveTo(x, top + fh * 0.38);
    for (let i = 1; i <= segs; i++) ctx.lineTo(x + (w * i) / segs, top + fh * 0.38 + wave(i));
    for (let i = segs; i >= 0; i--) ctx.lineTo(x + (w * i) / segs, top + fh * 0.62 + wave(i));
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  ctx.beginPath();
  ctx.moveTo(x, top);
  for (let i = 1; i <= segs; i++) ctx.lineTo(x + (w * i) / segs, top + wave(i));
  for (let i = segs; i >= 0; i--) ctx.lineTo(x + (w * i) / segs, top + fh + wave(i));
  ctx.closePath();
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.6;
  ctx.stroke();
}

/** Run `fn` inside save/scale(size/100)/restore with round joins. */
export function normalised(ctx: Ctx, size: number, fn: () => void): void {
  ctx.save();
  const k = size / 100;
  ctx.scale(k, k);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  fn();
  ctx.restore();
}
