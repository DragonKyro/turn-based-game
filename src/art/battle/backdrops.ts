// Battle backdrops: one half of the split screen (HALF_W x SCENE_H reference units),
// pre-rendered once per scene. The divider / "front" is at x = HALF_W; the scene mirrors
// the right half, so every backdrop is painted the same way round.
import { FACTION_ART, NEUTRAL_PALETTE, type FactionPalette } from '@/art/factionArt';
import type { Biome, BuildingKind, FactionId, TerrainId } from '@/game/types';
import { drawInsignia } from './insignia';
import { type Ctx, circle, ellipse, makeCanvas, mix, polyPath, rgba, rng, roundRectPath, shade } from './util';

export const HALF_W = 480;
export const SCENE_H = 540;
export const GROUND_Y = 424;
export const HORIZON_Y = 300;

export interface BiomePalette {
  skyTop: string;
  skyBot: string;
  far: string;
  mid: string;
  ground: string;
  groundDark: string;
  dirt: string;
  rock: string;
  rockDark: string;
  tree: string;
  treeDark: string;
  sea: string;
  seaLight: string;
  sand: string;
  cloud: string;
}

export const BIOMES: Record<Biome, BiomePalette> = {
  temperate: { skyTop: '#4f9fe0', skyBot: '#d2ecf7', far: '#94bfb0', mid: '#62a84a', ground: '#7cc656', groundDark: '#53a03c', dirt: '#9a7a4a', rock: '#968f84', rockDark: '#625d56', tree: '#3f9640', treeDark: '#286a2e', sea: '#2f80cc', seaLight: '#73beef', sand: '#ead59a', cloud: '#ffffff' },
  snow: { skyTop: '#8aa6cc', skyBot: '#e6eff8', far: '#b4c6d8', mid: '#d6e3ef', ground: '#f3f7fb', groundDark: '#c5d4e3', dirt: '#9aa8b8', rock: '#7f8a96', rockDark: '#535e6a', tree: '#2f6a5a', treeDark: '#1d4a40', sea: '#3a6f9a', seaLight: '#91bcd9', sand: '#d8dfe6', cloud: '#f6f9fc' },
  desert: { skyTop: '#e7954a', skyBot: '#fbe3ab', far: '#e1af78', mid: '#d6a161', ground: '#edc67e', groundDark: '#c99a52', dirt: '#b88a4a', rock: '#b37b4b', rockDark: '#7a5030', tree: '#6a8a3a', treeDark: '#4a6a2a', sea: '#2f8fb0', seaLight: '#80d2e2', sand: '#f2d898', cloud: '#fff4e2' },
  ash: { skyTop: '#3b3236', skyBot: '#b0775c', far: '#6a5550', mid: '#5c4d48', ground: '#706660', groundDark: '#4a423e', dirt: '#5a4a40', rock: '#605954', rockDark: '#3a3532', tree: '#3a3030', treeDark: '#221c1c', sea: '#3a4a52', seaLight: '#6c8088', sand: '#8c8072', cloud: '#8f7f78' },
  tropical: { skyTop: '#2cb2ec', skyBot: '#cdf4ff', far: '#70cf9c', mid: '#40c05c', ground: '#62d75c', groundDark: '#3aa942', dirt: '#b08a50', rock: '#9a8a70', rockDark: '#6a5a48', tree: '#2fa848', treeDark: '#1d7a34', sea: '#1fa8d8', seaLight: '#80e9f9', sand: '#f6e4a8', cloud: '#ffffff' },
};

export type BackdropView = 'ground' | 'air' | 'sea';

export interface BackdropSpec {
  biome: Biome;
  terrain: TerrainId;
  building?: BuildingKind | null;
  buildingFaction?: FactionId | null;
  view: BackdropView;
  seed: number;
}

// ---------------------------------------------------------------------------------------

function sky(ctx: Ctx, p: BiomePalette, horizon: number): void {
  const g = ctx.createLinearGradient(0, 0, 0, horizon);
  g.addColorStop(0, p.skyTop);
  g.addColorStop(1, p.skyBot);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, HALF_W, horizon + 2);
}

