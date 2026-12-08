# Duelo Lusitano

A 3×3 tactical card duel built around Portuguese history, the Age of Discovery and folklore.
React + TypeScript + Vite + Tailwind CSS v4 + Framer Motion + lucide-react.

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # type-check (tsc -b) + production bundle in dist/
npm run docs     # same build into docs/, for GitHub Pages
```

On Windows you can also double-click **Start.bat**: it installs on the first run, builds and opens the game
at http://localhost:4173 (needs [Node.js](https://nodejs.org) LTS).

## Publishing

The build uses relative paths, so it works from any address or folder.

- **GitHub Pages (no workflow):** run `npm run docs`, commit and push. Once, in the repo's
  **Settings → Pages**, pick **Deploy from a branch**, branch `main`, folder `/docs`. To update, run
  `npm run docs` again and push.
- **Netlify Drop:** run `npm run build` and drag the `dist` folder onto app.netlify.com/drop (sign in first).

## How to play

Each player has 5 cards. Take turns placing a card on the board (*Tabuleiro*). A card has four
values (top, right, bottom, left; `A` = 10). When you place a card next to an opponent card, compare
the touching sides: if yours is higher, that card flips to your colour. Once all 9 tiles are full,
whoever owns more cards (on the board plus the one left in hand) wins.

| Rule | Effect |
| --- | --- |
| **Básico** | Higher touching side captures. Always on. |
| **Igual** | If 2+ of your placed card's sides *equal* the touching sides, every opponent card among them flips. |
| **Soma** | If 2+ touching pairs have the *same total*, every opponent card among them flips. |
| **Combo** | Cards flipped by Igual/Soma attack their own neighbours with basic comparisons, chaining on. |
| **Terreno** | 2–4 tiles get a terrain (Mar, Castelo, Mito, Cultura, Monumento). A card of the matching faction gets +1 on all sides; any other card on that tile gets −1. |

Igual and Soma use the printed values. Terreno modifiers only affect basic and combo comparisons.

**AI:** *Aprendiz* plays random legal moves. *Mestre* scores every (card, tile) option by cards
flipped now (Igual/Soma/Combo count extra), minus the best reply your hand could make, minus a small
cost for spending strong cards early.

## Collection loop (saved in localStorage)

- **Baralho**: pick 5 different cards, at most **15★** in total. *Melhor baralho* builds the
  strongest legal deck you own.
- **Pacotes**: free test packs of 3 cards (the last slot is always 2★+). Duplicates become shards
  (1★ +1 … 5★ +15). Forge missing cards in the deck builder (1★ 5 … 5★ 75 shards).
- Match rewards: win +10, draw +3, loss +1 shards.
- *Repor coleção inicial* (Packs tab) resets everything to the starter set.

## Adding cards

All cards live in [`src/data/cards.json`](src/data/cards.json):

```json
{
  "id": "mosteiro-dos-jeronimos",
  "name": { "pt": "Mosteiro dos Jerónimos", "en": "Jerónimos Monastery" },
  "faction": "monumentos",
  "stars": 4,
  "stats": { "top": 7, "right": 8, "bottom": 6, "left": 8 },
  "image": "mosteiro-dos-jeronimos.webp",
  "lore": { "pt": "…", "en": "…" }
}
```

- `faction`: `reis`, `mar`, `mitos`, `cultura` or `monumentos`.
- `stars`: 1–5. `stats`: integers 1–10.
- `en` is optional (falls back to `pt`). `lore` is optional.
- Invalid entries are skipped with a console warning, so a typo never crashes the game.

Rough stat budgets (sum of the 4 sides): 1★ ≈ 14, 2★ ≈ 19, 3★ ≈ 24, 4★ ≈ 28–30, 5★ ≈ 33–34.
The *Monumentos* faction only has 2 cards so far, so it's the first place to add new ones.

## Card art

Each card has one **transparent WebP** (512 px) in `public/cards/`, named as the card's `image`
field. Always add new art with the cleanup script (plain Python 3, no packages, plus ffmpeg for the
WebP step), from the project root, starting from a transparent PNG:

```
python scripts/clean_art.py add path/to/Source.png [Name.png]
```

It keeps the untouched source in `art-backup/originals/`, cleans it at full size (faint haze and
stray specks removed, the pale cut-out fringe recoloured as ink, and a thin dark ink outline so every
illustration has the same edge), keeps that cleaned PNG in `art-backup/fullsize/`, and writes the
game copy to `public/cards/<Name>.webp` (512 px, quality 85: about 40 KB instead of ~1.5 MB).

The card component draws everything else in code:

1. **Ownership backdrop**: blue `#1e3a8a → #3b82f6` / red `#7f1d1d → #ef4444` gradient + glow.
2. **Artwork**: your PNG, `object-contain`. Missing or broken files fall back to a gold faction emblem.
3. **Frame**: SVG azulejo band with gold trim; gold corner pieces at 4★, plus crosses, a crest and a shimmer at 5★.
4. **HUD**: stat diamond, stars, faction seal and the name ribbon.

A portrait PNG of about 600×600 px with the subject centred works well; the art window is roughly
the middle 80% of the card.

## Project layout

```
src/
  data/cards.json        card definitions
  types.ts               shared types
  lib/rules.ts           pure rules engine (placement, Igual, Soma, Combo, Terreno, score)
  lib/ai.ts              Aprendiz / Mestre
  lib/cards.ts           loading + validation, deck helpers (15★ cap, best-deck knapsack)
  lib/packs.ts           pack odds, shard values, forge costs
  lib/sound.ts           Web Audio synth SFX (no audio files)
  lib/i18n.ts            PT / EN strings
  lib/textures.ts        generated calçada pavement texture
  state/AppState.tsx     language, mute, profile (collection, deck, shards) in localStorage
  components/            Card, Board, Hand, ScoreBar, CoinToss, ComboBanner, Emblems, SvgDefs
  screens/               BattleScreen, MatchSetup, DeckBuilder, PackOpener
```

### Animation timing

- Placement: drops in at scale 1.18 and settles with a spring (240 ms before captures start).
- Capture flip: 300 ms total. The card turns to edge-on (90°, `rotateY` for left/right captures,
  `rotateX` for top/bottom), swaps its owner colour, then turns back from the other side, lifted to
  scale 1.08.
- Captures are instantaneous: every card taken by one placement flips at the same moment, with a
  single capture sound (a step higher for each extra card). There are no chains.
