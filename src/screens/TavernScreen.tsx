import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Backpack, type BackpackItem } from '../components/Backpack';
import { BoosterPackOpener, PACK_ASPECT, type EmbeddedPack } from '../components/BoosterPackOpener';
import { Card } from '../components/Card';
import { RULES_LINES, RulesContent } from '../components/RulesContent';
import { TypedLine } from '../components/TypedLine';
import { Choices, DialogueBox, type Choice } from '../components/Dialogue';
import { cardName, getCard } from '../lib/cards';
import { music } from '../lib/music';
import { BRAGANCA_PRIZE } from '../lib/packs';
import { sfx } from '../lib/sound';
import { useImagesReady } from '../lib/preload';

const BASE = import.meta.env.BASE_URL;
const WALL = `${BASE}tavern/bar-parede.webp`;
const HOST = `${BASE}tavern/ines.webp`;
const COUNTER = `${BASE}tavern/bar-balcao.webp`;
/** The room's art (both taverns), decoded before the fade from black starts. */
export const ROOM_ART = [WALL, COUNTER];

/** Height of the counter's top edge on screen (% of the viewport height). */
export const COUNTER_Y = 68;
/** Where COUNTER_Y falls in bar-balcao.webp (square image, 2026-12-02 19:01 zoomed-out export):
    the top surface runs from its back edge at 36% to its front edge at 44%; cards stand inside
    it. The art ends at 81% (transparent below), still under the screen's bottom edge. */
const COUNTER_TOP_IN_ART = 0.4;
/** Host scale used by the counter and by António (BragaTavernScreen): head at 5% of the screen,
    waist (70%) just under the counter edge, for art whose waist sits at ~67% of the image. */
export const HOST_H = 97; // dvh: (70 - 5) / 0.67
export const HOST_TOP = 5 - 0.01 * HOST_H;
/** Inês (2026-12-02 evening export, tray of three beers): scarf at the image top, chin at ~31%,
    face centred at ~56% across. Drawn so her head keeps the size and place of the earlier bust
    (head at 5%, face just left of centre, INES_X); the tray sits just above the counter edge. */
/** The room, Inês and the (empty) text box fade in from black together; then her name drops in and her
    line plays (user, 2026-12-03: in taverns the host never fades in on her/his own). */
const INES_H = 74; // was 85 (user, 2026-12-03: characters a bit smaller, head stays put)
const INES_TOP = 5 - 0.01 * INES_H;
const INES_X = -61; // % of her width
/** The counter is drawn at the host scale (square art, so the same height). Its jug/grapes side
    (art x 0-COUNTER_SL) and candle side (x 1024-COUNTER_SR .. 1024) keep their size; the plain
    wood between them stretches sideways to reach the screen edges. */
const COUNTER_H = HOST_H;
const COUNTER_SL = 260;
const COUNTER_SR = 140;
const COUNTER_L = (COUNTER_SL / 1024) * COUNTER_H;
const COUNTER_R = (COUNTER_SR / 1024) * COUNTER_H;
const COUNTER_IMG = `url(${COUNTER}) 0 ${COUNTER_SR} 0 ${COUNTER_SL} fill / 0 ${COUNTER_R}dvh 0 ${COUNTER_L}dvh stretch`;
/** The wall is zoomed in slightly (5% of it cropped off). */
const WALL_CROP = 5;
/** The counter is 5% wider than the screen, so its ends (jug, candle) are trimmed a little. */
const COUNTER_CROP = 5;
/** The pack standing on the counter, and the cards standing on it. */
const PACK_SIZE = 'min(24dvh, 22vw, 240px)';
/** Share of the pack above the counter edge (the rest overlaps its front). */
const PACK_ABOVE = 0.92;
/** Pause between Inês's "Espera..." line starting and the pack arriving. */
const PACK_DELAY_MS = 500;
/** How much bigger the won Careto stands on the counter after it is taken. */
export const PRIZE_ZOOM = 2;
export const ROW_CARD = 'min(12.5dvh, 10vw, 9rem)';

/** Inês's question once the rules window is closed (same answers as the step it was opened from). */
const AFTER_RULES = 'Agora já te sentes pronto para o duelo?';

