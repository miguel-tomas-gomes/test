import { useState } from 'react';
import { motion } from 'framer-motion';
import { getCard } from '../lib/cards';
import type { CardDef, Cell } from '../types';
import { Card, type FlipCue } from './Card';
import { MinedTile, MineMedallion } from './MineMark';
import { minedStats } from '../lib/rules';

interface BoardProps {
  cells: Cell[];
  flips: Record<number, FlipCue>;
  /** Player may place the selected card now. */
  canPlace: boolean;
  /** Card selected in the player's hand, shown as a ghost on the hovered tile. */
  preview: CardDef | null;
  onPlace: (index: number) => void;
  /** Slot under the keyboard cursor or a dragged card: highlighted, with the ghost preview. */
  focusCell?: number | null;
  /** Card that was dropped by drag: it appears in place instead of flying in from the hand. */
  instantUid?: string | null;
  /** Mined tiles (Braga): marked, and a card on one shows its sides 1 lower with a medallion. */
  mines?: readonly number[];
}

/** A card as it counts on a tile: lowered on a mined one. */
const onTile = (card: CardDef, mined: boolean): CardDef => (mined ? { ...card, stats: minedStats(card.stats) } : card);

/** Placement snap: drops in slightly enlarged and settles with a crisp spring. */
const SNAP = { type: 'spring', stiffness: 620, damping: 26, mass: 0.7 } as const;

/**
 * Open 3x3 grid on the velvet: thin brushed-gold lines, filigree at the outer corners,
 * no tile boxes. Cards sit inside each slot with a small margin so the lines stay visible.
 */
export function Board({ cells, flips, canPlace, preview, onPlace, focusCell = null, instantUid = null, mines = [] }: BoardProps) {
  const [hover, setHover] = useState<number | null>(null);

  return (
    <div data-board className="relative">
      <GridLines />
      <div className="relative grid grid-cols-[repeat(3,var(--c))]">
        {cells.map((cell, i) => {
          const mined = mines.includes(i);
          return (
          <div key={i} data-drop-cell={i} className="relative aspect-[9/10]">
            {mined && !cell && <MinedTile />}
            {focusCell === i && (
              <div aria-hidden="true" className="pointer-events-none absolute inset-[2%] z-20 outline-2 outline-offset-0 outline-[#fde047]" />
            )}
            <div className="absolute inset-[3.5%]">
              {cell ? (
                <motion.div
                  data-cell
                  layoutId={cell.uid === instantUid ? undefined : cell.uid}
                  className="absolute inset-0 z-10"
                  transition={{ layout: { duration: 0.28, ease: 'easeOut' } }}
                >
                  <motion.div initial={{ scale: 1.18 }} animate={{ scale: 1 }} transition={SNAP}>
                    <Card card={onTile(getCard(cell.cardId), mined)} owner={cell.owner} flip={flips[i] ?? null} />
                  </motion.div>
                  {/* A card on a mine wears the "−1" medallion on its top-right corner. */}
                  {mined && <MineMedallion style={{ right: '-5%', top: '-4%', width: '20%', zIndex: 5 }} />}
                </motion.div>
              ) : (
                <button
                  type="button"
                  aria-label={`Casa ${i + 1}`}
                  disabled={!canPlace}
                  onClick={() => onPlace(i)}
                  onMouseEnter={() => setHover(i)}
                  onMouseLeave={() => setHover((h) => (h === i ? null : h))}
                  className={`absolute inset-0 outline-none transition-colors ${
                    canPlace
                      ? 'cursor-pointer hover:bg-[#b59449]/10 focus-visible:bg-[#b59449]/15'
                      : 'cursor-default'
                  }`}
                >
                  {canPlace && preview && (hover === i || focusCell === i) && (
                    <div className="pointer-events-none absolute inset-0 opacity-50">
                      <Card card={onTile(preview, mined)} owner="blue" />
                    </div>
                  )}
                </button>
              )}
            </div>
          </div>
          );
        })}
      </div>
    </div>
  );
}

function GridLines() {
  const line = 'brass-line pointer-events-none absolute';
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0">
      {/* Outer frame */}
      <div className={`${line} left-0 right-0 top-0 h-[2px]`} />
      <div className={`${line} bottom-0 left-0 right-0 h-[2px]`} />
      <div className={`${line} vertical bottom-0 left-0 top-0 w-[2px]`} />
      <div className={`${line} vertical bottom-0 right-0 top-0 w-[2px]`} />
      {/* Inner lines */}
      <div className={`${line} left-0 right-0 top-1/3 h-[2px] -translate-y-1/2`} />
      <div className={`${line} left-0 right-0 top-2/3 h-[2px] -translate-y-1/2`} />
      <div className={`${line} vertical bottom-0 left-1/3 top-0 w-[2px] -translate-x-1/2`} />
      <div className={`${line} vertical bottom-0 left-2/3 top-0 w-[2px] -translate-x-1/2`} />
      {/* Corner filigree */}
      <Filigree className="left-0 top-0 -translate-x-[20%] -translate-y-[20%]" />
      <Filigree className="right-0 top-0 translate-x-[20%] -translate-y-[20%] -scale-x-100" />
      <Filigree className="bottom-0 left-0 -translate-x-[20%] translate-y-[20%] -scale-y-100" />
      <Filigree className="bottom-0 right-0 translate-x-[20%] translate-y-[20%] -scale-100" />
    </div>
  );
}

