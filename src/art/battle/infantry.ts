// Side-view battle figures: rifle squads, rocket teams and the eight commanders.
// Figures FACE RIGHT with feet on y = 0, about 60 units tall.
import type { FactionArt, FactionKit } from '@/art/factionArt';
import type { CommanderId } from '@/game/types';
import { drawInsignia } from './insignia';
import { type Ctx, circle, ellipse, rgba, roundRectPath, shade } from './util';

export type Headgear = FactionKit['headgear'] | 'peaked' | 'ranger' | 'hardhat' | 'navalcap' | 'headset' | 'bun' | 'swept' | 'none';
export type Weapon = 'rifle' | 'carbine' | 'pistol' | 'launcher';

export interface FigureStyle {
  jacket: string;
  trousers: string;
  boots: string;
  skin: string;
  hair: string;
  ink: string;
  headgear: Headgear;
  headColor: string;
  headTrim: string;
  accent: string;
  weapon: Weapon;
  /** Long coat to the knees. */
  coat?: string;
  /** Scarf colour (flows behind). */
  scarf?: string;
  /** Torso horizontal stripes (sailor shirt). */
  stripes?: string;
  /** Fur trim around the hood / collar. */
  fur?: string;
  backpack?: string;
  facial?: 'mustache' | 'beard' | 'stubble';
  /** Commander gold star on the chest. */
  star?: boolean;
  /** Extra detail painter (drawn last, same coordinate space). */
  extra?: (ctx: Ctx, pose: 'stand' | 'kneel') => void;
}

const SKINS = ['#f3d2b8', '#e3b08a', '#c98e63', '#a06a45', '#764a2e', '#f0c49e', '#d9a077', '#5e3a24'];

export function soldierStyle(art: FactionArt, seed: number, weapon: Weapon): FigureStyle {
  const p = art.palette;
  const k = art.kit;
  const skin = SKINS[seed % SKINS.length];
  const base: FigureStyle = {
    jacket: p.primary,
    trousers: p.cloth,
    boots: shade(p.ink, 0.15),
    skin,
    hair: ['#2a1b12', '#5a3a22', '#1a1412', '#8a5a2a', '#3a2a1a'][seed % 5],
    ink: p.ink,
    headgear: k.headgear,
    headColor: p.primary,
    headTrim: p.secondary,
    accent: p.accent,
    weapon,
    backpack: shade(p.cloth, -0.2),
  };
  switch (k.headgear) {
    case 'helmet':
      base.headColor = shade(p.secondary, 0.12);
      base.headTrim = p.primary;
      break;
    case 'furhood':
      base.fur = p.secondary;
      base.headColor = p.primary;
      break;
    case 'boonie':
      base.headColor = p.cloth;
      base.trousers = shade(p.cloth, -0.1);
      break;
    case 'wrap':
      base.headColor = p.secondary;
      base.trousers = shade(p.cloth, 0.05);
      break;
    case 'beret':
      base.stripes = p.secondary;
      base.trousers = p.cloth;
      break;
    case 'visor':
      base.headColor = shade(p.primary, -0.15);
      base.trousers = shade(p.cloth, -0.1);
      break;
    case 'gasmask':
      base.headColor = '#3a3436';
      base.jacket = seed % 2 ? p.primary : '#5b4a3c';
      base.trousers = seed % 3 ? '#4a4240' : '#5d5446';
      break;
    case 'alpinecap':
      base.headColor = shade(p.cloth, -0.1);
      base.headTrim = p.primary;
      break;
  }
  return base;
}

// ---------------------------------------------------------------------------------------

function limb(ctx: Ctx, pts: [number, number][], w: number, color: string, ink: string): void {
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (const p of pts.slice(1)) ctx.lineTo(p[0], p[1]);
  ctx.strokeStyle = ink;
  ctx.lineWidth = w + 2.6;
  ctx.stroke();
  ctx.strokeStyle = color;
  ctx.lineWidth = w;
  ctx.stroke();
}

function boot(ctx: Ctx, x: number, y: number, color: string, ink: string): void {
  ctx.beginPath();
  roundRectPath(ctx, x - 4, y - 5, 10, 5, 2);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.3;
  ctx.stroke();
}

