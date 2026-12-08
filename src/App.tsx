import { useCallback, useMemo, useRef, useState } from 'react';
import { OptionsMedal } from './components/Options';
import { RotateGate } from './components/RotateGate';
import { SvgDefs } from './components/SvgDefs';
import { AULA_PRIZE, BRAGANCA_PRIZE, bragancaDecks, inesRematch, rivalHand } from './lib/packs';
import { rollMines } from './lib/rules';
import { AcademyScreen, type AcademyLine } from './screens/AcademyScreen';
import { AulaScreen, type AulaStep } from './screens/AulaScreen';
import { BattleScreen } from './screens/BattleScreen';
import { HallScreen, type HallStep } from './screens/HallScreen';
import { addCards, loadGame, loadSave, recordResult, saveGame, writeSave, type MatchResult, type PlayerSave, type SavedGame } from './utils/storage';

/**
 * The academy is the whole game now (user, 2026-12-07): no world map, no taverns, no Braga. The
 * door opens on the Átrio and Inês; after her Careto the rival Duarte mocks the player (no duel);
 * then the Átrio's doors open onto the Aula: Jorge's mines lesson, then he picks the player to duel
 * Duarte on the mined board (user, 2026-12-08). The old screens' files are still in
 * src/screens but nothing routes to them.
 */
type Screen = 'academy' | 'academy-duel' | 'aula' | 'aula-duel' | 'hall';

/** Dev server only: ?screen=academy|aula|hall opens that screen (&hall=<line> for a Hall/dorm line). */
const DEV_SCREEN = import.meta.env.DEV ? (new URLSearchParams(location.search).get('screen') as Screen | null) : null;
const DEV_LINK = import.meta.env.DEV && /[?&](screen|academy)=/.test(location.search);

/** The Aula: Jorge (once António: names kept in code and save), Duarte's duel, Jorge's Bacalhau. */
interface Antonio {
  step: AulaStep;
  mines: number[];
  hand: string[];
  met: boolean;
  bacalhau: boolean;
  /** No duel with Duarte yet this visit chain: the lesson and the duel can't be skipped. */
  firstClass: boolean;
}

/**
 * Opens on the saved game when there is one ("Guardar progresso" in the cogwheel's Opções window);
 * "Recomeçar" remounts the game from the very start. The save itself is kept until the next "Guardar progresso".
 */
export default function App() {
  const [run, setRun] = useState(() => ({ key: 0, loaded: DEV_LINK ? null : loadGame() }));
  return <Game key={run.key} loaded={run.loaded} onNewGame={() => setRun((r) => ({ key: r.key + 1, loaded: null }))} />;
}

