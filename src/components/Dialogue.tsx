import { createContext, useContext, useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { sfx } from '../lib/sound';

/** Quick, decisive ease with no overshoot, shared by the bold menus. */
export const SNAP = [0.2, 0.8, 0.2, 1] as const;
/** Size of the name tab / title plaque text. */
const LABEL_FS = 'clamp(0.75rem,2.3dvh,1.05rem)';
/** Academy name tab / plaque: much smaller (user, 2026-12-08). */
const LABEL_FS_SYM = 'clamp(0.72rem,2.1dvh,0.95rem)';

/**
 * Academy menus (user, 2026-12-08, preview art-preview/menus-academia.html: "Simétrica", "Ardósia",
 * name on the left, 5★ rosette corners): a straight box with the card frames' azulejo rosette in
 * each corner on a slate panel, a small level name tab, answers as plates pointed at both ends with
 * the shadow straight below. Every DialogueBox and Choices inside <AcademyMenus> uses it; the other
 * screens keep the slanted bold menus.
 */
// On by default (user, 2026-12-08: "update all other UI in game accordingly"); the slanted bold menus
// stay in the code for the unused tavern/map screens only if a screen sets this to false.
const SymContext = createContext(true);
export function AcademyMenus({ children }: { children: ReactNode }) {
  return <SymContext.Provider value>{children}</SymContext.Provider>;
}
/** Rosette size for a box of height h (38 px on a big screen, smaller on short ones; was 58, user
    asked for smaller rosettes, 2026-12-08). */
const rosette = (h: number) => Math.round(Math.max(16, Math.min(28, h * 0.15)));

/** An element's measured size (border box), kept current. */
function useSize<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [size, setSize] = useState<[number, number]>([0, 0]);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => setSize([el.offsetWidth, el.offsetHeight]);
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, size] as const;
}

type Pt = [number, number];
const pts = (p: Pt[]) => p.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
const shift = (p: Pt[], dx: number, dy: number): Pt[] => p.map(([x, y]) => [x + dx, y + dy]);

/**
 * The charter's four corners, `i` px inside the outer edge: the left edge is taller than the right
 * (top-left sits lower than top-right) and the bottom-right is pulled in, so the box reads slanted.
 */
function charter(w: number, h: number, i: number): Pt[] {
  const t = Math.min(14, h * 0.08);
  const rb = Math.min(18, w * 0.03);
  const lb = Math.min(10, w * 0.02);
  return [
    [i, t + i],
    [w - i, i],
    [w - rb - i, h - i],
    [lb + i, h - t - i],
  ];
}

/**
 * The frame behind a text box or window: hard offset plate (oxblood for speech, night for windows),
 * brushed-gold rail, lacquer panel, muted-gold hairline. `split`: two plates that meet on a gold
 * seam, flying in from opposite corners (the Opções window).
 */
