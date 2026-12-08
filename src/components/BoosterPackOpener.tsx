import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent as ReactPointerEvent } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { PlateButton } from './Buttons';
import { Card } from './Card';
import { cardName, getCard } from '../lib/cards';
import { music } from '../lib/music';
import { isHero } from '../lib/packs';
import { useImagesReady } from '../lib/preload';
import { sfx } from '../lib/sound';

const PACK = `${import.meta.env.BASE_URL}cards/pacote.webp`;

/** The pack art's width / height (pacote.webp, 2026-12-07 export cropped to the pack: 562x1024). */
export const PACK_ASPECT = 562 / 1024;
/** Where the pack tears (% of its height): just under the top crimp. */
const TEAR_Y = 9;
/** The pack's left and right outline at the tear height (% of its width, measured on pacote.webp). */
const EDGE_L = 1.8;
const EDGE_R = 97.5;
/** The dotted guide stays this far inside the outline. */
const DOT_INSET = 4;
/** How far the torn flap peels up by the time the tear reaches the far side (degrees). */
const PEEL_DEG = 11;
/** A press this close to the tear's start (or its current tip), as a fraction of the line, grabs it. */
const GRAB = 0.34;
/** A dry crackle every this much of the tear. */
const GRAIN_STEP = 0.03;
/** Tap instead of drag: the whole tear runs across by itself in this time. */
const AUTO_TEAR_MS = 1100;

/** Turned cards are drawn this much of the biggest size that fits. */
const CARD_SCALE = 0.9;
/** Tilt of each card while it rises out of the pouch. */
const FAN_DEG = 6;

type Pt = readonly [number, number];
const pts = (list: readonly Pt[]) => list.map(([x, y]) => `${x.toFixed(2)}% ${y.toFixed(2)}%`).join(', ');

