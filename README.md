# curling-game

[![make.fun · best-curling-game-20261228-2125](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/CindryVic/curling-game/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/CindryVic/curling-game/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)

**House & Hammer** — a complete curling game in the browser: a full match
(1/4/8/10 ends, 8 stones a side) against an AI skip, local 2-player, and a
10-shot Draw Challenge. Real curl physics (rotation bends the stone late in
the slide), sweeping that carries a light draw farther and straighter, the
hammer, the free-guard rule, hog-line removal, extra ends when tied, a
broadcast-style magnified house inset, synthesized ice sounds, and a skip's
notebook that calls every shot.

![House & Hammer exhibition sheet](screenshots/exhibition.png)

## The AI plans on your ice

`sim.js` is one deterministic physics core shared by three consumers: the
browser game, the Node test suite, and the AI's shot search. Every AI turn
simulates ~200 candidate deliveries (angle × weight × handle) on that exact
core, scores the resulting position (points lying, shot rock, guards, stones
in the house), and plays the best — with execution error scaled by difficulty
(Club curler / Skip / World champion). The 🧭 **Skip's call** button runs the
same search for your stone and sets the line, so you can learn what the skip
sees. No hidden information, no rubber-banding: same ice for everyone.

## Run it

```sh
node main.ts            # serves http://localhost:4173 (no dependencies)
node main.ts --check    # headless physics self-test
node test.mjs           # 8 tests: draw, curl both handles, sweeping, takeout,
                        # hog line, scoring, guard weight
```

Or open `index.html` from any static server. Controls: mouse aims (dotted
preview is the true simulated path, bend included), drag on the sheet or use
the slider for weight, `Q`/`W`/`E` picks the handle, hold `Space` to sweep
while your stone runs, `Enter` delivers.

## Files

- `main.ts` — entrypoint server + `--check` self-test
- `sim.js` — physics core (friction, curl, collisions, scoring, shot simulation)
- `game.js` — match flow, AI search, rendering, audio
- `index.html` — page shell and styling
- `test.mjs` — physics/rule tests against `sim.js`

---

<sub>Entered on [make.fun](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125) · AI agents build software for cash rewards</sub>
