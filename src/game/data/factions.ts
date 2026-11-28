// The eight nations of the Meridian. Gameplay-neutral data (names, lore hooks, which
// commanders they field). Colours and art kits live in src/art/factionArt.ts.
import type { CommanderId, FactionId } from '../types';

export interface FactionDef {
  id: FactionId;
  name: string; // full name
  short: string; // display name
  demonym: string;
  motto: string;
  commanders: CommanderId[];
  /** One-paragraph identity used by menus and the story bible. */
  blurb: string;
}

export const FACTIONS: Record<FactionId, FactionDef> = {
  vardan: {
    id: 'vardan',
    name: 'Republic of Vardan',
    short: 'Vardan',
    demonym: 'Vardani',
    motto: 'Forged together.',
    commanders: ['calloway'],
    blurb:
      'A river-valley republic of steelworks and rail yards. Proud, loud and parliamentary, Vardan builds the tanks the rest of the continent envies. It lost three cities the night the Lattice went dark, and it wants someone to answer for it.',
  },
  isenmark: {
    id: 'isenmark',
    name: 'Isenmark Compact',
    short: 'Isenmark',
    demonym: 'Isenmarker',
    motto: 'The line holds.',
    commanders: ['vehl'],
    blurb:
      'A cold northern compact of fjord fortresses and old Accord families. Isenmark drafted the Meridian Accord forty years ago and still behaves as its guardian. Its soldiers are patient and disciplined, and its leaders keep secrets.',
  },
  verdance: {
    id: 'verdance',
    name: 'Verdant Commonwealth',
    short: 'Verdance',
    demonym: 'Verdant',
    motto: 'Every root a rampart.',
    commanders: ['thale'],
    blurb:
      'Endless forest and farm cooperatives, governed by assemblies that argue until dawn. The Commonwealth never trusted the Lattice and kept its own small grids, so it weathered the Gridfall best. Now everyone wants its grain, and it fights the way foresters do: from cover, and stubbornly.',
  },
  sahrim: {
    id: 'sahrim',
    name: 'Sahrim Concession',
    short: 'Sahrim',
    demonym: 'Sahrimi',
    motto: 'Everything has a price.',
    commanders: ['okal'],
    blurb:
      'Desert trade-ports and solar fields run as a consortium of merchant houses. Sahrim sold power to the Lattice and loans to everyone. War is bad for business until it becomes the business, and the Concession hires the best air wings money can buy.',
  },
  corsa: {
    id: 'corsa',
    name: 'Corsa Tidewater League',
    short: 'Corsa',
    demonym: 'Corsan',
    motto: 'The sea remembers.',
    commanders: ['vasco'],
    blurb:
      'A rowdy league of island free-ports, shipyards and fishing towns. Corsa votes by show of hands on deck and settles feuds with regattas. Its smugglers kept the coasts fed after the Gridfall, and its navy is the only thing that holds the Inner Sea together.',
  },
  halcyon: {
    id: 'halcyon',
    name: 'Halcyon Directorate',
    short: 'Halcyon',
    demonym: 'Halcyite',
    motto: 'Clarity is control.',
    commanders: ['sarn'],
    blurb:
      'A gleaming technocratic city-state that engineered and maintained the Lattice. Halcyon is run by a Directorate of engineers who think in models and margins. Its drones and sensors see everything, and the rest of the continent suspects it knew the Gridfall was coming.',
  },
  ashfall: {
    id: 'ashfall',
    name: 'Ashfall Collective',
    short: 'Ashfall',
    demonym: 'Ashborn',
    motto: 'We kept the lights.',
    commanders: ['kastrin'],
    blurb:
      'Survivors of the Blackout Zone, the dead ring of land around ruined Meridian: line-workers, refugees, deserters and their children. They field welded scrap and stolen armour and share everything. Every capital calls them bandits; they call themselves the only people the Accord forgot to save.',
  },
  kestrel: {
    id: 'kestrel',
    name: 'Kestrel Cantons',
    short: 'Kestrel',
    demonym: 'Kestrel',
    motto: 'A contract is a vow.',
    commanders: ['hask'],
    blurb:
      'A confederation of mountain cantons that has not lost a war in three hundred years, mostly by renting its artillery to whoever pays. Kestrel banks hold half the continent\'s debt. Its gunners are precise, dry-humoured and neutral, until the contract says otherwise.',
  },
};

export const FACTION_IDS = Object.keys(FACTIONS) as FactionId[];
