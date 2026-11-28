// IRON SPRING (Vardan, Maj. Rhea Calloway). Missions 1-3. See docs/STORY.md section 7.
import type { LevelDef } from '@/game/level';
import type { Mood } from '@/art/portraitSpec';
import type { DialogueLine, Mission } from '../types';
import thawJson from '@/levels/campaign/c1m1_thaw.json';
import gallowJson from '@/levels/campaign/c1m2_gallow_ridge.json';
import hollinJson from '@/levels/campaign/c1m3_hollin_bridge.json';

const asLevel = (j: unknown) => j as LevelDef;
const say = (who: string, mood: Mood, text: string): DialogueLine => ({ who, mood, text });
const them = (who: string, mood: Mood, text: string): DialogueLine => ({ who, mood, text, side: 'right' });
const nar = (text: string): DialogueLine => ({ who: 'narrator', text });

const defeat = [
  say('brannock', 'worried', 'Major\'s down! All units, pull back to the valley! Pull back!'),
  nar('The 3rd Armoured withdrew south. The Hollin would have to wait.'),
];

export const THAW: Mission = {
  id: 'iron-spring-1',
  chapter: 'Chapter 1',
  title: 'Thaw',
  summary: 'An Isenmark patrol has dug into Tarrow\'s farm co-op on the Vardani side of the river. Drive it out.',
  level: asLevel(thawJson),
  playerSeat: 0,
  seats: [
    { faction: 'vardan', commander: 'calloway' },
    { faction: 'isenmark', commander: 'vehl', name: 'Capt. Liv Aasen' },
  ],
  objectives: [
    'Capture the Isenmark outpost (their HQ), or defeat Capt. Aasen',
    'Keep Major Calloway alive',
    'Optional: capture the factory and the farm towns',
  ],
  briefing: [
    nar('Spring, Year 41 of the Accord. One year after the Gridfall.'),
    nar('The Republic of Vardan and the Isenmark Compact have been at war for six months.'),
    say('brannock', 'happy', 'Major on deck! Morning, ma\'am. Coffee\'s terrible, engines are warm, and there\'s an Isenmark patrol squatting in Tarrow.'),
    say('calloway', 'neutral', 'How many?'),
    say('brannock', 'neutral', 'A handful of rifles and an officer with very good posture. Captain Aasen. She\'s planted a flag on the old farm co-op and called it an "outpost".'),
    say('calloway', 'determined', 'Then we un-call it. Sergeant, walk me through it like it\'s my first day.'),
    say('brannock', 'happy', 'It is your first day, ma\'am. With your own battalion, anyway.'),
    say('brannock', 'neutral', 'Pick a unit and you\'ll see where it can go, and what it can hit from there. Rifles are cheap and good at holding ground. The recon car is quick, but it\'s made of tin.'),
    say('brannock', 'neutral', 'Buildings don\'t surrender to a strongly worded letter. You take them by hitting them until the flag comes down. Do that to the factory west of the river and we can build armour.'),
    say('calloway', 'worried', 'And Major Calloway stays out of the line of fire?'),
    say('brannock', 'neutral', 'Major Calloway stays alive, ma\'am. If they get you, the whole battalion goes home. Stay near the lads, though. They fight harder with you beside them.'),
    say('calloway', 'determined', 'Engines hot. We move together or not at all.'),
  ],
  triggers: [
    {
      id: 'river',
      when: { type: 'turnStart', turn: 1 },
      scene: [
        say('brannock', 'neutral', 'River runs north to south through the valley. Boots can wade it. Wheels and treads need the bridge.'),
      ],
    },
    {
      id: 'factory-hint',
      when: { type: 'turnStart', turn: 2 },
      scene: [
        say('brannock', 'neutral', 'That factory by the road is neutral. A few rifles hitting it will bring the flag down. Your HQ can train more rifles every turn, if the treasury allows.'),
      ],
    },
    {
      id: 'factory-taken',
      when: { type: 'captured', x: 3, y: 6 },
      scene: [
        say('brannock', 'happy', 'Factory\'s ours! And look at that: a rainy-day fund in the Republic\'s budget, misfiled under "miscellaneous".'),
        say('calloway', 'smug', 'Then it\'s raining. Spend it.'),
        say('brannock', 'happy', 'Select the factory to build. A light tank would cheer everyone up.'),
      ],
      funds: [{ seat: 0, amount: 4000 }],
    },
    {
      id: 'aasen-taunt',
      when: { type: 'turnStart', turn: 3 },
      scene: [
        them('aasen', 'smug', 'Vardani armour in Tarrow. How quaint. Did you bring a permit, Major?'),
        say('calloway', 'angry', 'You\'re standing in my country, Captain.'),
        them('aasen', 'neutral', 'Your Chancellor marched you into a war on a rumour. Forgive me if I don\'t take directions.'),
      ],
    },
    {
      id: 'aasen-reserves',
      when: { type: 'turnStart', turn: 4, seat: 1 },
      scene: [them('aasen', 'determined', 'Second squad, on me. Hold the outpost.')],
      reinforcements: [
        {
          owner: 1,
          units: [
            { kind: 'rifles', x: 12, y: 0 },
            { kind: 'rifles', x: 13, y: 1 },
          ],
        },
      ],
    },
    {
      id: 'farm-towns',
      when: { type: 'captured', x: 9, y: 7 },
      scene: [say('brannock', 'happy', 'Every town we hold pays for the war. The bean counters in Kessgate will be thrilled.')],
    },
    {
      id: 'aasen-hurt',
      when: { type: 'commanderHp', seat: 1, atMost: 50 },
      scene: [them('aasen', 'worried', '...Noted, Major. You\'re better than the last one they sent.')],
    },
  ],
  victoryScene: [
    them('aasen', 'determined', 'All units, fall back across the Hollin. This isn\'t over, Calloway.'),
    say('calloway', 'neutral', 'It\'s over in Tarrow.'),
    say('brannock', 'happy', 'First win, Major! The lads want to name a tank after you.'),
    say('calloway', 'sad', 'Name it after my brother. Tomas.'),
    say('brannock', 'sad', '...Yes, ma\'am. The "Tomas" it is.'),
    nar('That night, in the space between the radio stations, a voice no one could trace:'),
    them('static', 'neutral', '...this is Lamplight Radio, broadcasting from the dark. Somebody turned the lights out a year ago. Stay tuned, friends, and I\'ll tell you who.'),
  ],
  defeatScene: defeat,
};