function weaponArt(ctx: Ctx, w: Weapon, x: number, y: number, ink: string, accent: string): void {
  const metal = '#2e3136';
  ctx.save();
  ctx.translate(x, y);
  ctx.lineJoin = 'round';
  if (w === 'rifle' || w === 'carbine') {
    const L = w === 'rifle' ? 30 : 24;
    ctx.beginPath();
    ctx.moveTo(-6, -1.5);
    ctx.lineTo(L, -2.2);
    ctx.lineTo(L, 0.4);
    ctx.lineTo(6, 1.4);
    ctx.lineTo(4, 5.5);
    ctx.lineTo(0, 5.5);
    ctx.lineTo(0.5, 2);
    ctx.lineTo(-7, 3.5);
    ctx.closePath();
    ctx.fillStyle = metal;
    ctx.fill();
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.1;
    ctx.stroke();
    ctx.fillStyle = '#55595f';
    ctx.fillRect(4, -3.6, 8, 1.6); // sight rail
    ctx.fillStyle = rgba(accent, 0.9);
    ctx.fillRect(9, -4.2, 2, 1);
  } else if (w === 'pistol') {
    ctx.beginPath();
    ctx.moveTo(0, -2);
    ctx.lineTo(11, -2);
    ctx.lineTo(11, 1);
    ctx.lineTo(4, 1);
    ctx.lineTo(3, 5);
    ctx.lineTo(0, 5);
    ctx.closePath();
    ctx.fillStyle = metal;
    ctx.fill();
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1;
    ctx.stroke();
  } else {
    // launcher tube on the shoulder
    ctx.beginPath();
    roundRectPath(ctx, -24, -4, 50, 8, 3);
    ctx.fillStyle = '#4b5446';
    ctx.fill();
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.fillStyle = '#2e3136';
    ctx.fillRect(24, -5, 4, 10);
    ctx.fillRect(-27, -5, 4, 10);
    ctx.fillRect(4, -9, 6, 5);
    ctx.fillStyle = rgba(accent, 0.9);
    ctx.fillRect(8, -8, 2, 2);
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.fillRect(-22, -3, 46, 2);
  }
  ctx.restore();
}

function head(ctx: Ctx, s: FigureStyle, hx: number, hy: number): void {
  // slightly oversized heads read better at battle scale (AW-style proportions)
  ctx.save();
  ctx.translate(hx, hy + 4);
  ctx.scale(1.16, 1.16);
  ctx.translate(-hx, -hy - 4);
  headInner(ctx, s, hx, hy);
  ctx.restore();
}

