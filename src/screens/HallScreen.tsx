import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AcademyMenus, Choices, DialogueBox, useReplay, type Choice } from '../components/Dialogue';
import { TypedLine } from '../components/TypedLine';
import { music } from '../lib/music';
import { useImagesReady } from '../lib/preload';

const BASE = import.meta.env.BASE_URL;
const HALL = `${BASE}locais/Hall.webp`;
const DORM = `${BASE}locais/Dormitorio.webp`;
const CATARINA = `${BASE}personagens/Catarina.webp`;
/** Catarina is framed at Inês's scale in her art (eyes-to-mouth ~60 px, legs cut by the canvas
    bottom at mid-thigh), so she gets Inês's academy height and place. */
const CAT_H = 90;
const CAT_TOP = 6;
/** Room fades in from black; the character 0.8 s after it, over 1 s (character entrances). */
const ROOM_IN_S = 1.5;
const IN_DELAY_S = 0.8;
const IN_S = 1;
/** Catarina leaves the dormitory: her fade-out. */
const OUT_S = 1;
const LEAVE_S = 1.5;
/** The dormitory's square picture on a wide screen: framed low so the bed shows above the text box. */
const DORM_POS = '50% 72%';

/**
 * After Jorge's class (user, 2026-12-08): the Hall, where Catarina (an older student) finds the
 * player, introduces the dormitories and explains that today's classes are over; then the player's
 * room (Dormitório), where she says goodnight and leaves; sleeping until the next day ends the demo.
 */
export type HallStep =
  // Hall (Catarina)
  | 'perdido'
  | 'apresenta'
  | 'amanha'
  // Dormitório
  | 'quarto'
  | 'sozinho'
  | 'fim';

type Room = 'hall' | 'dorm';
const roomOf = (s: HallStep): Room => (s === 'quarto' || s === 'sozinho' || s === 'fim' ? 'dorm' : 'hall');
/** Lines with no speaker: narration, in italics and without the talking voice. */
const NARRATION: Partial<Record<HallStep, true>> = { sozinho: true };

/** Proposed wording (not yet approved by the user). No line names a card. */
const lines = (name: string): Record<HallStep, string> => ({
  perdido: 'Olá! Pareces um bocadinho perdido… Primeiro dia na Academia?',
  apresenta: 'Eu sou a Catarina, do segundo ano. Não te preocupes, toda a gente se perde no primeiro dia! Esta escadaria leva aos dormitórios, e o teu quarto já está pronto.',
  amanha: 'As aulas de hoje acabaram, agora é descansar: amanhã há aulas novas, com outros professores. Anda, eu mostro-te o caminho!',
  quarto: `Pronto, é aqui! Este quarto é teu, ${name || 'caloiro'}. Dorme bem e até amanhã!`,
  sozinho: 'Finalmente, um pouco de sossego. A cama parece mesmo confortável.',
  fim: 'Obrigado por jogares esta demonstração!',
});

interface Props {
  name: string;
  /** "Voltar ao início" on the closing window: a new game from the very start. */
  onRestart: () => void;
  /** Dev only: open on this line. */
  start?: HallStep;
}