export const GUNS_OF_KESTREL: Mission = {
  id: 'iron-spring-2',
  chapter: 'Chapter 2',
  title: 'The Guns of Kestrel',
  summary: 'Isenmark has dug in on Gallow Ridge around an old Lattice Relay. A Kestrel contract battery has arrived to help you pry them loose.',
  level: asLevel(gallowJson),
  playerSeat: 0,
  seats: [
    { faction: 'vardan', commander: 'calloway' },
    { faction: 'isenmark', commander: 'vehl', name: 'Capt. Liv Aasen' },
  ],
  objectives: [
    'Capture the Lattice Relay on top of Gallow Ridge',
    'Or capture the Isenmark HQ / defeat Capt. Aasen',
    'Keep Major Calloway alive',
  ],
  briefing: [
    nar('Gallow Ridge, three days later.'),
    say('brannock', 'neutral', 'Ma\'am, the Kestrels are here. Two batteries of self-propelled guns, and one colonel who hasn\'t blinked since she arrived.'),
    say('hask', 'neutral', 'Colonel Petra Hask, Kestrel Contract Artillery. My guns are yours for the duration of the contract, Major. Read clause nine.'),
    say('calloway', 'neutral', 'What\'s clause nine?'),
    say('hask', 'neutral', 'I don\'t fire on civilians, I don\'t fire on hospitals, and I don\'t fire on Tuesdays without a surcharge.'),
    say('brannock', 'surprised', 'Is it Tuesday?'),
    say('hask', 'smug', 'It is now.'),
    say('calloway', 'determined', 'Aasen\'s holed up on the ridge with rocket teams in the rocks. Our tanks can\'t climb that.'),
    say('hask', 'neutral', 'Tanks don\'t need to. Artillery hits two to three tiles out, but it can\'t move and fire in the same turn. Park it, then fire next turn.'),
    say('hask', 'neutral', 'Give my gunners a spotter, any of your units standing next to the target, and the shells land true. Then walk infantry up the slope and take the relay.'),
    say('calloway', 'neutral', 'Relays are dead. Have been since the Gridfall.'),
    say('hask', 'neutral', 'Dead, yes. But whoever holds one fights like the grid\'s still humming. Ten percent, give or take. Soldiers are superstitious.'),
    say('calloway', 'neutral', 'You\'ve done this before.'),
    say('hask', 'neutral', 'Major, my battery has been under contract to the Republic for a long time. Longer than you\'d think.'),
  ],
  triggers: [
    {
      id: 'cover',
      when: { type: 'turnStart', turn: 1 },
      scene: [
        say('hask', 'neutral', 'Mountains give four stars of cover. Shooting a rocket team on a peak with a tank is throwing pebbles at a castle. Shell them first.'),
      ],
    },
    {
      id: 'slope',
      when: { type: 'unitInArea', seat: 0, x1: 8, y1: 0, x2: 10, y2: 11 },
      scene: [
        them('aasen', 'determined', 'They\'re on the slope. Rockets, hold until they\'re close. Then make them regret the climb.'),
      ],
    },
    {
      id: 'reserves',
      when: { type: 'turnStart', turn: 3, seat: 1 },
      scene: [them('aasen', 'angry', 'Reserves, up! Nobody hands Calloway that relay.')],
      reinforcements: [
        {
          owner: 1,
          units: [
            { kind: 'rifles', x: 17, y: 6 },
            { kind: 'rifles', x: 16, y: 6 },
          ],
        },
      ],
    },
    {
      id: 'supply',
      when: { type: 'turnStart', turn: 5 },
      scene: [say('brannock', 'happy', 'Supply truck made it up from Kessgate, ma\'am. Fuel, shells, and a crate of the terrible coffee.')],
      funds: [{ seat: 0, amount: 3000 }],
    },
    {
      id: 'aasen-hurt',
      when: { type: 'commanderHp', seat: 1, atMost: 40 },
      scene: [them('aasen', 'worried', 'Pull back to the HQ! ...Kestrel guns. Of course they hired Kestrel guns.')],
    },
  ],
  victoryScene: [
    say('hask', 'neutral', 'Relay secured. Invoice to follow.'),
    say('calloway', 'happy', 'Colonel, was that a joke?'),
    say('hask', 'neutral', 'Clause fourteen: no jokes on duty.'),
    say('hask', 'smug', '...It was a small one.'),
    them('aasen', 'angry', 'Enjoy your ridge, Major. Isenmark remembers who it owes.'),
    nar('In the relay\'s dusty cabinet, a status lamp flickered once, red, and went dark.'),
    say('brannock', 'worried', 'Ma\'am... these things aren\'t supposed to light up anymore.'),
  ],
  defeatScene: defeat,
};