function CharterFrame({ w, h, speech, split }: { w: number; h: number; speech: boolean; split: boolean }) {
  const id = useId().replace(/:/g, '');
  const outer = charter(w, h, 0);
  const panel = charter(w, h, 3.5);
  const hair = charter(w, h, 11);
  const shadow = shift(outer, 12, 10);
  const shadowFill = speech ? 'var(--color-oxblood)' : 'var(--color-night)';
  const reduce = useReducedMotion();

  if (!split) {
    return (
      <svg aria-hidden focusable="false" className="pointer-events-none absolute inset-0 overflow-visible" width={w} height={h}>
        <polygon points={pts(shadow)} fill={shadowFill} />
        <polygon points={pts(outer)} fill="url(#ui-brass)" stroke="var(--color-rim)" strokeWidth="1.5" />
        <polygon points={pts(panel)} fill="url(#ui-lacq)" />
        <polygon points={pts(hair)} fill="none" stroke="var(--color-muted-gold)" strokeWidth="1" />
      </svg>
    );
  }

  // Seam from 60% along the top to 42% along the bottom; the panels stop 3 px short of it on each
  // side, so a 6 px gold seam shows between them.
  const seam = (y: number, g: number) => w * 0.6 + (w * 0.42 - w * 0.6) * (y / h) + g;
  const far = 60;
  const left = (g: number) => pts([[-far, -far], [seam(-far, g), -far], [seam(h + far, g), h + far], [-far, h + far]]);
  const right = (g: number) => pts([[seam(-far, g), -far], [w + far, -far], [w + far, h + far], [seam(h + far, g), h + far]]);
  const half = (side: 'l' | 'r') => {
    const sign = side === 'l' ? -1 : 1;
    return (
      <motion.g
        initial={reduce ? { opacity: 0 } : { opacity: 0, x: 110 * sign, y: -50 * sign, rotate: -5 }}
        animate={{ opacity: 1, x: 0, y: 0, rotate: 0 }}
        transition={{ duration: 0.3, ease: SNAP }}
      >
        <g clipPath={`url(#${id}${side})`}>
          <polygon points={pts(shadow)} fill={shadowFill} />
          <polygon points={pts(outer)} fill="url(#ui-brass)" stroke="var(--color-rim)" strokeWidth="1.5" />
        </g>
        <g clipPath={`url(#${id}${side}p)`}>
          <polygon points={pts(panel)} fill="url(#ui-lacq)" />
        </g>
      </motion.g>
    );
  };
  return (
    <svg aria-hidden focusable="false" className="pointer-events-none absolute inset-0 overflow-visible" width={w} height={h}>
      <defs>
        <clipPath id={`${id}l`}><polygon points={left(0)} /></clipPath>
        <clipPath id={`${id}r`}><polygon points={right(0)} /></clipPath>
        <clipPath id={`${id}lp`}><polygon points={left(-3)} /></clipPath>
        <clipPath id={`${id}rp`}><polygon points={right(3)} /></clipPath>
      </defs>
      {half('l')}
      {half('r')}
      <motion.polygon
        points={pts(hair)}
        fill="none"
        stroke="var(--color-muted-gold)"
        strokeWidth="1"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.28, duration: 0.2 }}
      />
    </svg>
  );
}

const rect = (w: number, h: number, i: number): Pt[] => [[i, i], [w - i, i], [w - i, h - i], [i, h - i]];

/** The 5★ card corner (Card.tsx `Corner`, stars 5), drawn top-left in a 24-unit box. */
function RosetteCorner() {
  const g = 'url(#dl-gold5)';
  return (
    <>
      <path d="M2 9 V2 H9" strokeWidth="1.5" />
      <path d="M2 14 A12 12 0 0 0 14 2" strokeWidth="0.7" />
      <path d="M2 10 A8 8 0 0 0 10 2" strokeWidth="0.6" opacity="0.8" />
      <path d="M2 2 Q9 3.5 10 10 Q3.5 9 2 2 Z" fill={g} fillOpacity="0.35" strokeWidth="0.6" />
      <path d="M6 2 Q7 5 5.2 5.2 M2 6 Q5 7 5.2 5.2" strokeWidth="0.5" />
      <path d="M14 2 C17 2 19 3.5 18 5.5 C17 7 15 6 15.5 4.5" strokeWidth="0.6" />
      <path d="M2 14 C2 17 3.5 19 5.5 18 C7 17 6 15 4.5 15.5" strokeWidth="0.6" />
      <circle cx="10" cy="10" r="1.1" fill={g} stroke="none" />
      <circle cx="3.6" cy="3.6" r="1.3" fill={g} stroke="none" />
    </>
  );
}

/** Academy frame: straight box, shadow plate straight below, rail, slate panel, two hairlines
    (like a card frame) and the rosette mirrored into every corner. */
