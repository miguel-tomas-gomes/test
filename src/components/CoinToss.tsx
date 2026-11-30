import { useEffect, useLayoutEffect, useRef } from 'react';
import { motion, useAnimate, useMotionValue, useTransform, type MotionValue } from 'framer-motion';
import { sfx } from '../lib/sound';
import type { Owner } from '../types';

interface CoinTossProps {
  /** Side the coin lands on: that player starts. */
  winner: Owner;
  /** False during the opening fade from black; the coin waits at the centre until then. */
  armed: boolean;
  /** Called once the coin has flown to the winner's turn marker. */
  onDone: () => void;
}

const SPINS = 5;
const SPIN_S = 1.6;
const SPIN_EASE: [number, number, number, number] = [0.2, 0.6, 0.3, 1];
/** Still at the centre before the spin starts (armed = the opponent's deal has just ended). */
const PAUSE_BEFORE_MS = 0;
/** Rest on the winning colour (after the landing bump) before flying to the turn marker. */
const HOLD_AFTER_MS = 850;
/** Coin size and thickness (thickness = 7% of the diameter). */
const SIZE = 'calc(var(--c) * 0.62)';
const THICK = 0.07;
/** Gold discs stacked between the two faces to give the coin a visible edge. */
const EDGE_SLICES = Array.from({ length: 11 }, (_, i) => i / 10 - 0.5);

/**
 * Two-faced coin (blue / red, gold rim, no text) tossed over the board. It waits at the centre
 * until the opening fade ends, spins (the only sound of the toss), lands on the starting player's
 * colour, then flies silently up to that player's turn marker and fades out.
 */
