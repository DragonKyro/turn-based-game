// ROOTBOUND (Verdance, Warden Juno Thale). Mission 1. See docs/STORY.md section 8.
import type { LevelDef } from '@/game/level';
import type { Mood } from '@/art/portraitSpec';
import type { DialogueLine, Mission } from '../types';
import elmsreachJson from '@/levels/campaign/c2m1_elmsreach.json';

const asLevel = (j: unknown) => j as LevelDef;
const say = (who: string, mood: Mood, text: string): DialogueLine => ({ who, mood, text });
const them = (who: string, mood: Mood, text: string): DialogueLine => ({ who, mood, text, side: 'right' });
const nar = (text: string): DialogueLine => ({ who: 'narrator', text });

export const SMOKE_ON_THE_CANOPY: Mission = {
  id: 'rootbound-1',
  chapter: 'Chapter 1',
  title: 'Smoke on the Canopy',
  summary: 'Sahrim gunships are over the Verdant canopy, and they want Elmsreach\'s granaries. Hold the town until the rangers rally.',
  level: asLevel(elmsreachJson),
  playerSeat: 0,
  seats: [
    { faction: 'verdance', commander: 'thale' },
    { faction: 'sahrim', commander: 'okal', name: 'Wing Cmdr. Idris Sallow' },
  ],
  objectives: [
    'Hold Elmsreach (keep your HQ) for 8 turns',
    'Or defeat Wing Commander Sallow / capture the Sahrim landing zone',
    'Keep Warden Thale alive',
  ],
  briefing: [
    nar('Summer, Year 41. The Verdant Commonwealth, the last green place on the continent.'),
    say('fenwick', 'worried', 'Juno. Juno! Gunships. Sahrim colours, coming up the south road like they own it.'),
    say('thale', 'surprised', 'Sahrim? We sold them grain last month!'),
    say('fenwick', 'neutral', 'Looks like they\'d like the rest without paying.'),
    say('thale', 'determined', 'Then they can come and get lost in it. Rangers to the treeline.'),
    say('fenwick', 'neutral', 'Remember the drill. In the woods we\'re invisible until someone\'s close enough to smell us. Out in the fields we\'re just farmers with rifles.'),
    say('thale', 'neutral', 'Rocket teams for anything with treads. The flak track for the gunships. Rifles can barely scratch a helicopter.'),
    say('fenwick', 'worried', 'And the Assembly?'),
    say('thale', 'smug', 'The Assembly can vote on it after we\'ve won.'),
    nar('On the open channel, a smooth voice with engines behind it:'),
    them('sallow', 'smug', 'Elmsreach, this is Wing Commander Idris Sallow of the Sahrim Concession. We are here to purchase your granaries. Our offer is that you get to keep your town.'),
    say('thale', 'angry', 'Counter-offer: you get to keep your helicopters. Some of them.'),
    them('sallow', 'happy', 'Ha! I like her. Shame.'),
  ],
  triggers: [
    {
      id: 'hold',
      when: { type: 'turnStart', turn: 1 },
      scene: [
        say('fenwick', 'neutral', 'Hold the town hall. That\'s our HQ. If they take it, Elmsreach falls. Eight turns, Juno, then the regional rangers get here.'),
      ],
    },
    {
      id: 'cover',
      when: { type: 'turnStart', turn: 2 },
      scene: [
        say('thale', 'neutral', 'Keep everyone in the trees when you can. And don\'t leave the flak track out in the open. It\'s the only thing they\'re afraid of.'),
      ],
    },
    {
      id: 'second-wave',
      when: { type: 'turnStart', turn: 3, seat: 1 },
      scene: [them('sallow', 'neutral', 'Second wave, go. Mind the trees. They bite.')],
      reinforcements: [
        {
          owner: 1,
          units: [
            { kind: 'rifles', x: 0, y: 10 },
            { kind: 'rifles', x: 17, y: 10 },
            { kind: 'gunship', x: 17, y: 11 },
          ],
        },
      ],
    },
    {
      id: 'ashfall-arrive',
      when: { type: 'turnStart', turn: 5 },
      scene: [
        them('kastrin', 'neutral', 'Warden Thale. My name is Ivo Kastrin. I speak for some people Sahrim has been chasing through these woods. They would like to help.'),
        say('thale', 'surprised', 'The Ashfall? Everyone says you\'re bandits.'),
        them('kastrin', 'smug', 'Everyone says a lot of things. Tell me where to point them.'),
        say('thale', 'determined', 'Anywhere with a Sahrim flag on it.'),
      ],
      reinforcements: [
        {
          owner: 0,
          units: [
            { kind: 'rifles', x: 0, y: 4 },
            { kind: 'rifles', x: 0, y: 5 },
            { kind: 'rockets', x: 17, y: 4 },
          ],
        },
      ],
    },
    {
      id: 'depot',
      when: { type: 'captured', x: 9, y: 8 },
      scene: [say('fenwick', 'happy', 'Their supply depot! Now that\'s what I call a refund.')],
    },
    {
      id: 'sallow-hurt',
      when: { type: 'commanderHp', seat: 1, atMost: 50 },
      scene: [them('sallow', 'worried', 'The contract said nothing about angry foresters. Pull back to the landing zone!')],
    },
    {
      id: 'last-turn',
      when: { type: 'turnStart', turn: 8 },
      scene: [say('fenwick', 'determined', 'Last stretch, Juno. Hold on. I can hear the rangers\' trucks.')],
    },
  ],
  victoryScene: [
    them('sallow', 'neutral', 'All wings, disengage. Elmsreach isn\'t for sale today.'),
    say('thale', 'happy', 'Or any day! Tell your Chair she can buy her grain like everyone else.'),
    them('sallow', 'sad', 'Warden... nobody in Qasira can afford grain. Nobody in Qasira can afford water. Think on why we came.'),
    say('fenwick', 'worried', '...What did he mean by that?'),
    say('kastrin', 'neutral', 'It means the Gridfall didn\'t stop when the lights went out, Warden. It\'s still happening. A little more every day.'),
    say('kastrin', 'neutral', 'There are three thousand of my people in your woods. Hungry, not dangerous. May they stay?'),
    say('thale', 'determined', 'The Assembly will argue about it for a week. Yes. Stay.'),
    nar('The Assembly argued about it for nine days.'),
  ],
  defeatScene: [
    say('fenwick', 'sad', 'Elmsreach is lost... Juno, we have to fall back into the deep woods. Now.'),
    nar('Sahrim\'s flags went up over the granaries. The rangers melted into the trees.'),
  ],
};

export const ROOTBOUND_MISSIONS: Mission[] = [SMOKE_ON_THE_CANOPY];
