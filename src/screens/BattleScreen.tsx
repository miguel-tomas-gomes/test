import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react';
import { AnimatePresence, LayoutGroup, motion } from 'framer-motion';
import { RotateCcw } from 'lucide-react';
import { Board } from '../components/Board';
import { IconMedal, PlateButton } from '../components/Buttons';
import { Card, FLIP_MS, type FlipCue } from '../components/Card';
import { CoinToss } from '../components/CoinToss';
import { HandPicker, ownedCopies, type Copy } from '../components/HandPicker';
import { useMedia } from '../components/RotateGate';
import { chooseMove } from '../lib/ai';
import { cardName, DECK_SIZE, dealHands, getCard } from '../lib/cards';
import { emptyBoard, emptyCells, other, resolvePlacement, score } from '../lib/rules';
import { music } from '../lib/music';
import { sfx } from '../lib/sound';
import type { CardInstance, Cell, Owner } from '../types';
import type { MatchResult } from '../utils/storage';

interface Match {
  cells: Cell[];
  hands: Record<Owner, CardInstance[]>;
  turn: Owner;
}

/** Time for the placement snap before the first capture flips. */
/** Fade from black onto the board (1 s until 2026-12-08; user: slightly slower). */
const OPEN_FADE_S = 1.6;
/** The previous screen's song fades out over this as the duel opens, then Palmas starts. */
const OPEN_MUSIC_FADE_S = 1.2;
const PLACE_MS = 240;
/** Opponent's turn: pause before it starts browsing, time per card it considers, hold on its pick. */
const AI_BROWSE_START_MS = 250;
const AI_BROWSE_STEP_MS = 170;
const AI_PICK_HOLD_MS = 320;
/** Opening deal: time between cards, pause between the two hands, and each card's swoosh. */
const DEAL_STEP_MS = 110;
const DEAL_SIDE_GAP_MS = 250;
const DEAL_SWOOSH_S = 0.24;
/** How far a hovered hand card slides toward the board (% of the card's width). */
const HOVER_SHIFT_PCT = 22;
const HOVER_SLIDE_MS = 180;
/** Vertical step between cards in a hand column (in card widths). */
const CARD_STEP = 0.513;
/** Tall screens (phones held upright): hands become rows above and below the board. */
const PORTRAIT_QUERY = '(max-aspect-ratio: 3/4)';
/** Horizontal step between cards in a hand row (in card widths); the stat cross is ~0.41 wide. */
const ROW_STEP = 0.45;
/** Card height in card widths (cards are 9:10). */
const CARD_H = 10 / 9;
/** Card size: side by side, the hands and board take 5.66 card widths across; stacked, the board
    plus two hand rows take ~5.9 card widths down and ~3.2 across. */
const SIZE_WIDE = 'min(16.5vw, calc((100dvh - 2rem) / 3.76), 20rem)';
const SIZE_PORTRAIT = 'min(calc((100vw - 1rem) / 3.2), calc((100dvh - 4rem) / 5.9), 20rem)';
/** Phone in landscape (short screen): the score and turn marker sit beside each hand, so the
    height only has to fit the board (3.33 card widths + its corner ornaments); across it's ~6.8 card widths + the HUD. */
const SHORT_QUERY = '(orientation: landscape) and (max-height: 540px)';
const SIZE_SHORT = 'min(calc((100dvh - 1rem) / 3.6),calc((100vw - 4rem) / 6.8), 20rem)';