export function CoinToss({ winner, armed, onDone }: CoinTossProps) {
  const [scope, animate] = useAnimate<HTMLDivElement>();
  const rot = useMotionValue(0);
  /** Faces darken as they turn away from the viewer (0 face-on, strongest edge-on). */
  const shade = useTransform(rot, (r) => (1 - Math.abs(Math.cos((r * Math.PI) / 180))) * 0.6);
  const started = useRef(false);
  const origin = useRef({ x: 0, y: 0 });

  /** Puts the coin over the centre of the board (layout may still be settling just after load). */
  const park = () => {
    const el = scope.current;
    if (!el || started.current) return;
    const board = document.querySelector<HTMLElement>('[data-board]')?.getBoundingClientRect();
    const size = el.offsetWidth;
    const start = board ? { x: board.left + board.width / 2, y: board.top + board.height / 2 } : { x: innerWidth / 2, y: innerHeight / 2 };
    origin.current = start;
    el.style.left = `${start.x - size / 2}px`;
    el.style.top = `${start.y - size / 2}px`;
  };

  // Park it at once, then keep it centred while fonts, images and the window size settle.
  useLayoutEffect(() => {
    park();
    let frame = requestAnimationFrame(function follow() {
      park();
      if (!started.current) frame = requestAnimationFrame(follow);
    });
    return () => cancelAnimationFrame(frame);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!armed || started.current) return;
    park();
    started.current = true;
    let cancelled = false;
    const run = async () => {
      const el = scope.current;
      if (!el) return;
      const size = el.getBoundingClientRect().width;
      const slot = document.querySelector<HTMLElement>(`[data-turn-slot="${winner}"]`)?.getBoundingClientRect();
      const start = origin.current;
      const end = slot ? { x: slot.left + slot.width / 2, y: slot.top + slot.height / 2 } : start;

      // Hold still for a moment before the toss.
      await new Promise((r) => setTimeout(r, PAUSE_BEFORE_MS));
      if (cancelled) return;
      const degrees = SPINS * 360 + (winner === 'red' ? 180 : 0);
      sfx.coinSpin(degrees, SPIN_S, SPIN_EASE);
      await Promise.all([
        animate(rot, degrees, { duration: SPIN_S, ease: SPIN_EASE }),
        animate(el, { y: [0, -size * 0.9, 0], scale: [1, 1.15, 1] }, { duration: SPIN_S, ease: 'easeInOut' }),
      ]);
      if (cancelled) return;
      await animate(el, { scale: [1, 1.08, 1] }, { duration: 0.35 });
      await new Promise((r) => setTimeout(r, HOLD_AFTER_MS)); // show the colour before flying off
      if (cancelled) return;
      await animate(el, { x: end.x - start.x, y: end.y - start.y, scale: 0.32 }, { duration: 0.6, ease: [0.4, 0, 0.2, 1] });
      if (cancelled) return;
      onDone();
      await animate(el, { opacity: 0 }, { duration: 0.25 });
    };
    void run();
    return () => {
      cancelled = true;
    };
    // Runs once, when the coin is first armed (the parent remounts it for each match).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [armed]);

  return (
    <div
      ref={scope}
      aria-label={winner === 'blue' ? 'Moeda: começas tu' : 'Moeda: começa o adversário'}
      className="pointer-events-none fixed z-40 [perspective:700px]"
      style={{ width: SIZE, height: SIZE }}
    >
      <div className="absolute inset-0 translate-y-[6%] scale-[0.92] rounded-full bg-black/45 blur-md" />
      <motion.div className="relative h-full w-full [transform-style:preserve-3d]" style={{ rotateY: rot }}>
        {EDGE_SLICES.map((k, i) => (
          <div
            key={k}
            className="absolute inset-0 rounded-full"
            style={{
              transform: `translateZ(calc(${SIZE} * ${(k * THICK).toFixed(4)}))`,
              // Darker towards the middle of the edge, with alternating ridges for the reeding.
              background: i % 2 ? '#8a6414' : '#b8891f',
              filter: `brightness(${(0.75 + Math.abs(k) * 0.6).toFixed(2)})`,
            }}
          />
        ))}
        <CoinFace owner="blue" z={THICK / 2} shade={shade} />
        <CoinFace owner="red" z={THICK / 2} shade={shade} back />
      </motion.div>
    </div>
  );
}

const FIELD: Record<Owner, [string, string]> = { blue: ['#2a5bb0', '#0b2149'], red: ['#9a2336', '#3d0b14'] };
const RIM_TICKS = Array.from({ length: 72 }, (_, i) => i * 5);
const BEADS = Array.from({ length: 36 }, (_, i) => i * 10);
const PETALS = Array.from({ length: 8 }, (_, i) => i * 45);

/**
 * One face: reeded gold rim with a raised bevel, beaded ring, recessed coloured field, double
 * inner ring and a compass-rose boss. A dark layer deepens as the face turns edge-on.
 */
function CoinFace({ owner, z, shade, back = false }: { owner: Owner; z: number; shade: MotionValue<number>; back?: boolean }) {
  const id = `coin-${owner}`;
  const [light, dark] = FIELD[owner];
  const transform = `${back ? 'rotateY(180deg) ' : ''}translateZ(calc(${SIZE} * ${z}))`;
  return (
    <div className="absolute inset-0 rounded-full [backface-visibility:hidden]" style={{ transform }}>
      <svg viewBox="0 0 100 100" className="h-full w-full">
        <defs>
          <radialGradient id={`${id}-field`} cx="40%" cy="35%" r="70%">
            <stop offset="0" stopColor={light} />
            <stop offset="1" stopColor={dark} />
          </radialGradient>
          <linearGradient id={`${id}-gold`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#fde68a" />
            <stop offset="0.45" stopColor="#d4af37" />
            <stop offset="0.7" stopColor="#a16207" />
            <stop offset="1" stopColor="#f3dc8f" />
          </linearGradient>
          {/* Raised rim: lit from the upper left, in shadow at the lower right */}
          <linearGradient id={`${id}-bevel`} x1="0.15" y1="0.1" x2="0.85" y2="0.9">
            <stop offset="0" stopColor="#fffbe6" stopOpacity="0.75" />
            <stop offset="0.45" stopColor="#fffbe6" stopOpacity="0" />
            <stop offset="0.55" stopColor="#2a1a02" stopOpacity="0" />
            <stop offset="1" stopColor="#2a1a02" stopOpacity="0.7" />
          </linearGradient>
          {/* Recessed field: the opposite light, so the field sits below the rim */}
          <linearGradient id={`${id}-recess`} x1="0.15" y1="0.1" x2="0.85" y2="0.9">
            <stop offset="0" stopColor="#1a0f00" stopOpacity="0.75" />
            <stop offset="0.5" stopColor="#1a0f00" stopOpacity="0" />
            <stop offset="1" stopColor="#fff3c4" stopOpacity="0.6" />
          </linearGradient>
          {/* Rounded outer edge: darkens towards the very rim */}
          <radialGradient id={`${id}-round`} cx="50%" cy="50%" r="50%">
            <stop offset="0.86" stopColor="#000" stopOpacity="0" />
            <stop offset="0.95" stopColor="#000" stopOpacity="0.18" />
            <stop offset="1" stopColor="#000" stopOpacity="0.5" />
          </radialGradient>
        </defs>
        {/* Gold rim with a reeded (ridged) outer edge */}
        <circle cx="50" cy="50" r="50" fill={`url(#${id}-gold)`} />
        {RIM_TICKS.map((a) => (
          <line key={a} x1="50" y1="0.6" x2="50" y2="4" stroke="#7a5a1a" strokeWidth="0.7" opacity="0.7" transform={`rotate(${a} 50 50)`} />
        ))}
        <circle cx="50" cy="50" r="47.6" fill="none" stroke={`url(#${id}-bevel)`} strokeWidth="4.6" />
        <circle cx="50" cy="50" r="50" fill={`url(#${id}-round)`} />
        <circle cx="50" cy="50" r="45.5" fill="none" stroke="#7a5a1a" strokeWidth="0.6" />
        {/* Beaded ring */}
        {BEADS.map((a) => (
          <circle key={a} cx="50" cy="8.3" r="1.25" fill="#fef3c7" stroke="#8a6a2a" strokeWidth="0.3" transform={`rotate(${a} 50 50)`} />
        ))}
        {/* Coloured field, set into the rim */}
        <circle cx="50" cy="50" r="38.5" fill={`url(#${id}-field)`} stroke="#7a5a1a" strokeWidth="0.8" />
        <circle cx="50" cy="50" r="37.6" fill="none" stroke={`url(#${id}-recess)`} strokeWidth="1.8" />
        <circle cx="50" cy="50" r="34" fill="none" stroke="#d4af37" strokeWidth="0.9" />
        <circle cx="50" cy="50" r="31.8" fill="none" stroke="#d4af37" strokeWidth="0.4" opacity="0.8" />
        {/* Compass-rose boss: four long points, four short ones, a ring and a gold centre */}
        {PETALS.map((a, i) => {
          const long = i % 2 === 0;
          const tip = long ? 23 : 33;
          return (
            <g key={a} transform={`rotate(${a} 50 50)`}>
              <path d={`M50 ${tip} L${long ? 54.2 : 52.6} 50 L50 50 Z`} fill="#fde68a" />
              <path d={`M50 ${tip} L${long ? 45.8 : 47.4} 50 L50 50 Z`} fill="#a16207" />
            </g>
          );
        })}
        <circle cx="50" cy="50" r="7" fill="none" stroke="#d4af37" strokeWidth="0.8" />
        <circle cx="50" cy="50" r="3.6" fill={`url(#${id}-gold)`} stroke="#7a5a1a" strokeWidth="0.5" />
        {/* Soft highlight across the upper-left of the face */}
        <ellipse cx="38" cy="30" rx="26" ry="14" fill="white" opacity="0.08" transform="rotate(-30 38 30)" />
      </svg>
      <motion.div className="absolute inset-0 rounded-full bg-black" style={{ opacity: shade }} />
    </div>
  );
}
