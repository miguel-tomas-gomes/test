import { useEffect, useState } from 'react';
import { Choices, DialogueBox } from './Dialogue';
import { sfx } from '../lib/sound';

export interface BackpackItem {
  id: string;
  name: string;
  image: string;
}

/** Slots in the backpack grid (4 x 2); empty ones are shown as empty recesses. */
const SLOTS = 8;

interface Props {
  items: BackpackItem[];
  /** The main action on the selected item ("Mostrar"). */
  action: string;
  onAction: (item: BackpackItem) => void;
  onClose: () => void;
}

/**
 * The backpack: a small window (same frame as the dialogue) with a grid of item slots. The first
 * item is selected; its name shows under the grid with the main action and "Fechar". Escape closes.
 */
export function Backpack({ items, action, onAction, onClose }: Props) {
  const [sel, setSel] = useState(0);
  const item = items[sel];

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div role="dialog" aria-label="Mochila">
      <DialogueBox window speaker="Mochila">
        <div className="grid grid-cols-4 gap-[clamp(6px,1.4dvh,12px)]">
          {Array.from({ length: SLOTS }, (_, i) => {
            const it = items[i];
            const marked = !!it && i === sel;
            return (
              <button
                key={i}
                type="button"
                disabled={!it}
                aria-label={it ? it.name : 'Vazio'}
                aria-pressed={marked}
                onMouseEnter={() => it && sfx.hover()}
                onClick={() => it && setSel(i)}
                className={`relative aspect-square rounded-[3px] border bg-[#0a1d15] shadow-[inset_0_2px_6px_rgba(0,0,0,0.7)] outline-none ${
                  marked ? 'border-gold' : 'border-rim'
                } ${it ? 'cursor-pointer' : 'cursor-default'}`}
              >
                {it && (
                  <img
                    src={it.image}
                    alt=""
                    draggable={false}
                    className="absolute inset-[8%] size-[84%] object-contain drop-shadow-[0_2px_3px_rgba(0,0,0,0.6)]"
                  />
                )}
              </button>
            );
          })}
        </div>
        <p className="mt-[clamp(8px,1.6dvh,14px)] min-h-[1.4em] font-sans text-[clamp(0.9rem,3dvh,1.3rem)] font-medium leading-snug text-parchment-text">
          {item?.name ?? ''}
        </p>
        <Choices
          options={[
            { label: action, disabled: !item, onPick: () => item && onAction(item) },
            { label: 'Fechar', onPick: onClose },
          ]}
        />
      </DialogueBox>
    </div>
  );
}
