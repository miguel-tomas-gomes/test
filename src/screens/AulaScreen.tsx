import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AcademyMenus, Choices, DialogueBox, useReplay, type Choice } from '../components/Dialogue';
import { MinesRulesContent } from '../components/MinesRulesContent';
import { TypedLine } from '../components/TypedLine';
import { music } from '../lib/music';
import { sfx } from '../lib/sound';
import { AULA_PRIZE } from '../lib/packs';
import { useImagesReady } from '../lib/preload';
import { RIVAL, RIVAL_H, RIVAL_NAME, RIVAL_TOP } from './AcademyScreen';
import { CounterRow, PRIZE_ZOOM } from './TavernScreen';

const BASE = import.meta.env.BASE_URL;
const AULA = `${BASE}locais/Aula.webp`;
const HOST = `${BASE}personagens/Antonio.webp`;
/** The Aula's framing (same as the end of the Átrio door transition in AcademyScreen). */
export const AULA_POS = '50% 45%';
/** Professor Jorge (named António until 2026-12-08; art file still Antonio.webp). Teacher export,
    2026-12-08: drawn at the same scale as Inês in her art (eyes-to-mouth ~60 px), so he gets her
    academy height; his head top (0.5% of his art) sits at ~10dvh, a little above hers: he is taller.
    Duarte uses his Átrio size and place (RIVAL_H / RIVAL_TOP, scaled against the same height). */
const JORGE_H = 90;
const JORGE_TOP = 10 - 0.005 * JORGE_H;
/** The first one fades in 0.8 s after the room is up, over 1 s (character entrances, user 2026-12-03). */
const IN_DELAY_S = 0.8;
const IN_S = 1;
/** Swapping Jorge <-> Duarte: as Inês -> Duarte in the Átrio (out 1 s, next one in 0.5 s later). */
const OUT_S = 1;
const SWAP_GAP_MS = 500;
/** No counter in the Aula: the prize card stands where the tavern counter row would, lifted. */
const ROW_LIFT = '5dvh';
/** Fade to black on the way out (into a duel or to the Hall). */
const LEAVE_S = 1.5;

/**
 * The class (user, 2026-12-08): Jorge teaches the mines (first visit: no way round it, it is the
 * lesson), then picks the player and Duarte to duel on the mined board. Duarte reacts to every
 * result, then Jorge speaks; the first win gets Jorge's Esfera Armilar (AULA_PRIZE) as the prize.
 */
export type AulaStep =
  // Jorge
  | 'chegada'
  | 'voltaste'
  | 'regras'
  | 'minas1'
  | 'minas2'
  | 'minas3'
  | 'conheco'
  | 'escolhe'
  | 'agoraNao'
  | 'premio1'
  | 'premio'
  | 'won'
  | 'lost'
  | 'draw'
  | 'dispensa'
  // Duarte
  | 'desafio'
  | 'dVitoria'
  | 'dDerrota'
  | 'dEmpate';

type Who = 'jorge' | 'duarte';
const DUARTE: AulaStep[] = ['desafio', 'dVitoria', 'dDerrota', 'dEmpate'];
const whoSays = (s: AulaStep): Who => (DUARTE.includes(s) ? 'duarte' : 'jorge');

/**
 * Mines = a rule some players use, not his class's own rule (user, 2026-12-08): `chegada`, `regras`,
 * `minas1`, `minas3` rewritten for that; `minas2` and `conheco` are the approved Braga mines script; `escolhe`, `desafio`, `dVitoria`,
 * `dDerrota`, `dEmpate`, `premio1` were proposed in chat and approved (user, 2026-12-08); `voltaste`,
 * `agoraNao`, `won`, `lost`, `draw` are placeholders. No line names a card from the player's deck.
 */
const lines = (name: string): Record<AulaStep, string> => ({
  chegada: 'Ora viva! Eu sou o professor Jorge. Hoje vamos aprender uma regra que muitos jogadores usam: as casas minadas.',
  voltaste: 'Olha quem voltou! Vens praticar outra vez?',
  regras: 'Calma aí! Ainda te lembras das casas minadas?',
  minas1: 'Há jogadores que gostam de minar algumas casas do tabuleiro. Quando jogares com eles, vais ver esta marca.',
  minas2: 'Uma carta pousada numa casa minada perde um ponto em todos os lados. Até a mais valente fica a coxear!',
  minas3: 'Por isso, antes de jogares, olha bem para o tabuleiro e não ponhas as tuas melhores cartas numa mina. Percebido?',
  conheco: 'Hmm, veremos. Depois não te queixes das minas!',
  escolhe: `Ora bem, nada como a prática: um duelo com casas minadas. Preciso de dois voluntários… Tu, ${name || 'caloiro'}! E tu, Duarte.`,
  agoraNao: 'Fica à vontade. A aula não foge.',
  premio1: 'Muito bem! Como prémio, fica com a minha Esfera Armilar: foi o símbolo de D. Manuel I e dos Descobrimentos, e ainda hoje está na bandeira de Portugal.',
  premio: 'A esfera armilar representava o céu e o movimento dos astros. Foi o símbolo de D. Manuel I e dos Descobrimentos, e ainda hoje está na bandeira de Portugal. Queres jogar outra vez?',
  won: 'Muito bem jogado!',
  lost: 'Não desanimes, para a próxima corre melhor.',
  draw: 'Empate! Ao menos ninguém foi pelos ares.',
  dispensa: 'E por hoje é tudo, turma! Podem sair. Amanhã há mais.',
  desafio: 'Ótimo. Assim a turma inteira vê o caloiro a perder.',
  dVitoria: 'Isto foi… as minas. Foram as minas!',
  dDerrota: 'Como eu disse. Volta para a primeira fila, caloiro.',
  dEmpate: 'Empate? Da próxima vez não tens tanta sorte.',
});

