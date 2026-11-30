import type { ReactNode } from 'react';
import type { Faction } from '../types';

export type EmblemTone = 'gold' | 'azulejo' | 'light';

const TONES: Record<EmblemTone, { fill: string; stroke: string; detail: string; accent: string }> = {
  gold: { fill: 'url(#dl-gold)', stroke: '#3b2405', detail: '#2b1a06', accent: '#991b1b' },
  azulejo: { fill: '#1d4ed8', stroke: '#1e3a8a', detail: '#f4efe1', accent: '#f4efe1' },
  light: { fill: 'rgba(255,255,255,0.92)', stroke: 'rgba(15,23,42,0.55)', detail: '#0f172a', accent: '#b91c1c' },
};

/** Cross pattée (flared-arm cross) centred on cx, cy. */
export function crossPath(cx: number, cy: number, r: number): string {
  const a = r * 0.2;
  const b = r * 0.5;
  return [
    `M${cx - a} ${cy - a}`,
    `L${cx - b} ${cy - r} L${cx + b} ${cy - r} L${cx + a} ${cy - a}`,
    `L${cx + r} ${cy - b} L${cx + r} ${cy + b} L${cx + a} ${cy + a}`,
    `L${cx + b} ${cy + r} L${cx - b} ${cy + r} L${cx - a} ${cy + a}`,
    `L${cx - r} ${cy + b} L${cx - r} ${cy - b} Z`,
  ].join(' ');
}

interface EmblemProps {
  faction: Faction;
  tone?: EmblemTone;
  className?: string;
  title?: string;
}

/** Faction silhouettes. Used as fallback card art and as terrain tile icons. */
export function FactionEmblem({ faction, tone = 'gold', className, title }: EmblemProps) {
  const c = TONES[tone];
  const sw = tone === 'gold' ? 1.6 : 0;
  return (
    <svg viewBox="0 0 100 100" className={className} role={title ? 'img' : undefined} aria-hidden={title ? undefined : true}>
      {title && <title>{title}</title>}
      <g fill={c.fill} stroke={c.stroke} strokeWidth={sw} strokeLinejoin="round">
        {EMBLEM_BODY[faction]}
      </g>
      <g fill={c.detail}>{EMBLEM_DETAIL[faction](c.accent, c.detail)}</g>
    </svg>
  );
}

const EMBLEM_BODY: Record<Faction, ReactNode> = {
  // Castle with three towers under a crown.
  reis: (
    <>
      <path d="M14 88 V32 H18 V38 H22 V32 H26 V38 H30 V32 H34 V52 H38 V20 H43 V26 H47.5 V20 H52.5 V26 H57 V20 H62 V52 H66 V32 H70 V38 H74 V32 H78 V38 H82 V32 H86 V88 Z" />
      <path d="M37 16 L34 4 L43 10 L50 1.5 L57 10 L66 4 L63 16 Z" />
    </>
  ),
  // Caravel with a lateen sail and a square main sail.
  mar: (
    <>
      <path d="M48.6 62 V9 H51.4 V62 Z M29 62 V22 H31.4 V62 Z" />
      <path d="M36 17 Q50 13 64 17 Q67 33 64 50 Q50 46 36 50 Q33 33 36 17 Z" />
      <path d="M31.4 22 L31.4 56 L14 54 Z" />
      <path d="M51.4 9 L62 12 L51.4 15 Z" />
      <path d="M10 60 H90 L79 76 Q50 83 21 76 Z" />
      <path d="M4 88 q8 -6 16 0 t16 0 t16 0 t16 0 t16 0 t16 0 v5 q-8 -6 -16 0 t-16 0 t-16 0 t-16 0 t-16 0 t-16 0 Z" />
    </>
  ),
  // Horned carnival mask.
  mitos: (
    <>
      <path d="M33 33 Q14 25 10 5 Q26 17 41 26 Z" />
      <path d="M67 33 Q86 25 90 5 Q74 17 59 26 Z" />
      <path d="M29 30 Q50 16 71 30 Q78 57 63 81 Q50 92 37 81 Q22 57 29 30 Z" />
    </>
  ),
  // Portuguese guitar: round body, fan-shaped head.
  cultura: (
    <>
      <path d="M50 20 L35 7 Q50 -1 65 7 Z" />
      <path d="M46 16 H54 V56 H46 Z" />
      <path d="M50 51 C29 51 21 66 25 79 C29 94 71 94 75 79 C79 66 71 51 50 51 Z" />
    </>
  ),
  // Riverside tower with a bastion and sentry domes.
  monumentos: (
    <>
      <path d="M33 62 V14 H38 V19 H43 V14 H47.5 V19 H52.5 V14 H57 V19 H62 V14 H67 V62 Z" />
      <path d="M14 90 V60 H19 V56 H24 V60 H29 V56 H34 V60 H66 V56 H71 V60 H76 V56 H81 V60 H86 V90 Z" />
      <path d="M15 56 Q15 46 21 44 Q27 46 27 56 Z M73 56 Q73 46 79 44 Q85 46 85 56 Z" />
      <path d="M43 19 Q43 8 50 5 Q57 8 57 19 Z" />
    </>
  ),
};

