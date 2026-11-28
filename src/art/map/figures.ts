// Little people: infantry squad members and the parts commanders are built from.
// A figure is drawn with its FEET at (0, 0), facing right, ~46 units tall at scale 1.
import type { FactionArt, FactionKit } from '@/art/factionArt';
import type { MapPose } from '@/art/api';
import { type Ctx, TAU, circle, darken, ellipse, glowStroke, lighten, mix, poly, rrect, vgrad } from './util';

export const SKINS = ['#f1c7a5', '#c98f68', '#a8704a', '#7d4f33', '#f6d6bd', '#5e3a24', '#e0b088'];

export type Weapon = 'rifle' | 'launcher' | 'pistol' | 'none';
export type FrontArm = 'weapon' | 'point' | 'down' | 'hold' | 'raise';

export interface FigureSpec {
  skin: string;
  ink: string;
  jacket: string;
  jacketLight: string;
  jacketShade: string;
  pants: string;
  boots: string;
  /** Torso width multiplier. */
  build?: number;
  /** Head size multiplier (chunkier heads read better at small sizes). */
  headScale?: number;
  coat?: { color: string; length: 'hip' | 'knee' | 'shin'; collar?: string; trim?: string };
  hair?: { color: string; style: 'ponytail' | 'bun' | 'braid' | 'short' | 'bob' | 'swept' | 'none' };
  beard?: string;
  backpack?: string | null;
  headBehind?: (ctx: Ctx, hx: number, hy: number) => void;
  headgear?: (ctx: Ctx, hx: number, hy: number) => void;
  face?: (ctx: Ctx, hx: number, hy: number) => void;
  weapon: Weapon;
  arm?: FrontArm;
  /** Draw a held item; (hx, hy) = hand position. */
  held?: (ctx: Ctx, hx: number, hy: number) => void;
  /** Extra torso decoration (medals, scarf, plate). */
  torsoDeco?: (ctx: Ctx, shY: number) => void;
}

export interface FigurePose {
  pose: MapPose;
  phase: number;
  kneel?: boolean;
}

function limb(ctx: Ctx, x0: number, y0: number, x1: number, y1: number, w: number, fill: string, ink: string): void {
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x1, y1);
  ctx.strokeStyle = ink;
  ctx.lineWidth = w + 2.2;
  ctx.stroke();
  ctx.strokeStyle = fill;
  ctx.lineWidth = w;
  ctx.stroke();
}

function leg(ctx: Ctx, s: FigureSpec, hipX: number, hipY: number, kneeX: number, kneeY: number, footX: number, footY: number, back: boolean): void {
  const pants = back ? darken(s.pants, 0.22) : s.pants;
  limb(ctx, hipX, hipY, kneeX, kneeY, 5.4, pants, s.ink);
  limb(ctx, kneeX, kneeY, footX, footY - 1.5, 5, pants, s.ink);
  // boot
  rrect(ctx, footX - 3, footY - 3.6, 8, 4, 1.6);
  ctx.fillStyle = back ? darken(s.boots, 0.2) : s.boots;
  ctx.fill();
  ctx.strokeStyle = s.ink;
  ctx.lineWidth = 1.3;
  ctx.stroke();
}

