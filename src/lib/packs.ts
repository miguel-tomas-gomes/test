/** What packs contain. Every function returns card ids; nothing here touches the save. */
import type { CardDef, Stars } from '../types';
import { CARDS } from './cards';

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

/** Weighted pick of a rank: weights are [1★, 2★, 3★, 4★, 5★]. */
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
 * The first pack is the whole starter deck, rigged: one card of each rank, 1★ to 5★, revealed
 * in rising order (a rare, an epic and, last, a legendary among them). Exactly 15★, the deck
 * cap, so it's as strong as a starter deck can be and still valid. All different art.
 */
export function firstPack(): string[] {
  const used = new Set<string>();
  return [draw([1], used), draw([2], used), draw([3], used), draw([4], used), draw([5], used)];
}

/** An earned pack: four cards of any rank (mostly low), the last one 2★ or better. */
export function randomPack(): string[] {
  const used = new Set<string>();
  const low = () => draw([rollStars([36, 34, 22, 6, 2])], used);
  return [low(), low(), low(), low(), draw([rollStars([0, 50, 32, 13, 5])], used)];
}

/** A 4★/5★ card gets the hero reveal (gold flash + chime). */
export function isHero(card: CardDef): boolean {
  return card.stars >= 4;
}
