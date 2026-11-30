# Duelo Lusitano: project rules

## Card art

Every card illustration added to or replaced in `public/cards/` must go through the art cleanup.
Never copy a new illustration straight into `public/cards/`. Run, from the project root:

```
python scripts/clean_art.py add <source.png> [Name.png]
```

This keeps the untouched source in `art-backup/originals/` and writes the cleaned copy (haze and
stray specks removed, pale cut-out fringe recoloured as ink, thin dark ink outline) to
`public/cards/`. Then point the card's `image` field in `src/data/cards.json` at it and rebuild.
`Verso.png` (the card back) is not cleaned.