function SymFrame({ w, h }: { w: number; h: number }) {
  const k = rosette(h) / 24;
  const i = 7;
  const corners: [number, number, number, number][] = [
    [i, i, 1, 1],
    [w - i, i, -1, 1],
    [i, h - i, 1, -1],
    [w - i, h - i, -1, -1],
  ];
  return (
    <svg aria-hidden focusable="false" className="pointer-events-none absolute inset-0 overflow-visible" width={w} height={h}>
      <polygon points={pts(shift(rect(w, h, 0), 0, 8))} fill="var(--color-night)" />
      <polygon points={pts(rect(w, h, 0))} fill="url(#ui-brass)" stroke="var(--color-rim)" strokeWidth="1.5" />
      <polygon points={pts(rect(w, h, 3.5))} fill="url(#ui-slate)" />
      <polygon points={pts(rect(w, h, 9))} fill="none" stroke="var(--color-muted-gold)" strokeWidth="1" />
      <polygon points={pts(rect(w, h, 12))} fill="none" stroke="var(--color-muted-gold)" strokeOpacity="0.45" strokeWidth="0.7" />
      {corners.map(([x, y, sx, sy]) => (
        <g
          key={`${sx}${sy}`}
          transform={`translate(${x} ${y}) scale(${sx * k} ${sy * k})`}
          fill="none"
          stroke="url(#dl-gold5)"
          strokeLinecap="round"
          style={{ filter: 'drop-shadow(0 0 0.6px var(--color-night))' }}
        >
          <RosetteCorner />
        </g>
      ))}
    </svg>
  );
}

/** Academy name tab / title plaque: small, level, pointed at both ends, a diamond each side of the
    text, placed right of the top-left rosette (or centred). */
function SymLabel({ text, left, center, caps }: { text: string; left: number; center: boolean; caps: boolean }) {
  return (
    <div
      className={`absolute z-10 font-serif ${center ? 'left-1/2 -translate-x-1/2' : ''}`}
      style={{ left: center ? undefined : left, top: '-1.3em', fontSize: LABEL_FS_SYM, filter: 'drop-shadow(0 0.25em 0 var(--color-night))' }}
    >
      <p
        className={`whitespace-nowrap py-[0.4em] pl-[1.5em] pr-[1.5em] font-extrabold tracking-[0.08em] text-ink ${caps ? 'uppercase' : ''}`}
        style={{
          background: PARCH_BG,
          clipPath: 'polygon(0.9em 0, calc(100% - 0.9em) 0, 100% 50%, calc(100% - 0.9em) 100%, 0.9em 100%, 0 50%)',
        }}
      >
        <span aria-hidden className="mr-[0.8em] align-[0.2em] text-[0.55em] text-muted-gold">◆</span>
        {text}
        <span aria-hidden className="ml-[0.8em] align-[0.2em] text-[0.55em] text-muted-gold">◆</span>
      </p>
    </div>
  );
}

const PARCH_BG = 'linear-gradient(180deg, var(--color-parch), var(--color-parch-dark))';
const HARD_SHADOW = 'drop-shadow(0.28em 0.28em 0 var(--color-night))';

/** The speaker's parchment tab, tilted over the top-left corner, with a wax seal on its end. With
    `cue` it drops onto the corner when it mounts and the seal stamps down (DialogueBox mounts it once
    the character has faded in; user 2026-12-03). Without `cue` it is simply there. */
