// Faction look: palette + art kit. Every faction fields the same roster, but each draws it
// in its own style so you can tell an Isenmark tank from a Vardan one at a glance.
// This file is the shared contract between the map sprites, the battle scene and the UI.
import type { FactionId } from '@/game/types';

export interface FactionPalette {
  /** Main body colour (team colour). */
  primary: string;
  /** Darker shade of primary for shading / panel lines. */
  shade: string;
  /** Lighter tint of primary for highlights. */
  light: string;
  /** Secondary colour (trim, stripes, camo second tone). */
  secondary: string;
  /** Small bright accent (lights, insignia, visor glow). */
  accent: string;
  /** Outline / darkest colour. */
  ink: string;
  /** Infantry skin-neutral fabric (uniform base when not primary). */
  cloth: string;
}

/**
 * Art kit: drives silhouette and detail choices in every unit/building drawer.
 * - hull: overall vehicle/ship body language.
 * - camo: surface pattern painted over hulls.
 * - headgear: infantry helmet / hat style.
 * - trim: extra decorative element.
 */
export interface FactionKit {
  hull: 'boxy' | 'sleek' | 'organic' | 'ornate' | 'nautical' | 'angular' | 'scrap' | 'alpine';
  camo: 'none' | 'stripes' | 'splinter' | 'leaf' | 'sand' | 'wave' | 'circuit' | 'patch';
  headgear: 'helmet' | 'furhood' | 'boonie' | 'wrap' | 'beret' | 'visor' | 'gasmask' | 'alpinecap';
  trim: 'rivets' | 'frost' | 'netting' | 'gold' | 'rope' | 'glow' | 'scrapplate' | 'chevron';
  emblem: 'cogstar' | 'crystal' | 'oak' | 'sun' | 'anchor' | 'eye' | 'brokenring' | 'kestrel';
}

export interface FactionArt {
  palette: FactionPalette;
  kit: FactionKit;
}

export const FACTION_ART: Record<FactionId, FactionArt> = {
  vardan: {
    palette: { primary: '#d23a2e', shade: '#8f2119', light: '#f07a5e', secondary: '#3b3f47', accent: '#ffd34d', ink: '#2a1412', cloth: '#7d5a44' },
    kit: { hull: 'boxy', camo: 'none', headgear: 'helmet', trim: 'rivets', emblem: 'cogstar' },
  },
  isenmark: {
    palette: { primary: '#2f6fd6', shade: '#1c4590', light: '#7fb0ff', secondary: '#e8f0fa', accent: '#bff3ff', ink: '#101c33', cloth: '#5d6b7d' },
    kit: { hull: 'sleek', camo: 'splinter', headgear: 'furhood', trim: 'frost', emblem: 'crystal' },
  },
  verdance: {
    palette: { primary: '#2f9e55', shade: '#1b6634', light: '#78d48e', secondary: '#6b4f2a', accent: '#e8f27a', ink: '#0f2414', cloth: '#5f6b3a' },
    kit: { hull: 'organic', camo: 'leaf', headgear: 'boonie', trim: 'netting', emblem: 'oak' },
  },
  sahrim: {
    palette: { primary: '#e0a92e', shade: '#a2731a', light: '#ffd77a', secondary: '#f3e6c4', accent: '#3fd0c9', ink: '#2e1f08', cloth: '#c9a97a' },
    kit: { hull: 'ornate', camo: 'sand', headgear: 'wrap', trim: 'gold', emblem: 'sun' },
  },
  corsa: {
    palette: { primary: '#169c9c', shade: '#0d6366', light: '#62d8d0', secondary: '#f1ede2', accent: '#ff7a59', ink: '#082a2b', cloth: '#3f5e78' },
    kit: { hull: 'nautical', camo: 'wave', headgear: 'beret', trim: 'rope', emblem: 'anchor' },
  },
  halcyon: {
    palette: { primary: '#8a52d9', shade: '#56309a', light: '#c4a0ff', secondary: '#dfe3ee', accent: '#5ef2ff', ink: '#1a0f2e', cloth: '#4b4f63' },
    kit: { hull: 'angular', camo: 'circuit', headgear: 'visor', trim: 'glow', emblem: 'eye' },
  },
  ashfall: {
    palette: { primary: '#4a4448', shade: '#2a2629', light: '#7d7479', secondary: '#ff6a1f', accent: '#ffb347', ink: '#140f10', cloth: '#5b4a3c' },
    kit: { hull: 'scrap', camo: 'patch', headgear: 'gasmask', trim: 'scrapplate', emblem: 'brokenring' },
  },
  kestrel: {
    palette: { primary: '#f07c1e', shade: '#a84f0c', light: '#ffb070', secondary: '#f6f3ee', accent: '#2d2d2d', ink: '#2b1606', cloth: '#7a7f86' },
    kit: { hull: 'alpine', camo: 'stripes', headgear: 'alpinecap', trim: 'chevron', emblem: 'kestrel' },
  },
};

/** Neutral buildings / unowned things. */
export const NEUTRAL_PALETTE: FactionPalette = {
  primary: '#b9b4aa',
  shade: '#7d786f',
  light: '#e2ded5',
  secondary: '#8d8a84',
  accent: '#fff6d8',
  ink: '#2b2925',
  cloth: '#8d8a84',
};
