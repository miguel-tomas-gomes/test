import { getCard } from './cards';
import { SIDES, type CaptureStep, type CardInstance, type Cell, type Owner, type Side } from '../types';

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
 * Basic rule: the placed card flips every touching opponent card
 * whose facing side is lower than the placed card's side.
 * Pure: returns the new board and the captures in order (for staggered flips).
 */
export function resolvePlacement(cells: Cell[], index: number, card: CardInstance): { cells: Cell[]; steps: CaptureStep[] } {
  if (cells[index]) throw new Error(`Tile ${index} is already taken`);
  const next = cells.slice();
  next[index] = card;
  const mine = getCard(card.cardId).stats;
  const steps: CaptureStep[] = [];

  for (const side of SIDES) {
    const j = neighborIndex(index, side);
    const target = j === null ? null : next[j];
    if (j === null || !target || target.owner === card.owner) continue;
    const facing = OPPOSITE[side];
    if (mine[side] > getCard(target.cardId).stats[facing]) {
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
