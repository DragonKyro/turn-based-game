// Dev-only sprite sheets for the map art. Not part of the production build.
// URL params: ?section=units|commanders|buildings|terrain&tile=48&biome=temperate
import { drawBuilding, drawCommanderMapUnit, drawEmblem, drawMapUnit, drawTerrainDecor, drawTerrainTile, drawWaterAnim } from '@/art/map';
import type { TerrainTileInfo } from '@/art/api';
import { FACTION_IDS } from '@/game/data/factions';
import { COMMANDER_IDS } from '@/game/data/commanders';
import { TERRAIN_BY_CHAR } from '@/game/data/terrain';
import type { Biome, BuildingKind, FactionId, TerrainId, UnitKind } from '@/game/types';

const params = new URLSearchParams(location.search);
const section = params.get('section') ?? 'units';
const tile = Number(params.get('tile') ?? 48);
const pose = (params.get('pose') ?? 'both') as 'idle' | 'move' | 'both';
const time = Number(params.get('time') ?? 0.4);

const canvas = document.getElementById('c') as HTMLCanvasElement;
const ctx = canvas.getContext('2d')!;

function setup(w: number, h: number, bg = '#2b3440'): void {
  canvas.width = w;
  canvas.height = h;
  canvas.style.width = `${w}px`;
  canvas.style.height = `${h}px`;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);
  ctx.font = '12px system-ui, sans-serif';
  ctx.textBaseline = 'middle';
}

function label(text: string, x: number, y: number, color = '#dfe6ee'): void {
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

const ALL_UNITS: UnitKind[] = ['rifles', 'rockets', 'recon', 'lighttank', 'heavytank', 'artillery', 'missiles', 'antiair', 'gunship', 'fighter', 'bomber', 'gunboat', 'destroyer', 'submarine', 'battleship'];
const UNIT_LIST: UnitKind[] = params.get('kinds') ? (params.get('kinds')!.split(',') as UnitKind[]) : ALL_UNITS;

function checker(x: number, y: number, s: number, i: number): void {
  ctx.fillStyle = i % 2 ? '#8fcf5f' : '#86c656';
  ctx.fillRect(x, y, s, s);
}

function units(): void {
  const factions = params.get('faction') ? [params.get('faction') as FactionId] : FACTION_IDS;
  const cols = factions.length * (pose === 'both' ? 2 : 1);
  const left = 90;
  setup(left + cols * (tile + 4) + 10, 40 + UNIT_LIST.length * (tile + 6));
  factions.forEach((f, fi) => {
    const x = left + fi * (pose === 'both' ? 2 : 1) * (tile + 4);
    ctx.save();
    ctx.translate(x + tile / 2, 16);
    drawEmblem(ctx, f, 22);
    ctx.restore();
  });
  UNIT_LIST.forEach((k, ri) => {
    const y = 36 + ri * (tile + 6);
    label(k, 6, y + tile / 2);
    factions.forEach((f, fi) => {
      const poses: ('idle' | 'move')[] = pose === 'both' ? ['idle', 'move'] : [pose];
      poses.forEach((p, pi) => {
        const x = left + (fi * poses.length + pi) * (tile + 4);
        checker(x, y, tile, fi + pi + ri);
        ctx.save();
        ctx.translate(x + tile / 2, y + tile / 2);
        drawMapUnit(ctx, k, f, tile, p, p === 'move' ? 0.375 : 0.125);
        ctx.restore();
      });
    });
  });
}

function commanders(): void {
  const s = tile;
  setup(20 + COMMANDER_IDS.length * (s * 2 + 16), s + 60);
  COMMANDER_IDS.forEach((c, i) => {
    for (let p = 0; p < 2; p++) {
      const x = 10 + i * (s * 2 + 16) + p * s;
      checker(x, 30, s, i + p);
      ctx.save();
      ctx.translate(x + s / 2, 30 + s / 2);
      drawCommanderMapUnit(ctx, c, s, p ? 'move' : 'idle', p ? 0.375 : 0.125);
      ctx.restore();
    }
    label(c, 10 + i * (s * 2 + 16), 14);
  });
}

function buildings(): void {
  const kinds: BuildingKind[] = ['hq', 'city', 'barracks', 'factory', 'airbase', 'port', 'relay'];
  const owners: (FactionId | null)[] = [null, ...FACTION_IDS];
  const s = tile;
  const rowH = s * 1.5 + 10;
  setup(80 + owners.length * (s + 8), 20 + kinds.length * rowH);
  kinds.forEach((k, ri) => {
    const y = 10 + ri * rowH + s * 0.45;
    label(k, 6, y + s / 2);
    owners.forEach((f, fi) => {
      const x = 80 + fi * (s + 8);
      checker(x, y, s, fi + ri);
      ctx.save();
      ctx.translate(x + s / 2, y + s / 2);
      drawBuilding(ctx, k, f, s, 0.2);
      ctx.restore();
    });
  });
}

const SAMPLE = [
  '~~~~~~~~~~~~',
  '~sss..ff..~~',
  '~s..======x~',
  '~..f=.mm.=.~',
  '~.ff=.mmm=.~',
  '~rrr#rrr.=s~',
  '~..f=..r.=.~',
  '~...=..r.=~~',
  '~~~~~~~r~~~~',
];

function terrainPatch(biome: Biome, ox: number, oy: number, s: number, withThings: boolean): void {
  const H = SAMPLE.length;
  const W = SAMPLE[0].length;
  const at = (x: number, y: number): TerrainId | null => (x < 0 || y < 0 || x >= W || y >= H ? null : TERRAIN_BY_CHAR[SAMPLE[y][x]]);
  const blds: [BuildingKind, number, number, FactionId | null][] = withThings
    ? [
        ['city', 2, 3, 'vardan'],
        ['hq', 6, 6, 'isenmark'],
        ['factory', 5, 3, null],
        ['port', 10, 6, 'corsa'],
        ['relay', 2, 7, 'halcyon'],
      ]
    : [];
  const info = (x: number, y: number): TerrainTileInfo => ({
    terrain: at(x, y)!,
    biome,
    x,
    y,
    n: at(x, y - 1),
    e: at(x + 1, y),
    s: at(x, y + 1),
    w: at(x - 1, y),
    ne: at(x + 1, y - 1),
    nw: at(x - 1, y - 1),
    se: at(x + 1, y + 1),
    sw: at(x - 1, y + 1),
    seed: (Math.imul(x + 1, 73856093) ^ Math.imul(y + 1, 19349663)) >>> 0,
    hasBuilding: blds.some((b) => b[1] === x && b[2] === y),
  });
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      ctx.save();
      ctx.translate(ox + x * s, oy + y * s);
      drawTerrainTile(ctx, info(x, y), s);
      drawWaterAnim(ctx, info(x, y), s, time);
      ctx.restore();
    }
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      ctx.save();
      ctx.translate(ox + x * s, oy + y * s);
      drawTerrainDecor(ctx, info(x, y), s);
      ctx.restore();
    }
    for (const b of blds)
      if (b[2] === y) {
        ctx.save();
        ctx.translate(ox + b[1] * s + s / 2, oy + y * s + s / 2);
        drawBuilding(ctx, b[0], b[3], s, 0.2);
        ctx.restore();
      }
    if (withThings) {
      const things: [UnitKind | 'cmd', number, number, FactionId][] = [
        ['lighttank', 6, 2, 'vardan'],
        ['rifles', 3, 4, 'verdance'],
        ['gunboat', 5, 8, 'corsa'],
        ['gunship', 8, 4, 'sahrim'],
        ['cmd', 8, 3, 'kestrel'],
        ['artillery', 9, 6, 'ashfall'],
      ];
      for (const [k, x, yy, f] of things)
        if (yy === y) {
          ctx.save();
          ctx.translate(ox + x * s + s / 2, oy + y * s + s / 2);
          if (k === 'cmd') drawCommanderMapUnit(ctx, 'hask', s, 'idle', 0.1);
          else drawMapUnit(ctx, k, f, s, 'idle', 0.1);
          ctx.restore();
        }
    }
  }
}

