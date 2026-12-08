import { useEffect, useState } from 'react';
import { MedallionArt, MINE_COLORS } from './MineMark';
import { jumpScale, useCaptureFlip } from './RulesContent';

/**
 * Body of António's "casas minadas" window (Braga), drawn like Inês's rules window (RulesContent):
 * text on the left, a vector example on the right. `phase` follows his three lines:
 * 0 = a mined tile; after 3 s the player's (blue) card lands on it, then the −1 seal on its corner
 * (minas1); printed numbers never change; 1 = a red card drops beside it (its 7 against the blue 7,
 * which counts as 6 on the mine) (minas2); 2 = on "Continuar" the blue card is captured with the
 * game's flip (minas3). No arrow, no caption (user, 2026-12-02).
 * Approved 2026-12-02 (preview art-preview/minas-regras.html); shown in BragaTavernScreen.
 */
export function MinesRulesContent({ phase, redFirst = false }: { phase: 0 | 1 | 2; redFirst?: boolean }) {
  return (
    <div className="grid grid-cols-[1fr_minmax(0,46%)] items-center [@media(max-height:540px)]:grid-cols-[1fr_minmax(0,34%)] gap-[clamp(14px,3vw,32px)]">
      <div>
        <p className={TEXT}>
          <MiniBoard />
          Por vezes, algumas casas do tabuleiro têm a marca <b className={MINED}>−1</b>.
        </p>
        <p className={TEXT}>
          Uma carta pousada numa casa <span className={MINED}>minada</span> perde <b className={MINED}>1 ponto</b> em todos
          os lados, tanto a atacar como a defender.
        </p>
        <p className={TEXT}>
          No exemplo, a tua carta está numa mina: o seu <b className={HIGHLIGHT}>7</b> vale só <b className={HIGHLIGHT}>6</b>,
          por isso o <b className={HIGHLIGHT}>7</b> do adversário conquista-a.
        </p>
        <p className={TEXT}>As minas mudam de sítio em cada duelo e valem para os dois jogadores.</p>
      </div>
      <MineDiagram phase={phase} redFirst={redFirst} />
    </div>
  );
}

const TEXT =
  'mb-[0.6em] font-sans text-[clamp(0.78rem,2.5dvh,1.08rem)] font-medium leading-[1.45] text-parchment-text last:mb-0 [@media(max-height:540px)]:mb-[0.4em] [@media(max-height:540px)]:text-[0.74rem] [@media(max-height:540px)]:leading-[1.35]';
const HIGHLIGHT = 'font-serif font-extrabold text-[#f6c41c]';
const MINED = 'font-semibold text-[#e3b9a6]';

/** Inês's small 3x3 board, with two mined cells (copper; a duel has 1-2, never the centre). */
function MiniBoard() {
  return (
    <svg aria-hidden viewBox="0 0 30 30" className="float-left mr-[0.7em] mt-[0.2em] mb-[0.1em] size-[2.7em]">
      <rect x="0.75" y="0.75" width="28.5" height="28.5" rx="1.5" fill="rgba(0,0,0,.25)" stroke="#c9a85a" strokeWidth="1.5" />
      {[
        [20.6, 20.6],
        [1.4, 1.4],
      ].map(([x, y]) => (
        <g key={x}>
          <rect x={x} y={y} width="8" height="8" fill="rgba(40,8,5,.55)" stroke={MINE_COLORS.line} strokeWidth="0.8" />
          <circle cx={x + 4} cy={y + 4} r="1.6" fill={MINE_COLORS.line} />
        </g>
      ))}
      <path d="M10.25 1v28M19.75 1v28M1 10.25h28M1 19.75h28" stroke="#c9a85a" strokeWidth="0.9" opacity="0.85" />
    </svg>
  );
}

