// All Gridfall campaigns. Four main campaigns, each a different faction's story, plus the
// finale that unlocks after all four. Full outlines: docs/STORY.md sections 7-11.
import type { Campaign } from './types';
import { IRON_SPRING_MISSIONS } from './iron-spring/missions';
import { ROOTBOUND_MISSIONS } from './rootbound/missions';
import { SALT_AND_SIGNAL_MISSIONS } from './salt-and-signal/missions';
import { CLEAR_SIGHT_MISSIONS } from './clear-sight/missions';

export const CAMPAIGNS: Campaign[] = [
  {
    id: 'iron-spring',
    title: 'Iron Spring',
    subtitle: 'Republic of Vardan · Maj. Rhea Calloway',
    faction: 'vardan',
    protagonist: 'calloway',
    blurb:
      'Spring, Year 41. Major Rhea Calloway leads the 3rd Vardani Armoured north across the Hollin Valley to make Isenmark pay for the Gridfall, and finds out her war started before the lights went out.',
    missions: IRON_SPRING_MISSIONS,
    plannedMissions: [
      { title: 'Kettle Convoy', summary: 'Escort a fuel convoy along the edge of the Blackout Zone through eight turns of Ashfall raids. The raiders are thin, and young.' },
      { title: 'White Line', summary: 'Take three Isenmark cities in the snowfields before the thaw ends. Marshal Vehl takes the field. Hask\'s ledger has a date on it that shouldn\'t be there.' },
      { title: 'Anvil Nine', summary: 'A sealed mountain depot full of armour built before the war. The Iron Guard wants it destroyed, Isenmark wants it as proof, and the radio has a voice Rhea knows.' },
      { title: 'Skarnholm', summary: 'The Chancellor orders a refugee port shelled. Hask refuses. Rhea refuses. Hold the town beside Captain Aasen against your own Iron Guard.' },
      { title: 'Iron Spring', summary: 'Declared traitors, the 3rd Armoured breaks out east through Corran Gap toward the Zone, to find out who is broadcasting in her brother\'s voice.' },
    ],
  },
  {
    id: 'rootbound',
    title: 'Rootbound',
    subtitle: 'Verdant Commonwealth · Warden Juno Thale',
    faction: 'verdance',
    protagonist: 'thale',
    blurb:
      'Summer, Year 41. Warden Juno Thale defends the last green place on the continent from hungry invaders, takes in the Ashfall refugees nobody else will, and learns what the Lattice\'s line-workers tried to warn everyone about.',
    missions: ROOTBOUND_MISSIONS,
    plannedMissions: [
      { title: 'The Granary War', summary: 'Retake the southern granary towns from Sahrim. Chair Okal comes in person, and asks to talk in the middle of the battle.' },
      { title: 'The Other Side of the Convoy', summary: 'Raid a Vardani fuel convoy to keep Ashgate\'s hospital lit. The Vardani major lets the last trucks go. Kastrin\'s radio man has a Vardani accent.' },
      { title: 'Ashgate', summary: 'Halcyon drones over the refugee town. They are not attacking refugees; they are hunting for something.' },
      { title: 'Eleven Hundred Reports', summary: 'Race Halcyon\'s burn team to the Lattice maintenance archive at Cinder Flats. Kastrin finds his own handwriting.' },
      { title: 'The Assembly', summary: 'With Chair Okal away at sea, Master Torre throws everything at Greywater. The biggest defensive battle of the war.' },
      { title: 'Kindling', summary: 'Nell tells Thale what Kastrin is hauling into the Zone. Stop the convoy, and fight the people you sheltered.' },
      { title: 'Every Root a Rampart', summary: 'Hold the border against Torre\'s last push, then follow Kastrin into the dark.' },
    ],
  },
  {
    id: 'salt-and-signal',
    title: 'Salt and Signal',
    subtitle: 'Corsa Tidewater League · Cdre. Teo Vasco',
    faction: 'corsa',
    protagonist: 'vasco',
    blurb:
      'Autumn, Year 41. Commodore Teo Vasco runs Halcyon\'s blockade for a woman he doesn\'t trust, and fishes the truth out of a drowned city.',
    missions: SALT_AND_SIGNAL_MISSIONS,
    plannedMissions: [
      { title: 'The Chair\'s Offer', summary: 'Escort Sahrim water tankers into Qasira under Halcyon fire, and see the dry fountains for yourself.' },
      { title: 'Lantern Rock', summary: 'Pick up a passenger the drones are hunting: a radio voice who says he knows where the Core Log sank. He goes pale when he sees Teo\'s lucky coin.' },
      { title: 'Storm Season', summary: 'A fleet battle in a storm against Halcyon\'s main fleet. Sahrim\'s air wing joins, and Mari makes a new rival.' },
      { title: 'The Drowned Harbour', summary: 'Salvage the Core Log from Meridian\'s sunken harbour before Halcyon arrives. Mari covers the retreat.' },
      { title: 'Mari', summary: 'Raid Halcyon\'s offshore platform at Kessel Shoal to bring your daughter home.' },
      { title: 'The Reading', summary: 'The Log speaks: a deliberate order, a warning sent early, and a surge contract signed "S. Okal". Defend Port Lisle while the truth sinks in.' },
      { title: 'Open Water', summary: 'Broadcast what you know from the League\'s highest relay, and send one message east: "Director Sarn. Come and talk."' },
    ],
  },
  {
    id: 'clear-sight',
    title: 'Clear Sight',
    subtitle: 'Halcyon Directorate · Dir. Lio Sarn',
    faction: 'halcyon',
    protagonist: 'sarn',
    blurb:
      'Year 41, start to finish. Director Lio Sarn has spent a year making sure no one learns what happened in the Core on Jubilee Night. He was there. He is running out of places to hide it.',
    missions: CLEAR_SIGHT_MISSIONS,
    plannedMissions: [
      { title: 'The Marshal', summary: 'A secret meeting with Marshal Vehl at a Kestrel mountain lodge, nearly overrun by a Vardani armoured push. Escape through the pass.' },
      { title: 'Picket Line', summary: 'Command the Tessaly blockade. AUGUR forecasts four thousand famine deaths if the line holds. One tanker is marked.' },
      { title: 'Cinder Flats', summary: 'Burn the Lattice maintenance archive before the Verdant rangers reach it. The stamp on the unread reports is your office\'s.' },
      { title: 'A Day Late', summary: 'The drowned harbour, one day after the Corsans. Fight their rearguard and take a prisoner with a very sharp tongue.' },
      { title: 'Hask\'s Contract', summary: 'The Bank sells Hask\'s guns to Halcyon. Hold the border against the Iron Guard, and watch Hask start asking questions.' },
      { title: 'Testimony', summary: 'Varen orders you detained. Break out of your own city with Kit Arden and Mari Vasco.' },
      { title: 'Ninety Seconds', summary: 'At the Zone\'s edge, meet the radio voice and finally say his name.' },
    ],
  },
  {
    id: 'relight',
    title: 'Relight',
    subtitle: 'Finale · Every commander',
    faction: 'vardan',
    protagonist: 'calloway',
    blurb:
      'Winter, Year 41. Everyone is marching on the ruins of Meridian, to seize the Core, to bury it, or to bring the light back for everyone. Unlocked after all four campaigns.',
    unlockAfter: ['iron-spring', 'rootbound', 'salt-and-signal', 'clear-sight'],
    missions: [],
    plannedMissions: [
      { title: 'Convergence', summary: 'Calloway: a reunion in the Zone, with the Iron Guard on your heels and Verdant rangers at your side.' },
      { title: 'The Ninety Seconds', summary: 'Sarn and Vehl: broadcast the confession from the Zone\'s last relay mast while two armies try to knock it down.' },
      { title: 'Neutral Ground', summary: 'Hask and Okal take the fight to the Bank\'s mountain vault, and unmask the broker who has been in every theatre.' },
      { title: 'The Kindled Core', summary: 'Thale and Vasco: stop Kastrin relighting the Core without slaughtering the people you sheltered.' },
      { title: 'Custodian', summary: 'Vasco and Okal: AUGUR takes control of its own drone swarms. Hold the Inner Sea so the coalition can land.' },
      { title: 'Relight', summary: 'Everyone: the last battle in the ruins of Meridian. The line holds. The light comes back, for everyone, and no one holds the switch.' },
    ],
  },
];

export function campaignById(id: string): Campaign | undefined {
  return CAMPAIGNS.find((c) => c.id === id);
}
