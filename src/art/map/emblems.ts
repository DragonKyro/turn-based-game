// Faction insignia. Drawn as a round badge so they read at 10 px and at 120 px.
import type { FactionId } from '@/game/types';
import { FACTION_ART } from '@/art/factionArt';
import { type Ctx, TAU, circle, darken, glowStroke, normalised, poly, star, vgrad } from './util';

export function drawEmblem(ctx: Ctx, faction: FactionId, size: number): void {
  normalised(ctx, size, () => emblem100(ctx, faction));
}

/** Badge in a 100-box centred on (0,0). */
export function emblem100(ctx: Ctx, faction: FactionId): void {
  const { palette: p, kit } = FACTION_ART[faction];
  // badge
  circle(ctx, 0, 0, 46);
  ctx.fillStyle = vgrad(ctx, -46, 46, [
    [0, p.light],
    [0.45, p.primary],
    [1, p.shade],
  ]);
  ctx.fill();
  ctx.lineWidth = 6;
  ctx.strokeStyle = p.ink;
  ctx.stroke();
  circle(ctx, 0, 0, 39);
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.stroke();

  const ink = p.ink;
  ctx.lineJoin = 'round';
  switch (kit.emblem) {
    case 'cogstar': {
      // gear
      ctx.beginPath();
      const teeth = 9;
      for (let i = 0; i < teeth * 2; i++) {
        const a0 = (i * Math.PI) / teeth;
        const a1 = ((i + 1) * Math.PI) / teeth;
        const r = i % 2 === 0 ? 33 : 26;
        ctx.arc(0, 0, r, a0, a1);
      }
      ctx.closePath();
      ctx.fillStyle = p.accent;
      ctx.fill();
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = ink;
      ctx.stroke();
      circle(ctx, 0, 0, 18);
      ctx.fillStyle = p.primary;
      ctx.fill();
      ctx.stroke();
      star(ctx, 0, 1, 15, 0.45);
      ctx.fillStyle = '#fff4d6';
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.stroke();
      return;
    }
    case 'crystal': {
      ctx.lineCap = 'round';
      const arms = () => {
        ctx.beginPath();
        for (let i = 0; i < 6; i++) {
          const a = (i * TAU) / 6 - Math.PI / 2;
          const c = Math.cos(a);
          const s = Math.sin(a);
          ctx.moveTo(0, 0);
          ctx.lineTo(c * 32, s * 32);
          // barbs
          for (const d of [14, 23]) {
            const bx = c * d;
            const by = s * d;
            const l = d === 14 ? 9 : 7;
            ctx.moveTo(bx, by);
            ctx.lineTo(bx + Math.cos(a + 0.75) * l, by + Math.sin(a + 0.75) * l);
            ctx.moveTo(bx, by);
            ctx.lineTo(bx + Math.cos(a - 0.75) * l, by + Math.sin(a - 0.75) * l);
          }
        }
      };
      arms();
      ctx.lineWidth = 10;
      ctx.strokeStyle = ink;
      ctx.stroke();
      arms();
      ctx.lineWidth = 5;
      ctx.strokeStyle = p.secondary;
      ctx.stroke();
      poly(ctx, [0, -9, 8, 0, 0, 9, -8, 0]);
      ctx.fillStyle = p.accent;
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = ink;
      ctx.stroke();
      return;
    }
    case 'oak': {
      // oak leaf with lobes
      ctx.save();
      ctx.rotate(-0.5);
      ctx.beginPath();
      ctx.moveTo(0, 34);
      const lobes = [
        [-10, 22], [-20, 18], [-15, 8], [-24, 2], [-17, -8], [-22, -18], [-10, -20], [-8, -32], [0, -34],
      ];
      ctx.lineTo(-3, 26);
      for (let i = 0; i < lobes.length; i++) {
        const [lx, ly] = lobes[i];
        ctx.quadraticCurveTo(lx - 4, ly + 3, lx, ly);
      }
      for (let i = lobes.length - 2; i >= 0; i--) {
        const [lx, ly] = lobes[i];
        ctx.quadraticCurveTo(-lx + 4, ly + 3, -lx, ly);
      }
      ctx.lineTo(3, 26);
      ctx.closePath();
      ctx.fillStyle = p.accent;
      ctx.fill();
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = ink;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, 34);
      ctx.lineTo(0, -28);
      for (const yy of [16, 4, -8, -18]) {
        ctx.moveTo(0, yy + 4);
        ctx.lineTo(-11, yy - 2);
        ctx.moveTo(0, yy + 4);
        ctx.lineTo(11, yy - 2);
      }
      ctx.lineWidth = 2.2;
      ctx.strokeStyle = darken(p.primary, 0.3);
      ctx.stroke();
      ctx.restore();
      return;
    }
    case 'sun': {
      ctx.beginPath();
      const rays = 12;
      for (let i = 0; i < rays * 2; i++) {
        const a = (i * Math.PI) / rays - Math.PI / 2;
        const r = i % 2 === 0 ? 36 : 21;
        const x = Math.cos(a) * r;
        const y = Math.sin(a) * r;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.fillStyle = p.secondary;
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = ink;
      ctx.stroke();
      circle(ctx, 0, 0, 17);
      ctx.fillStyle = vgrad(ctx, -17, 17, [
        [0, '#fff3c2'],
        [1, '#e6a821'],
      ]);
      ctx.fill();
      ctx.stroke();
      circle(ctx, 0, 0, 7);
      ctx.fillStyle = p.accent;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.stroke();
      return;
    }
    case 'anchor': {
      const path = () => {
        ctx.beginPath();
        // shank
        ctx.moveTo(0, -24);
        ctx.lineTo(0, 30);
        // stock
        ctx.moveTo(-14, -14);
        ctx.lineTo(14, -14);
        // arms
        ctx.moveTo(-26, 12);
        ctx.quadraticCurveTo(-22, 32, 0, 32);
        ctx.quadraticCurveTo(22, 32, 26, 12);
      };
      path();
      ctx.lineCap = 'round';
      ctx.lineWidth = 13;
      ctx.strokeStyle = ink;
      ctx.stroke();
      circle(ctx, 0, -29, 8);
      ctx.lineWidth = 6.5;
      ctx.stroke();
      path();
      ctx.lineWidth = 7;
      ctx.strokeStyle = p.secondary;
      ctx.stroke();
      circle(ctx, 0, -29, 8);
      ctx.lineWidth = 3;
      ctx.stroke();
      // arm tips
      for (const sx of [-1, 1]) {
        poly(ctx, [sx * 26, 4, sx * 33, 14, sx * 22, 15]);
        ctx.fillStyle = p.secondary;
        ctx.fill();
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = ink;
        ctx.stroke();
      }
      circle(ctx, 0, 4, 4.5);
      ctx.fillStyle = p.accent;
      ctx.fill();
      return;
    }
    case 'eye': {
      // hexagon frame
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (i * TAU) / 6;
        const x = Math.cos(a) * 33;
        const y = Math.sin(a) * 33;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.lineWidth = 9;
      ctx.strokeStyle = ink;
      ctx.stroke();
      ctx.lineWidth = 4;
      ctx.strokeStyle = p.secondary;
      ctx.stroke();
      // eye
      ctx.beginPath();
      ctx.moveTo(-24, 0);
      ctx.quadraticCurveTo(0, -20, 24, 0);
      ctx.quadraticCurveTo(0, 20, -24, 0);
      ctx.closePath();
      ctx.fillStyle = '#f4f6fb';
      ctx.fill();
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = ink;
      ctx.stroke();
      circle(ctx, 0, 0, 10);
      ctx.fillStyle = p.accent;
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.stroke();
      circle(ctx, 0, 0, 4);
      ctx.fillStyle = ink;
      ctx.fill();
      circle(ctx, -3, -3, 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      return;
    }
    case 'brokenring': {
      ctx.lineCap = 'butt';
      ctx.beginPath();
      ctx.arc(0, 0, 25, -Math.PI / 2 + 0.55, -Math.PI / 2 + TAU - 0.55);
      ctx.lineWidth = 16;
      ctx.strokeStyle = ink;
      ctx.stroke();
      ctx.lineWidth = 9;
      ctx.strokeStyle = p.secondary;
      ctx.stroke();
      // ember in the gap
      ctx.beginPath();
      ctx.moveTo(0, -38);
      ctx.quadraticCurveTo(9, -27, 3, -17);
      ctx.quadraticCurveTo(0, -12, -3, -17);
      ctx.quadraticCurveTo(-9, -27, 0, -38);
      ctx.closePath();
      ctx.fillStyle = p.accent;
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = ink;
      ctx.stroke();
      // crack ticks
      ctx.beginPath();
      ctx.moveTo(18, 14);
      ctx.lineTo(25, 19);
      ctx.moveTo(-20, 10);
      ctx.lineTo(-27, 14);
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = ink;
      ctx.stroke();
      return;
    }
    case 'kestrel': {
      const bird = () => {
        ctx.beginPath();
        ctx.moveTo(0, -16); // head
        ctx.quadraticCurveTo(6, -18, 6, -12);
        ctx.lineTo(4, -8);
        // right wing
        ctx.quadraticCurveTo(18, -14, 36, -6);
        ctx.quadraticCurveTo(24, 0, 12, 4);
        // tail
        ctx.lineTo(8, 22);
        ctx.lineTo(0, 30);
        ctx.lineTo(-8, 22);
        ctx.lineTo(-12, 4);
        // left wing
        ctx.quadraticCurveTo(-24, 0, -36, -6);
        ctx.quadraticCurveTo(-18, -14, -4, -8);
        ctx.lineTo(-6, -12);
        ctx.quadraticCurveTo(-6, -18, 0, -16);
        ctx.closePath();
      };
      bird();
      ctx.fillStyle = p.secondary;
      ctx.fill();
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = ink;
      ctx.stroke();
      // wing bars
      ctx.beginPath();
      ctx.moveTo(-28, -5);
      ctx.lineTo(-14, -3);
      ctx.moveTo(28, -5);
      ctx.lineTo(14, -3);
      ctx.lineWidth = 2.4;
      ctx.strokeStyle = p.primary;
      ctx.stroke();
      circle(ctx, 2, -13, 1.6);
      ctx.fillStyle = ink;
      ctx.fill();
      return;
    }
  }
}

/** Tiny decal version (no badge background) for hull sides: a coloured roundel. */
export function decal(ctx: Ctx, faction: FactionId, cx: number, cy: number, r: number): void {
  ctx.save();
  ctx.translate(cx, cy);
  const k = r / 46;
  ctx.scale(k, k);
  emblem100(ctx, faction);
  ctx.restore();
}

/** Thin glowing ring used by Lattice relays and Halcyon bits. */
export function glowRing(ctx: Ctx, cx: number, cy: number, r: number, color: string, w: number): void {
  circle(ctx, cx, cy, r);
  glowStroke(ctx, color, w);
}