/** Small seeded random generator, so the crimp and the pouch share the exact same tear. */
function seeded(seed: number) {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * An irregular torn edge: uneven steps, a slow wander up and down, fine jitter and the odd spike.
 * Also the two pale paper-fibre bands that show along the edge once it's torn.
 */
function makeTear(seed: number) {
  const rnd = seeded(seed);
  const line: Pt[] = [];
  const up: Pt[] = [];
  const down: Pt[] = [];
  let x = 0;
  let wander = 0;
  for (;;) {
    wander = Math.max(-1.3, Math.min(1.3, wander + (rnd() - 0.5) * 0.9));
    let y = TEAR_Y + wander + (rnd() - 0.5) * 1.1;
    if (rnd() < 0.12) y += (rnd() < 0.5 ? -1 : 1) * (0.8 + rnd() * 1.2);
    line.push([x, y]);
    up.push([x, y - 0.3 - rnd() * 0.9]);
    down.push([x, y + 0.25 + rnd() * 0.7]);
    if (x >= 100) break;
    x = Math.min(100, x + 0.8 + rnd() * 2.4);
  }
  const rev = (l: Pt[]) => [...l].reverse();
  return {
    /** Top crimp: everything above the tear. Main pouch: everything below it. */
    crimp: `polygon(0% 0%, 100% 0%, ${pts(rev(line))})`,
    pouch: `polygon(${pts(line)}, 100% 100%, 0% 100%)`,
    /** Paper showing on the pouch's torn rim, and on the underside of the torn-off strip. */
    pouchRim: `polygon(${pts(up)}, ${pts(rev(line))})`,
    crimpRim: `polygon(${pts(line)}, ${pts(rev(down))})`,
  };
}

/** Keeps a layer inside the pack's own outline. */
const PACK_MASK = { WebkitMaskImage: `url(${PACK})`, maskImage: `url(${PACK})`, WebkitMaskSize: '100% 100%', maskSize: '100% 100%' };

interface Slot {
  left: number;
  top: number;
  width: number;
}

/**
 * Where the turned cards lie: as big as the screen allows, in one row on wide screens or in
 * 2-3 rows on narrow ones (whichever gives clearly bigger cards), between `top` and `bottom`
 * (viewport pixels). Pixels, relative to the pack.
 */
function revealSlots(n: number, pack: HTMLElement, top: number, bottom: number): Slot[] {
  const vw = window.innerWidth;
  const p = pack.getBoundingClientRect();
  const availW = Math.min(vw - 32, 1500);
  const availH = Math.max(120, bottom - top);
  const gap = Math.max(10, Math.min(26, vw * 0.016));
  let best = { w: 0, rows: 1 };
  for (let rows = 1; rows <= 3; rows++) {
    const per = Math.ceil(n / rows);
    const w = Math.min((availW - gap * (per - 1)) / per, ((availH - gap * (rows - 1)) / rows) * 0.9, 290);
    if (w > best.w * 1.1) best = { w, rows };
  }
  const { rows } = best;
  const w = best.w * CARD_SCALE;
  const h = (w * 10) / 9;
  const per = Math.ceil(n / rows);
  const y0 = top + (availH - (rows * h + (rows - 1) * gap)) / 2;
  return Array.from({ length: n }, (_, i) => {
    const r = Math.floor(i / per);
    const inRow = Math.min(per, n - r * per);
    const x0 = (vw - (inRow * w + (inRow - 1) * gap)) / 2;
    return { left: x0 + (i - r * per) * (w + gap) - p.left, top: y0 + r * (h + gap) - p.top, width: w };
  });
}

export type PackPhase = 'sealed' | 'open' | 'reveal';
type Phase = PackPhase;

/** Pack placed inside another scene (the tavern counter) instead of its own full screen. */
export interface EmbeddedPack {
  /** Position and width of the pack box, in the scene's coordinates. */
  packStyle: CSSProperties;
  /** Where the turned cards may spread out (viewport pixels). */
  area: () => { top: number; bottom: number };
}

interface Props {
  /** The cards inside, in reveal order. */
  cards: string[];
  /** First pack of the game: different title. */
  starter?: boolean;
  /** Label of the button shown once every card is turned. */
  doneLabel: string;
  onDone: () => void;
  /** Start the duel by itself this long after the last card is turned (starter pack only). */
  autoDoneMs?: number;
  /** Draw only the pack and cards inside a parent scene (no background, title or prompt). */
  embedded?: EmbeddedPack;
  /** Told about every phase change (the scene shows its own hints). */
  onPhase?: (phase: PackPhase, allTurned: boolean) => void;
}

/**
 * Booster pack: drag along the dotted line and the tear follows the finger, the strip peeling up
 * behind it; it only comes off once the tear reaches the far side (a tap tears it by itself). The
 * face-down cards rise out of the pouch and spread out; tap each one to turn it. A 4★/5★ card
 * flashes gold with a chime.
 */
export function BoosterPackOpener({ cards, starter = false, doneLabel, onDone, autoDoneMs, embedded, onPhase }: Props) {
  const [phase, setPhase] = useState<Phase>('sealed');
  // The cards sit inside the pack: they only mount once the pack art is decoded, so they never show
  // through a pack that is still loading (user, 2026-12-08).
  const packReady = useImagesReady([PACK]);
  const [progress, setProgress] = useState(0);
  /** +1 = tearing left to right, -1 = right to left. */
  const [dir, setDir] = useState<1 | -1>(1);
  const [flipped, setFlipped] = useState<boolean[]>(() => cards.map(() => false));
  const [size, setSize] = useState(340);
  const [slots, setSlots] = useState<Slot[] | null>(null);
  const tear = useMemo(() => makeTear((Math.random() * 2 ** 31) | 0), []);

  const packRef = useRef<HTMLDivElement>(null);
  const headerRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{ id: number; x: number; moved: boolean; grabbed: boolean } | null>(null);
  const progressRef = useRef(0);
  const dirRef = useRef<1 | -1>(1);
  const grainAt = useRef(0);
  const phaseRef = useRef<Phase>('sealed');
  const timers = useRef<number[]>([]);
  const raf = useRef(0);

  // The song starts here, before the pack is opened (on the first touch where the browser
  // needs one). It keeps playing into the duel.
  useEffect(() => music.armAutostart(), []);

  useEffect(
    () => () => {
      timers.current.forEach((t) => window.clearTimeout(t));
      cancelAnimationFrame(raf.current);
    },
    [],
  );
  const later = (ms: number, fn: () => void) => timers.current.push(window.setTimeout(fn, ms));

  useLayoutEffect(() => {
    const el = packRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setSize(el.offsetWidth));
    ro.observe(el);
    setSize(el.offsetWidth);
    return () => ro.disconnect();
  }, []);

  useLayoutEffect(() => {
    if (phase !== 'reveal') return;
    const place = () => {
      if (!packRef.current) return;
      if (embedded) {
        const { top, bottom } = embedded.area();
        setSlots(revealSlots(cards.length, packRef.current, top, bottom));
      } else if (headerRef.current) {
        const top = headerRef.current.getBoundingClientRect().bottom + 12;
        setSlots(revealSlots(cards.length, packRef.current, top, window.innerHeight - 32));
      }
    };
    place();
    window.addEventListener('resize', place);
    return () => window.removeEventListener('resize', place);
  }, [phase, cards.length, embedded]);

  const rip = () => {
    if (phaseRef.current !== 'sealed') return;
    phaseRef.current = 'open';
    drag.current = null;
    cancelAnimationFrame(raf.current);
    sfx.tearFinish();
    setPhase('open');
    // Cards rise out of the pouch one after another, then spread out for the reveal.
    cards.forEach((_, i) => later(420 + i * 140, () => sfx.deal()));
    later(420 + cards.length * 140 + 480, () => {
      phaseRef.current = 'reveal';
      setPhase('reveal');
    });
  };

  const advance = (p: number) => {
    if (phaseRef.current !== 'sealed' || p <= progressRef.current) return;
    progressRef.current = p;
    setProgress(p);
    while (grainAt.current + GRAIN_STEP <= p) {
      grainAt.current += GRAIN_STEP;
      sfx.tear(p);
    }
    if (p >= 0.995) rip();
  };

  const setDirection = (d: 1 | -1) => {
    dirRef.current = d;
    setDir(d);
  };

  /** Where a pointer sits along the tear line: 0 = left outline, 1 = right outline. */
  const along = (clientX: number) => {
    const r = packRef.current!.getBoundingClientRect();
    const pct = ((clientX - r.left) / r.width) * 100;
    return (pct - EDGE_L) / (EDGE_R - EDGE_L);
  };

  /** Tap / Enter: the tear runs on by itself from wherever it is. */
  const autoTear = () => {
    if (phaseRef.current !== 'sealed') return;
    const from = progressRef.current;
    const start = performance.now();
    const ms = AUTO_TEAR_MS * (1 - from);
    const step = (now: number) => {
      advance(Math.min(1, from + (1 - from) * Math.min(1, (now - start) / ms)));
      if (phaseRef.current === 'sealed') raf.current = requestAnimationFrame(step);
    };
    cancelAnimationFrame(raf.current);
    raf.current = requestAnimationFrame(step);
  };

  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (phaseRef.current !== 'sealed') return;
    sfx.warmUp();
    e.currentTarget.setPointerCapture(e.pointerId);
    const a = along(e.clientX);
    let grabbed: boolean;
    if (progressRef.current === 0) {
      // A fresh pack tears from whichever side the finger starts on.
      grabbed = a <= GRAB || a >= 1 - GRAB;
      if (grabbed) setDirection(a <= GRAB ? 1 : -1);
    } else {
      const tip = dirRef.current === 1 ? progressRef.current : 1 - progressRef.current;
      grabbed = Math.abs(a - tip) <= GRAB;
    }
    drag.current = { id: e.pointerId, x: e.clientX, moved: false, grabbed };
  };

  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    if (!d.moved && Math.abs(e.clientX - d.x) > 6) d.moved = true;
    if (!d.moved || !d.grabbed) return;
    // The tear's tip sits under the finger; it never heals, and only gets past the far
    // outline (or beyond it) to come off.
    const a = Math.max(0, Math.min(1, along(e.clientX)));
    advance(dirRef.current === 1 ? a : 1 - a);
  };

  const onPointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    drag.current = null;
    if (!d.moved) autoTear();
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      autoTear();
    }
  };

  const turn = (i: number) => {
    if (phase !== 'reveal' || flipped[i]) return;
    setFlipped((f) => f.map((v, j) => (j === i ? true : v)));
    sfx.deal();
    // 4★ and 5★ cards get the deep hum (user, 2026-12-01); lower ranks turn over silently.
    const card = getCard(cards[i]);
    if (isHero(card)) later(180, () => sfx.rare(card.stars));
  };

  const allTurned = flipped.every(Boolean);
  const onPhaseRef = useRef(onPhase);
  onPhaseRef.current = onPhase;
  useEffect(() => onPhaseRef.current?.(phase, allTurned), [phase, allTurned]);
  useEffect(() => {
    if (!allTurned || !autoDoneMs) return;
    const t = window.setTimeout(onDone, autoDoneMs);
    return () => window.clearTimeout(t);
  }, [allTurned, autoDoneMs, onDone]);

  const torn = phase !== 'sealed';
  const p = torn ? 1 : progress;
  /** Tip of the tear (% of the pack's width). */
  const tipX = dir === 1 ? EDGE_L + p * (EDGE_R - EDGE_L) : EDGE_R - p * (EDGE_R - EDGE_L);
  const peel = dir * PEEL_DEG * Math.pow(p, 1.25);
  const cutClip = dir === 1 ? `inset(0 ${100 - tipX}% 0 0)` : `inset(0 0 0 ${tipX}%)`;
  const restClip = dir === 1 ? `inset(0 0 0 ${tipX}%)` : `inset(0 ${100 - tipX}% 0 0)`;
  const flyOff = { y: -size * 0.3, x: dir * size * 0.1, rotate: dir * 16, opacity: 0 };
  const dotL = EDGE_L + DOT_INSET;
  const dotR = EDGE_R - DOT_INSET;
  const uncut = dir === 1 ? Math.max(0, (tipX - dotL) / (dotR - dotL)) : Math.max(0, (dotR - tipX) / (dotR - dotL));
  const dot = Math.max(6, size * 0.026);

  const crimpImg = <img src={PACK} alt="" draggable={false} className="absolute inset-0 h-full w-full" style={{ clipPath: tear.crimp }} />;

  return (
    <div
      className={
        embedded
          ? 'pointer-events-none absolute inset-0 select-none'
          : 'tabletop fixed inset-0 flex select-none flex-col items-center justify-center gap-[min(4vh,2rem)] overflow-hidden px-4 pb-12'
      }
    >
      {embedded ? (
        // Inside a scene: the room dims behind the cards while they're turned.
        <motion.div
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-black/60"
          initial={false}
          animate={{ opacity: phase === 'reveal' ? 1 : 0 }}
          transition={{ duration: 0.5 }}
        />
      ) : (
        <div ref={headerRef} className="flex flex-col items-center gap-1">
          <h1 className="stat text-center font-serif text-[clamp(1.5rem,4.5vw,2.4rem)] font-extrabold uppercase tracking-[0.08em] text-[#f1e4c6]">
            {starter ? 'O teu primeiro pacote' : 'Pacote de cartas'}
          </h1>
          <Prompt phase={phase} allTurned={allTurned} doneLabel={doneLabel} onDone={onDone} />
        </div>
      )}

      <div
        ref={packRef}
        className={`outline-none ${embedded ? 'pointer-events-auto absolute' : 'relative w-[min(240px,50vw,29vh)]'}`}
        style={{ aspectRatio: PACK_ASPECT, ...embedded?.packStyle }}
        role={torn ? undefined : 'button'}
        tabIndex={torn ? -1 : 0}
        aria-label={torn ? undefined : 'Rasgar o pacote'}
        onKeyDown={onKeyDown}
      >
        {/* Back of the strip: shows (in shadow) behind the front as it peels up. */}
        <motion.div
          className="pointer-events-none absolute inset-0 z-[1]"
          style={{ filter: 'brightness(0.32) saturate(0.7)' }}
          initial={false}
          animate={torn ? { ...flyOff, opacity: 0 } : { y: 0, x: 0, rotate: 0, opacity: 1 }}
          transition={{ duration: 0.4, ease: [0.3, 0.6, 0.4, 1] }}
        >
          {crimpImg}
        </motion.div>

        {/* Cards: start hidden inside the pouch, rise out of the torn top, then spread out. */}
        {packReady && cards.map((id, i) => {
          const card = getCard(id);
          const hero = isHero(card) && flipped[i];
          const off = i - (cards.length - 1) / 2;
          const at =
            phase === 'reveal' && slots
              ? { ...slots[i], rotate: 0 }
              : phase === 'sealed'
                ? { left: size * 0.34, top: size * 0.36, width: size * 0.32, rotate: 0 }
                : { left: size * (0.34 + off * 0.15), top: -size * (0.3 - Math.abs(off) * 0.03), width: size * 0.32, rotate: off * FAN_DEG };
          return (
            <motion.button
              key={id + i}
              type="button"
              aria-label={flipped[i] ? cardName(card) : `Virar a carta ${i + 1}`}
              disabled={phase !== 'reveal' || flipped[i]}
              onClick={() => turn(i)}
              className={`absolute block ${phase === 'reveal' && !flipped[i] ? 'cursor-pointer' : 'cursor-default'}`}
              style={{ zIndex: phase === 'reveal' ? 10 : 1 }}
              initial={false}
              animate={at}
              transition={{ duration: phase === 'open' ? 0.55 : 0.6, delay: phase === 'open' ? 0.42 + i * 0.14 : i * 0.06, ease: [0.2, 0.8, 0.3, 1] }}
              whileHover={phase === 'reveal' && !flipped[i] ? { y: -6 } : undefined}
            >
              {/* Hero reveal: a gold border flash that settles into a soft glow. */}
              {hero && (
                <motion.span
                  aria-hidden
                  className="pointer-events-none absolute -inset-[3px] border-2 border-[#facc15]"
                  initial={{ opacity: 0, boxShadow: '0 0 0px 0px rgba(250,204,21,0)' }}
                  animate={{
                    opacity: [0, 1, 1],
                    boxShadow: ['0 0 0px 0px rgba(250,204,21,0)', '0 0 34px 10px rgba(250,204,21,0.95)', '0 0 16px 3px rgba(250,204,21,0.55)'],
                  }}
                  transition={{ delay: 0.2, duration: 1.1, times: [0, 0.35, 1] }}
                />
              )}
              <Card card={card} owner="blue" faceDown={!flipped[i]} />
            </motion.button>
          );
        })}

        {/* Main pouch: torn paper rim along the top, and a dark pocket shadow once open. */}
        <motion.div
          className="pointer-events-none absolute inset-0 z-[2]"
          animate={phase === 'reveal' ? { y: size * 0.3, opacity: 0 } : { y: 0, opacity: 1 }}
          transition={{ duration: 0.5, ease: 'easeIn' }}
        >
          <div className="absolute inset-0 bg-[#efe2c4]" style={{ ...PACK_MASK, clipPath: tear.pouchRim }} />
          <img src={PACK} alt="" draggable={false} className="absolute inset-0 h-full w-full" style={{ clipPath: tear.pouch }} />
          <motion.div
            className="absolute inset-0"
            style={{
              ...PACK_MASK,
              clipPath: tear.pouch,
              background: `linear-gradient(180deg, transparent ${TEAR_Y - 3}%, rgba(10,6,4,0.85) ${TEAR_Y - 1}%, rgba(10,6,4,0.3) ${TEAR_Y + 5}%, transparent ${TEAR_Y + 10}%)`,
            }}
            initial={false}
            animate={{ opacity: torn ? 1 : 0 }}
            transition={{ duration: 0.25 }}
          />
        </motion.div>

        {/* Top strip: the torn part peels up from the tip, the rest stays put; both fly off together. */}
        <motion.div
          className="pointer-events-none absolute inset-0 z-[3]"
          initial={false}
          animate={torn ? flyOff : { y: 0, x: 0, rotate: 0, opacity: 1 }}
          transition={{ duration: 0.55, ease: [0.3, 0.6, 0.4, 1] }}
        >
          <div className="absolute inset-0" style={{ clipPath: restClip }}>
            {crimpImg}
          </div>
          <div
            className="absolute inset-0"
            style={{
              transformOrigin: `${tipX}% ${TEAR_Y}%`,
              transform: `rotate(${peel}deg)`,
              filter: p > 0 ? 'drop-shadow(0 3px 3px rgba(0,0,0,0.45))' : undefined,
            }}
          >
            <div className="absolute inset-0" style={{ clipPath: cutClip }}>
              <div className="absolute inset-0 bg-[#e6d6b4]" style={{ ...PACK_MASK, clipPath: tear.crimpRim }} />
              {crimpImg}
            </div>
          </div>
        </motion.div>

        {!torn && (
          <>
            {/* Dotted gold guide, inside the pack, only along the part not yet torn. */}
            <motion.div
              aria-hidden
              className="pointer-events-none absolute z-[4] -translate-y-1/2"
              style={{
                top: `${TEAR_Y}%`,
                left: `${dotL}%`,
                width: `${dotR - dotL}%`,
                height: dot,
                backgroundImage: 'radial-gradient(circle closest-side, #fff1b0 0 35%, #facc15 60%, rgba(250,204,21,0) 100%)',
                backgroundSize: `${size * 0.095}px ${dot}px`,
                backgroundRepeat: 'space no-repeat',
                filter: 'drop-shadow(0 0 3px rgba(250,204,21,0.9))',
                clipPath: dir === 1 ? `inset(0 0 0 ${Math.min(100, uncut * 100)}%)` : `inset(0 ${Math.min(100, uncut * 100)}% 0 0)`,
              }}
              animate={{ opacity: [0.45, 1, 0.45] }}
              transition={{ duration: 1.4, repeat: Infinity, ease: 'easeInOut' }}
            />
            {/* Spark at the tear's tip. */}
            {progress > 0 && (
              <div
                aria-hidden
                className="pointer-events-none absolute z-[5] -translate-x-1/2 -translate-y-1/2 rounded-full"
                style={{
                  left: `${tipX}%`,
                  top: `${TEAR_Y}%`,
                  width: dot * 2.6,
                  height: dot * 2.6,
                  background: 'radial-gradient(circle, #ffffff 0 18%, rgba(255,231,140,0.9) 32%, rgba(250,204,21,0) 70%)',
                }}
              />
            )}
            {/* Grab zone: bigger than the pack, so a drag that starts or wanders outside still tears. */}
            <div
              aria-hidden
              className="absolute -inset-x-[22%] -inset-y-[10%] z-[6] cursor-grab active:cursor-grabbing"
              style={{ touchAction: 'none' }}
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              onPointerCancel={onPointerUp}
            />
          </>
        )}
      </div>
    </div>
  );
}

/** The line under the title: what to do next, then the button once every card is turned. */
function Prompt({ phase, allTurned, doneLabel, onDone }: { phase: Phase; allTurned: boolean; doneLabel: string; onDone: () => void }) {
  return (
    <div className="flex h-12 items-center justify-center">
        <AnimatePresence mode="wait">
          {phase === 'sealed' && (
            <motion.p key="tear" className="font-serif text-sm uppercase tracking-[0.18em] text-[#f1e4c6]/80" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              Arrasta para rasgar
            </motion.p>
          )}
          {phase === 'reveal' && !allTurned && (
            <motion.p key="turn" className="font-serif text-sm uppercase tracking-[0.18em] text-[#f1e4c6]/80" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              Toca nas cartas para as virar
            </motion.p>
          )}
          {allTurned && (
            <PlateButton
              key="done"
              onClick={onDone}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.5 }}
              className="min-h-11 px-7 py-3 text-sm"
            >
              {doneLabel}
            </PlateButton>
          )}
        </AnimatePresence>
    </div>
  );
}
