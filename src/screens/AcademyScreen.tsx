import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { BoosterPackOpener, type EmbeddedPack } from '../components/BoosterPackOpener';
import { AcademyMenus, Choices, DialogueBox, useReplay, type Choice } from '../components/Dialogue';
import { NameBoard } from '../components/NameBoard';
import { RULES_LINES, RulesContent } from '../components/RulesContent';
import { BRAGANCA_PRIZE } from '../lib/packs';
import { CounterRow, PRIZE_ZOOM } from './TavernScreen';
import { TypedLine } from '../components/TypedLine';
import { PlateButton } from '../components/Buttons';
import { music } from '../lib/music';
import { sfx } from '../lib/sound';
import { preloadImages, useImagesReady } from '../lib/preload';

const BASE = import.meta.env.BASE_URL;
const ATRIO = `${BASE}locais/Atrio.webp`;
const DOOR_FRAME = `${BASE}locais/portas/frame.webp`;
const LEAF_L = `${BASE}locais/portas/leaf-l.webp`;
const LEAF_R = `${BASE}locais/portas/leaf-r.webp`;
/** The access card (Objeto-cartao, 1016x639) held up in front of the shut door. */
const CARD = `${BASE}locais/Objeto-cartao.webp`;
const INES = `${BASE}personagens/Ines-professora.webp`;

/*
 * Entrance (approved on art-preview/portas.html, 2026-12-07). The door art (Objeto-portas, 1024 px
 * square) is cut into a frame with a transparent doorway (x 124-898, y 80-892) and two leaves split
 * at x 512. It is drawn DOOR_ART_H tall with the doorway's centre at mid-screen; its outer 40 px of
 * wall stretch to the screen edges. The leaves slide behind the jambs, then the view zooms through
 * the doorway into the Átrio.
 */
/** Door art height, in dvh (user: 140). */
const DOOR_ART_H = 140;
/** Átrio's final framing: vertical position of the square art on a wide screen (user: +11 = 61%). */
const ROOM_Y = 0.61;
/** The Átrio while seen through the door: size and brightness (the first version's look, user). */
const ROOM_START = 0.86;
const DIM_REST = 0.72;
const DIM_OPEN = 0.85;
/** Eye level (art y) of the Átrio (carpet lines meet) and of the door art (floor lines, estimated). */
const ROOM_HORIZON = 563;
const DOOR_HORIZON = 700;
/** Timings, ms: fade from black, closed door, slow slide (user: "slow opening doors"), zoom. */
const FADE_IN = 1500;
const HOLD = 700;
const SLIDE = 2200;
const ZOOM = 1800;
/** Latch clicks lead the slide by this much (part of the door sound). */
const LATCH = 160;
/*
 * Access card (approved on art-preview/cartao.html, user 2026-12-08): after the hold the card rises in
 * front of the shut door and "Usar cartão" appears under it. The click (also the gesture the browser
 * needs before it plays sound, so no "Toca para entrar" hint any more) presses the card forward, it
 * hops and scoots off to the right ("Saltinho"), the reader beeps ("A Duplo") as it ends (user: the
 * beep was too soon), then the doors open.
 */
/** Card width on screen, its centre (top %), and the gap to the button below it. */
const CARD_W = 'min(44vw, 56dvh)';
const CARD_Y = 46;
const CARD_GAP = 'clamp(18px, 4dvh, 34px)';
/** ms: card rise, then the button; after the click: hop out (beep at its end), doors (the beep's two
    notes last ~190 ms). */
const CARD_RISE = 600;
const ASK_AFTER = 500;
const HOP_AT = 200;
const HOP = 700;
const OPEN_AT = HOP_AT + HOP + 250;
/** Átrio: the text box fades in, then Inês (seconds). */
const BOX_IN_S = 0.5;
const INES_IN_S = 0.4;
/** The name field's limit. */
export const NAME_MAX = 14;

/**
 * Inês's lines. The greeting up to the name is the user's script (approved 2026-12-07); from
 * `welcome` on it is the old tavern opening, reused (user, 2026-12-07): the duel question, the
 * starter pack, the challenge, the rules window, and her short lines after a duel.
 */
export type AcademyLine =
  | 'chegada'
  | 'apresenta'
  | 'nome'
  | 'welcome'
  | 'greet'
  | 'challenge'
  // First win: she offers the Careto (never mentioned before: a teacher doesn't boast; user,
  // 2026-12-07); taking it gets her one-sentence explanation.
  | 'prize'
  | 'claimed'
  // The class bell rings and Inês sends the player to the first class (user, 2026-12-08).
  | 'sino'
  | 'won'
  | 'lost'
  | 'draw'
  // After the Careto: Inês fades out, the rival fades in and mocks the player. NO duel here (user,
  // 2026-12-08): he only mocks, then leaves and the Átrio's doors open onto the Aula, where
  // professor Jorge picks the player to duel him on the mined board (AulaScreen).
  | 'rival'
  | 'rivalSai';
