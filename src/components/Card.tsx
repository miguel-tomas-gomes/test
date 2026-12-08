import { memo, useEffect, useRef, useState } from 'react';
import {
  animate as animateValue,
  motion,
  useAnimate,
  useMotionValue,
  type AnimationOptions,
  type DOMKeyframesDefinition,
} from 'framer-motion';
import { cardName, statLabel } from '../lib/cards';
import type { CardDef, Owner, Side, Stars } from '../types';
import { FactionEmblem } from './Emblems';
import { RankNameplate } from './RankNameplate';

/** Tells a card to play its capture flip. A new `key` starts a new flip. */
export interface FlipCue {
  key: number;
  /** Side of this card that faced the capturer. */
  from: Side;
  /** Milliseconds to wait before flipping (chain stagger). */
  delay: number;
}

/**
 * Capture flip: the card jumps up (zooms in) and spins a full 360° away from the capturer, showing
 * its back (Verso) halfway, then lands on the new colour. FLIP_SPIN_MS spin + 60 ms settle.
 */
export const FLIP_SPIN_MS = 500;
export const FLIP_MS = FLIP_SPIN_MS + 60;

/** Hand spin cycle: 6 s still on the front, two full turns in 4.2 s, 5 s flat, repeat. */
const SPIN_WAIT_S = 6;
const SPIN_S = 4.2;
const REST_S = 5;

const SHADOW_REST = '0 0px 0px rgba(0,0,0,0)';
const SHADOW_LIFT = '0 24px 30px rgba(0,0,0,0.75)';
const wait = (ms: number) => new Promise((r) => window.setTimeout(r, ms));

const failedImages = new Set<string>();
const BASE = import.meta.env.BASE_URL;

/**
 * Metal per rank: normal cards bronze, better ones silver, the best gold. Used for the frame,
 * corner ornaments, stat-diamond edge and (bronze / silver) name ribbon edge.
 * 5 stars draws its frame with a gradient instead.
 */
const RANK_COLOR: Record<Stars, string> = {
  1: '#9a6a3e', // dark bronze
  2: '#c08a55', // bright bronze
  3: '#c9ced6', // silver
  4: '#eab308', // burnished gold
  5: '#eab308', // fallback only; drawn with the luminous gradient
};
/** Stat diamond edge: the rank metal for bronze / silver, the original gold for the best. */
const DIAMOND_EDGE: Record<Stars, string> = { 1: RANK_COLOR[1], 2: RANK_COLOR[2], 3: RANK_COLOR[3], 4: '#d4af37', 5: '#d4af37' };
/** Darker metal for the plain name ribbon's edge (4-5★ use the ornate ribbon). */

interface CardProps {
  card: CardDef;
  owner: Owner;
  flip?: FlipCue | null;
  /** Show the back (Verso) instead of the face. */
  faceDown?: boolean;
  /** Hovered or selected in hand: runs the two-turn spin cycle. */
  active?: boolean;
  className?: string;
}

/**
 * Double-sided card. The flip body turns for captures; inside it a spinner turns for the
 * hand spin cycle. Front and back faces both hide their backface.
 */
