// Draws the board. Everything expensive is cached:
//   - the terrain (ground + decor) is baked into ONE canvas per map / tile size;
//   - units and buildings come from the SpriteCache (8 animation phases per pose);
//   - per frame we only blit, draw cheap water glints, fog rects and overlays.
import { drawBuilding, drawCommanderMapUnit, drawMapUnit, drawTerrainDecor, drawTerrainTile, drawWaterAnim } from '@/art/map';
import type { TerrainTileInfo } from '@/art/api';
import { FACTION_ART } from '@/art/factionArt';
import { displayHp } from '@/game/board';
import { UNITS } from '@/game/data/units';
import type { Building, Coord, GameState, Seat, TerrainId, Unit } from '@/game/types';
import { Camera } from './camera';
import { Effects } from './effects';
import { dimmed, SpriteCache, type Sprite } from './spriteCache';

export interface MovingUnit {
  unitId: number;
  /** Fractional tile position. */
  x: number;
  y: number;
  /** Hide while on tiles the viewer can't see. */
  visible: boolean;
}

export interface Overlay {
  move?: Uint8Array | null;
  attack?: Uint8Array | null;
  /** Tile indices with something you can hit right now. */
  targets?: Set<number> | null;
  path?: Coord[] | null;
  hover?: Coord | null;
  /** Draw the selected unit at this tile instead of its real one (pending move). */
  ghost?: { unitId: number; x: number; y: number } | null;
  selected?: number | null;
  /** Tiles to mark as threatened (enemy range inspect). */
  danger?: Uint8Array | null;
}

export interface RenderView {
  state: GameState;
  viewSeat: Seat;
  vis: Uint8Array;
  /** Units the viewer can see (others are not drawn). */
  seen: Set<number>;
  overlay: Overlay;
  moving: MovingUnit | null;
  /** Units not drawn at all this frame (e.g. one popping in via an effect). */
  hidden: Set<number>;
  /** id -> 1 (right) / -1 (left) */
  facing: Map<number, 1 | -1>;
  /** Scale pop for freshly built units: id -> 0..1 progress. */
  pops: Map<number, number>;
  idleAnim: boolean;
  grid: boolean;
}

const MAX_LAYER_PIXELS = 14_000_000;
const PHASES = 8;

export class BoardRenderer {
  readonly cam = new Camera();
  readonly cache = new SpriteCache();
  readonly effects = new Effects();
  private ctx: CanvasRenderingContext2D;
  private layer: HTMLCanvasElement | null = null;
  private layerKey = '';
  private layerTile = 0;
  private waterTiles: TerrainTileInfo[] = [];
  private tileInfos: TerrainTileInfo[] = [];

  constructor(readonly canvas: HTMLCanvasElement) {
    this.ctx = canvas.getContext('2d', { alpha: false })!;
  }

  resize(cssW: number, cssH: number, dpr: number) {
    const w = Math.max(1, Math.round(cssW * dpr));
    const h = Math.max(1, Math.round(cssH * dpr));
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
    if (this.cam.dpr !== dpr) {
      this.cam.dpr = dpr;
      this.cache.clear();
    }
    this.cam.vw = w;
    this.cam.vh = h;
    this.cam.clamp();
  }

  // ------------------------------------------------------------------ terrain layer

