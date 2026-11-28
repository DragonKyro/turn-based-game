// Map art entry point. See src/art/api.ts for the contract.
//
// Renderer notes:
// - Every drawer except drawWaterAnim is deterministic and meant to be cached.
// - Units / commanders: sample `phase` at 8 steps per pose (0, 1/8, ... 7/8). Rotors,
//   treads, walk cycles, wakes, flags, radar and lights all loop cleanly over [0,1).
// - Buildings: phase animates flags, smoke, windsocks, beacons and the relay glow; 8 steps
//   is plenty (or 4 if memory is tight). Tall parts rise up to 0.4 * size above the tile.
// - Terrain decor (trees, peaks) overhangs up to ~0.3 * size above the tile top.
export { drawMapUnit } from './units';
export { drawCommanderMapUnit } from './commanders';
export { drawBuilding } from './buildings';
export { drawTerrainTile, drawTerrainDecor, drawWaterAnim, BIOMES } from './terrain';
export { drawEmblem } from './emblems';