interface Props {
  step: AulaStep;
  onStep: (step: AulaStep) => void;
  /** The player's name (Jorge calls them out). */
  name: string;
  /** The prize card was taken. */
  onClaim: () => void;
  /** The prize card is already the player's (save flag still named bacalhau). */
  bacalhau: boolean;
  /** First class: the mines lesson can't be skipped and Duarte's duel can't be declined. */
  firstClass: boolean;
  /** A duel against Duarte on the mined board. */
  onDuel: () => void;
  /** The first class is over and Jorge has not dismissed it yet: every result line leads to his dismissal. */
  endOfClass: boolean;
  /** Jorge dismissed the class: off to the Hall (after a fade to black). */
  onDismiss: () => void;
}

/**
 * The Aula (lecture hall): reached from the Átrio through its swinging doors (AcademyScreen), which
 * end on exactly this framing, so the room is just there; then Jorge (or Duarte, back from a duel)
 * fades in.
 */
export function AulaScreen({ step, onStep: setStep, name, onClaim, bacalhau, firstClass, onDuel, endOfClass, onDismiss }: Props) {
  useEffect(() => music.armAutostart(), []);

  const [ready, setReady] = useState(false);
  /** Fading to black: into the duel, or out to the Hall once the class is dismissed. */
  const [leaving, setLeaving] = useState<'duel' | 'hall' | null>(null);
  const [busy, setBusy] = useState(false);
  const { lineKey, typed, setTyped, say } = useReplay(step, setStep);

  // Who is on screen. The first entrance waits for the room; swaps go out, gap, in.
  const [shown, setShown] = useState<Who | null>(null);
  const first = useRef(true);
  // Only once both characters' pictures are decoded (decoding one mid-fade makes the fade hitch;
  // coming from the Átrio they already are).
  const artReady = useImagesReady([AULA, HOST, RIVAL]);
  useEffect(() => {
    if (artReady) setShown(whoSays(step));
  }, [artReady]); // eslint-disable-line react-hooks/exhaustive-deps
  // The songs that take turns here and in the duel, decoded now rather than at a swap.
  useEffect(() => {
    music.warm('rival');
    music.warm('palmas');
  }, []);
  const exit = useRef<{ from: Who; then: () => void } | null>(null);
  const charDone = (me: Who) => {
    if (shown === me) {
      first.current = false;
      setReady(true);
      setBusy(false);
    } else if (exit.current?.from === me) {
      const then = exit.current.then;
      exit.current = null;
      then();
    }
  };
  /** Next line by the other character: the one on screen fades out, then the other fades in. */
  const swap = (next: AulaStep) => {
    if (!shown || busy) return;
    exit.current = {
      from: shown,
      then: () => {
        say(next);
        window.setTimeout(() => setShown(whoSays(next)), SWAP_GAP_MS);
      },
    };
    setBusy(true);
    setReady(false);
    setShown(null);
  };

  // Music: the rival's theme while Duarte is the one on screen (as in the Átrio); between the two
  // the last song keeps playing.
  const lastWho = useRef<Who>(whoSays(step));
  if (shown) lastWho.current = shown;
  const song = lastWho.current === 'duarte' ? 'rival' : 'academia';
  useEffect(() => music.useTrack(song), [song]);

  const go = (s: AulaStep) => () => say(s);
  const minesPhase = step === 'minas1' ? 0 : step === 'minas2' ? 1 : step === 'minas3' ? 2 : null;
  const next = (s: AulaStep): Choice[] => [{ label: 'Continuar', plain: true, onPick: go(s) }];
  const toOther = (s: AulaStep): Choice[] => [{ label: 'Continuar', plain: true, onPick: () => swap(s) }];
  // The song fades out with the fade to black; Palmas starts as the duel fades in (user, 2026-12-08).
  const toDuel = () => {
    music.end(LEAVE_S);
    setLeaving('duel');
  };
  const menu: Choice[] = endOfClass ? next('dispensa') : [{ label: 'Iniciar jogo', onPick: go('regras') }];
  const answers: Record<AulaStep, Choice[]> = {
    // First visit: the lesson itself, no "Já conheço".
    chegada: next('minas1'),
    voltaste: menu,
    regras: [
      { label: 'Explica-me as regras', onPick: go('minas1') },
      { label: 'Já conheço', onPick: go('conheco') },
    ],
    minas1: next('minas2'),
    minas2: next('minas3'),
    minas3: next('escolhe'),
    conheco: next('escolhe'),
    escolhe: toOther('desafio'),
    desafio: firstClass
      ? [{ label: 'Iniciar duelo', onPick: toDuel }]
      : [
          { label: 'Iniciar duelo', onPick: toDuel },
          { label: 'Agora não', onPick: () => swap('agoraNao') },
        ],
    agoraNao: menu,
    dVitoria: toOther(bacalhau ? 'won' : 'premio1'),
    dDerrota: toOther('lost'),
    dEmpate: toOther('draw'),
    // The prize card stands zoomed; taking it hides it and moves on to `premio`.
    // The prize stands zoomed; Continuar takes it and Jorge ends the class (user, 2026-12-08: no
    // 'another match?' question).
    premio1: [
      {
        label: 'Continuar',
        plain: true,
        onPick: () => {
          sfx.chime();
          onClaim();
          say('dispensa');
        },
      },
    ],
    premio: menu,
    won: menu,
    lost: menu,
    draw: menu,
    dispensa: [{ label: 'Continuar', plain: true, onPick: () => setLeaving('hall') }],
  };

  const speaker = whoSays(step) === 'duarte' ? RIVAL_NAME : 'Jorge';
  const fade = (me: Who) => ({
    animate: { opacity: shown === me ? 1 : 0 },
    transition: {
      delay: shown === me && first.current ? IN_DELAY_S : 0,
      duration: shown === me ? IN_S : OUT_S,
      ease: 'easeOut' as const,
    },
    onAnimationComplete: () => charDone(me),
  });

  return (
    <AcademyMenus>
    <div className="fixed inset-0 select-none overflow-clip bg-black">
      <img src={AULA} alt="" aria-hidden draggable={false} className="absolute inset-0 h-full w-full object-cover" style={{ objectPosition: AULA_POS }} />
      <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_55%,rgba(0,0,0,0.4)_100%)]" />

      <motion.img
        src={HOST}
        alt="Jorge, o professor"
        draggable={false}
        className="absolute left-1/2 z-10 aspect-square max-w-none"
        style={{ top: `${JORGE_TOP}dvh`, height: `${JORGE_H}dvh`, x: '-50%' }}
        initial={{ opacity: 0 }}
        {...fade('jorge')}
      />
      <motion.img
        src={RIVAL}
        alt={`${RIVAL_NAME}, o rival`}
        draggable={false}
        className="absolute left-1/2 z-10 aspect-square max-w-none"
        style={{ top: `${RIVAL_TOP}dvh`, height: `${RIVAL_H}dvh`, x: '-50%' }}
        initial={{ opacity: 0 }}
        {...fade('duarte')}
      />

      <div className="absolute inset-0 z-[25]" style={{ transform: `translateY(-${ROW_LIFT})` }}>
        <AnimatePresence mode="wait">
          {step === 'premio1' && ready && (
            <CounterRow key="give" ids={[AULA_PRIZE]} owner="blue" zoom={PRIZE_ZOOM} />
          )}
          {/* Once taken, the card leaves the screen while he explains it (user, 2026-12-08). */}
        </AnimatePresence>
      </div>

      {/* The lesson: the "Casas minadas" window above his box for his three lines. */}
      <AnimatePresence>
        {minesPhase !== null && (
          <motion.div
            key="mines"
            className="absolute inset-0 z-[28]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
          >
            <div aria-hidden className="absolute inset-0 bg-black/55" />
            <div role="dialog" aria-label="Casas minadas" className="absolute left-1/2 top-[max(3dvh,8px)] w-[min(92vw,50rem)] -translate-x-1/2">
              <motion.div initial={{ y: 10 }} animate={{ y: 0 }} transition={{ duration: 0.3, ease: 'easeOut' }}>
                <DialogueBox window speaker="Casas minadas">
                  <MinesRulesContent phase={minesPhase} redFirst />
                </DialogueBox>
              </motion.div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="absolute bottom-[max(2dvh,10px)] left-1/2 z-30 w-[min(92vw,50rem)] -translate-x-1/2">
        <DialogueBox still speakerIn={ready} speaker={speaker}>
          <AnimatePresence mode="wait">
            <motion.p
              key={lineKey}
              className="min-h-[2.75em] font-sans text-[clamp(0.9rem,3dvh,1.3rem)] font-medium leading-snug text-parchment-text"
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.3, ease: 'easeOut' }}
            >
              <TypedLine text={lines(name)[step]} ready={ready} onDone={() => setTyped(lineKey)} />
            </motion.p>
          </AnimatePresence>
          <Choices stack key={lineKey} options={answers[step]} live={typed === lineKey && ready && !busy && !leaving} />
        </DialogueBox>
      </div>

      {leaving && (
        <motion.div
          aria-hidden
          className="fixed inset-0 z-50 bg-black"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: LEAVE_S, ease: 'easeInOut' }}
          onAnimationComplete={leaving === 'duel' ? onDuel : onDismiss}
        />
      )}
    </div>
    </AcademyMenus>
  );
}