  private ensureLayer(s: GameState) {
    const t = this.cam.tile;
    const key = `${s.mapId}|${s.width}x${s.height}|${t}`;
    if (key === this.layerKey && this.layer) return;
    this.layerKey = key;
    this.cam.mapW = s.width;
    this.cam.mapH = s.height;
    // Bake at the display tile size unless that makes a huge canvas; then scale on blit.
    let bt = t;
    const top = 0.4;
    while (s.width * bt * (s.height + top) * bt > MAX_LAYER_PIXELS && bt > 16) bt = Math.floor(bt * 0.85);
    this.layerTile = bt;
    const c = this.layer ?? document.createElement('canvas');
    c.width = s.width * bt;
    c.height = Math.ceil((s.height + top) * bt);
    const ctx = c.getContext('2d')!;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, c.width, c.height);
    const offY = Math.round(top * bt); // integer, or every row edge anti-aliases into a seam
    this.tileInfos = [];
    this.waterTiles = [];
    const tAt = (x: number, y: number): TerrainId | null => (x < 0 || y < 0 || x >= s.width || y >= s.height ? null : s.terrain[y * s.width + x]);
    const hasB = new Set(s.buildings.map((b) => b.y * s.width + b.x));
    for (let y = 0; y < s.height; y++) {
      for (let x = 0; x < s.width; x++) {
        const info: TerrainTileInfo = {
          terrain: s.terrain[y * s.width + x],
          biome: s.biome,
          x,
          y,
          n: tAt(x, y - 1),
          e: tAt(x + 1, y),
          s: tAt(x, y + 1),
          w: tAt(x - 1, y),
          ne: tAt(x + 1, y - 1),
          nw: tAt(x - 1, y - 1),
          se: tAt(x + 1, y + 1),
          sw: tAt(x - 1, y + 1),
          seed: hash(x, y, s.mapId),
          hasBuilding: hasB.has(y * s.width + x),
        };
        this.tileInfos.push(info);
        if (info.terrain === 'sea' || info.terrain === 'river' || info.terrain === 'shoal' || info.terrain === 'reef') this.waterTiles.push(info);
        ctx.save();
        ctx.translate(x * bt, y * bt + offY);
        try {
          drawTerrainTile(ctx, info, bt);
        } catch (e) {
          console.error('terrain draw failed', info.terrain, e);
          ctx.fillStyle = '#6c8f4e';
          ctx.fillRect(0, 0, bt, bt);
        }
        ctx.restore();
      }
    }
    // Decor pass, rows top to bottom so tall shapes overlap the row above.
    for (const info of this.tileInfos) {
      if (info.hasBuilding) continue;
      ctx.save();
      ctx.translate(info.x * bt, info.y * bt + offY);
      try {
        drawTerrainDecor(ctx, info, bt);
      } catch (e) {
        console.error('decor draw failed', info.terrain, e);
      }
      ctx.restore();
    }
    this.layer = c;
    this.layerOffY = offY;
  }

  private layerOffY = 0;

  // ------------------------------------------------------------------ sprites

  private unitSprite(u: Unit, s: GameState, pose: 'idle' | 'move', phase: number, spent: boolean): Sprite {
    const t = this.cam.tile;
    const step = Math.floor(phase * PHASES) % PHASES;
    const p = s.players[u.owner];
    const who = u.kind === 'commander' ? `co:${p.commander}` : `${u.kind}:${p.faction}`;
    const key = `u|${who}|${pose}|${step}|${t}`;
    const size = Math.ceil(t * 1.25);
    const base = this.cache.get(key, size, size, size / 2, size / 2, (ctx) => {
      // Team ring at the unit's feet (baked): keeps ownership readable on any terrain.
      const pal = FACTION_ART[p.faction].palette;
      ctx.save();
      ctx.globalAlpha = 0.7;
      ctx.strokeStyle = pal.ink;
      ctx.lineWidth = Math.max(2, t * 0.075);
      ctx.beginPath();
      ctx.ellipse(0, t * 0.3, t * 0.38, t * 0.13, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 0.9;
      ctx.strokeStyle = pal.light;
      ctx.lineWidth = Math.max(1, t * 0.035);
      ctx.stroke();
      ctx.restore();
      if (u.kind === 'commander') drawCommanderMapUnit(ctx, p.commander, t, pose, step / PHASES);
      else drawMapUnit(ctx, u.kind, p.faction, t, pose, step / PHASES);
    });
    return spent ? this.dimCache(key, base) : base;
  }

  private dims = new Map<string, Sprite>();
  private dimCache(key: string, base: Sprite): Sprite {
    let d = this.dims.get(key);
    if (!d || d.canvas.width !== base.canvas.width) {
      d = dimmed(base);
      if (this.dims.size > 300) this.dims.clear();
      this.dims.set(key, d);
    }
    return d;
  }

  private buildingSprite(b: Building, s: GameState, phase: number): Sprite {
    const t = this.cam.tile;
    const step = Math.floor(phase * PHASES) % PHASES;
    const faction = b.owner === null ? null : s.players[b.owner].faction;
    const key = `b|${b.kind}|${faction ?? 'n'}|${step}|${t}`;
    const w = Math.ceil(t * 1.2);
    const h = Math.ceil(t * 1.55);
    return this.cache.get(key, w, h, w / 2, Math.round(t * 1.0), (ctx) => drawBuilding(ctx, b.kind, faction, t, step / PHASES));
  }

  private hpBadge(hp: number): Sprite {
    const t = this.cam.tile;
    const n = displayHp(hp);
    const key = `hp|${n}|${t}`;
    const w = Math.ceil(t * 0.36);
    const h = Math.ceil(t * 0.34);
    return this.cache.get(key, w, h, 0, 0, (ctx) => {
      ctx.fillStyle = 'rgba(12,14,22,0.88)';
      roundRect(ctx, 0, 0, w, h, h * 0.3);
      ctx.fill();
      ctx.fillStyle = n <= 3 ? '#ff8a7a' : '#ffffff';
      ctx.font = `800 ${Math.round(h * 0.8)}px system-ui, "Segoe UI", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(n), w / 2, h / 2 + h * 0.04);
    });
  }

  // ------------------------------------------------------------------ frame

  draw(view: RenderView, time: number) {
    const { ctx, cam } = this;
    const s = view.state;
    this.ensureLayer(s);
    const t = cam.tile;
    const shake = this.effects.shakeOffset(t, time);
    const ox = -cam.x + shake.x;
    const oy = -cam.y + shake.y;

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = backdrop(s.biome);
    ctx.fillRect(0, 0, cam.vw, cam.vh);

    // Terrain
    if (this.layer) {
      const k = t / this.layerTile;
      ctx.imageSmoothingEnabled = k !== 1;
      ctx.drawImage(this.layer, Math.round(ox), Math.round(oy - this.layerOffY * k), Math.round(this.layer.width * k), Math.round(this.layer.height * k));
      ctx.imageSmoothingEnabled = true;
    }

    // Visible tile range
    const x0 = Math.max(0, Math.floor(cam.x / t) - 1);
    const y0 = Math.max(0, Math.floor(cam.y / t) - 1);
    const x1 = Math.min(s.width - 1, Math.ceil((cam.x + cam.vw) / t) + 1);
    const y1 = Math.min(s.height - 1, Math.ceil((cam.y + cam.vh) / t) + 1);

    // Water shimmer
    if (view.idleAnim) {
      for (const info of this.waterTiles) {
        if (info.x < x0 || info.x > x1 || info.y < y0 || info.y > y1 || info.hasBuilding) continue;
        ctx.save();
        ctx.translate(ox + info.x * t, oy + info.y * t);
        drawWaterAnim(ctx, info, t, time);
        ctx.restore();
      }
    }

    if (view.grid) {
      ctx.strokeStyle = 'rgba(0,0,0,0.12)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let x = 0; x <= s.width; x++) {
        ctx.moveTo(ox + x * t + 0.5, oy);
        ctx.lineTo(ox + x * t + 0.5, oy + s.height * t);
      }
      for (let y = 0; y <= s.height; y++) {
        ctx.moveTo(ox, oy + y * t + 0.5);
        ctx.lineTo(ox + s.width * t, oy + y * t + 0.5);
      }
      ctx.stroke();
    }

    // Fog
    if (s.settings.fog) {
      ctx.fillStyle = 'rgba(14, 18, 34, 0.42)';
      for (let y = y0; y <= y1; y++) {
        for (let x = x0; x <= x1; x++) {
          if (!view.vis[y * s.width + x]) ctx.fillRect(ox + x * t, oy + y * t, t, t);
        }
      }
    }

    this.drawOverlays(view, ox, oy, time);

    // Buildings + units, row by row.
    const byRow: Building[][] = Array.from({ length: s.height }, () => []);
    for (const b of s.buildings) byRow[b.y].push(b);
    const ghost = view.overlay.ghost;
    const movingId = view.moving?.unitId;
    for (let y = y0; y <= y1; y++) {
      for (const b of byRow[y]) {
        if (b.x < x0 || b.x > x1) continue;
        const sp = this.buildingSprite(b, s, view.idleAnim ? (time * 0.5 + b.id * 0.13) % 1 : 0);
        ctx.drawImage(sp.canvas, Math.round(ox + (b.x + 0.5) * t - sp.ox), Math.round(oy + (b.y + 0.5) * t - sp.oy));
        if (b.hp < 100) this.drawBuildingHp(ox + b.x * t, oy + b.y * t, b.hp);
      }
      for (const u of s.units) {
        const uy = ghost && ghost.unitId === u.id ? ghost.y : u.y;
        if (uy !== y || u.id === movingId || view.hidden.has(u.id) || !view.seen.has(u.id)) continue;
        const ux = ghost && ghost.unitId === u.id ? ghost.x : u.x;
        if (ux < x0 || ux > x1) continue;
        this.drawUnit(view, u, ux, uy, 'idle', ox, oy, time);
      }
    }
    if (view.moving && view.moving.visible) {
      const u = s.units.find((q) => q.id === view.moving!.unitId);
      if (u) this.drawUnit(view, u, view.moving.x, view.moving.y, 'move', ox, oy, time);
    }

    this.drawCursor(view, ox, oy, time);

    // Effects in world space
    ctx.save();
    ctx.translate(ox, oy);
    this.effects.draw(ctx, t);
    ctx.restore();
    if (this.effects.flash > 0) {
      ctx.globalAlpha = Math.min(0.6, this.effects.flash);
      ctx.fillStyle = this.effects.flashColor;
      ctx.fillRect(0, 0, cam.vw, cam.vh);
      ctx.globalAlpha = 1;
    }
  }

  private drawUnit(view: RenderView, u: Unit, x: number, y: number, pose: 'idle' | 'move', ox: number, oy: number, time: number) {
    const { ctx } = this;
    const t = this.cam.tile;
    const spent = u.owner === view.state.current && u.acted && pose === 'idle';
    const anim = view.idleAnim || pose === 'move';
    const phase = anim ? (time * (pose === 'move' ? 2.2 : UNITS[u.kind].unitClass === 'air' ? 1.6 : 0.9) + (u.id % 7) * 0.137) % 1 : 0;
    const sp = this.unitSprite(u, view.state, pose, phase, spent);
    const air = UNITS[u.kind].unitClass === 'air';
    const bob = anim && !spent ? Math.sin(time * (air ? 2.4 : 1.6) + u.id) * t * (air ? 0.045 : 0.018) : 0;
    const cx = ox + (x + 0.5) * t;
    const cy = oy + (y + 0.5) * t + bob;
    const facing = view.facing.get(u.id) ?? 1;
    const pop = view.pops.get(u.id);
    const scale = pop === undefined ? 1 : easeOutBack(pop);
    if (facing === 1 && scale === 1) {
      ctx.drawImage(sp.canvas, Math.round(cx - sp.ox), Math.round(cy - sp.oy));
    } else {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(facing * scale, scale);
      ctx.drawImage(sp.canvas, -sp.ox, -sp.oy);
      ctx.restore();
    }
    if (u.hp < 100) {
      const hb = this.hpBadge(u.hp);
      ctx.drawImage(hb.canvas, Math.round(ox + (x + 1) * t - hb.canvas.width - t * 0.02), Math.round(oy + (y + 1) * t - hb.canvas.height - t * 0.02));
    }
  }

  private drawBuildingHp(px: number, py: number, hp: number) {
    const { ctx } = this;
    const t = this.cam.tile;
    const w = t * 0.7;
    const h = Math.max(3, t * 0.07);
    const x = px + (t - w) / 2;
    const y = py + t - h - t * 0.04;
    ctx.fillStyle = 'rgba(10,12,20,0.8)';
    ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
    ctx.fillStyle = hp > 50 ? '#7ee081' : hp > 25 ? '#ffd34d' : '#ff6b5a';
    ctx.fillRect(x, y, (w * hp) / 100, h);
  }

  private drawOverlays(view: RenderView, ox: number, oy: number, time: number) {
    const { ctx } = this;
    const s = view.state;
    const t = this.cam.tile;
    const o = view.overlay;
    const pulse = 0.5 + 0.5 * Math.sin(time * 4);
    const fillTiles = (mask: Uint8Array, fill: string, edge: string) => {
      ctx.fillStyle = fill;
      for (let i = 0; i < mask.length; i++) {
        if (!mask[i]) continue;
        const x = i % s.width;
        const y = (i / s.width) | 0;
        ctx.fillRect(ox + x * t, oy + y * t, t, t);
      }
      // Edges: draw a crisp border where the mask meets the outside.
      ctx.strokeStyle = edge;
      ctx.lineWidth = Math.max(1.5, t * 0.045);
      ctx.beginPath();
      for (let i = 0; i < mask.length; i++) {
        if (!mask[i]) continue;
        const x = i % s.width;
        const y = (i / s.width) | 0;
        const px = ox + x * t;
        const py = oy + y * t;
        if (y === 0 || !mask[i - s.width]) (ctx.moveTo(px, py), ctx.lineTo(px + t, py));
        if (y === s.height - 1 || !mask[i + s.width]) (ctx.moveTo(px, py + t), ctx.lineTo(px + t, py + t));
        if (x === 0 || !mask[i - 1]) (ctx.moveTo(px, py), ctx.lineTo(px, py + t));
        if (x === s.width - 1 || !mask[i + 1]) (ctx.moveTo(px + t, py), ctx.lineTo(px + t, py + t));
      }
      ctx.stroke();
    };
    if (o.danger) fillTiles(o.danger, `rgba(255, 80, 60, ${0.16 + pulse * 0.06})`, 'rgba(255,120,90,0.7)');
    if (o.attack) fillTiles(o.attack, `rgba(255, 70, 60, ${0.2 + pulse * 0.06})`, 'rgba(255,110,90,0.75)');
    if (o.move) fillTiles(o.move, `rgba(90, 170, 255, ${0.3 + pulse * 0.08})`, 'rgba(200,235,255,0.85)');
    if (o.targets) {
      for (const i of o.targets) {
        const x = i % s.width;
        const y = (i / s.width) | 0;
        const cx = ox + (x + 0.5) * t;
        const cy = oy + (y + 0.5) * t;
        const r = t * (0.42 + pulse * 0.05);
        ctx.strokeStyle = '#ff5a4a';
        ctx.lineWidth = Math.max(2, t * 0.06);
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        for (const a of [0, Math.PI / 2, Math.PI, Math.PI * 1.5]) {
          ctx.moveTo(cx + Math.cos(a) * r * 0.65, cy + Math.sin(a) * r * 0.65);
          ctx.lineTo(cx + Math.cos(a) * r * 1.15, cy + Math.sin(a) * r * 1.15);
        }
        ctx.stroke();
      }
    }
    if (o.path && o.path.length > 1) {
      const pts = o.path.map((c) => ({ x: ox + (c.x + 0.5) * t, y: oy + (c.y + 0.5) * t }));
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      for (const [w, col] of [
        [t * 0.26, 'rgba(10,20,40,0.55)'],
        [t * 0.16, '#fff8e1'],
      ] as const) {
        ctx.strokeStyle = col;
        ctx.lineWidth = w;
        ctx.beginPath();
        ctx.moveTo(pts[0].x, pts[0].y);
        for (const p of pts.slice(1)) ctx.lineTo(p.x, p.y);
        ctx.stroke();
      }
      // arrow head
      const a = pts[pts.length - 2];
      const b = pts[pts.length - 1];
      const ang = Math.atan2(b.y - a.y, b.x - a.x);
      ctx.fillStyle = '#fff8e1';
      ctx.strokeStyle = 'rgba(10,20,40,0.55)';
      ctx.lineWidth = t * 0.05;
      ctx.beginPath();
      ctx.moveTo(b.x + Math.cos(ang) * t * 0.28, b.y + Math.sin(ang) * t * 0.28);
      ctx.lineTo(b.x + Math.cos(ang + 2.4) * t * 0.26, b.y + Math.sin(ang + 2.4) * t * 0.26);
      ctx.lineTo(b.x + Math.cos(ang - 2.4) * t * 0.26, b.y + Math.sin(ang - 2.4) * t * 0.26);
      ctx.closePath();
      ctx.stroke();
      ctx.fill();
    }
  }

  private drawCursor(view: RenderView, ox: number, oy: number, time: number) {
    const h = view.overlay.hover;
    if (!h) return;
    const { ctx } = this;
    const t = this.cam.tile;
    const px = ox + h.x * t;
    const py = oy + h.y * t;
    const inset = t * (0.02 + 0.03 * (0.5 + 0.5 * Math.sin(time * 6)));
    const L = t * 0.28;
    ctx.lineWidth = Math.max(2, t * 0.07);
    ctx.lineCap = 'square';
    for (const [col, off] of [
      ['rgba(10,14,24,0.7)', 1.5],
      ['#ffe066', 0],
    ] as const) {
      ctx.strokeStyle = col;
      ctx.beginPath();
      const a = inset + off;
      const b = t - inset + off;
      ctx.moveTo(px + a, py + a + L);
      ctx.lineTo(px + a, py + a);
      ctx.lineTo(px + a + L, py + a);
      ctx.moveTo(px + b - L, py + a);
      ctx.lineTo(px + b, py + a);
      ctx.lineTo(px + b, py + a + L);
      ctx.moveTo(px + b, py + b - L);
      ctx.lineTo(px + b, py + b);
      ctx.lineTo(px + b - L, py + b);
      ctx.moveTo(px + a + L, py + b);
      ctx.lineTo(px + a, py + b);
      ctx.lineTo(px + a, py + b - L);
      ctx.stroke();
    }
  }

  /** Full-canvas overlay drawing (battle scene / power cut-in), in CSS px coordinates. */
  drawScene(scene: { draw(ctx: CanvasRenderingContext2D, w: number, h: number): void }) {
    const { ctx, cam } = this;
    ctx.setTransform(cam.dpr, 0, 0, cam.dpr, 0, 0);
    scene.draw(ctx, cam.vw / cam.dpr, cam.vh / cam.dpr);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  }
}

function hash(x: number, y: number, salt: string): number {
  let h = 2166136261 ^ (x * 374761393) ^ (y * 668265263);
  for (let i = 0; i < salt.length; i++) h = Math.imul(h ^ salt.charCodeAt(i), 16777619);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return (h ^ (h >>> 16)) >>> 0;
}

function backdrop(biome: GameState['biome']): string {
  switch (biome) {
    case 'snow':
      return '#1b2a3d';
    case 'desert':
      return '#2e2418';
    case 'ash':
      return '#1b1719';
    case 'tropical':
      return '#0f2b33';
    default:
      return '#17253a';
  }
}

function easeOutBack(k: number): number {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(k - 1, 3) + c1 * Math.pow(k - 1, 2);
}

export function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
