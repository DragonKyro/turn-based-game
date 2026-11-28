// Camera in DEVICE pixels. Zoom snaps to a few levels so sprite caches stay small.
export const BASE_TILE = 48; // CSS px per tile at zoom 1
export const ZOOMS = [0.45, 0.6, 0.75, 1, 1.25, 1.5, 2] as const;

export class Camera {
  /** Top-left of the viewport in world device-pixels. */
  x = 0;
  y = 0;
  zoomIndex = 3;
  dpr = 1;
  /** Viewport size in device px. */
  vw = 1;
  vh = 1;
  mapW = 1;
  mapH = 1;
  /** Space reserved at the top for HUD (device px) so the map isn't hidden under it. */
  padTop = 0;
  padBottom = 0;

  get zoom() {
    return ZOOMS[this.zoomIndex];
  }

  /** Tile size in device pixels (integer, so tiles never seam). */
  get tile() {
    return Math.max(8, Math.round(BASE_TILE * this.zoom * this.dpr));
  }

  get worldW() {
    return this.mapW * this.tile;
  }

  get worldH() {
    return this.mapH * this.tile;
  }

  clamp() {
    const t = this.tile;
    const margin = t * 1.5;
    const minX = Math.min(-margin, (this.worldW - this.vw) / 2);
    const maxX = Math.max(this.worldW - this.vw + margin, (this.worldW - this.vw) / 2);
    const minY = Math.min(-margin - this.padTop, (this.worldH - this.vh) / 2 - this.padTop / 2 + this.padBottom / 2);
    const maxY = Math.max(this.worldH - this.vh + margin + this.padBottom, (this.worldH - this.vh) / 2 - this.padTop / 2 + this.padBottom / 2);
    this.x = Math.round(Math.min(maxX, Math.max(minX, this.x)));
    this.y = Math.round(Math.min(maxY, Math.max(minY, this.y)));
  }

  /** Largest zoom level at which the whole map fits, then centre it. */
  fit() {
    for (let i = ZOOMS.length - 1; i >= 0; i--) {
      this.zoomIndex = i;
      if (this.worldW <= this.vw * 0.96 && this.worldH <= (this.vh - this.padTop - this.padBottom) * 0.96) break;
    }
    if (this.zoomIndex > 4) this.zoomIndex = 4; // don't blow small maps up too far
    this.center((this.mapW - 1) / 2, (this.mapH - 1) / 2);
  }

  center(tx: number, ty: number) {
    const t = this.tile;
    this.x = Math.round((tx + 0.5) * t - this.vw / 2);
    this.y = Math.round((ty + 0.5) * t - (this.vh - this.padTop - this.padBottom) / 2 - this.padTop);
    this.clamp();
  }

  /** Zoom one step around a screen point (device px). */
  zoomAt(dir: 1 | -1, sx: number, sy: number) {
    const ni = Math.min(ZOOMS.length - 1, Math.max(0, this.zoomIndex + dir));
    if (ni === this.zoomIndex) return false;
    const t0 = this.tile;
    const wx = (this.x + sx) / t0;
    const wy = (this.y + sy) / t0;
    this.zoomIndex = ni;
    const t1 = this.tile;
    this.x = Math.round(wx * t1 - sx);
    this.y = Math.round(wy * t1 - sy);
    this.clamp();
    return true;
  }

  screenToTile(sx: number, sy: number): { x: number; y: number } {
    const t = this.tile;
    return { x: Math.floor((this.x + sx) / t), y: Math.floor((this.y + sy) / t) };
  }

  tileToScreen(tx: number, ty: number): { x: number; y: number } {
    const t = this.tile;
    return { x: tx * t - this.x, y: ty * t - this.y };
  }

  /** Make sure a tile is comfortably on screen. */
  ensureVisible(tx: number, ty: number) {
    const t = this.tile;
    const p = this.tileToScreen(tx, ty);
    const m = t * 1.5;
    let moved = false;
    if (p.x < m) (this.x -= m - p.x), (moved = true);
    if (p.x + t > this.vw - m) (this.x += p.x + t - (this.vw - m)), (moved = true);
    if (p.y < m + this.padTop) (this.y -= m + this.padTop - p.y), (moved = true);
    if (p.y + t > this.vh - m - this.padBottom) (this.y += p.y + t - (this.vh - m - this.padBottom)), (moved = true);
    if (moved) this.clamp();
  }
}
