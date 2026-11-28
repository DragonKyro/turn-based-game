// Battle-scale unit registry: per-kind metadata (category, bounding box, muzzle points,
// weapon) plus a small cache of pre-rendered sprites (normal, white hit-flash, burnt).
import { FACTION_ART } from '@/art/factionArt';
import type { CommanderId, FactionId, UnitKind } from '@/game/types';
import { BOMBER_BURNERS, FIGHTER_BURNER, GUNSHIP_ROTOR, GUNSHIP_TAIL_ROTOR, drawBomber, drawFighter, drawGunship } from './aircraft';
import { commanderStyle, drawFigure, soldierStyle } from './infantry';
import { drawBattleship, drawDestroyer, drawGunboat, drawSubmarine } from './ships';
import { type Ctx, makeCanvas } from './util';
import {
  AA_ANGLE,
  ARTILLERY_ANGLE,
  MISSILE_ANGLE,
  MISSILE_BOX,
  MISSILE_PIVOT,
  drawAntiAir,
  drawArtillery,
  drawHeavyTank,
  drawLightTank,
  drawMissiles,
  drawRecon,
} from './vehicles';

export type Cat = 'inf' | 'veh' | 'air' | 'sea';

export type WeaponType =
  | 'rifle'
  | 'mg'
  | 'cannon'
  | 'heavyCannon'
  | 'rocket'
  | 'shell'
  | 'missile'
  | 'flak'
  | 'airMissile'
  | 'gunshipRockets'
  | 'bomb'
  | 'torpedo'
  | 'depthCharge'
  | 'shipGun';

export interface BattleMeta {
  cat: Cat;
  /** Sprite bounding box relative to the anchor: [x0, y0, x1, y1]. */
  box: [number, number, number, number];
  /** Weapon muzzles relative to the anchor (facing right). */
  muzzles: [number, number][];
  /** Muzzle direction (radians, 0 = forward, negative = up). */
  aim: number;
  /** Members drawn at this scale in the scene. */
  scale: number;
  rotor?: { x: number; y: number; r: number };
  tailRotor?: { x: number; y: number; r: number };
  burners?: { x: number; y: number }[];
  /** Backblast point for rocket teams. */
  backblast?: [number, number];
}

const rot = (p: [number, number], a: number, o: [number, number]): [number, number] => [
  o[0] + p[0] * Math.cos(a) - p[1] * Math.sin(a),
  o[1] + p[0] * Math.sin(a) + p[1] * Math.cos(a),
];

export const META: Record<UnitKind, BattleMeta> = {
  rifles: { cat: 'inf', box: [-30, -72, 40, 6], muzzles: [[33, -42.5]], aim: 0, scale: 1.75 },
  rockets: { cat: 'inf', box: [-34, -62, 40, 6], muzzles: [[30, -44]], aim: 0, scale: 1.75, backblast: [-24, -44] },
  commander: { cat: 'inf', box: [-30, -80, 42, 6], muzzles: [[30, -46]], aim: 0, scale: 1.95 },
  recon: { cat: 'veh', box: [-58, -64, 62, 6], muzzles: [[31, -45]], aim: 0, scale: 1.45 },
  lighttank: { cat: 'veh', box: [-64, -64, 68, 6], muzzles: [[63, -46]], aim: 0, scale: 1.4 },
  heavytank: { cat: 'veh', box: [-72, -102, 92, 6], muzzles: [[85, -56]], aim: 0, scale: 1.25 },
  artillery: {
    cat: 'veh',
    box: [-68, -88, 72, 6],
    muzzles: [rot([56, 0], ARTILLERY_ANGLE, [12, -52])],
    aim: ARTILLERY_ANGLE,
    scale: 1.35,
  },
  missiles: {
    cat: 'veh',
    box: [-62, -94, 66, 6],
    muzzles: [0, 1, 2].map((i) => rot([MISSILE_BOX + 4, -7 + i * 7], MISSILE_ANGLE, MISSILE_PIVOT)),
    aim: MISSILE_ANGLE,
    scale: 1.3,
  },
  antiair: {
    cat: 'veh',
    box: [-60, -82, 58, 6],
    muzzles: [rot([43, 0], AA_ANGLE, [14, -50]), rot([43, 0], AA_ANGLE, [16, -44])],
    aim: AA_ANGLE,
    scale: 1.35,
  },
  gunship: {
    cat: 'air',
    box: [-96, -32, 54, 28],
    muzzles: [[15, 10.5], [46, 14]],
    aim: 0.08,
    scale: 1.35,
    rotor: GUNSHIP_ROTOR,
    tailRotor: GUNSHIP_TAIL_ROTOR,
  },
  fighter: { cat: 'air', box: [-72, -36, 74, 22], muzzles: [[13, 17.5], [70, 1]], aim: 0, scale: 1.4, burners: [FIGHTER_BURNER] },
  bomber: {
    cat: 'air',
    box: [-100, -44, 90, 24],
    muzzles: [[-4, 14]],
    aim: Math.PI / 2,
    scale: 1.15,
    burners: BOMBER_BURNERS.map((b) => ({ x: b.x - 8, y: b.y })),
  },
  gunboat: { cat: 'sea', box: [-58, -54, 62, 8], muzzles: [[57, -22], [8, -35]], aim: 0, scale: 1.4 },
  destroyer: {
    cat: 'sea',
    box: [-90, -82, 122, 8],
    muzzles: [[90, -26], rot([17, 0], -0.6, [-59.8, -24]), [-82, -24]],
    aim: 0,
    scale: 1.12,
  },
  submarine: { cat: 'sea', box: [-96, -50, 96, 16], muzzles: [[92, 6]], aim: 0, scale: 1.15 },
  battleship: {
    cat: 'sea',
    box: [-112, -104, 128, 8],
    muzzles: [rot([49, 0], -0.08, [55.6, -39.7]), rot([49, 0], -0.08, [55.6, -44.5]), rot([47, 0], -0.04, [83.6, -30.7])],
    aim: -0.08,
    scale: 0.95,
  },
};