/** Where the Bragança visit is. */
export type TavernStep =
  | 'welcome'
  | 'greet'
  | 'challenge'
  | 'won'
  | 'claimed'
  | 'lost'
  | 'draw'
  | 'againWon'
  | 'againLost'
  | 'againDraw'
  // "Explorar Portugal" the first time: Inês says goodbye, hands over the entry document, and a
  // narrator line confirms it is in the backpack (user script, 2026-12-01).
  | 'farewell'
  | 'pass'
  | 'gotPass'
  // Back from the map.
  | 'returned'
  // The entry document shown to Inês from the backpack.
  | 'showPass';

/** Slow fade to black before the map opens (seconds). */
const LEAVE_FADE_S = 1.5;

/** The entry document Inês hands over before the player leaves Bragança. */
const PASS_IMG = `${BASE}personagens/Objeto-passe.webp`;
/** Steps with no speaker: the line is narration, in italics and without the talking voice. */
const NARRATION: Partial<Record<TavernStep, true>> = { gotPass: true };

interface Props {
  step: TavernStep;
  /** The starter pack's 5 cards (the player's deck once opened). */
  starter: string[];
  /** Inês's hand: four 1★ cards and the Careto de Podence. */
  ines: string[];
  /** Every card of the starter pack has been turned: equip them. */
  onPackDone: () => void;
  /** "Jogar" on the welcome line: Inês hands over the starter pack. */
  onPlay: () => void;
  onChallenge: () => void;
  /** The Careto was taken from Inês's hand. */
  onClaim: () => void;
  /** "Novo duelo": a rematch against Inês (the hand is chosen inside the duel, before the deal). */
  onContinue: () => void;
  /** "Explorar Portugal". */
  onExplore: () => void;
  /** What the player carries. Once it holds the entry document, "Abrir mochila" is offered and
      "Explorar Portugal" goes straight to the map (with a fade to black). */
  items: BackpackItem[];
  /** Move the visit on to another step (the farewell lines). */
  onStep: (step: TavernStep) => void;
  /** "Continuar" on the last farewell line: off to the map. */
  onLeave: () => void;
}

/**
 * Bragança tavern, the first stop. Three picture layers (wall, Inês, counter in front of her
 * waist) and, above them, the dialogue box and what lies on the counter: the starter pack, the
 * player's new cards, or Inês's hand when the Careto is won.
 */
