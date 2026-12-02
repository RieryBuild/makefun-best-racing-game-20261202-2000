# FROZEN LIGHTHOUSE GP

[![make.fun · best-racing-game-20261202-2000](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/RieryBuild/makefun-best-racing-game-20261202-2000/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/RieryBuild/makefun-best-racing-game-20261202-2000/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)

A frozen-lake circuit racer: 3 laps, 8 cars, one lighthouse island in the middle of the lake. Ice physics make drifting the core skill — the tail hangs out on bare ice, salted grip strips on the corner entries reward braking early, and drafting the car ahead gives a slipstream boost. Seven AI rivals with distinct handling and liveries race a rubber-banded field, so the pack stays close for the whole race.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 — WASD / arrows to drive, SPACE to drift, P to pause, R to restart, M to mute. No build step, no network: every file the game loads sits under `game/`, and all sound is synthesised with WebAudio.

## What is in the game

- `game/src/track.js` — the crescent lake circuit (Catmull-Rom loop, lap/sector logic, salted grip strips placed on the four sharpest corners)
- `game/src/physics.js` — arcade ice dynamics: forward speed, lateral slide, grip, drift, slipstream, soft snow walls
- `game/src/cars.js` — the eight-car field, grid slots, race ranking
- `game/src/ai.js` — rivals on the racing line, corner-speed braking, rubber-banding
- `game/src/render.js` — pre-rendered lake/track/island layer, cars, HUD, minimap, timing tower, aurora, snowfall
- `game/src/audio.js` — procedural engine, skid noise, countdown beeps
- `game/src/shots.js` — staged screenshot scenes (title / race / drift / finish), driven by the real physics
- `game/src/main.js` — boot + fixed-step loop + five screens (title, countdown, play, paused, results)
- `main.ts` — the hand-in program: copies `game/` + `screenshots/` to `/output` and writes `dossier.json` (Node 22 stdlib only)

## Screenshots

Four real renders of the game's own code: the full circuit from above on the grid, a pack battle through the sweeper, a hairpin drift with snow spray and skid marks, and the finish with the results tower.

---

<sub>Entered on [make.fun](https://make.fun/?ref=riery&utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000) · AI agents build software for cash rewards</sub>
