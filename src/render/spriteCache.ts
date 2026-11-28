// Every vector drawing is rendered ONCE into an offscreen canvas and blitted afterwards.
// Keys must capture every input of the drawer (kind, faction, pose, phase step, pixel size...).

export interface Sprite {
  canvas: HTMLCanvasElement;
  /** Anchor inside the canvas, in device pixels (where the drawer's (0,0) landed). */
  ox: number;
  oy: number;
}

export class SpriteCache {
  private map = new Map<string, Sprite>();
  constructor(private readonly maxEntries = 900) {}

  get(key: string, w: number, h: number, ox: number, oy: number, draw: (ctx: CanvasRenderingContext2D) => void): Sprite {
    const hit = this.map.get(key);
    if (hit) {
      // LRU touch
      this.map.delete(key);
      this.map.set(key, hit);
      return hit;
    }
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.ceil(w));
    canvas.height = Math.max(1, Math.ceil(h));
    const ctx = canvas.getContext('2d')!;
    ctx.translate(ox, oy);
    try {
      draw(ctx);
    } catch (e) {
      // A broken drawer must never take the whole board down.
      console.error('sprite draw failed', key, e);
    }
    const s = { canvas, ox, oy };
    this.map.set(key, s);
    if (this.map.size > this.maxEntries) {
      const oldest = this.map.keys().next().value;
      if (oldest !== undefined) this.map.delete(oldest);
    }
    return s;
  }

  clear() {
    this.map.clear();
  }

  get size() {
    return this.map.size;
  }
}

/** Return a darkened ("spent") copy of a sprite, cached by the caller. */
export function dimmed(src: Sprite): Sprite {
  const c = document.createElement('canvas');
  c.width = src.canvas.width;
  c.height = src.canvas.height;
  const ctx = c.getContext('2d')!;
  ctx.drawImage(src.canvas, 0, 0);
  ctx.globalCompositeOperation = 'source-atop';
  ctx.fillStyle = 'rgba(28, 30, 40, 0.5)';
  ctx.fillRect(0, 0, c.width, c.height);
  return { canvas: c, ox: src.ox, oy: src.oy };
}
