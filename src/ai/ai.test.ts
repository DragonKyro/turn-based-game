import { describe, expect, it } from 'vitest';
import { planStep } from './ai';
import { applyBatch } from '@/game/rules';
import { createGame } from '@/game/create';
import type { LevelDef } from '@/game/level';
import crossroads from '@/levels/crossroads.json';
import type { GameState } from '@/game/types';

function playOut(s: GameState, maxRounds: number) {
  let steps = 0;
  while (!s.winner && s.turn <= maxRounds) {
    const batch = planStep(s);
    expect(batch.length).toBeGreaterThan(0);
    s = applyBatch(s, batch).state;
    if (++steps > 20000) throw new Error('AI stuck');
  }
  return s;
}

describe('AI', () => {
  it('plays a full AI-vs-AI game on Crossroads without illegal moves', () => {
    const s0 = createGame(crossroads as LevelDef, {
      seats: [
        { name: 'Red', faction: 'vardan', ai: true },
        { name: 'Blue', faction: 'isenmark', ai: true },
      ],
    });
    const end = playOut(s0, 40);
    // It should at least fight: units built and buildings changing hands.
    expect(end.turn).toBeGreaterThan(3);
    expect(end.buildings.filter((b) => b.owner !== null).length).toBeGreaterThan(6);
  });

  it('plays with fog on and with every faction', () => {
    const factions = ['verdance', 'sahrim', 'corsa', 'halcyon', 'ashfall', 'kestrel'] as const;
    for (let i = 0; i < factions.length; i += 2) {
      const s0 = createGame(crossroads as LevelDef, {
        fog: true,
        seats: [
          { name: 'A', faction: factions[i], ai: true },
          { name: 'B', faction: factions[i + 1], ai: true },
        ],
      });
      playOut(s0, 15);
    }
  });
});