/** What a unit fires at a target of the given category. */
export function weaponFor(kind: UnitKind, target: Cat | 'bld'): WeaponType {
  switch (kind) {
    case 'rifles':
    case 'commander':
      return 'rifle';
    case 'rockets':
      return 'rocket';
    case 'recon':
      return 'mg';
    case 'lighttank':
      return target === 'air' ? 'mg' : 'cannon';
    case 'heavytank':
      return target === 'air' ? 'mg' : 'heavyCannon';
    case 'artillery':
    case 'battleship':
      return 'shell';
    case 'missiles':
      return 'missile';
    case 'antiair':
      return 'flak';
    case 'gunship':
      return target === 'air' ? 'mg' : 'gunshipRockets';
    case 'fighter':
      return 'airMissile';
    case 'bomber':
      return 'bomb';
    case 'gunboat':
      return target === 'inf' || target === 'air' ? 'mg' : 'shipGun';
    case 'destroyer':
      return target === 'air' ? 'flak' : target === 'sea' ? 'depthCharge' : 'shipGun';
    case 'submarine':
      return 'torpedo';
  }
}

export function memberCount(kind: UnitKind, hp: number): number {
  if (hp <= 0) return 0;
  return META[kind].cat === 'inf' && kind !== 'commander' ? Math.min(5, Math.ceil(hp / 20)) : Math.min(3, Math.ceil(hp / 34));
}

// ---------------------------------------------------------------------------------------
// Sprite cache

export interface BattleSprite {
  img: HTMLCanvasElement;
  white: HTMLCanvasElement;
  burnt: HTMLCanvasElement;
  /** Box origin in sprite units and size in sprite units. */
  x0: number;
  y0: number;
  w: number;
  h: number;
}

function paintUnit(ctx: Ctx, kind: UnitKind, faction: FactionId, commander: CommanderId | undefined, member: number): void {
  const art = FACTION_ART[faction];
  switch (kind) {
    case 'rifles':
      drawFigure(ctx, soldierStyle(art, member * 3 + 1, 'rifle'), 'stand');
      break;
    case 'rockets':
      drawFigure(ctx, soldierStyle(art, member * 3 + 2, 'launcher'), 'kneel');
      break;
    case 'commander':
      if (member === 0 && commander) drawFigure(ctx, commanderStyle(commander, art), 'stand');
      else drawFigure(ctx, soldierStyle(art, member * 5 + 3, 'carbine'), 'stand');
      break;
    case 'recon':
      drawRecon(ctx, art);
      break;
    case 'lighttank':
      drawLightTank(ctx, art);
      break;
    case 'heavytank':
      drawHeavyTank(ctx, art);
      break;
    case 'artillery':
      drawArtillery(ctx, art);
      break;
    case 'missiles':
      drawMissiles(ctx, art);
      break;
    case 'antiair':
      drawAntiAir(ctx, art);
      break;
    case 'gunship':
      drawGunship(ctx, art);
      break;
    case 'fighter':
      drawFighter(ctx, art);
      break;
    case 'bomber':
      drawBomber(ctx, art);
      break;
    case 'gunboat':
      drawGunboat(ctx, art);
      break;
    case 'destroyer':
      drawDestroyer(ctx, art);
      break;
    case 'submarine':
      drawSubmarine(ctx, art);
      break;
    case 'battleship':
      drawBattleship(ctx, art);
      break;
  }
}

const cache = new Map<string, BattleSprite>();
const CACHE_MAX = 80;

/** Members > 0 of infantry squads get varied faces; vehicles share one sprite. */
export function getBattleSprite(kind: UnitKind, faction: FactionId, commander: CommanderId | undefined, member: number, pxScale: number): BattleSprite {
  const m = META[kind];
  const variant = m.cat === 'inf' ? member % 5 : 0;
  const ps = Math.round(pxScale * 4) / 4;
  const key = `${kind}|${faction}|${commander ?? ''}|${variant}|${ps}`;
  const hit = cache.get(key);
  if (hit) {
    cache.delete(key);
    cache.set(key, hit);
    return hit;
  }
  const [x0, y0, x1, y1] = m.box;
  const w = x1 - x0;
  const h = y1 - y0;
  const img = makeCanvas(w * ps, h * ps);
  const c = img.getContext('2d')!;
  c.scale(ps, ps);
  c.translate(-x0, -y0);
  paintUnit(c, kind, faction, commander, variant);
  const white = makeCanvas(img.width, img.height);
  const wc = white.getContext('2d')!;
  wc.drawImage(img, 0, 0);
  wc.globalCompositeOperation = 'source-in';
  wc.fillStyle = '#ffffff';
  wc.fillRect(0, 0, white.width, white.height);
  const burnt = makeCanvas(img.width, img.height);
  const bc = burnt.getContext('2d')!;
  bc.drawImage(img, 0, 0);
  bc.globalCompositeOperation = 'source-atop';
  bc.fillStyle = 'rgba(30,22,20,0.82)';
  bc.fillRect(0, 0, burnt.width, burnt.height);
  const sprite: BattleSprite = { img, white, burnt, x0, y0, w, h };
  cache.set(key, sprite);
  if (cache.size > CACHE_MAX) {
    const first = cache.keys().next().value;
    if (first !== undefined) cache.delete(first);
  }
  return sprite;
}
