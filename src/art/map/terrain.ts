// Terrain tiles: ground layer (autotiled), tall decor (trees / peaks) and a cheap per-frame
// water shimmer. Tile space is [0,100] x [0,100] (top-left origin) after normalising.
// Edge-continuous details (coast wobble, road dashes) use WORLD coordinates so neighbouring
// tiles line up seamlessly.
import type { Biome, TerrainId } from '@/game/types';
import type { TerrainTileInfo } from '@/art/api';
import { type Ctx, TAU, alpha, circle, darken, ellipse, lighten, mix, normalised, poly, rng, vgrad } from './util';

type TreeType = 'round' | 'pine' | 'palm' | 'dead' | 'jungle';
type PeakType = 'peak' | 'mesa' | 'crag' | 'cone';

interface BiomePal {
  grass: string;
  grassLight: string;
  grassDark: string;
  tuft: string;
  flowers: string[];
  forestFloor: string;
  leaf: string;
  leafLight: string;
  leafDark: string;
  trunk: string;
  tree: TreeType;
  rock: string;
  rockLight: string;
  rockDark: string;
  cap: string | null;
  peak: PeakType;
  sand: string;
  sandDark: string;
  water: string;
  waterDeep: string;
  waterLight: string;
  foam: string;
  road: string;
  roadEdge: string;
  roadLine: string;
  bank: string;
  ink: string;
}

export const BIOMES: Record<Biome, BiomePal> = {
  temperate: {
    grass: '#8fcf5f', grassLight: '#a9df78', grassDark: '#6fae47', tuft: '#5f9c3d', flowers: ['#fff2a8', '#ffffff', '#ffb3c6'],
    forestFloor: '#64a447', leaf: '#3f9a3e', leafLight: '#72c85a', leafDark: '#24692b', trunk: '#6b4a2b', tree: 'round',
    rock: '#a08f7c', rockLight: '#cdbda6', rockDark: '#6e6052', cap: '#f6f8fa', peak: 'peak',
    sand: '#efdca2', sandDark: '#d2b87b', water: '#3f90d8', waterDeep: '#2b72bc', waterLight: '#86c7f0', foam: '#ffffff',
    road: '#a3a29d', roadEdge: '#7c7b77', roadLine: '#f5ecc8', bank: '#8a7652', ink: '#22301c',
  },
  snow: {
    grass: '#e8eff7', grassLight: '#ffffff', grassDark: '#c7d5e4', tuft: '#a9bbcf', flowers: [],
    forestFloor: '#d3dfeb', leaf: '#2f6b57', leafLight: '#4f8f76', leafDark: '#1c4a3c', trunk: '#5a4030', tree: 'pine',
    rock: '#8d97a4', rockLight: '#c8d1dc', rockDark: '#5c6571', cap: '#ffffff', peak: 'peak',
    sand: '#d8dee6', sandDark: '#b4bfcb', water: '#3b80b6', waterDeep: '#255e8e', waterLight: '#93c8ea', foam: '#ffffff',
    road: '#8e939a', roadEdge: '#6d7279', roadLine: '#f7f7f2', bank: '#8a96a3', ink: '#1c2a38',
  },
  desert: {
    grass: '#e9ca8b', grassLight: '#f4dca8', grassDark: '#d0ad6b', tuft: '#a8935a', flowers: ['#c9e07a'],
    forestFloor: '#d8bd7b', leaf: '#4f9a3e', leafLight: '#7cc455', leafDark: '#2f6b2a', trunk: '#8a6a3e', tree: 'palm',
    rock: '#c97c4c', rockLight: '#e6a676', rockDark: '#8a4f31', cap: null, peak: 'mesa',
    sand: '#f3dfa8', sandDark: '#d6b97c', water: '#30b0c9', waterDeep: '#1f87a9', waterLight: '#82e2ec', foam: '#ffffff',
    road: '#bba98c', roadEdge: '#9a886c', roadLine: '#fff3d0', bank: '#b08a55', ink: '#3a2410',
  },
  ash: {
    grass: '#9c938a', grassLight: '#b4aba1', grassDark: '#7b7269', tuft: '#685e55', flowers: ['#ff8a3a'],
    forestFloor: '#857b72', leaf: '#5a5048', leafLight: '#7a6e64', leafDark: '#3a2f2a', trunk: '#3a2f2a', tree: 'dead',
    rock: '#6f6761', rockLight: '#958c85', rockDark: '#47403b', cap: '#c4bcb4', peak: 'crag',
    sand: '#b9ac99', sandDark: '#998c7a', water: '#52706f', waterDeep: '#3b5656', waterLight: '#83a09c', foam: '#dcdfd8',
    road: '#726e6a', roadEdge: '#56534f', roadLine: '#cbb98a', bank: '#5f554c', ink: '#1e1a18',
  },
  tropical: {
    grass: '#72d46b', grassLight: '#93e681', grassDark: '#52b151', tuft: '#3f9a3e', flowers: ['#ff6fa8', '#fff27a', '#ffffff'],
    forestFloor: '#4fae4c', leaf: '#2fa04b', leafLight: '#62d36b', leafDark: '#1c6e36', trunk: '#7a5a34', tree: 'jungle',
    rock: '#6f8b5b', rockLight: '#9cba7c', rockDark: '#4a5f3c', cap: null, peak: 'cone',
    sand: '#fcf0c6', sandDark: '#e3d09c', water: '#20c2d7', waterDeep: '#1595b9', waterLight: '#8cf1f1', foam: '#ffffff',
    road: '#aaa190', roadEdge: '#867d6d', roadLine: '#fff6d8', bank: '#9b7c4e', ink: '#173322',
  },
};

// ---------------------------------------------------------------- neighbour helpers

type Dir = 'n' | 'e' | 's' | 'w';
const DIRS: Dir[] = ['n', 'e', 's', 'w'];

function nb(info: TerrainTileInfo, d: Dir | 'ne' | 'nw' | 'se' | 'sw'): TerrainId {
  return info[d] ?? info.terrain;
}

const isSeaLike = (t: TerrainId) => t === 'sea' || t === 'reef';
const isWaterLike = (t: TerrainId) => t === 'sea' || t === 'reef' || t === 'river' || t === 'bridge';
/** Land that gets a sandy beach where it meets the sea. */
const isGreenLand = (t: TerrainId) => t === 'plains' || t === 'forest' || t === 'mountain' || t === 'road';

