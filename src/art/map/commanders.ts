// Personal field figures for the eight commanders. Each is one larger figure with a
// signature silhouette, on a gold command ring with a gold rank star.
import type { CommanderId } from '@/game/types';
import { COMMANDERS } from '@/game/data/commanders';
import { FACTION_ART, type FactionArt } from '@/art/factionArt';
import type { MapPose } from '@/art/api';
import { drawFigure, headgearFor, type FigureSpec } from './figures';
import {
  type Ctx,
  TAU,
  GOLD,
  GOLD_DARK,
  METAL_DARK,
  METAL_LIGHT,
  alpha,
  circle,
  darken,
  ellipse,
  glowStroke,
  goldStar,
  lighten,
  mix,
  normalised,
  poly,
  rrect,
  softShadow,
  vgrad,
} from './util';

function baseSpec(art: FactionArt, skin: string): FigureSpec {
  const p = art.palette;
  return {
    skin,
    ink: p.ink,
    jacket: p.primary,
    jacketLight: p.light,
    jacketShade: p.shade,
    pants: mix(p.cloth, p.ink, 0.3),
    boots: '#1f1a18',
    backpack: null,
    weapon: 'none',
  };
}

function peakedCap(ctx: Ctx, hx: number, hy: number, crown: string, band: string, ink: string, badge: string): void {
  // crown
  ctx.beginPath();
  ctx.moveTo(hx - 7.5, hy - 3);
  ctx.quadraticCurveTo(hx - 8.5, hy - 10, hx, hy - 9.6);
  ctx.quadraticCurveTo(hx + 8.5, hy - 9.5, hx + 7, hy - 3);
  ctx.closePath();
  ctx.fillStyle = vgrad(ctx, hy - 10, hy - 3, [
    [0, lighten(crown, 0.25)],
    [1, darken(crown, 0.15)],
  ]);
  ctx.fill();
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.3;
  ctx.stroke();
  ctx.fillStyle = band;
  ctx.fillRect(hx - 7.2, hy - 4.6, 14, 2.2);
  // visor
  poly(ctx, [hx + 1, hy - 2.6, hx + 10, hy - 1.6, hx + 7, hy - 0.4, hx, hy - 1.4]);
  ctx.fillStyle = '#16181c';
  ctx.fill();
  ctx.stroke();
  circle(ctx, hx + 1.5, hy - 6.4, 1.6);
  ctx.fillStyle = badge;
  ctx.fill();
}

