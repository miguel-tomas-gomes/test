import { useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Music, Settings, Volume2, VolumeX, X } from 'lucide-react';
import { IconMedal, PlateButton } from './Buttons';
import { DialogueBox } from './Dialogue';
import { music } from '../lib/music';
import { isMuted, setMuted, sfx } from '../lib/sound';

interface Props {
  /** "Guardar progresso": true when the game was written. */
  onSave: () => boolean;
  /** "Começar de novo" (after the confirm). */
  onNewGame: () => void;
  /** Medal size classes (the duel's short layout uses size-9). */
  className?: string;
}

/**
 * Music / sound switch: a lacquer diamond on a hard shadow with the icon upright inside. Switching
 * turns the diamond a quarter; off = muted gold.
 */
function DiamondToggle({ label, aria, on, onToggle, children }: { label: string; aria: string; on: boolean; onToggle: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-label={aria}
      aria-pressed={on}
      title={aria}
      onClick={onToggle}
      onMouseEnter={() => sfx.hover()}
      className={`group flex items-center gap-[12px] font-serif text-[clamp(0.72rem,2dvh,0.85rem)] font-bold uppercase tracking-[0.14em] outline-none ${
        on ? 'text-parchment-text/85' : 'text-parchment-text/45'
      }`}
    >
      <span className="relative grid size-[34px] place-items-center">
        <span
          aria-hidden
          className="absolute inset-[3px] transition-transform duration-200 ease-out"
          style={{ rotate: on ? '45deg' : '135deg' }}
        >
          <span className="absolute inset-0 translate-x-[4px] translate-y-[4px] bg-night" />
          <span className="absolute inset-0 bg-slate shadow-[inset_0_0_0_1.5px_var(--color-antique-gold)] group-focus-visible:shadow-[inset_0_0_0_1.5px_var(--color-antique-gold),0_0_0_3px_#fde047]" />
        </span>
        <span className={`relative size-[15px] [&>*]:size-full ${on ? 'text-gold-hi' : 'text-antique-gold/50'}`}>{children}</span>
      </span>
      {label}
    </button>
  );
}

/** Window event that opens the Opções window from elsewhere (the map menu). */
export const OPEN_OPTIONS = 'duelo:open-options';

interface Opt {
  label: string;
  pick: () => void;
}

/**
 * The cogwheel medal and its "Opções" window (approved preview art-preview/map-frame.html,
 * 2026-12-02): a central window in the dialogue frame, everything centred, with "Guardar progresso" /
 * "Recomeçar" on one row and the music and sound medals below a divider. "Recomeçar" asks first. Clicking outside or
 * Escape closes it. While it is open it takes every key (capture phase), so the screen behind
 * (map choices, typed lines, the duel's keyboard play) never reacts.
 */
