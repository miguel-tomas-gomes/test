import raw from '../data/cards.json';
import { FACTIONS, SIDES, type CardDef, type Faction } from '../types';

export const DECK_SIZE = 5;
export const DECK_STAR_CAP = 15;

/** Checks one cards.json entry. Returns a list of problems (empty = valid). */
function validate(entry: unknown, seen: Set<string>): string[] {
  const problems: string[] = [];
  const c = entry as Partial<CardDef>;
  if (typeof c.id !== 'string' || !c.id) problems.push('missing "id"');
  else if (seen.has(c.id)) problems.push(`duplicate id "${c.id}"`);
  if (typeof c.name !== 'string' && typeof c.name?.pt !== 'string') problems.push('"name" must be a string or { "pt": "..." }');
  if (!FACTIONS.includes(c.faction as Faction)) problems.push(`"faction" must be one of ${FACTIONS.join(', ')}`);
  if (![1, 2, 3, 4, 5].includes(c.stars as number)) problems.push('"stars" must be 1-5');
  if (c.image !== undefined && typeof c.image !== 'string') problems.push('"image" must be a file name');
  if (c.mirror !== undefined && typeof c.mirror !== 'boolean') problems.push('"mirror" must be true or false');
  if (typeof c.stats !== 'object' || c.stats === null) problems.push('missing "stats"');
  else {
    for (const side of SIDES) {
      const v = c.stats[side];
      if (!Number.isInteger(v) || v < 1 || v > 10) problems.push(`stats.${side} must be an integer 1-10`);
    }
  }
  return problems;
}

function loadCards(): CardDef[] {
  const list: CardDef[] = [];
  const seen = new Set<string>();
  (raw as unknown[]).forEach((entry, i) => {
    const problems = validate(entry, seen);
    if (problems.length) {
      console.warn(`[cards.json] entry #${i} skipped: ${problems.join('; ')}`, entry);
      return;
    }
    const card = entry as CardDef;
    seen.add(card.id);
    list.push(card);
  });
  return list;
}

export const CARDS: CardDef[] = loadCards();
const CARD_BY_ID: Record<string, CardDef> = Object.fromEntries(CARDS.map((c) => [c.id, c]));

export function getCard(id: string): CardDef {
  const card = CARD_BY_ID[id];
  if (!card) throw new Error(`Unknown card id "${id}"`);
  return card;
}

export function cardName(card: CardDef): string {
  return typeof card.name === 'string' ? card.name : card.name.pt;
}

/** Card face value: 10 is shown as "A". */
export function statLabel(n: number): string {
  return n >= 10 ? 'A' : String(n);
}

export function statTotal(card: CardDef): number {
  return SIDES.reduce((sum, s) => sum + card.stats[s], 0);
}

function shuffle<T>(items: readonly T[]): T[] {
  const a = items.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Random hand of 5 different cards, at most `cap` stars in total. */
export function randomDeck(cap = DECK_STAR_CAP): string[] {
  for (let attempt = 0; attempt < 300; attempt++) {
    const picked: CardDef[] = [];
    let stars = 0;
    for (const card of shuffle(CARDS)) {
      const slotsLeft = DECK_SIZE - picked.length - 1;
      if (stars + card.stars + slotsLeft <= cap) {
        picked.push(card);
        stars += card.stars;
        if (picked.length === DECK_SIZE) return picked.map((c) => c.id);
      }
    }
  }
  return shuffle(CARDS).slice(0, DECK_SIZE).map((c) => c.id);
}

/**
 * Value bands used when dealing (side totals): high = 4-5★ (24-30), medium = 3★ (19-22),
 * low = 1-2★ (7-13, so a low card is clearly weaker).
 */
const HIGH = CARDS.filter((c) => c.stars >= 4);
const MEDIUM = CARDS.filter((c) => c.stars === 3);
const LOW = CARDS.filter((c) => c.stars <= 2);

/** How many cards of each band a hand gets: [high, medium, low]. */
const PLAYER_MIX: [number, number, number] = [2, 2, 1];
const ENEMY_MIX: [number, number, number] = [0, 4, 1];

/**
 * [player hand, opponent hand], 5 different cards each, no card in both (and never two forms of
 * the same card in one hand):
 *   player:    two high, two medium, one low
 *   opponent:  four medium, one low
 */
export function dealHands(playerDeck?: readonly string[], opponent?: readonly string[]): [string[], string[]] {
  // A scripted opponent (a tavern host) brings her own fixed hand.
  if (playerDeck && playerDeck.length === DECK_SIZE && opponent && opponent.length === DECK_SIZE) {
    return [shuffle(playerDeck), shuffle(opponent)];
  }
  if (playerDeck && playerDeck.length === DECK_SIZE) return [shuffle(playerDeck), matchedHand(playerDeck)];
  const taken = new Set<string>();
  const build = ([high, medium, low]: [number, number, number]) => {
    const hand: CardDef[] = [];
    const usedArt = new Set<string>();
    const pick = (pool: CardDef[], n: number) => {
      for (const c of shuffle(pool)) {
        if (n === 0) break;
        const art = c.image ?? c.id;
        if (taken.has(c.id) || usedArt.has(art)) continue;
        hand.push(c);
        taken.add(c.id);
        usedArt.add(art);
        n--;
      }
    };
    pick(HIGH, high);
    pick(MEDIUM, medium);
    pick(LOW, low);
    return shuffle(hand).map((c) => c.id);
  };
  const player = build(PLAYER_MIX);
  const enemy = build(ENEMY_MIX);
  if (player.length < DECK_SIZE || enemy.length < DECK_SIZE) return [randomDeck(), randomDeck()];
  return [player, enemy];
}

/**
 * Opponent for the player's own deck: 5 different cards (none of the player's, no shared art)
 * whose stars add up to the deck's total or up to 2 less, so a starter deck meets a fair duel and
 * a stronger deck meets a stronger opponent.
 */
function matchedHand(playerDeck: readonly string[]): string[] {
  const target = playerDeck.reduce((sum, id) => sum + getCard(id).stars, 0);
  const banned = new Set(playerDeck.map((id) => getCard(id).image ?? id));
  const pool = CARDS.filter((c) => !banned.has(c.image ?? c.id));
  for (let attempt = 0; attempt < 400; attempt++) {
    const picked: CardDef[] = [];
    const arts = new Set<string>();
    let stars = 0;
    for (const card of shuffle(pool)) {
      const art = card.image ?? card.id;
      const slotsLeft = DECK_SIZE - picked.length - 1;
      if (arts.has(art) || stars + card.stars + slotsLeft > target) continue;
      picked.push(card);
      arts.add(art);
      stars += card.stars;
      if (picked.length === DECK_SIZE) break;
    }
    if (picked.length === DECK_SIZE && stars >= target - 2) return picked.map((c) => c.id);
  }
  return randomDeck(target);
}