/** Draw one figure at (x, y) = feet. */
export function drawFigure(ctx: Ctx, s: FigureSpec, x: number, y: number, scale: number, fp: FigurePose): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.lineJoin = 'round';
  const t = fp.phase * TAU;
  const moving = fp.pose === 'move';
  const swing = moving ? Math.sin(t) : 0;
  const bob = moving ? -Math.abs(Math.cos(t)) * 1.4 : Math.sin(t) * 0.35;
  const b = s.build ?? 1;
  const kneel = !!fp.kneel;
  const drop = kneel ? 6 : 0;
  const hipY = -17 + drop + bob;
  const shY = -31 + drop + bob;
  const hs = s.headScale ?? 1;
  const hx = 1.2;
  const hy = -39 - (hs - 1) * 5 + drop + bob;
  const withHead = (fn: () => void) => {
    ctx.save();
    ctx.translate(hx, hy);
    ctx.scale(hs, hs);
    ctx.translate(-hx, -hy);
    fn();
    ctx.restore();
  };

  // legs
  if (kneel) {
    leg(ctx, s, -1, hipY, -4, -1.5, -11, 0, true); // back knee down
    leg(ctx, s, 1, hipY, 8, hipY + 1, 8, 0, false);
  } else {
    const a = swing * 0.55;
    const L = 8.5;
    const kneeB = [-Math.sin(-a) * L, hipY + Math.cos(a) * L];
    const footB = [kneeB[0] - Math.sin(-a) * 7 + (moving ? -1 : 0), 0];
    leg(ctx, s, -0.5, hipY, kneeB[0], kneeB[1], footB[0] - 1, footB[1], true);
    const kneeF = [Math.sin(a) * L, hipY + Math.cos(a) * L];
    const footF = [kneeF[0] + Math.sin(a) * 7, 0];
    leg(ctx, s, 0.8, hipY, kneeF[0] + 0.8, kneeF[1], footF[0] + 1, footF[1], false);
  }

  // backpack
  if (s.backpack !== null) {
    rrect(ctx, -11.5 * b, shY + 1.5, 7, 12, 2.4);
    ctx.fillStyle = s.backpack ?? mix(s.pants, '#6b5a3a', 0.4);
    ctx.fill();
    ctx.strokeStyle = s.ink;
    ctx.lineWidth = 1.4;
    ctx.stroke();
  }

  withHead(() => {
  if (s.headBehind) s.headBehind(ctx, hx, hy);
  // ponytail / braid behind the head
  if (s.hair && (s.hair.style === 'ponytail' || s.hair.style === 'braid')) {
    const sway = moving ? Math.sin(t + 1) * 1.5 : Math.sin(t) * 0.6;
    ctx.beginPath();
    ctx.moveTo(hx - 4, hy - 2);
    ctx.quadraticCurveTo(hx - 10, hy + 1, hx - 9 + sway, hy + (s.hair.style === 'braid' ? 11 : 7));
    ctx.lineWidth = s.hair.style === 'braid' ? 3.4 : 4.2;
    ctx.strokeStyle = s.ink;
    ctx.stroke();
    ctx.lineWidth = s.hair.style === 'braid' ? 2 : 2.8;
    ctx.strokeStyle = s.hair.color;
    ctx.stroke();
  }
  });

  // coat (behind the torso, over the legs)
  if (s.coat) {
    const bottom = s.coat.length === 'hip' ? -12 : s.coat.length === 'knee' ? -6 + drop * 0.5 : -2 + drop * 0.5;
    const flare = moving ? swing * 1.5 : 0;
    poly(ctx, [-6.5 * b, shY + 1, 6.5 * b, shY + 1, 8.5 * b + flare, bottom + bob, -9 * b - flare, bottom + bob]);
    ctx.fillStyle = vgrad(ctx, shY, bottom, [
      [0, lighten(s.coat.color, 0.2)],
      [1, darken(s.coat.color, 0.25)],
    ]);
    ctx.fill();
    ctx.strokeStyle = s.ink;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    if (s.coat.trim) {
      ctx.beginPath();
      ctx.moveTo(4.5 * b, shY + 3);
      ctx.lineTo(6.5 * b + flare, bottom + bob - 1);
      ctx.strokeStyle = s.coat.trim;
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }
  }

  // torso
  rrect(ctx, -6.2 * b, shY, 12.4 * b, 16.5, 4);
  ctx.fillStyle = vgrad(ctx, shY, shY + 16.5, [
    [0, s.jacketLight],
    [0.45, s.jacket],
    [1, s.jacketShade],
  ]);
  ctx.fill();
  ctx.strokeStyle = s.ink;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // belt
  ctx.fillStyle = darken(s.pants, 0.45);
  ctx.fillRect(-6 * b, shY + 12.4, 12 * b, 2.3);
  ctx.fillStyle = '#d8c27a';
  ctx.fillRect(1.5, shY + 12.6, 2, 1.9);
  if (s.coat?.collar) {
    poly(ctx, [-6 * b, shY + 0.5, 6 * b, shY + 0.5, 3, shY + 4.5, -3, shY + 4.5]);
    ctx.fillStyle = s.coat.collar;
    ctx.fill();
    ctx.strokeStyle = s.ink;
    ctx.lineWidth = 1.1;
    ctx.stroke();
  }
  if (s.torsoDeco) s.torsoDeco(ctx, shY);

  // head
  withHead(() => {
  circle(ctx, hx, hy, 6.2);
  ctx.fillStyle = vgrad(ctx, hy - 6, hy + 6, [
    [0, lighten(s.skin, 0.15)],
    [1, darken(s.skin, 0.12)],
  ]);
  ctx.fill();
  ctx.strokeStyle = s.ink;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // hair cap for bare heads
  if (s.hair && s.hair.style !== 'none') {
    ctx.save();
    circle(ctx, hx, hy, 6.2);
    ctx.clip();
    ctx.fillStyle = s.hair.color;
    if (s.hair.style === 'bob') {
      ctx.fillRect(hx - 7, hy - 7, 14, 5);
      ctx.fillRect(hx - 7, hy - 7, 5, 11);
    } else if (s.hair.style === 'swept') {
      poly(ctx, [hx - 7, hy - 7, hx + 7, hy - 7, hx + 7, hy - 3.5, hx + 2, hy - 2.5, hx - 4, hy - 1, hx - 7, hy + 2]);
      ctx.fill();
    } else {
      ctx.fillRect(hx - 7, hy - 7, 14, 4);
      ctx.fillRect(hx - 7, hy - 7, 4.5, 8);
    }
    ctx.restore();
    if (s.hair.style === 'bun') {
      circle(ctx, hx - 4.5, hy - 5, 2.8);
      ctx.fillStyle = s.hair.color;
      ctx.fill();
      ctx.strokeStyle = s.ink;
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
  }
  // ear + eye
  circle(ctx, hx - 1.2, hy + 0.3, 1.4);
  ctx.fillStyle = darken(s.skin, 0.12);
  ctx.fill();
  circle(ctx, hx + 3.8, hy - 0.4, 0.95);
  ctx.fillStyle = s.ink;
  ctx.fill();
  if (s.beard) {
    ctx.beginPath();
    ctx.moveTo(hx - 2.5, hy + 1);
    ctx.quadraticCurveTo(hx + 1, hy + 8.5, hx + 6.2, hy + 2);
    ctx.quadraticCurveTo(hx + 3.5, hy + 3, hx - 2.5, hy + 1);
    ctx.fillStyle = s.beard;
    ctx.fill();
    ctx.strokeStyle = s.ink;
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  if (s.face) s.face(ctx, hx, hy);
  if (s.headgear) s.headgear(ctx, hx, hy);
  });

  // front arm + weapon
  const sx = 1;
  const sy = shY + 3;
  const arm = s.arm ?? 'weapon';
  const sway = moving ? Math.sin(t * 2) * 0.6 : Math.sin(t) * 0.4;
  if (s.weapon === 'rifle') {
    drawRifle(ctx, -4.5, sy + 4.2 + sway, s.ink);
    limb(ctx, sx, sy, 8.5, sy + 6 + sway, 4, s.jacket, s.ink);
    circle(ctx, 9, sy + 6 + sway, 1.9);
    ctx.fillStyle = s.skin;
    ctx.fill();
  } else if (s.weapon === 'launcher') {
    drawLauncher(ctx, -14, shY - 4 + sway * 0.5, s.ink, mix(s.pants, '#6b6f3a', 0.5));
    limb(ctx, sx, sy, 6, shY - 1 + sway * 0.5, 4, s.jacket, s.ink);
    circle(ctx, 6.5, shY - 0.6 + sway * 0.5, 1.9);
    ctx.fillStyle = s.skin;
    ctx.fill();
  } else {
    let hxp = 7;
    let hyp = sy + 10;
    if (arm === 'point' || s.weapon === 'pistol') {
      hxp = 13.5;
      hyp = sy - 1.5;
    } else if (arm === 'hold') {
      hxp = 9.5;
      hyp = sy + 5;
    } else if (arm === 'raise') {
      hxp = 10;
      hyp = sy - 9;
    }
    hyp += sway;
    limb(ctx, sx, sy, hxp, hyp, 4, s.coat?.color ?? s.jacket, s.ink);
    if (s.weapon === 'pistol') {
      ctx.fillStyle = '#2e3036';
      ctx.fillRect(hxp, hyp - 1.8, 5, 2.4);
      ctx.fillRect(hxp, hyp - 1, 2, 3.5);
    }
    circle(ctx, hxp, hyp, 1.9);
    ctx.fillStyle = s.skin;
    ctx.fill();
    ctx.strokeStyle = s.ink;
    ctx.lineWidth = 0.8;
    ctx.stroke();
    if (s.held) s.held(ctx, hxp, hyp);
  }
  ctx.restore();
}

function drawRifle(ctx: Ctx, x: number, y: number, ink: string): void {
  // stock + body + barrel
  poly(ctx, [x, y - 1.2, x + 4, y - 2.2, x + 17, y - 2.2, x + 17, y + 0.6, x + 8, y + 0.6, x + 7, y + 3.8, x + 5, y + 3.8, x + 4.6, y + 0.6, x + 1, y + 2]);
  ctx.fillStyle = '#34373d';
  ctx.fill();
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.1;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x + 17, y - 1.1);
  ctx.lineTo(x + 24, y - 1.1);
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = '#25272c';
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.fillRect(x + 5, y - 2, 10, 0.8);
}