function NameTab({ text, cue = false }: { text: string; cue?: boolean }) {
  const reduce = useReducedMotion();
  const cued = cue && !reduce;
  return (
    <motion.div
      className="absolute z-10 font-serif"
      style={{ left: '-0.8em', top: '-1.5em', fontSize: LABEL_FS, filter: HARD_SHADOW }}
      initial={cued ? { opacity: 0, x: -30, y: -46, rotate: -20 } : { rotate: -4 }}
      animate={{ opacity: 1, x: 0, y: 0, rotate: -4 }}
      transition={{ duration: cued ? 0.26 : 0, ease: SNAP }}
    >
      <p
        className="whitespace-nowrap py-[0.42em] pl-[3.1em] pr-[1.7em] font-extrabold tracking-[0.16em] text-ink"
        style={{ background: PARCH_BG, clipPath: 'polygon(0 0, 100% 6%, 96% 100%, 0 94%, 6% 50%)' }}
      >
        {text}
      </p>
      {/* Wax seal with a faint engraved ring; on a cue it stamps down just after the tab lands. */}
      <motion.span
        aria-hidden
        className="absolute rounded-full"
        initial={cued ? { opacity: 0, scale: 1.7, rotate: -25 } : false}
        animate={{ opacity: 1, scale: 1, rotate: 0 }}
        transition={cued ? { delay: 0.24, duration: 0.14, ease: 'easeIn' } : { duration: 0 }}
        style={{
          left: '-0.35em',
          top: '-0.5em',
          width: '2.9em',
          height: '2.9em',
          background: 'radial-gradient(circle at 40% 35%, var(--color-wax-hi), var(--color-wax) 55%, var(--color-oxblood))',
          boxShadow: '0 0 0 2px var(--color-night), 3px 3px 0 2px var(--color-night)',
        }}
      >
        <span className="absolute inset-[0.52em] rounded-full border-[1.5px] border-[rgba(255,210,190,0.35)]" />
      </motion.span>
    </motion.div>
  );
}
/** A window's title: a parchment plaque tilted over the top edge (no seal). */
function TitlePlaque({ text, center }: { text: string; center: boolean }) {
  return (
    <div
      className={`absolute z-10 font-serif ${center ? 'left-1/2 -translate-x-1/2' : 'left-[1.1em]'}`}
      style={{ top: '-1.5em', fontSize: LABEL_FS, filter: HARD_SHADOW }}
    >
      <p
        className="whitespace-nowrap px-[1.8em] py-[0.45em] font-extrabold uppercase tracking-[0.18em] text-ink"
        style={{ background: PARCH_BG, clipPath: 'polygon(4% 0, 100% 0, 96% 100%, 0 100%)', rotate: '-3deg' }}
      >
        {text}
      </p>
    </div>
  );
}

/**
 * Text box and window frame (bold menus, art-preview/menus-ousados.html, user 2026-12-03): a slanted
 * charter on a hard offset plate. Speech gets the speaker's tab + wax seal; `window` boxes (map,
 * backpack, rules, deck, options) get a title plaque. The whole box swipes in as one piece on mount
 * (user: everything arrives at the same time); `split` = two plates meeting on a gold seam instead.
 * `still` = no entrance at all (the box is part of the scene and fades in with it); `speakerIn` then
 * cues the name tab (it drops in once the character has faded in). Narration (empty speaker) keeps the same padding, so the box keeps its size.
 */