const BLUE = '#1d3f9e';
const RED = '#a3172b';
const reduced = () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** True `ms` after `on` turns true (at once with reduced motion); false whenever `on` is false. */
function useAfter(on: boolean, ms: number): boolean {
  const [v, setV] = useState(on && reduced());
  useEffect(() => {
    if (!on) {
      setV(false);
      return;
    }
    if (reduced()) {
      setV(true);
      return;
    }
    const id = window.setTimeout(() => setV(true), ms);
    return () => window.clearTimeout(id);
  }, [on, ms]);
  return v;
}

const VERSO = `${import.meta.env.BASE_URL}cards/Verso.webp`;

function MineDiagram({ phase, redFirst }: { phase: 0 | 1 | 2; redFirst: boolean }) {
  // Timing (user, 2026-12-02): on his first line the player's card lands on the mine by itself
  // after 3 s, then the −1 seal appears; his second line drops the red card beside it; "Continuar"
  // to the third line plays the capture flip (spinning, its back showing halfway; lands red).
  // `redFirst` (Jorge's class, user 2026-12-08): the red card is there from the start and the blue
  // card lands on the mine only on the first "Continuar" (phase 1).
  const landsLater = useAfter(phase === 0 && !redFirst, 3000);
  const card = phase >= 1 || landsLater;
  const sealed = useAfter(card, 650);
  const attack = redFirst || phase >= 1;
  const p = useCaptureFlip(phase === 2);
  const cos = Math.cos(p * 2 * Math.PI);
  const back = cos < 0;
  const s = jumpScale(p);
  const flip = `translate(190 190) scale(${Math.max(Math.abs(cos), 0.001) * s} ${s}) translate(-190 -190)`;
  const fade = (on: boolean, ms = 350) => ({ opacity: on ? 1 : 0, transition: `opacity ${ms}ms ease-out` });

  return (
    <svg
      viewBox="26 26 628 328"
      role="img"
      aria-label="A tua carta azul está numa casa minada: o seu 7 vale 6, e o 7 da carta vermelha conquista-a."
      className="block h-auto w-full overflow-visible drop-shadow-[0_4px_6px_rgba(0,0,0,0.55)]"
    >
      {/* Two board cells. */}
      {[40, 340].map((x) => (
        <rect key={x} x={x + 4} y="44" width="292" height="292" rx="6" fill="rgba(0,0,0,.28)" stroke="#c9a85a" strokeOpacity=".5" strokeWidth="1.5" />
      ))}

      {/* The mined cell's mark (as on the board: frame, corners, seal). */}
      <MinedCell x={40} y={40} />

      {/* Red card dropping onto the next cell (phase 2): the attacker. */}
      <g
        style={{
          opacity: attack ? 1 : 0,
          transform: attack ? 'none' : 'translateY(-26px) scale(1.04)',
          transformOrigin: '490px 190px',
          transition: 'opacity 350ms ease-out, transform 350ms ease-out',
        }}
      >
        <CardFrame x={340} y={40} fill={RED} />
        <Diamond cx={440} />
        <Num x={440} y={100} v="3" />
        <Num x={440} y={171} v="5" />
        <Num x={476} y={136} v="2" />
        <Num x={410} y={136} v="7" big={card} />
      </g>

      {/* The player's card landing on the mine; drawn last so it lifts over the red card while it
          spins. Its printed numbers never change: the seal says it counts 1 less. */}
      <g
        style={{
          opacity: card ? 1 : 0,
          transform: card ? 'none' : 'translateY(-26px) scale(1.04)',
          transformOrigin: '190px 190px',
          transition: 'opacity 350ms ease-out, transform 350ms ease-out',
        }}
      >
        <g transform={flip}>
          {back ? (
            <g>
              <rect x="40" y="40" width="300" height="300" rx="10" fill="#0b0b0b" />
              <image href={VERSO} x="40" y="40" width="300" height="300" preserveAspectRatio="xMidYMid slice" />
            </g>
          ) : (
            <>
              <CardFrame x={40} y={40} fill={p >= 0.5 ? RED : BLUE} />
              <Diamond cx={140} />
              <Num x={140} y={100} v="4" />
              <Num x={140} y={171} v="5" />
              <Num x={104} y={136} v="3" />
              <Num x={177} y={136} v="7" big={attack} />
              {/* The small seal on the card's corner, as in the game. */}
              <g style={fade(sealed)} transform="translate(286 22) scale(0.62)">
                <MedallionArt />
              </g>
            </>
          )}
        </g>
      </g>
    </svg>
  );
}