export function TavernScreen({ step, starter, ines, onPackDone, onPlay, onChallenge, onClaim, onContinue, onExplore, items, onStep, onLeave }: Props) {
  const [bagOpen, setBagOpen] = useState(false);
  /** Leaving for the map: the room fades slowly to black, then this runs. */
  const [leaving, setLeaving] = useState<(() => void) | null>(null);
  const [faded, setFaded] = useState(false);
  // The fade from black starts once the room and Inês are decoded (decoding mid-fade hitches).
  const artReady = useImagesReady([...ROOM_ART, HOST]);
  /** Inês has fully faded in: her name drops in and she speaks. */
  const [hostReady, setHostReady] = useState(false);
  // Taverns: the host is part of the room and comes in with it from black, never fading in on her/his
  // own (user, 2026-12-03); the name and line start once the room is in.
  useEffect(() => {
    if (faded) setHostReady(true);
  }, [faded]);
  const dialogRef = useRef<HTMLDivElement>(null);
  /** "Explica-me as regras": the rules window is open and Inês speaks line 0 or 1 of RULES_LINES.
      "Continuar" goes to line 1 (the example card is captured); "Percebi!" closes it. */
  const [rulesLine, setRulesLine] = useState<number | null>(null);
  /** The rules were explained: Inês asks AFTER_RULES instead of the step's own line. */
  const [afterRules, setAfterRules] = useState(false);
  useEffect(() => {
    setRulesLine(null);
    setAfterRules(false);
  }, [step]);
  /** Bumped by every pick that leads to a line, so a pick replays its line even when it is the one
      already showing (user, 2026-12-02: e.g. the rules twice, or Mostrar twice). */
  const [turn, setTurn] = useState(0);
  const bump = () => setTurn((t) => t + 1);
  const lineKey = `${rulesLine !== null ? `rules${rulesLine}` : afterRules ? `${step}-ready` : step}#${turn}`;
  /** The line (step, rules line or AFTER_RULES) that has finished typing: its answers may show. */
  const [typedKey, setTypedKey] = useState<string | null>(null);

  // The pack slides onto the counter half a second after Inês starts her line, so the line reads
  // first (user, 2026-12-01). With reduced motion it is simply there, no delay or slide.
  const calm = typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const [packIn, setPackIn] = useState(false);
  useEffect(() => {
    if (step !== 'greet' || !hostReady) return;
    if (calm) {
      setPackIn(true);
      return;
    }
    const id = window.setTimeout(() => setPackIn(true), PACK_DELAY_MS);
    return () => window.clearTimeout(id);
  }, [step, hostReady, calm]);

  // Outside duels the song is always Taberna. It starts here (on the first touch where the browser
  // needs one); the duel's song is fetched meanwhile so the duel starts without a wait.
  useEffect(() => {
    music.useTrack('taberna');
    music.prefetch('palmas');
    return music.armAutostart();
  }, []);

  const embedded = useMemo<EmbeddedPack>(
    () => ({
      packStyle: {
        width: PACK_SIZE,
        left: `calc(50% - ${PACK_SIZE} / 2)`,
        // The pack is taller than wide (PACK_ASPECT): PACK_ABOVE of its height stands above the edge.
        top: `calc(${COUNTER_Y}dvh - ${PACK_SIZE} / ${PACK_ASPECT} * ${PACK_ABOVE})`,
      },
      // Cards are turned in the room above the dialogue box.
      area: () => ({ top: 16, bottom: (dialogRef.current?.getBoundingClientRect().top ?? window.innerHeight * 0.66) - 12 }),
    }),
    [],
  );

  // No instruction subtexts here (user, 2026-12-01): Inês's lines carry the story only.
  const line: Record<TavernStep, string> = {
    welcome: 'Bem-vindo a Bragança! Queres jogar um duelo de cartas?',
    greet: 'Espera, não tens nenhuma carta! Toma, abre este pacote de cartas. Basta deslizar para rasgar o topo.',
    challenge: 'Tiveste sorte no baralho! Pronto para jogar?',
    won: 'Ganhaste! Promessa é promessa, podes ficar com o meu Careto de Podence!',
    claimed: 'Conheces os caretos? São típicos desta região. Queres jogar novamente? És sempre bem-vindo aqui!',
    lost: 'Desta vez ganhei eu! Queres a desforra? O Careto continua à tua espera.',
    draw: 'Empate! Ninguém leva nada. Jogamos outra vez?',
    // After a rematch (the Careto is already yours).
    againWon: 'Bem jogado! Queres jogar outra vez?',
    againLost: 'Desta vez ganhei eu! Queres a desforra?',
    againDraw: 'Empate! Jogamos outra vez?',
    farewell: 'Ficaste com vontade de ganhar cartas de outras regiões? Boa sorte! És sempre bem-vindo aqui.',
    pass: 'Ah! Antes que me esqueça, leva este documento para que o guarda te deixe passar.',
    gotPass: 'Guardaste o documento de entrada na mochila.',
    returned: 'Voltaste! Queres jogar mais um duelo?',
    showPass: 'Esse documento vai permitir que o guarda nos portões de Braga te dê acesso à cidade.',
  };

  // What the player can answer at each step (picked like a dialogue choice).
  const rules: Choice = {
    label: 'Explica-me as regras',
    onPick: () => {
      bump();
      setRulesLine(0);
    },
  };
  const challenge: Choice[] = [{ label: 'Iniciar duelo', onPick: onChallenge }, rules];
  const hasPass = items.length > 0;
  const again: Choice[] = [
    { label: 'Novo duelo', onPick: onContinue },
    // With the entry document in the backpack it can be shown to Inês (user, 2026-12-01).
    ...(hasPass ? [{ label: 'Abrir mochila', onPick: () => setBagOpen(true) }] : []),
    { label: 'Explorar Portugal', onPick: () => (hasPass ? setLeaving(() => onExplore) : onExplore()) },
  ];
  const go = (next: TavernStep): Choice[] => [
    {
      label: 'Continuar',
      plain: true,
      onPick: () => {
        bump();
        onStep(next);
      },
    },
  ];
  const choices: Partial<Record<TavernStep, Choice[]>> = {
    welcome: [{ label: 'Jogar', onPick: onPlay }, rules],
    challenge,
    lost: challenge,
    draw: challenge,
    claimed: again,
    againWon: again,
    againLost: again,
    againDraw: again,
    farewell: go('pass'),
    pass: go('gotPass'),
    gotPass: [{ label: 'Continuar', plain: true, onPick: () => setLeaving(() => onLeave) }],
    returned: again,
    showPass: again,
  };
  const narration = rulesLine === null && !afterRules && !!NARRATION[step];
  const options = choices[step];
  const rulesOptions: Choice[] =
    rulesLine === 0
      ? [
          {
            label: 'Continuar',
            plain: true,
            onPick: () => {
              bump();
              setRulesLine(1);
            },
          },
        ]
      : [
          {
            label: 'Percebi!',
            onPick: () => {
              bump();
              setRulesLine(null);
              setAfterRules(true);
            },
          },
        ];
  const spoken = rulesLine !== null ? RULES_LINES[rulesLine] : afterRules ? AFTER_RULES : line[step];

  return (
    // overflow-clip, not hidden: the counter art runs below the screen, and a hidden-overflow box
    // can still be scrolled by the browser (focus, scroll-into-view), which shifted the whole scene.
    <div className="fixed inset-0 select-none overflow-clip bg-[#0a1d15]">
      {/* Layer 0: the tavern wall. */}
      <img
        src={WALL}
        alt=""
        draggable={false}
        className="absolute z-0 max-w-none object-cover"
        style={{ left: `${-WALL_CROP / 2}%`, top: `${-WALL_CROP / 2}%`, width: `${100 + WALL_CROP}%`, height: `${100 + WALL_CROP}%`, objectPosition: 'center 30%' }}
      />
      <div aria-hidden className="pointer-events-none absolute inset-0 z-0 bg-[radial-gradient(ellipse_at_center,transparent_45%,rgba(0,0,0,0.55)_100%)]" />

      {/* Layer 1: Inês behind the counter. She fades in 0.8 s after the room is up; her name and
          line follow once she is in (user, 2026-12-03). */}
      <motion.img
        src={HOST}
        alt="Inês, a dona da taberna"
        draggable={false}
        className="absolute left-1/2 z-10 aspect-square max-w-none"
        style={{ top: `${INES_TOP}dvh`, height: `${INES_H}dvh`, x: `${INES_X}%` }}
        initial={false}
      />

      {/* Layer 2: the counter, full width, its top edge at COUNTER_Y and its body running off
          the bottom of the screen, in front of Inês's waist. A 3-slice border image: the props
          keep their scale, the middle stretches. */}
      <div
        aria-hidden
        className="pointer-events-none absolute z-20 box-border"
        style={{
          left: `${-COUNTER_CROP / 2}vw`,
          width: `${100 + COUNTER_CROP}vw`,
          top: `${COUNTER_Y - COUNTER_TOP_IN_ART * COUNTER_H}dvh`,
          height: `${COUNTER_H}dvh`,
          borderStyle: 'solid',
          borderWidth: `0 ${COUNTER_R}dvh 0 ${COUNTER_L}dvh`,
          borderImage: COUNTER_IMG,
        }}
      />

      {/* Layer 3: what's on the counter, and the dialogue. */}
      <div className="absolute inset-0 z-30">
        {step === 'greet' && packIn && (
          <motion.div
            className="absolute inset-0"
            initial={calm ? { opacity: 1 } : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: calm ? 0 : 0.6, ease: 'easeOut' }}
          >
            <BoosterPackOpener cards={starter} starter doneLabel="" embedded={embedded} autoDoneMs={1400} onDone={onPackDone} />
          </motion.div>
        )}

        <AnimatePresence mode="wait">
          {(step === 'challenge' || step === 'lost' || step === 'draw') && (
            <CounterRow key="mine" ids={starter} owner="blue" />
          )}
          {step === 'won' && <CounterRow key="hers" ids={ines} owner="red" pick={BRAGANCA_PRIZE} onPick={onClaim} />}
          {/* The won card stays zoomed in on the counter once taken (user, 2026-12-01). */}
          {step === 'claimed' && <CounterRow key="prize" ids={[BRAGANCA_PRIZE]} owner="blue" zoom={PRIZE_ZOOM} />}
          {/* The entry document, shown on its own above the counter like a revealed card. */}
          {step === 'gotPass' && (
            <motion.img
              key="pass"
              src={PASS_IMG}
              alt="Documento de entrada"
              draggable={false}
              className="absolute left-1/2 aspect-square max-w-none -translate-x-1/2 drop-shadow-[0_6px_10px_rgba(0,0,0,0.65)]"
              style={{ width: `calc(${ROW_CARD} * ${PRIZE_ZOOM} * 1.1)`, top: `calc(${COUNTER_Y + 1}dvh - ${ROW_CARD} * ${PRIZE_ZOOM} * 1.1)` }}
              initial={calm ? { opacity: 1 } : { opacity: 0, scale: 0.6, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, y: 8 }}
              transition={{ duration: calm ? 0 : 0.45, ease: 'easeOut' }}
              onAnimationStart={() => sfx.deal()}
            />
          )}
        </AnimatePresence>

        {/* "Explica-me as regras": the room dims (Inês's box stays bright) and the rules window
            sits centred above her box. */}
        <AnimatePresence>
          {rulesLine !== null && (
            <motion.div
              key="rules"
              className="absolute inset-0"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.25 }}
            >
              <div aria-hidden className="absolute inset-0 bg-black/55" />
              <div role="dialog" aria-label="Regras" className="absolute left-1/2 top-[max(3dvh,8px)] w-[min(92vw,50rem)] -translate-x-1/2">
                <motion.div initial={{ y: 10 }} animate={{ y: 0 }} transition={{ duration: 0.3, ease: 'easeOut' }}>
                  <DialogueBox window speaker="Regras">
                    <RulesContent captured={rulesLine === 1} />
                  </DialogueBox>
                </motion.div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <div
          ref={dialogRef}
          className="absolute bottom-[max(2dvh,10px)] left-1/2 w-[min(92vw,50rem)] -translate-x-1/2"
        >
          <DialogueBox still speakerIn={hostReady} speaker={narration ? '' : 'Inês'}>
            <AnimatePresence mode="wait">
              <motion.p
                key={lineKey}
                // Always at least two lines tall, and the answer row always laid out (below), so
                // the box keeps one size from line to line, rules included (user, 2026-12-01).
                className={`min-h-[2.75em] font-sans text-[clamp(0.9rem,3dvh,1.3rem)] font-medium leading-snug text-parchment-text ${narration ? 'italic' : ''}`}
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.3, ease: 'easeOut' }}
              >
                <TypedLine text={spoken} ready={hostReady} silent={narration} onDone={() => setTypedKey(lineKey)} />
              </motion.p>
            </AnimatePresence>
            {/* Answers wait until Inês has finished speaking (user, 2026-12-01). Their row is laid
                out from the start, invisible, so the box doesn't grow when they appear. In the rules:
                "Continuar" after her first line, "Percebi!" after her second. */}
            {rulesLine !== null ? (
              <Choices stack key={lineKey} options={rulesOptions} live={typedKey === lineKey} />
            ) : options && !bagOpen ? (
              <Choices stack key={lineKey} options={options} live={typedKey === lineKey && !leaving} />
            ) : (
              null
            )}
          </DialogueBox>
        </div>
      </div>

      {/* "Abrir mochila": the room dims and the backpack sits above Inês's box. Showing her the
          entry document gets her `showPass` line. */}
      <AnimatePresence>
        {bagOpen && (
          <motion.div
            key="bag"
            className="absolute inset-0 z-40"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
          >
            <div aria-hidden className="absolute inset-0 bg-black/55" onClick={() => setBagOpen(false)} />
            <div className="absolute left-1/2 top-[max(6dvh,8px)] w-[min(92vw,26rem)] -translate-x-1/2">
              <motion.div initial={{ y: 10 }} animate={{ y: 0 }} transition={{ duration: 0.3, ease: 'easeOut' }}>
                <Backpack
                  items={items}
                  action="Mostrar"
                  onAction={() => {
                    setBagOpen(false);
                    bump();
                    onStep('showPass');
                  }}
                  onClose={() => setBagOpen(false)}
                />
              </motion.div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Off to the map: slow fade to black first (user, 2026-12-01). */}
      {leaving && (
        <motion.div
          aria-hidden
          className="fixed inset-0 z-50 bg-black"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: LEAVE_FADE_S, ease: 'easeInOut' }}
          onAnimationComplete={() => leaving()}
        />
      )}

      {/* Opening fade from black; the pack appears on the counter once it's done. */}
      {!faded && (
        <motion.div
          aria-hidden
          className="pointer-events-none fixed inset-0 z-50 bg-black"
          initial={{ opacity: 1 }}
          animate={{ opacity: artReady ? 0 : 1 }}
          transition={{ duration: 1, ease: 'easeOut' }}
          onAnimationComplete={() => artReady && setFaded(true)}
        />
      )}
    </div>
  );
}