const LINES: Record<Exclude<AcademyLine, 'welcome'>, string> = {
  chegada: 'Ah, estava a ver que não vinhas! Bem-vindo à Academia Lusitana.',
  apresenta: 'Sou a Inês, professora de História. Aqui ensinamos o passado de Portugal com cartas. Cada carta guarda uma figura, um lugar ou uma lenda.',
  nome: 'Antes de mais, lembra-me o teu nome. Como te chamas?',
  greet: 'Espera, não tens nenhuma carta! Toma, abre este pacote de cartas. Basta deslizar para rasgar o topo.',
  challenge: 'Tiveste sorte no baralho! Pronto para jogar?',
  prize: 'Muito bem, ganhaste! Como prémio, podes ficar com o meu Careto de Podence.',
  claimed: 'Os caretos são os mascarados de Podence, em Trás-os-Montes, que saem à rua no Entrudo com fatos de franjas coloridas e chocalhos à cintura.',
  sino: 'Olha, parece que está na hora da tua primeira aula com o professor Jorge. Vai lá!',
  won: 'Bem jogado! Queres jogar outra vez?',
  lost: 'Desta vez ganhei eu! Queres a desforra?',
  draw: 'Empate! Jogamos outra vez?',
  rival: 'Onde pensas que vais? Tu és o caloiro, não é? Olha que venceres a professora Inês não conta. Ela deixa ganhar toda a gente.',
  rivalSai: 'Na aula do professor Jorge é que se vê quem sabe jogar. Até já, caloiro.',
};
/** The rival's name tab (placeholder: the user has not named him). */
export const RIVAL_NAME = 'Duarte';
export const RIVAL = `${BASE}personagens/Rival.webp`;
/** Inês: art height and top (dvh). Her head top is at 8.1% of her art. */
const INES_H = 90;
const INES_TOP = 6;
/** The rival is drawn ~1.45x larger in his art than Inês in hers (eyes-to-mouth 86 vs 60 px,
    shoulders 500 vs 295), so he is scaled to RIVAL_SCALE of her height: a student a little shorter
    than his teacher (user, 2026-12-08: "resize rival in comparison to Inês"). His head top (0.7% of
    his art) sits RIVAL_HEAD_DROP below hers; his art's cut-off bottom stays behind the text box. */
const RIVAL_SCALE = 0.7;
export const RIVAL_H = INES_H * RIVAL_SCALE;
/** Also keeps his art's bottom edge (~79dvh) well behind the text box (top ~75dvh at 720p). */
const RIVAL_HEAD_DROP = 3.5;
export const RIVAL_TOP = INES_TOP + 0.081 * INES_H + RIVAL_HEAD_DROP - 0.007 * RIVAL_H;
type Who = 'ines' | 'rival';
const whoSays = (line: AcademyLine): Who => (line.startsWith('rival') ? 'rival' : 'ines');
/** A character fades out, then the next one fades in (seconds). */
const OUT_S = 0.6;
/** Inês leaves for the rival over 1 s, and he fades in 0.5 s after she is gone (user, 2026-12-08). */
const INES_OUT_S = 1;
const SWAP_GAP_MS = 500;
const IN_S = 1;

/*
 * Átrio -> Aula (art-preview/portas-atrio-aula.html, "saved for later", user asked for it
 * 2026-12-07): the Átrio's far doors (art x 419-601, y 436-732) swing inward on their hinges, then
 * the view zooms through them into the Aula, ending on AulaScreen's framing. Silent (no door sound
 * has been heard and approved for these doors yet).
 */
const AULA = `${BASE}locais/Aula.webp`;
const ATRIO_FRAME = `${BASE}locais/portas/atrio-frame.webp`;
const ATRIO_LEAF_L = `${BASE}locais/portas/atrio-leaf-l.webp`;
const ATRIO_LEAF_R = `${BASE}locais/portas/atrio-leaf-r.webp`;
/** The Aula's teacher (AulaScreen's HOST). */
const AULA_HOST = `${BASE}personagens/Antonio.webp`;
/** Everything the Átrio and the Aula show, decoded while the entrance door is still shut, so no
    picture is decoded in the middle of a fade. */
const ACADEMY_ART = [INES, RIVAL, AULA, ATRIO_FRAME, ATRIO_LEAF_L, ATRIO_LEAF_R, AULA_HOST];
/** Aula framing (object-position y, = AulaScreen's AULA_POS) and the art y of its screen. */
const AULA_Y = 0.45;
const AULA_FOCUS = 400;
const SWING_REST = 300;
const SWING = 1500;
const SWING_DEG = 80;
const ZOOM2 = 1600;
/** The old tavern's "Bem-vindo a Bragança! Queres jogar um duelo de cartas?", now after the name. */
const welcome = (name: string) => `Muito prazer, ${name}! Diz-me lá, sabes jogar com o baralho lusitano?`;
/** Her question once the rules window is closed (same answers as the line it was opened from). */
const AFTER_RULES = 'Pronto para um duelo?';

/** The starter pack, held up in front of Inês's chest (below her face), its foot just behind the
    text box (pack art is 562x1024, so it is ~1.8x as tall as wide). */
const PACK_W = 'min(21dvh, 26vw)';
const PACK_TOP = '33dvh';
/** Inês's hand / the won Careto use the tavern's counter-row layout, lifted this much (no counter
    here, and the speech box is taller). */
const ROW_LIFT = '5dvh';
/** Pause between Inês's "Espera..." line starting and the pack arriving. */
const PACK_DELAY_MS = 500;

const cleanName = (s: string) => s.replace(/\s+/g, ' ').trimStart().slice(0, NAME_MAX);

interface Props {
  /** Skip the door (a loaded game, or back from a duel: straight into the Átrio). */
  skipDoor?: boolean;
  /** The line to open on (back from a duel, or a loaded game). */
  start?: AcademyLine;
  /** The name already given. */
  name: string;
  onName: (name: string) => void;
  /** The starter pack's 5 cards, in reveal order. */
  starter: string[];
  /** Every card of the starter pack has been turned: they become the player's deck. */
  onPackDone: () => void;
  /** "Iniciar duelo": a duel against Inês. */
  onDuel: () => void;
  /** Inês's hand in the duel just won (laid out with only the Careto takeable, `prize`). */
  ines: string[];
  /** The Careto was taken. */
  onClaim: () => void;
  /** The rival has left and the doors have opened: on into the Aula. */
  onAula: () => void;
}

