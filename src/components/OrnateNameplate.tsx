import { useLayoutEffect, useRef, useState, type RefObject } from 'react';

/**
 * Ornate name ribbons for 4★ and 5★ cards. Drawn in a 220 x 36 unit box (viewBox x 40-260,
 * y 32-68) that maps onto the same strip as the plain parchment ribbon. Each side is drawn once
 * and mirrored. Every detail stays inside the card except the crest / crown, which sits above
 * the ribbon over the artwork. Shared gradients and gems live in SvgDefs (ids "np-*").
 *
 * The oval around the name grows to fit long names (e.g. "Adamastor"); the volutes, bud and
 * pearls on each side then close up towards the end stud so nothing overlaps the lettering.
 */
const OUTER = '40,32 260,32 248,50 260,68 40,68 52,50';
const MIRROR = 'translate(300 0) scale(-1 1)';
const FLIP_Y = 'translate(0 100) scale(1 -1)';
const DARK = '#5a3a08';

/** End stud centre and the oval's left edge for a short name. */
const STUD_X = 66;
const OVAL_LEFT = 104;
/** Widest the oval may get (left edge), and the gap kept between lettering and oval. */
const OVAL_MIN_LEFT = 92;
const OVAL_PAD = 7;

interface Fit {
  /** Left edge of the oval (the right edge mirrors it around x = 150). */
  left: number;
  /** How much the side ornaments close up towards the stud (1 = as designed). */
  k: number;
}

/** Name font size in viewBox units: 15.5 for short names, smaller so longer ones fit the oval. */
function fontSize(name: string): number {
  return Math.min(15.5, 80 / (name.length * 0.7));
}

/** Letter spacing tightens a little for long names. */
function spacing(name: string, base: number): number {
  return base * Math.min(1, 7 / name.length);
}

/** Oval width and ornament squeeze for a measured name width (viewBox units). */
function fitFor(textWidth: number): Fit {
  const left = Math.max(OVAL_MIN_LEFT, Math.min(OVAL_LEFT, 150 - textWidth / 2 - OVAL_PAD));
  return { left, k: (left - STUD_X) / (OVAL_LEFT - STUD_X) };
}

/** x of a side detail designed at `x`, after the squeeze. */
const sx = (x: number, k: number) => STUD_X + (x - STUD_X) * k;
/** Transform that squeezes a side detail towards the stud. */
const squeeze = (k: number) => `translate(${STUD_X} 0) scale(${k} 1) translate(${-STUD_X} 0)`;

function Volutes({ wide }: { wide: number }) {
  const shift = wide === 1.3 ? '' : 'translate(-1 0) ';
  return (
    <g fill="none" strokeLinecap="round">
      <use href="#np-volute" stroke={DARK} strokeWidth={wide + 0.9} transform={shift} />
      <use href="#np-volute" stroke="url(#np-gold-d)" strokeWidth={wide} transform={shift} />
      <use href="#np-volute" stroke={DARK} strokeWidth={wide + 0.9} transform={`${shift}${FLIP_Y}`} />
      <use href="#np-volute" stroke="url(#np-gold-d)" strokeWidth={wide} transform={`${shift}${FLIP_Y}`} />
    </g>
  );
}

function Name({ name, base, textRef }: { name: string; base: number; textRef: RefObject<SVGTextElement | null> }) {
  return (
    <text
      ref={textRef}
      x="150"
      y="51"
      className="font-serif"
      fontWeight="700"
      fontSize={fontSize(name)}
      letterSpacing={spacing(name, base)}
      fill="#2b1d0e"
      textAnchor="middle"
      dominantBaseline="central"
    >
      {name}
    </text>
  );
}