function sun(ctx: Ctx, p: BiomePalette, biome: Biome, r: () => number): void {
  const x = 80 + r() * 300;
  const y = 70 + r() * 50;
  const rad = biome === 'desert' ? 44 : biome === 'ash' ? 34 : 26;
  const core = biome === 'ash' ? '#e0805a' : biome === 'desert' ? '#fff3c4' : '#fffbe6';
  ctx.fillStyle = rgba(core, 0.18);
  ctx.beginPath();
  ctx.arc(x, y, rad * 2.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = rgba(core, 0.3);
  ctx.beginPath();
  ctx.arc(x, y, rad * 1.45, 0, Math.PI * 2);
  ctx.fill();
  circle(ctx, x, y, rad, core);
  void p;
}

function cloud(ctx: Ctx, x: number, y: number, s: number, color: string): void {
  const shadow = shade(color, -0.12);
  const puffs: [number, number, number][] = [[-30, 0, 18], [-10, -10, 24], [14, -6, 20], [32, 2, 15], [0, 4, 18]];
  ctx.fillStyle = shadow;
  for (const [dx, dy, rr] of puffs) {
    ctx.beginPath();
    ctx.arc(x + dx * s, y + dy * s + 4 * s, rr * s, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = color;
  for (const [dx, dy, rr] of puffs) {
    ctx.beginPath();
    ctx.arc(x + dx * s, y + dy * s, rr * s, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = shadow;
  ctx.fillRect(x - 46 * s, y + 10 * s, 92 * s, 6 * s);
}

function clouds(ctx: Ctx, p: BiomePalette, r: () => number, n: number, y0: number, y1: number, big = 1): void {
  for (let i = 0; i < n; i++) {
    const s = (0.6 + r() * 0.7) * big;
    ctx.globalAlpha = 0.94;
    cloud(ctx, -20 + r() * (HALF_W + 40), y0 + r() * (y1 - y0), s, p.cloud);
    ctx.globalAlpha = 1;
  }
}

function farMountains(ctx: Ctx, p: BiomePalette, r: () => number, horizon: number, snowcaps: boolean): void {
  const pts: [number, number][] = [[0, horizon]];
  let x = -20;
  while (x < HALF_W + 40) {
    const peak = horizon - 40 - r() * 70;
    pts.push([x + 30 + r() * 20, peak]);
    x += 70 + r() * 50;
    pts.push([x, horizon - 10 - r() * 20]);
  }
  pts.push([HALF_W + 40, horizon]);
  ctx.beginPath();
  polyPath(ctx, pts);
  ctx.fillStyle = p.far;
  ctx.fill();
  // light side
  ctx.fillStyle = rgba('#ffffff', 0.12);
  for (let i = 1; i < pts.length - 2; i += 2) {
    ctx.beginPath();
    polyPath(ctx, [pts[i], pts[i + 1], [pts[i][0], horizon]]);
    ctx.fill();
  }
  if (snowcaps) {
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (let i = 1; i < pts.length - 2; i += 2) {
      const [px, py] = pts[i];
      ctx.beginPath();
      polyPath(ctx, [[px, py], [px + 12, py + 16], [px + 4, py + 12], [px - 4, py + 18], [px - 12, py + 14]]);
      ctx.fill();
    }
  }
}

function hills(ctx: Ctx, color: string, r: () => number, base: number, amp: number): void {
  ctx.beginPath();
  ctx.moveTo(0, base + 40);
  let x = 0;
  ctx.lineTo(0, base - amp * r());
  while (x < HALF_W) {
    const nx = x + 90 + r() * 80;
    ctx.quadraticCurveTo((x + nx) / 2, base - amp - r() * amp, nx, base - amp * r() * 0.6);
    x = nx;
  }
  ctx.lineTo(HALF_W, base + 40);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
}

export function tree(ctx: Ctx, x: number, y: number, s: number, p: BiomePalette, biome: Biome): void {
  const ink = shade(p.treeDark, -0.45);
  ctx.lineJoin = 'round';
  if (biome === 'snow') {
    // conifer with snow
    ctx.fillStyle = '#5a4030';
    ctx.fillRect(x - 3 * s, y - 12 * s, 6 * s, 12 * s);
    for (let i = 0; i < 3; i++) {
      const ty = y - 10 * s - i * 18 * s;
      const w = (26 - i * 6) * s;
      ctx.beginPath();
      polyPath(ctx, [[x - w, ty], [x, ty - 30 * s], [x + w, ty]]);
      ctx.fillStyle = i % 2 ? p.tree : p.treeDark;
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.beginPath();
      polyPath(ctx, [[x - w * 0.6, ty - 12 * s], [x, ty - 30 * s], [x + w * 0.5, ty - 14 * s], [x + w * 0.1, ty - 10 * s]]);
      ctx.fillStyle = '#f4f8fc';
      ctx.fill();
    }
    return;
  }
  if (biome === 'tropical') {
    // palm
    ctx.strokeStyle = '#8a6a3a';
    ctx.lineWidth = 6 * s;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + 10 * s, y - 40 * s, x + 4 * s, y - 72 * s);
    ctx.stroke();
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.2;
    ctx.stroke();
    for (let i = 0; i < 6; i++) {
      const a = -Math.PI / 2 + (i - 2.5) * 0.55;
      ctx.beginPath();
      ctx.moveTo(x + 4 * s, y - 72 * s);
      ctx.quadraticCurveTo(x + 4 * s + Math.cos(a) * 30 * s, y - 80 * s + Math.sin(a) * 20 * s, x + 4 * s + Math.cos(a) * 46 * s, y - 64 * s + Math.sin(a) * 12 * s);
      ctx.quadraticCurveTo(x + 4 * s + Math.cos(a) * 24 * s, y - 70 * s + Math.sin(a) * 12 * s, x + 4 * s, y - 70 * s);
      ctx.fillStyle = i % 2 ? p.tree : p.treeDark;
      ctx.fill();
    }
    return;
  }
  if (biome === 'ash') {
    // dead tree
    ctx.strokeStyle = p.treeDark;
    ctx.lineCap = 'round';
    ctx.lineWidth = 6 * s;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 2 * s, y - 50 * s);
    ctx.moveTo(x + 1 * s, y - 30 * s);
    ctx.lineTo(x - 16 * s, y - 52 * s);
    ctx.moveTo(x + 2 * s, y - 40 * s);
    ctx.lineTo(x + 18 * s, y - 62 * s);
    ctx.stroke();
    ctx.lineWidth = 3 * s;
    ctx.beginPath();
    ctx.moveTo(x - 10 * s, y - 44 * s);
    ctx.lineTo(x - 20 * s, y - 46 * s);
    ctx.moveTo(x + 12 * s, y - 54 * s);
    ctx.lineTo(x + 22 * s, y - 52 * s);
    ctx.stroke();
    return;
  }
  // round deciduous / desert acacia
  ctx.fillStyle = '#6a4a2a';
  ctx.fillRect(x - 3.5 * s, y - 26 * s, 7 * s, 26 * s);
  const blobs: [number, number, number][] =
    biome === 'desert'
      ? [[-22, -34, 14], [0, -40, 16], [22, -34, 14]]
      : [[-14, -38, 16], [10, -42, 18], [0, -58, 17], [-4, -32, 14], [16, -30, 12]];
  for (const [dx, dy, rr] of blobs) circle(ctx, x + dx * s, y + dy * s + 3 * s, rr * s, ink);
  for (const [dx, dy, rr] of blobs) circle(ctx, x + dx * s, y + dy * s, rr * s, p.treeDark);
  for (const [dx, dy, rr] of blobs) circle(ctx, x + dx * s - 2 * s, y + dy * s - 3 * s, rr * s * 0.75, p.tree);
  ctx.fillStyle = rgba('#ffffff', 0.18);
  for (const [dx, dy, rr] of blobs.slice(0, 2)) {
    ctx.beginPath();
    ctx.arc(x + dx * s - 5 * s, y + dy * s - 6 * s, rr * s * 0.35, 0, Math.PI * 2);
    ctx.fill();
  }
}

function groundPlane(ctx: Ctx, p: BiomePalette, r: () => number, top: number, biome: Biome, base?: string, dark?: string): void {
  const g0 = base ?? p.ground;
  const g1 = dark ?? p.groundDark;
  ctx.fillStyle = g0;
  ctx.fillRect(0, top, HALF_W, SCENE_H - top);
  // cel bands receding to the horizon
  ctx.fillStyle = mix(g0, g1, 0.45);
  ctx.fillRect(0, top, HALF_W, (GROUND_Y - top) * 0.35);
  ctx.fillStyle = rgba(shade(g1, -0.2), 0.35);
  ctx.fillRect(0, SCENE_H - 46, HALF_W, 46);
  // texture
  for (let i = 0; i < 60; i++) {
    const x = r() * HALF_W;
    const y = top + 8 + r() * (SCENE_H - top - 8);
    const k = (y - top) / (SCENE_H - top);
    if (biome === 'desert') {
      ctx.strokeStyle = rgba(g1, 0.6);
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(x - 10 * k - 4, y);
      ctx.quadraticCurveTo(x, y - 3, x + 10 * k + 4, y);
      ctx.stroke();
    } else if (biome === 'snow') {
      ellipse(ctx, x, y, 8 + 14 * k, 2 + 2 * k, rgba(g1, 0.5));
    } else if (biome === 'ash') {
      ctx.strokeStyle = rgba('#2a2220', 0.4);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + 8 * k + 3, y + 2);
      ctx.lineTo(x + 12 * k + 5, y - 1);
      ctx.stroke();
      if (i % 9 === 0) circle(ctx, x, y - 40 - r() * 200, 1.3, rgba('#ff8a3a', 0.6));
    } else {
      // grass tufts
      ctx.strokeStyle = rgba(g1, 0.85);
      ctx.lineWidth = 1.4;
      const hh = 3 + 6 * k;
      ctx.beginPath();
      ctx.moveTo(x - 3, y);
      ctx.lineTo(x - 4, y - hh);
      ctx.moveTo(x, y);
      ctx.lineTo(x + 1, y - hh * 1.3);
      ctx.moveTo(x + 3, y);
      ctx.lineTo(x + 5, y - hh);
      ctx.stroke();
    }
  }
}

function seaPlane(ctx: Ctx, p: BiomePalette, r: () => number, top: number): void {
  const g = ctx.createLinearGradient(0, top, 0, SCENE_H);
  g.addColorStop(0, p.seaLight);
  g.addColorStop(0.25, p.sea);
  g.addColorStop(1, shade(p.sea, -0.35));
  ctx.fillStyle = g;
  ctx.fillRect(0, top, HALF_W, SCENE_H - top);
  ctx.strokeStyle = rgba('#ffffff', 0.35);
  ctx.lineWidth = 1.6;
  for (let i = 0; i < 40; i++) {
    const y = top + 6 + (r() ** 1.6) * (SCENE_H - top);
    const k = (y - top) / (SCENE_H - top);
    const x = r() * HALF_W;
    const w = 6 + 26 * k;
    ctx.beginPath();
    ctx.moveTo(x - w, y);
    ctx.quadraticCurveTo(x, y - 2 - 3 * k, x + w, y);
    ctx.stroke();
  }
  // horizon shine
  ctx.fillStyle = rgba('#ffffff', 0.35);
  ctx.fillRect(0, top, HALF_W, 2);
}

function roadStrip(ctx: Ctx, y0: number, y1: number, biome: Biome): void {
  ctx.fillStyle = biome === 'snow' ? '#7c8590' : biome === 'desert' ? '#8a7a66' : '#6a6c70';
  ctx.fillRect(0, y0, HALF_W, y1 - y0);
  ctx.fillStyle = 'rgba(0,0,0,0.2)';
  ctx.fillRect(0, y1 - 8, HALF_W, 8);
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.fillRect(0, y0, HALF_W, 3);
  ctx.fillStyle = '#f2e08a';
  for (let x = 10; x < HALF_W; x += 56) ctx.fillRect(x, (y0 + y1) / 2 - 2, 30, 4);
  ctx.fillStyle = '#d8d0bc';
  ctx.fillRect(0, y0 - 4, HALF_W, 4);
  ctx.fillRect(0, y1, HALF_W, 4);
}

// --- buildings (backdrop + target) ----------------------------------------------------

function flag(ctx: Ctx, x: number, y: number, pal: FactionPalette, emblem: Parameters<typeof drawInsignia>[1] | null, wave = 0): void {
  ctx.strokeStyle = '#3a3a3a';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x, y - 46);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x, y - 46);
  ctx.quadraticCurveTo(x + 14, y - 50 + wave, x + 30, y - 44);
  ctx.lineTo(x + 30, y - 28);
  ctx.quadraticCurveTo(x + 14, y - 34 + wave, x, y - 30);
  ctx.closePath();
  ctx.fillStyle = pal.primary;
  ctx.fill();
  ctx.strokeStyle = pal.ink;
  ctx.lineWidth = 1.4;
  ctx.stroke();
  if (emblem) {
    ctx.save();
    ctx.translate(x + 15, y - 38);
    drawInsignia(ctx, emblem, 5.5, pal, pal.accent);
    ctx.restore();
  }
}

