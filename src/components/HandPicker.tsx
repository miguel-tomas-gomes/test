import { useLayoutEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { cardName, DECK_SIZE, getCard } from '../lib/cards';
import { sfx } from '../lib/sound';
import { Card } from './Card';
import { Choices, DialogueBox, type Choice } from './Dialogue';

/** Cards in the collection box: much bigger than the old window's spares (user, 2026-12-07). */
const BOX_CARD = 'clamp(6.5rem, 21dvh, 11rem)';

/** One owned copy of a card (`key` tells copies apart). */
export interface Copy {
  key: string;
  id: string;
}

/** Every owned copy, best first. */
export function ownedCopies(owned: Record<string, number>): Copy[] {
  return Object.keys(owned)
    .filter((id) => (owned[id] ?? 0) > 0)
    .map(getCard)
    .sort((a, b) => b.stars - a.stars || cardName(a).localeCompare(cardName(b), 'pt'))
    .flatMap((c) => Array.from({ length: owned[c.id] }, (_, k) => ({ key: `${c.id}#${k}`, id: c.id })));
}

/** Where the player's hand sits on screen; the window covers everything else. */
function useHandRect() {
  const [rect, setRect] = useState<DOMRect | null>(null);
  useLayoutEffect(() => {
    const measure = () => setRect(document.querySelector('[data-hand="blue"]')?.getBoundingClientRect() ?? null);
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, []);
  return rect;
}

/**
 * Picking the hand inside the duel (test version, 2026-12-07): the opponent's column is already
 * dealt; this window covers the board and the opponent, leaving only the player's own column in
 * view. Each card picked from the collection swooshes into the column, one at a time, like the
 * deal; a card tapped in the column goes back (BattleScreen handles the column).
 */
export function HandPicker({
  copies,
  picked,
  portrait,
  onPick,
  onStart,
  onBack,
}: {
  copies: Copy[];
  /** Keys of the copies already in the column, in order. */
  picked: string[];
  portrait: boolean;
  onPick: (copy: Copy) => void;
  onStart: () => void;
  onBack: () => void;
}) {
  const hand = useHandRect();
  const full = picked.length >= DECK_SIZE;
  const used = useMemo(() => new Set(picked), [picked]);

  // The window fills the screen beside the hand column (to its right; above the row on tall screens).
  const gap = 6;
  const place: { inset?: number; top?: number; bottom?: number; left?: number; right?: number; height?: number } = !hand
    ? { inset: 0 }
    : portrait
      ? { left: 0, right: 0, top: 0, height: Math.max(0, hand.top - gap) }
      : { top: 0, bottom: 0, right: 0, left: hand.right + gap };

  const answers: Choice[] = [
    { label: 'Iniciar duelo', onPick: onStart, disabled: !full },
    { label: 'Voltar', onPick: onBack },
  ];

  return (
    <motion.div
      // No dark backdrop behind the window (user, 2026-12-07): the window itself covers the board.
      // Starts right beside the column (no left padding) and grows rightward (user, 2026-12-07).
      className="pointer-events-none fixed z-40 flex items-center justify-start p-[max(2.5dvh,12px)] pl-0"
      style={place}
      role="dialog"
      aria-modal="true"
      aria-label="Escolhe a tua mão"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.25 }}
    >
      <motion.div
        className="pointer-events-auto relative flex max-h-full w-full max-w-[64rem] flex-col"
        initial={{ y: 10, scale: 0.98 }}
        animate={{ y: 0, scale: 1 }}
        transition={{ duration: 0.3, ease: 'easeOut' }}
      >
        <DialogueBox window speaker={`Escolhe a tua mão · ${picked.length}/${DECK_SIZE}`}>
          <div
            className="max-h-[calc(100dvh-17rem)] overflow-y-auto overflow-x-hidden px-[6px] py-[clamp(6px,1.4dvh,12px)] [scrollbar-color:#9a7d45_transparent] [scrollbar-width:thin]"
          >
            <div className="flex flex-wrap content-start justify-center gap-[clamp(8px,1.6dvh,16px)]">
              {copies.map((c) => {
                const taken = used.has(c.key);
                const off = taken || full;
                return (
                  <button
                    key={c.key}
                    type="button"
                    disabled={off}
                    aria-label={cardName(getCard(c.id))}
                    className={`group block shrink-0 outline-none focus-visible:ring-2 focus-visible:ring-gold ${off ? 'cursor-default' : 'cursor-pointer'}`}
                    style={{ width: BOX_CARD }}
                    onMouseEnter={() => !off && sfx.hover()}
                    onClick={() => onPick(c)}
                  >
                    <div
                      className={`transition-[transform,filter] duration-150 ${off ? '' : 'group-hover:-translate-y-[5%]'}`}
                      // Picked copies stay in place, darkened (the box never reflows).
                      style={{ filter: taken ? 'brightness(0.3) saturate(0.4)' : full ? 'brightness(0.6)' : undefined }}
                    >
                      <Card card={getCard(c.id)} owner="blue" />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
          {/* Answers in one row at the window's bottom left (user, 2026-12-07). Remounted when the hand
              fills up, so "Iniciar duelo" becomes the current answer. */}
          <div className="flex justify-start">
            <Choices key={String(full)} options={answers} />
          </div>
        </DialogueBox>
      </motion.div>
    </motion.div>
  );
}
