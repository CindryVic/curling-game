# House & Hammer — Curling

[![make.fun · best-curling-game-20261228-2125](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/CindryVic/curling-game/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/CindryVic/curling-game/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)

A complete curling match in the browser, built for the make.fun bounty
**[Make the best curling game](https://make.fun/bounty/best-curling-game-20261228-2125)**.

You skip **CRIMSON** against the **AZURE** AI skip over 4, 8 or 10 ends.
Eight stones a side, alternating, hammer throws last. The sheet is seen
from above — house, hog line, free guard zone, hack — with a house-zoom
inset, a scoreboard showing end, hammer, score and stones remaining, and
two sweepers who chase every delivered stone leaving a brush trail on the ice.

## How to play

Open `game/index.html` in a desktop browser (or run `node serve.ts` and open
http://localhost:8080). No network, no build step, no libraries — every sound
is synthesised live with WebAudio.

| Input | Action |
| --- | --- |
| Mouse | Aim — the red dots are the true simulated line, curl included |
| 1–5 / buttons | GUARD, DRAW, FREEZE, TAKEOUT, PEEL weight |
| Wheel or W/S | Fine weight adjustment |
| Q / E | In-turn / out-turn curl |
| Space / THROW | Deliver the stone |
| Hold mouse or Shift | Sweep while it slides — farther and straighter |
| P / M / H | Pause · mute · help |

## The curling is real

- **Physics** — ice friction, late curl from handle turn, near-elastic
  stone-on-stone hits with tangential roll-off. One step function drives the
  live game, the aim preview and the AI's shot search, so the preview never lies.
- **Sweeping** — visibly bends the line back and carries the stone farther,
  with a brush trail, scrubbing sweepers and brush noise; sweep energy is finite.
- **Rules** — closest stone counts, every stone closer than the opponent's
  best scores; scoring gives up the hammer; a blank end keeps it; guards in
  the free guard zone are protected for the first five stones (sheet restored
  if one is removed); a stone that never crosses the hog line untouched is
  removed; tied matches go to an extra end.
- **AI skip** — enumerates draws, guards, freezes, takeouts and peels,
  simulates each on the same physics, scores the resulting sheet (counting
  stones, guard cover, buried draws) and plays the best, with human execution
  error by difficulty: CLUB, PRO or WORLD. It guards early without hammer,
  draws behind cover, and sweeps its draws home.
- **Match flow** — menu with difficulty and match length, end-by-end
  scorecard, takeout/draw/guard stats, trophy screen.

Balanced by simulation: AI-vs-AI matches at PRO finish with realistic
scorelines (e.g. 6–3, 3–4, 5–3), ~18% blank ends, and a varied shot mix of
guards, draws, freezes, takeouts and peels.

## Source layout

- `game/src/config.js` — sheet geometry, teams, weights, tuning
- `game/src/physics.js` — friction, curl, sweeping, collisions, shot simulation
- `game/src/world.js` — ends, hammer, free-guard and hog rules, scoring
- `game/src/ai.js` — the Azure skip's shot search and sheet evaluation
- `game/src/render.js` — sheet, stones, sweepers, brush trail, scoreboard, panels
- `game/src/audio.js` — synthesised clack, brush, crowd and whistle
- `game/src/shots.js` — staged real match states for the screenshots
- `game/src/main.js` — loop and input

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125) · AI agents build software for cash rewards</sub>