function usePortrait() {
  const [portrait, setPortrait] = useState(() => window.matchMedia(PORTRAIT_QUERY).matches);
  useEffect(() => {
    const mq = window.matchMedia(PORTRAIT_QUERY);
    const on = () => setPortrait(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return portrait;
}

let uidSeq = 0;
const hand = (owner: Owner, ids: string[]): CardInstance[] =>
  ids.map((cardId) => ({ uid: `${owner}-${Date.now().toString(36)}-${uidSeq++}`, cardId, owner }));

function newMatch(deck?: readonly string[], opponent?: readonly string[]): Match {
  const [blue, red] = dealHands(deck, opponent);
  return { cells: emptyBoard(), hands: { blue: hand('blue', blue), red: hand('red', red) }, turn: Math.random() < 0.5 ? 'blue' : 'red' };
}

interface BattleProps {
  /** The player's saved 5-card deck (the opponent is matched to its stars). */
  deck?: readonly string[];
  onResult?: (result: MatchResult) => void;
  /** "Novo Duelo" on the result screen: opens a booster pack before the next duel. */
  onNewDuel?: () => void;
  /** A fixed opponent hand (a tavern host's cards) instead of a matched random one. */
  opponent?: readonly string[];
  /** Label of the button on the result screen: "Regressar" for every duel (user, 2026-12-02). */
  endLabel?: string;
  /** Choose the hand inside the duel, before the hands are dealt (tavern rematches): the deck
      window opens over the board and the deal waits for "Iniciar duelo". */
  builder?: {
    owned: Record<string, number>;
    /** The chosen hand (saved as the active deck). */
    onDeck: (deck: string[]) => void;
    /** "Voltar": leave without playing. */
    onBack: () => void;
  };
  /** The cogwheel "Opções" medal (it holds the music and sound medals), placed first in the HUD.
      Gets the HUD's medal size. */
  options?: (medalClass: string) => ReactNode;
  /** Braga's "casas minadas": tile indexes where a card counts 1 lower on every side. */
  mines?: readonly number[];
}

const NO_MINES: readonly number[] = [];

/** Choosing the hand (user, 2026-12-07; replaces the old deck window, DeckBuilder.tsx): the
    opponent's column is dealt first, then a window over the board offers the whole collection and
    each card picked swooshes into the player's column, one at a time. */
const COLUMN_PICKER = true;

/** A copy picked into the column, with its duel card. */
interface Pick {
  copy: Copy;
  inst: CardInstance;
}

export function BattleScreen({ deck, onResult, onNewDuel, opponent, endLabel = 'Regressar', builder, options, mines = NO_MINES }: BattleProps) {
  const minesRef = useRef(mines);
  minesRef.current = mines;
  const portrait = usePortrait();
  const short = useMedia(SHORT_QUERY) && !portrait;
  /** The hand this duel deals (the deck window can change it before the deal). */
  const deckRef = useRef(deck);
  /** The deck window is open: the deal waits for it. */
  const [picking, setPicking] = useState(!!builder);
  /** The hand is chosen card by card into the column (test version). */
  const columnPick = COLUMN_PICKER && !!builder;
  const [picks, setPicks] = useState<Pick[]>([]);
  const owned = builder?.owned;
  const copies = useMemo(() => (owned ? ownedCopies(owned) : []), [owned]);
  const [match, setMatch] = useState<Match>(() => {
    const m = newMatch(deck, opponent);
    return columnPick ? { ...m, hands: { ...m.hands, blue: [] } } : m;
  });
  const onResultRef = useRef(onResult);
  onResultRef.current = onResult;
  const [flips, setFlips] = useState<Record<number, FlipCue>>({});
  const [busy, setBusy] = useState(true);
  const [selected, setSelected] = useState<string | null>(null);
  const [shown, setShown] = useState<Record<Owner, number>>({ blue: 5, red: 5 });
  const [over, setOver] = useState(false);

  /** Coin toss in progress (a new key remounts it for every match). */
  const [toss, setToss] = useState<{ key: number; winner: Owner } | null>(() => ({ key: 0, winner: match.turn }));

  /** Opening fade starts once the fonts are ready (or after 1.5 s), so nothing pops in. */
  const [loaded, setLoaded] = useState(false);
  /** The opening fade from black has finished. */
  const [faded, setFaded] = useState(false);
  /** The song is playing and the spin sound is loaded (or sound is blocked / off / slow). */
  const [audioOk, setAudioOk] = useState(false);
  /** Cards dealt into each hand so far (they swoosh in from the top card down). */
  const [dealt, setDealt] = useState<Record<Owner, number>>({ blue: 0, red: 0 });
  /** The opponent's column has finished dealing in (the last card has landed). */
  const [dealDone, setDealDone] = useState(false);
  /** The opponent's hand card it is currently considering (slides out toward the board). */
  const [aiHover, setAiHover] = useState<string | null>(null);
  /** The coin spins as soon as both hands are dealt and the song has started. */
  const armed = dealDone && audioOk;

  useEffect(() => {
    let live = true;
    const fonts = document.fonts?.ready ?? Promise.resolve();
    const cap = new Promise((r) => window.setTimeout(r, 1500));
    void Promise.race([fonts, cap]).then(() => live && setLoaded(true));
    return () => {
      live = false;
    };
  }, []);

  // Sound starts as the page loads where the browser allows it; where it doesn't, the first
  // click / tap / key press starts the song and the sound effects. Every duel plays Palmas; it
  // ends with the duel, and the screen the duel returns to picks the next song.
  useEffect(() => {
    let live = true;
    // The screen's song fades out as the duel opens (if a fade to black hasn't ended it already),
    // and Palmas starts under the fade from black (user, 2026-12-08).
    music.useTrack('palmas', OPEN_MUSIC_FADE_S);
    const stopMusic = music.armAutostart();
    sfx.warmUp();
    // Wait (at most 3 s) for the song to start, unless the browser is blocking sound.
    const wait = music.canPlay() ? music.ready() : Promise.resolve();
    const cap = new Promise((r) => window.setTimeout(r, 3000));
    void Promise.race([wait, cap]).then(() => live && setAudioOk(true));

    const warm = () => {
      remove();
      sfx.warmUp();
    };
    const remove = () => {
      window.removeEventListener('pointerdown', warm);
      window.removeEventListener('keydown', warm);
    };
    window.addEventListener('pointerdown', warm);
    window.addEventListener('keydown', warm);
    return () => {
      live = false;
      stopMusic();
      remove();
      // No song is picked here: every screen a duel returns to picks its own (Academia, Taberna,
      // Cidade...). Switching to Taberna on the way out made the academy re-decode its songs while
      // the Átrio/Aula faded in (2026-12-08).
    };
  }, []);

  const matchRef = useRef(match);
  const timers = useRef<number[]>([]);
  const flipSeq = useRef(0);

  const later = useCallback((ms: number, fn: () => void) => {
    timers.current.push(window.setTimeout(fn, ms));
  }, []);

  const clearTimers = useCallback(() => {
    timers.current.forEach((id) => window.clearTimeout(id));
    timers.current = [];
  }, []);

  useEffect(() => clearTimers, [clearTimers]);

  /**
   * Deals both hands: your cards swoosh in one by one from the top down, then the opponent's,
   * each with a soft card sound. The coin toss starts when the last opponent card has landed.
   */
  const startDeal = useCallback(() => {
    setDealt({ blue: 0, red: 0 });
    setDealDone(false);
    let at = 150;
    for (const owner of ['blue', 'red'] as const) {
      for (let i = 1; i <= DECK_SIZE; i++) {
        later(at, () => {
          setDealt((d) => ({ ...d, [owner]: i }));
          sfx.deal();
        });
        at += DEAL_STEP_MS;
      }
      at += DEAL_SIDE_GAP_MS;
    }
    // `at` now includes one side gap after the opponent's last card: step back over it, then wait
    // for that card's swoosh to finish.
    later(at - DEAL_SIDE_GAP_MS - DEAL_STEP_MS + DEAL_SWOOSH_S * 1000, () => setDealDone(true));
  }, [later]);

  /** Column picking: only the opponent's column is dealt; the window opens once it has landed. */
  const [redIn, setRedIn] = useState(false);
  const dealRed = useCallback(() => {
    setDealt({ blue: 0, red: 0 });
    setRedIn(false);
    let at = 150;
    for (let i = 1; i <= DECK_SIZE; i++) {
      later(at, () => {
        setDealt((d) => ({ ...d, red: i }));
        sfx.deal();
      });
      at += DEAL_STEP_MS;
    }
    later(at - DEAL_STEP_MS + DEAL_SWOOSH_S * 1000 + 200, () => {
      setRedIn(true);
      setDealDone(true);
    });
  }, [later]);

  // The first deal starts as soon as the board has faded in (column picking: the opponent's side).
  const firstDeal = useRef(true);
  useEffect(() => {
    if (!faded || !firstDeal.current) return;
    if (columnPick && picking) {
      firstDeal.current = false;
      dealRed();
    } else if (!picking) {
      firstDeal.current = false;
      startDeal();
    }
  }, [faded, picking, startDeal, dealRed, columnPick]);

  // --- Column picking: each card picked swooshes into the column; a tap in the column sends it back.
  const picksRef = useRef<Pick[]>([]);
  const commitPicks = (next: Pick[], swoosh: boolean) => {
    picksRef.current = next;
    setPicks(next);
    const m = { ...matchRef.current, hands: { ...matchRef.current.hands, blue: next.map((p) => p.inst) } };
    matchRef.current = m;
    setMatch(m);
    if (!swoosh) return setDealt((d) => ({ ...d, blue: next.length }));
    // Mount the new card undealt first, then let it swoosh in like the deal.
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        setDealt((d) => ({ ...d, blue: next.length }));
        sfx.deal();
      }),
    );
  };
  const addPick = (copy: Copy) => {
    const p = picksRef.current;
    if (p.length >= DECK_SIZE || p.some((x) => x.copy.key === copy.key)) return;
    commitPicks([...p, { copy, inst: hand('blue', [copy.id])[0] }], true);
  };
  const removePick = (uid: string) => commitPicks(picksRef.current.filter((x) => x.inst.uid !== uid), false);
  /** "Iniciar duelo" with a full column: the coin toss follows (the opponent is already dealt). */
  const startPicked = () => {
    const p = picksRef.current;
    if (p.length < DECK_SIZE) return;
    const ids = p.map((x) => x.copy.id);
    deckRef.current = ids;
    builder?.onDeck(ids);
    const m: Match = { cells: emptyBoard(), hands: { blue: p.map((x) => x.inst), red: matchRef.current.hands.red }, turn: Math.random() < 0.5 ? 'blue' : 'red' };
    matchRef.current = m;
    setMatch(m);
    setToss((t) => ({ key: (t?.key ?? 0) + 1, winner: m.turn }));
    setPicking(false);
  };

  /** The coin has reached the starting player's marker: the first turn begins. */
  const onTossDone = useCallback(() => {
    setToss(null);
    later(250, () => setBusy(false));
  }, [later]);

  /** Deals a fresh match from `deckRef` (with the deck window: once a hand is chosen). */
  const restart = () => {
    clearTimers();
    const m0 = newMatch(deckRef.current, opponent);
    // Column picking starts from an empty column again.
    const m = columnPick ? { ...m0, hands: { ...m0.hands, blue: [] } } : m0;
    if (columnPick) {
      picksRef.current = [];
      setPicks([]);
      setRedIn(false);
    }
    music.useTrack('palmas');
    matchRef.current = m;
    setMatch(m);
    setFlips({});
    setSelected(null);
    setShown({ blue: 5, red: 5 });
    setOver(false);
    setBusy(true);
    setToss((t) => ({ key: (t?.key ?? 0) + 1, winner: m.turn }));
    if (builder) {
      // Every rematch starts with the deck window again; the deal follows "Iniciar duelo".
      setDealt({ blue: 0, red: 0 });
      setDealDone(false);
      firstDeal.current = true;
      setPicking(true);
    } else startDeal();
  };


  /** Places a card, then flips every captured card together. */
  const playMove = useCallback(
    (owner: Owner, uid: string, index: number) => {
      const m = matchRef.current;
      const card = m.hands[owner].find((c) => c.uid === uid);
      if (!card || m.cells[index]) return;

      const res = resolvePlacement(m.cells, index, card, minesRef.current);
      const next: Match = {
        cells: res.cells,
        hands: { ...m.hands, [owner]: m.hands[owner].filter((c) => c.uid !== uid) },
        turn: other(owner),
      };
      matchRef.current = next;

      // Every card captured by this placement flips at the same moment.
      const cues: Record<number, FlipCue> = {};
      res.steps.forEach((s) => {
        cues[s.index] = { key: ++flipSeq.current, from: s.from, delay: PLACE_MS };
      });
      setFlips((prev) => ({ ...prev, ...cues }));
      setMatch(next);
      setBusy(true);
      sfx.place();

      const loser = other(owner);
      const n = res.steps.length;
      if (n) {
        // One capture sound, a step higher for each extra card taken at once.
        later(PLACE_MS, () => sfx.flip(n - 1));
        later(PLACE_MS + FLIP_MS / 2, () => setShown((s) => ({ ...s, [owner]: s[owner] + n, [loser]: s[loser] - n })));
      }

      later(PLACE_MS + (n ? FLIP_MS : 0) + 120, () => {
        setBusy(false);
        if (emptyCells(next.cells).length === 0) {
          // End the match first: a sound problem must never keep the result from showing.
          setOver(true);
          const final = score(next.cells, next.hands);
          onResultRef.current?.(final.blue > final.red ? 'win' : final.blue < final.red ? 'loss' : 'draw');
          try {
            const s = final;
            music.end(); // the duel's song fades out under the closing notes
            if (s.blue > s.red) sfx.victory();
            else if (s.blue < s.red) sfx.defeat();
            else sfx.draw();
          } catch (err) {
            console.warn('[sfx] result sound failed', err);
          }
        }
      });
    },
    [later],
  );

  // Opponent turn: it browses its hand (each considered card slides out, like a hovered one),
  // settles on its choice for a moment, then plays it.
  useEffect(() => {
    if (over || busy || match.turn !== 'red' || !emptyCells(match.cells).length) return;
    const hand = match.hands.red;
    const move = chooseMove(match.cells, hand, match.hands.blue, minesRef.current);
    const target = move.handIndex;
    // Start up to two cards away from the chosen one and walk to it, one card at a time.
    const lo = Math.max(0, target - 2);
    const hi = Math.min(hand.length - 1, target + 2);
    const start = lo + Math.floor(Math.random() * (hi - lo + 1));
    const path: number[] = [];
    for (let i = start; i !== target; i += Math.sign(target - start)) path.push(i);
    path.push(target);

    const ids: number[] = [];
    path.forEach((idx, step) => {
      ids.push(
        window.setTimeout(() => {
          setAiHover(hand[idx].uid);
          sfx.hover();
        }, AI_BROWSE_START_MS + step * AI_BROWSE_STEP_MS),
      );
    });
    const playAt = AI_BROWSE_START_MS + (path.length - 1) * AI_BROWSE_STEP_MS + AI_PICK_HOLD_MS;
    ids.push(
      window.setTimeout(() => {
        setAiHover(null);
        playMove('red', hand[target].uid, move.cell);
      }, playAt),
    );
    return () => {
      ids.forEach((id) => window.clearTimeout(id));
      setAiHover(null);
    };
  }, [match, busy, over, playMove]);

  const playerCanAct = !over && !busy && match.turn === 'blue';

  // The last card in hand is picked for you.
  useEffect(() => {
    if (playerCanAct && match.hands.blue.length === 1 && !selected) setSelected(match.hands.blue[0].uid);
  }, [playerCanAct, match, selected]);

  const selectedInst = match.hands.blue.find((c) => c.uid === selected);

  // --- Keyboard cursor (null until an arrow / Enter is pressed; any click hides it) -------
  const [kb, setKb] = useState<KeyCursor | null>(null);
  // --- Drag and drop -----------------------------------------------------------------------
  const dragRef = useRef<DragStart | null>(null);
  const [dragGhost, setDragGhost] = useState<{ uid: string; x: number; y: number; w: number } | null>(null);
  const [dragCell, setDragCell] = useState<number | null>(null);
  const [instantUid, setInstantUid] = useState<string | null>(null);
  const suppressClick = useRef(false);

  /** Places one of the player's cards. `instant` = dropped by drag, so it doesn't fly in. */
  const place = (uid: string, index: number, instant = false): boolean => {
    if (!playerCanAct || matchRef.current.cells[index]) return false;
    setSelected(null);
    setInstantUid(instant ? uid : null);
    playMove('blue', uid, index);
    return true;
  };

  const onSelect = (uid: string) => {
    if (!playerCanAct || suppressClick.current) return;
    setSelected((s) => (s === uid ? null : uid));
  };

  const onPlace = (index: number) => {
    if (selected) place(selected, index);
  };

  const onDragStart = (uid: string, e: ReactPointerEvent<HTMLElement>) => {
    if (!playerCanAct || e.button !== 0) return;
    const r = e.currentTarget.getBoundingClientRect();
    dragRef.current = { uid, startX: e.clientX, startY: e.clientY, dx: e.clientX - r.left, dy: e.clientY - r.top, w: r.width, moved: false };
  };

  // Pointer tracking for drags (re-bound each render so it sees the current state).
  useEffect(() => {
    const move = (e: PointerEvent) => {
      const d = dragRef.current;
      if (!d) return;
      if (!d.moved) {
        if (Math.hypot(e.clientX - d.startX, e.clientY - d.startY) < 6) return;
        d.moved = true;
        setSelected(d.uid);
        setKb(null);
      }
      setDragGhost({ uid: d.uid, x: e.clientX - d.dx, y: e.clientY - d.dy, w: d.w });
      setDragCell(cellAt(e.clientX, e.clientY));
    };
    const up = (e: PointerEvent) => {
      const d = dragRef.current;
      dragRef.current = null;
      if (!d?.moved) return;
      suppressClick.current = true;
      window.setTimeout(() => (suppressClick.current = false), 0);
      setDragGhost(null);
      setDragCell(null);
      const cell = cellAt(e.clientX, e.clientY);
      if (cell === null || !place(d.uid, cell, true)) setSelected(null); // missed: card goes back
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    return () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
    };
  });

  // Arrow keys + Enter / Space: pick a card in the hand, then a slot on the board.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const keys = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Enter', ' ', 'Escape', 'Backspace'];
      if (!playerCanAct || !keys.includes(e.key) || dragRef.current?.moved) return;
      const target = e.target as HTMLElement | null;
      if (target?.closest('[data-hud]')) return; // let the HUD buttons work normally
      const hand = matchRef.current.hands.blue;
      const cells = matchRef.current.cells;
      if (!hand.length) return;
      e.preventDefault();

      const firstFree = (from: number) => (cells[from] ? Math.max(0, cells.findIndex((c) => !c)) : from);
      const startHand = Math.max(0, hand.findIndex((c) => c.uid === selected));
      const cur: KeyCursor = kb ? { ...kb, hand: Math.min(kb.hand, hand.length - 1) } : { mode: selected ? 'board' : 'hand', hand: startHand, cell: firstFree(4) };
      if (!kb && e.key.startsWith('Arrow')) {
        setKb(cur); // first arrow press just shows the cursor
        sfx.hover();
        return;
      }

      if (cur.mode === 'hand') {
        if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
          const step = e.key === 'ArrowUp' ? -1 : 1;
          setKb({ ...cur, hand: (cur.hand + step + hand.length) % hand.length });
          sfx.hover();
        } else if (e.key === 'ArrowRight' || e.key === 'Enter' || e.key === ' ') {
          setSelected(hand[cur.hand].uid);
          setKb({ ...cur, mode: 'board', cell: firstFree(cur.cell) });
        } else if (e.key === 'Escape') {
          setKb(null);
          setSelected(null);
        }
        return;
      }

      // Board mode.
      const row = Math.floor(cur.cell / 3);
      const col = cur.cell % 3;
      if (e.key === 'ArrowLeft' && col === 0) {
        setKb({ ...cur, mode: 'hand' }); // step back off the board into the hand
        setSelected(null);
        sfx.hover();
      } else if (e.key.startsWith('Arrow')) {
        const r = Math.max(0, Math.min(2, row + (e.key === 'ArrowUp' ? -1 : e.key === 'ArrowDown' ? 1 : 0)));
        const c = Math.max(0, Math.min(2, col + (e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0)));
        setKb({ ...cur, cell: r * 3 + c });
        sfx.hover();
      } else if (e.key === 'Enter' || e.key === ' ') {
        const uid = selected ?? hand[cur.hand].uid;
        if (place(uid, cur.cell)) setKb({ ...cur, mode: 'hand', hand: Math.min(cur.hand, hand.length - 2) });
      } else if (e.key === 'Escape' || e.key === 'Backspace') {
        setKb({ ...cur, mode: 'hand' });
        setSelected(null);
      }
    };
    const hideCursor = () => setKb(null);
    window.addEventListener('keydown', onKey);
    window.addEventListener('pointerdown', hideCursor);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('pointerdown', hideCursor);
    };
  });

  const kbHandUid = kb?.mode === 'hand' && playerCanAct ? match.hands.blue[Math.min(kb.hand, match.hands.blue.length - 1)]?.uid ?? null : null;
  const focusCell = dragGhost ? dragCell : kb?.mode === 'board' && playerCanAct ? kb.cell : null;
  const ghostInst = dragGhost ? match.hands.blue.find((c) => c.uid === dragGhost.uid) : undefined;

  const medalSize = short ? 'size-9' : 'size-11';
  const result = shown.blue > shown.red ? 'Vitória' : shown.blue < shown.red ? 'Derrota' : 'Empate';

  return (
    <div
      className={`tabletop relative flex min-h-dvh items-center justify-center p-2 ${portrait ? 'pt-12' : ''}`}
      style={{ '--c': portrait ? SIZE_PORTRAIT : short ? SIZE_SHORT : SIZE_WIDE } as CSSProperties}
    >
      <div data-hud className={short ? 'absolute right-1 top-1 z-30 flex flex-col gap-1' : 'absolute right-3 top-3 z-30 flex gap-2'}>
        {/* Music and sound live in the cogwheel's "Opções" window (user, 2026-12-02). */}
        {options?.(medalSize)}
        <IconMedal className={medalSize} label="Recomeçar duelo" onClick={restart}>
          <RotateCcw />
        </IconMedal>
      </div>

      <LayoutGroup>
        <div
          className={
            portrait
              ? 'flex flex-col items-center gap-[calc(var(--c)*0.12)]'
              : short
                ? 'flex items-center gap-[calc(var(--c)*0.25)]'
                : 'flex items-start gap-[calc(var(--c)*0.33)]'
          }
        >
          {portrait && (
            <HandColumn row owner="red" cards={match.hands.red} active={!over && !toss && match.turn === 'red'} canAct={false} score={shown.red} revealed={dealt.red} previewUid={aiHover} />
          )}
          <HandColumn
            row={portrait}
            side={short}
            owner="blue"
            cards={match.hands.blue}
            active={!over && !toss && match.turn === 'blue'}
            canAct={playerCanAct || (columnPick && picking)}
            score={columnPick && picking ? picks.length : shown.blue}
            revealed={dealt.blue}
            selectedUid={selected}
            cursorUid={kbHandUid}
            draggingUid={dragGhost?.uid ?? null}
            onSelect={columnPick && picking ? removePick : onSelect}
            onDragStart={columnPick && picking ? undefined : onDragStart}
          />
          <div className={`relative ${portrait || short ? '' : 'mt-[calc(var(--c)*0.2)]'}`}>
            <Board
              cells={match.cells}
              flips={flips}
              canPlace={playerCanAct && !!selectedInst}
              preview={selectedInst ? getCard(selectedInst.cardId) : null}
              onPlace={onPlace}
              focusCell={focusCell}
              instantUid={instantUid}
              mines={mines}
            />
            <AnimatePresence>
              {over && (
                <motion.div
                  className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-4 bg-black/60"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                >
                  <motion.p
                    className="stat font-serif text-[calc(var(--c)*0.42)] font-extrabold uppercase tracking-[0.08em]"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.6, ease: 'easeOut' }}
                  >
                    {result}
                  </motion.p>
                  <PlateButton
                    onClick={onNewDuel ?? restart}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: 0.5, duration: 0.4 }}
                    className="min-h-11 px-[calc(var(--c)*0.2)] py-[calc(var(--c)*0.08)] text-[calc(var(--c)*0.085)]"
                  >
                    {endLabel}
                  </PlateButton>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
          {!portrait && (
            <HandColumn side={short} owner="red" cards={match.hands.red} active={!over && !toss && match.turn === 'red'} canAct={false} score={shown.red} revealed={dealt.red} previewUid={aiHover} />
          )}
        </div>
      </LayoutGroup>

      {toss && !picking && <CoinToss key={toss.key} winner={toss.winner} armed={armed} onDone={onTossDone} />}
      {/* Tavern rematches: choose the hand before both columns are dealt. */}
      <AnimatePresence>
        {builder && picking && columnPick && redIn && (
          <HandPicker
            key={`pick-${toss?.key ?? 0}`}
            copies={copies}
            picked={picks.map((p) => p.copy.key)}
            portrait={portrait}
            onPick={addPick}
            onStart={startPicked}
            onBack={builder.onBack}
          />
        )}
      </AnimatePresence>
      {/* Opening fade from black over everything; the coin spins when it ends. */}
      {!faded && (
        <motion.div
          aria-hidden
          className="pointer-events-none fixed inset-0 z-50 bg-black"
          initial={{ opacity: 1 }}
          animate={{ opacity: loaded ? 0 : 1 }}
          transition={{ duration: OPEN_FADE_S, ease: 'easeInOut' }}
          onAnimationComplete={() => loaded && setFaded(true)}
        />
      )}

      {/* Card following the pointer while dragging (doesn't block hit-testing). */}
      {dragGhost && ghostInst && (
        <div className="pointer-events-none fixed left-0 top-0 z-50" style={{ width: dragGhost.w, transform: `translate(${dragGhost.x}px, ${dragGhost.y}px) rotate(-3deg)` }}>
          <Card card={getCard(ghostInst.cardId)} owner="blue" />
        </div>
      )}
    </div>
  );
}