function terrain(): void {
  const biomes: Biome[] = params.get('biome') ? [params.get('biome') as Biome] : ['temperate', 'snow', 'desert', 'ash', 'tropical'];
  const s = tile;
  const pw = SAMPLE[0].length * s;
  const ph = SAMPLE.length * s;
  const perRow = Math.max(1, Math.min(biomes.length, Math.floor(1560 / (pw + 20))));
  const rows = Math.ceil(biomes.length / perRow);
  setup(20 + perRow * (pw + 20), 20 + rows * (ph + 40));
  biomes.forEach((b, i) => {
    const ox = 20 + (i % perRow) * (pw + 20);
    const oy = 30 + Math.floor(i / perRow) * (ph + 40);
    label(b, ox, oy - 14);
    ctx.save();
    ctx.beginPath();
    ctx.rect(ox, oy, pw, ph);
    ctx.clip();
    terrainPatch(b, ox, oy, s, params.get('things') !== '0');
    ctx.restore();
  });
}

if (section === 'units') units();
else if (section === 'commanders') commanders();
else if (section === 'buildings') buildings();
else if (section === 'terrain') terrain();

if (section === 'emblems') {
  setup(20 + FACTION_IDS.length * 110, 130);
  FACTION_IDS.forEach((f, i) => {
    ctx.save();
    ctx.translate(65 + i * 110, 60);
    drawEmblem(ctx, f, 96);
    ctx.restore();
    label(f, 30 + i * 110, 120);
  });
}