/** World-aligned coast wobble (period divides 100 so tiles join). */
function wob(t: number, seed = 0): number {
  return 1.8 * Math.sin((t * TAU) / 50 + 0.7 + seed) + 1.0 * Math.sin((t * TAU) / 25 + 2.1 + seed * 2);
}

// ---------------------------------------------------------------- ground pieces

function grassBase(ctx: Ctx, P: BiomePal, info: TerrainTileInfo, details: boolean): void {
  ctx.fillStyle = P.grass;
  ctx.fillRect(0, 0, 100, 100);
  if (!details) return;
  const r = rng(info.seed);
  // one soft light patch, kept inside the tile
  ellipse(ctx, 25 + r() * 50, 25 + r() * 50, 16 + r() * 10, 9 + r() * 6, r() * 3);
  ctx.fillStyle = alpha(P.grassLight, 0.35);
  ctx.fill();
  // tufts
  ctx.strokeStyle = P.tuft;
  ctx.lineWidth = 1.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  const n = 3 + Math.floor(r() * 3);
  for (let i = 0; i < n; i++) {
    const x = 12 + r() * 76;
    const y = 14 + r() * 74;
    ctx.moveTo(x - 3, y - 3.5);
    ctx.lineTo(x - 1, y);
    ctx.lineTo(x, y - 4.5);
    ctx.lineTo(x + 1, y);
    ctx.lineTo(x + 3, y - 3.5);
  }
  ctx.stroke();
  if (P.flowers.length && r() < 0.6) {
    const k = 1 + Math.floor(r() * 2);
    for (let i = 0; i < k; i++) {
      const x = 14 + r() * 72;
      const y = 14 + r() * 72;
      const c = P.flowers[Math.floor(r() * P.flowers.length)];
      ctx.fillStyle = c;
      for (const [dx, dy] of [
        [-1.4, 0],
        [1.4, 0],
        [0, -1.4],
        [0, 1.4],
      ]) {
        circle(ctx, x + dx, y + dy, 1.2);
        ctx.fill();
      }
      ctx.fillStyle = '#f2b632';
      circle(ctx, x, y, 0.9);
      ctx.fill();
    }
  }
  if (info.biome === 'snow') {
    ctx.fillStyle = 'rgba(150,175,205,0.35)';
    ellipse(ctx, 20 + r() * 60, 20 + r() * 60, 10, 3.5, 0);
    ctx.fill();
  }
  if (info.biome === 'desert' || info.biome === 'ash') {
    ctx.fillStyle = alpha(P.grassDark, 0.8);
    for (let i = 0; i < 3; i++) {
      ellipse(ctx, 12 + r() * 76, 12 + r() * 76, 1.8, 1.1, 0);
      ctx.fill();
    }
    if (info.biome === 'ash' && r() < 0.3) {
      // a crack with a faint ember
      ctx.strokeStyle = alpha('#3a2f2a', 0.7);
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      const x = 25 + r() * 50;
      const y = 25 + r() * 50;
      ctx.moveTo(x - 8, y - 2);
      ctx.lineTo(x - 2, y + 1);
      ctx.lineTo(x + 3, y - 1.5);
      ctx.lineTo(x + 9, y + 2);
      ctx.stroke();
      circle(ctx, x - 2, y + 1, 1.1);
      ctx.fillStyle = 'rgba(255,138,58,0.8)';
      ctx.fill();
    }
  }
}

function seaBase(ctx: Ctx, P: BiomePal, info: TerrainTileInfo): void {
  ctx.fillStyle = P.water;
  ctx.fillRect(0, 0, 100, 100);
  const r = rng(info.seed ^ 0x9e37);
  // gentle deep swirls
  ctx.strokeStyle = alpha(P.waterDeep, 0.55);
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (let i = 0; i < 2; i++) {
    const x = 18 + r() * 60;
    const y = 18 + r() * 64;
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + 6, y - 3, x + 12, y);
  }
  ctx.stroke();
  ctx.strokeStyle = alpha(P.waterLight, 0.5);
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  const x = 20 + r() * 56;
  const y = 20 + r() * 60;
  ctx.moveTo(x, y);
  ctx.quadraticCurveTo(x + 5, y - 2.5, x + 10, y);
  ctx.stroke();
}

