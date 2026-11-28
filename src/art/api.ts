// Contract between the art modules and the renderer. Art is procedural Canvas 2D code:
// no image files, no SVG decoding at runtime, no ctx.filter / shadowBlur (slow). The
// renderer CACHES every sprite into offscreen canvases keyed by its inputs, so drawers may
// be moderately expensive (they run once per key), but must be DETERMINISTIC for the same
// inputs (use the provided seed / phase, never Math.random()).
//
// Map sprites (src/art/map/index.ts) must export:
//
//   drawMapUnit(ctx, kind: UnitKind, faction: FactionId, size: number, pose: MapPose, phase: number): void
//     Draws one unit token centred on (0,0), FACING RIGHT, fitting a size x size tile
//     (keep the body inside ~0.84*size so neighbours don't touch). Renderer flips for
//     left-facing, adds the idle bob, the HP badge and the dimming of spent units.
//     `phase` in [0,1) loops; the renderer samples 8 steps per pose.
//     Animate internals with phase: rotor spin, tread links, walking legs (pose 'move'),
//     wake foam, antenna sway, exhaust puffs, blinking lights.
//     Infantry tokens show a small squad (2-3 figures) like a board-game piece.
//
//   drawCommanderMapUnit(ctx, commander: CommanderId, size, pose: MapPose, phase): void
//     The commander's personal field figure (distinct silhouette per commander, faction
//     palette, gold star/badge so it is always recognisable).
//
//   drawBuilding(ctx, kind: BuildingKind, faction: FactionId | null, size, phase): void
//     Centred on (0, 0) horizontally; the building's footprint sits in the tile
//     [-size/2, size/2] but may rise up to 0.4*size ABOVE the tile top (AW-style tall
//     buildings). null faction = neutral grey. Flag/beacon may animate with phase.
//
//   drawTerrainTile(ctx, info: TerrainTileInfo, size): void
//     Ground layer for one tile, drawn into [0,size] x [0,size] (top-left origin). Uses the
//     neighbour info for autotiling (coastlines, road/river joins, forest edges) and the
//     biome for palette. Baked once into a static layer.
//
//   drawTerrainDecor(ctx, info: TerrainTileInfo, size): void
//     Tall overlay (tree crowns, mountain peaks) in the same tile space, may extend up to
//     0.35*size above the tile. Baked in a second pass, rows top to bottom, so it overlaps
//     the tile above correctly. Draw nothing for flat terrain.
//
//   drawWaterAnim(ctx, info: TerrainTileInfo, size, time: number): void
//     CHEAP per-frame shimmer for sea / river / shoal / reef tiles (a few strokes: glints,
//     foam lines on coasts). Called every frame for visible water tiles; keep it under ~6
//     path operations per tile.
//
//   drawEmblem(ctx, faction: FactionId, size): void
//     Faction insignia centred on (0,0) within a size x size box (used on HUD, menus,
//     unit badges and flags).
//
// Battle scene (src/render/battle/BattleScene.ts) must export class BattleScene
// implementing BattleSceneApi below, plus class PowerCutIn implementing PowerCutInApi.
// Portraits (src/art/portraits.ts) must export:
//
//   drawPortrait(ctx, spec: PortraitSpec, mood: Mood, size: number, opts?: { flip?: boolean; commander?: CommanderId }): void
//     Bust portrait in [0,size] x [0,size]. With opts.commander, add that commander's
//     bespoke details (signature items, scars, insignia).
//   COMMANDER_PORTRAITS: Record<CommanderId, PortraitSpec>

import type { Biome, BuildingKind, CommanderId, FactionId, TerrainId, UnitKind } from '@/game/types';

export type MapPose = 'idle' | 'move';

export interface TerrainTileInfo {
  terrain: TerrainId;
  biome: Biome;
  x: number;
  y: number;
  /** Neighbour terrain; null = off the map edge (treat like the tile itself). */
  n: TerrainId | null;
  e: TerrainId | null;
  s: TerrainId | null;
  w: TerrainId | null;
  ne: TerrainId | null;
  nw: TerrainId | null;
  se: TerrainId | null;
  sw: TerrainId | null;
  /** Stable per-tile pseudo-random seed (for variation). */
  seed: number;
  /** A building stands here (draw flat ground, skip decor). */
  hasBuilding: boolean;
}

export interface BattleSide {
  kind: UnitKind;
  faction: FactionId;
  /** Set when kind === 'commander'. */
  commander?: CommanderId;
  hpBefore: number; // 1..100
  hpAfter: number; // 0..100 (0 = destroyed)
  terrain: TerrainId;
  /** The building the unit stands on, if any (affects the backdrop). */
  building?: BuildingKind | null;
  /** Damage this side deals (HP points) and whether it was a critical hit. */
  damage: number;
  crit: boolean;
  /** Does this side fire? (the attacker always does; the defender only on a counter) */
  fires: boolean;
}

export interface BattleTarget {
  kind: BuildingKind;
  faction: FactionId | null;
  hpBefore: number;
  hpAfter: number;
  captured: boolean;
}

export interface BattleInput {
  biome: Biome;
  attacker: BattleSide;
  /** Either a unit defender ... */
  defender?: BattleSide;
  /** ... or a building being attacked (capture by force). */
  building?: BattleTarget;
  /** Attacker is on the left facing right. */
}

export type SoundCue = 'rifle' | 'mg' | 'cannon' | 'heavyCannon' | 'missile' | 'flak' | 'bomb' | 'torpedo' | 'explosion' | 'hit' | 'crit' | 'rotor' | 'jet' | 'capture';

export interface BattleSceneApi {
  /** Advance by dt seconds. */
  update(dt: number): void;
  /** Draw the full scene into a width x height area (CSS pixels; ctx already DPR-scaled). */
  draw(ctx: CanvasRenderingContext2D, width: number, height: number): void;
  readonly done: boolean;
  /** Jump to the end state (both HP bars final). */
  skip(): void;
}

export interface PowerCutInApi {
  update(dt: number): void;
  draw(ctx: CanvasRenderingContext2D, width: number, height: number): void;
  readonly done: boolean;
  skip(): void;
}

export interface BattleSceneOptions {
  onCue?: (cue: SoundCue) => void;
}

export type { Biome, BuildingKind, CommanderId, FactionId, TerrainId, UnitKind };