export const Card = memo(function Card({ card, owner, flip, faceDown = false, active = false, className = '' }: CardProps) {
  const [scope, animate] = useAnimate<HTMLDivElement>();
  const [shownOwner, setShownOwner] = useState<Owner>(owner);
  const ownerRef = useRef(owner);
  const flipping = useRef(false);

  useEffect(() => {
    ownerRef.current = owner;
  });

  // 360° jump spin: turns on the axis facing the capturer (left/right capture -> spins around Y,
  // top/bottom -> around X), tipping away from it. The back (Verso) shows from 90° to 270°; the
  // colour swaps at 180°, hidden behind it, so the card lands on its new colour.
  useEffect(() => {
    if (!flip || !scope.current) return;
    flipping.current = true;
    let cancelled = false;
    const lift = scope.current.closest<HTMLElement>('[data-cell]');
    const horizontal = flip.from === 'left' || flip.from === 'right';
    const dir = flip.from === 'left' || flip.from === 'bottom' ? 1 : -1;
    const axis = horizontal ? 'rotateY' : 'rotateX';
    const spinS = FLIP_SPIN_MS / 1000;
    const both = (body: DOMKeyframesDefinition, shadow: DOMKeyframesDefinition, t: AnimationOptions) =>
      Promise.all([animate('.flip-body', body, t), animate('.flip-shadow', shadow, t)]);
    let swap: number | undefined;
    (async () => {
      await wait(flip.delay);
      if (cancelled) return;
      if (lift) lift.style.zIndex = '30';
      // A symmetric ease puts 180° exactly at the halfway point.
      swap = window.setTimeout(() => {
        setShownOwner(ownerRef.current);
        flipping.current = false;
      }, FLIP_SPIN_MS / 2);
      const jump = { duration: spinS, times: [0, 0.3, 0.7, 1], ease: 'easeInOut' as const };
      await Promise.all([
        animate('.flip-body', { [axis]: [0, 360 * dir] }, { duration: spinS, ease: 'easeInOut' }),
        both({ scale: [1, 1.35, 1.35, 0.96] }, { scale: [1, 1.35, 1.35, 0.96], boxShadow: [SHADOW_REST, SHADOW_LIFT, SHADOW_LIFT, SHADOW_REST] }, jump),
      ]);
      if (cancelled) return;
      await animate('.flip-body', { [axis]: 0 }, { duration: 0 }); // 360° = 0°: reset quietly
      if (cancelled) return;
      await both({ scale: 1 }, { scale: 1 }, { duration: 0.06, ease: 'easeOut' });
      if (lift) lift.style.zIndex = '';
    })();
    return () => {
      cancelled = true;
      window.clearTimeout(swap);
      flipping.current = false;
      if (lift) lift.style.zIndex = '';
    };
    // Only a new flip key starts a flip.
  }, [flip?.key]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!flipping.current) setShownOwner(owner);
  }, [owner]);

  const base = faceDown ? 180 : 0;
  const spin = useMotionValue(base);

  // Spin cycle while active; on leave, cancel and ease back to the nearest upright angle.
  useEffect(() => {
    let ctrl: { stop: () => void } | undefined;
    if (active) {
      ctrl = animateValue(spin, [base, base + 720], {
        duration: SPIN_S,
        ease: 'easeInOut',
        delay: SPIN_WAIT_S,
        repeat: Infinity,
        repeatDelay: REST_S,
      });
    } else {
      const rel = (((spin.get() - base) % 360) + 360) % 360;
      if (rel !== 0) {
        spin.set(base + rel);
        ctrl = animateValue(spin, base + (rel > 180 ? 360 : 0), { duration: 0.35, ease: 'easeOut' });
      }
    }
    return () => ctrl?.stop();
  }, [active, base, spin]);

  // Hovered / selected cards look exactly as they are: no highlight or tint. Every card has a
  // thin near-black rim just outside its rank frame, so it stays crisp on the felt and on the board.
  const face =
    'absolute inset-0 overflow-hidden [backface-visibility:hidden] shadow-[0_0_0_1px_rgba(4,7,6,0.92),0_4px_10px_rgba(0,0,0,0.6)]';

  return (
    <div
      ref={scope}
      className={`@container relative aspect-[9/10] w-full select-none [perspective:900px] ${className}`}
      title={faceDown ? undefined : cardName(card)}
    >
      <div className="flip-shadow pointer-events-none absolute inset-0" />
      <div className="flip-body relative h-full w-full [transform-style:preserve-3d]">
        <motion.div
          className="relative h-full w-full [transform-style:preserve-3d]"
          style={{ rotateY: spin }}
        >
          <div className={face}>
            <CardFace card={card} owner={shownOwner} />
          </div>
          <div className={`${face} [transform:rotateY(180deg)]`}>
            <CardBack />
          </div>
        </motion.div>
      </div>
    </div>
  );
});

function CardFace({ card, owner }: { card: CardDef; owner: Owner }) {
  const stars = card.stars;
  return (
    <>
      <div className={`absolute inset-0 owner-${owner}`} />
      {stars === 5 && (
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_55%_48%,rgba(253,224,71,0.55)_0%,rgba(234,179,8,0.2)_35%,transparent_62%)]" />
      )}
      <CardArt card={card} />
      {/* The bottom corner ornaments sit under the name label; borders and top corners over it. */}
      <RankFrame stars={stars} part="under" />
      <RankNameplate name={cardName(card)} stars={stars} />
      <RankFrame stars={stars} part="over" />
      <StatDiamonds card={card} />
    </>
  );
}

/**
 * Back: Verso art full-bleed inside one dark frame, the same on every card (so the back never
 * gives away the rank): a dark bronze border, a thin muted-gold line inside it, and a dark line
 * along the very edge.
 */