export function DialogueBox({
  speaker,
  children,
  center = false,
  window: isWindow = false,
  split = false,
  still = false,
  speakerIn,
  fit = false,
}: {
  speaker: string;
  children: ReactNode;
  center?: boolean;
  window?: boolean;
  split?: boolean;
  still?: boolean;
  speakerIn?: boolean;
  /** A window above a scene's speech box: on short screens it ends above that box and scrolls. */
  fit?: boolean;
}) {
  const [ref, [w, h]] = useSize<HTMLDivElement>();
  const reduce = useReducedMotion();
  const sym = useContext(SymContext);
  const swipe = !split && !still && !reduce && !sym;
  const labelFs = sym ? LABEL_FS_SYM : LABEL_FS;
  // A scene's speech box publishes where its top (name tab included) is, so a window above it can
  // stop short of it on short phone screens (`fit`, index.css `.dlg-fit`).
  const scene = still && !isWindow;
  useLayoutEffect(() => {
    const el = ref.current;
    if (!scene || !el) return;
    const root = document.documentElement;
    const publish = () => root.style.setProperty('--speech-top', `${Math.round(el.getBoundingClientRect().top - parseFloat(getComputedStyle(el).marginTop))}px`);
    publish();
    const ro = new ResizeObserver(publish);
    ro.observe(el);
    window.addEventListener('resize', publish);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', publish);
      root.style.removeProperty('--speech-top');
    };
  }, [scene, ref]);
  return (
    <motion.div
      ref={ref}
      className={`relative ${fit ? 'dlg-fit' : ''}`}
      // Room above for the tab / plaque, so a scrolling parent never clips it.
      style={{ marginTop: `calc(${labelFs} * 1.5)`, filter: 'drop-shadow(0 3px 6px rgb(0 0 0 / 0.6))' }}
      initial={still ? false : swipe ? { opacity: 0, x: -60, skewX: -14 } : sym && !split ? { opacity: 0, y: 8 } : { opacity: split ? 1 : 0 }}
      animate={{ opacity: 1, x: 0, y: 0, skewX: 0 }}
      transition={{ duration: sym ? 0.3 : 0.26, ease: SNAP }}
    >
      {w > 0 && (sym ? <SymFrame w={w} h={h} /> : <CharterFrame w={w} h={h} speech={!isWindow} split={split} />)}
      {speaker && sym && w > 0 && (isWindow || speakerIn !== false) && (
        <SymLabel text={speaker} left={rosette(h) + 14} center={isWindow && center} caps={isWindow} />
      )}
      {speaker &&
        !sym &&
        (isWindow ? (
          <TitlePlaque text={speaker} center={center} />
        ) : (
          speakerIn !== false && <NameTab text={speaker} cue={speakerIn === true} />
        ))}
      <motion.div
        // Speech boxes keep a taller minimum height (user, 2026-12-03: a bit taller fits more screens).
        // Speech boxes also get wider side padding (user, 2026-12-03).
        // Academy boxes: even side padding, wide enough to clear the corner rosettes.
        className={`dlg-body relative ${sym && !isWindow ? 'dlg-speech' : ''} ${
          isWindow
            ? sym
              ? 'pb-[clamp(20px,4.6dvh,36px)] px-[clamp(30px,6.2dvh,46px)]'
              : 'pb-[clamp(14px,2.6dvh,24px)] pl-[clamp(18px,3.4dvh,32px)] pr-[clamp(26px,4.4dvh,42px)]'
            : sym
              ? 'min-h-[clamp(96px,23dvh,190px)] pb-[clamp(18px,3.4dvh,30px)] px-[clamp(36px,6.4dvh,60px)]'
              : 'min-h-[clamp(96px,23dvh,190px)] pb-[clamp(18px,3.4dvh,30px)] pl-[clamp(28px,5.4dvh,52px)] pr-[clamp(36px,6.4dvh,60px)]'
        } [@media(max-height:540px)]:pb-[8px] ${
          center ? 'flex flex-col items-center text-center' : ''
        }`}
        // Clear the lower half of the tab / plaque (narration too, so the box keeps its size). Speech
        // boxes get a little more air above and below the line, now that the answers sit outside.
        style={{
          paddingTop: `calc(${labelFs} * 1.1 + ${isWindow ? (sym ? 'clamp(18px, 3.6dvh, 28px)' : 'clamp(10px, 2dvh, 18px)') : 'clamp(14px, 2.8dvh, 24px)'})`,
        }}
        initial={split ? { opacity: 0, y: 8 } : false}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: split ? 0.32 : 0, duration: 0.25, ease: 'easeOut' }}
      >
        {children}
      </motion.div>
    </motion.div>
  );
}

/**
 * Every pick replays its line, even when it leads to the line already showing (user, 2026-12-02:
 * picking "Falar" twice must speak twice, not leave the answers stuck). `say` moves to a step and
 * bumps a counter; key the line, its TypedLine `onDone` and the Choices row by `lineKey`, and make
 * the answers live when `typed === lineKey`.
 */
export function useReplay<S extends string>(step: S, setStep: (s: S) => void) {
  const [turn, setTurn] = useState(0);
  const [typed, setTyped] = useState<string | null>(null);
  const say = (s: S) => {
    setTurn((t) => t + 1);
    setStep(s);
  };
  return { lineKey: `${step}#${turn}`, typed, setTyped, say };
}

export interface Choice {
  label: string;
  onPick?: () => void;
  disabled?: boolean;
  /** Small note after a disabled choice ("em breve"). */
  note?: string;
  /** A lone "go on" answer ("Continuar"). Kept for callers; it looks like the rest. */
  plain?: boolean;
  /** Greyed out and not bold, but still pickable (closed places on the map). */
  muted?: boolean;
}