/** Sandy beach + shallows + foam on a sea/reef tile, facing land neighbours. */
function coasts(ctx: Ctx, P: BiomePal, info: TerrainTileInfo): void {
  const wx = info.x * 100;
  const wy = info.y * 100;
  const kind = (d: Dir) => {
    const t = nb(info, d);
    if (isGreenLand(t)) return 'sand' as const;
    if (t === 'shoal') return 'shoal' as const;
    return null;
  };
  const sides = DIRS.map((d) => [d, kind(d)] as const).filter(([, k]) => k !== null);
  const diag: ['nw' | 'ne' | 'se' | 'sw', number, number, Dir, Dir][] = [
    ['nw', 0, 0, 'n', 'w'],
    ['ne', 100, 0, 'n', 'e'],
    ['se', 100, 100, 's', 'e'],
    ['sw', 0, 100, 's', 'w'],
  ];
  const corners = diag.filter(([d, , , a, b]) => {
    const t = nb(info, d);
    return (isGreenLand(t) || t === 'shoal') && !kind(a) && !kind(b);
  });
  if (!sides.length && !corners.length) return;

  // band path for one side at depth d (positive = into this tile)
  const band = (side: Dir, depth: number) => {
    ctx.beginPath();
    const N = 10;
    if (side === 'n' || side === 's') {
      const edge = side === 'n' ? 0 : 100;
      const sg = side === 'n' ? 1 : -1;
      ctx.moveTo(0, edge);
      for (let i = 0; i <= N; i++) {
        const x = (100 * i) / N;
        ctx.lineTo(x, edge + sg * (depth + wob(wx + x, side === 'n' ? 0 : 1)));
      }
      ctx.lineTo(100, edge);
    } else {
      const edge = side === 'w' ? 0 : 100;
      const sg = side === 'w' ? 1 : -1;
      ctx.moveTo(edge, 0);
      for (let i = 0; i <= N; i++) {
        const y = (100 * i) / N;
        ctx.lineTo(edge + sg * (depth + wob(wy + y, side === 'w' ? 2 : 3)), y);
      }
      ctx.lineTo(edge, 100);
    }
    ctx.closePath();
  };
  const cornerArc = (cx: number, cy: number, rad: number) => {
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, rad, 0, TAU);
    ctx.closePath();
  };
  const foamLine = (side: Dir, depth: number) => {
    ctx.beginPath();
    const N = 10;
    for (let i = 0; i <= N; i++) {
      const t = (100 * i) / N;
      let x: number;
      let y: number;
      if (side === 'n') [x, y] = [t, depth + wob(wx + t, 0)];
      else if (side === 's') [x, y] = [t, 100 - depth - wob(wx + t, 1)];
      else if (side === 'w') [x, y] = [depth + wob(wy + t, 2), t];
      else [x, y] = [100 - depth - wob(wy + t, 3), t];
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
  };

  // shallows (wide)
  ctx.fillStyle = alpha(P.waterLight, 0.6);
  for (const [s] of sides) {
    band(s, 22);
    ctx.fill();
  }
  for (const [, cx, cy] of corners) {
    cornerArc(cx, cy, 22);
    ctx.fill();
  }
  // sand
  for (const [s, k] of sides) {
    if (k !== 'sand') continue;
    band(s, 11);
    ctx.fillStyle = P.sand;
    ctx.fill();
  }
  for (const [d, cx, cy] of corners) {
    if (!isGreenLand(nb(info, d))) continue;
    cornerArc(cx, cy, 11);
    ctx.fillStyle = P.sand;
    ctx.fill();
  }
  // wet-sand line + foam
  ctx.lineCap = 'round';
  for (const [s, k] of sides) {
    const d = k === 'sand' ? 11 : 1;
    if (k === 'sand') {
      foamLine(s, d - 1.5);
      ctx.strokeStyle = alpha(P.sandDark, 0.9);
      ctx.lineWidth = 2.2;
      ctx.stroke();
    }
    foamLine(s, d + 1);
    ctx.strokeStyle = alpha(P.foam, 0.85);
    ctx.lineWidth = 2.2;
    ctx.stroke();
    foamLine(s, d + 8);
    ctx.strokeStyle = alpha(P.foam, 0.3);
    ctx.lineWidth = 1.4;
    ctx.stroke();
  }
  for (const [d, cx, cy] of corners) {
    const rad = isGreenLand(nb(info, d)) ? 12 : 2;
    ctx.beginPath();
    ctx.arc(cx, cy, rad, 0, TAU);
    ctx.strokeStyle = alpha(P.foam, 0.8);
    ctx.lineWidth = 2;
    ctx.stroke();
  }
}

function channel(ctx: Ctx, conn: Record<Dir, boolean>, width: number): void {
  const h = width / 2;
  ctx.beginPath();
  if (conn.n) ctx.rect(50 - h, -1, width, 51);
  if (conn.s) ctx.rect(50 - h, 50, width, 51);
  if (conn.w) ctx.rect(-1, 50 - h, 51, width);
  if (conn.e) ctx.rect(50, 50 - h, 51, width);
  ctx.moveTo(50 + h, 50);
  ctx.arc(50, 50, h, 0, TAU);
}

function riverTile(ctx: Ctx, P: BiomePal, info: TerrainTileInfo): void {
  grassBase(ctx, P, info, false);
  if (DIRS.some((d) => isSeaLike(nb(info, d)))) {
    // estuary: sandy banks where the river meets the sea
    ctx.fillStyle = P.sand;
    ctx.fillRect(0, 0, 100, 100);
  }
  const conn = {} as Record<Dir, boolean>;
  for (const d of DIRS) conn[d] = isWaterLike(nb(info, d)) || nb(info, d) === 'shoal';
  if (!DIRS.some((d) => conn[d])) {
    conn.n = true;
    conn.s = true;
  }
  channel(ctx, conn, 54);
  ctx.fillStyle = P.bank;
  ctx.fill();
  channel(ctx, conn, 44);
  ctx.fillStyle = P.water;
  ctx.fill();
  channel(ctx, conn, 16);
  ctx.fillStyle = alpha(P.waterLight, 0.45);
  ctx.fill();
  // reeds on the bank
  const r = rng(info.seed ^ 0x51);
  if (info.biome !== 'snow' && info.biome !== 'ash') {
    ctx.strokeStyle = P.tuft;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let i = 0; i < 2; i++) {
      const x = r() < 0.5 ? 18 + r() * 6 : 76 + r() * 6;
      const y = 15 + r() * 70;
      ctx.moveTo(x, y);
      ctx.lineTo(x - 1.5, y - 6);
      ctx.moveTo(x + 2, y);
      ctx.lineTo(x + 3, y - 5);
    }
    ctx.stroke();
  }
}

function roadArms(ctx: Ctx, conn: Record<Dir, boolean>, width: number): void {
  const h = width / 2;
  ctx.beginPath();
  ctx.rect(50 - h, 50 - h, width, width);
  if (conn.n) ctx.rect(50 - h, -1, width, 51);
  if (conn.s) ctx.rect(50 - h, 50, width, 51);
  if (conn.w) ctx.rect(-1, 50 - h, 51, width);
  if (conn.e) ctx.rect(50, 50 - h, 51, width);
}

function roadConn(info: TerrainTileInfo): Record<Dir, boolean> {
  const conn = {} as Record<Dir, boolean>;
  for (const d of DIRS) {
    const t = nb(info, d);
    conn[d] = t === 'road' || t === 'bridge';
  }
  const count = DIRS.filter((d) => conn[d]).length;
  if (count === 0) {
    conn.e = true;
    conn.w = true;
  } else if (count === 1) {
    if (conn.n || conn.s) conn.n = conn.s = true;
    else conn.e = conn.w = true;
  }
  return conn;
}

function roadDashes(ctx: Ctx, P: BiomePal, conn: Record<Dir, boolean>, straightH: boolean, straightV: boolean): void {
  ctx.strokeStyle = P.roadLine;
  ctx.lineWidth = 2.2;
  ctx.lineCap = 'butt';
  ctx.beginPath();
  const segs = [
    [4, 16],
    [29, 41],
    [54, 66],
    [79, 91],
  ];
  const skipCentre = !(straightH || straightV);
  for (const [a, b] of segs) {
    const centre = a > 30 && b < 70;
    if (skipCentre && centre) continue;
    if ((straightH || (!straightV && (conn.w || conn.e))) && ((a < 50 && conn.w) || (a > 50 && conn.e) || (straightH && centre))) {
      ctx.moveTo(a, 50);
      ctx.lineTo(b, 50);
    }
    if ((straightV || (!straightH && (conn.n || conn.s))) && ((a < 50 && conn.n) || (a > 50 && conn.s) || (straightV && centre))) {
      ctx.moveTo(50, a);
      ctx.lineTo(50, b);
    }
  }
  ctx.stroke();
}