function spec(id: CommanderId, art: FactionArt, phase: number): FigureSpec {
  const p = art.palette;
  switch (id) {
    case 'calloway':
      return {
        ...baseSpec(art, '#f1c7a5'),
        hair: { color: '#6b3e22', style: 'ponytail' },
        coat: { color: darken(p.primary, 0.05), length: 'knee', collar: p.secondary, trim: GOLD },
        arm: 'point',
        headgear: (ctx, hx, hy) => {
          // tanker cap with goggles
          ctx.beginPath();
          ctx.ellipse(hx - 0.5, hy - 2.2, 7.2, 5.8, 0, Math.PI, 0);
          ctx.closePath();
          ctx.fillStyle = vgrad(ctx, hy - 8, hy - 2, [
            [0, lighten(p.secondary, 0.25)],
            [1, p.secondary],
          ]);
          ctx.fill();
          ctx.strokeStyle = p.ink;
          ctx.lineWidth = 1.3;
          ctx.stroke();
          ctx.fillStyle = '#5a3a22';
          ctx.fillRect(hx - 7, hy - 4.8, 14, 1.6);
          for (const gx of [hx - 1, hx + 4]) {
            circle(ctx, gx, hy - 5.6, 2.3);
            ctx.fillStyle = p.accent;
            ctx.fill();
            ctx.strokeStyle = p.ink;
            ctx.lineWidth = 1;
            ctx.stroke();
          }
        },
        torsoDeco: (ctx, y) => {
          // epaulette + binoculars on a strap
          ctx.fillStyle = GOLD;
          ctx.fillRect(-6.5, y - 0.6, 6, 2);
          ctx.strokeStyle = '#3b2616';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(-5, y + 1);
          ctx.lineTo(3, y + 9);
          ctx.stroke();
          rrect(ctx, 1.5, y + 7.5, 5, 3.2, 1);
          ctx.fillStyle = '#2e3036';
          ctx.fill();
        },
      };
    case 'vehl':
      return {
        ...baseSpec(art, '#f6d6bd'),
        build: 1.12,
        hair: { color: '#d9dde3', style: 'short' },
        beard: '#eef2f6',
        coat: { color: p.primary, length: 'shin', collar: p.secondary, trim: p.secondary },
        arm: 'hold',
        headgear: (ctx, hx, hy) => peakedCap(ctx, hx, hy, p.shade, p.secondary, p.ink, p.accent),
        held: (ctx, hx, hy) => {
          // walking cane / sabre
          ctx.strokeStyle = p.ink;
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          ctx.moveTo(hx + 1, hy);
          ctx.lineTo(hx + 4, hy + 24);
          ctx.stroke();
          ctx.strokeStyle = '#5b3b22';
          ctx.lineWidth = 1.4;
          ctx.stroke();
          circle(ctx, hx + 0.6, hy - 0.8, 1.8);
          ctx.fillStyle = METAL_LIGHT;
          ctx.fill();
        },
        torsoDeco: (ctx, y) => {
          // fur mantle over the shoulders
          ctx.beginPath();
          ctx.ellipse(0, y + 1.4, 8.5, 3.6, 0, 0, TAU);
          ctx.fillStyle = '#f4f7fb';
          ctx.fill();
          ctx.strokeStyle = alpha('#7fa6d6', 0.9);
          ctx.lineWidth = 1;
          ctx.stroke();
          // medals
          ctx.fillStyle = GOLD;
          for (const mx of [2, 4.5]) {
            circle(ctx, mx, y + 7, 1.2);
            ctx.fill();
          }
        },
      };
    case 'thale':
      return {
        ...baseSpec(art, '#a8704a'),
        hair: { color: '#2b1a10', style: 'braid' },
        coat: { color: mix(p.primary, p.cloth, 0.35), length: 'hip', trim: p.secondary },
        weapon: 'rifle',
        headgear: (ctx, hx, hy) => {
          // wide-brim ranger hat with pinched crown
          ellipse(ctx, hx, hy - 3.6, 11.5, 2.8);
          ctx.fillStyle = '#9c7f4c';
          ctx.fill();
          ctx.strokeStyle = p.ink;
          ctx.lineWidth = 1.3;
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(hx - 5.5, hy - 4);
          ctx.lineTo(hx - 4.5, hy - 10);
          ctx.lineTo(hx, hy - 8.6);
          ctx.lineTo(hx + 4.5, hy - 10);
          ctx.lineTo(hx + 5.5, hy - 4);
          ctx.closePath();
          ctx.fillStyle = '#b89a64';
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = p.primary;
          ctx.fillRect(hx - 5.4, hy - 5.8, 10.8, 1.8);
        },
        torsoDeco: (ctx, y) => {
          // leafy shoulder tuft + a sprout badge
          ctx.fillStyle = '#356f2c';
          ellipse(ctx, -4, y + 1, 4.5, 2.6, -0.4);
          ctx.fill();
          ctx.fillStyle = '#7fd06a';
          ellipse(ctx, -3, y, 2.8, 1.6, -0.4);
          ctx.fill();
          ctx.fillStyle = p.accent;
          circle(ctx, 3, y + 5, 1.3);
          ctx.fill();
        },
      };
    case 'okal': {
      const sway = Math.sin(phase * TAU) * 2;
      return {
        ...baseSpec(art, '#7d4f33'),
        hair: { color: '#1a1414', style: 'bun' },
        jacket: p.secondary,
        jacketLight: '#ffffff',
        jacketShade: darken(p.secondary, 0.2),
        pants: lighten(p.secondary, 0.1),
        boots: '#3b2a12',
        coat: { color: p.secondary, length: 'knee', collar: p.primary, trim: GOLD },
        arm: 'hold',
        face: (ctx, hx, hy) => {
          rrect(ctx, hx + 0.5, hy - 2, 7, 2.6, 1);
          ctx.fillStyle = '#1b1b22';
          ctx.fill();
          ctx.fillStyle = 'rgba(255,255,255,0.6)';
          ctx.fillRect(hx + 2, hy - 1.6, 2, 0.7);
          circle(ctx, hx - 1.4, hy + 2.6, 0.9);
          ctx.fillStyle = GOLD;
          ctx.fill();
        },
        headBehind: (ctx, hx, hy) => {
          // flowing silk scarf
          ctx.beginPath();
          ctx.moveTo(hx - 2, hy + 6);
          ctx.quadraticCurveTo(hx - 12, hy + 6 + sway, hx - 20, hy + 2 - sway);
          ctx.quadraticCurveTo(hx - 14, hy + 10 + sway, hx - 2, hy + 9);
          ctx.closePath();
          ctx.fillStyle = p.accent;
          ctx.fill();
          ctx.strokeStyle = p.ink;
          ctx.lineWidth = 1.1;
          ctx.stroke();
        },
        held: (ctx, hx, hy) => {
          // tablet with a glowing ledger
          rrect(ctx, hx - 1, hy - 7, 6.5, 9, 1.2);
          ctx.fillStyle = '#1d2228';
          ctx.fill();
          ctx.strokeStyle = p.ink;
          ctx.lineWidth = 1;
          ctx.stroke();
          ctx.beginPath();
          ctx.rect(hx, hy - 6, 4.5, 7);
          ctx.fillStyle = alpha(p.accent, 0.85);
          ctx.fill();
        },
      };
    }
    case 'vasco':
      return {
        ...baseSpec(art, '#c98f68'),
        build: 1.38,
        hair: { color: '#7a7a7a', style: 'short' },
        beard: '#55524f',
        coat: { color: p.shade, length: 'knee', collar: p.secondary, trim: GOLD },
        arm: 'hold',
        headgear: (ctx, hx, hy) => peakedCap(ctx, hx, hy, p.secondary, p.primary, p.ink, GOLD),
        held: (ctx, hx, hy) => {
          // brass spyglass
          ctx.save();
          ctx.translate(hx, hy);
          ctx.rotate(-0.25);
          rrect(ctx, -2, -1.8, 13, 3.6, 1.2);
          ctx.fillStyle = vgrad(ctx, -2, 2, [
            [0, '#ffe39a'],
            [1, GOLD_DARK],
          ]);
          ctx.fill();
          ctx.strokeStyle = p.ink;
          ctx.lineWidth = 1;
          ctx.stroke();
          ctx.fillStyle = '#6b4a1a';
          ctx.fillRect(4, -2, 1.4, 4);
          ctx.restore();
        },
        torsoDeco: (ctx, y) => {
          ctx.fillStyle = GOLD;
          for (let i = 0; i < 3; i++) {
            circle(ctx, 3, y + 3 + i * 3.6, 0.95);
            ctx.fill();
          }
          ctx.fillRect(-8, y - 0.4, 6, 2);
        },
      };
    case 'sarn':
      return {
        ...baseSpec(art, '#f1c7a5'),
        build: 0.9,
        hair: { color: '#2a2533', style: 'swept' },
        jacket: p.shade,
        jacketLight: p.primary,
        jacketShade: darken(p.shade, 0.3),
        coat: { color: '#ecebf3', length: 'shin', collar: p.primary, trim: p.primary },
        arm: 'down',
        face: (ctx, hx, hy) => {
          ctx.beginPath();
          ctx.moveTo(hx + 0.5, hy - 1);
          ctx.lineTo(hx + 7, hy - 1);
          ctx.lineCap = 'round';
          glowStroke(ctx, p.accent, 1.1);
        },
        torsoDeco: (ctx, y) => {
          ctx.beginPath();
          ctx.moveTo(-2, y + 3);
          ctx.lineTo(-2, y + 12);
          glowStroke(ctx, p.accent, 0.6);
        },
      };
    case 'kastrin':
      return {
        ...baseSpec(art, '#c98f68'),
        build: 1.15,
        hair: { color: '#3a2a22', style: 'short' },
        beard: '#3a2a22',
        coat: { color: p.primary, length: 'knee', collar: p.cloth, trim: p.secondary },
        arm: 'raise',
        headBehind: (ctx, hx, hy) => {
          // hood down around the neck
          ellipse(ctx, hx - 3, hy + 6, 7, 3.6);
          ctx.fillStyle = p.cloth;
          ctx.fill();
          ctx.strokeStyle = p.ink;
          ctx.lineWidth = 1.2;
          ctx.stroke();
        },
        held: (ctx, hx, hy) => {
          // the Lamplighter's lantern
          const flick = 0.75 + 0.25 * Math.sin(phase * TAU * 3) * Math.sin(phase * TAU * 1.7 + 1);
          const g = ctx.createRadialGradient(hx + 1, hy + 6, 1, hx + 1, hy + 6, 13);
          g.addColorStop(0, `rgba(255,214,120,${0.75 * flick})`);
          g.addColorStop(0.5, `rgba(255,140,40,${0.3 * flick})`);
          g.addColorStop(1, 'rgba(255,120,30,0)');
          ctx.fillStyle = g;
          circle(ctx, hx + 1, hy + 6, 13);
          ctx.fill();
          ctx.strokeStyle = p.ink;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(hx, hy);
          ctx.lineTo(hx + 1, hy + 2.5);
          ctx.stroke();
          rrect(ctx, hx - 2.6, hy + 2.5, 7, 8, 1.6);
          ctx.fillStyle = `rgba(255,${Math.round(190 + 50 * flick)},110,1)`;
          ctx.fill();
          ctx.strokeStyle = p.ink;
          ctx.lineWidth = 1.2;
          ctx.stroke();
          ctx.fillStyle = METAL_DARK;
          ctx.fillRect(hx - 3, hy + 2, 8, 1.6);
          ctx.fillRect(hx - 3, hy + 9.6, 8, 1.6);
        },
        torsoDeco: (ctx, y) => {
          // welded shoulder plate
          poly(ctx, [-8, y - 1, 1, y - 2.5, 2, y + 3, -8.5, y + 4]);
          ctx.fillStyle = '#7b7d76';
          ctx.fill();
          ctx.strokeStyle = p.ink;
          ctx.lineWidth = 1;
          ctx.stroke();
          ctx.fillStyle = '#2a2324';
          circle(ctx, -6, y + 1, 0.7);
          ctx.fill();
          circle(ctx, -0.5, y, 0.7);
          ctx.fill();
          ctx.fillStyle = p.secondary;
          ctx.fillRect(-6.5, y + 10, 13, 1.6);
        },
      };
    case 'hask': {
      const hg = headgearFor(art, 'alpinecap');
      return {
        ...baseSpec(art, '#f6d6bd'),
        hair: { color: '#9a9aa0', style: 'bob' },
        coat: { color: p.primary, length: 'knee', collar: p.secondary, trim: p.secondary },
        arm: 'raise',
        headgear: hg.front,
        held: (ctx, hx, hy) => {
          // rangefinder binoculars at her eyes
          rrect(ctx, hx - 2, hy - 4.5, 8, 3.4, 1.2);
          ctx.fillStyle = '#2e3036';
          ctx.fill();
          ctx.strokeStyle = p.ink;
          ctx.lineWidth = 1;
          ctx.stroke();
          circle(ctx, hx + 6, hy - 2.8, 1.2);
          ctx.fillStyle = GOLD;
          ctx.fill();
        },
        torsoDeco: (ctx, y) => {
          ctx.strokeStyle = p.secondary;
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          for (const d of [0, 3]) {
            ctx.moveTo(-4, y + 4 + d);
            ctx.lineTo(0, y + 6.5 + d);
            ctx.lineTo(4, y + 4 + d);
          }
          ctx.stroke();
          // ledger under the arm
          rrect(ctx, -9.5, y + 5, 5, 7, 0.8);
          ctx.fillStyle = '#7a2b22';
          ctx.fill();
          ctx.strokeStyle = p.ink;
          ctx.lineWidth = 1;
          ctx.stroke();
        },
      };
    }
  }
}