function windowsGrid(ctx: Ctx, x: number, y: number, w: number, h: number, cols: number, rows: number, lit: string, r: () => number): void {
  const cw = w / cols;
  const rh = h / rows;
  for (let i = 0; i < cols; i++)
    for (let j = 0; j < rows; j++) {
      ctx.fillStyle = r() > 0.7 ? lit : '#2c3a4c';
      ctx.fillRect(x + i * cw + cw * 0.22, y + j * rh + rh * 0.2, cw * 0.56, rh * 0.55);
    }
}

/** Draws a building standing on the ground line at (cx, base). Used both behind units and as a target. */
export function drawBattleBuilding(ctx: Ctx, kind: BuildingKind, faction: FactionId | null, cx: number, base: number, s: number, seed: number, damage = 0): void {
  const pal = faction ? FACTION_ART[faction].palette : NEUTRAL_PALETTE;
  const emblem = faction ? FACTION_ART[faction].kit.emblem : null;
  const r = rng(seed);
  const wall = mix('#e8e2d6', pal.light, 0.15);
  const wallDark = shade(wall, -0.22);
  const ink = '#2b2622';
  const roof = pal.primary;
  ctx.save();
  ctx.translate(cx, base);
  ctx.scale(s, s);
  ctx.lineJoin = 'round';
  const box = (x: number, y: number, w: number, h: number, fill: string) => {
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.16)';
    ctx.fillRect(x + w * 0.7, y, w * 0.3, h);
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, w, h);
  };
  switch (kind) {
    case 'hq': {
      box(-90, -120, 180, 120, wall);
      box(-40, -170, 80, 50, wall);
      ctx.beginPath();
      polyPath(ctx, [[-100, -120], [0, -150], [100, -120]]);
      ctx.fillStyle = roof;
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.stroke();
      ctx.beginPath();
      polyPath(ctx, [[-48, -170], [0, -196], [48, -170]]);
      ctx.fill();
      ctx.stroke();
      for (let i = -3; i <= 3; i++) {
        ctx.fillStyle = shade(wall, -0.08);
        ctx.fillRect(i * 24 - 5, -112, 10, 112);
        ctx.strokeStyle = rgba(ink, 0.5);
        ctx.lineWidth = 1;
        ctx.strokeRect(i * 24 - 5, -112, 10, 112);
      }
      ctx.fillStyle = '#3a2a20';
      ctx.fillRect(-16, -44, 32, 44);
      if (emblem) {
        ctx.save();
        ctx.translate(0, -158);
        drawInsignia(ctx, emblem, 12, pal, pal.accent, pal.ink);
        ctx.restore();
      }
      flag(ctx, 0, -196, pal, emblem);
      break;
    }
    case 'city': {
      const blocks: [number, number, number][] = [[-96, 60, 110], [-40, 54, 150], [10, 62, 92], [64, 44, 130]];
      for (const [x, w, h] of blocks) {
        box(x, -h, w, h, r() > 0.5 ? wall : wallDark);
        windowsGrid(ctx, x + 4, -h + 8, w - 8, h - 16, Math.round(w / 14), Math.round(h / 18), '#ffe9a0', r);
        ctx.fillStyle = roof;
        ctx.fillRect(x - 2, -h - 6, w + 4, 7);
        ctx.strokeStyle = ink;
        ctx.lineWidth = 1.6;
        ctx.strokeRect(x - 2, -h - 6, w + 4, 7);
      }
      flag(ctx, -12, -156, pal, emblem);
      break;
    }
    case 'barracks': {
      box(-110, -70, 220, 70, wall);
      ctx.beginPath();
      polyPath(ctx, [[-118, -70], [-100, -96], [100, -96], [118, -70]]);
      ctx.fillStyle = roof;
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2;
      ctx.stroke();
      for (let i = 0; i < 7; i++) {
        ctx.fillStyle = '#2c3a4c';
        ctx.fillRect(-96 + i * 30, -54, 16, 16);
      }
      ctx.fillStyle = '#4a3a2a';
      ctx.fillRect(-14, -40, 28, 40);
      flag(ctx, 96, -96, pal, emblem);
      break;
    }
    case 'factory': {
      box(-110, -86, 200, 86, wall);
      // sawtooth roof
      ctx.beginPath();
      ctx.moveTo(-114, -86);
      for (let i = 0; i < 5; i++) {
        ctx.lineTo(-114 + i * 41, -118);
        ctx.lineTo(-114 + (i + 1) * 41, -86);
      }
      ctx.closePath();
      ctx.fillStyle = roof;
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2;
      ctx.stroke();
      box(70, -170, 26, 84, shade(wall, -0.1));
      ctx.fillStyle = pal.primary;
      ctx.fillRect(70, -160, 26, 8);
      // smoke puffs
      for (let i = 0; i < 4; i++) circle(ctx, 84 + i * 10, -180 - i * 16, 10 + i * 4, rgba('#d8d4cc', 0.7 - i * 0.12));
      ctx.fillStyle = '#3c4048';
      ctx.fillRect(-90, -60, 70, 60);
      ctx.strokeStyle = '#5a5e66';
      ctx.lineWidth = 2;
      for (let y = -56; y < 0; y += 8) {
        ctx.beginPath();
        ctx.moveTo(-90, y);
        ctx.lineTo(-20, y);
        ctx.stroke();
      }
      flag(ctx, -100, -86, pal, emblem);
      break;
    }
    case 'airbase': {
      // hangar
      ctx.beginPath();
      ctx.moveTo(-120, 0);
      ctx.lineTo(-120, -50);
      ctx.quadraticCurveTo(-40, -130, 40, -50);
      ctx.lineTo(40, 0);
      ctx.closePath();
      ctx.fillStyle = wall;
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = '#2c3440';
      ctx.fillRect(-96, -46, 112, 46);
      ctx.fillStyle = roof;
      ctx.fillRect(-110, -60, 140, 8);
      // control tower
      box(70, -140, 22, 140, wall);
      ctx.beginPath();
      polyPath(ctx, [[60, -140], [102, -140], [96, -164], [66, -164]]);
      ctx.fillStyle = '#7fc6ef';
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = roof;
      ctx.fillRect(62, -172, 38, 8);
      circle(ctx, 81, -180, 4, pal.accent, ink);
      flag(ctx, 110, 0, pal, emblem);
      break;
    }
    case 'port': {
      box(-120, -60, 120, 60, wall);
      ctx.fillStyle = roof;
      ctx.fillRect(-124, -68, 128, 9);
      // crane
      ctx.strokeStyle = pal.primary;
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(40, 0);
      ctx.lineTo(40, -170);
      ctx.lineTo(120, -150);
      ctx.moveTo(40, -170);
      ctx.lineTo(-10, -150);
      ctx.stroke();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(110, -152);
      ctx.lineTo(110, -90);
      ctx.stroke();
      box(98, -90, 24, 18, '#c85a3a');
      // containers
      const cc = ['#c85a3a', '#3a7ac8', '#e0b030', pal.primary];
      for (let i = 0; i < 4; i++) box(-110 + i * 30, -20 - (i % 2) * 18, 28, 18, cc[i]);
      flag(ctx, -116, -68, pal, emblem);
      break;
    }
    case 'relay': {
      // lattice tower with a glowing node
      ctx.strokeStyle = '#4a4e58';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-40, 0);
      ctx.lineTo(-8, -200);
      ctx.moveTo(40, 0);
      ctx.lineTo(8, -200);
      ctx.stroke();
      ctx.lineWidth = 2;
      for (let i = 0; i < 6; i++) {
        const y0 = -i * 33;
        const y1 = y0 - 33;
        const w0 = 40 - i * 5.3;
        const w1 = 40 - (i + 1) * 5.3;
        ctx.beginPath();
        ctx.moveTo(-w0, y0);
        ctx.lineTo(w1, y1);
        ctx.moveTo(w0, y0);
        ctx.lineTo(-w1, y1);
        ctx.moveTo(-w1, y1);
        ctx.lineTo(w1, y1);
        ctx.stroke();
      }
      ctx.fillStyle = rgba('#7ff6ff', 0.25);
      ctx.beginPath();
      ctx.arc(0, -212, 26, 0, Math.PI * 2);
      ctx.fill();
      circle(ctx, 0, -212, 13, '#bffaff', ink, 2);
      circle(ctx, 0, -212, 6, pal.primary);
      box(-30, -26, 60, 26, wall);
      flag(ctx, 46, 0, pal, emblem);
      break;
    }
  }
  if (damage > 0) {
    // cracks, scorch and fire scaled by damage (0..1)
    const dr = rng(seed + 99);
    ctx.strokeStyle = rgba('#1a1210', 0.75);
    ctx.lineWidth = 2;
    const n = Math.round(damage * 7);
    for (let i = 0; i < n; i++) {
      let x = -80 + dr() * 160;
      let y = -20 - dr() * 100;
      ctx.beginPath();
      ctx.moveTo(x, y);
      for (let k = 0; k < 4; k++) {
        x += (dr() - 0.5) * 18;
        y += 6 + dr() * 8;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
      ellipse(ctx, -70 + dr() * 140, -30 - dr() * 80, 14 + dr() * 10, 8 + dr() * 6, rgba('#1a1210', 0.35));
    }
  }
  ctx.restore();
}