function roadTile(ctx: Ctx, P: BiomePal, info: TerrainTileInfo): void {
  grassBase(ctx, P, info, true);
  const conn = roadConn(info);
  roadArms(ctx, conn, 38);
  ctx.fillStyle = P.roadEdge;
  ctx.fill();
  roadArms(ctx, conn, 33);
  ctx.fillStyle = P.road;
  ctx.fill();
  // subtle asphalt speckle
  const r = rng(info.seed ^ 0x77);
  ctx.fillStyle = alpha(darken(P.road, 0.25), 0.5);
  for (let i = 0; i < 5; i++) {
    const x = 36 + r() * 28;
    const y = 36 + r() * 28;
    circle(ctx, x, y, 0.8);
    ctx.fill();
  }
  const straightH = conn.e && conn.w && !conn.n && !conn.s;
  const straightV = conn.n && conn.s && !conn.e && !conn.w;
  roadDashes(ctx, P, conn, straightH, straightV);
}

function bridgeTile(ctx: Ctx, P: BiomePal, info: TerrainTileInfo): void {
  const landish = (t: TerrainId) => !isWaterLike(t) || t === 'bridge';
  const hScore = (landish(nb(info, 'w')) ? 1 : 0) + (landish(nb(info, 'e')) ? 1 : 0) + (nb(info, 'w') === 'bridge' || nb(info, 'e') === 'bridge' ? 2 : 0) + (nb(info, 'w') === 'road' || nb(info, 'e') === 'road' ? 1 : 0);
  const vScore = (landish(nb(info, 'n')) ? 1 : 0) + (landish(nb(info, 's')) ? 1 : 0) + (nb(info, 'n') === 'bridge' || nb(info, 's') === 'bridge' ? 2 : 0) + (nb(info, 'n') === 'road' || nb(info, 's') === 'road' ? 1 : 0);
  const horizontal = hScore >= vScore;
  const overSea = DIRS.some((d) => isSeaLike(nb(info, d)));
  if (overSea) {
    seaBase(ctx, P, info);
    coasts(ctx, P, info);
  } else {
    grassBase(ctx, P, info, false);
    const conn = { n: !horizontal, s: !horizontal, e: horizontal ? false : false, w: false } as Record<Dir, boolean>;
    if (horizontal) {
      conn.n = conn.s = true;
    } else {
      conn.e = conn.w = true;
      conn.n = conn.s = false;
    }
    for (const d of DIRS) if (nb(info, d) === 'river') conn[d] = true;
    channel(ctx, conn, 54);
    ctx.fillStyle = P.bank;
    ctx.fill();
    channel(ctx, conn, 44);
    ctx.fillStyle = P.water;
    ctx.fill();
  }
  ctx.save();
  if (!horizontal) {
    ctx.translate(100, 0);
    ctx.rotate(Math.PI / 2);
  }
  // shadow on the water
  ctx.fillStyle = 'rgba(0,20,40,0.28)';
  ctx.fillRect(0, 70, 100, 6);
  // deck
  ctx.fillStyle = P.roadEdge;
  ctx.fillRect(0, 30, 100, 40);
  ctx.fillStyle = vgrad(ctx, 32, 68, [
    [0, lighten(P.road, 0.12)],
    [1, darken(P.road, 0.1)],
  ]);
  ctx.fillRect(0, 33, 100, 34);
  ctx.strokeStyle = P.roadLine;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  for (const [a, b] of [
    [4, 16],
    [29, 41],
    [54, 66],
    [79, 91],
  ]) {
    ctx.moveTo(a, 50);
    ctx.lineTo(b, 50);
  }
  ctx.stroke();
  // railings
  for (const y of [30, 70]) {
    ctx.fillStyle = darken(P.roadEdge, 0.35);
    ctx.fillRect(0, y - 2, 100, 4);
    ctx.fillStyle = lighten(P.roadEdge, 0.35);
    ctx.fillRect(0, y - 2, 100, 1.4);
    ctx.fillStyle = darken(P.roadEdge, 0.5);
    for (let x = 6.25; x < 100; x += 12.5) ctx.fillRect(x - 1.2, y - 3, 2.4, 6);
  }
  ctx.restore();
}