function drone(ctx: Ctx, x: number, y: number, art: FactionArt, phase: number): void {
  const p = art.palette;
  softShadow(ctx, x, 34, 8, 2, 0.18);
  const by = y + Math.sin(phase * TAU) * 2.2;
  for (const dx of [-7, 7]) {
    ctx.strokeStyle = p.ink;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(x, by);
    ctx.lineTo(x + dx, by - 2.5);
    ctx.stroke();
    ellipse(ctx, x + dx, by - 3.5, 4.5 * Math.abs(Math.cos(phase * TAU * 2 + dx)) + 1, 1.2);
    ctx.fillStyle = 'rgba(220,225,235,0.6)';
    ctx.fill();
  }
  rrect(ctx, x - 4.5, by - 2, 9, 5, 2);
  ctx.fillStyle = vgrad(ctx, by - 2, by + 3, [
    [0, '#f4f2fa'],
    [1, darken(p.secondary, 0.25)],
  ]);
  ctx.fill();
  ctx.strokeStyle = p.ink;
  ctx.lineWidth = 1.2;
  ctx.stroke();
  circle(ctx, x + 2, by + 0.5, 1.4);
  ctx.fillStyle = (phase * 4) % 1 < 0.5 ? p.accent : darken(p.accent, 0.4);
  ctx.fill();
}

export function drawCommanderMapUnit(ctx: Ctx, commander: CommanderId, size: number, pose: MapPose, phase: number): void {
  const def = COMMANDERS[commander];
  const art = FACTION_ART[def.faction];
  const ph = ((phase % 1) + 1) % 1;
  normalised(ctx, size, () => {
    softShadow(ctx, 0, 35, 24, 6, 0.34);
    // gold command ring
    ellipse(ctx, 0, 35, 25, 6.5);
    ctx.strokeStyle = alpha(GOLD_DARK, 0.9);
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.strokeStyle = alpha(GOLD, 0.95);
    ctx.lineWidth = 1.4;
    ctx.stroke();
    if (commander === 'sarn') {
      ctx.save();
      ctx.translate(28, -14);
      ctx.scale(1.5, 1.5);
      drone(ctx, 0, 0, art, ph);
      ctx.restore();
    }
    drawFigure(ctx, { ...spec(commander, art, ph), headScale: 1.3 }, -2, 35, 1.56, { pose, phase: ph });
    goldStar(ctx, -27, -28, 8);
  });
}