/** One answer as a swallowtail pennant on a hard shadow, drawn in real pixels from its size. */
function PennantShape({ w, h, sym }: { w: number; h: number; sym: boolean }) {
  if (sym) {
    // Academy: a plate pointed at both ends, its shadow straight below.
    const d = h * 0.32;
    const face: Pt[] = [[d, 0], [w - d, 0], [w, h / 2], [w - d, h], [d, h], [0, h / 2]];
    const hair: Pt[] = [[d + 3, 5], [w - d - 3, 5], [w - 6, h / 2], [w - d - 3, h - 5], [d + 3, h - 5], [6, h / 2]];
    return (
      <svg aria-hidden focusable="false" className="pointer-events-none absolute inset-0 overflow-visible" width={w} height={h}>
        <polygon className="pen-shadow" points={pts(shift(face, 0, 5))} />
        <g className="pen-lift">
          <polygon className="pen-face" points={pts(face)} />
          <polygon points={pts(hair)} fill="none" stroke="var(--color-muted-gold)" strokeOpacity="0.5" strokeWidth="0.8" />
        </g>
      </svg>
    );
  }
  const d = h * 0.36;
  const face: Pt[] = [[0, 3], [w, 0], [w - d, h / 2], [w, h], [4, h - 3]];
  const hair: Pt[] = [[7, 7.5], [w - 10, 5.5], [w - d - 6, h / 2], [w - 10, h - 5.5], [9, h - 7.5]];
  return (
    <svg aria-hidden focusable="false" className="pointer-events-none absolute inset-0 overflow-visible" width={w} height={h}>
      <polygon className="pen-shadow" points={pts(shift(face, 5, 5))} />
      <g className="pen-lift">
        <polygon className="pen-face" points={pts(face)} />
        <polygon points={pts(hair)} fill="none" stroke="var(--color-muted-gold)" strokeOpacity="0.5" strokeWidth="0.8" />
      </g>
    </svg>
  );
}

/** Answers ignore picks for this long after they appear, and for this long after a pick. */
const SETTLE_MS = 350;
const PICK_GAP_MS = 700;

/** How far each stacked pennant sits right of the one above it. */
const STACK_STEP = 'clamp(10px,2.2dvh,16px)';
/**
 * How far the stack reaches past the speech box's right edge, so it stays clear of the counter
 * card and the character (user, 2026-12-03). Speech boxes are min(92vw, 50rem) wide and centred:
 * use the free space beside the box, minus a 20 px margin, at most 120 px; none on narrow screens.
 */
const STACK_OVERHANG = 'clamp(0px, calc((100vw - 50rem) / 2 - 20px), 120px)';

function Pennant({
  o,
  index,
  current,
  live,
  onHover,
  onFocus,
  onPick,
  grid,
  step,
}: {
  o: Choice;
  index: number;
  current: boolean;
  live: boolean;
  onHover: () => void;
  onFocus: () => void;
  onPick: () => void;
  grid: boolean;
  /** Stacked: steps to the right (same width, so it overhangs the column by that much). */
  step: number;
}) {
  const [ref, [w, h]] = useSize<HTMLButtonElement>();
  const reduce = useReducedMotion();
  const sym = useContext(SymContext);
  const hidden = reduce ? { opacity: 0 } : sym ? { opacity: 0, x: 0, y: 8, skewX: 0 } : { opacity: 0, x: 36, skewX: -18 };
  return (
    <motion.button
      ref={ref}
      type="button"
      disabled={o.disabled}
      aria-disabled={o.disabled}
      title={o.disabled ? 'Em breve' : undefined}
      data-current={current || undefined}
      data-sym={sym || undefined}
      onMouseEnter={onHover}
      onFocus={onFocus}
      onClick={onPick}
      style={step && !sym ? { marginLeft: `calc(${step} * ${STACK_STEP})`, marginRight: `calc(${-step} * ${STACK_STEP})` } : undefined}
      initial={hidden}
      // Pennants whip in one after another once the line has been spoken.
      animate={live ? { opacity: o.disabled ? 0.45 : 1, x: 0, y: 0, skewX: 0 } : hidden}
      transition={{ delay: live ? index * 0.05 : 0, duration: 0.26, ease: SNAP }}
      className={`pen group relative flex min-h-[clamp(36px,6dvh,44px)] items-center whitespace-nowrap ${
        sym ? 'justify-center px-[2em] text-center' : 'pl-[1.4em] pr-[2.2em] text-left'
      } font-serif text-[clamp(0.7rem,2.2dvh,0.98rem)] uppercase tracking-[0.12em] outline-none [@media(max-height:540px)]:min-h-[28px] ${
        grid ? 'w-full' : ''
      } ${o.disabled ? 'cursor-not-allowed' : ''}`}
    >
      {w > 0 && <PennantShape w={w} h={h} sym={sym} />}
      <span
        className={`pen-label relative underline-offset-4 group-focus-visible:underline ${
          o.disabled
            ? 'font-bold text-parchment-text/60'
            : o.muted
              ? `font-semibold ${current ? 'text-parchment-text/75' : 'text-parchment-text/45'}`
              : `font-bold ${current ? 'text-gold-hi' : 'text-parchment-text/80'}`
        }`}
      >
        {o.label}
        {o.note && <span className="ml-[0.4em] text-[0.8em]">({o.note})</span>}
      </span>
    </motion.button>
  );
}