const EMBLEM_DETAIL: Record<Faction, (accent: string, detail: string) => ReactNode> = {
  reis: () => (
    <>
      <path d="M44 88 V76 a6 6 0 0 1 12 0 V88 Z" />
      <rect x="22" y="46" width="4" height="9" rx="2" />
      <rect x="74" y="46" width="4" height="9" rx="2" />
      <rect x="48" y="32" width="4" height="10" rx="2" />
      <circle cx="50" cy="9" r="1.6" />
    </>
  ),
  mar: (accent) => (
    <>
      <path d={crossPath(50, 32, 9)} fill={accent} />
      <circle cx="30" cy="68" r="1.6" />
      <circle cx="42" cy="69.5" r="1.6" />
      <circle cx="58" cy="69.5" r="1.6" />
      <circle cx="70" cy="68" r="1.6" />
    </>
  ),
  mitos: (_accent, detail) => (
    <>
      <path d="M35 46 Q42 39 47.5 47 Q41 51 35 46 Z" />
      <path d="M65 46 Q58 39 52.5 47 Q59 51 65 46 Z" />
      <path d="M50 50 L46 63 H54 Z" />
      <path d="M37 69 L41.5 75 L46 69 L50 75 L54 69 L58.5 75 L63 69" fill="none" stroke={detail} strokeWidth="2.6" strokeLinejoin="round" />
      <path d="M40 30 Q50 25 60 30" fill="none" stroke={detail} strokeWidth="2" />
    </>
  ),
  cultura: (_accent, detail) => (
    <>
      <circle cx="50" cy="71" r="6.5" />
      <circle cx="50" cy="71" r="9.5" fill="none" stroke={detail} strokeWidth="1.2" />
      <rect x="41" y="83" width="18" height="3" rx="1" />
      <path d="M48 10 V84 M50 8 V84 M52 10 V84" stroke={detail} strokeWidth="0.7" />
      <circle cx="40" cy="8" r="1.4" />
      <circle cx="45" cy="5" r="1.4" />
      <circle cx="55" cy="5" r="1.4" />
      <circle cx="60" cy="8" r="1.4" />
    </>
  ),
  monumentos: (accent) => (
    <>
      <path d="M42 36 V30 a3 3 0 0 1 6 0 V36 Z M52 36 V30 a3 3 0 0 1 6 0 V36 Z" />
      <rect x="40" y="37" width="20" height="2.4" />
      <path d={crossPath(50, 49, 5.5)} fill={accent} />
      <path d="M44 90 V78 a6 6 0 0 1 12 0 V90 Z" />
      <rect x="22" y="68" width="5" height="8" rx="2.5" />
      <rect x="73" y="68" width="5" height="8" rx="2.5" />
    </>
  ),
};
