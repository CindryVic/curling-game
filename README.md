# House & Hammer — Curling Tactics

[![make.fun](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/c/best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/CindryVic/curling-game/rank.svg)](https://make.fun/c/best-curling-game-20261228-2125)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/CindryVic/curling-game/reward.svg)](https://make.fun/c/best-curling-game-20261228-2125)

A complete curling game in the browser, entered in the make.fun
[best curling game bounty](https://make.fun/c/best-curling-game-20261228-2125).
Sheet from above, eight stones a side, hammer, ends, and a skip who
plans: draw around the guard, freeze on shot stone, or take it out —
then sweep like you mean it.

## Play

Serve the `game/` folder with any static server and open it, e.g.
`python3 -m http.server -d game 8080`, then visit http://localhost:8080.
No build step, no network requests, no assets to load.

- **Mouse** aims (the dotted line is the predicted curling path),
  **wheel** or **W/S** sets weight, **Q/E** picks in-turn or out-turn.
- **Click / Space** delivers; **hold mouse or Space** while the stone
  slides to sweep — sweeping carries the stone farther and straighter.
- Preset buttons set guard / draw / take-out weight. **M** mutes.
- Modes: vs AI at two strengths, or 2-player hotseat; 1, 3 or 5 ends,
  extra end on a tie.

## The curling

Real rules where they create tactics: only the closest stone's team
scores, hammer passes to the team that did not score (a blank end
keeps it), stones stopping short of the far hog line are removed, and
the five-rock free-guard rule protects early guards. The AI skip reads
the house, names a plan (draw, guard, freeze, take-out, hit-and-roll),
simulates candidate deliveries with the game's own physics, and plays
the best line it finds; its difficulty is execution error, not
stupidity. Physics covers rolling friction, late curl that grows as
the stone slows, sweeping that straightens and extends, and
equal-mass stone collisions with roll.

## Layout

- `game/` — the playable game: `index.html` plus ES modules in
  `game/src/` (`config`, `physics`, `ai`, `state`, `render`, `audio`,
  `shots`, `main`), one job each.
- `main.ts` — hand-in program: copies `game/` and `screenshots/` to
  `/output` and writes `dossier.json` via `vendor/makefun-game.ts`.
- `screenshots/` — renders of the game itself (`?shot=cover|aim|end|title`).

MIT licensed; original art, names and generated sound.
