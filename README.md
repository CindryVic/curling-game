# Button & Broom — Curling Club

[![make.fun · best-curling-game-20261228-2125](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/CindryVic/curling-game/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/CindryVic/curling-game/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![license](https://img.shields.io/badge/license-MIT-c9a45c)](LICENSE)

A complete curling game in plain static files, built for the
[make.fun best curling game bounty](https://make.fun/c/best-curling-game-20261228-2125).
Ember vs Honey over 4 ends: call the shot, set the weight, choose the handle,
then sweep the line as the stone curls home.

![Cover](screenshots/1-cover.jpg)

## Play

Serve `game/` with any static server — no build step, no network:

```sh
node serve.ts        # then open http://localhost:8080
```

- **Modes:** vs AI skip (club / provincial / world), 2-player hotseat, and a
  6-stone draw challenge scored against the button.
- **Shot calls:** guard, draw, freeze, hit and peel presets set weight and a
  curl-compensated aim; mouse aims, wheel trims weight, Q/E picks the turn.
- **Sweeping:** hold Space (or the mouse) while your stone runs — brooms make
  it travel farther and straighten its line, leaving a polished brush trail.
- **Real rules:** hammer and last-stone advantage, blank ends keep the hammer,
  free-guard zone for the first five stones, hog-line faults, extra end on a tie.
- **AI skip:** searches draws, guards, freezes, take-outs, peels and raises
  through the same physics, then executes with difficulty-based noise.
- **Feel:** late curl that bends hardest as the stone slows, elastic take-outs
  with roll, synthesised rumble / clack / broom sound (M to mute), ghost line
  (P), fast ice (F), help (H).

## Layout

| File | Job |
| --- | --- |
| `game/index.html`, `game/style.css` | Clubhouse page: scoreboard, sheet, controls |
| `game/src/config.js` | Sheet geometry, teams, weights, physics constants |
| `game/src/physics.js` | Friction, curl, sweeping, collisions, shot simulation |
| `game/src/rules.js` | Counting the house, free guards, hog line, hammer |
| `game/src/ai.js` | The skip: candidate calls, search, position evaluation |
| `game/src/render.js` | Sheet, house, stones, brush trail, house inset |
| `game/src/main.js` | Match flow, ends, controls wiring |
| `game/src/audio.js` | Synthesised rink sound, no audio files |
| `game/src/shots.js` | Deterministic screenshot scenes (`?shot=cover` etc.) |
| `main.ts` | Hands in `game/` + `screenshots/` and writes `dossier.json` |

## Hand in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
node --test tests/curling.test.mjs
```

MIT licensed. Original teams, art and sound; any resemblance to a real rink
is the ice talking.