/** Keyboard cursor: browsing the hand, or aiming a picked card at a board slot. */
interface KeyCursor {
  mode: 'hand' | 'board';
  hand: number;
  cell: number;
}

/** Where a pointer press on a hand card started (becomes a drag after 6px of movement). */
interface DragStart {
  uid: string;
  startX: number;
  startY: number;
  dx: number;
  dy: number;
  w: number;
  moved: boolean;
}

/** Board slot index under a screen point, or null. */
function cellAt(x: number, y: number): number | null {
  const el = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-drop-cell]');
  return el ? Number(el.dataset.dropCell) : null;
}

interface HandColumnProps {
  owner: Owner;
  cards: CardInstance[];
  active: boolean;
  canAct: boolean;
  score: number;
  /** How many cards have been dealt in so far, counted from the top card down. */
  revealed: number;
  selectedUid?: string | null;
  /** Card under the keyboard cursor. */
  cursorUid?: string | null;
  /** Card the opponent is considering (slides out like a hovered card). */
  previewUid?: string | null;
  /** Card currently being dragged (dimmed in the hand). */
  draggingUid?: string | null;
  onSelect?: (uid: string) => void;
  onDragStart?: (uid: string, e: ReactPointerEvent<HTMLElement>) => void;
  /** Portrait layout: a horizontal row above (opponent) or below (player) the board. */
  row?: boolean;
  /** Short landscape (phones): the turn marker and score sit beside the column, on its outer side. */
  side?: boolean;
}

