/**
 * Player progress, kept in localStorage under one key. Reads never throw: a missing, broken or
 * blocked save falls back to a fresh one (the game still works, it just won't remember).
 */
import { CARDS, DECK_SIZE, DECK_STAR_CAP, getCard, statTotal } from '../lib/cards';

export const SAVE_KEY = 'duelusitano_save_v1';

/**
 * Prototype: progress lives only in memory, so every page load starts a new game (starter pack
 * first) and any old save is wiped. Set to true to keep progress between visits again.
 */
const PERSIST = false;

export interface PlayerStats {
  wins: number;
  losses: number;
  draws: number;
  /** Wins in a row (a loss or a draw resets it). */
  streak: number;
}

export interface PlayerSave {
  /** How many copies of each card the player owns. */
  ownedCards: Record<string, number>;
  /** The 5 cards played in duels, at most DECK_STAR_CAP (15) stars in total. */
  activeDeck: string[];
  /** Unopened packs. */
  packsAvailable: number;
  stats: PlayerStats;
  /** The starter pack has been opened and the first deck equipped. */
  hasCompletedIntro: boolean;
}

export type MatchResult = 'win' | 'loss' | 'draw';

/** Packs earned per result. */
const PACKS_FOR: Record<MatchResult, number> = { win: 1, loss: 0, draw: 0 };

const KNOWN = new Set(CARDS.map((c) => c.id));

export function newSave(): PlayerSave {
  return {
    ownedCards: {},
    activeDeck: [],
    packsAvailable: 0,
    stats: { wins: 0, losses: 0, draws: 0, streak: 0 },
    hasCompletedIntro: false,
  };
}

const count = (v: unknown) => (Number.isInteger(v) && (v as number) > 0 ? (v as number) : 0);

export function loadSave(): PlayerSave {
  const fresh = newSave();
  try {
    if (!PERSIST) {
      window.localStorage.removeItem(SAVE_KEY);
      return fresh;
    }
    const raw = window.localStorage.getItem(SAVE_KEY);
    if (!raw) return fresh;
    const s = JSON.parse(raw) as Partial<PlayerSave>;
    const owned: Record<string, number> = {};
    for (const [id, n] of Object.entries(s.ownedCards ?? {})) {
      if (KNOWN.has(id) && count(n)) owned[id] = count(n);
    }
    const save: PlayerSave = {
      ownedCards: owned,
      activeDeck: Array.isArray(s.activeDeck) ? s.activeDeck.filter((id) => typeof id === 'string') : [],
      packsAvailable: count(s.packsAvailable),
      stats: {
        wins: count(s.stats?.wins),
        losses: count(s.stats?.losses),
        draws: count(s.stats?.draws),
        streak: count(s.stats?.streak),
      },
      hasCompletedIntro: s.hasCompletedIntro === true,
    };
    // A deck that no longer fits the rules (cards removed from the game, edited save) is rebuilt.
    if (save.hasCompletedIntro && !isValidDeck(save.activeDeck, save.ownedCards)) {
      save.activeDeck = bestDeck(save.ownedCards) ?? [];
    }
    return save;
  } catch {
    return fresh;
  }
}

export function writeSave(save: PlayerSave): void {
  if (!PERSIST) return;
  try {
    window.localStorage.setItem(SAVE_KEY, JSON.stringify(save));
  } catch {
    /* storage unavailable (private mode, quota): progress lasts for this session only */
  }
}

export function deckStars(ids: readonly string[]): number {
  return ids.reduce((sum, id) => sum + getCard(id).stars, 0);
}

/** 5 different known cards, all owned, no two with the same art, at most 15 stars. */
export function isValidDeck(ids: readonly string[], owned?: Record<string, number>): boolean {
  if (ids.length !== DECK_SIZE || new Set(ids).size !== DECK_SIZE) return false;
  if (!ids.every((id) => KNOWN.has(id) && (!owned || (owned[id] ?? 0) > 0))) return false;
  const arts = new Set(ids.map((id) => getCard(id).image ?? id));
  return arts.size === DECK_SIZE && deckStars(ids) <= DECK_STAR_CAP;
}

/**
 * Strongest legal deck from the owned cards: highest sum of side values, 5 cards, at most 15
 * stars, at most one card per illustration (so both forms of a card never share a deck).
 * Returns null when the player owns fewer than 5 usable cards.
 */
export function bestDeck(owned: Record<string, number>): string[] | null {
  const groups = new Map<string, string[]>();
  for (const id of Object.keys(owned)) {
    if (!KNOWN.has(id) || !owned[id]) continue;
    const art = getCard(id).image ?? id;
    groups.set(art, [...(groups.get(art) ?? []), id]);
  }
  // best[k][s] = { value, ids } using k cards and s stars.
  type Cell = { value: number; ids: string[] } | null;
  let best: Cell[][] = Array.from({ length: DECK_SIZE + 1 }, () => Array<Cell>(DECK_STAR_CAP + 1).fill(null));
  best[0][0] = { value: 0, ids: [] };
  for (const options of groups.values()) {
    const next = best.map((row) => row.slice());
    for (let k = 0; k < DECK_SIZE; k++) {
      for (let s = 0; s <= DECK_STAR_CAP; s++) {
        const from = best[k][s];
        if (!from) continue;
        for (const id of options) {
          const card = getCard(id);
          const ns = s + card.stars;
          if (ns > DECK_STAR_CAP) continue;
          const value = from.value + statTotal(card);
          const cur = next[k + 1][ns];
          if (!cur || value > cur.value) next[k + 1][ns] = { value, ids: [...from.ids, id] };
        }
      }
    }
    best = next;
  }
  let pick: Cell = null;
  for (const cell of best[DECK_SIZE]) if (cell && (!pick || cell.value > pick.value)) pick = cell;
  return pick ? pick.ids : null;
}

export function addCards(save: PlayerSave, ids: readonly string[]): PlayerSave {
  const ownedCards = { ...save.ownedCards };
  for (const id of ids) ownedCards[id] = (ownedCards[id] ?? 0) + 1;
  return { ...save, ownedCards };
}

export function recordResult(save: PlayerSave, result: MatchResult): PlayerSave {
  const s = save.stats;
  return {
    ...save,
    packsAvailable: save.packsAvailable + PACKS_FOR[result],
    stats: {
      wins: s.wins + (result === 'win' ? 1 : 0),
      losses: s.losses + (result === 'loss' ? 1 : 0),
      draws: s.draws + (result === 'draw' ? 1 : 0),
      streak: result === 'win' ? s.streak + 1 : 0,
    },
  };
}
