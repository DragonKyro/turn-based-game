// Dev tool: build a 180-degree rotationally symmetric 2-player skirmish map from its top
// half, write src/levels/<id>.json and print a preview. Map definitions live in
// scripts/maps/*.mjs (export default { id, name, biome, blurb, terrainTop, buildings, units, startFunds }).
//   node scripts/mkmap.mjs crossroads
import { writeFileSync } from 'node:fs';
const name = process.argv[2];
const m = (await import(`./maps/${name}.mjs`)).default;
const W = m.terrainTop[0].length;
const H = m.terrainTop.length * 2;
for (const r of m.terrainTop) if (r.length !== W) throw new Error(`row length ${r.length} != ${W}: ${r}`);
const rev = (s) => [...s].reverse().join('');
const terrain = [...m.terrainTop, ...[...m.terrainTop].reverse().map(rev)];
const flip = (o) => (o === 0 ? 1 : o === 1 ? 0 : o);
const all = [...m.buildings, ...m.buildings.map(([k, x, y, o]) => [k, W - 1 - x, H - 1 - y, flip(o)])];
const grid = Array.from({ length: H }, () => Array(W).fill('..'));
for (const [k, x, y, o] of all) {
  if (grid[y][x] !== '..') throw new Error(`two buildings at ${x},${y}`);
  grid[y][x] = k + (o === null ? 'n' : String(o));
}
const units = [...m.units, ...m.units.map((u) => ({ ...u, x: W - 1 - u.x, y: H - 1 - u.y, owner: flip(u.owner) }))];
const level = {
  id: m.id, name: m.name, blurb: m.blurb, biome: m.biome, width: W, height: H,
  terrain, buildings: grid.map((r) => r.join('')), units,
  seats: m.seats ?? [{ faction: 'vardan' }, { faction: 'isenmark' }],
  startFunds: m.startFunds, fog: m.fog ?? false,
};
for (let y = 0; y < H; y++) {
  let line = '';
  for (let x = 0; x < W; x++) {
    const g = grid[y][x];
    const u = units.find((q) => q.x === x && q.y === y);
    line += g !== '..' ? (g[1] === 'n' ? g[0].toLowerCase() : g[0]) : u ? (u.owner ? '@' : '&') : terrain[y][x];
  }
  console.log(line);
}
writeFileSync(`src/levels/${m.id}.json`, JSON.stringify(level, null, 1) + '\n');
console.log(`wrote src/levels/${m.id}.json (${W}x${H})`);
