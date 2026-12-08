import { useEffect, useId, useState } from 'react';
import { animate } from 'framer-motion';
import { sfx } from '../lib/sound';
import { FLIP_SPIN_MS } from './Card';

/**
 * Inês's two spoken lines while the rules window is open (approved 2026-12-01). They point at the
 * example instead of repeating the window's text.
 */
export const RULES_LINES = [
  'É simples! Cada carta tem quatro números, um de cada lado. Jogamos à vez até o tabuleiro ficar cheio.',
  'Olha o exemplo: o teu 8 é maior do que o meu 3, por isso a minha carta passa a ser tua. Mas cuidado, que eu também te posso roubar cartas!',
] as const;

const TEXT = 'mb-[0.6em] font-sans text-[clamp(0.78rem,2.5dvh,1.08rem)] font-medium leading-[1.45] text-parchment-text last:mb-0 [@media(max-height:540px)]:mb-[0.4em] [@media(max-height:540px)]:text-[0.74rem] [@media(max-height:540px)]:leading-[1.35]';
const HIGHLIGHT = 'font-serif font-extrabold text-[#f6c41c]';

/**
 * Body of the rules window (the tavern frames it): the rules text on the left, with a small 3x3
 * board beside the first paragraph, and the capture example on the right. `captured` plays the
 * example's capture (Inês's second line).
 */
export function RulesContent({ captured = false }: { captured?: boolean }) {
  return (
    <div className="grid grid-cols-[1fr_minmax(0,46%)] items-center [@media(max-height:540px)]:grid-cols-[1fr_minmax(0,34%)] gap-[clamp(14px,3vw,32px)]">
      <div>
        <p className={TEXT}>
          <MiniBoard />
          Jogamos à vez num tabuleiro com nove casas. Comparam-se apenas os números dos lados que se tocam.
        </p>
        <p className={TEXT}>
          Se o teu número for maior (como o <b className={HIGHLIGHT}>8</b> contra o <b className={HIGHLIGHT}>3</b>),
          conquistas a carta do adversário, que passa para a tua cor.
        </p>
        <p className={TEXT}>
          <span className="font-semibold text-antique-gold">Cuidado!</span> Uma carta pode voltar a ser
          conquistada por outro lado.
        </p>
        <p className={TEXT}>Ganha quem tiver mais cartas da sua cor!</p>
      </div>
      <CaptureDiagram captured={captured} />
    </div>
  );
}

/** A small empty 3x3 board, about two text lines tall, that the first paragraph wraps around. */
function MiniBoard() {
  return (
    <svg aria-hidden viewBox="0 0 30 30" className="float-left mr-[0.7em] mt-[0.2em] mb-[0.1em] size-[2.7em]">
      <rect x="0.75" y="0.75" width="28.5" height="28.5" rx="1.5" fill="rgba(0,0,0,.25)" stroke="#c9a85a" strokeWidth="1.5" />
      <path d="M10.25 1v28M19.75 1v28M1 10.25h28M1 19.75h28" stroke="#c9a85a" strokeWidth="0.9" opacity="0.85" />
    </svg>
  );
}

const diamond = (cx: number, cy: number) => `${cx},${cy - 71} ${cx + 71},${cy} ${cx},${cy + 71} ${cx - 71},${cy}`;

const BLUE = '#1d3f9e';
const RED = '#a3172b';
const VERSO = `${import.meta.env.BASE_URL}cards/Verso.webp`;
/** The arrow fades out first, then the red card flips. */
const ARROW_FADE_MS = 250;

/**
 * Progress (0..1) of the captured card's flip, started when `captured` turns true. Same motion as
 * the game's capture flip (Card.tsx): a 360° spin in FLIP_SPIN_MS, easeInOut, with the jump scale.
 */
export function useCaptureFlip(captured: boolean): number {
  const [p, setP] = useState(captured ? 1 : 0);
  useEffect(() => {
    if (!captured) {
      setP(0);
      return;
    }
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      setP(1);
      return;
    }
    let controls: { stop: () => void } | undefined;
    const id = window.setTimeout(() => {
      sfx.flip(0);
      controls = animate(0, 1, { duration: FLIP_SPIN_MS / 1000, ease: 'easeInOut', onUpdate: setP });
    }, ARROW_FADE_MS);
    return () => {
      window.clearTimeout(id);
      controls?.stop();
    };
  }, [captured]);
  return p;
}

/** Jump scale over the spin, as in Card.tsx: 1 -> 1.35 (30%..70%) -> 0.96 -> settles at 1. */
export function jumpScale(p: number): number {
  if (p <= 0 || p >= 1) return 1;
  if (p < 0.3) return 1 + 0.35 * (p / 0.3);
  if (p < 0.7) return 1.35;
  return 1.35 - 0.39 * ((p - 0.7) / 0.3);
}

/**
 * The capture example (approved 2026-12-01): a blue card's right-side 8 against a red card's
 * left-side 3, with a gold arrow across the touching edge. Vector, drawn in Cinzel like the cards.
 * With `captured`, the arrow fades and the red card does the capture flip (spinning away from the
 * blue card, its back showing halfway) and lands blue.
 */
