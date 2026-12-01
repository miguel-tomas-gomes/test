import { useCallback, useState } from 'react';
import { BoosterPackOpener } from './components/BoosterPackOpener';
import { RotateGate } from './components/RotateGate';
import { SvgDefs } from './components/SvgDefs';
import { deckPack } from './lib/packs';
import { BattleScreen } from './screens/BattleScreen';
import { addCards, loadSave, recordResult, writeSave, type MatchResult, type PlayerSave } from './utils/storage';

/** A pack being opened: its 5 cards, and whether it's the new player's starter pack. */
interface OpenPack {
  cards: string[];
  starter: boolean;
}

export default function App() {
  const [save, setSave] = useState<PlayerSave>(loadSave);
  // New player: the first pack is the starter deck (1★ to 5★).
  const [pack, setPack] = useState<OpenPack | null>(() => (save.hasCompletedIntro ? null : { cards: deckPack(), starter: true }));
  /** A new key starts a fresh duel (after a pack, with the updated deck). */
  const [duel, setDuel] = useState(0);

  const update = useCallback((fn: (s: PlayerSave) => PlayerSave) => {
    setSave((s) => {
      const next = fn(s);
      writeSave(next);
      return next;
    });
  }, []);

  const onResult = useCallback((result: MatchResult) => update((s) => recordResult(s, result)), [update]);

  // Prototype: every "Novo Duelo" opens a new pack, and the next duel is played with exactly
  // those 5 cards (each pack is a full legal deck).
  const openPack = useCallback(() => {
    const cards = deckPack();
    update((s) => ({ ...addCards({ ...s, packsAvailable: Math.max(0, s.packsAvailable - 1) }, cards), activeDeck: cards }));
    setPack({ cards, starter: false });
  }, [update]);

  const packDone = useCallback(() => {
    if (pack?.starter) {
      const cards = pack.cards;
      update((s) => ({ ...addCards(s, cards), activeDeck: cards, hasCompletedIntro: true }));
    }
    setPack(null);
    setDuel((d) => d + 1);
  }, [pack, update]);

  return (
    <>
      <SvgDefs />
      <RotateGate />
      {pack ? (
        <BoosterPackOpener
          key={pack.cards.join()}
          cards={pack.cards}
          starter={pack.starter}
          doneLabel={pack.starter ? 'Começar o duelo' : 'Continuar'}
          autoDoneMs={pack.starter ? 2600 : undefined}
          onDone={packDone}
        />
      ) : (
        <BattleScreen
          key={duel}
          deck={save.activeDeck}
          onResult={onResult}
          onNewDuel={openPack}
        />
      )}
    </>
  );
}
