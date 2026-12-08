/**
 * The game's buttons (DESIGN.md "Buttons"):
 *   PlateButton  plate pointed at both ends on a shadow straight below, gold rim, slate face (2026-12-08)
 *   TextButton   no frame, Cinzel caps; a small gold diamond shows on hover
 *   IconMedal    round lacquer medallion with a gold hairline, for screen controls
 * States (hover lift, press, keyboard focus, disabled) live in index.css (.plate / .text-btn / .medal).
 * The plate frame is drawn in real pixels from the button's measured size, so the corners and lines
 * stay the same at any width, and the focus ring follows the notched outline.
 */
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { motion, type HTMLMotionProps } from 'framer-motion';

/**
 * `primary` (e.g. "Guardar progresso"): parchment face, ink text. Default = secondary: lacquer face,
 * parchment text. Hover lifts the face off its shadow, a press lands it on the shadow (index.css).
 */
export function PlateButton({
  children,
  className = '',
  type = 'button',
  primary = false,
  ...rest
}: HTMLMotionProps<'button'> & { children: ReactNode; primary?: boolean }) {
  const ref = useRef<HTMLButtonElement>(null);
  const [[w, h], setBox] = useState<[number, number]>([0, 0]);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => setBox([el.offsetWidth, el.offsetHeight]);
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  return (
    <motion.button
      ref={ref}
      type={type}
      {...rest}
      className={`plate relative isolate inline-grid place-items-center whitespace-nowrap font-serif uppercase tracking-[0.12em] outline-none ${
        primary ? 'plate-primary font-extrabold text-ink' : 'font-bold text-parchment-text'
      } ${className}`}
    >
      {w > 0 && (
        <svg aria-hidden="true" focusable="false" className="pointer-events-none absolute inset-0 -z-10 overflow-visible" width={w} height={h} viewBox={`0 0 ${w} ${h}`}>
          {/* Keyboard focus: the plate's own outline, 4 px outside it. */}
          <path className="plate-focus" d={pointed(-4, -4, w + 8, h + 8)} fill="none" stroke="#fde047" strokeWidth="2" />
          {/* Hard shadow straight below; the face lifts off it (hover) and lands on it (press). */}
          <path d={pointed(0, 5, w, h)} fill="var(--color-night)" />
          <g className="plate-lift">
            <path d={pointed(0, 0, w, h)} fill="url(#ui-brass)" stroke="var(--color-rim)" strokeWidth="1.2" />
            <path d={pointed(2.5, 2.5, w - 5, h - 5)} fill={primary ? 'url(#rn-parch)' : 'url(#ui-slate)'} />
            <path d={pointed(6, 5.5, w - 12, h - 11)} fill="none" stroke="var(--color-muted-gold)" strokeOpacity="0.5" strokeWidth="0.8" />
          </g>
        </svg>
      )}
      <span className="plate-label relative px-[8px]">{children}</span>
    </motion.button>
  );
}

/** A plate pointed at both ends, like the answer plates (user, 2026-12-08; was a slanted parallelogram). */
const pointed = (x: number, y: number, w: number, h: number) => {
  const d = Math.min(h * 0.32, w / 4);
  return `M${x + d} ${y} H${x + w - d} L${x + w} ${y + h / 2} L${x + w - d} ${y + h} H${x + d} L${x} ${y + h / 2} Z`;
};

export function TextButton({ children, className = '', type = 'button', ...rest }: HTMLMotionProps<'button'> & { children: ReactNode }) {
  return (
    <motion.button
      type={type}
      {...rest}
      className={`text-btn inline-flex items-center gap-[0.6em] font-serif font-bold uppercase tracking-[0.12em] outline-none ${className}`}
    >
      <span aria-hidden className="text-btn-mark inline-block size-[0.45em] rotate-45 bg-antique-gold" />
      {children}
    </motion.button>
  );
}

interface MedalProps {
  label: string;
  onClick: () => void;
  /** Toggle state for aria-pressed (music / sound on). */
  pressed?: boolean;
  /** Shown muted (a toggle that is off). */
  off?: boolean;
  className?: string;
  children: ReactNode;
}

export function IconMedal({ label, onClick, pressed, off = false, className = 'size-11', children }: MedalProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      aria-pressed={pressed}
      title={label}
      className={`medal relative grid place-items-center outline-none ${off ? 'medal-off' : ''} ${className}`}
    >
      <svg aria-hidden="true" focusable="false" viewBox="0 0 44 44" className="pointer-events-none absolute inset-0 size-full overflow-visible">
        <circle className="plate-focus" cx="22" cy="22" r="22.5" fill="none" stroke="#fde047" strokeWidth="2" />
        <circle cx="22" cy="22" r="19" fill="url(#ui-med)" stroke="rgba(4,7,6,0.95)" strokeWidth="1.2" />
        <circle className="plate-ln" cx="22" cy="22" r="16.2" fill="none" stroke="#9a7d45" strokeWidth="0.9" />
        <circle className="plate-press" cx="22" cy="22" r="19" fill="url(#ui-press)" />
      </svg>
      <span className="relative grid size-[42%] place-items-center [&>*]:size-full">{children}</span>
    </button>
  );
}
