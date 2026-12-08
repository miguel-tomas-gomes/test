import type { Stars } from '../types';

/**
 * Name label: a parchment strip whose frame alone shows the rank, from an engraved gold frame at
 * 5★ down to no frame at 1★. Nothing is drawn outside the strip. Drawn in a 220 x 36 box; the
 * gradients and pattern fills live in SvgDefs (ids "rn-*").
 */
const W = 220;
const H = 36;
const DARK = '#5a3a08';

/** Rectangle with small concave (notched) corners of radius c. Also used by the plate buttons. */
export function notched(x: number, y: number, w: number, h: number, c: number): string {
  return (
    `M${x + c} ${y} H${x + w - c} A${c} ${c} 0 0 0 ${x + w} ${y + c} V${y + h - c} ` +
    `A${c} ${c} 0 0 0 ${x + w - c} ${y + h} H${x + c} A${c} ${c} 0 0 0 ${x} ${y + h - c} ` +
    `V${y + c} A${c} ${c} 0 0 0 ${x + c} ${y} Z`
  );
}

/** Inset rectangle (inset by d on every side). */
const inset = (d: number) => ({ x: d, y: d, width: W - 2 * d, height: H - 2 * d });

function Frame({ stars }: { stars: Stars }) {
  switch (stars) {
    case 5:
      return (
        <>
          <path d={notched(0, 0, W, H, 5)} fill={DARK} />
          <path d={`${notched(0.8, 0.8, W - 1.6, H - 1.6, 4.4)} ${notched(4.6, 4.6, W - 9.2, H - 9.2, 2.6)}`} fillRule="evenodd" fill="url(#rn-weave)" />
          <path d={notched(0.8, 0.8, W - 1.6, H - 1.6, 4.4)} fill="none" stroke="url(#rn-gold)" strokeWidth="0.8" />
          <path d={notched(4.6, 4.6, W - 9.2, H - 9.2, 2.6)} fill="url(#rn-parch)" stroke={DARK} strokeWidth="0.6" />
          <path d={notched(6.4, 6.4, W - 12.8, H - 12.8, 1.8)} fill="none" stroke="#b08a34" strokeWidth="0.45" />
          <path d={notched(7.6, 7.6, W - 15.2, H - 15.2, 1.2)} fill="none" stroke="#b08a34" strokeWidth="0.25" strokeDasharray="0.6 0.9" />
        </>
      );
    case 4:
      return (
        <>
          <path d={notched(0, 0, W, H, 3.5)} fill={DARK} />
          <path d={`${notched(0.7, 0.7, W - 1.4, H - 1.4, 3)} ${notched(3.7, 3.7, W - 7.4, H - 7.4, 1.6)}`} fillRule="evenodd" fill="url(#rn-beads)" />
          <path d={notched(0.7, 0.7, W - 1.4, H - 1.4, 3)} fill="none" stroke="url(#rn-gold)" strokeWidth="0.7" />
          <path d={notched(3.7, 3.7, W - 7.4, H - 7.4, 1.6)} fill="url(#rn-parch)" stroke={DARK} strokeWidth="0.5" />
          <path d={notched(5.4, 5.4, W - 10.8, H - 10.8, 1)} fill="none" stroke="#b08a34" strokeWidth="0.35" />
        </>
      );
    case 3:
      return (
        <>
          <rect {...inset(0)} fill="#6e6a62" />
          <rect {...inset(1)} fill="url(#rn-parch)" stroke="#d9d6cf" strokeWidth="0.5" />
          <rect {...inset(3.2)} fill="none" stroke="#8c877c" strokeWidth="0.6" />
        </>
      );
    case 2:
      return (
        <>
          <rect {...inset(0)} fill="url(#rn-parch)" />
          <rect {...inset(1.5)} fill="none" stroke="#9a7650" strokeWidth="0.6" />
        </>
      );
    default:
      return <rect {...inset(0)} fill="url(#rn-parch)" />;
  }
}

/** Room for the name inside each frame (viewBox units). */
const TEXT_ROOM: Record<Stars, number> = { 1: 204, 2: 200, 3: 198, 4: 190, 5: 184 };

export function RankNameplate({ name, stars }: { name: string; stars: Stars }) {
  // Serif bold caps-and-lowercase run about 0.6 em per letter; long names shrink to fit.
  const size = Math.min(18, TEXT_ROOM[stars] / (name.length * 0.6 + 1));
  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      aria-label={name}
      className="absolute bottom-[3cqw] left-[2.5cqw] h-[15.55cqw] w-[95cqw] drop-shadow-[0_1px_2px_rgba(0,0,0,0.6)]"
    >
      <Frame stars={stars} />
      <text
        x={W / 2}
        y={H / 2 + 0.5}
        className="font-serif"
        fontWeight="700"
        fontSize={size}
        letterSpacing="0.6"
        fill="#2b1d0e"
        textAnchor="middle"
        dominantBaseline="central"
      >
        {name}
      </text>
    </svg>
  );
}
