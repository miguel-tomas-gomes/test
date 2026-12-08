/** What packs contain. Every function returns card ids; nothing here touches the save. */
import type { CardDef, Stars } from '../types';
import { CARDS, getCard } from './cards';

const art = (c: CardDef) => c.image ?? c.id;

/** One random card of the given ranks whose art isn't in `usedArt` (falls back to any art). */
function draw(stars: readonly Stars[], usedArt: Set<string>): string {
  const pool = CARDS.filter((c) => stars.includes(c.stars));
  const fresh = pool.filter((c) => !usedArt.has(art(c)));
  const from = fresh.length ? fresh : pool;
  const card = from[Math.floor(Math.random() * from.length)];
  usedArt.add(art(card));
  return card.id;
}

/**
 * The `n` weakest cards of the lowest rank, art not in `usedArt`: lowest stat total first, then
 * lowest best side (a single high side is what captures). Equal cards are shuffled, so a tie for
 * the last place varies between visits.
 */
function weakest(n: number, usedArt: Set<string>): string[] {
  const sides = (c: CardDef) => [c.stats.top, c.stats.right, c.stats.bottom, c.stats.left];
  const total = (c: CardDef) => sides(c).reduce((a, b) => a + b, 0);
  const peak = (c: CardDef) => Math.max(...sides(c));
  const low = Math.min(...CARDS.map((c) => c.stars));
  const pool = CARDS.filter((c) => c.stars === low)
    .map((c) => ({ c, r: Math.random() }))
    .sort((a, b) => total(a.c) - total(b.c) || peak(a.c) - peak(b.c) || a.r - b.r)
    .map((x) => x.c);
  const out: string[] = [];
  for (const c of pool) {
    if (out.length === n) break;
    if (usedArt.has(art(c))) continue;
    usedArt.add(art(c));
    out.push(c.id);
  }
  return out;
}

/** Weighted pick of a rank:weights are [1★, 2★, 3★, 4★, 5★]. */
function rollStars(weights: [number, number, number, number, number]): Stars {
  const total = weights.reduce((a, b) => a + b, 0);
  let r = Math.random() * total;
  for (let i = 0; i < weights.length; i++) {
    r -= weights[i];
    if (r < 0) return (i + 1) as Stars;
  }
  return 1;
}

/** Cards in every pack. */
export const PACK_SIZE = 5;

/**
 * Every pack is a whole deck, rigged: one card of each rank, 1★ to 5★, revealed in rising order
 * (a rare, an epic and, last, a legendary among them). Exactly 15★, the deck cap, so it's as
 * strong as a deck can be and still valid. All different art.
 */
export function deckPack(): string[] {
  const used = new Set<string>();
  return [draw([1], used), draw([2], used), draw([3], used), draw([4], used), draw([5], used)];
}

/** An unrigged pack: four cards of any rank (mostly low), the last one 2★ or better. Unused for now. */
export function randomPack(): string[] {
  const used = new Set<string>();
  const low = () => draw([rollStars([36, 34, 22, 6, 2])], used);
  return [low(), low(), low(), low(), draw([rollStars([0, 50, 32, 13, 5])], used)];
}

/** Bragança's regional card: Inês plays it, and gives it to whoever beats her. */
export const BRAGANCA_PRIZE = 'careto';

/** The starter pack's guaranteed 5★ (user, 2026-12-07). */
export const STARTER_LEGEND = 'adamastor';

/**
 * The first pack (academy intro; was Bragança). Starter pack: one random 1★ card, two random 3★
 * (user, 2026-12-08: "two medium cards"), then a random 4★ and, last, the Adamastor (revealed rising).
 * Inês: the four WEAKEST 1★ cards plus the Careto de Podence (8★), so the first duel is an easy
 * win (user, 2026-12-01). No art is shared between the two hands, and the starter never holds the
 * Careto.
 */
export function bragancaDecks(): { starter: string[]; ines: string[] } {
  const used = new Set<string>([art(getCard(BRAGANCA_PRIZE)), art(getCard(STARTER_LEGEND))]);
  const ines = [...weakest(4, used), BRAGANCA_PRIZE];
  // The 3★ draws never hand out Jorge's prize (Esfera Armilar) before he does. Added after Inês's
  // pick so her hand is unchanged.
  used.add(art(getCard(AULA_PRIZE)));
  // One 1★, two medium 3★ cards (user, 2026-12-08; were two more 1★), the random 4★, the Adamastor.
  const starter = [draw([1], used), draw([3], used), draw([3], used), draw([4], used), STARTER_LEGEND];
  return { starter, ines };
}

/**
 * Inês's hand in rematches, once the Careto is yours: her same four weak cards, and in the
 * Careto's place one random 2★ or 3★ card (a new pick for each rematch from the tavern), art not already in her hand
 * (user, 2026-12-01).
 */