function Rank4({ name, fit, textRef }: { name: string; fit: Fit; textRef: RefObject<SVGTextElement | null> }) {
  const { left, k } = fit;
  const half = (
    <g>
      <use href="#np-sapph-stud" transform={`translate(${STUD_X} 50)`} />
      <g transform={squeeze(k)}>
        <Volutes wide={1} />
      </g>
      <circle cx={sx(100, k)} cy="50" r="1.3" fill="url(#np-gold-d)" stroke={DARK} strokeWidth="0.35" />
    </g>
  );
  const petal = 'M0 0 C-1.6 -4 -1.4 -8 0 -11 C1.4 -8 1.6 -4 0 0 Z';
  const small = 'M0 0 C-1.4 -3.4 -1.2 -6.6 0 -9 C1.2 -6.6 1.4 -3.4 0 0 Z';
  return (
    <>
      <polygon points={OUTER} fill="url(#np-gold)" stroke={DARK} strokeWidth="0.5" />
      <polygon points="42.2,34.2 257.8,34.2 246.4,50 257.8,65.8 42.2,65.8 53.6,50" fill={DARK} />
      <polygon points="43,35 257,35 245.8,50 257,65 43,65 54.2,50" fill="url(#np-parch)" />
      <rect x={left} y="39" width={300 - 2 * left} height="22" rx="11" fill="none" stroke="#b08a34" strokeWidth="0.7" />
      {half}
      <g transform={MIRROR}>{half}</g>
      {/* Gold palmette crest with a sapphire */}
      <g transform="translate(150 32)">
        <g fill="url(#np-gold-d)" stroke={DARK} strokeWidth="0.4">
          <path d={petal} />
          <path d={petal} transform="rotate(-28)" />
          <path d={petal} transform="rotate(28)" />
          <path d={small} transform="rotate(-56)" />
          <path d={small} transform="rotate(56)" />
          <path d="M-7 0.6 Q0 -3.6 7 0.6 Z" />
        </g>
        <use href="#np-sapph-stud" transform="translate(0 -1.4) scale(0.42)" />
      </g>
      <Name name={name} base={0.6} textRef={textRef} />
    </>
  );
}

