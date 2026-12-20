# Mental Math Trainer

Minimalist PWA for mental arithmetic. 5 operations (add, subtract, multiply, divide, percentages), each leveled 1 to 100 across 10 tiers. All progress is stored locally in `localStorage`.

## Commands

```bash
npm install        # install dependencies
npm run dev        # dev server at http://localhost:5173
npm run build      # typecheck + production build into dist/
npm run preview    # serve the production build at http://localhost:4173
```

## Controls

- `A` `B` `C` `D` answer (letters only, so digits never clash with the math)
- `Esc` pause or quit, `Enter` / `Space` resume or start the next round

## Structure

- `src/core`: shared types, persisted zustand store, Web Audio sound engine
- `src/games/mental-math`: config, parametric generator with distractors, progression rules, play screen
- `src/components`: dashboard, round summary, progress view, shared UI

New games can be added under `src/games/` and reuse `core`.