function shoalTile(ctx: Ctx, P: BiomePal, info: TerrainTileInfo): void {
  ctx.fillStyle = P.sand;
  ctx.fillRect(0, 0, 100, 100);
  const wx = info.x * 100;
  const wy = info.y * 100;
  // grass fringe toward green land
  ctx.fillStyle = P.grass;
  for (const d of DIRS) {
    if (!isGreenLand(nb(info, d))) continue;
    ctx.beginPath();
    const N = 10;
    if (d === 'n' || d === 's') {
      const edge = d === 'n' ? 0 : 100;
      const sg = d === 'n' ? 1 : -1;
      ctx.moveTo(0, edge);
      for (let i = 0; i <= N; i++) ctx.lineTo((100 * i) / N, edge + sg * (12 + wob(wx + (100 * i) / N, 4)));
      ctx.lineTo(100, edge);
    } else {
      const edge = d === 'w' ? 0 : 100;
      const sg = d === 'w' ? 1 : -1;
      ctx.moveTo(edge, 0);
      for (let i = 0; i <= N; i++) ctx.lineTo(edge + sg * (12 + wob(wy + (100 * i) / N, 5)), (100 * i) / N);
      ctx.lineTo(edge, 100);
    }
    ctx.closePath();
    ctx.fill();
  }
  // rounded grass corners where only the diagonal neighbour is green
  for (const [d, cx, cy, a, b] of [
    ['nw', 0, 0, 'n', 'w'],
    ['ne', 100, 0, 'n', 'e'],
    ['se', 100, 100, 's', 'e'],
    ['sw', 0, 100, 's', 'w'],
  ] as const) {
    if (isGreenLand(nb(info, d)) && !isGreenLand(nb(info, a)) && !isGreenLand(nb(info, b))) {
      circle(ctx, cx, cy, 12);
      ctx.fill();
    }
  }
  // inner corners: soften the notch where two grass fringes meet
  for (const [cx, cy, a, b] of [
    [0, 0, 'n', 'w'],
    [100, 0, 'n', 'e'],
    [100, 100, 's', 'e'],
    [0, 100, 's', 'w'],
  ] as const) {
    if (isGreenLand(nb(info, a)) && isGreenLand(nb(info, b))) {
      ctx.fillRect(cx === 0 ? 0 : 82, cy === 0 ? 0 : 82, 18, 18);
      circle(ctx, cx === 0 ? 18 : 82, cy === 0 ? 18 : 82, 7);
      ctx.fill();
    }
  }
  // wet sand toward the sea
  for (const d of DIRS) {
    if (!isWaterLike(nb(info, d))) continue;
    const g =
      d === 'n'
        ? ctx.createLinearGradient(0, 0, 0, 30)
        : d === 's'
          ? ctx.createLinearGradient(0, 100, 0, 70)
          : d === 'w'
            ? ctx.createLinearGradient(0, 0, 30, 0)
            : ctx.createLinearGradient(100, 0, 70, 0);
    g.addColorStop(0, alpha(P.sandDark, 0.9));
    g.addColorStop(1, alpha(P.sandDark, 0));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 100, 100);
  }
  // ripples & shells
  const r = rng(info.seed ^ 0x3c);
  ctx.strokeStyle = alpha(P.sandDark, 0.8);
  ctx.lineWidth = 1.3;
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (let i = 0; i < 3; i++) {
    const x = 18 + r() * 56;
    const y = 20 + r() * 60;
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + 6, y - 2.5, x + 12, y);
  }
  ctx.stroke();
  if (r() < 0.5) {
    ctx.fillStyle = '#fff5e6';
    circle(ctx, 20 + r() * 60, 20 + r() * 60, 1.4);
    ctx.fill();
  }
}

function reefRocks(ctx: Ctx, P: BiomePal, info: TerrainTileInfo): void {
  const r = rng(info.seed ^ 0xbeef);
  const n = 3 + Math.floor(r() * 2);
  for (let i = 0; i < n; i++) {
    const cx = 18 + r() * 64;
    const cy = 20 + r() * 62;
    const s = 5 + r() * 5;
    // foam ring
    ellipse(ctx, cx, cy + s * 0.35, s * 1.5, s * 0.7);
    ctx.fillStyle = alpha(P.foam, 0.55);
    ctx.fill();
    poly(ctx, [cx - s, cy + s * 0.4, cx - s * 0.6, cy - s * 0.5, cx - s * 0.1, cy - s * 0.9, cx + s * 0.6, cy - s * 0.4, cx + s, cy + s * 0.4]);
    ctx.fillStyle = vgrad(ctx, cy - s, cy + s * 0.4, [
      [0, P.rockLight],
      [1, P.rockDark],
    ]);
    ctx.fill();
    ctx.strokeStyle = alpha(P.ink, 0.7);
    ctx.lineWidth = 1.3;
    ctx.stroke();
  }
}

function forestFloor(ctx: Ctx, P: BiomePal, info: TerrainTileInfo): void {
  grassBase(ctx, P, info, false);
  const inset = (d: Dir) => (nb(info, d) === 'forest' ? -2 : 9);
  const t = inset('n');
  const rr = inset('e');
  const b = inset('s');
  const l = inset('w');
  ctx.beginPath();
  const x0 = l;
  const y0 = t;
  const x1 = 100 - rr;
  const y1 = 100 - b;
  const rad = (a: number, c: number) => (a > 0 && c > 0 ? 14 : 0);
  const rTL = rad(t, l);
  const rTR = rad(t, rr);
  const rBR = rad(b, rr);
  const rBL = rad(b, l);
  ctx.moveTo(x0 + rTL, y0);
  ctx.lineTo(x1 - rTR, y0);
  if (rTR) ctx.arcTo(x1, y0, x1, y0 + rTR, rTR);
  ctx.lineTo(x1, y1 - rBR);
  if (rBR) ctx.arcTo(x1, y1, x1 - rBR, y1, rBR);
  ctx.lineTo(x0 + rBL, y1);
  if (rBL) ctx.arcTo(x0, y1, x0, y1 - rBL, rBL);
  ctx.lineTo(x0, y0 + rTL);
  if (rTL) ctx.arcTo(x0, y0, x0 + rTL, y0, rTL);
  ctx.closePath();
  ctx.fillStyle = alpha(P.forestFloor, 0.6);
  ctx.fill();
  // leaf litter
  const r = rng(info.seed ^ 0x1f);
  ctx.fillStyle = alpha(P.leafDark, 0.35);
  for (let i = 0; i < 4; i++) {
    ellipse(ctx, 15 + r() * 70, 15 + r() * 70, 5 + r() * 4, 2.5, r() * 3);
    ctx.fill();
  }
}

function mountainGround(ctx: Ctx, P: BiomePal, info: TerrainTileInfo): void {
  grassBase(ctx, P, info, true);
  ellipse(ctx, 50, 84, 44, 13);
  ctx.fillStyle = alpha(P.rockDark, 0.45);
  ctx.fill();
}

// ---------------------------------------------------------------- public: ground

export function drawTerrainTile(ctx: Ctx, info: TerrainTileInfo, size: number): void {
  const P = BIOMES[info.biome];
  normalised(ctx, size, () => {
    ctx.beginPath();
    ctx.rect(0, 0, 100, 100);
    ctx.clip();
    if (info.hasBuilding) {
      grassBase(ctx, P, info, false);
      if (isSeaLike(info.terrain) || info.terrain === 'shoal') {
        // dock on the shore: sand under the property
        ctx.fillStyle = P.sand;
        ctx.fillRect(0, 0, 100, 100);
      }
      return;
    }
    switch (info.terrain) {
      case 'plains':
        grassBase(ctx, P, info, true);
        return;
      case 'forest':
        forestFloor(ctx, P, info);
        return;
      case 'mountain':
        mountainGround(ctx, P, info);
        return;
      case 'road':
        roadTile(ctx, P, info);
        return;
      case 'bridge':
        bridgeTile(ctx, P, info);
        return;
      case 'river':
        if (DIRS.filter((d) => isSeaLike(nb(info, d))).length >= 2) {
          // a river tile sticking into the sea is just its mouth: draw open water
          seaBase(ctx, P, info);
          coasts(ctx, P, info);
        } else riverTile(ctx, P, info);
        return;
      case 'sea':
        seaBase(ctx, P, info);
        coasts(ctx, P, info);
        return;
      case 'reef':
        seaBase(ctx, P, info);
        coasts(ctx, P, info);
        reefRocks(ctx, P, info);
        return;
      case 'shoal':
        shoalTile(ctx, P, info);
        return;
    }
  });
}