function CardBack() {
  return (
    <>
      {/* Plain dark border band all round, like a deck of playing cards. */}
      <div className="absolute inset-0 bg-[#1c1610]" />
      <div className="absolute inset-[1.8cqw] overflow-hidden bg-[#0f172a]">
        {/* The PNG has a ragged transparent margin around the tile: enlarge it so the tile
            itself covers the whole panel (armillary-sphere back, 2026-12-08: tile spans rows 34-989
            of 1024 = 93.4%, centred; the old azulejo back was 85% at h-120%). */}
        <img
          src={`${BASE}cards/Verso.webp`}
          alt=""
          draggable={false}
          className="absolute left-1/2 top-1/2 aspect-square h-[109%] w-auto max-w-none -translate-x-1/2 -translate-y-1/2"
        />
      </div>
      {/* Thin muted-gold line framing the pattern, a fainter one inside the band, dark outer edge. */}
      <div className="pointer-events-none absolute inset-[1.8cqw] border border-[#9a7d45]" />
      <div className="pointer-events-none absolute inset-[0.8cqw] border border-[#9a7d45]/35" />
      <div className="pointer-events-none absolute inset-0 shadow-[inset_0_0_0_1px_rgba(4,7,6,0.92)]" />
    </>
  );
}

function CardArt({ card }: { card: CardDef }) {
  const src = card.image ? `${BASE}cards/${card.image}` : '';
  const [failed, setFailed] = useState(() => !src || failedImages.has(src));

  return (
    // The art fills the inner width and runs down behind the name label; .card-art-img fades its
    // bottom and side edges so no hard cut shows.
    <div className="absolute bottom-[4cqw] left-[2.5cqw] right-[2.5cqw] top-[2.5cqw] flex items-end justify-end">
      {card.stars === 4 && (
        // Warm rim glow behind the illustration.
        <div className="absolute inset-0 shadow-[inset_0_0_7cqw_rgba(234,179,8,0.45)]" />
      )}
      {failed ? (
        <FactionEmblem faction={card.faction} className="relative h-[70%] w-[70%] opacity-90" />
      ) : (
        <img
          src={src}
          alt=""
          draggable={false}
          className={`card-art-img relative h-full w-full object-cover object-top drop-shadow-[0_2px_3px_rgba(0,0,0,0.5)] ${card.mirror ? '-scale-x-100' : ''}`}
          onError={() => {
            failedImages.add(src);
            setFailed(true);
          }}
        />
      )}
    </div>
  );
}

/**
 * Crisp 2px outer border, 1px hairline inset 4px, and rank corner ornaments. Drawn in two parts so
 * the name label can sit between them: "under" = the two bottom corners, "over" = the rest.
 */
function RankFrame({ stars, part }: { stars: Stars; part: 'under' | 'over' }) {
  const color = RANK_COLOR[stars];
  const lux = stars === 5;
  const hairline = stars <= 2 ? 0.55 : 0.9;
  if (part === 'under')
    return (
      <div className="pointer-events-none absolute inset-0">
        <Corner stars={stars} className="bottom-[4px] left-[4px] -scale-y-100" />
        <Corner stars={stars} className="bottom-[4px] right-[4px] -scale-100" />
      </div>
    );
  return (
    <div className="pointer-events-none absolute inset-0">
      {lux ? (
        <>
          <div className="grad-border absolute inset-0 [--bw:2px]" />
          <div className="grad-border absolute inset-[4px] [--bw:1px] opacity-90" />
        </>
      ) : (
        <>
          <div className="absolute inset-0 border-2" style={{ borderColor: color }} />
          <div className="absolute inset-[4px] border" style={{ borderColor: color, opacity: hairline }} />
        </>
      )}
      <Corner stars={stars} className="left-[4px] top-[4px]" />
      <Corner stars={stars} className="right-[4px] top-[4px] -scale-x-100" />
    </div>
  );
}

/** One corner ornament, drawn for the top-left corner and mirrored for the others. */
function Corner({ stars, className }: { stars: Stars; className: string }) {
  const stroke = stars === 5 ? 'url(#dl-gold5)' : RANK_COLOR[stars];
  const fill = stars === 5 ? 'url(#dl-gold5)' : RANK_COLOR[stars];
  const size = stars >= 4 ? 'h-[15cqw] w-[15cqw]' : 'h-[9cqw] w-[9cqw]';
  return (
    <svg viewBox="0 0 24 24" className={`absolute ${size} ${className}`} fill="none" stroke={stroke} strokeLinecap="round">
      {/* Corner tick (all ranks) */}
      <path d="M2 9 V2 H9" strokeWidth={stars <= 2 ? 1.2 : 1.5} opacity={stars <= 2 ? 0.8 : 1} />
      {stars === 3 && <path d="M5 2.2 L7.8 5 L5 7.8 L2.2 5 Z" fill={fill} stroke="none" />}
      {stars === 4 && (
        <>
          <path d="M2 2 C8 2 11 5 11 9 C11 12 8 12 7.5 10 C7 8 9 7.5 9.5 9" strokeWidth="0.8" />
          <path d="M2 2 C2 8 5 11 9 11 C12 11 12 8 10 7.5" strokeWidth="0.8" />
          <path d="M12 2.5 C15 2.5 16 4 15 5" strokeWidth="0.6" />
          <path d="M2.5 12 C2.5 15 4 16 5 15" strokeWidth="0.6" />
          <circle cx="4" cy="4" r="1.2" fill={fill} stroke="none" />
        </>
      )}
      {stars === 5 && (
        <>
          {/* Azulejo quarter-rosette */}
          <path d="M2 14 A12 12 0 0 0 14 2" strokeWidth="0.7" />
          <path d="M2 10 A8 8 0 0 0 10 2" strokeWidth="0.6" opacity="0.8" />
          <path d="M2 2 Q9 3.5 10 10 Q3.5 9 2 2 Z" fill={fill} fillOpacity="0.35" strokeWidth="0.6" />
          <path d="M6 2 Q7 5 5.2 5.2 M2 6 Q5 7 5.2 5.2" strokeWidth="0.5" />
          <path d="M14 2 C17 2 19 3.5 18 5.5 C17 7 15 6 15.5 4.5" strokeWidth="0.6" />
          <path d="M2 14 C2 17 3.5 19 5.5 18 C7 17 6 15 4.5 15.5" strokeWidth="0.6" />
          <circle cx="10" cy="10" r="1.1" fill={fill} stroke="none" />
          <circle cx="3.6" cy="3.6" r="1.3" fill={fill} stroke="none" />
        </>
      )}
    </svg>
  );
}