export const HOLLIN_BRIDGE: Mission = {
  id: 'iron-spring-3',
  chapter: 'Chapter 3',
  title: 'Hollin Bridge',
  summary: 'The bridge town of Hollin is the only armour crossing for fifty kilometres. Isenmark holds it, and the fog is thick.',
  level: asLevel(hollinJson),
  playerSeat: 0,
  seats: [
    { faction: 'vardan', commander: 'calloway' },
    { faction: 'isenmark', commander: 'vehl', name: 'Capt. Liv Aasen' },
  ],
  objectives: [
    'Capture the Isenmark garrison HQ north of the river',
    'Or defeat Capt. Aasen',
    'Keep Major Calloway alive',
  ],
  briefing: [
    nar('Hollin Bridge. Fog off the river, thick as wool.'),
    say('brannock', 'neutral', 'Hollin\'s the only road north that\'ll take a tank. Two bridges, east and west. Aasen holds the town between them.'),
    say('calloway', 'worried', 'And we can\'t see a thing.'),
    say('brannock', 'neutral', 'Fog of war, ma\'am, and real fog besides. You only see what your units can see. Woods hide troops until you\'re on top of them.'),
    say('brannock', 'neutral', 'Push into the murk and you might bump into something nasty. That stops your move on the spot.'),
    say('calloway', 'determined', 'Recon first, then. What\'s left of your heavy company?'),
    say('brannock', 'happy', 'Two light tanks and the Duchess, a heavy we patched back together out of pure spite. They\'ll be up the south road by morning.'),
    say('calloway', 'neutral', 'Then we take the bridges at dawn.'),
    nar('The command channel crackled. The Chancellor himself.'),
    them('penhallow', 'neutral', 'Major Calloway. The Republic is watching. Hollin opens the road to Isenmark. Do not disappoint me.'),
    say('calloway', 'neutral', 'Sir. There are civilians in the town.'),
    them('penhallow', 'neutral', 'Isenmark collaborators, mostly. Use your judgement.'),
    say('calloway', 'worried', '...Yes, Chancellor.'),
  ],
  triggers: [
    {
      id: 'fog-tip',
      when: { type: 'turnStart', turn: 1 },
      scene: [
        say('brannock', 'neutral', 'Artillery\'s blind in this soup without someone to see for it. Push the recon car up and keep it alive. It sees farther than anything we\'ve got.'),
      ],
    },
    {
      id: 'heavy-company',
      when: { type: 'turnStart', turn: 3 },
      scene: [
        say('brannock', 'happy', 'Heavy company reporting! Sorry we\'re late, ma\'am. The Duchess needed a pep talk.'),
        say('calloway', 'happy', 'Tell the Duchess she\'s forgiven. Send her to the bridges.'),
      ],
      reinforcements: [
        {
          owner: 0,
          units: [
            { kind: 'heavytank', x: 10, y: 13 },
            { kind: 'lighttank', x: 9, y: 13 },
            { kind: 'lighttank', x: 11, y: 13 },
          ],
        },
      ],
    },
    {
      id: 'skarn-reserves',
      when: { type: 'turnStart', turn: 4, seat: 1 },
      scene: [them('aasen', 'determined', 'Reserves from Skarnholm have arrived. Push them back into the river.')],
      reinforcements: [
        {
          owner: 1,
          units: [
            { kind: 'rockets', x: 9, y: 0 },
            { kind: 'lighttank', x: 11, y: 0 },
            { kind: 'rifles', x: 0, y: 0 },
          ],
        },
      ],
    },
    {
      id: 'town',
      when: { type: 'captured', x: 12, y: 4 },
      scene: [
        say('calloway', 'determined', 'East town secure. Nobody touches the civilians. Pass it down the line.'),
        say('brannock', 'neutral', 'Ma\'am.'),
      ],
    },
    {
      id: 'aasen-hurt',
      when: { type: 'commanderHp', seat: 1, atMost: 30 },
      scene: [
        them('aasen', 'worried', 'Calloway! Let my wounded cross north and I won\'t burn the garrison on my way out.'),
        say('calloway', 'neutral', 'Take them. Tell Marshal Vehl the Hollin is ours.'),
      ],
    },
  ],
  victoryScene: [
    them('aasen', 'sad', 'Hollin is yours, Major. Look after the town. My grandmother was born here.'),
    say('calloway', 'neutral', 'Captain. Why did your delegation leave Meridian? That night. Why did Isenmark walk out before the lights went out?'),
    them('aasen', 'worried', '...We were ordered to. "A security concern." Nobody told us more. Nobody tells captains anything.'),
    say('calloway', 'angry', 'Someone told somebody something.'),
    them('aasen', 'determined', 'Then ask your Chancellor what Vardan was building in the mountains, Major. After that we can talk about who knew what.'),
    nar('Isenmark withdrew north. The 3rd Armoured slept in Hollin\'s town hall, and the radio found the voice again.'),
    them('static', 'neutral', '...the Isenmark delegation left the Jubilee at twenty-two sixteen. Thirty-eight minutes before the end. Somebody warned them. Ask yourselves who warns a guest to leave before the fire starts.'),
    say('brannock', 'worried', 'Want me to switch that off, ma\'am?'),
    say('calloway', 'determined', 'No. Leave it on.'),
  ],
  defeatScene: defeat,
};

export const IRON_SPRING_MISSIONS: Mission[] = [THAW, GUNS_OF_KESTREL, HOLLIN_BRIDGE];