// ---------------------------------------------------------------- decor: trees

function roundTree(ctx: Ctx, P: BiomePal, x: number, y: number, s: number, lush: boolean): void {
  const ink = P.ink;
  // trunk
  ctx.fillStyle = P.trunk;
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.rect(x - 2.2 * s, y - 9 * s, 4.4 * s, 9 * s);
  ctx.fill();
  ctx.stroke();
  const R = (lush ? 15 : 13) * s;
  const blobs: [number, number, number][] = [
    [x - R * 0.55, y - 13 * s, R * 0.72],
    [x + R * 0.55, y - 14 * s, R * 0.7],
    [x, y - 22 * s, R * 0.85],
  ];
  // outline pass
  ctx.fillStyle = ink;
  for (const [bx, by, br] of blobs) {
    circle(ctx, bx, by, br + 1.6);
    ctx.fill();
  }
  for (const [bx, by, br] of blobs) {
    circle(ctx, bx, by, br);
    ctx.fillStyle = vgrad(ctx, by - br, by + br, [
      [0, P.leafLight],
      [0.55, P.leaf],
      [1, P.leafDark],
    ]);
    ctx.fill();
  }
  // highlight
  ellipse(ctx, x - R * 0.3, y - 27 * s, R * 0.35, R * 0.22, -0.4);
  ctx.fillStyle = alpha(lighten(P.leafLight, 0.35), 0.7);
  ctx.fill();
}

function pineTree(ctx: Ctx, P: BiomePal, x: number, y: number, s: number, snowy: boolean): void {
  const ink = P.ink;
  ctx.fillStyle = P.trunk;
  ctx.fillRect(x - 2 * s, y - 6 * s, 4 * s, 6 * s);
  const tiers = [
    [y - 4 * s, 13 * s, 13 * s],
    [y - 13 * s, 10.5 * s, 12 * s],
    [y - 21 * s, 8 * s, 11 * s],
  ];
  for (const [ty, hw, h] of tiers) {
    poly(ctx, [x - hw, ty, x, ty - h, x + hw, ty]);
    ctx.fillStyle = vgrad(ctx, ty - h, ty, [
      [0, P.leafLight],
      [1, P.leafDark],
    ]);
    ctx.fill();
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    if (snowy) {
      poly(ctx, [x - hw * 0.55, ty - h * 0.45, x, ty - h, x + hw * 0.4, ty - h * 0.5, x + hw * 0.1, ty - h * 0.38]);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
    }
  }
}

function palmTree(ctx: Ctx, P: BiomePal, x: number, y: number, s: number, flip: boolean): void {
  const ink = P.ink;
  const d = flip ? -1 : 1;
  const tx = x + d * 6 * s;
  const ty = y - 26 * s;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.quadraticCurveTo(x - d * 2 * s, y - 14 * s, tx, ty);
  ctx.strokeStyle = ink;
  ctx.lineWidth = 5.4 * s;
  ctx.stroke();
  ctx.strokeStyle = P.trunk;
  ctx.lineWidth = 3.4 * s;
  ctx.stroke();
  for (const [a, l] of [
    [-2.7, 14],
    [-2.0, 12],
    [-0.5, 14],
    [-1.2, 12],
    [0.4, 11],
    [-3.4, 10],
  ]) {
    const ex = tx + Math.cos(a) * l * s;
    const ey = ty + Math.sin(a) * l * s + 4 * s;
    ctx.beginPath();
    ctx.moveTo(tx, ty);
    ctx.quadraticCurveTo((tx + ex) / 2, ty + Math.sin(a) * l * s * 0.5 - 4 * s, ex, ey);
    ctx.strokeStyle = ink;
    ctx.lineWidth = 5 * s;
    ctx.stroke();
    ctx.strokeStyle = P.leaf;
    ctx.lineWidth = 3.2 * s;
    ctx.stroke();
  }
  circle(ctx, tx, ty + 1.5 * s, 2 * s);
  ctx.fillStyle = '#7a5a2a';
  ctx.fill();
}

function deadTree(ctx: Ctx, P: BiomePal, x: number, y: number, s: number, r: () => number): void {
  const ink = P.ink;
  const branch = (bx: number, by: number, a: number, l: number, w: number, depth: number) => {
    const ex = bx + Math.cos(a) * l;
    const ey = by + Math.sin(a) * l;
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.lineTo(ex, ey);
    ctx.strokeStyle = ink;
    ctx.lineWidth = w + 1.6;
    ctx.stroke();
    ctx.strokeStyle = P.trunk;
    ctx.lineWidth = w;
    ctx.stroke();
    if (depth > 0) {
      branch(ex, ey, a - 0.5 - r() * 0.3, l * 0.62, w * 0.6, depth - 1);
      branch(ex, ey, a + 0.45 + r() * 0.3, l * 0.58, w * 0.6, depth - 1);
    }
  };
  branch(x, y, -Math.PI / 2 + (r() - 0.5) * 0.3, 14 * s, 3.6 * s, 2);
  if (r() < 0.5) {
    circle(ctx, x + 3 * s, y - 8 * s, 1.1);
    ctx.fillStyle = 'rgba(255,138,58,0.9)';
    ctx.fill();
  }
}