function CaptureDiagram({ captured = false }: { captured?: boolean }) {
  const frame = useId();
  const clip = useId();
  const p = useCaptureFlip(captured);
  // A flat drawing can't turn in 3D: the spin is a horizontal squash (cos of the angle), and the
  // back shows while the card faces away (90°..270°).
  const cos = Math.cos(p * 2 * Math.PI);
  const back = cos < 0;
  const s = jumpScale(p);
  const flipTransform = `translate(490 190) scale(${Math.max(Math.abs(cos), 0.001) * s} ${s}) translate(-490 -190)`;
  return (
    <svg
      viewBox="26 26 628 328"
      role="img"
      aria-label="A carta azul pousa o 8 contra o 3 da carta vermelha e conquista-a."
      className="block h-auto w-full overflow-visible drop-shadow-[0_4px_6px_rgba(0,0,0,0.55)]"
    >
      <defs>
        <g id={frame}>
          <rect x="0" y="0" width="300" height="300" rx="10" fill="#0b0b0b" />
          <rect x="4" y="4" width="292" height="292" rx="8" fill="#d4a63a" />
          <rect x="5.5" y="5.5" width="289" height="289" rx="7" fill="none" stroke="#f3d77a" strokeWidth="1.5" />
        </g>
        <clipPath id={clip}>
          <rect x="340" y="40" width="300" height="300" rx="10" />
        </clipPath>
      </defs>

      {/* Blue card (the capturer). */}
      <g transform="translate(40 40)">
        <use href={`#${frame}`} />
        <rect x="14" y="14" width="272" height="272" rx="4" fill={BLUE} stroke="#0b0b0b" strokeWidth="2.5" />
      </g>
      <line x1="340" y1="40" x2="340" y2="340" stroke="#0b0b0b" strokeWidth="4" />
      <Face cx={140} dim={['4', '5', '2']} dimAt={[[140, 100], [140, 171], [104, 136]]} big="8" bigAt={[177, 136]} />

      {/* Red card (captured): drawn last so it lifts over the blue one while it spins. */}
      <g transform={flipTransform}>
        {back ? (
          <g>
            <rect x="340" y="40" width="300" height="300" rx="10" fill="#0b0b0b" />
            <image href={VERSO} x="340" y="40" width="300" height="300" preserveAspectRatio="xMidYMid slice" clipPath={`url(#${clip})`} />
          </g>
        ) : (
          <>
            <g transform="translate(340 40)">
              <use href={`#${frame}`} />
              <rect x="14" y="14" width="272" height="272" rx="4" fill={p >= 0.5 ? BLUE : RED} stroke="#0b0b0b" strokeWidth="2.5" />
            </g>
            <Face cx={440} dim={['6', '4', '7']} dimAt={[[440, 100], [440, 171], [476, 136]]} big="3" bigAt={[410, 136]} />
          </>
        )}
      </g>

      {/* The gold arrow (over both cards), gone before the capture flip starts. */}
      <g style={{ opacity: captured ? 0 : 1, transition: `opacity ${ARROW_FADE_MS}ms ease-out` }}>
        <line x1="202" y1="135" x2="364" y2="135" stroke="#0b0b0b" strokeWidth="13" strokeLinecap="round" />
        <line x1="202" y1="135" x2="364" y2="135" stroke="#f6c41c" strokeWidth="7" strokeLinecap="round" />
        <polygon points="360,119 388,135 360,151" fill="#f6c41c" stroke="#0b0b0b" strokeWidth="3" strokeLinejoin="round" />
      </g>
    </svg>
  );
}

/** A card's stat diamond: three dim numbers and the one big gold number on the touching side. */
function Face({
  cx,
  dim,
  dimAt,
  big,
  bigAt,
}: {
  cx: number;
  dim: string[];
  dimAt: [number, number][];
  big: string;
  bigAt: [number, number];
}) {
  return (
    <g>
      <g strokeLinejoin="round">
        <polygon points={diamond(cx, 135)} fill="#0b0b0b" stroke="#0b0b0b" strokeWidth="9" />
        <polygon points={diamond(cx, 135)} fill="#0b0b0b" stroke="#d4a63a" strokeWidth="3" />
      </g>
      <g fontFamily="Cinzel, serif" fontWeight="700" fontSize="27" fill="#8b8b8b" textAnchor="middle" dominantBaseline="central">
        {dim.map((n, i) => (
          <text key={i} x={dimAt[i][0]} y={dimAt[i][1]}>
            {n}
          </text>
        ))}
      </g>
      <text
        x={bigAt[0]}
        y={bigAt[1]}
        fontFamily="Cinzel, serif"
        fontWeight="800"
        fontSize="42"
        fill="#f6c41c"
        stroke="#0b0b0b"
        strokeWidth="3"
        paintOrder="stroke"
        textAnchor="middle"
        dominantBaseline="central"
      >
        {big}
      </text>
    </g>
  );
}
