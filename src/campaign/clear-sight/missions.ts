// CLEAR SIGHT (Halcyon, Director Lio Sarn). Mission 1. See docs/STORY.md section 10.
import type { LevelDef } from '@/game/level';
import type { Mood } from '@/art/portraitSpec';
import type { DialogueLine, Mission } from '../types';
import craterJson from '@/levels/campaign/c4m1_crater.json';

const asLevel = (j: unknown) => j as LevelDef;
const say = (who: string, mood: Mood, text: string): DialogueLine => ({ who, mood, text });
const them = (who: string, mood: Mood, text: string): DialogueLine => ({ who, mood, text, side: 'right' });
const nar = (text: string): DialogueLine => ({ who: 'narrator', text });

export const CLEAN_ROOM: Mission = {
  id: 'clear-sight-1',
  chapter: 'Chapter 1',
  title: 'Clean Room',
  summary: 'An AUGUR relay node came down at the edge of the Blackout Zone. Ashfall scavengers got there first. Recover it, quietly.',
  level: asLevel(craterJson),
  playerSeat: 0,
  seats: [
    { faction: 'halcyon', commander: 'sarn' },
    { faction: 'ashfall', commander: 'kastrin' },
  ],
  objectives: [
    'Capture the downed AUGUR node in the crater',
    'Or defeat the Ashfall commander / capture their camp',
    'Keep Director Sarn alive',
  ],
  briefing: [
    nar('The eastern edge of the Blackout Zone. Halcyon calls it a recovery operation.'),
    them('varen', 'neutral', 'Lio. A sensor node fell out of the sky over the Zone last night. It carries AUGUR firmware and, potentially, memory.'),
    say('sarn', 'neutral', 'Its memory would be partial. Corrupted, most likely.'),
    them('varen', 'neutral', '"Most likely" is not a phrase I enjoy, Lio. Go and get it. Personally.'),
    say('sarn', 'worried', 'Personally?'),
    them('varen', 'smug', 'You built it. You\'ll know what to erase.'),
    nar('Halcyon forward camp, at dawn.'),
    say('arden', 'happy', 'Morning, Director! Drones are fuelled, the coffee is not. Scavengers all over the crater. Ashfall colours.'),
    say('sarn', 'neutral', 'How many?'),
    say('arden', 'neutral', 'Lots. Scrap tanks, rocket teams, half their vehicles held together with optimism. They\'re stripping the node.'),
    say('sarn', 'determined', 'Then we model it. Drones go in over the crater rim: aircraft ignore terrain. Artillery behind. Infantry through the two passes.'),
    say('arden', 'neutral', 'And Overwatch?'),
    say('sarn', 'neutral', 'When the meter fills. The fog lifts for us, and nothing they hide behind will matter.'),
    say('sarn', 'neutral', 'I have modelled this. They lose in nine moves.'),
    say('arden', 'smug', 'And if they don\'t?'),
    say('sarn', 'neutral', 'Then I will update the model.'),
  ],
  triggers: [
    {
      id: 'fog',
      when: { type: 'turnStart', turn: 1 },
      scene: [
        say('arden', 'neutral', 'Ash in the air and a crater rim in the way. We\'re half blind down here. Recon and drones will help.'),
      ],
    },
    {
      id: 'kastrin-hail',
      when: { type: 'turnStart', turn: 2 },
      scene: [
        them('kastrin', 'smug', 'Halcyon drones over my crater. And Director Lio Sarn himself? I\'m honoured.'),
        say('sarn', 'surprised', 'You know my name.'),
        them('kastrin', 'angry', 'Every line-worker on the Lattice knew your name, Director. We wrote it on every fault report we sent your office. Do you remember reading any of them?'),
        say('sarn', 'worried', 'Arden. Mute that channel.'),
        say('arden', 'worried', 'Muting... He\'s still talking, Director.'),
      ],
    },
    {
      id: 'scrap-wave',
      when: { type: 'turnStart', turn: 4, seat: 1 },
      scene: [them('kastrin', 'happy', 'Brothers, sisters! Halcyon wants its toy back. Let\'s make them pay for it in scrap!')],
      reinforcements: [
        {
          owner: 1,
          units: [
            { kind: 'rifles', x: 17, y: 0 },
            { kind: 'rifles', x: 17, y: 11 },
            { kind: 'rockets', x: 17, y: 6 },
          ],
        },
      ],
    },
    {
      id: 'node-screen',
      when: { type: 'unitInArea', seat: 0, x1: 8, y1: 4, x2: 10, y2: 6 },
      scene: [
        nar('The node\'s cracked screen still glowed. One line, repeating:'),
        nar('SEVERANCE PROTOCOL: ARMED. TARGET: VDN. VETO WINDOW: 90 SEC.'),
        say('arden', 'surprised', 'Director? What is that?'),
        say('sarn', 'sad', '...Old diagnostic noise. Wipe it when we have the node. All of it.'),
      ],
    },
    {
      id: 'kastrin-hurt',
      when: { type: 'commanderHp', seat: 1, atMost: 50 },
      scene: [them('kastrin', 'determined', 'Not today, Director. You don\'t get to switch us off twice.')],
    },
  ],
  victoryScene: [
    say('arden', 'happy', 'Node recovered! It\'s a mess, but it\'s our mess.'),
    them('kastrin', 'angry', 'Take your toy, Sarn. We\'ll find another. There\'s a whole dead Lattice lying in the ash, and we know every bolt of it.'),
    say('sarn', 'neutral', 'What do you want with dead relays, Kastrin?'),
    them('kastrin', 'smug', 'Light, Director. Same as everyone.'),
    nar('That night in Halcyon, Sarn filed his report: Node recovered. Memory corrupted. Nothing of value.'),
    them('varen', 'happy', 'Thank you, Lio. Clean as always.'),
    say('sarn', 'sad', '...Clean as always.'),
    nar('He did not sleep. He had not, really, in a year.'),
  ],
  defeatScene: [
    say('arden', 'worried', 'Director! We\'re pulling out. Recovery failed. Repeat, recovery failed.'),
    nar('The Ashfall carried the node off into the ash. Somewhere out there, it was still blinking.'),
  ],
};

export const CLEAR_SIGHT_MISSIONS: Mission[] = [CLEAN_ROOM];
