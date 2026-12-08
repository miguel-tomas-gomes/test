import { getCard, statTotal } from './cards';
import { emptyCells, resolvePlacement } from './rules';
import type { CardInstance, Cell } from '../types';

export interface AiMove {
  handIndex: number;
  cell: number;
}

/** Most cards the other side could flip with one reply. */
function bestReply(cells: Cell[], replyHand: CardInstance[], mines: readonly number[]): number {
  let best = 0;
  const free = emptyCells(cells);
  for (const card of replyHand) {
    for (const cell of free) best = Math.max(best, resolvePlacement(cells, cell, card, mines).steps.length);
  }
  return best;
}

/** How often the opponent plays a casual move instead of its best one. */
const CASUAL_CHANCE = 0.55;
/** How much it cares about the player's counter-attack (0 = not at all). */
const CAUTION = 1.5;
/** Random wobble added to each move's score, so it doesn't always find the sharpest play. */
const NOISE = 10;

/**
 * A fair, beatable opponent. Scores every (card, tile) pair: cards flipped now, minus a
 * light worry about the player's best reply, minus a small cost for spending strong cards
 * early, plus noise. Sometimes it simply plays any move that captures something (or any
 * move at all), the way a casual player would.
 */
export function chooseMove(cells: Cell[], hand: CardInstance[], opponentHand: CardInstance[], mines: readonly number[] = []): AiMove {
  const free = emptyCells(cells);
  const early = free.length / cells.length;
  const moves: { move: AiMove; flips: number; value: number }[] = [];

  hand.forEach((card, handIndex) => {
    const spend = statTotal(getCard(card.cardId)) * 0.05 * early;
    for (const cell of free) {
      const res = resolvePlacement(cells, cell, card, mines);
      const flips = res.steps.length;
      const threat = free.length === 1 ? 0 : bestReply(res.cells, opponentHand, mines);
      const value = flips * 10 - threat * CAUTION - spend + Math.random() * NOISE;
      moves.push({ move: { handIndex, cell }, flips, value });
    }
  });

  if (Math.random() < CASUAL_CHANCE) {
    const capturing = moves.filter((m) => m.flips > 0);
    const pool = capturing.length && Math.random() < 0.6 ? capturing : moves;
    return pool[Math.floor(Math.random() * pool.length)].move;
  }
  return moves.reduce((a, b) => (b.value > a.value ? b : a)).move;
}