export function HallScreen({ name, onRestart, start = 'perdido' }: Props) {
  useEffect(() => music.armAutostart(), []);
  useEffect(() => music.useTrack('academia'), []);

  const [step, setStep] = useState<HallStep>(start);
  const { lineKey, typed, setTyped, say } = useReplay(step, setStep);
  const room = roomOf(step);
  const artReady = useImagesReady([HALL, DORM, CATARINA]);

  /** The room has faded in from black (once per room). */
  const [roomIn, setRoomIn] = useState(false);
  /** Catarina is on screen (fully faded in). */
  const [catIn, setCatIn] = useState(false);
  const [catShown, setCatShown] = useState(start !== 'sozinho' && start !== 'fim');
  /** Fading to black: to the dormitory, or to the closing window after sleeping. */
  const [leaving, setLeaving] = useState<'dorm' | 'sleep' | null>(null);
  const [ended, setEnded] = useState(start === 'fim');

  const narration = !!NARRATION[step];
  const speakerOn = step === 'sozinho' || (catIn && catShown);
  const ready = artReady && roomIn && (narration || (catIn && catShown));

  const go = (s: HallStep) => () => say(s);
  const next = (s: HallStep): Choice[] => [{ label: 'Continuar', plain: true, onPick: go(s) }];
  const answers: Record<HallStep, Choice[]> = {
    perdido: [
      { label: 'Um bocadinho', onPick: go('apresenta') },
      { label: 'Primeiro dia!', onPick: go('apresenta') },
    ],
    apresenta: next('amanha'),
    amanha: [{ label: 'Continuar', plain: true, onPick: () => setLeaving('dorm') }],
    // It's the player's room: she fades out, then the room is theirs.
    quarto: [
      {
        label: 'Continuar',
        plain: true,
        onPick: () => {
          setCatShown(false);
          setCatIn(false);
        },
      },
    ],
    sozinho: [
      {
        label: 'Dormir até amanhã',
        onPick: () => {
          music.end(LEAVE_S + 1);
          setLeaving('sleep');
        },
      },
    ],
    fim: [{ label: 'Recomeçar', onPick: onRestart }],
  };

  const afterBlack = () => {
    if (leaving === 'dorm') {
      setRoomIn(false);
      setCatIn(false);
      setCatShown(true);
      say('quarto');
    } else if (leaving === 'sleep') {
      setRoomIn(false);
      setEnded(true);
      say('fim');
    }
    setLeaving(null);
  };

  return (
    <AcademyMenus>
      <div className="fixed inset-0 select-none overflow-clip bg-black">
        {!ended && (
          <motion.div
            key={room}
            className="absolute inset-0"
            initial={{ opacity: 0 }}
            animate={{ opacity: artReady ? 1 : 0 }}
            transition={{ duration: ROOM_IN_S, ease: 'easeOut' }}
            onAnimationComplete={() => artReady && setRoomIn(true)}
          >
            <img src={room === 'hall' ? HALL : DORM} alt="" aria-hidden draggable={false} className="absolute inset-0 h-full w-full object-cover" style={{ objectPosition: room === 'hall' ? '50% 50%' : DORM_POS }} />
            <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_55%,rgba(0,0,0,0.4)_100%)]" />

            <motion.img
              key={`cat-${room}`}
              src={CATARINA}
              alt="Catarina"
              draggable={false}
              className="absolute left-1/2 z-10 aspect-square max-w-none"
              style={{ top: `${CAT_TOP}dvh`, height: `${CAT_H}dvh`, x: '-50%' }}
              initial={{ opacity: 0 }}
              animate={{ opacity: roomIn && catShown ? 1 : 0 }}
              transition={roomIn && catShown ? { delay: IN_DELAY_S, duration: IN_S, ease: 'easeOut' } : { duration: OUT_S, ease: 'easeOut' }}
              onAnimationComplete={() => {
                if (roomIn && catShown) setCatIn(true);
                else if (roomIn && !catShown && step === 'quarto') say('sozinho');
              }}
            />

            <div className="absolute bottom-[max(2dvh,10px)] left-1/2 z-30 w-[min(92vw,50rem)] -translate-x-1/2">
              <DialogueBox still speakerIn={speakerOn} speaker={narration ? '' : 'Catarina'}>
                <AnimatePresence mode="wait">
                  <motion.p
                    key={lineKey}
                    className={`min-h-[2.75em] font-sans text-[clamp(0.9rem,3dvh,1.3rem)] font-medium leading-snug text-parchment-text ${narration ? 'italic' : ''}`}
                    initial={{ opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.3, ease: 'easeOut' }}
                  >
                    <TypedLine text={lines(name)[step]} ready={ready} silent={narration} onDone={() => setTyped(lineKey)} />
                  </motion.p>
                </AnimatePresence>
                <Choices stack key={lineKey} options={answers[step]} live={typed === lineKey && ready && !leaving} />
              </DialogueBox>
            </div>
          </motion.div>
        )}

        {/* The end of the demo: a small window on black. */}
        {ended && (
          <motion.div
            className="absolute left-1/2 top-1/2 z-30 w-[min(92vw,34rem)] -translate-x-1/2 -translate-y-1/2"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.6, duration: 1.2, ease: 'easeOut' }}
            onAnimationComplete={() => setRoomIn(true)}
          >
            <DialogueBox window center speaker="Fim da demonstração">
              <p className="font-sans text-[clamp(0.9rem,3dvh,1.2rem)] font-medium leading-snug text-parchment-text">
                <TypedLine text={lines(name).fim} ready={roomIn} silent onDone={() => setTyped(lineKey)} />
              </p>
              <div className="mt-4">
                <Choices key={lineKey} options={answers.fim} live={typed === lineKey} />
              </div>
            </DialogueBox>
          </motion.div>
        )}

        {leaving && (
          <motion.div
            aria-hidden
            className="fixed inset-0 z-50 bg-black"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: LEAVE_S, ease: 'easeInOut' }}
            onAnimationComplete={afterBlack}
          />
        )}
      </div>
    </AcademyMenus>
  );
}