/**
 * The game's opening: fade from black on the academy's sliding door, the leaves open slowly with the
 * pneumatic door sound, the view moves through into the Átrio, and Inês (the teacher) greets the
 * player and asks their name.
 */
export function AcademyScreen({ skipDoor = false, ...rest }: Props) {
  const reduce = useReducedMotion();
  const [inside, setInside] = useState(skipDoor || !!reduce);

  // The song is picked by the children (Entrance: Academia; Atrio: Academia or the rival's theme).
  // Child effects run before this one, so this must not pick a song itself.
  useEffect(() => {
    music.prefetch('palmas');
    return music.armAutostart();
  }, []);

  return (
    <AcademyMenus>
      <div className="fixed inset-0 select-none overflow-clip bg-black">
        {inside ? <Atrio {...rest} fromDoor={!skipDoor && !reduce} /> : <Entrance onInside={() => setInside(true)} />}
      </div>
    </AcademyMenus>
  );
}

/** The Átrio laid out like object-fit cover (square art), but as the whole picture, so it can be
    drawn smaller behind the door without its own edges cutting in. */
function roomBox() {
  const S = Math.max(innerWidth, innerHeight);
  return { S, left: (innerWidth - S) / 2, top: (innerHeight - S) * ROOM_Y };
}
function placeRoom(el: HTMLElement) {
  const { S, left, top } = roomBox();
  Object.assign(el.style, { width: `${S}px`, height: `${S}px`, left: `${left}px`, top: `${top}px` });
}