function treePositions(info: TerrainTileInfo): [number, number, number][] {
  const r = rng(info.seed ^ 0xf00d);
  const inset = (d: Dir) => nb(info, d) !== 'forest';
  const base: [number, number][] = [
    [26, 34],
    [66, 30],
    [46, 54],
    [80, 56],
    [22, 76],
    [62, 80],
  ];
  const n = 5 + (r() < 0.5 ? 1 : 0);
  const out: [number, number, number][] = [];
  for (let i = 0; i < n; i++) {
    let [x, y] = base[i];
    x += (r() - 0.5) * 10;
    y += (r() - 0.5) * 8;
    if (inset('w')) x = Math.max(x, 22);
    if (inset('e')) x = Math.min(x, 78);
    if (inset('s')) y = Math.min(y, 86);
    if (inset('n')) y = Math.max(y, 34);
    out.push([x, y, 0.95 + r() * 0.25]);
  }
  out.sort((a, b) => a[1] - b[1]);
  return out;
}

function forestDecor(ctx: Ctx, P: BiomePal, info: TerrainTileInfo): void {
  const r = rng(info.seed ^ 0xabc);
  const trees = treePositions(info);
  for (let i = 0; i < trees.length; i++) {
    const [x, y, s] = trees[i];
    softShadowCheap(ctx, x + 2, y, 9 * s, 3 * s);
    switch (P.tree) {
      case 'round':
        roundTree(ctx, P, x, y, s, false);
        break;
      case 'jungle':
        if (i === 1) palmTree(ctx, P, x, y, s * 1.05, r() < 0.5);
        else roundTree(ctx, P, x, y, s * 1.08, true);
        break;
      case 'pine':
        pineTree(ctx, P, x, y, s, info.biome === 'snow');
        break;
      case 'palm':
        if (i % 2 === 0) palmTree(ctx, P, x, y, s, r() < 0.5);
        else {
          // desert scrub bush
          ellipse(ctx, x, y - 4 * s, 8 * s, 5 * s);
          ctx.fillStyle = mix(P.leaf, '#8a8a3a', 0.4);
          ctx.fill();
          ctx.strokeStyle = P.ink;
          ctx.lineWidth = 1.3;
          ctx.stroke();
        }
        break;
      case 'dead':
        deadTree(ctx, P, x, y, s, r);
        break;
    }
  }
}

function softShadowCheap(ctx: Ctx, x: number, y: number, rx: number, ry: number): void {
  ellipse(ctx, x, y, rx, ry);
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.fill();
}

// ---------------------------------------------------------------- decor: mountains