function drawLauncher(ctx: Ctx, x: number, y: number, ink: string, tube: string): void {
  // rear flare
  poly(ctx, [x - 3, y - 4.4, x + 1, y - 3, x + 1, y + 3, x - 3, y + 4.4]);
  ctx.fillStyle = darken(tube, 0.3);
  ctx.fill();
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.2;
  ctx.stroke();
  rrect(ctx, x, y - 3.1, 30, 6.2, 1.5);
  ctx.fillStyle = vgrad(ctx, y - 3, y + 3, [
    [0, lighten(tube, 0.3)],
    [1, darken(tube, 0.25)],
  ]);
  ctx.fill();
  ctx.stroke();
  // sight
  ctx.fillStyle = '#2e3036';
  ctx.fillRect(x + 16, y - 5.5, 4, 2.6);
  // warhead
  poly(ctx, [x + 30, y - 3.6, x + 35, y - 2.4, x + 38.5, y, x + 35, y + 2.4, x + 30, y + 3.6]);
  ctx.fillStyle = '#c4492f';
  ctx.fill();
  ctx.stroke();
}

// --- Headgear per faction kit -------------------------------------------------------

export function headgearFor(art: FactionArt, kind: FactionKit['headgear']): {
  behind?: (ctx: Ctx, hx: number, hy: number) => void;
  front: (ctx: Ctx, hx: number, hy: number) => void;
} {
  const p = art.palette;
  const ink = p.ink;
  switch (kind) {
    case 'helmet':
      return {
        front: (ctx, hx, hy) => {
          ctx.beginPath();
          ctx.ellipse(hx - 0.3, hy - 1.2, 7.6, 6.6, 0, Math.PI, 0);
          ctx.lineTo(hx + 8.4, hy - 0.4);
          ctx.lineTo(hx - 8.8, hy - 0.4);
          ctx.closePath();
          ctx.fillStyle = vgrad(ctx, hy - 8, hy, [
            [0, lighten(p.shade, 0.35)],
            [1, darken(p.shade, 0.15)],
          ]);
          ctx.fill();
          ctx.strokeStyle = ink;
          ctx.lineWidth = 1.4;
          ctx.stroke();
          ctx.fillStyle = p.accent;
          ctx.fillRect(hx - 1, hy - 5.4, 3, 2.2);
        },
      };
    case 'furhood':
      return {
        behind: (ctx, hx, hy) => {
          circle(ctx, hx - 1, hy - 0.6, 8.6);
          ctx.fillStyle = p.shade;
          ctx.fill();
          ctx.strokeStyle = ink;
          ctx.lineWidth = 1.4;
          ctx.stroke();
        },
        front: (ctx, hx, hy) => {
          ctx.beginPath();
          ctx.arc(hx + 0.4, hy, 7.2, -2.1, 1.7);
          ctx.lineWidth = 4.6;
          ctx.strokeStyle = ink;
          ctx.stroke();
          ctx.lineWidth = 3;
          ctx.strokeStyle = p.secondary;
          ctx.stroke();
          ctx.beginPath();
          ctx.ellipse(hx - 0.6, hy - 4.6, 6.4, 3.2, 0, Math.PI, 0);
          ctx.fillStyle = p.primary;
          ctx.fill();
        },
      };
    case 'boonie':
      return {
        front: (ctx, hx, hy) => {
          const c = mix(p.cloth, p.primary, 0.25);
          ellipse(ctx, hx, hy - 3.4, 10.6, 2.6);
          ctx.fillStyle = darken(c, 0.1);
          ctx.fill();
          ctx.strokeStyle = ink;
          ctx.lineWidth = 1.3;
          ctx.stroke();
          ctx.beginPath();
          ctx.ellipse(hx, hy - 4.2, 6.2, 4.6, 0, Math.PI, 0);
          ctx.closePath();
          ctx.fillStyle = lighten(c, 0.12);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = p.secondary;
          ctx.fillRect(hx - 6, hy - 5.6, 12, 1.5);
          // leaf sprig
          ctx.fillStyle = p.light;
          ellipse(ctx, hx - 5, hy - 8, 2.4, 1.2, -0.8);
          ctx.fill();
        },
      };
    case 'wrap':
      return {
        front: (ctx, hx, hy) => {
          ctx.beginPath();
          ctx.ellipse(hx - 0.2, hy - 1.4, 7.2, 6.4, 0, Math.PI, 0);
          ctx.closePath();
          ctx.fillStyle = vgrad(ctx, hy - 8, hy, [
            [0, lighten(p.secondary, 0.2)],
            [1, darken(p.secondary, 0.12)],
          ]);
          ctx.fill();
          ctx.strokeStyle = ink;
          ctx.lineWidth = 1.3;
          ctx.stroke();
          // trailing tail of cloth
          poly(ctx, [hx - 6, hy - 2, hx - 10.5, hy + 5, hx - 7.5, hy + 6, hx - 4.5, hy]);
          ctx.fillStyle = darken(p.secondary, 0.1);
          ctx.fill();
          ctx.stroke();
          // face veil
          rrect(ctx, hx - 1, hy + 1.2, 7.6, 4.2, 1.6);
          ctx.fillStyle = darken(p.secondary, 0.06);
          ctx.fill();
          ctx.stroke();
          // goggles
          rrect(ctx, hx - 1, hy - 4.6, 7.6, 2.8, 1.2);
          ctx.fillStyle = p.accent;
          ctx.fill();
          ctx.strokeStyle = ink;
          ctx.lineWidth = 1;
          ctx.stroke();
          ctx.fillStyle = 'rgba(255,255,255,0.8)';
          ctx.fillRect(hx + 1, hy - 4.2, 2, 0.8);
        },
      };
    case 'beret':
      return {
        front: (ctx, hx, hy) => {
          ellipse(ctx, hx - 1.4, hy - 5, 7.8, 3.4, -0.18);
          ctx.fillStyle = vgrad(ctx, hy - 9, hy - 2, [
            [0, p.light],
            [1, p.shade],
          ]);
          ctx.fill();
          ctx.strokeStyle = ink;
          ctx.lineWidth = 1.3;
          ctx.stroke();
          ctx.fillStyle = p.secondary;
          ctx.fillRect(hx - 6, hy - 3.6, 11, 1.4);
          circle(ctx, hx + 3, hy - 5, 1.5);
          ctx.fillStyle = p.accent;
          ctx.fill();
        },
      };
    case 'visor':
      return {
        front: (ctx, hx, hy) => {
          circle(ctx, hx - 0.2, hy - 0.8, 7.6);
          ctx.fillStyle = vgrad(ctx, hy - 8, hy + 7, [
            [0, '#ffffff'],
            [0.5, p.secondary],
            [1, darken(p.secondary, 0.3)],
          ]);
          ctx.fill();
          ctx.strokeStyle = ink;
          ctx.lineWidth = 1.4;
          ctx.stroke();
          ctx.fillStyle = p.primary;
          ctx.fillRect(hx - 7, hy - 6, 3.2, 8);
          rrect(ctx, hx - 0.5, hy - 2.6, 8.4, 3.4, 1.6);
          ctx.fillStyle = p.accent;
          ctx.fill();
          ctx.strokeStyle = ink;
          ctx.lineWidth = 1;
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(hx + 0.5, hy - 1);
          ctx.lineTo(hx + 7, hy - 1);
          glowStroke(ctx, p.accent, 0.6);
        },
      };
    case 'gasmask':
      return {
        behind: (ctx, hx, hy) => {
          circle(ctx, hx - 1.2, hy - 0.4, 8.2);
          ctx.fillStyle = p.cloth;
          ctx.fill();
          ctx.strokeStyle = ink;
          ctx.lineWidth = 1.4;
          ctx.stroke();
        },
        front: (ctx, hx, hy) => {
          ctx.beginPath();
          ctx.ellipse(hx - 0.8, hy - 2.8, 7, 4.6, 0, Math.PI, 0);
          ctx.closePath();
          ctx.fillStyle = darken(p.cloth, 0.08);
          ctx.fill();
          ctx.strokeStyle = ink;
          ctx.lineWidth = 1.2;
          ctx.stroke();
          // mask
          poly(ctx, [hx + 0.5, hy - 3.6, hx + 6.8, hy - 2.4, hx + 7.2, hy + 3.2, hx + 3, hy + 5.6, hx + 0.2, hy + 3]);
          ctx.fillStyle = '#2b2627';
          ctx.fill();
          ctx.stroke();
          circle(ctx, hx + 4.4, hy - 0.8, 1.7);
          ctx.fillStyle = p.secondary;
          ctx.fill();
          // filter canister
          circle(ctx, hx + 6.6, hy + 4.4, 2.4);
          ctx.fillStyle = '#7b7d76';
          ctx.fill();
          ctx.strokeStyle = ink;
          ctx.lineWidth = 1;
          ctx.stroke();
        },
      };
    case 'alpinecap':
      return {
        front: (ctx, hx, hy) => {
          ctx.beginPath();
          ctx.moveTo(hx - 7, hy - 1.6);
          ctx.quadraticCurveTo(hx - 6, hy - 9.4, hx + 1, hy - 8.6);
          ctx.quadraticCurveTo(hx + 6.5, hy - 8, hx + 6.6, hy - 2.6);
          ctx.lineTo(hx + 10, hy - 1.8);
          ctx.lineTo(hx + 6.8, hy - 0.6);
          ctx.closePath();
          ctx.fillStyle = vgrad(ctx, hy - 9, hy, [
            [0, '#ffffff'],
            [1, darken(p.secondary, 0.1)],
          ]);
          ctx.fill();
          ctx.strokeStyle = ink;
          ctx.lineWidth = 1.3;
          ctx.stroke();
          ctx.fillStyle = p.primary;
          ctx.fillRect(hx - 6.6, hy - 3.4, 13, 1.7);
          // feather
          ctx.beginPath();
          ctx.moveTo(hx - 5, hy - 4);
          ctx.quadraticCurveTo(hx - 9, hy - 7, hx - 8.5, hy - 10.5);
          ctx.lineWidth = 1.6;
          ctx.strokeStyle = p.accent;
          ctx.stroke();
        },
      };
  }
}

