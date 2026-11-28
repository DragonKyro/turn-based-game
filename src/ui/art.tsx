// Small React wrappers around the procedural art (drawn once per prop change).
import { drawCommanderMapUnit, drawEmblem, drawMapUnit } from '@/art/map';
import { COMMANDER_PORTRAITS, drawPortrait } from '@/art/portraits';
import type { Mood, PortraitSpec } from '@/art/portraitSpec';
import type { CommanderId, FactionId, UnitKind } from '@/game/types';
import { ArtCanvas } from './ArtCanvas';

export function Emblem({ faction, size = 28 }: { faction: FactionId; size?: number }) {
  return (
    <ArtCanvas
      width={size}
      deps={[faction]}
      draw={(ctx, w, h) => {
        ctx.translate(w / 2, h / 2);
        drawEmblem(ctx, faction, w);
      }}
    />
  );
}

export function UnitIcon({ kind, faction, commander, size = 40 }: { kind: UnitKind; faction: FactionId; commander?: CommanderId; size?: number }) {
  return (
    <ArtCanvas
      width={size}
      deps={[kind, faction, commander]}
      draw={(ctx, w, h) => {
        ctx.translate(w / 2, h / 2);
        if (kind === 'commander' && commander) drawCommanderMapUnit(ctx, commander, w * 0.92, 'idle', 0);
        else drawMapUnit(ctx, kind, faction, w * 0.92, 'idle', 0);
      }}
    />
  );
}

export function Portrait({ commander, spec, mood = 'neutral', size = 96, flip = false, className }: { commander?: CommanderId; spec?: PortraitSpec; mood?: Mood; size?: number; flip?: boolean; className?: string }) {
  const s = spec ?? (commander ? COMMANDER_PORTRAITS[commander] : undefined);
  if (!s) return <div style={{ width: size, height: size }} className={className} />;
  return (
    <ArtCanvas
      width={size}
      className={className}
      deps={[commander, mood, flip, JSON.stringify(s)]}
      draw={(ctx, w) => drawPortrait(ctx, s, mood, w, { flip, commander })}
    />
  );
}
