import type { CSSProperties } from 'react';

/**
 * Braga's "casas minadas" marks (approved 2026-12-02: preview art-preview/minas.html, look B1 with
 * B2's petal ring). Muted oxblood/copper, no glow: an engraved double-hairline frame with scrolled
 * corners and a "−1" medallion ringed by eight petals. Sizes are % of the tile, so they follow the
 * board's tile size.
 */
const LINE = '#8f3b28';
const LINE_SOFT = 'rgba(143,59,40,.55)';
const SEAL_TXT = '#e3b9a6';

/** The "−1" medallion: dark enamel disc, copper rim, dotted ring, twelve beads, eight petals. */
export function MineMedallion({ style }: { style?: CSSProperties }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 100 100"
      className="pointer-events-none absolute overflow-visible"
      style={{ aspectRatio: '1', filter: 'drop-shadow(0 1px 2px rgba(0,0,0,.8))', ...style }}
    >
      <MedallionArt />
    </svg>
  );
}

/** The medallion's shapes in a 100x100 box, for drawing it inside another SVG (rules diagram). */
export function MedallionArt() {
  const beads = Array.from({ length: 12 }, (_, i) => (i * 30 * Math.PI) / 180);
  return (
    <>
      <defs>
        <radialGradient id="mine-fill" cx="38%" cy="32%" r="75%">
          <stop offset="0" stopColor="#3a120c" />
          <stop offset="1" stopColor="#140504" />
        </radialGradient>
      </defs>
      {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => (
        <ellipse key={a} cx="50" cy="6" rx="5" ry="9" transform={`rotate(${a} 50 50)`} fill={LINE} fillOpacity=".55" stroke={LINE} strokeWidth="1" />
      ))}
      <circle cx="50" cy="50" r="38" fill="url(#mine-fill)" stroke={LINE} strokeWidth="2.4" />
      <circle cx="50" cy="50" r="32" fill="none" stroke={LINE_SOFT} strokeWidth="1.2" strokeDasharray="1.2 3" />
      {beads.map((t, i) => (
        <circle key={i} cx={50 + 43 * Math.cos(t)} cy={50 + 43 * Math.sin(t)} r="1.6" fill={LINE} />
      ))}
      <text x="50" y="52" textAnchor="middle" dominantBaseline="middle" fontFamily="Cinzel, serif" fontWeight="700" fontSize="30" fill={SEAL_TXT}>
        −1
      </text>
    </>
  );
}

/** Colours of the mine marks, for drawings that match them. */
export const MINE_COLORS = { line: LINE, soft: LINE_SOFT, text: SEAL_TXT } as const;

/** One scrolled corner bracket (drawn for the top-left corner). */
function Corner({ style }: { style: CSSProperties }) {
  return (
    <svg viewBox="0 0 40 40" className="absolute w-[16%] overflow-visible" style={{ aspectRatio: '1', ...style }} fill="none" stroke={LINE} strokeLinecap="round">
      <path d="M2 22 V2 H22" strokeWidth="1.6" />
      <path d="M7 15 V7 H15" strokeWidth=".9" opacity=".7" />
      <path d="M22 2 C28 2, 31 6, 28.5 9 C26.5 11, 24 9, 25.5 7.4" strokeWidth="1.1" />
      <path d="M2 22 C2 28, 6 31, 9 28.5 C11 26.5, 9 24, 7.4 25.5" strokeWidth="1.1" />
      <circle cx="7" cy="7" r="1.5" fill={LINE} stroke="none" />
    </svg>
  );
}

/** The mark on an empty mined tile. */
export function MinedTile() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-[9%]">
      <div className="absolute inset-0" style={{ border: `1px solid ${LINE_SOFT}`, background: 'rgba(40,8,5,.18)' }} />
      <div className="absolute inset-[4%]" style={{ border: `0.5px solid ${LINE_SOFT}`, opacity: 0.7 }} />
      <div className="absolute -inset-[3px]">
        <Corner style={{ left: 0, top: 0 }} />
        <Corner style={{ right: 0, top: 0, transform: 'scaleX(-1)' }} />
        <Corner style={{ left: 0, bottom: 0, transform: 'scaleY(-1)' }} />
        <Corner style={{ right: 0, bottom: 0, transform: 'scale(-1)' }} />
      </div>
      <MineMedallion style={{ left: '50%', top: '50%', width: '29%', transform: 'translate(-50%,-50%)' }} />
    </div>
  );
}