function Game({ loaded, onNewGame }: { loaded: SavedGame | null; onNewGame: () => void }) {
  const devAcademy = import.meta.env.DEV ? (new URLSearchParams(location.search).get('academy') as AcademyLine | null) : null;
  const [starterIdx] = useState(() => (loaded ? { starter: loaded.progress.starter, ines: loaded.progress.ines } : bragancaDecks()));
  /** The Careto has been taken (Inês's duel is behind the player). */
  const [careto, setCareto] = useState(() => loaded?.progress.rematch ?? (DEV_SCREEN === 'aula' || !!devAcademy?.startsWith('rival') || devAcademy === 'claimed'));
  const [save, setSave] = useState<PlayerSave>(() => {
    if (loaded) return loaded.save;
    const s = loadSave();
    // Dev: a late step also gets the cards the player would own by then.
    if (import.meta.env.DEV && (DEV_SCREEN || devAcademy) && !s.activeDeck.length) {
      const late = DEV_SCREEN === 'aula' || !!devAcademy?.startsWith('rival') || devAcademy === 'claimed';
      return { ...addCards(s, late ? [...starterIdx.starter, BRAGANCA_PRIZE] : starterIdx.starter), activeDeck: starterIdx.starter, hasCompletedIntro: true };
    }
    return s;
  });

  // A save from before the academy-only cut (map, taverns, Braga) resumes in the academy; one made
  // in the Aula resumes there.
  const [screen, setScreen] = useState<Screen>(() =>
    loaded ? (loaded.progress.screen === 'aula' ? 'aula' : 'academy') : DEV_SCREEN === 'aula' || DEV_SCREEN === 'hall' ? DEV_SCREEN : 'academy',
  );
  const [playerName, setPlayerName] = useState(loaded?.progress.name ?? '');
  /** The Átrio's line after a duel there (null = the intro from the start, door included). */
  const [academyLine, setAcademyLine] = useState<AcademyLine | null>(() => {
    if (devAcademy) return devAcademy;
    if (!loaded) return null;
    // Loaded in the Átrio: the rival's scene if the Careto is taken, else Inês's challenge.
    if (loaded.progress.rematch) return 'rival';
    return loaded.save.hasCompletedIntro ? 'challenge' : null;
  });
  const [duel, setDuel] = useState(0);
  /** Jorge has dismissed the first class (not saved: a game saved after the class resumes in the Aula, where he dismisses it). */
  const [dismissed, setDismissed] = useState(false);
  const [antonio, setAntonio] = useState<Antonio>(() => {
    const met = loaded?.progress.braga.metAntonio ?? false;
    const bacalhau = loaded?.progress.braga.bacalhau ?? false;
    return { step: met ? 'voltaste' : 'chegada', mines: [], hand: [], met, bacalhau, firstClass: !met };
  });

  const inesHand = useMemo(
    () => (careto ? inesRematch(starterIdx.ines) : starterIdx.ines),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [duel, careto, starterIdx.ines],
  );

  const update = useCallback((fn: (s: PlayerSave) => PlayerSave) => {
    setSave((s) => {
      const next = fn(s);
      writeSave(next);
      return next;
    });
  }, []);
  const deck = save.activeDeck.length ? save.activeDeck : starterIdx.starter;
  const builder = (onBack: () => void) => ({
    owned: save.ownedCards,
    onDeck: (d: string[]) => update((s) => ({ ...s, activeDeck: d })),
    onBack,
  });

  // "Guardar progresso": a duel saves where it started.
  const saveNow = () =>
    saveGame({
      save,
      progress: {
        screen: screen === 'aula' || screen === 'aula-duel' || screen === 'hall' ? 'aula' : 'academy',
        name: playerName,
        braga: { left: false, beaten: false, stolen: false, metAntonio: antonio.met, bacalhau: antonio.bacalhau },
        starter: starterIdx.starter,
        ines: starterIdx.ines,
        rematch: careto,
        hasPass: false,
        city: 'braganca',
      },
    });
  const options = (className?: string) => <OptionsMedal className={className} onSave={saveNow} onNewGame={onNewGame} />;
  const onResult = useCallback((result: MatchResult) => update((s) => recordResult(s, result)), [update]);

  const packDone = useCallback(() => {
    const cards = starterIdx.starter;
    update((s) => ({ ...addCards(s, cards), activeDeck: cards, hasCompletedIntro: true }));
  }, [starterIdx.starter, update]);

  const prizeTaken = useRef(careto);
  const claimPrize = useCallback(() => {
    if (prizeTaken.current) return;
    prizeTaken.current = true;
    update((s) => addCards(s, [BRAGANCA_PRIZE]));
    setCareto(true);
  }, [update]);

  const toAcademy = (line: AcademyLine) => {
    setAcademyLine(line);
    setScreen('academy');
  };

  // --- António (Aula) -----------------------------------------------------------------------
  const owned = () => [...Object.keys(save.ownedCards), ...save.activeDeck];
  const antonioDuel = () => {
    setAntonio((a) => ({ ...a, mines: rollMines(2), hand: rivalHand(owned()) }));
    setDuel((d) => d + 1);
    setScreen('aula-duel');
  };
  const antonioResult = (result: MatchResult) => {
    onResult(result);
    setAntonio((a) => ({ ...a, firstClass: false, step: result === 'win' ? 'dVitoria' : result === 'loss' ? 'dDerrota' : 'dEmpate' }));
  };
  const claimBacalhau = () => {
    if (antonio.bacalhau) return;
    update((s) => addCards(s, [AULA_PRIZE]));
    setAntonio((a) => ({ ...a, bacalhau: true }));
  };

  let body;
  if (screen === 'academy') {
    body = (
      <AcademyScreen
        key={`academy-${duel}`}
        skipDoor={!!loaded || academyLine !== null}
        start={academyLine ?? undefined}
        name={playerName}
        onName={setPlayerName}
        starter={starterIdx.starter}
        onPackDone={packDone}
        onDuel={() => {
          setDuel((d) => d + 1);
          setScreen('academy-duel');
        }}
        ines={inesHand}
        onClaim={claimPrize}
        onAula={() => {
          setAntonio((a) => ({ ...a, step: a.met ? 'voltaste' : 'chegada', met: true, firstClass: !a.met }));
          setScreen('aula');
        }}
      />
    );
  } else if (screen === 'academy-duel') {
    // Inês: the four weakest 1★ + the Careto (until it is won).
    body = (
      <BattleScreen
        key={duel}
        deck={deck}
        opponent={inesHand}
        onResult={(result) => {
          onResult(result);
          setAcademyLine(result === 'win' ? (careto ? 'won' : 'prize') : result === 'loss' ? 'lost' : 'draw');
        }}
        onNewDuel={() => setScreen('academy')}
        options={options}
        builder={careto ? builder(() => toAcademy('challenge')) : undefined}
      />
    );
  } else if (screen === 'aula') {
    body = (
      <AulaScreen
        key={`aula-${duel}`}
        step={antonio.step}
        onStep={(step) => setAntonio((a) => ({ ...a, step }))}
        name={playerName}
        onClaim={claimBacalhau}
        bacalhau={antonio.bacalhau}
        firstClass={antonio.firstClass}
        onDuel={antonioDuel}
        endOfClass={!antonio.firstClass && !dismissed}
        onDismiss={() => {
          setDismissed(true);
          setScreen('hall');
        }}
      />
    );
  } else if (screen === 'hall') {
    // After the class: the Hall (Catarina), then the player's room; sleeping ends the demo.
    body = <HallScreen name={playerName} onRestart={onNewGame} start={import.meta.env.DEV ? ((new URLSearchParams(location.search).get('hall') as HallStep | null) ?? undefined) : undefined} />;
  } else {
    // Duarte on Jorge's board: 3 weakest 1★ + a random 2-3★ + a random 3★ (never the Bacalhau,
    // that is Jorge's prize), 1-2 mines.
    body = (
      <BattleScreen
        key={duel}
        deck={deck}
        opponent={antonio.hand}
        mines={antonio.mines}
        onResult={antonioResult}
        onNewDuel={() => setScreen('aula')}
        options={options}
        builder={builder(() => {
          setAntonio((a) => ({ ...a, step: 'desafio' }));
          setScreen('aula');
        })}
      />
    );
  }

  const inDuel = screen === 'academy-duel' || screen === 'aula-duel';
  return (
    <>
      <SvgDefs />
      <RotateGate />
      {body}
      {/* Outside duels the cogwheel sits alone in the top-right corner (the duel puts it in its HUD). */}
      {!inDuel && <div className="fixed right-3 top-3 z-40">{options()}</div>}
    </>
  );
}