const GOLD = '#c9a85a';
const GOLD_FILL = '#d4af37';

/** One arm of the corner ornament, running right along the top edge (corner at 20,20). */
function FiligreeArm() {
  return (
    <g>
      {/* Outer rail, parallel to the grid edge */}
      <path d="M20 13 H66" strokeWidth="0.9" />
      <path d="M26 16.5 H44" strokeWidth="0.5" opacity="0.8" />
      {/* Main acanthus scroll ending in a spiral */}
      <path d="M22 12 C32 1, 49 1, 58 8 C64 13, 61 19, 55.5 18 C51 17, 51.5 11.5, 56 12.2 C58.5 12.6, 58.6 15.4, 56.5 15.4" strokeWidth="1.1" />
      {/* Second, smaller curl and tapering tail */}
      <path d="M58 8 C66 2.5, 77 3.5, 84 9 C87.5 12, 85.5 15.5, 82.5 14.6 C80.5 14, 81 11.8, 83 12.2" strokeWidth="0.85" />
      <path d="M84 9 Q92 12.5 99 13.5" strokeWidth="0.6" />
      {/* Leaves */}
      <path d="M36 6.2 Q40 1.2 46 2.6 Q41.5 6.6 36 6.2 Z" fill={GOLD_FILL} fillOpacity="0.85" strokeWidth="0.4" />
      <path d="M45 9.5 Q49.5 7 53 9.8 Q48.6 11.8 45 9.5 Z" fill={GOLD_FILL} fillOpacity="0.7" strokeWidth="0.4" />
      <path d="M67 5.3 Q70.5 1.5 75 2.7 Q71.5 5.8 67 5.3 Z" fill={GOLD_FILL} fillOpacity="0.75" strokeWidth="0.4" />
      <path d="M30 9.5 Q31.5 6.4 34.5 6.8" strokeWidth="0.5" />
      {/* Beads */}
      <circle cx="71" cy="13" r="1" fill={GOLD_FILL} stroke="none" />
      <circle cx="91" cy="15.8" r="0.9" fill={GOLD_FILL} stroke="none" />
      <circle cx="95.5" cy="16.4" r="0.6" fill={GOLD_FILL} stroke="none" />
    </g>
  );
}

/** Antique-gold corner ornament (drawn for the top-left corner, mirrored elsewhere). */
function Filigree({ className }: { className: string }) {
  return (
    <svg
      viewBox="0 0 100 100"
      className={`absolute h-[calc(var(--c)*0.6)] w-[calc(var(--c)*0.6)] drop-shadow-[0_1px_2px_rgba(0,0,0,0.85)] ${className}`}
      fill="none"
      stroke={GOLD}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {/* Two arms, mirrored across the diagonal */}
      <FiligreeArm />
      <g transform="matrix(0 1 1 0 0 0)">
        <FiligreeArm />
      </g>
      {/* Double inner bracket hugging the grid corner */}
      <path d="M20 38 V20 H38" strokeWidth="0.9" />
      <path d="M24 31 V24 H31" strokeWidth="0.6" opacity="0.85" />
      <circle cx="24" cy="24" r="1" fill={GOLD_FILL} stroke="none" />
      {/* Corner rosette: eight petals in a ring */}
      <circle cx="11" cy="11" r="7" strokeWidth="0.7" />
      <circle cx="11" cy="11" r="8.6" strokeWidth="0.4" opacity="0.7" />
      {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => (
        <ellipse key={a} cx="11" cy="6.6" rx="1.5" ry="3.1" transform={`rotate(${a} 11 11)`} fill={GOLD_FILL} fillOpacity="0.8" strokeWidth="0.3" />
      ))}
      <circle cx="11" cy="11" r="1.8" fill="#f3dc8f" stroke={GOLD_FILL} strokeWidth="0.4" />
      {/* Small diamond pointing outward on the diagonal */}
      <path d="M1.2 1.2 L3.6 0.6 L2.4 2.4 L0.6 3.6 Z" fill={GOLD_FILL} stroke="none" />
    </svg>
  );
}
