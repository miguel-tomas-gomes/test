export const FACTIONS = ['reis', 'mar', 'mitos', 'cultura', 'monumentos'] as const;
export type Faction = (typeof FACTIONS)[number];

export const SIDES = ['top', 'right', 'bottom', 'left'] as const;
export type Side = (typeof SIDES)[number];

export type Stats = Record<Side, number>;
export type Stars = 1 | 2 | 3 | 4 | 5;

export interface LocalText {
  pt: string;
  en?: string;
}

/** One entry in src/data/cards.json. */
export type Tier = 'common' | 'rare' | 'epic' | 'legendary';

export interface CardDef {
  id: string;
  /** Plain string, or { pt, en } once translations exist. */
  name: string | LocalText;
  faction: Faction;
  stars: Stars;
  tier?: Tier;
  /** Id of the stronger version this card can evolve into. */
  evolvesTo?: string;
  stats: Stats;
  /** File name inside /public/cards/ (transparent WebP, 512 px, made by scripts/clean_art.py). Omit to show the faction emblem. */
  image?: string;
  /** Show the illustration mirrored left-to-right. */
  mirror?: boolean;
  lore?: LocalText;
}

/** Blue = the player, red = the opponent. */
export type Owner = 'blue' | 'red';

export interface CardInstance {
  uid: string;
  cardId: string;
  owner: Owner;
}

/** A board tile: empty or holding one card. */
export type Cell = CardInstance | null;

export interface CaptureStep {
  index: number;
  /** Side of the captured card that faced its capturer. */
  from: Side;
}
