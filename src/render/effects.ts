// Lightweight map effects: particle bursts, rings, floating text, screen shake.
// Positions are in world tile units (so they survive camera moves / zoom); sizes in tiles.
// Hard caps keep the per-frame cost flat no matter what happens.

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  g: number;
  life: number;
  max: number;
  size: number;
  color: string;
  shape: 0 | 1 | 2; // 0 dot, 1 square spark, 2 smoke puff (grows, fades)
}

interface Ring {
  x: number;
  y: number;
  life: number;
  max: number;
  radius: number;
  color: string;
  width: number;
}

interface FloatText {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  max: number;
  big: boolean;
}

const MAX_PARTICLES = 260;

// Effects are cosmetic, so a tiny local PRNG is fine (and keeps art code free of Math.random).
let seed = 1234567;
function rnd() {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return seed / 4294967296;
}

export class Effects {
  particles: Particle[] = [];
  rings: Ring[] = [];
  texts: FloatText[] = [];
  shake = 0;
  flash = 0;
  flashColor = '#ffffff';

  get busy() {
    return this.particles.length > 0 || this.rings.length > 0 || this.texts.length > 0 || this.shake > 0 || this.flash > 0;
  }

  private add(p: Particle) {
    if (this.particles.length >= MAX_PARTICLES) this.particles.shift();
    this.particles.push(p);
  }

  explosion(x: number, y: number, scale = 1) {
    this.rings.push({ x, y, life: 0, max: 0.45, radius: 0.75 * scale, color: '#ffd27a', width: 0.12 });
    for (let i = 0; i < 18 * scale; i++) {
      const a = rnd() * Math.PI * 2;
      const sp = (1.2 + rnd() * 2.6) * scale;
      this.add({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 1, g: 4, life: 0, max: 0.35 + rnd() * 0.4, size: 0.05 + rnd() * 0.06, color: rnd() < 0.5 ? '#ffb347' : '#fff1a8', shape: 1 });
    }
    for (let i = 0; i < 7 * scale; i++) {
      this.add({ x: x + (rnd() - 0.5) * 0.4, y: y + (rnd() - 0.5) * 0.3, vx: (rnd() - 0.5) * 0.6, vy: -0.5 - rnd() * 0.6, g: 0, life: 0, max: 0.7 + rnd() * 0.5, size: 0.18 + rnd() * 0.12, color: rnd() < 0.5 ? '#5a5560' : '#7d7680', shape: 2 });
    }
    this.shake = Math.max(this.shake, 0.25 * scale);
  }

  sparks(x: number, y: number, color: string, n = 10) {
    for (let i = 0; i < n; i++) {
      const a = rnd() * Math.PI * 2;
      const sp = 0.8 + rnd() * 1.6;
      this.add({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 0.6, g: 2.5, life: 0, max: 0.3 + rnd() * 0.3, size: 0.04 + rnd() * 0.03, color, shape: 0 });
    }
  }

  heal(x: number, y: number) {
    for (let i = 0; i < 8; i++) {
      this.add({ x: x + (rnd() - 0.5) * 0.6, y: y + 0.2 - rnd() * 0.2, vx: 0, vy: -0.8 - rnd() * 0.5, g: 0, life: 0, max: 0.6 + rnd() * 0.3, size: 0.05, color: '#8dffb0', shape: 1 });
    }
  }

  ring(x: number, y: number, color: string, radius = 0.7, max = 0.6) {
    this.rings.push({ x, y, life: 0, max, radius, color, width: 0.08 });
  }

  text(x: number, y: number, text: string, color: string, big = false) {
    if (this.texts.length > 12) this.texts.shift();
    this.texts.push({ x, y, text, color, life: 0, max: big ? 1.3 : 0.95, big });
  }

  screenFlash(color: string, strength = 0.5) {
    this.flashColor = color;
    this.flash = strength;
  }

  update(dt: number) {
    for (const p of this.particles) {
      p.life += dt;
      p.vy += p.g * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.shape === 2) p.size += dt * 0.25;
    }
    this.particles = this.particles.filter((p) => p.life < p.max);
    for (const r of this.rings) r.life += dt;
    this.rings = this.rings.filter((r) => r.life < r.max);
    for (const t of this.texts) t.life += dt;
    this.texts = this.texts.filter((t) => t.life < t.max);
    this.shake = Math.max(0, this.shake - dt);
    this.flash = Math.max(0, this.flash - dt * 1.6);
  }

  /** Shake offset in device px for this frame. */
  shakeOffset(tile: number, time: number): { x: number; y: number } {
    if (this.shake <= 0) return { x: 0, y: 0 };
    const a = this.shake * tile * 0.18;
    return { x: Math.sin(time * 90) * a, y: Math.cos(time * 77) * a };
  }

  /** Draw in world space: ctx is translated so that tile (0,0)'s top-left is at the origin. */
  draw(ctx: CanvasRenderingContext2D, tile: number) {
    for (const r of this.rings) {
      const k = r.life / r.max;
      ctx.globalAlpha = 1 - k;
      ctx.strokeStyle = r.color;
      ctx.lineWidth = r.width * tile * (1 - k * 0.5);
      ctx.beginPath();
      ctx.arc(r.x * tile, r.y * tile, r.radius * tile * (0.3 + k * 0.9), 0, Math.PI * 2);
      ctx.stroke();
    }
    for (const p of this.particles) {
      const k = p.life / p.max;
      ctx.globalAlpha = p.shape === 2 ? 0.55 * (1 - k) : 1 - k * k;
      ctx.fillStyle = p.color;
      const s = p.size * tile;
      if (p.shape === 1) ctx.fillRect(p.x * tile - s / 2, p.y * tile - s / 2, s, s);
      else {
        ctx.beginPath();
        ctx.arc(p.x * tile, p.y * tile, s, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    for (const t of this.texts) {
      const k = t.life / t.max;
      const rise = Math.min(1, k * 2.5) * 0.45 * tile;
      ctx.globalAlpha = k > 0.75 ? (1 - k) / 0.25 : 1;
      const fs = Math.round(tile * (t.big ? 0.38 : 0.3));
      ctx.font = `800 ${fs}px system-ui, "Segoe UI", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = Math.max(2, fs * 0.18);
      ctx.strokeStyle = 'rgba(10,12,20,0.9)';
      ctx.strokeText(t.text, t.x * tile, t.y * tile - rise);
      ctx.fillStyle = t.color;
      ctx.fillText(t.text, t.x * tile, t.y * tile - rise);
    }
    ctx.globalAlpha = 1;
  }
}