/**
 * The bare tavern room, with no host: the wall, its vignette and the counter, laid out exactly as in
 * Bragança. Braga's main tavern reuses it until its own host is drawn (user, 2026-12-02). `children`
 * go between the wall and the counter (where a host stands).
 */
export function TavernRoom({ children }: { children?: ReactNode }) {
  return (
    <>
      <img
        src={WALL}
        alt=""
        draggable={false}
        className="absolute z-0 max-w-none object-cover"
        style={{ left: `${-WALL_CROP / 2}%`, top: `${-WALL_CROP / 2}%`, width: `${100 + WALL_CROP}%`, height: `${100 + WALL_CROP}%`, objectPosition: 'center 30%' }}
      />
      <div aria-hidden className="pointer-events-none absolute inset-0 z-0 bg-[radial-gradient(ellipse_at_center,transparent_45%,rgba(0,0,0,0.55)_100%)]" />
      {children}
      <div
        aria-hidden
        className="pointer-events-none absolute z-20 box-border"
        style={{
          left: `${-COUNTER_CROP / 2}vw`,
          width: `${100 + COUNTER_CROP}vw`,
          top: `${COUNTER_Y - COUNTER_TOP_IN_ART * COUNTER_H}dvh`,
          height: `${COUNTER_H}dvh`,
          borderStyle: 'solid',
          borderWidth: `0 ${COUNTER_R}dvh 0 ${COUNTER_L}dvh`,
          borderImage: COUNTER_IMG,
        }}
      />
    </>
  );
}