/**
 * The player's answers, as pennants (user, 2026-12-03; replaces the arrow marker). The current one
 * lifts off its shadow, which turns wax-red. Pointer: hovering makes it current, a click picks.
 * Keyboard: arrows move it (Up/Down by a whole row in a grid), Enter or Space picks. Disabled
 * choices are shown but can't be made current or picked.
 */
export function Choices({
  options,
  live = true,
  columns,
  stack = false,
  anchor,
}: {
  options: Choice[];
  live?: boolean;
  columns?: number;
  /** Speech boxes: answers stacked above the box's right end (user, 2026-12-03). */
  stack?: boolean;
  /** Stacked answers placed somewhere else than above a speech box's right end (the map). */
  anchor?: CSSProperties;
}) {
  const enabled = options.map((o, i) => (o.disabled ? -1 : i)).filter((i) => i >= 0);
  const [sel, setSel] = useState(enabled[0] ?? 0);
  // No racing through the dialogue (user, 2026-12-08): answers take picks only once they have been
  // up for SETTLE_MS, and one pick blocks the next for PICK_GAP_MS (double taps, mashed Enter).
  const liveSince = useRef(live ? performance.now() : Infinity);
  const lastPick = useRef(-Infinity);
  useEffect(() => {
    liveSince.current = live ? performance.now() : Infinity;
  }, [live]);
  const pick = (i: number) => {
    const o = options[i];
    if (!live || !o || o.disabled) return;
    const now = performance.now();
    if (now - liveSince.current < SETTLE_MS || now - lastPick.current < PICK_GAP_MS) return;
    lastPick.current = now;
    o.onPick?.();
  };
  const pickRef = useRef(pick);
  pickRef.current = pick;
  const selRef = useRef(sel);
  selRef.current = sel;
  const liveRef = useRef(live);
  liveRef.current = live;

  const groupRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!enabled.length || !liveRef.current) return;
      // Another focused control (a card in the deck window) handles its own keys.
      const focused = document.activeElement;
      if (focused instanceof HTMLButtonElement && !groupRef.current?.contains(focused)) return;
      // Typing in a text field (the name): only Enter answers; Space and arrows stay with the field.
      if ((focused instanceof HTMLInputElement || focused instanceof HTMLTextAreaElement) && e.key !== 'Enter') return;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
        e.preventDefault();
        const back = e.key === 'ArrowUp' || e.key === 'ArrowLeft';
        // In a grid, Up/Down jump a whole row (and wrap round the list).
        const step = columns && (e.key === 'ArrowUp' || e.key === 'ArrowDown') ? columns : 1;
        setSel((s) => {
          if (step === 1) {
            const at = Math.max(0, enabled.indexOf(s));
            return enabled[(at + (back ? -1 : 1) + enabled.length) % enabled.length];
          }
          const n = options.length;
          let i = s;
          for (let k = 0; k < n; k++) {
            i = (i + (back ? -step : step) + n) % n;
            if (!options[i].disabled) return i;
          }
          return s;
        });
        sfx.hover();
      } else if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        // A held key auto-repeats: only a fresh press answers.
        if (e.repeat) return;
        pickRef.current(selRef.current);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // `enabled` is derived from `options`, which is fixed for one step (Choices is keyed by step).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Stacked: the gold spearhead glides to the current pennant (measured from the laid-out buttons).
  const [spear, setSpear] = useState<{ x: number; y: number } | null>(null);
  useLayoutEffect(() => {
    if (!stack) return;
    const place = () => {
      const b = groupRef.current?.querySelectorAll<HTMLButtonElement>('button.pen')[sel];
      if (b) setSpear({ x: b.offsetLeft, y: b.offsetTop + b.offsetHeight / 2 });
    };
    place();
    const ro = new ResizeObserver(place);
    if (groupRef.current) ro.observe(groupRef.current);
    return () => ro.disconnect();
  }, [sel, stack]);
  const last = options.length - 1;
  const sym = useContext(SymContext);
  // Short (phone landscape) screens: the stacked answers sit INSIDE the speech box at its right end
  // (index.css `.ans-inbox`), so the box reserves their width and height through these variables.
  const inBox = stack && !anchor && sym;
  useLayoutEffect(() => {
    const el = groupRef.current;
    const box = el?.parentElement;
    if (!inBox || !el || !box) return;
    const measure = () => {
      box.style.setProperty('--ans-w', `${el.offsetWidth}px`);
      box.style.setProperty('--ans-h', `${el.offsetHeight}px`);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => {
      ro.disconnect();
      box.style.removeProperty('--ans-w');
      box.style.removeProperty('--ans-h');
    };
  }, [inBox]);

  return (
    <div
      ref={groupRef}
      role="group"
      aria-label="Respostas"
      // Stacked (speech boxes): a column above the box's right end, each pennant one step further
      // right than the one above it, the lowest ending at the box's right edge. Otherwise one row
      // (wrapping only when the screen is too narrow) or, with `columns`, an even grid.
      className={`${
        stack
          ? `absolute bottom-[calc(100%+clamp(22px,5dvh,44px))] grid w-max gap-y-[clamp(9px,2.1dvh,17px)] ${inBox ? 'ans-inbox' : ''}`
          : columns
            ? 'mt-[clamp(6px,1.4dvh,12px)] grid gap-x-[clamp(10px,1.6vw,18px)] gap-y-[clamp(6px,1.2dvh,10px)]'
            : 'mt-[clamp(6px,1.4dvh,12px)] flex flex-row flex-wrap gap-x-[clamp(10px,1.8vw,20px)] gap-y-[8px]'
      } ${live ? '' : 'pointer-events-none'}`}
      style={
        stack
          ? (anchor ?? (sym ? { right: 0 } : { right: `calc(${last} * ${STACK_STEP} + 10px - ${STACK_OVERHANG})` }))
          : columns
            ? { gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }
            : undefined
      }
      aria-hidden={!live}
      inert={!live}
    >
      {stack && spear && (
        // Gold spearhead with a dark ink rim and a hard shadow, so it reads on any art behind it.
        <svg
          aria-hidden
          focusable="false"
          viewBox="0 0 34 26"
          className="pointer-events-none absolute left-0 top-0 h-[clamp(20px,3.6dvh,26px)] w-[clamp(26px,4.7dvh,34px)] overflow-visible"
          style={{
            transform: `translate(calc(${spear.x}px - 125%), calc(${spear.y}px - 50%))`,
            transition: 'transform 0.16s cubic-bezier(0.2, 0.8, 0.2, 1), opacity 0.15s',
            opacity: live ? 1 : 0,
          }}
        >
          <polygon points="4,4 37,16 4,28 11,16" fill="var(--color-night)" />
          <polygon points="1,1 33,13 1,25 8,13" fill="url(#ui-brass)" stroke="var(--color-night)" strokeWidth="1.6" strokeLinejoin="round" />
        </svg>
      )}
      {options.map((o, i) => (
        <Pennant
          key={o.label}
          o={o}
          index={i}
          grid={!!columns || stack}
          step={stack ? i : 0}
          live={live}
          current={i === sel && !o.disabled}
          onHover={() => {
            if (o.disabled || i === sel) return;
            setSel(i);
            sfx.hover();
          }}
          onFocus={() => !o.disabled && setSel(i)}
          onPick={() => pick(i)}
        />
      ))}
    </div>
  );
}
