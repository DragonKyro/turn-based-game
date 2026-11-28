// Campaign data model. Campaigns are pure data: the mission runner (src/store/missionRunner.ts)
// plays briefings, fires triggers and checks objectives; the engine only ever sees ordinary
// actions plus 'spawn' / 'setFunds' script actions issued by the runner.
import type { CommanderId, FactionId, Seat, UnitKind, VictoryCondition } from '@/game/types';
import type { LevelDef } from '@/game/level';
import type { Mood, PortraitSpec } from '@/art/portraitSpec';

export type CharacterId = string;

export interface Character {
  id: CharacterId;
  name: string;
  /** Rank / role shown under the name in dialogue. */
  title: string;
  faction: FactionId | null;
  /** Commanders reuse their bespoke commander portrait. */
  commander?: CommanderId;
  portrait?: PortraitSpec;
  bio: string;
}

export interface DialogueLine {
  /** A Character id, a CommanderId (commanders are characters too), or 'narrator'. */
  who: CharacterId | 'narrator';
  mood?: Mood;
  text: string;
  /** Which side of the dialogue box the portrait sits on (default: left for the player's side). */
  side?: 'left' | 'right';
}

export type Scene = DialogueLine[];

export type TriggerCondition =
  | { type: 'turnStart'; turn: number; seat?: Seat } // start of round `turn` (for `seat`, default the player)
  | { type: 'unitsLeft'; seat: Seat; atMost: number } // seat has <= N units (commander included)
  | { type: 'captured'; x: number; y: number; by?: Seat } // building at x,y now owned by `by` (default player)
  | { type: 'commanderHp'; seat: Seat; atMost: number } // that seat's commander at <= N HP (1-100)
  | { type: 'unitInArea'; seat: Seat; x1: number; y1: number; x2: number; y2: number }; // any unit of seat inside rect

export interface Reinforcement {
  owner: Seat;
  units: { kind: UnitKind; x: number; y: number; hp?: number }[];
}

export interface MissionTrigger {
  id: string;
  when: TriggerCondition;
  /** Dialogue shown when it fires (each trigger fires once). */
  scene?: Scene;
  reinforcements?: Reinforcement[];
  /** Grant funds to a seat. */
  funds?: { seat: Seat; amount: number }[];
}

export interface MissionSeat {
  faction: FactionId;
  commander: CommanderId;
  /** Display name in HUD (defaults to the commander's name). */
  name?: string;
  team?: number;
}

export interface Mission {
  id: string;
  /** e.g. "Chapter 1" */
  chapter: string;
  title: string;
  /** Shown on the mission card. */
  summary: string;
  level: LevelDef;
  /** Seat the human plays. All other seats are AI. */
  playerSeat: Seat;
  /** Overrides level seats (faction/commander per seat). Length must equal level.seats. */
  seats: MissionSeat[];
  /** Human-readable objective lines shown in the HUD. */
  objectives: string[];
  /** Overrides level.victory if set. */
  victory?: VictoryCondition[];
  briefing: Scene;
  victoryScene: Scene;
  defeatScene?: Scene;
  triggers?: MissionTrigger[];
}

export interface Campaign {
  id: string;
  title: string;
  subtitle: string;
  faction: FactionId;
  /** The point-of-view character. */
  protagonist: CharacterId;
  blurb: string;
  /** Campaign ids that must be finished first (the finale needs all four). */
  unlockAfter?: string[];
  /** Planned missions not yet implemented, listed so the menu can show the arc. */
  plannedMissions?: { title: string; summary: string }[];
  missions: Mission[];
}