function headInner(ctx: Ctx, s: FigureStyle, hx: number, hy: number): void {
  const r = 7.2;
  // neck
  ctx.fillStyle = shade(s.skin, -0.12);
  ctx.fillRect(hx - 3, hy + 4, 6, 5);
  // hood / fur behind head
  if (s.headgear === 'furhood') {
    ellipse(ctx, hx - 1, hy, r + 3.6, r + 3.2, s.ink);
    ellipse(ctx, hx - 1, hy, r + 2.6, r + 2.2, s.headColor);
  }
  if (s.headgear === 'gasmask') {
    ellipse(ctx, hx - 1, hy, r + 2.4, r + 2, s.ink);
    ellipse(ctx, hx - 1, hy, r + 1.4, r + 1.1, '#4a3f38');
  }
  // face
  ctx.beginPath();
  ctx.arc(hx, hy, r, 0, Math.PI * 2);
  ctx.fillStyle = s.skin;
  ctx.fill();
  ctx.strokeStyle = s.ink;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // nose
  ctx.beginPath();
  ctx.moveTo(hx + r - 0.6, hy - 1);
  ctx.lineTo(hx + r + 2, hy + 1.6);
  ctx.lineTo(hx + r - 0.4, hy + 2.4);
  ctx.fillStyle = s.skin;
  ctx.fill();
  ctx.stroke();
  // shadow on back of face
  ctx.save();
  ctx.beginPath();
  ctx.arc(hx, hy, r - 0.7, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = rgba('#5a2a1a', 0.18);
  ctx.fillRect(hx - r, hy - r, r * 0.8, r * 2);
  ctx.fillRect(hx - r, hy + r * 0.45, r * 2, r);
  ctx.restore();
  // eye
  ctx.fillStyle = s.ink;
  ctx.fillRect(hx + 3, hy - 1.5, 1.8, 2.2);
  // ear
  ellipse(ctx, hx - 1.5, hy + 0.5, 1.6, 2.2, shade(s.skin, -0.15));
  // facial hair
  if (s.facial === 'mustache') {
    ctx.fillStyle = s.hair;
    ctx.fillRect(hx + 3.5, hy + 2.8, 4.5, 1.8);
  } else if (s.facial === 'beard') {
    ctx.beginPath();
    ctx.moveTo(hx - 2, hy + 1);
    ctx.quadraticCurveTo(hx - 1, hy + r + 3.5, hx + 5, hy + r + 1);
    ctx.lineTo(hx + r, hy + 2.5);
    ctx.lineTo(hx + 3, hy + 3.5);
    ctx.closePath();
    ctx.fillStyle = s.hair;
    ctx.fill();
  } else if (s.facial === 'stubble') {
    ctx.fillStyle = rgba(s.ink, 0.25);
    ctx.beginPath();
    ctx.arc(hx + 2, hy + 3, 4.6, 0, Math.PI);
    ctx.fill();
  }

  // headgear
  const hc = s.headColor;
  ctx.lineWidth = 1.4;
  ctx.strokeStyle = s.ink;
  switch (s.headgear) {
    case 'helmet': {
      ctx.beginPath();
      ctx.moveTo(hx - r - 1.5, hy + 0.5);
      ctx.quadraticCurveTo(hx - r - 1, hy - r - 3.5, hx + 1, hy - r - 2);
      ctx.quadraticCurveTo(hx + r + 2, hy - r, hx + r + 2.5, hy - 1);
      ctx.lineTo(hx - r - 1.5, hy + 0.5);
      ctx.fillStyle = hc;
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = s.headTrim;
      ctx.fillRect(hx - r, hy - 3.2, r * 2 + 1, 2);
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.fillRect(hx - 3, hy - r - 0.5, 5, 2);
      break;
    }
    case 'furhood': {
      ctx.beginPath();
      ctx.arc(hx - 0.5, hy - 1, r + 1.2, Math.PI * 0.95, Math.PI * 2.05);
      ctx.fillStyle = hc;
      ctx.fill();
      ctx.stroke();
      if (s.fur) {
        ctx.strokeStyle = s.fur;
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.arc(hx + 0.5, hy, r + 0.4, -Math.PI * 0.55, Math.PI * 0.45);
        ctx.stroke();
      }
      break;
    }
    case 'boonie': {
      ctx.beginPath();
      ctx.ellipse(hx, hy - 4.2, r + 5.5, 2.6, -0.05, 0, Math.PI * 2);
      ctx.fillStyle = hc;
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(hx - r + 0.5, hy - 4.5);
      ctx.quadraticCurveTo(hx, hy - r - 6, hx + r - 0.5, hy - 4.5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#5a9a3a';
      ellipse(ctx, hx - 3, hy - r - 0.5, 2.6, 1.6, '#5a9a3a');
      ellipse(ctx, hx + 2, hy - r - 1, 2.2, 1.4, '#7cbc4e');
      break;
    }
    case 'wrap': {
      ctx.beginPath();
      ctx.moveTo(hx - r - 1, hy + 3);
      ctx.quadraticCurveTo(hx - r - 1, hy - r - 3, hx + 1, hy - r - 2);
      ctx.quadraticCurveTo(hx + r + 1.5, hy - r + 1, hx + r + 0.5, hy - 2);
      ctx.lineTo(hx + 2, hy - 3);
      ctx.lineTo(hx - 3, hy + 5);
      ctx.closePath();
      ctx.fillStyle = hc;
      ctx.fill();
      ctx.stroke();
      // goggles on brow
      ctx.fillStyle = s.ink;
      ctx.fillRect(hx - 1, hy - 5.5, r + 2, 3.2);
      ctx.fillStyle = s.accent;
      ctx.fillRect(hx + 3, hy - 5, 3.4, 2.2);
      // tail of the wrap flowing back
      ctx.beginPath();
      ctx.moveTo(hx - r, hy + 2);
      ctx.quadraticCurveTo(hx - r - 6, hy + 4, hx - r - 8, hy + 10);
      ctx.lineTo(hx - r - 3, hy + 9);
      ctx.closePath();
      ctx.fillStyle = shade(hc, -0.12);
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'beret': {
      ctx.beginPath();
      ctx.ellipse(hx - 0.5, hy - r + 1, r + 2.2, 3.6, -0.25, 0, Math.PI * 2);
      ctx.fillStyle = hc;
      ctx.fill();
      ctx.stroke();
      circle(ctx, hx + 2.5, hy - r - 0.2, 1.3, s.accent);
      break;
    }
    case 'visor': {
      ctx.beginPath();
      ctx.moveTo(hx - r - 1.2, hy + 3);
      ctx.quadraticCurveTo(hx - r - 1, hy - r - 2.5, hx + 1, hy - r - 1.5);
      ctx.lineTo(hx + r + 2, hy - 3);
      ctx.lineTo(hx + r + 2, hy + 1.5);
      ctx.lineTo(hx - r - 1.2, hy + 3);
      ctx.fillStyle = hc;
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = rgba(s.accent, 0.35);
      ctx.fillRect(hx + 0.5, hy - 4.4, r + 3, 5);
      ctx.fillStyle = s.accent;
      ctx.fillRect(hx + 1.5, hy - 3.2, r + 1.5, 2.6);
      break;
    }
    case 'gasmask': {
      // mask over the lower face + round lens
      ctx.beginPath();
      ctx.moveTo(hx + 1, hy - 4);
      ctx.lineTo(hx + r + 2, hy - 3);
      ctx.lineTo(hx + r + 3, hy + 4);
      ctx.lineTo(hx + 1, hy + r);
      ctx.closePath();
      ctx.fillStyle = '#2e2a2b';
      ctx.fill();
      ctx.stroke();
      circle(ctx, hx + 5.2, hy - 1, 2.4, s.accent, s.ink, 1);
      ctx.beginPath();
      roundRectPath(ctx, hx + r + 0.5, hy + 2, 5, 5.5, 1.5);
      ctx.fillStyle = '#585052';
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'alpinecap': {
      ctx.beginPath();
      ctx.moveTo(hx - r, hy - 2);
      ctx.lineTo(hx - r + 1, hy - r - 2);
      ctx.lineTo(hx + r - 1, hy - r - 1);
      ctx.lineTo(hx + r + 0.5, hy - 2.6);
      ctx.closePath();
      ctx.fillStyle = hc;
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(hx + r - 2, hy - 3);
      ctx.lineTo(hx + r + 5, hy - 2.2);
      ctx.lineTo(hx + r - 1, hy - 1);
      ctx.fillStyle = shade(hc, -0.25);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = s.headTrim;
      ctx.fillRect(hx - r + 1, hy - 4.5, r * 2 - 1, 1.8);
      break;
    }
    case 'peaked': {
      ctx.beginPath();
      ctx.ellipse(hx - 0.5, hy - r + 0.5, r + 2.5, 3.4, -0.08, Math.PI, Math.PI * 2);
      ctx.lineTo(hx + r + 2, hy - r + 1);
      ctx.fillStyle = hc;
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = s.headTrim;
      ctx.fillRect(hx - r, hy - r + 0.2, r * 2 + 1, 2.6);
      ctx.beginPath();
      ctx.moveTo(hx + r - 2, hy - r + 2.8);
      ctx.lineTo(hx + r + 5, hy - r + 4);
      ctx.lineTo(hx + r - 1, hy - r + 4.6);
      ctx.fillStyle = s.ink;
      ctx.fill();
      circle(ctx, hx + 2, hy - r - 1, 1.5, '#f2cf5a');
      break;
    }
    case 'navalcap': {
      ctx.beginPath();
      ctx.moveTo(hx - r - 1, hy - 3);
      ctx.lineTo(hx - r + 1, hy - r - 3);
      ctx.lineTo(hx + r + 1, hy - r - 2);
      ctx.lineTo(hx + r + 1, hy - 3.5);
      ctx.closePath();
      ctx.fillStyle = hc;
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = s.headTrim;
      ctx.fillRect(hx - r, hy - r - 2.6, r * 2 + 1, 2);
      ctx.beginPath();
      ctx.moveTo(hx + r - 2, hy - 3.8);
      ctx.lineTo(hx + r + 6, hy - 2.8);
      ctx.lineTo(hx + r - 1, hy - 1.6);
      ctx.fillStyle = s.ink;
      ctx.fill();
      circle(ctx, hx + 2, hy - r + 0.5, 1.6, '#f2cf5a');
      break;
    }
    case 'ranger': {
      ctx.beginPath();
      ctx.ellipse(hx, hy - 4.8, r + 7.5, 2.4, -0.04, 0, Math.PI * 2);
      ctx.fillStyle = hc;
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(hx - r + 1, hy - 5);
      ctx.lineTo(hx - r + 2, hy - r - 4.5);
      ctx.quadraticCurveTo(hx, hy - r - 2.5, hx + r - 2, hy - r - 4.5);
      ctx.lineTo(hx + r - 1, hy - 5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = s.headTrim;
      ctx.fillRect(hx - r + 1.4, hy - 7.4, r * 2 - 2.6, 2);
      break;
    }
    case 'hardhat': {
      ctx.beginPath();
      ctx.arc(hx, hy - 3, r + 0.8, Math.PI, Math.PI * 2);
      ctx.lineTo(hx + r + 3, hy - 3);
      ctx.lineTo(hx - r - 1.5, hy - 3);
      ctx.fillStyle = hc;
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = shade(hc, -0.2);
      ctx.fillRect(hx - 1, hy - r - 3.5, 2.4, r);
      // headlamp
      ctx.beginPath();
      roundRectPath(ctx, hx + r - 2.5, hy - 7.5, 5, 4, 1.4);
      ctx.fillStyle = '#3a3436';
      ctx.fill();
      ctx.stroke();
      circle(ctx, hx + r + 2.2, hy - 5.5, 1.6, '#fff2b0');
      break;
    }
    case 'headset': {
      ctx.beginPath();
      ctx.arc(hx - 0.5, hy - 1.5, r + 0.6, Math.PI * 0.95, Math.PI * 2.1);
      ctx.fillStyle = s.hair;
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = s.ink;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(hx - 1, hy - 1, r + 1.5, Math.PI * 1.05, Math.PI * 1.75);
      ctx.stroke();
      ellipse(ctx, hx - 1.8, hy + 0.8, 3, 3.6, '#2e3136');
      ctx.strokeStyle = '#2e3136';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(hx - 1, hy + 3);
      ctx.quadraticCurveTo(hx + 3, hy + 6, hx + 6.5, hy + 4);
      ctx.stroke();
      break;
    }
    case 'bun':
    case 'swept': {
      ctx.beginPath();
      ctx.arc(hx - 0.5, hy - 1.5, r + 0.6, Math.PI * 0.9, Math.PI * 1.95);
      ctx.lineTo(hx + 2, hy - 4);
      ctx.closePath();
      ctx.fillStyle = s.hair;
      ctx.fill();
      ctx.stroke();
      if (s.headgear === 'bun') circle(ctx, hx - r + 0.5, hy - r + 1.5, 3.6, s.hair, s.ink, 1.3);
      break;
    }
    case 'none':
    default: {
      ctx.beginPath();
      ctx.arc(hx - 0.5, hy - 1.5, r + 0.4, Math.PI * 0.95, Math.PI * 2.02);
      ctx.closePath();
      ctx.fillStyle = s.hair;
      ctx.fill();
      ctx.stroke();
    }
  }
}

/** One figure. pose 'kneel' is used by rocket teams. */
export function drawFigure(ctx: Ctx, s: FigureStyle, pose: 'stand' | 'kneel'): void {
  const ink = s.ink;
  const jShade = shade(s.jacket, -0.28);
  const tShade = shade(s.trousers, -0.25);
  ctx.save();
  ctx.lineJoin = 'round';
  if (pose === 'stand') {
    const hipY = -25;
    // scarf behind
    if (s.scarf) {
      ctx.beginPath();
      ctx.moveTo(-1, -46);
      ctx.quadraticCurveTo(-12, -46, -20, -40);
      ctx.lineTo(-17, -36);
      ctx.quadraticCurveTo(-10, -41, -2, -42);
      ctx.closePath();
      ctx.fillStyle = s.scarf;
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1.3;
      ctx.stroke();
    }
    // back leg
    limb(ctx, [[-2, hipY], [-6, -12], [-8, -3]], 5.5, tShade, ink);
    boot(ctx, -7, 0, s.boots, ink);
    // backpack
    if (s.backpack && !s.coat) {
      ctx.beginPath();
      roundRectPath(ctx, -12, -47, 8, 18, 3);
      ctx.fillStyle = s.backpack;
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }
    // back arm (to rifle grip)
    limb(ctx, [[-1, -43], [3, -35], [9, -39]], 4.5, jShade, ink);
    // front leg
    limb(ctx, [[2, hipY], [6, -12], [7, -3]], 5.5, s.trousers, ink);
    boot(ctx, 8, 0, s.boots, ink);
    // coat skirt
    if (s.coat) {
      ctx.beginPath();
      ctx.moveTo(-6, -30);
      ctx.lineTo(7, -30);
      ctx.lineTo(10, -11);
      ctx.lineTo(-10, -12);
      ctx.closePath();
      ctx.fillStyle = s.coat;
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = rgba('#000000', 0.18);
      ctx.fillRect(-9, -18, 18, 6);
    }
    // torso
    ctx.beginPath();
    ctx.moveTo(-6, hipY + 1);
    ctx.lineTo(-6.5, -44);
    ctx.quadraticCurveTo(-2, -48.5, 5, -46);
    ctx.lineTo(7, hipY + 1);
    ctx.closePath();
    ctx.fillStyle = s.coat ?? s.jacket;
    ctx.fill();
    if (s.stripes) {
      ctx.save();
      ctx.clip();
      ctx.fillStyle = s.stripes;
      for (let y = -46; y < hipY; y += 4) ctx.fillRect(-8, y, 16, 2);
      ctx.restore();
    }
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    // belt + webbing
    ctx.fillStyle = shade(s.trousers, -0.4);
    ctx.fillRect(-6, hipY - 1.5, 13, 3);
    if (!s.coat) {
      ctx.strokeStyle = rgba(ink, 0.55);
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-4, -45);
      ctx.lineTo(5, hipY);
      ctx.stroke();
    }
    if (s.fur) {
      ctx.fillStyle = s.fur;
      ctx.beginPath();
      roundRectPath(ctx, -6, -48, 12, 4, 2);
      ctx.fill();
    }
    if (s.star) drawStar(ctx, 2.5, -38, 3.2);
    // weapon + front arm
    if (s.weapon === 'pistol') {
      limb(ctx, [[1, -44], [10, -44], [18, -44.5]], 4.5, s.coat ?? s.jacket, ink);
      weaponArt(ctx, 'pistol', 18, -46, ink, s.accent);
      ellipse(ctx, 18.5, -44.5, 2.4, 2.4, s.skin);
    } else {
      weaponArt(ctx, s.weapon, 2, -40, ink, s.accent);
      limb(ctx, [[1, -44], [9, -38], [17, -41]], 4.5, s.coat ?? s.jacket, ink);
      ellipse(ctx, 17.5, -41, 2.3, 2.3, s.skin);
      ellipse(ctx, 9.5, -38.5, 2.2, 2.2, s.skin);
    }
    head(ctx, s, 2, -53);
  } else {
    // kneeling with launcher on the shoulder
    const hipY = -17;
    limb(ctx, [[-2, hipY], [-9, -4], [-19, -2]], 5.5, tShade, ink);
    boot(ctx, -20, 0, s.boots, ink);
    if (s.backpack) {
      ctx.beginPath();
      roundRectPath(ctx, -13, -38, 8, 17, 3);
      ctx.fillStyle = s.backpack;
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }
    limb(ctx, [[2, hipY], [10, -15], [10, -3]], 5.5, s.trousers, ink);
    boot(ctx, 11, 0, s.boots, ink);
    ctx.beginPath();
    ctx.moveTo(-6, hipY + 1);
    ctx.lineTo(-5.5, -36);
    ctx.quadraticCurveTo(-1, -40, 6, -37);
    ctx.lineTo(7, hipY + 1);
    ctx.closePath();
    ctx.fillStyle = s.jacket;
    ctx.fill();
    if (s.stripes) {
      ctx.save();
      ctx.clip();
      ctx.fillStyle = s.stripes;
      for (let y = -38; y < hipY; y += 4) ctx.fillRect(-8, y, 16, 2);
      ctx.restore();
    }
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = shade(s.trousers, -0.4);
    ctx.fillRect(-6, hipY - 1.5, 13, 3);
    head(ctx, s, 3, -45);
    weaponArt(ctx, 'launcher', 2, -44, ink, s.accent);
    limb(ctx, [[1, -35], [8, -32], [12, -39]], 4.5, jShade, ink);
    ellipse(ctx, 12.5, -39.5, 2.3, 2.3, s.skin);
  }
  if (s.extra) s.extra(ctx, pose);
  ctx.restore();
}

export function drawStar(ctx: Ctx, x: number, y: number, r: number): void {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 === 0 ? r : r * 0.45;
    ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  ctx.closePath();
  ctx.fillStyle = '#ffd34d';
  ctx.fill();
  ctx.strokeStyle = '#6b4a00';
  ctx.lineWidth = 0.9;
  ctx.stroke();
}

// ---------------------------------------------------------------------------------------
// Commanders

export function commanderStyle(id: CommanderId, art: FactionArt): FigureStyle {
  const p = art.palette;
  const base: FigureStyle = {
    jacket: p.primary,
    trousers: p.cloth,
    boots: '#2a2422',
    skin: '#e8b48f',
    hair: '#2a1b12',
    ink: p.ink,
    headgear: 'none',
    headColor: p.primary,
    headTrim: p.secondary,
    accent: p.accent,
    weapon: 'pistol',
    star: true,
  };
  switch (id) {
    case 'calloway':
      return {
        ...base,
        jacket: '#6e4a33',
        trousers: '#4a4a44',
        skin: '#ecbd98',
        hair: '#8a3b22',
        headgear: 'headset',
        scarf: p.primary,
        weapon: 'carbine',
        extra: (ctx) => {
          ctx.fillStyle = p.primary;
          ctx.fillRect(-6, -36, 13, 2.5);
        },
      };
    case 'vehl':
      return {
        ...base,
        coat: '#1c2d4a',
        jacket: '#1c2d4a',
        trousers: '#1a2238',
        skin: '#f0cdb6',
        hair: '#d2d6dc',
        headgear: 'peaked',
        headColor: '#1c2d4a',
        headTrim: p.secondary,
        fur: '#e8f0fa',
        facial: 'mustache',
        extra: (ctx) => {
          // medals
          const cols = ['#ffd34d', '#cfd8e6', '#d23a2e'];
          cols.forEach((c, i) => {
            ctx.fillStyle = c;
            ctx.fillRect(-3 + i * 3, -41, 2.2, 3);
          });
        },
      };
    case 'thale':
      return {
        ...base,
        jacket: '#4f7a3a',
        coat: '#3f6a2f',
        trousers: '#5f6b3a',
        skin: '#b07a52',
        hair: '#3a2416',
        headgear: 'ranger',
        headColor: '#7a6a3e',
        headTrim: p.primary,
        weapon: 'rifle',
        extra: (ctx) => {
          // leafy sprig on the hat
          ellipse(ctx, -3, -63, 3, 1.6, '#7cbc4e');
          ellipse(ctx, -6, -62, 2.4, 1.4, '#5a9a3a');
        },
      };
    case 'okal':
      return {
        ...base,
        jacket: '#f3e6c4',
        coat: '#efe0b8',
        trousers: '#e6d4a8',
        boots: '#5a3a1a',
        skin: '#7a4a2e',
        hair: '#1d1410',
        headgear: 'bun',
        extra: (ctx) => {
          // sunglasses + gold earring + gold lapel line
          ctx.fillStyle = '#1a1412';
          ctx.fillRect(4, -55.5, 6.5, 2.8);
          circle(ctx, 0.8, -48.5, 1.4, '#f7d36a');
          ctx.strokeStyle = '#d4a52a';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(-2, -46);
          ctx.lineTo(3, -34);
          ctx.stroke();
        },
      };
    case 'vasco':
      return {
        ...base,
        coat: '#0d4a50',
        jacket: '#0d4a50',
        trousers: '#1d2f3f',
        skin: '#c98d62',
        hair: '#5a5048',
        headgear: 'navalcap',
        headColor: '#f1ede2',
        headTrim: '#0d4a50',
        facial: 'beard',
        weapon: 'pistol',
        extra: (ctx) => {
          for (let i = 0; i < 3; i++) circle(ctx, 4.5, -42 + i * 5, 1.1, '#f2cf5a');
          // lucky coin on a cord
          ctx.strokeStyle = '#c8a24a';
          ctx.lineWidth = 0.8;
          ctx.beginPath();
          ctx.moveTo(-1, -46);
          ctx.lineTo(1, -40);
          ctx.stroke();
          circle(ctx, 1, -39, 1.8, '#f7d36a', '#8a6410', 0.7);
        },
      };
    case 'sarn':
      return {
        ...base,
        coat: '#dfe3ee',
        jacket: '#dfe3ee',
        trousers: '#3b3f52',
        skin: '#eccdb0',
        hair: '#1e1a2a',
        headgear: 'swept',
        weapon: 'pistol',
        extra: (ctx) => {
          // visor glasses + glowing collar + drone
          ctx.fillStyle = rgba(p.accent, 0.9);
          ctx.fillRect(3.5, -55, 7.5, 2.4);
          ctx.fillStyle = p.primary;
          ctx.fillRect(-6, -47.5, 12, 3);
          ctx.fillStyle = p.accent;
          ctx.fillRect(-5, -46.5, 10, 1);
          ctx.fillStyle = p.primary;
          ctx.fillRect(-6.5, -30, 13.5, 2);
          // hovering drone
          ctx.save();
          ctx.translate(-14, -66);
          ctx.beginPath();
          roundRectPath(ctx, -5, -2, 10, 4, 2);
          ctx.fillStyle = '#4b4f63';
          ctx.fill();
          ctx.strokeStyle = p.ink;
          ctx.lineWidth = 1;
          ctx.stroke();
          ctx.fillStyle = rgba(p.accent, 0.6);
          ctx.fillRect(-8, -3.5, 5, 1);
          ctx.fillRect(3, -3.5, 5, 1);
          circle(ctx, 0, 1, 1.2, p.accent);
          ctx.restore();
        },
      };
    case 'kastrin':
      return {
        ...base,
        jacket: '#5b4a3c',
        trousers: '#3e3632',
        skin: '#c49a74',
        hair: '#3b302b',
        headgear: 'hardhat',
        headColor: '#e0a030',
        facial: 'stubble',
        scarf: p.secondary,
        weapon: 'rifle',
        extra: (ctx) => {
          // hi-vis stripes + lamp pin
          ctx.fillStyle = p.secondary;
          ctx.fillRect(-6, -36, 13, 2);
          ctx.fillStyle = '#d9d2c4';
          ctx.fillRect(-6, -33, 13, 1);
          circle(ctx, -2, -41, 1.8, '#ffd57a', p.ink, 0.8);
          ctx.fillStyle = rgba('#ffd57a', 0.35);
          ctx.beginPath();
          ctx.arc(-2, -41, 3.6, 0, Math.PI * 2);
          ctx.fill();
        },
      };
    case 'hask':
      return {
        ...base,
        jacket: '#7a7f86',
        coat: '#6e737a',
        trousers: '#5a5e64',
        skin: '#efd2bc',
        hair: '#c9b48a',
        headgear: 'alpinecap',
        headColor: '#5a5e64',
        headTrim: p.primary,
        weapon: 'pistol',
        extra: (ctx) => {
          // orange collar tabs + ledger at the hip + feather
          ctx.fillStyle = p.primary;
          ctx.fillRect(-5, -46, 4, 2.6);
          ctx.fillStyle = '#5a3a1a';
          ctx.fillRect(-11, -30, 6, 8);
          ctx.fillStyle = '#e8dcc0';
          ctx.fillRect(-10, -29, 4, 6);
          ctx.strokeStyle = '#f6f3ee';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(-5, -61);
          ctx.quadraticCurveTo(-10, -66, -12, -63);
          ctx.stroke();
        },
      };
  }
}

/** Small faction armband / patch for squads. */
export function squadPatch(ctx: Ctx, art: FactionArt, x: number, y: number): void {
  ctx.save();
  ctx.translate(x, y);
  drawInsignia(ctx, art.kit.emblem, 2.6, art.palette, art.palette.accent, art.palette.ink);
  ctx.restore();
}