/** Overlapping column: each card shows its top part (the stat cross), the last one in full.
    As a row, each card shows its left part instead. */
function HandColumn({ owner, cards, active, canAct, score, revealed, selectedUid, cursorUid, previewUid, draggingUid, onSelect, onDragStart, row, side }: HandColumnProps) {
  // Row / side layouts are a 2-column grid: the hand in one column, marker + score in the other
  // (to the right, except the player's side column, which has them on its left, away from the board).
  const grid = row || side;
  const infoLeft = !!side && owner === 'blue';
  const infoCol = infoLeft ? 'col-start-1' : 'col-start-2';
  const toBoard = owner === 'blue' ? 1 : -1;
  const [hovered, setHovered] = useState<string | null>(null);
  const isLit = (inst: CardInstance) =>
    inst.uid === previewUid ||
    (!!onSelect && canAct && inst.uid !== draggingUid && (inst.uid === selectedUid || inst.uid === hovered || inst.uid === cursorUid));
  // Hovered / selected cards slide toward the board: sideways in a column; up (player, below the
  // board) or down (opponent, above it) in a row.
  const slide = (lit: boolean) =>
    row ? `translateY(${lit ? -toBoard * HOVER_SHIFT_PCT : 0}%)` : `translateX(${lit ? toBoard * HOVER_SHIFT_PCT : 0}%)`;
  // Deal swoosh comes from the screen edge nearest the hand.
  const undealt = row && owner === 'red' ? 'translateY(-70%)' : 'translateY(70%)';
  return (
    <div
      data-hand={owner}
      className={
        grid
          ? `grid grid-cols-[auto_auto] items-center gap-x-[calc(var(--c)*0.08)] ${row && owner === 'blue' ? 'order-last' : ''}`
          : 'flex w-[var(--c)] flex-col items-center'
      }
    >
      <div data-turn-slot={owner} className={`flex h-[calc(var(--c)*0.2)] items-center ${grid ? `${infoCol} row-start-1 self-end justify-center` : ''}`}>
        {/* Turn marker: points down at the column; beside the hand (portrait row, phone
            landscape) it points sideways at the cards instead. */}
        {active && (
          <motion.div
            className={`h-0 w-0 drop-shadow-[0_1px_2px_rgba(0,0,0,0.8)] ${
              !grid
                ? 'border-x-[calc(var(--c)*0.1)] border-t-[calc(var(--c)*0.13)] border-x-transparent border-t-[#d4af37]'
                : infoLeft
                  ? 'border-y-[calc(var(--c)*0.1)] border-l-[calc(var(--c)*0.13)] border-y-transparent border-l-[#d4af37]'
                  : 'border-y-[calc(var(--c)*0.1)] border-r-[calc(var(--c)*0.13)] border-y-transparent border-r-[#d4af37]'
            }`}
            animate={!grid ? { y: [0, -4, 0] } : { x: infoLeft ? [0, 4, 0] : [0, -4, 0] }}
            transition={{ duration: 0.9, repeat: Infinity }}
            aria-label="Vez"
          />
        )}
      </div>
      {/* Five cards CARD_STEP (0.513) apart: the last ends at 4 x 0.513 + 10/9 = 3.163 card widths. */}
      {/* As a row: ROW_STEP (0.45) apart, 4 x 0.45 + 1 = 2.8 card widths across. */}
      <div
        className={
          row
            ? 'relative col-start-1 row-span-2 row-start-1'
            : side
              ? `relative ${infoLeft ? 'col-start-2' : 'col-start-1'} row-span-2 row-start-1 h-[calc(var(--c)*3.174)] w-[var(--c)]`
              : 'relative h-[calc(var(--c)*3.174)] w-full'
        }
        style={row ? { width: `calc(var(--c) * ${4 * ROW_STEP + 1})`, height: `calc(var(--c) * ${CARD_H})` } : undefined}
      >
        {cards.map((inst, i) => {
          const selected = inst.uid === selectedUid;
          // Only the player's own hand reacts; everything else stays perfectly still.
          const dragging = inst.uid === draggingUid;
          const lit = isLit(inst);
          // Dealt from the top card down: the first card in the column arrives first.
          const dealtIn = i < revealed;
          return (
            <motion.div
              key={inst.uid}
              layoutId={inst.uid}
              // Every layer of a hand card ignores the pointer except its hit strip; otherwise a
              // raised card's box would cover the strip of the card below and steal the hover.
              className={`pointer-events-none absolute ${row ? 'top-0 w-[var(--c)]' : 'left-0 w-full'}`}
              // A hovered card keeps its place in the stack: it only slides toward the board,
              // under the cards after it, so their stats always stay visible.
              style={row ? { left: `calc(var(--c) * ${i * ROW_STEP})`, zIndex: i } : { top: `calc(var(--c) * ${i * CARD_STEP})`, zIndex: i }}
            >
              {/* Deal swoosh. Plain CSS transitions here (not framer), so the hand's layout
                  animations never reset these transforms mid-move. */}
              <div
                style={{
                  transform: dealtIn ? 'translateY(0)' : undealt,
                  opacity: dealtIn ? 1 : 0,
                  transition: dealtIn
                    ? `transform ${DEAL_SWOOSH_S}s cubic-bezier(0.2, 0.8, 0.3, 1), opacity ${DEAL_SWOOSH_S}s ease-out`
                    : 'none',
                }}
              >
              {onSelect ? (
                <button
                  type="button"
                  disabled={!canAct}
                  aria-pressed={selected}
                  aria-label={cardName(getCard(inst.cardId))}
                  onClick={() => onSelect(inst.uid)}
                  onPointerDown={(e) => onDragStart?.(inst.uid, e)}
                  onMouseEnter={() => {
                    setHovered(inst.uid);
                    if (canAct) sfx.hover();
                  }}
                  onMouseLeave={() => setHovered((h) => (h === inst.uid ? null : h))}
                  onFocus={() => setHovered(inst.uid)}
                  onBlur={() => setHovered((h) => (h === inst.uid ? null : h))}
                  // The button itself ignores the pointer; only the hit strip below does.
                  className={`pointer-events-none block w-full touch-none outline-none transition-opacity ${dragging ? 'opacity-30' : ''}`}
                >
                  {/* Hit strip: just the part of this card you can see in the resting stack (the
                      whole card for the last one). The strips never overlap, so raising a card
                      above its neighbours can't change which card is under the mouse. */}
                  <span
                    aria-hidden="true"
                    className={`pointer-events-auto absolute left-0 top-0 z-10 touch-none ${
                      canAct ? 'cursor-grab active:cursor-grabbing' : 'cursor-default'
                    }`}
                    style={
                      i === cards.length - 1
                        ? { width: '100%', height: '100%' }
                        : row
                          ? { width: `calc(var(--c) * ${ROW_STEP})`, height: '100%' }
                          : { width: '100%', height: `calc(var(--c) * ${CARD_STEP})` }
                    }
                  />
                  {/* Hovered / selected: the card slides toward the board so it shows in full. */}
                  <div
                    className="pointer-events-none"
                    style={{
                      transform: slide(lit),
                      transition: `transform ${HOVER_SLIDE_MS}ms ease-out`,
                    }}
                  >
                    <Card card={getCard(inst.cardId)} owner={inst.owner} active={lit} />
                  </div>
                </button>
              ) : (
                // Opponent's hand: no input, but the card it is considering slides out the same way.
                <div
                  style={{
                    transform: slide(lit),
                    transition: `transform ${HOVER_SLIDE_MS}ms ease-out`,
                  }}
                >
                  <Card card={getCard(inst.cardId)} owner={inst.owner} />
                </div>
              )}
              </div>
            </motion.div>
          );
        })}
      </div>
      <motion.span
        key={score}
        initial={{ scale: 1.4 }}
        animate={{ scale: 1 }}
        transition={{ type: 'spring', stiffness: 500, damping: 18 }}
        // Dark outline drawn behind the white fill (paint-order keeps the digits full width).
        className={`${grid ? `${infoCol} row-start-2 self-start text-center` : 'mt-[calc(var(--c)*0.04)]'} text-[calc(var(--c)*0.306)] font-extrabold leading-none text-white stat [-webkit-text-stroke:calc(var(--c)*0.017)_#0a0f1a] [paint-order:stroke_fill]`}
        aria-label={`${owner === 'blue' ? 'Tu' : 'Adversário'}: ${score}`}
      >
        {score}
      </motion.span>
    </div>
  );
}