/** Standard uniformed soldier spec for a faction (squad member `i`). */
export function soldierSpec(art: FactionArt, i: number, weapon: Weapon): FigureSpec {
  const p = art.palette;
  const hg = headgearFor(art, art.kit.headgear);
  const jacket = p.primary;
  return {
    skin: SKINS[(i * 3 + p.primary.charCodeAt(2)) % SKINS.length],
    ink: p.ink,
    jacket,
    jacketLight: p.light,
    jacketShade: p.shade,
    pants: mix(p.cloth, p.ink, 0.18),
    boots: darken(p.ink, 0.1),
    headBehind: hg.behind,
    headgear: hg.front,
    weapon,
    headScale: 1.14,
    backpack: mix(p.cloth, '#6b5a3a', 0.3),
    torsoDeco:
      art.kit.trim === 'chevron'
        ? (ctx, y) => {
            ctx.strokeStyle = p.secondary;
            ctx.lineWidth = 1.4;
            ctx.beginPath();
            ctx.moveTo(-3, y + 4);
            ctx.lineTo(0, y + 6.5);
            ctx.lineTo(3, y + 4);
            ctx.stroke();
          }
        : art.kit.trim === 'glow'
          ? (ctx, y) => {
              ctx.beginPath();
              ctx.moveTo(-5, y + 9);
              ctx.lineTo(5, y + 9);
              glowStroke(ctx, p.accent, 0.6);
            }
          : art.kit.trim === 'scrapplate'
            ? (ctx, y) => {
                poly(ctx, [-6.5, y - 0.5, 0, y - 1, 0.5, y + 5, -6.5, y + 4.5]);
                ctx.fillStyle = '#7b7d76';
                ctx.fill();
                ctx.strokeStyle = p.ink;
                ctx.lineWidth = 0.9;
                ctx.stroke();
              }
            : art.kit.trim === 'gold'
              ? (ctx, y) => {
                  ctx.fillStyle = '#f6c542';
                  ctx.fillRect(-6, y + 7.5, 12, 1.2);
                }
              : undefined,
  };
}