export function OptionsMedal({ onSave, onNewGame, className = 'size-11' }: Props) {
  const [open, setOpen] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [saved, setSaved] = useState<'ok' | 'fail' | null>(null);
  const [sel, setSel] = useState(0);
  const [stampKey, setStampKey] = useState(0);
  const [musicOn, setMusicOn] = useState(music.isEnabled);
  const [muted, setMutedState] = useState(isMuted);

  const close = () => setOpen(false);
  const show = () => {
    setConfirm(false);
    setSaved(null);
    setSel(0);
    setMusicOn(music.isEnabled());
    setMutedState(isMuted());
    setOpen(true);
  };

  const opts: Opt[] = confirm
    ? [
        // Cancelar on the left, Recomeçar on the right, both secondary plates (user, 2026-12-03).
        {
          label: 'Cancelar',
          pick: () => {
            setConfirm(false);
            setSel(1);
          },
        },
        {
          label: 'Recomeçar',
          pick: () => {
            setOpen(false);
            onNewGame();
          },
        },
      ]
    : [
        {
          label: 'Guardar progresso',
          pick: () => {
            setSaved(onSave() ? 'ok' : 'fail');
            // Every save stamps again.
            setStampKey((k) => k + 1);
          },
        },
        {
          label: 'Recomeçar',
          pick: () => {
            setConfirm(true);
            setSel(0);
          },
        },
      ];

  // Other menus (the map's "Opções" answer) open this window with an OPEN_OPTIONS event.
  const showRef = useRef(show);
  showRef.current = show;
  useEffect(() => {
    const on = () => showRef.current();
    window.addEventListener(OPEN_OPTIONS, on);
    return () => window.removeEventListener(OPEN_OPTIONS, on);
  }, []);

  const optsRef = useRef(opts);
  optsRef.current = opts;
  const selRef = useRef(sel);
  selRef.current = sel;
  const groupRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      // Tab and Shift+Tab still move focus inside the window (the sound medals are buttons).
      if (e.key === 'Tab') return;
      e.stopImmediatePropagation();
      if (e.key === 'Escape') {
        e.preventDefault();
        setOpen(false);
      } else if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) {
        e.preventDefault();
        const next = (selRef.current + 1) % 2;
        setSel(next);
        groupRef.current?.querySelectorAll<HTMLButtonElement>('button[data-opt]')[next]?.focus();
        sfx.hover();
      } else if (e.key === 'Enter' || e.key === ' ') {
        // A focused medal handles its own Enter/Space.
        if (document.activeElement instanceof HTMLButtonElement && document.activeElement.dataset.opt === undefined) return;
        e.preventDefault();
        optsRef.current[selRef.current]?.pick();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [open]);

  return (
    <>
      <IconMedal className={className} label="Opções" onClick={show}>
        <Settings />
      </IconMedal>
      {createPortal(
        <AnimatePresence>
          {open && (
            <motion.div
              key="options"
              className="fixed inset-0 z-[60] grid place-items-center bg-black/55 p-4"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              // React events bubble out of a portal to the screen that owns the medal (the duel
              // listens for pointer events): keep them inside the window.
              onPointerDown={(e) => {
                e.stopPropagation();
                if (e.target === e.currentTarget) close();
              }}
              onPointerUp={(e) => e.stopPropagation()}
              onPointerMove={(e) => e.stopPropagation()}
              onClick={(e) => e.stopPropagation()}
              role="dialog"
              aria-modal="true"
              aria-label={confirm ? 'Recomeçar' : 'Opções'}
            >
              <motion.div className={`relative ${confirm ? 'w-max min-w-[min(94vw,38rem)] max-w-[94vw]' : 'w-[min(94vw,38rem)]'}`} initial={{ y: 8 }} animate={{ y: 0 }} transition={{ duration: 0.2, ease: 'easeOut' }}>
                <DialogueBox window center speaker={confirm ? 'Recomeçar' : 'Opções'}>
                  {confirm && (
                    <p className="font-sans text-[clamp(0.82rem,2.4dvh,1.05rem)] whitespace-nowrap font-medium leading-snug text-parchment-text">
                      Recomeçar o jogo do início? O progresso que não guardaste perde-se.
                    </p>
                  )}
                  {/* The first answer is the primary plate (save / confirm), the second the
                      secondary one (user, 2026-12-02). Arrow keys move the keyboard focus ring. */}
                  <div ref={groupRef} role="group" className={`${confirm ? 'mt-[clamp(16px,3.2dvh,28px)]' : 'mt-[clamp(8px,1.6dvh,14px)]'} flex flex-row flex-wrap justify-center gap-[clamp(10px,2.4vw,20px)]`}>
                    {opts.map((o, i) => (
                      <PlateButton
                        key={o.label}
                        primary={false}
                        data-opt
                        onMouseEnter={() => {
                          if (i === sel) return;
                          setSel(i);
                          sfx.hover();
                        }}
                        onFocus={() => setSel(i)}
                        onClick={() => o.pick()}
                        className="h-[clamp(40px,6.4dvh,50px)] px-[clamp(16px,2.6dvh,26px)] text-[clamp(0.72rem,2.1dvh,0.92rem)]"
                      >
                        {o.label}
                      </PlateButton>
                    ))}
                  </div>

                  {!confirm && (
                    <>
                      <div className="mt-[clamp(14px,2.8dvh,24px)] flex w-full items-center justify-center gap-[clamp(20px,4dvh,36px)]">
                        <DiamondToggle
                          label="Música"
                          on={musicOn}
                          aria={musicOn ? 'Desligar música' : 'Ligar música'}
                          onToggle={() => {
                            music.setEnabled(!musicOn);
                            setMusicOn(!musicOn);
                          }}
                        >
                          <Music />
                        </DiamondToggle>
                        <DiamondToggle
                          label="Som"
                          on={!muted}
                          aria={muted ? 'Ativar som' : 'Silenciar'}
                          onToggle={() => {
                            setMuted(!muted);
                            setMutedState(!muted);
                          }}
                        >
                          {muted ? <VolumeX /> : <Volume2 />}
                        </DiamondToggle>
                      </div>
                      {/* Saved: a red notary stamp lands on the window. Failure: a plain line (kept
                          laid out so the window doesn't grow). */}
                      <p aria-live="polite" className={`mt-[10px] min-h-[1.3em] font-sans text-sm font-medium text-antique-gold ${saved === 'fail' ? '' : 'sr-only'}`}>
                        {saved === 'fail' ? 'Não foi possível guardar neste navegador.' : saved === 'ok' ? 'Progresso guardado.' : ''}
                      </p>
                      <AnimatePresence>
                        {saved === 'ok' && (
                          <motion.span
                            key={stampKey}
                            aria-hidden
                            className="pointer-events-none absolute bottom-[clamp(10px,2dvh,18px)] right-[clamp(18px,3dvh,30px)] border-[3px] border-double border-wax bg-parch/90 px-[0.9em] py-[0.35em] font-serif text-[clamp(0.72rem,2dvh,0.9rem)] font-extrabold uppercase tracking-[0.18em] text-wax"
                            initial={{ opacity: 0, scale: 1.9, rotate: -18 }}
                            animate={{ opacity: 1, scale: 1, rotate: -8 }}
                            exit={{ opacity: 0 }}
                            transition={{ duration: 0.14, ease: 'easeIn' }}
                          >
                            Guardado
                          </motion.span>
                        )}
                      </AnimatePresence>
                    </>
                  )}
                </DialogueBox>
                {/* Top-right X closes the window (user, 2026-12-03). */}
                <button
                  type="button"
                  aria-label="Fechar"
                  onClick={close}
                  className="absolute right-[clamp(30px,5.6dvh,46px)] top-[clamp(22px,4dvh,34px)] z-10 grid size-[clamp(28px,4.6dvh,38px)] cursor-pointer place-items-center text-[#e9d9a8] outline-none transition-transform hover:scale-110 focus-visible:scale-110"
                  // Ink outline (four hard shadows) + hard offset shadow, like the other ornaments.
                  style={{ filter: 'drop-shadow(1.5px 0 0 var(--color-night)) drop-shadow(-1.5px 0 0 var(--color-night)) drop-shadow(0 1.5px 0 var(--color-night)) drop-shadow(0 -1.5px 0 var(--color-night)) drop-shadow(2.5px 2.5px 0 var(--color-night))' }}
                >
                  <X className="size-[70%]" strokeWidth={2.6} />
                </button>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>,
        document.body,
      )}
    </>
  );
}
