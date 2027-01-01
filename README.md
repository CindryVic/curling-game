# Granite & Broom — Curling Club

A complete top-down curling game in the browser: landscape sheet, hack on the
left, a big true-circle house on the right, red vs blue granite stones, brush
trails, sweepers, and the end / hammer / score always on screen.

Bounty: https://make.fun/bounty/best-curling-game-20261228-2125

[![make.fun · best-curling-game-20261228-2125](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/CindryVic/curling-game/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/CindryVic/curling-game/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)

## How to play

- Pick a mode: **vs AI** (Club / League / Skip), **2 players** hotseat, or the
  **Draw Challenge** (10 draws, score by ring).
- Call the shot: GUARD / DRAW / FREEZE / HIT / PEEL (keys 1–5 or click).
- Aim with the mouse (orange ghost shows the curling line, fading after ~60%),
  set weight with the mouse wheel or ↑/↓, flip the turn with Q/E.
- **SPACE** (or Enter) delivers. While the stone runs, **hold SPACE** (or the
  SWEEP button) to sweep: sweeping straightens the line and carries the stone.
- Arrow keys fine-tune aim and weight. M returns to the menu.

## Rules implemented

8 ends (or 4), 8 stones per team per end, hammer throws last, blank end keeps
the hammer, free-guard zone for the first five stones (violation restores the
guard and removes the shooter), hog-line fault, only the closest team counts,
extra end on a tie. Late-curl physics: the bend grows as the stone slows;
elastic take-outs roll; the AI searches draws, guards, freezes, hits, peels and
raises through the same physics.

## Run locally

```sh
node serve.ts        # http://localhost:8080
node --test tests/curling.test.mjs
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Screenshots are staged with `game/index.html?shot=cover|aim|sweep|end`.
All art and sound are original and synthesised in code — no external files,
no network requests.
