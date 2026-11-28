// Parameterised character portraits. Commanders and story characters both describe their
// look with a PortraitSpec; src/art/portraits.ts renders it (with bespoke extra detail for
// the eight commanders). Story data (src/campaign/characters.ts) only needs this file.

export type Mood = 'neutral' | 'happy' | 'angry' | 'sad' | 'surprised' | 'determined' | 'smug' | 'worried';

export interface PortraitSpec {
  /** Skin tone, hex. */
  skin: string;
  hair: {
    style:
      | 'short'
      | 'buzz'
      | 'long'
      | 'ponytail'
      | 'bun'
      | 'curly'
      | 'mohawk'
      | 'bald'
      | 'braids'
      | 'swept'
      | 'bob'
      | 'undercut'
      | 'locs';
    color: string;
  };
  /** Iris colour, hex. */
  eyes?: string;
  facialHair?: 'none' | 'stubble' | 'beard' | 'mustache' | 'goatee';
  age?: 'young' | 'adult' | 'older' | 'elder';
  build?: 'slim' | 'average' | 'broad';
  outfit: {
    style: 'uniform' | 'officer' | 'fatigues' | 'suit' | 'labcoat' | 'worker' | 'flightsuit' | 'naval' | 'civilian' | 'coat';
    color: string;
    trim?: string;
  };
  headwear?: 'none' | 'beret' | 'cap' | 'peaked' | 'helmet' | 'hood' | 'bandana' | 'headset' | 'goggles' | 'fur' | 'scarf' | 'tricorn';
  accessory?: 'none' | 'glasses' | 'eyepatch' | 'scar' | 'earpiece' | 'monocle' | 'cigar' | 'medals' | 'visor' | 'mask' | 'earring';
  /** Free-text art note for humans; the renderer ignores it. */
  note?: string;
}
