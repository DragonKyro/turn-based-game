// Top half of Crossroads; the bottom half is the 180-degree rotation (seat 0 bottom-left).
export default {
  id: 'crossroads',
  name: 'Crossroads',
  biome: 'temperate',
  blurb: 'A river valley split by two bridges. Small, fast and mean.',
  terrainTop: [
    'ff..m...r....ff...',
    'f...m...r.========',
    '..=======#=.....=.',
    '..=..ff.r...mm..=.',
    '.==..ff.r...mm..=.',
    '.=......~~..ff....',
  ],
  // [kind char, x, y, owner (0/1/null)] for the top half
  buildings: [
    ['C', 5, 0, null],
    ['B', 13, 1, 1],
    ['C', 1, 2, null],
    ['Q', 13, 2, 1],
    ['V', 15, 2, 1],
    ['C', 5, 3, null],
    ['C', 11, 3, null],
    ['C', 11, 4, null],
    ['A', 15, 4, 1],
    ['C', 1, 5, null],
    ['T', 10, 5, null],
  ],
  units: [
    { kind: 'rifles', x: 12, y: 1, owner: 1 },
    { kind: 'rifles', x: 14, y: 3, owner: 1 },
  ],
  startFunds: 3000,
};
