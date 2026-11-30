import { useCallback, useState } from 'react';
import { BoosterPackOpener } from './components/BoosterPackOpener';
import { SvgDefs } from './components/SvgDefs';
import { firstPack, randomPack } from './lib/packs';
import { BattleScreen } from './screens/BattleScreen';
import { addCards, bestDeck, loadSave, recordResult, writeSave, type MatchResult, type PlayerSave } from './utils/storage';

/** A pack being opened: its 5 cards, and whether it's the new player's starter pack. */
interface OpenPack {
  cards: string[];
  starter: boolean;
}

export default function App() {
  const [save, setSave] = useState<PlayerSave>(loadSave);
  // New player: the first pack holds the whole starter deck (four low cards and a 4★/5★ hero).
  const [pack, setPack] = useState<OpenPack | null>(() => (save.hasCompletedIntro ? null : { cards: firstPack(), starter: true }));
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

  // Prototype: every "Novo Duelo" opens a pack first (an earned one if there is any, else a free
  // one). The cards are added the moment it's opened, so reloading can't re-roll it.
  const openPack = useCallback(() => {
    const cards = randomPack();
    update((s) => {
      const withCards = addCards({ ...s, packsAvailable: Math.max(0, s.packsAvailable - 1) }, cards);
      return { ...withCards, activeDeck: bestDeck(withCards.ownedCards) ?? withCards.activeDeck };
    });
    setPack({ cards, starter: false });
  }, [update]);

  const packDone = useCallback(() => {
    if (pack?.starter) {
      // Starter pack: saved only now, so leaving mid-intro simply starts it again.
      const cards = pack.cards;
      update((s) => {
        const withCards = addCards(s, cards);
        return { ...withCards, activeDeck: bestDeck(withCards.ownedCards) ?? [], hasCompletedIntro: true };
      });
    }
    setPack(null);
    setDuel((d) => d + 1);
  }, [pack, update]);

  return (
    <>
      <SvgDefs />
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