function Rank5({ name, fit, textRef }: { name: string; fit: Fit; textRef: RefObject<SVGTextElement | null> }) {
  const { left, k } = fit;
  const roll = (
    <g>
      <path d="M54 41.5 L40 41.5 L40 58.5 L54 58.5 Z" fill="url(#np-parch-dark)" stroke={DARK} strokeWidth="0.5" />
      <ellipse cx="40" cy="50" rx="3" ry="8.5" fill="url(#np-parch-dark)" stroke={DARK} strokeWidth="0.5" />
      <path d="M40 50 m-0.8 0 a0.8 1 0 1 1 1.6 0 a1.5 3 0 1 1 -3 0 a2.1 5.4 0 1 1 4.2 0" fill="none" stroke={DARK} strokeWidth="0.4" />
    </g>
  );
  // Pearl rows keep their round shape: only their positions close up, and the last ones drop
  // out when there is no room left for them.
  const pearls = [76, 79.4, 82.8, 86.2, 89.6, 93, 96.4, 99.8].map((x) => sx(x, k));
  const shown = pearls.filter((x, i) => i === 0 || x - pearls[i - 1] >= 2.2 || k > 0.9);
  const half = (
    <g>
      <use href="#np-ruby-stud" transform={`translate(${STUD_X} 50)`} />
      <g transform={squeeze(k)}>
        <Volutes wide={1.3} />
        <path d="M95.5 50 C98.6 47.4 101.8 47.4 103.4 50 C101.8 52.6 98.6 52.6 95.5 50 Z" fill="url(#np-gold-d)" stroke={DARK} strokeWidth="0.35" />
      </g>
      <g fill="url(#np-pearl)">
        {shown.map((x) => (
          <g key={x}>
            <circle cx={x} cy="37.4" r="0.85" />
            <circle cx={x} cy="62.6" r="0.85" />
          </g>
        ))}
      </g>
    </g>
  );
  const laurel = (
    <g>
      <path d="M-14 -1 C-20 -1 -26 -3 -31 -8" fill="none" stroke="#8a5a12" strokeWidth="0.6" />
      <g fill="url(#np-gold-d)" stroke={DARK} strokeWidth="0.25">
        {[
          [-17, -1.2, -160], [-17, -1.2, 150], [-21.5, -2.1, -165], [-21.5, -2.1, 140],
          [-26, -4, -170], [-26, -4, 130], [-30.4, -7.4, -135],
        ].map(([x, y, r], i) => (
          <use key={i} href="#np-leaf" transform={`translate(${x} ${y}) rotate(${r})`} />
        ))}
      </g>
    </g>
  );
  return (
    <>
      {roll}
      <g transform={MIRROR}>{roll}</g>
      <polygon points={OUTER} fill="url(#np-gold)" stroke={DARK} strokeWidth="0.5" />
      <polygon points="42,34 258,34 246.6,50 258,66 42,66 53.4,50" fill={DARK} />
      <polygon points="42.6,34.6 257.4,34.6 246,50 257.4,65.4 42.6,65.4 54,50" fill="#f6d77a" />
      <polygon points="43.4,35.4 256.6,35.4 245.4,50 256.6,64.6 43.4,64.6 54.6,50" fill="url(#np-parch)" />
      <rect x={left} y="39.5" width={300 - 2 * left} height="21" rx="10.5" fill="none" stroke="#b08a34" strokeWidth="0.8" />
      <rect x={left + 2} y="41.3" width={296 - 2 * left} height="17.4" rx="8.7" fill="none" stroke="#b08a34" strokeWidth="0.35" />
      {half}
      <g transform={MIRROR}>{half}</g>
      {/* Four-point jewelled crown between gold laurel sprigs */}
      <g transform="translate(150 31)">
        {laurel}
        <g transform="scale(-1 1)">{laurel}</g>
        <path
          d="M-15 -4 L-17 -13 L-10.5 -8.5 L-5 -16.5 L0 -9.5 L5 -16.5 L10.5 -8.5 L17 -13 L15 -4 Z"
          fill="url(#np-gold)"
          stroke={DARK}
          strokeWidth="0.5"
          strokeLinejoin="round"
        />
        <path d="M-12.6 -5.4 L-14 -10.6 M12.6 -5.4 L14 -10.6 M-5 -6 L-5 -13 M5 -6 L5 -13" stroke="#8a5a12" strokeWidth="0.35" />
        <g fill="url(#np-pearl)" stroke="#8a7a5a" strokeWidth="0.2">
          <circle cx="-17" cy="-13.4" r="1.25" />
          <circle cx="-5" cy="-17" r="1.25" />
          <circle cx="5" cy="-17" r="1.25" />
          <circle cx="17" cy="-13.4" r="1.25" />
        </g>
        <rect x="-15.6" y="-4.6" width="31.2" height="4.6" rx="1" fill="url(#np-gold)" stroke={DARK} strokeWidth="0.45" />
        <use href="#np-ruby-stud" transform="translate(0 -2.3) scale(0.38)" />
        <use href="#np-sapph-stud" transform="translate(-8 -2.3) scale(0.36)" />
        <use href="#np-sapph-stud" transform="translate(8 -2.3) scale(0.36)" />
        <g fill="url(#np-pearl)">
          <circle cx="-12.8" cy="-2.3" r="0.75" />
          <circle cx="12.8" cy="-2.3" r="0.75" />
          <circle cx="-4" cy="-2.3" r="0.55" />
          <circle cx="4" cy="-2.3" r="0.55" />
        </g>
      </g>
      <Name name={name} base={1} textRef={textRef} />
    </>
  );
}

export function OrnateNameplate({ name, stars }: { name: string; stars: 4 | 5 }) {
  const textRef = useRef<SVGTextElement>(null);
  // First guess from the letter count; the real width is measured once the font is in.
  const [fit, setFit] = useState<Fit>(() => fitFor(name.length * fontSize(name) * 0.72));

  useLayoutEffect(() => {
    let live = true;
    const measure = () => {
      const el = textRef.current;
      if (!live || !el) return;
      const w = el.getComputedTextLength();
      if (w > 0) setFit(fitFor(w));
    };
    measure();
    void document.fonts?.ready.then(measure);
    return () => {
      live = false;
    };
  }, [name]);

  return (
    <svg
      viewBox="40 32 220 36"
      overflow="visible"
      aria-label={name}
      className="absolute bottom-[3cqw] left-[2.5cqw] h-[15.55cqw] w-[95cqw] drop-shadow-[0_1px_2px_rgba(0,0,0,0.6)]"
    >
      {stars === 5 ? <Rank5 name={name} fit={fit} textRef={textRef} /> : <Rank4 name={name} fit={fit} textRef={textRef} />}
    </svg>
  );
}
