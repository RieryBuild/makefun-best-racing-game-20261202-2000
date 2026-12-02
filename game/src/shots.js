// FROZEN LIGHTHOUSE GP — shots.js
// Staged screenshot scenes. Each one runs the real physics forward from
// the grid with every car on autopilot, so the screenshot shows a real
// race state — a pack mid-corner, a drift with live skid marks and spray,
// a finish with a real timing tower — never a posed mock-up.
import { LAPS_TO_WIN, LIVERIES, STEP } from './config.js';
import { createField, raceProgress, rankField } from './cars.js';
import { stepCar } from './physics.js';
import { driveAI } from './ai.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

// Corner sharpness ahead of a car, 0 (straight) to ~1 (hairpin).
function cornerAhead(car, track) {
  const ahead = track.pointAt(car.progress + 260 / track.length);
  const h1 = track.heading[ahead.index];
  const h2 = track.heading[(ahead.index + 24) % track.count];
  let dh = h2 - h1;
  while (dh > Math.PI) dh -= 2 * Math.PI;
  while (dh < -Math.PI) dh += 2 * Math.PI;
  return Math.min(1, Math.abs(dh) * 2.4);
}

function simulate(cars, player, track, random, renderer, seconds, playerDriftAtEnd = 0, startMs = 0) {
  let raceMs = startMs;
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    raceMs += STEP * 1000;
    for (const car of cars) {
      const isPlayerDriftFrame = car === player && playerDriftAtEnd > 0 && i >= steps - Math.floor(playerDriftAtEnd / STEP);
      if (isPlayerDriftFrame) continue; // handled below, once, with drift
      const ai = driveAI(car, track, cars, player, STEP, random);
      stepCar(car, ai, track, STEP, raceMs, cars);
      car.raceTimeMs = raceMs;
      if (renderer) {
        renderer.addSkid(car);
        renderer.addSpray(car, STEP);
      }
    }
    // Final stretch: the player holds the handbrake through the hairpin.
    if (playerDriftAtEnd > 0 && i >= steps - Math.floor(playerDriftAtEnd / STEP)) {
      const ai = driveAI(player, track, cars, player, STEP, random);
      stepCar(player, { ...ai, drift: true }, track, STEP, raceMs, cars);
      if (renderer) {
        renderer.addSkid(player);
        renderer.addSpray(player, STEP);
      }
    }
  }
  return raceMs;
}

export function stageShot(shot, seed, track, random, renderer) {
  const cars = createField(track, LIVERIES);
  const player = cars[0];
  let raceMs = 0;
  switch (shot) {
    case 'title': {
      // Cover: the whole crescent, the grid, the lighthouse, aurora.
      return {
        cars, player, screen: SCREEN_TITLE, raceMs: 0, timeSec: 14,
        overview: true, zoom: 0.42, countStep: 0,
      };
    }
    case 'race': {
      // Lap 2, mid-pack, the field bunched through the north-east sweeper.
      raceMs = simulate(cars, player, track, random, renderer, 38);
      return {
        cars, player, screen: SCREEN_PLAY, raceMs, timeSec: 38,
        overview: false, zoom: 0.8, countStep: 3,
      };
    }
    case 'drift': {
      // Wait for a real hairpin, then hold the handbrake through it:
      // snow spray, skid marks, tail out — a drift you can read.
      let raced = 0;
      let drifted = false;
      for (let chunk = 0; chunk < 120 && !drifted; chunk += 1) {
        raceMs = simulate(cars, player, track, random, renderer, 0.5, 0, raceMs);
        raced += 0.5;
        if (raced > 8 && cornerAhead(player, track) > 0.55 && Math.abs(player.speed) > 200) {
          raceMs = simulate(cars, player, track, random, renderer, 1.4, 1.4, raceMs);
          drifted = true;
        }
      }
      if (!drifted) raceMs = simulate(cars, player, track, random, renderer, 1.4, 1.4, raceMs);
      return {
        cars, player, screen: SCREEN_PLAY, raceMs, timeSec: raced + 1.4,
        overview: false, zoom: 0.85, countStep: 3,
      };
    }
    case 'finish': {
      // Race to the flag and stop there: the tower shows real finish
      // times, never "LAP 6/3". Cars still out get their gap as a time.
      let raced = 0;
      let done = false;
      for (let chunk = 0; chunk < 400 && !done; chunk += 1) {
        raceMs = simulate(cars, player, track, random, renderer, 0.5, 0, raceMs);
        raced += 0.5;
        for (const car of cars) {
          if (!car.finished && car.lap > LAPS_TO_WIN) {
            car.finished = true;
            car.finishMs = raceMs;
          }
        }
        if (player.finished) done = true;
      }
      const order = rankField(cars, track);
      const leader = order[0];
      for (const car of cars) {
        if (!car.finished) {
          const gapPx = Math.max(0, raceProgress(leader, track) - raceProgress(car, track));
          car.finished = true;
          car.finishMs = raceMs + gapPx / 450 * 1000;
        }
      }
      return {
        cars, player, screen: SCREEN_OVER, raceMs, timeSec: raced,
        overview: false, zoom: 0.8, countStep: 3,
      };
    }
    default: {
      return {
        cars, player, screen: SCREEN_PLAY, raceMs: 0, timeSec: 0,
        overview: false, zoom: 0.85, countStep: 3,
      };
    }
  }
}
