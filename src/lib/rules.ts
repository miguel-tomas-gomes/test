import { getCard } from './cards';
import { SIDES, type CaptureStep, type CardDef, type CardInstance, type Cell, type Owner, type Side } from '../types';

/** Random mined tiles for one duel, never the centre (the strongest tile stays clean): `count`
    tiles, or 1-2 when not given. Duarte's duel in the Aula always has 2 (user, 2026-12-08). */
export function rollMines(count?: number): number[] {
  const pool = [0, 1, 2, 3, 5, 6, 7, 8].sort(() => Math.random() - 0.5);
  return pool.slice(0, count ?? (Math.random() < 0.5 ? 1 : 2)).sort((a, b) => a - b);
}

export const BOARD_SIZE = 9;

export const OPPOSITE: Record<Side, Side> = { top: 'bottom', right: 'left', bottom: 'top', left: 'right' };

export function other(owner: Owner): Owner {
  return owner === 'blue' ? 'red' : 'blue';
}

/** Index of the neighbouring tile on `side`, or null at the board edge. */
export function neighborIndex(index: number, side: Side): number | null {
  const row = Math.floor(index / 3);
  const col = index % 3;
  switch (side) {
    case 'top':
      return row > 0 ? index - 3 : null;
    case 'bottom':
      return row < 2 ? index + 3 : null;
    case 'left':
      return col > 0 ? index - 1 : null;
    case 'right':
      return col < 2 ? index + 1 : null;
  }
}

export function emptyBoard(): Cell[] {
  return Array<Cell>(BOARD_SIZE).fill(null);
}

export function emptyCells(cells: Cell[]): number[] {
  return cells.flatMap((c, i) => (c ? [] : [i]));
}

/**
 * Braga's "casas minadas": a card standing on a mined tile has every side 1 lower (a side never
 * drops below 1). Applies to both players, for attacking and for being attacked.
 */
export function minedStats(stats: CardDef['stats']): CardDef['stats'] {
  const d = (v: number) => Math.max(1, v - 1);
  return { top: d(stats.top), right: d(stats.right), bottom: d(stats.bottom), left: d(stats.left) };
}

/** A card's sides as they count on tile `index`. */
export function statsAt(cardId: string, index: number, mines: readonly number[]): CardDef['stats'] {
  const s = getCard(cardId).stats;
  return mines.includes(index) ? minedStats(s) : s;
}

/**
 * Basic rule: the placed card flips every touching opponent card
 * whose facing side is lower than the placed card's side (both read on their own tiles, so mined
 * tiles count; `mines` is empty outside Braga's tavern).
 * Pure: returns the new board and the captures in order (for staggered flips).
 */
export function resolvePlacement(
  cells: Cell[],
  index: number,
  card: CardInstance,
  mines: readonly number[] = [],
): { cells: Cell[]; steps: CaptureStep[] } {
  if (cells[index]) throw new Error(`Tile ${index} is already taken`);
  const next = cells.slice();
  next[index] = card;
  const mine = statsAt(card.cardId, index, mines);
  const steps: CaptureStep[] = [];

  for (const side of SIDES) {
    const j = neighborIndex(index, side);
    const target = j === null ? null : next[j];
    if (j === null || !target || target.owner === card.owner) continue;
    const facing = OPPOSITE[side];
    if (mine[side] > statsAt(target.cardId, j, mines)[facing]) {
      next[j] = { ...target, owner: card.owner };
      steps.push({ index: j, from: facing });
    }
  }
  return { cells: next, steps };
}

export function score(cells: Cell[], hands: Record<Owner, CardInstance[]>): Record<Owner, number> {
  const s: Record<Owner, number> = { blue: hands.blue.length, red: hands.red.length };
  for (const c of cells) if (c) s[c.owner]++;
  return s;
}