// ---------------------------------------------------------------------------------------

/** Pre-render one half's backdrop at the given pixel scale. */
export function renderBackdrop(spec: BackdropSpec, ps: number): HTMLCanvasElement {
  const cv = makeCanvas(HALF_W * ps, SCENE_H * ps);
  const ctx = cv.getContext('2d')!;
  ctx.scale(ps, ps);
  paintBackdrop(ctx, spec);
  return cv;
}

export function paintBackdrop(ctx: Ctx, spec: BackdropSpec): void {
  const p = BIOMES[spec.biome];
  const r = rng(spec.seed * 977 + 13);
  const t = spec.terrain;
  const isSea = t === 'sea' || t === 'reef';
  const air = spec.view === 'air';
  const horizon = air ? 452 : HORIZON_Y;

  sky(ctx, p, horizon);
  sun(ctx, p, spec.biome, r);
  if (spec.biome === 'ash') {
    // smoky haze bands
    ctx.fillStyle = 'rgba(40,30,30,0.25)';
    for (let i = 0; i < 3; i++) ctx.fillRect(0, 60 + i * 70 + r() * 20, HALF_W, 18 + r() * 14);
  }
  clouds(ctx, p, r, air ? 5 : 3, air ? 40 : 30, air ? 380 : 170, air ? 1.3 : 1);

  if (air) {
    // the world far below
    if (isSea || t === 'shoal') {
      seaPlane(ctx, p, r, horizon);
    } else {
      farMountains(ctx, p, r, horizon + 8, spec.biome === 'snow');
      groundPlane(ctx, p, r, horizon, spec.biome, mix(p.ground, p.skyBot, 0.35), mix(p.groundDark, p.skyBot, 0.3));
      if (t === 'forest') for (let x = 10; x < HALF_W; x += 22) tree(ctx, x + r() * 10, horizon + 30 + r() * 30, 0.32, p, spec.biome);
      if (t === 'mountain') hills(ctx, p.rock, r, horizon + 40, 30);
    }
    clouds(ctx, p, r, 2, 400, 520, 1.6);
    return;
  }

  if (isSea || t === 'shoal') {
    // open water to the horizon (shoal adds a beach in the foreground)
    if (r() > 0.4) {
      ctx.fillStyle = p.far;
      ctx.beginPath();
      ctx.ellipse(60 + r() * 300, horizon, 70, 16, 0, Math.PI, Math.PI * 2);
      ctx.fill();
    }
    seaPlane(ctx, p, r, horizon);
    if (t === 'reef') {
      for (let i = 0; i < 6; i++) {
        const x = r() * HALF_W;
        const y = horizon + 40 + r() * 180;
        const s = 0.6 + ((y - horizon) / 240) * 1.2;
        ctx.beginPath();
        polyPath(ctx, [[x - 18 * s, y], [x - 8 * s, y - 14 * s], [x + 4 * s, y - 10 * s], [x + 16 * s, y]]);
        ctx.fillStyle = p.rock;
        ctx.fill();
        ctx.strokeStyle = p.rockDark;
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ellipse(ctx, x, y, 24 * s, 4 * s, rgba('#ffffff', 0.4));
      }
    }
    if (t === 'shoal') {
      ctx.beginPath();
      ctx.moveTo(0, GROUND_Y - 34);
      ctx.quadraticCurveTo(HALF_W * 0.5, GROUND_Y - 54, HALF_W, GROUND_Y - 30);
      ctx.lineTo(HALF_W, SCENE_H);
      ctx.lineTo(0, SCENE_H);
      ctx.closePath();
      ctx.fillStyle = p.sand;
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(0, GROUND_Y - 36);
      ctx.quadraticCurveTo(HALF_W * 0.5, GROUND_Y - 56, HALF_W, GROUND_Y - 32);
      ctx.stroke();
      for (let i = 0; i < 40; i++) circle(ctx, r() * HALF_W, GROUND_Y - 20 + r() * 130, 1.2, rgba(shade(p.sand, -0.25), 0.6));
    }
    return;
  }

  // land
  farMountains(ctx, p, r, horizon, spec.biome === 'snow' || t === 'mountain');
  hills(ctx, mix(p.mid, p.far, 0.35), r, horizon + 6, 26);
  if (t === 'forest') {
    // dense tree line, then big trees flanking the stage
    for (let x = -10; x < HALF_W + 20; x += 26) tree(ctx, x + r() * 12, horizon + 34 + r() * 8, 0.55 + r() * 0.15, p, spec.biome);
  } else if (t === 'mountain') {
    ctx.beginPath();
    polyPath(ctx, [[-20, GROUND_Y - 30], [60, horizon - 110], [130, horizon - 60], [190, horizon - 150], [300, horizon - 20], [380, horizon - 70], [HALF_W + 20, GROUND_Y - 40], [HALF_W + 20, GROUND_Y], [-20, GROUND_Y]]);
    ctx.fillStyle = p.rock;
    ctx.fill();
    ctx.strokeStyle = p.rockDark;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = rgba(p.rockDark, 0.6);
    ctx.beginPath();
    polyPath(ctx, [[190, horizon - 150], [300, horizon - 20], [240, GROUND_Y - 40], [200, horizon - 40]]);
    ctx.fill();
    ctx.beginPath();
    polyPath(ctx, [[60, horizon - 110], [130, horizon - 60], [80, horizon]]);
    ctx.fill();
    if (spec.biome !== 'desert') {
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.beginPath();
      polyPath(ctx, [[190, horizon - 150], [214, horizon - 116], [196, horizon - 122], [182, horizon - 110], [170, horizon - 122]]);
      ctx.fill();
    }
  } else {
    hills(ctx, p.mid, r, horizon + 26, 20);
    if (spec.biome !== 'snow' && !spec.building) for (let i = 0; i < 3; i++) tree(ctx, 20 + r() * 440, horizon + 40 + r() * 6, 0.45, p, spec.biome);
  }

  if (spec.building) drawBattleBuilding(ctx, spec.building, spec.buildingFaction ?? null, 250, horizon + 70, 0.95, spec.seed);

  const groundTop = horizon + 62;
  if (t === 'mountain') groundPlane(ctx, p, r, groundTop, spec.biome, mix(p.rock, p.ground, 0.3), p.rockDark);
  else groundPlane(ctx, p, r, groundTop, spec.biome);

  if (t === 'road' || t === 'bridge' || spec.building) roadStrip(ctx, GROUND_Y - 46, GROUND_Y + 22, spec.biome);
  if (t === 'bridge') {
    // river below, bridge deck with railings
    ctx.fillStyle = p.sea;
    ctx.fillRect(0, GROUND_Y + 26, HALF_W, SCENE_H - GROUND_Y - 26);
    ctx.fillStyle = rgba('#ffffff', 0.3);
    for (let i = 0; i < 12; i++) ctx.fillRect(r() * HALF_W, GROUND_Y + 40 + r() * 70, 18, 2);
    ctx.fillStyle = '#5a5048';
    ctx.fillRect(0, GROUND_Y + 22, HALF_W, 12);
    ctx.strokeStyle = '#4a4440';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, GROUND_Y - 66);
    ctx.lineTo(HALF_W, GROUND_Y - 66);
    for (let x = 0; x <= HALF_W; x += 24) {
      ctx.moveTo(x, GROUND_Y - 66);
      ctx.lineTo(x, GROUND_Y - 46);
    }
    ctx.stroke();
    for (let x = 60; x < HALF_W; x += 160) {
      ctx.fillStyle = '#6a625a';
      ctx.fillRect(x, GROUND_Y + 30, 22, SCENE_H);
    }
  }
  if (t === 'river') {
    ctx.beginPath();
    ctx.moveTo(0, GROUND_Y - 40);
    ctx.quadraticCurveTo(HALF_W / 2, GROUND_Y - 56, HALF_W, GROUND_Y - 38);
    ctx.lineTo(HALF_W, GROUND_Y + 40);
    ctx.quadraticCurveTo(HALF_W / 2, GROUND_Y + 26, 0, GROUND_Y + 44);
    ctx.closePath();
    ctx.fillStyle = p.sea;
    ctx.fill();
    ctx.strokeStyle = rgba(p.seaLight, 0.9);
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.strokeStyle = rgba('#ffffff', 0.45);
    ctx.lineWidth = 1.6;
    for (let i = 0; i < 14; i++) {
      const x = r() * HALF_W;
      const y = GROUND_Y - 30 + r() * 60;
      ctx.beginPath();
      ctx.moveTo(x - 10, y);
      ctx.quadraticCurveTo(x, y - 2, x + 10, y);
      ctx.stroke();
    }
  }
  if (t === 'forest') {
    tree(ctx, 30, GROUND_Y - 10, 1.25, p, spec.biome);
    tree(ctx, 440, GROUND_Y - 60, 0.95, p, spec.biome);
  }
  // edge vignette (outer side)
  const g = ctx.createLinearGradient(0, 0, 70, 0);
  g.addColorStop(0, 'rgba(0,0,0,0.28)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 70, SCENE_H);
  void roundRectPath;
}
