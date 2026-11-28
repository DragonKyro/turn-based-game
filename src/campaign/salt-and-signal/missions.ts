// SALT AND SIGNAL (Corsa, Commodore Teo Vasco). Mission 1. See docs/STORY.md section 9.
import type { LevelDef } from '@/game/level';
import type { Mood } from '@/art/portraitSpec';
import type { DialogueLine, Mission } from '../types';
import tessalyJson from '@/levels/campaign/c3m1_tessaly_strait.json';

const asLevel = (j: unknown) => j as LevelDef;
const say = (who: string, mood: Mood, text: string): DialogueLine => ({ who, mood, text });
const them = (who: string, mood: Mood, text: string): DialogueLine => ({ who, mood, text, side: 'right' });
const nar = (text: string): DialogueLine => ({ who: 'narrator', text });

export const BLOCKADE_RUNNERS: Mission = {
  id: 'salt-and-signal-1',
  chapter: 'Chapter 1',
  title: 'Blockade Runners',
  summary: 'Halcyon\'s picket fleet has closed the Tessaly Strait and Corsa\'s fishing fleets are starving behind it. Break the picket by taking its port.',
  level: asLevel(tessalyJson),
  playerSeat: 0,
  seats: [
    { faction: 'corsa', commander: 'vasco' },
    { faction: 'halcyon', commander: 'sarn', name: 'Cmdr. Kit Arden' },
  ],
  objectives: [
    'Capture the Halcyon picket port on the eastern island',
    'Or defeat Cmdr. Kit Arden',
    'Keep Commodore Vasco alive',
  ],
  briefing: [
    nar('Autumn, Year 41. The Inner Sea.'),
    say('mari', 'angry', 'Papa! Halcyon\'s closed the Tessaly Strait. Twelve boats turned back yesterday. They\'re calling it a "safety corridor".'),
    say('vasco', 'happy', 'Safety for whom, eh? Not for our fish.'),
    say('mari', 'determined', 'Let me take the gunboats through. I\'ll be quick.'),
    say('vasco', 'neutral', 'You\'ll be quick and you\'ll be sunk. No. We all go.'),
    nar('A stranger had come aboard at Port Lisle, smelling of rain and expensive coffee.'),
    them('quill', 'smug', 'Commodore. A small gift: the picket\'s patrol schedule. Their destroyer turns north every third hour.'),
    say('vasco', 'worried', 'Nobody gives Teo Vasco gifts. What do you want?'),
    them('quill', 'neutral', 'Only that you remember who helped you, when the time comes to remember things.'),
    say('vasco', 'neutral', 'Bah. Riddles. Mari, take the sub through the reefs. Reefs hide a boat, and a sub is hard to spot at the best of times.'),
    say('mari', 'worried', 'And if they bring drones?'),
    say('vasco', 'happy', 'Our destroyer eats drones for breakfast. Gunboats can hit the shore too, so mind your guns on their island.'),
    say('vasco', 'determined', 'Wind\'s with us. It always is, if you ask nicely.'),
  ],
  triggers: [
    {
      id: 'islets',
      when: { type: 'turnStart', turn: 1 },
      scene: [
        say('mari', 'neutral', 'There\'s a neutral port on the south islet, Papa. Take it and we can build boats out here instead of sailing all the way home.'),
      ],
    },
    {
      id: 'arden-hail',
      when: { type: 'turnStart', turn: 2 },
      scene: [
        them('arden', 'smug', 'Corsan vessels, this is Commander Kit Arden, Halcyon Directorate. You are entering a managed safety corridor. Please turn around and enjoy your day.'),
        say('vasco', 'happy', 'Commander Arden! We are enjoying it very much.'),
      ],
    },
    {
      id: 'south-port',
      when: { type: 'captured', x: 10, y: 10 },
      scene: [say('mari', 'happy', 'South port\'s ours! Shipwrights, get to work.')],
      funds: [{ seat: 0, amount: 2000 }],
    },
    {
      id: 'relay',
      when: { type: 'captured', x: 10, y: 1 },
      scene: [say('vasco', 'happy', 'The old relay! The lamp still blinks, see? Bad luck to leave it to Halcyon.')],
    },
    {
      id: 'drone-wing',
      when: { type: 'turnStart', turn: 4, seat: 1 },
      scene: [them('arden', 'neutral', 'Drone wing two, launch. Let\'s see how they like being watched.')],
      reinforcements: [
        {
          owner: 1,
          units: [
            { kind: 'gunship', x: 19, y: 0 },
            { kind: 'gunship', x: 19, y: 11 },
          ],
        },
      ],
    },
    {
      id: 'smugglers',
      when: { type: 'turnStart', turn: 6 },
      scene: [say('vasco', 'happy', 'The smuggling fleet sends its regards. And its money.')],
      funds: [{ seat: 0, amount: 3000 }],
    },
    {
      id: 'arden-hurt',
      when: { type: 'commanderHp', seat: 1, atMost: 40 },
      scene: [them('arden', 'worried', 'That is... not in the model. Falling back to the island.')],
    },
  ],
  victoryScene: [
    them('arden', 'neutral', 'Picket withdrawing. For the record, Commodore, the corridor really was for safety.'),
    say('vasco', 'angry', 'Whose?'),
    them('arden', 'worried', '...I\'ll ask.'),
    say('mari', 'happy', 'The strait\'s open! The boats are coming through!'),
    say('vasco', 'happy', 'Mari, open the rum. Not that rum. The good rum.'),
    nar('In Port Lisle a letter was waiting, sealed with a golden sun.'),
    them('okal', 'smug', 'Commodore Vasco. I have water tankers that need an escort, and money for the man who can provide one. Shall we talk?'),
    say('vasco', 'worried', 'Seraphine Okal. I would rather wrestle a shark.'),
    say('mari', 'smug', 'Is the shark paying?'),
  ],
  defeatScene: [
    say('mari', 'worried', 'Papa! ...All boats, back to Lisle! Back to Lisle!'),
    nar('The picket held. The strait stayed closed for another hungry month.'),
  ],
};

export const SALT_AND_SIGNAL_MISSIONS: Mission[] = [BLOCKADE_RUNNERS];