function Entrance({ onInside }: { onInside: () => void }) {
  useEffect(() => music.useTrack('academia'), []);
  const room = useRef<HTMLDivElement>(null);
  /** Black layer over the Átrio: its opacity does the dimming (a fading layer is drawn by the
      graphics card in every browser; an animated brightness filter is not). */
  const shade = useRef<HTMLDivElement>(null);
  const door = useRef<HTMLDivElement>(null);
  const core = useRef<HTMLDivElement>(null);
  const opening = useRef<HTMLDivElement>(null);
  const leafL = useRef<HTMLImageElement>(null);
  const leafR = useRef<HTMLImageElement>(null);
  const black = useRef<HTMLDivElement>(null);
  const card = useRef<HTMLImageElement>(null);
  /** "Usar cartão" is showing. */
  const [ask, setAsk] = useState(false);
  const cardAction = useRef<() => void>(() => {});
  const doneRef = useRef(onInside);
  doneRef.current = onInside;

  useLayoutEffect(() => {
    const els = [room, door, core, opening, leafL, leafR, black, shade, card].map((r) => r.current);
    if (els.some((e) => !e)) return;
    const [roomEl, doorEl, coreEl, openEl, lEl, rEl, blackEl, shadeEl, cardEl] = els as HTMLElement[];
    const dim = (brightness: number) => `${(1 - brightness).toFixed(3)}`;
    placeRoom(roomEl);
    const anims: Animation[] = [];
    const timers: number[] = [];
    let cancelled = false;
    let started = false;
    let used = false;

    /** The Átrio while it sits behind the closed door: shrunk about the doorway, shifted so its eye
        level meets the door art's (limited so it always covers the screen), dimmed. */
    const geometry = () => {
      const r = openEl.getBoundingClientRect();
      const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      const cr = coreEl.getBoundingClientRect();
      const { S, left, top } = roomBox();
      const sr = S / 1024, vh = innerHeight;
      const yDoor = cr.top + cr.height * (DOOR_HORIZON / 1024);
      const yRoom = top + ROOM_HORIZON * sr;
      const dyMax = -(cy + (top - cy) * ROOM_START);
      const dyMin = vh - (cy + (top + S - cy) * ROOM_START);
      const dy = Math.min(dyMax, Math.max(dyMin, yDoor - cy - (yRoom - cy) * ROOM_START));
      // Zoom that makes the doorway fill the screen (+6 %).
      const s = 1.06 * Math.max((2 * Math.max(cx, innerWidth - cx)) / r.width, (2 * Math.max(cy, vh - cy)) / r.height);
      return { cx, cy, left, top, dy, s };
    };

    let g = geometry();
    const rest = () => `translate(0px, ${g.dy.toFixed(1)}px) scale(${ROOM_START})`;
    const applyRest = () => {
      g = geometry();
      roomEl.style.transformOrigin = `${g.cx - g.left}px ${g.cy - g.top}px`;
      roomEl.style.transform = rest();
      shadeEl.style.opacity = dim(DIM_REST);
    };
    applyRest();
    const onResize = () => {
      if (started) return;
      placeRoom(roomEl);
      applyRest();
    };
    window.addEventListener('resize', onResize);

    const open = () => {
      if (started || cancelled) return;
      started = true;
      g = geometry();
      sfx.slideDoor(LATCH / 1000, SLIDE / 1000);
      const opt = (delay: number, duration: number, easing: string): KeyframeAnimationOptions => ({ delay, duration, easing, fill: 'forwards' });
      const slide = 'cubic-bezier(.55,0,.25,1)';
      const zoom = 'cubic-bezier(.5,0,.2,1)';
      for (const [leaf, dir] of [[lEl, -1], [rEl, 1]] as const) {
        anims.push(leaf.animate([{ transform: 'translateX(0)' }, { transform: `translateX(${dir * 101}%)` }], opt(LATCH, SLIDE, slide)));
      }
      anims.push(shadeEl.animate([{ opacity: dim(DIM_REST) }, { opacity: dim(DIM_OPEN) }], opt(LATCH, SLIDE, 'ease-out')));
      // Through the doorway: the door grows past the screen and fades; the Átrio grows to full size.
      const z0 = LATCH + SLIDE;
      doorEl.style.transformOrigin = `${g.cx}px ${g.cy}px`;
      const mid = 1 + (g.s - 1) * 0.7;
      const zoomDoor = doorEl.animate(
        [
          { transform: 'scale(1)', opacity: 1 },
          { transform: `scale(${mid.toFixed(3)})`, opacity: 1, offset: 0.7 },
          { transform: `scale(${g.s.toFixed(3)})`, opacity: 0 },
        ],
        opt(z0, ZOOM, zoom),
      );
      anims.push(zoomDoor);
      anims.push(roomEl.animate([{ transform: rest() }, { transform: 'translate(0px, 0px) scale(1)' }], opt(z0, ZOOM, zoom)));
      anims.push(shadeEl.animate([{ opacity: dim(DIM_OPEN) }, { opacity: '0' }], opt(z0, ZOOM, zoom)));
      zoomDoor.onfinish = () => !cancelled && doneRef.current();
    };

    // "Usar cartão": the card is pressed forward (the reader beeps), drops away, then the doors open.
    cardAction.current = () => {
      if (used || started || cancelled) return;
      used = true;
      setAsk(false);
      anims.push(cardEl.animate([{ transform: 'scale(1)' }, { transform: 'scale(.95)', offset: 0.4 }, { transform: 'scale(1)' }], { duration: 260, easing: 'ease-out', fill: 'forwards' }));
      // "Saltinho": a little hop up, then it scoots off to the right with one wobble.
      const r = cardEl.getBoundingClientRect();
      const off = innerWidth - r.left + 40;
      const k = (x: number, y = 0, rot = 0, offset?: number): Keyframe => ({
        transform: `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) rotate(${rot}deg)`,
        ...(offset != null ? { offset } : {}),
      });
      anims.push(
        cardEl.animate([k(0), k(0, -r.height * 0.12, -3, 0.22), k(r.width * 0.15, 0, 4, 0.45), k(off * 0.55, -6, -3, 0.72), k(off, 0, 5)], {
          delay: HOP_AT,
          duration: HOP,
          easing: 'ease-in',
          fill: 'forwards',
        }),
      );
      // The reader beeps as the card leaves, then the doors open.
      sfx.cardBeep((HOP_AT + HOP) / 1000);
      timers.push(window.setTimeout(open, OPEN_AT));
    };

    // Fade in from black, hold on the closed door, then the card rises and waits for "Usar cartão"
    // (that click is also the gesture the browser needs before it plays the door sound).
    void preloadImages([ATRIO, LEAF_L, LEAF_R, DOOR_FRAME, CARD]).then(() => {
      if (cancelled) return;
      anims.push(blackEl.animate([{ opacity: 1 }, { opacity: 0 }], { duration: FADE_IN, easing: 'ease-out', fill: 'forwards' }));
      // While the door stands shut (nothing moves): decode the Átrio's and Aula's art and the songs
      // that take turns there, so none of it is decoded later in the middle of a fade.
      timers.push(
        window.setTimeout(() => {
          void preloadImages(ACADEMY_ART);
          music.warm('rival');
          music.warm('palmas');
        }, FADE_IN),
      );
      timers.push(
        window.setTimeout(() => {
          anims.push(
            cardEl.animate([{ opacity: 0, transform: 'translateY(40px)' }, { opacity: 1, transform: 'translateY(0)' }], {
              duration: CARD_RISE,
              easing: 'cubic-bezier(.2,.8,.2,1)',
              fill: 'forwards',
            }),
          );
          timers.push(window.setTimeout(() => !used && setAsk(true), ASK_AFTER));
        }, FADE_IN + HOLD),
      );
    });

    return () => {
      cancelled = true;
      window.removeEventListener('resize', onResize);
      timers.forEach((t) => window.clearTimeout(t));
      anims.forEach((a) => a.cancel());
    };
  }, []);

  const A = `${DOOR_ART_H}dvh`;
  const T = `calc(50dvh - ${A} * 486 / 1024)`;
  return (
    <>
      <div ref={room} aria-hidden className="absolute" style={{ willChange: 'transform' }}>
        <img src={ATRIO} alt="" draggable={false} className="absolute inset-0 h-full w-full max-w-none" />
        <div ref={shade} className="absolute inset-0 bg-black" style={{ opacity: 1 - DIM_REST, willChange: 'opacity' }} />
      </div>
      <div ref={door} className="absolute inset-0" style={{ willChange: 'transform, opacity' }}>
        {/* Centre box = art x 40..984 at full height; the doorway (with the leaves) sits inside it. */}
        <div ref={core} className="absolute left-1/2 -translate-x-1/2" style={{ top: T, height: A, width: `calc(${A} * 944 / 1024)` }}>
          <div
            ref={opening}
            className="absolute z-[1] overflow-hidden"
            style={{ left: `${(84 / 944) * 100}%`, top: `${(80 / 1024) * 100}%`, width: `${(774 / 944) * 100}%`, height: `${(812 / 1024) * 100}%` }}
          >
            <img ref={leafL} src={LEAF_L} alt="" draggable={false} className="absolute left-0 top-0 h-full max-w-none" style={{ width: `${(388 / 774) * 100}%` }} />
            <img ref={leafR} src={LEAF_R} alt="" draggable={false} className="absolute right-0 top-0 h-full max-w-none" style={{ width: `${(386 / 774) * 100}%` }} />
          </div>
        </div>
        {/* The frame: its outer 40 px of wall stretch to the screen edges, the centre keeps its shape. */}
        <div
          aria-hidden
          className="absolute inset-x-0 z-[2]"
          style={{
            top: T,
            height: A,
            borderStyle: 'solid',
            borderColor: 'transparent',
            borderImageSource: `url(${DOOR_FRAME})`,
            borderImageSlice: '0 40 0 40 fill',
            borderImageWidth: `0 max(0px, calc(50vw - ${A} * 472 / 1024))`,
            borderImageRepeat: 'stretch',
          }}
        />
      </div>
      {/* The access card, centred in front of the door (hidden until it rises). */}
      <div
        className="pointer-events-none absolute left-1/2 z-20 -translate-x-1/2 -translate-y-1/2"
        style={{ top: `${CARD_Y}%`, width: CARD_W, filter: 'drop-shadow(0 10px 14px rgb(0 0 0 / .6))' }}
      >
        <img ref={card} src={CARD} alt="Cartão de acesso" draggable={false} className="block w-full" style={{ opacity: 0 }} />
      </div>
      <AnimatePresence>
        {ask && (
          <div
            key="ask"
            className="absolute left-1/2 z-20 -translate-x-1/2"
            style={{ top: `calc(${CARD_Y}% + ${CARD_W} * 639 / 1016 / 2 + ${CARD_GAP})` }}
          >
            <PlateButton
              autoFocus
              onClick={() => cardAction.current()}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, transition: { duration: 0.2 } }}
              transition={{ duration: 0.3 }}
              className="min-h-11 px-7 py-3 text-[clamp(0.75rem,2.2dvh,0.95rem)]"
            >
              Usar cartão
            </PlateButton>
          </div>
        )}
      </AnimatePresence>
      <div ref={black} aria-hidden className="pointer-events-none absolute inset-0 z-30 bg-black" />
    </>
  );
}