/** The mined-cell mark, drawn like MinedTile (inset 9%, double hairline, scrolled corners, seal). */
function MinedCell({ x, y }: { x: number; y: number }) {
  const i = 27;
  const s = 300 - 2 * i;
  const corner = 'M2 22 V2 H22 M22 2 C28 2, 31 6, 28.5 9 C26.5 11, 24 9, 25.5 7.4 M2 22 C2 28, 6 31, 9 28.5 C11 26.5, 9 24, 7.4 25.5';
  const corners: [number, number, string][] = [
    [x + i - 3, y + i - 3, ''],
    [x + 300 - i + 3, y + i - 3, 'scale(-1 1)'],
    [x + i - 3, y + 300 - i + 3, 'scale(1 -1)'],
    [x + 300 - i + 3, y + 300 - i + 3, 'scale(-1 -1)'],
  ];
  return (
    <g>
      <rect x={x + i} y={y + i} width={s} height={s} fill="rgba(40,8,5,.18)" stroke={MINE_COLORS.soft} strokeWidth="1.5" />
      <rect x={x + i + 10} y={y + i + 10} width={s - 20} height={s - 20} fill="none" stroke={MINE_COLORS.soft} strokeWidth="0.8" opacity=".7" />
      {corners.map(([cx, cy, t], k) => (
        <g key={k} transform={`translate(${cx} ${cy}) ${t} scale(1.25)`} fill="none" stroke={MINE_COLORS.line} strokeLinecap="round">
          <path d={corner} strokeWidth="1.6" />
          <circle cx="7" cy="7" r="1.5" fill={MINE_COLORS.line} stroke="none" />
        </g>
      ))}
      <g transform={`translate(${x + 150 - 36} ${y + 150 - 36}) scale(0.72)`}>
        <MedallionArt />
      </g>
    </g>
  );
}

function CardFrame({ x, y, fill }: { x: number; y: number; fill: string }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect x="0" y="0" width="300" height="300" rx="10" fill="#0b0b0b" />
      <rect x="4" y="4" width="292" height="292" rx="8" fill="#d4a63a" />
      <rect x="5.5" y="5.5" width="289" height="289" rx="7" fill="none" stroke="#f3d77a" strokeWidth="1.5" />
      <rect x="14" y="14" width="272" height="272" rx="4" fill={fill} stroke="#0b0b0b" strokeWidth="2.5" />
    </g>
  );
}

const diamond = (cx: number, cy: number) => `${cx},${cy - 71} ${cx + 71},${cy} ${cx},${cy + 71} ${cx - 71},${cy}`;

function Diamond({ cx }: { cx: number }) {
  return (
    <g strokeLinejoin="round">
      <polygon points={diamond(cx, 135)} fill="#0b0b0b" stroke="#0b0b0b" strokeWidth="9" />
      <polygon points={diamond(cx, 135)} fill="#0b0b0b" stroke="#d4a63a" strokeWidth="3" />
    </g>
  );
}

/** A number on the diamond: dim grey, or the big gold one on the touching side. */
function Num({ x, y, v, big = false, color }: { x: number; y: number; v: string; big?: boolean; color?: string }) {
  return big ? (
    <text x={x} y={y} fontFamily="Cinzel, serif" fontWeight="800" fontSize="42" fill={color ?? '#f6c41c'} stroke="#0b0b0b" strokeWidth="3" paintOrder="stroke" textAnchor="middle" dominantBaseline="central">
      {v}
    </text>
  ) : (
    <text x={x} y={y} fontFamily="Cinzel, serif" fontWeight="700" fontSize="27" fill={color ?? '#8b8b8b'} textAnchor="middle" dominantBaseline="central">
      {v}
    </text>
  );
}