function peak(ctx: Ctx, P: BiomePal, cx: number, base: number, hw: number, top: number, r: () => number): void {
  const ink = P.ink;
  const ax = cx + (r() - 0.5) * 6;
  const shoulderL = [cx - hw * 0.55, base - (base - top) * 0.45];
  const shoulderR = [cx + hw * 0.6, base - (base - top) * 0.4];
  // whole silhouette
  poly(ctx, [cx - hw, base, shoulderL[0], shoulderL[1], ax, top, shoulderR[0], shoulderR[1], cx + hw, base]);
  ctx.fillStyle = P.rock;
  ctx.fill();
  // lit left face
  poly(ctx, [cx - hw, base, shoulderL[0], shoulderL[1], ax, top, ax + hw * 0.08, base]);
  ctx.fillStyle = vgrad(ctx, top, base, [
    [0, lighten(P.rockLight, 0.15)],
    [1, P.rock],
  ]);
  ctx.fill();
  // shaded right face
  poly(ctx, [ax, top, shoulderR[0], shoulderR[1], cx + hw, base, ax + hw * 0.08, base]);
  ctx.fillStyle = vgrad(ctx, top, base, [
    [0, P.rock],
    [1, P.rockDark],
  ]);
  ctx.fill();
  // ridges
  ctx.strokeStyle = alpha(P.rockDark, 0.8);
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(ax - hw * 0.15, top + (base - top) * 0.35);
  ctx.lineTo(ax - hw * 0.35, top + (base - top) * 0.6);
  ctx.moveTo(ax + hw * 0.3, top + (base - top) * 0.45);
  ctx.lineTo(ax + hw * 0.42, top + (base - top) * 0.75);
  ctx.stroke();
  if (P.cap) {
    const ch = (base - top) * 0.3;
    poly(ctx, [
      ax - hw * 0.28, top + ch, ax - hw * 0.14, top + ch * 0.75, ax - hw * 0.05, top + ch * 1.05, ax + hw * 0.08, top + ch * 0.7,
      ax + hw * 0.24, top + ch * 0.95, ax, top,
    ]);
    ctx.fillStyle = P.cap;
    ctx.fill();
    ctx.strokeStyle = alpha(P.rockDark, 0.6);
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  poly(ctx, [cx - hw, base, shoulderL[0], shoulderL[1], ax, top, shoulderR[0], shoulderR[1], cx + hw, base]);
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2.2;
  ctx.stroke();
}

function mesa(ctx: Ctx, P: BiomePal, cx: number, base: number, hw: number, top: number): void {
  const ink = P.ink;
  const tw = hw * 0.62;
  poly(ctx, [cx - hw, base, cx - tw, top, cx + tw, top, cx + hw, base]);
  ctx.fillStyle = vgrad(ctx, top, base, [
    [0, P.rockLight],
    [1, P.rockDark],
  ]);
  ctx.fill();
  // strata
  ctx.save();
  poly(ctx, [cx - hw, base, cx - tw, top, cx + tw, top, cx + hw, base]);
  ctx.clip();
  for (let i = 1; i < 4; i++) {
    const y = top + ((base - top) * i) / 4;
    ctx.fillStyle = i % 2 ? alpha(P.rockDark, 0.35) : alpha('#ffffff', 0.15);
    ctx.fillRect(cx - hw, y - 2.5, hw * 2, 5);
  }
  // shaded right side
  poly(ctx, [cx + tw * 0.35, top, cx + tw, top, cx + hw, base, cx + hw * 0.45, base]);
  ctx.fillStyle = alpha(P.rockDark, 0.45);
  ctx.fill();
  ctx.restore();
  // top plane
  ellipse(ctx, cx, top, tw, 3);
  ctx.fillStyle = lighten(P.rockLight, 0.15);
  ctx.fill();
  poly(ctx, [cx - hw, base, cx - tw, top, cx + tw, top, cx + hw, base]);
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2.2;
  ctx.stroke();
}

function mountainDecor(ctx: Ctx, P: BiomePal, info: TerrainTileInfo): void {
  const r = rng(info.seed ^ 0x6d);
  const twin = r() < 0.4;
  if (P.peak === 'mesa') {
    if (twin) {
      mesa(ctx, P, 30, 72, 20 + r() * 4, 16 + r() * 10);
      mesa(ctx, P, 62, 94, 32 + r() * 4, 2 + r() * 10);
    } else {
      const side = r() < 0.5 ? -1 : 1;
      mesa(ctx, P, 50 - side * 5, 92, 36 + r() * 8, -8 + r() * 12);
      mesa(ctx, P, 50 + side * 30, 96, 14, 58 + r() * 8);
    }
    return;
  }
  if (twin) {
    peak(ctx, P, 30, 76, 26, 0 + r() * 8, r);
    peak(ctx, P, 62, 94, 36, -16 + r() * 6, r);
  } else {
    const side = r() < 0.5 ? -1 : 1;
    peak(ctx, P, 50 - side * 4, 92, 42, -26 + r() * 8, r);
    peak(ctx, P, 50 + side * 26, 96, 20, 44 + r() * 8, r);
  }
  if (P.peak === 'crag') {
    // glowing ember fissure
    ctx.strokeStyle = 'rgba(255,120,40,0.85)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(52, 30);
    ctx.lineTo(48, 46);
    ctx.lineTo(53, 58);
    ctx.lineTo(50, 74);
    ctx.stroke();
  }
  if (P.peak === 'cone') {
    // tropical green slopes
    ctx.save();
    poly(ctx, [6, 92, 30, 60, 70, 60, 94, 92]);
    ctx.clip();
    ctx.fillStyle = alpha(P.grassDark, 0.55);
    ctx.fillRect(0, 60, 100, 40);
    ctx.restore();
  }
}

export function drawTerrainDecor(ctx: Ctx, info: TerrainTileInfo, size: number): void {
  if (info.hasBuilding) return;
  if (info.terrain !== 'forest' && info.terrain !== 'mountain') return;
  const P = BIOMES[info.biome];
  normalised(ctx, size, () => {
    if (info.terrain === 'forest') forestDecor(ctx, P, info);
    else mountainDecor(ctx, P, info);
  });
}

// ---------------------------------------------------------------- per-frame water shimmer

/**
 * Cheap animated overlay for water tiles (sea / reef / river / shoal). At most two strokes:
 * drifting glints, and a breathing foam line on coasts.
 */
export function drawWaterAnim(ctx: Ctx, info: TerrainTileInfo, size: number, time: number): void {
  const t = info.terrain;
  if (info.hasBuilding) return;
  if (t !== 'sea' && t !== 'reef' && t !== 'river' && t !== 'shoal') return;
  const k = size / 100;
  const seed = info.seed;
  ctx.lineCap = 'round';
  if (t === 'river') {
    // flow glints moving along the channel
    const vertical = isWaterLike(nb(info, 'n')) || isWaterLike(nb(info, 's'));
    const q = (time * 0.35 + (seed % 97) / 97) % 1;
    const a = 0.35 + 0.25 * Math.sin(time * 3 + seed);
    ctx.strokeStyle = `rgba(255,255,255,${a.toFixed(3)})`;
    ctx.lineWidth = 1.6 * k;
    ctx.beginPath();
    for (let i = 0; i < 2; i++) {
      const along = ((q + i * 0.5) % 1) * 100;
      const off = i ? 8 : -7;
      if (vertical) {
        ctx.moveTo((50 + off) * k, along * k);
        ctx.lineTo((50 + off) * k, (along + 7) * k);
      } else {
        ctx.moveTo(along * k, (50 + off) * k);
        ctx.lineTo((along + 7) * k, (50 + off) * k);
      }
    }
    ctx.stroke();
    return;
  }
  if (t === 'sea' || t === 'reef') {
    const a = 0.22 + 0.22 * Math.sin(time * 1.8 + (seed % 31));
    ctx.strokeStyle = `rgba(255,255,255,${Math.max(0, a).toFixed(3)})`;
    ctx.lineWidth = 1.5 * k;
    ctx.beginPath();
    const gx = 22 + (seed % 50) + Math.sin(time * 0.6 + seed) * 5;
    const gy = 24 + ((seed >> 5) % 50);
    ctx.moveTo(gx * k, gy * k);
    ctx.lineTo((gx + 6) * k, gy * k);
    const gx2 = 20 + ((seed >> 9) % 55) + Math.sin(time * 0.5 + seed * 0.3) * 4;
    const gy2 = 22 + ((seed >> 13) % 55);
    ctx.moveTo(gx2 * k, gy2 * k);
    ctx.lineTo((gx2 + 4) * k, gy2 * k);
    ctx.stroke();
  }
  // coast foam breathing
  const wx = info.x * 100;
  const wy = info.y * 100;
  const sides: Dir[] = [];
  for (const d of DIRS) {
    const n = nb(info, d);
    if (t === 'shoal' ? isSeaLike(n) : isGreenLand(n) || n === 'shoal') sides.push(d);
  }
  if (!sides.length) return;
  const breathe = Math.sin(time * 1.6 + (seed % 13) * 0.2);
  const fa = 0.35 + 0.3 * breathe;
  ctx.strokeStyle = `rgba(255,255,255,${Math.max(0.05, fa).toFixed(3)})`;
  ctx.lineWidth = 1.8 * k;
  ctx.beginPath();
  for (const d of sides) {
    const sandy = t !== 'shoal' && isGreenLand(nb(info, d));
    const depth = t === 'shoal' ? 96 + breathe * 1.5 : (sandy ? 15 : 5) + breathe * 2;
    const N = 5;
    for (let i = 0; i <= N; i++) {
      const s = (100 * i) / N;
      let x: number;
      let y: number;
      if (t === 'shoal') {
        // foam on the sea side of a shoal, just inside its edge
        if (d === 'n') [x, y] = [s, 100 - depth];
        else if (d === 's') [x, y] = [s, depth];
        else if (d === 'w') [x, y] = [100 - depth, s];
        else [x, y] = [depth, s];
      } else if (d === 'n') [x, y] = [s, depth + wob(wx + s, 0)];
      else if (d === 's') [x, y] = [s, 100 - depth - wob(wx + s, 1)];
      else if (d === 'w') [x, y] = [depth + wob(wy + s, 2), s];
      else [x, y] = [100 - depth - wob(wy + s, 3), s];
      if (i === 0) ctx.moveTo(x * k, y * k);
      else ctx.lineTo(x * k, y * k);
    }
  }
  ctx.stroke();
}