/** Stat figure size (cqw) and distance of each figure's centre from the diamond centre. */
const STAT_SIZE = 13.8;
const STAT_DY = 9.8;
const STAT_DX = 9.4;
/** Cap height of the flat figures (1, 2, 4, 7, A) in em; taller figures are scaled down to it. */
const STAT_CAP = 0.719;
/**
 * Measured Cinzel Bold ink per label, in em: [x, y] of the ink centre relative to the centre of
 * the CSS line box (line-height 1), and ink height. Cinzel's 3, 5, 6, 9 rise or drop past the cap
 * line, and every figure sits about 0.05 em high, so plain flex centring looks uneven.
 */
const STAT_INK: Record<string, [number, number, number]> = {
  '1': [-0.001, -0.057, 0.719],
  '2': [0.004, -0.057, 0.719],
  '3': [-0.008, -0.026, 0.781],
  '4': [-0.013, -0.057, 0.719],
  '5': [-0.019, -0.034, 0.797],
  '6': [0.005, -0.065, 0.766],
  '7': [0.001, -0.05, 0.703],
  '8': [-0.005, -0.05, 0.734],
  '9': [0.005, -0.034, 0.766],
  A: [0.001, -0.057, 0.719],
};

/**
 * Four rhombus badges in a diamond cross, top-left corner:
 *    T
 *   L R
 *    B
 */
function StatDiamonds({ card }: { card: CardDef }) {
  // One metal-edged diamond (same footprint as the old four tiles: centre 20.3cqw, half-diagonal
  // 20.2cqw -> side 28.57cqw), the four numbers spaced evenly around its centre.
  const pos: Record<Side, [number, number]> = {
    top: [0, -STAT_DY],
    right: [STAT_DX, 0],
    bottom: [0, STAT_DY],
    left: [-STAT_DX, 0],
  };
  return (
    <div className="absolute left-[1.5cqw] top-[1.5cqw] h-[40.6cqw] w-[40.6cqw] drop-shadow-[0_1px_2px_rgba(0,0,0,0.7)]">
      <div
        className="absolute left-1/2 top-1/2 h-[28.57cqw] w-[28.57cqw] -translate-x-1/2 -translate-y-1/2 rotate-45 border bg-[#070a12] shadow-[inset_0_0_2.5cqw_rgba(255,255,255,0.07)]"
        style={{ borderColor: DIAMOND_EDGE[card.stars as Stars] }}
      />
      {(Object.keys(pos) as Side[]).map((side) => {
        const [dx, dy] = pos[side];
        const label = statLabel(card.stats[side]);
        const [ix, iy, ih] = STAT_INK[label] ?? [0, 0, STAT_CAP];
        const k = STAT_CAP / ih; // same visible height for every figure
        return (
          <span
            key={side}
            className="absolute flex h-[12cqw] w-[12cqw] items-center justify-center font-serif font-bold leading-none text-white [text-shadow:0_0.4cqw_0.8cqw_#000]"
            style={{
              WebkitTextStroke: '0.45cqw #05070d',
              paintOrder: 'stroke fill',
              left: `${20.3 + dx}cqw`,
              top: `${20.3 + dy}cqw`,
              fontSize: `${STAT_SIZE * k}cqw`,
              // Centre the visible ink (not the font's line box) on the point.
              transform: `translate(calc(-50% - ${ix}em), calc(-50% - ${iy}em))`,
            }}
          >
            {label}
          </span>
        );
      })}
    </div>
  );
}