/**
 * Cards standing on the counter in a row, in front of Inês. With `pick`, only that card can be
 * taken (the others are dimmed): tapping it calls `onPick`. `zoom` shows the cards larger, growing
 * in from row size.
 */
export function CounterRow({
  ids,
  owner,
  pick,
  onPick,
  zoom = 1,
}: {
  ids: string[];
  owner: 'blue' | 'red';
  pick?: string;
  onPick?: () => void;
  zoom?: number;
}) {
  const size = `calc(${ROW_CARD} * ${zoom})`;
  const rowStyle = {
    // A zoomed card stands with its foot just past the counter edge, so its name plate stays clear
    // of the dialogue box on short phones (cards are 9:10).
    top: zoom > 1 ? `calc(${COUNTER_Y + 1}dvh - ${size} * 10 / 9)` : `calc(${COUNTER_Y}dvh - ${size} * 0.98)`,
    gap: `calc(${ROW_CARD} * 0.1)`,
    transformOrigin: '50% 100%',
  };
  return (
    <motion.div
      className="absolute left-1/2 flex -translate-x-1/2"
      style={rowStyle}
      initial={zoom > 1 ? { opacity: 0.6, scale: 1 / zoom } : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 8 }}
      transition={{ duration: zoom > 1 ? 0.45 : 0.35, ease: 'easeOut' }}
    >
      {ids.map((id, i) => {
        const card = getCard(id);
        const takeable = !!pick && id === pick;
        const dimmed = !!pick && !takeable;
        const face = <Card card={card} owner={owner} active={takeable} />;
        return (
          <motion.div
            key={id + i}
            className="drop-shadow-[0_4px_6px_rgba(0,0,0,0.6)]"
            // Cards that can't be taken are darkened (not faded: Inês would show through them).
            style={{ width: size, filter: dimmed ? 'brightness(0.45) saturate(0.6)' : undefined }}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.08 * i, duration: 0.3, ease: 'easeOut' }}
          >
            {takeable ? (
              <motion.button
                type="button"
                aria-label={`Guardar ${cardName(card)}`}
                className="block w-full"
                whileHover={{ y: -6 }}
                onMouseEnter={() => sfx.hover()}
                onClick={() => {
                  sfx.deal();
                  window.setTimeout(() => sfx.chime(), 160);
                  onPick?.();
                }}
              >
                {face}
              </motion.button>
            ) : (
              face
            )}
          </motion.div>
        );
      })}
    </motion.div>
  );
}