function Atrio({ name, onName, start, starter, onPackDone, onDuel, ines, onClaim, onAula, fromDoor }: Omit<Props, 'skipDoor'> & { fromDoor: boolean }) {
  const room = useRef<HTMLImageElement>(null);
  const doorBox = useRef<HTMLDivElement>(null);
  const aopen = useRef<HTMLDivElement>(null);
  const aLeafL = useRef<HTMLDivElement>(null);
  const aLeafR = useRef<HTMLDivElement>(null);
  const aShadeL = useRef<HTMLDivElement>(null);
  const aShadeR = useRef<HTMLDivElement>(null);
  const aula = useRef<HTMLDivElement>(null);
  const aulaShade = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = room.current;
    const box = doorBox.current;
    if (!el || !box) return;
    const place = () => {
      placeRoom(el);
      placeRoom(box);
    };
    place();
    window.addEventListener('resize', place);
    return () => window.removeEventListener('resize', place);
  }, []);

  const firstLine: AcademyLine = start ?? (name ? 'welcome' : 'chegada');
  // From the door: the box fades in first, then Inês. Resumed: the one speaking fades in at once.
  // Either way, only once both characters' pictures are decoded (a picture decoded mid-fade makes
  // the fade hitch); from the door they already are.
  const [shown, setShown] = useState<Who | null>(null);
  const artReady = useImagesReady(ACADEMY_ART);
  const [boxIn, setBoxIn] = useState(!fromDoor);
  const entered = useRef(false);
  useEffect(() => {
    if (entered.current || !boxIn || !artReady) return;
    entered.current = true;
    setShown(whoSays(firstLine));
  }, [boxIn, artReady]); // eslint-disable-line react-hooks/exhaustive-deps
  const [ready, setReady] = useState(false);
  /** A character is leaving (or the doors are opening): no answers, no line. */
  const [busy, setBusy] = useState(false);
  const exit = useRef<{ from: Who; then: () => void } | null>(null);
  const [line, setRawLine] = useState<AcademyLine>(firstLine);
  const { lineKey: baseKey, typed, setTyped, say } = useReplay(line, setRawLine);
  // Music (user, 2026-12-08): the rival's theme while he is the one on screen (it starts as he fades
  // in, and plays again when the Átrio reopens on him after a duel), Academia otherwise. Between two
  // characters (no one shown) the last song keeps playing; the Aula switches back to Academia.
  const lastWho = useRef<Who>(shown ?? whoSays(firstLine));
  if (shown) lastWho.current = shown;
  const song = lastWho.current === 'rival' ? 'rival' : 'academia';
  useEffect(() => music.useTrack(song), [song]);
  useEffect(() => {
    music.warm('rival');
    music.warm('palmas');
  }, []);
  /** The one on screen fades out (tab and line go first), then `then` runs. */
  const leave = (then: () => void) => {
    // One swap at a time (a second tap must not start another exit over the first).
    if (!shown || busy || exit.current) return;
    exit.current = { from: shown, then };
    setBusy(true);
    setReady(false);
    setShown(null);
  };
  const charDone = (me: Who) => {
    if (shown === me) {
      setReady(true);
      setBusy(false);
    } else if (exit.current?.from === me) {
      const then = exit.current.then;
      exit.current = null;
      then();
    }
  };
  /** Inês out, the rival in, on his first line. */
  const toRival = () =>
    leave(() => {
      say('rival');
      window.setTimeout(() => setShown('rival'), SWAP_GAP_MS);
    });

  // The rival out, then the far doors swing open and the view zooms into the Aula.
  const [doors, setDoors] = useState(false);
  const onAulaRef = useRef(onAula);
  onAulaRef.current = onAula;
  useLayoutEffect(() => {
    if (!doors) return;
    const els = [room.current, doorBox.current, aopen.current, aLeafL.current, aLeafR.current, aula.current, aShadeL.current, aShadeR.current, aulaShade.current];
    if (els.some((e) => !e)) return;
    const [roomEl, boxEl, openEl, lEl, rEl, aulaEl, lShade, rShade, aulaShadeEl] = els as HTMLElement[];
    // Promoted to their own layers only now, for the animation (not while they wait hidden).
    for (const el of [boxEl, aulaEl, lEl, rEl]) el.style.willChange = 'transform';
    const W = innerWidth, H = innerHeight;
    const r = openEl.getBoundingClientRect();
    const x = r.left + r.width / 2, y = r.top + r.height / 2;
    // Zoom that makes the doorway fill the screen (+6 %).
    const s2 = 1.06 * Math.max((2 * Math.max(x, W - x)) / r.width, (2 * Math.max(y, H - y)) / r.height);
    // The Aula starts shrunk with its screen centred in the doorway, just big enough to fill it.
    const sc = Math.max(W / 1024, H / 1024);
    const fx = W / 2, fy = (H - 1024 * sc) * AULA_Y + AULA_FOCUS * sc;
    const k0 = Math.min(0.9, 1.12 * Math.max(r.width / 2 / Math.min(fx, W - fx), r.height / 2 / Math.min(fy, H - fy)));
    const aulaFrom = `translate(${((x - fx) * k0).toFixed(1)}px, ${((y - fy) * k0).toFixed(1)}px) scale(${k0.toFixed(3)})`;
    const br = boxEl.getBoundingClientRect();
    boxEl.style.transformOrigin = `${x - br.left}px ${y - br.top}px`;
    aulaEl.style.transformOrigin = `${x}px ${y}px`;
    openEl.style.perspective = `${Math.round(r.width * 2.2)}px`;
    // Swap the plain Átrio for the same art with an open doorway + the two leaves, the Aula behind.
    boxEl.style.opacity = '1';
    roomEl.style.visibility = 'hidden';
    aulaEl.style.opacity = '1';
    const anims: Animation[] = [];
    const opt = (delay: number, duration: number, easing: string): KeyframeAnimationOptions => ({ delay, duration, easing, fill: 'both' });
    const swing = 'cubic-bezier(.45,0,.2,1)';
    const zoom = 'cubic-bezier(.5,0,.2,1)';
    // Dimming = a black layer's opacity (1 - brightness), drawn by the graphics card, instead of an
    // animated brightness filter (same look).
    for (const [leaf, shadeEl, dir] of [[lEl, lShade, 1], [rEl, rShade, -1]] as const) {
      anims.push(leaf.animate([{ transform: 'rotateY(0deg)' }, { transform: `rotateY(${dir * SWING_DEG}deg)` }], opt(SWING_REST, SWING, swing)));
      anims.push(shadeEl.animate([{ opacity: 0 }, { opacity: 0.5 }], opt(SWING_REST, SWING, swing)));
    }
    anims.push(aulaEl.animate([{ transform: aulaFrom }, { transform: aulaFrom }], opt(SWING_REST, SWING, 'ease-out')));
    anims.push(aulaShadeEl.animate([{ opacity: 0.3 }, { opacity: 0.15 }], opt(SWING_REST, SWING, 'ease-out')));
    const z0 = SWING_REST + SWING;
    const mid = 1 + (s2 - 1) * 0.7;
    const zoomBox = boxEl.animate(
      [
        { transform: 'scale(1)', opacity: 1 },
        { transform: `scale(${mid.toFixed(3)})`, opacity: 1, offset: 0.7 },
        { transform: `scale(${s2.toFixed(3)})`, opacity: 0 },
      ],
      opt(z0, ZOOM2, zoom),
    );
    anims.push(zoomBox);
    anims.push(aulaEl.animate([{ transform: aulaFrom }, { transform: 'translate(0px, 0px) scale(1)' }], opt(z0, ZOOM2, zoom)));
    anims.push(aulaShadeEl.animate([{ opacity: 0.15 }, { opacity: 0 }], opt(z0, ZOOM2, zoom)));
    let cancelled = false;
    zoomBox.onfinish = () => !cancelled && onAulaRef.current();
    return () => {
      cancelled = true;
      anims.forEach((a) => a.cancel());
    };
  }, [doors]);
  const toAula = () => leave(() => setDoors(true));
  const [draft, setDraft] = useState('');
  const boxRef = useRef<HTMLDivElement>(null);

  /** "Explica-me as regras": the rules window is open and Inês speaks RULES_LINES[0] or [1];
      "Percebi!" closes it and she asks AFTER_RULES with the answers of the line it came from. */
  const [rulesLine, setRulesLine] = useState<number | null>(null);
  const [afterRules, setAfterRules] = useState(false);
  /** Every pick that leads to a line replays it, even the one already showing (rules twice). */
  const [turn, setTurn] = useState(0);
  const bump = () => setTurn((t) => t + 1);
  const go = (next: AcademyLine) => {
    setRulesLine(null);
    setAfterRules(false);
    say(next);
  };
  const lineKey = `${baseKey}|${rulesLine !== null ? `rules${rulesLine}` : afterRules ? 'ready' : ''}#${turn}`;

  /** "Continuar" after the Careto: the school chime (sfx.classBell, user 2026-12-08), music lowered
      under it, then Inês's `sino` line on its last note. */
  const bellTimer = useRef(0);
  useEffect(() => () => window.clearTimeout(bellTimer.current), []);
  const ringBell = () => {
    if (busy) return;
    setBusy(true);
    const ms = sfx.classBell();
    music.duck(ms / 1000 + 1.5);
    bellTimer.current = window.setTimeout(() => {
      setBusy(false);
      go('sino');
    }, ms);
  };

  const confirm = () => {
    const n = draft.trim();
    if (!n) return;
    onName(n);
    go('welcome');
  };

  // The pack arrives half a second after Inês starts her "Espera..." line, so the line reads first.
  const calm = !fromDoor && typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const [packIn, setPackIn] = useState(false);
  useEffect(() => {
    if (line !== 'greet' || !ready) return;
    if (calm) {
      setPackIn(true);
      return;
    }
    const id = window.setTimeout(() => setPackIn(true), PACK_DELAY_MS);
    return () => window.clearTimeout(id);
  }, [line, ready, calm]);
  const embedded = useMemo<EmbeddedPack>(
    () => ({
      packStyle: { width: PACK_W, left: `calc(50% - ${PACK_W} / 2)`, top: PACK_TOP },
      // Cards are turned in the room above the text box.
      area: () => ({ top: 16, bottom: (boxRef.current?.getBoundingClientRect().top ?? window.innerHeight * 0.66) - 12 }),
    }),
    [],
  );

  const rules: Choice = {
    label: 'Explica-me as regras',
    onPick: () => {
      bump();
      setAfterRules(false);
      setRulesLine(0);
    },
  };
  const duel: Choice[] = [{ label: 'Iniciar duelo', onPick: onDuel }, rules];
  const answers: Record<AcademyLine, Choice[]> = {
    chegada: [{ label: 'Continuar', plain: true, onPick: () => go('apresenta') }],
    apresenta: [{ label: 'Continuar', plain: true, onPick: () => go('nome') }],
    // Confirmed on the name board (NameBoard), not with an answer.
    nome: [],
    welcome: [{ label: 'Jogar', onPick: () => go('greet') }, rules],
    greet: [],
    challenge: duel,
    prize: [],
    // The Careto is won: Inês steps away and the rival steps in (user, 2026-12-07).
    // The class bell rings (the Careto line stays, no answers); Inês speaks at its last note.
    claimed: [{ label: 'Continuar', plain: true, onPick: ringBell }],
    sino: [{ label: 'Continuar', plain: true, onPick: toRival }],
    won: duel,
    lost: duel,
    draw: duel,
    rival: [{ label: 'Continuar', plain: true, onPick: () => go('rivalSai') }],
    rivalSai: [{ label: 'Continuar', plain: true, onPick: toAula }],
  };
  const rulesAnswers: Choice[] =
    rulesLine === 0
      ? [{ label: 'Continuar', plain: true, onPick: () => (bump(), setRulesLine(1)) }]
      : [{ label: 'Percebi!', onPick: () => (bump(), setRulesLine(null), setAfterRules(true)) }];
  const options = busy ? [] : rulesLine !== null ? rulesAnswers : answers[line];
  const live = typed === lineKey;
  const text =
    rulesLine !== null ? RULES_LINES[rulesLine] : afterRules ? AFTER_RULES : line === 'welcome' ? welcome(name || draft.trim()) : LINES[line];


  return (
    <>
      {/* The Aula, behind the Átrio's far doors (only shown once they open). */}
      <div ref={aula} aria-hidden className="absolute inset-0" style={{ opacity: 0 }}>
        <img src={AULA} alt="" draggable={false} className="absolute inset-0 h-full w-full object-cover" style={{ objectPosition: `50% ${AULA_Y * 100}%` }} />
        <div ref={aulaShade} className="absolute inset-0 bg-black" style={{ opacity: 0.3 }} />
      </div>
      {/* Already full size: the zoom through the door ended on exactly this framing. */}
      <img ref={room} src={ATRIO} alt="" aria-hidden draggable={false} className="absolute max-w-none" />
      {/* The same Átrio art with its far doorway cut out and the two door leaves in it (preloaded,
          shown only when the doors open). */}
      <div ref={doorBox} aria-hidden className="absolute" style={{ opacity: 0 }}>
        <div
          ref={aopen}
          className="absolute overflow-hidden"
          style={{ left: `${(419 / 1024) * 100}%`, top: `${(436 / 1024) * 100}%`, width: `${(182 / 1024) * 100}%`, height: `${(296 / 1024) * 100}%` }}
        >
          {/* Each leaf darkens as it swings in: a black layer over it (the leaf art is opaque). */}
          <div ref={aLeafL} className="absolute left-0 top-0 h-full w-1/2" style={{ transformOrigin: '0 50%', backfaceVisibility: 'visible' }}>
            <img src={ATRIO_LEAF_L} alt="" draggable={false} className="absolute inset-0 h-full w-full max-w-none" />
            <div ref={aShadeL} className="absolute inset-0 bg-black" style={{ opacity: 0 }} />
          </div>
          <div ref={aLeafR} className="absolute right-0 top-0 h-full w-1/2" style={{ transformOrigin: '100% 50%', backfaceVisibility: 'visible' }}>
            <img src={ATRIO_LEAF_R} alt="" draggable={false} className="absolute inset-0 h-full w-full max-w-none" />
            <div ref={aShadeR} className="absolute inset-0 bg-black" style={{ opacity: 0 }} />
          </div>
        </div>
        <img src={ATRIO_FRAME} alt="" draggable={false} className="absolute inset-0 h-full w-full max-w-none" />
      </div>
      <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_55%,rgba(0,0,0,0.4)_100%)]" />

      {/* Inês stands in front of the Átrio's far door, cut off below by the text box. */}
      <motion.img
        src={INES}
        alt="Inês, a professora"
        draggable={false}
        className="absolute left-1/2 z-10 aspect-square max-w-none"
        style={{ top: `${INES_TOP}dvh`, height: `${INES_H}dvh`, x: '-50%' }}
        initial={{ opacity: 0 }}
        animate={{ opacity: shown === 'ines' ? 1 : 0 }}
        transition={{ duration: shown === 'ines' ? INES_IN_S : INES_OUT_S, ease: 'easeOut' }}
        onAnimationComplete={() => charDone('ines')}
      />
      {/* The rival, in the same spot once Inês has gone. */}
      <motion.img
        src={RIVAL}
        alt={`${RIVAL_NAME}, o rival`}
        draggable={false}
        className="pointer-events-none absolute left-1/2 z-10 aspect-square max-w-none"
        style={{ top: `${RIVAL_TOP}dvh`, height: `${RIVAL_H}dvh`, x: '-50%' }}
        initial={{ opacity: 0 }}
        animate={{ opacity: shown === 'rival' ? 1 : 0 }}
        transition={{ duration: shown === 'rival' ? IN_S : OUT_S, ease: 'easeOut' }}
        onAnimationComplete={() => charDone('rival')}
      />

      {/* The starter pack, in front of Inês; its cards are turned above the text box. */}
      {line === 'greet' && packIn && (
        <motion.div
          className="absolute inset-0 z-[15]"
          initial={calm ? { opacity: 1 } : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: calm ? 0 : 0.6, ease: 'easeOut' }}
        >
          <BoosterPackOpener
            cards={starter}
            starter
            doneLabel=""
            embedded={embedded}
            autoDoneMs={1400}
            onDone={() => {
              onPackDone();
              go('challenge');
            }}
          />
        </motion.div>
      )}

      {/* First win: her hand stands in front of her, only the Careto can be taken; once taken it
          stays there, larger, while she explains it (the tavern's layout, without the counter). */}
      <AnimatePresence mode="wait">
        {line === 'prize' && rulesLine === null && ready && (
          <div key="hand" className="absolute inset-0 z-[15]" style={{ transform: `translateY(-${ROW_LIFT})` }}>
            <CounterRow
              ids={ines}
              owner="red"
              pick={BRAGANCA_PRIZE}
              onPick={() => {
                onClaim();
                go('claimed');
              }}
            />
          </div>
        )}
        {line === 'claimed' && rulesLine === null && !busy && (
          <div key="careto" className="absolute inset-0 z-[15]" style={{ transform: `translateY(-${ROW_LIFT})` }}>
            <CounterRow ids={[BRAGANCA_PRIZE]} owner="blue" zoom={PRIZE_ZOOM} />
          </div>
        )}
      </AnimatePresence>

      {/* The room dims behind the name board. */}
      <AnimatePresence>
        {line === 'nome' && rulesLine === null && live && (
          <motion.div
            key="namedim"
            aria-hidden
            className="absolute inset-0 z-[15] bg-black/45"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3 }}
          />
        )}
      </AnimatePresence>

      {/* "Explica-me as regras": the room dims and the rules window sits above Inês's box. */}
      <AnimatePresence>
        {rulesLine !== null && (
          <motion.div
            key="rules"
            className="absolute inset-0 z-[15]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
          >
            <div aria-hidden className="absolute inset-0 bg-black/55" />
            <div role="dialog" aria-label="Regras" data-hide-cog className="absolute left-1/2 top-[max(3dvh,8px)] w-[min(92vw,50rem)] -translate-x-1/2">
              <motion.div initial={{ y: 10 }} animate={{ y: 0 }} transition={{ duration: 0.3, ease: 'easeOut' }}>
                <DialogueBox window fit speaker="Regras">
                  <RulesContent captured={rulesLine === 1} />
                </DialogueBox>
              </motion.div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <motion.div
        ref={boxRef}
        className="absolute bottom-[max(2dvh,10px)] left-1/2 z-20 w-[min(92vw,50rem)] -translate-x-1/2"
        initial={{ opacity: fromDoor ? 0 : 1 }}
        animate={{ opacity: 1 }}
        transition={{ duration: fromDoor ? BOX_IN_S : 0, ease: 'easeOut' }}
        onAnimationComplete={() => fromDoor && setBoxIn(true)}
      >
        {/* Name entry (user, 2026-12-08: layout A, opens on Letras): a window above Inês's box, shown
            once her question has been typed. */}
        <AnimatePresence>
          {line === 'nome' && rulesLine === null && live && (
            <motion.div
              key="nameboard"
              role="dialog"
              aria-label="O teu nome"
              data-hide-cog
              // Very short phone screens have no room above Inês's box: the board covers it.
              className="absolute inset-x-0 z-[2] bottom-[calc(100%+clamp(10px,2.6dvh,24px))] [@media(max-height:420px)]:bottom-0"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.3, ease: 'easeOut' }}
            >
              <DialogueBox window speaker="O teu nome">
                <NameBoard value={draft} onChange={setDraft} onConfirm={confirm} max={NAME_MAX} clean={cleanName} live={live} />
              </DialogueBox>
            </motion.div>
          )}
        </AnimatePresence>
        <DialogueBox still speakerIn={ready} speaker={(shown ?? exit.current?.from) === 'rival' ? RIVAL_NAME : 'Inês'}>
          <AnimatePresence mode="wait">
            <motion.p
              key={lineKey}
              className="min-h-[2.75em] font-sans text-[clamp(0.9rem,3dvh,1.3rem)] font-medium leading-snug text-parchment-text"
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.3, ease: 'easeOut' }}
            >
              <TypedLine text={text} ready={ready} onDone={() => setTyped(lineKey)} />
            </motion.p>
          </AnimatePresence>
          {options.length > 0 && <Choices stack key={lineKey} options={options} live={live} />}
        </DialogueBox>
      </motion.div>
    </>
  );
}