export function inesRematch(ines: readonly string[]): string[] {
  const used = new Set(ines.map((id) => art(getCard(id))));
  return [...ines.filter((id) => id !== BRAGANCA_PRIZE), draw([2, 3], used)];
}

/** Braga's regional card: António always plays it (its 3★ form). */
export const BRAGA_CARD = 'bacalhau_3';

/**
 * António (Braga's main tavern): the three weakest 1★ cards, the Bacalhau (3★, always) and one
 * random 3★ card, all different art (user, 2026-12-02). The random card is re-picked each duel.
 * Cards whose art the player owns are skipped (the Bacalhau excepted); when too few unowned 1★
 * cards are left, the weakest owned ones fill in, so the hand is always full. Once the player has
 * won the Bacalhau (`rematch`), a random 2★ or 3★ card takes its place, as Inês does after the
 * Careto (user, 2026-12-02).
 */
export function antonioHand(owned: Iterable<string>, rematch = false): string[] {
  const hand = new Set<string>([art(getCard(BRAGA_CARD))]);
  const avoid = new Set(hand);
  for (const id of owned) {
    try {
      avoid.add(art(getCard(id)));
    } catch {
      /* unknown id in an old save: ignore */
    }
  }
  const weak = weakest(3, avoid);
  for (const id of weak) hand.add(art(getCard(id)));
  if (weak.length < 3) weak.push(...weakest(3 - weak.length, hand));
  for (const a of hand) avoid.add(a);
  return [...weak, rematch ? draw([2, 3], avoid) : BRAGA_CARD, draw([3], avoid)];
}

/** Jorge's prize for the first win against Duarte in the Aula (user, 2026-12-08; was the Bacalhau). */
export const AULA_PRIZE = 'armilar';

/**
 * Duarte in the Aula (user, 2026-12-08): the four WEAKEST 1★ cards plus one good card, a random
 * 4★, like Inês's first hand. Art the player owns is skipped (too few unowned 1★ left -> the
 * weakest owned ones fill in), and he never holds the Careto or Jorge's prize. Re-picked each duel.
 */
export function rivalHand(owned: Iterable<string>): string[] {
  const keep = new Set<string>([art(getCard(BRAGANCA_PRIZE)), art(getCard(AULA_PRIZE))]);
  const avoid = new Set(keep);
  for (const id of owned) {
    try {
      avoid.add(art(getCard(id)));
    } catch {
      /* unknown id in an old save: ignore */
    }
  }
  const weak = weakest(4, avoid);
  if (weak.length < 4) {
    const hand = new Set<string>([...keep, ...weak.map((id) => art(getCard(id)))]);
    weak.push(...weakest(4 - weak.length, hand));
  }
  for (const id of weak) avoid.add(art(getCard(id)));
  return [...weak, draw([4], avoid)];
}

/**
 * The stranger in Braga: the five weakest cards in the game, any rank (lowest stat total, then
 * lowest best side), skipping every card whose art the player already owns, so whatever hand they
 * build he never mirrors it and the card they take from him is always new (user, 2026-12-02).
 */
export function strangerHand(owned: Iterable<string>): string[] {
  const used = new Set<string>();
  for (const id of owned) {
    try {
      used.add(art(getCard(id)));
    } catch {
      /* unknown id in an old save: ignore */
    }
  }
  const sides = (c: CardDef) => [c.stats.top, c.stats.right, c.stats.bottom, c.stats.left];
  const total = (c: CardDef) => sides(c).reduce((a, b) => a + b, 0);
  const peak = (c: CardDef) => Math.max(...sides(c));
  const pool = CARDS.map((c) => ({ c, r: Math.random() }))
    .sort((a, b) => total(a.c) - total(b.c) || peak(a.c) - peak(b.c) || a.r - b.r)
    .map((x) => x.c);
  const out: string[] = [];
  for (const c of pool) {
    if (out.length === PACK_SIZE) break;
    if (used.has(art(c))) continue;
    used.add(art(c));
    out.push(c.id);
  }
  return out;
}

/** The weakest card among `ids` (lowest stat total, then lowest best side): what the stranger steals. */
export function weakestOf(ids: readonly string[]): string | undefined {
  const sides = (c: CardDef) => [c.stats.top, c.stats.right, c.stats.bottom, c.stats.left];
  const total = (c: CardDef) => sides(c).reduce((a, b) => a + b, 0);
  const peak = (c: CardDef) => Math.max(...sides(c));
  return [...ids]
    .map((id) => getCard(id))
    .sort((a, b) => total(a) - total(b) || peak(a) - peak(b))[0]?.id;
}

/** A 4★/5★ card gets the hero reveal (gold flash + deep hum, `sfx.rare`). */
export function isHero(card: CardDef): boolean {
  return card.stars >= 4;
}
