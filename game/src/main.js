// FROZEN LIGHTHOUSE GP — main.js
// Boot and the one loop: input is read every frame, the world advances in
// fixed 1/60 s steps, and the renderer paints what is there. The game
// moves between five screens: title, countdown, play, paused, over.
// ?seed=N fixes the snowfall and the AI wobble. ?shot=title|race|drift|
// finish (with &seed=N) stages that scene instead of running the loop,
// paints it twice and sets window.__shotReady for a screenshot.
import { BEST_KEY, LAPS_TO_WIN, LIVERIES, STEP } from './config.js';
import { createRandom } from './random.js';
import { createTrack } from './track.js';
import { stepCar } from './physics.js';
import { createField, raceOver, rankField, raceProgress } from './cars.js';
import { driveAI } from './ai.js';
import { createAudio } from './audio.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, ACTION_RESTART, createInput } from './input.js';
import { createRenderer, SCREEN_COUNTDOWN, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const random = createRandom(seed);
const track = createTrack();
const renderer = createRenderer(canvas, track, random);
const input = createInput();
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}
function writeBest(ms) {
  try { window.localStorage.setItem(BEST_KEY, String(ms)); } catch { /* private mode */ }
}

let bestMs = readBest();
let cars = createField(track, LIVERIES);
let player = cars[0];
let screen = SCREEN_TITLE;
let raceMs = 0;
let timeSec = 0;
let countStep = 0;
let countFrac = 0;
let countTimer = 0;
let lastBeepStep = -1;
let flash = 0;
let order = rankField(cars, track);
let gaps = cars.map(() => 0);
let overview = true;
let zoom = 0.85;

function resetRace() {
  cars = createField(track, LIVERIES);
  player = cars[0];
  raceMs = 0;
  countStep = 0;
  countFrac = 0;
  countTimer = 0;
  lastBeepStep = -1;
  flash = 0;
  order = rankField(cars, track);
  gaps = cars.map(() => 0);
  for (const car of cars) {
    car.lapStartTime = 0;
    car.raceTimeMs = 0;
  }
}

function startCountdown() {
  resetRace();
  screen = SCREEN_COUNTDOWN;
  overview = false;
  audio.unlock();
}

function state() {
  return {
    screen, cars, player, order, gaps, raceMs, timeSec,
    countStep, countFrac, flash, bestMs, overview, zoom,
  };
}

function computeGaps() {
  const leader = order[0];
  gaps = order.map((car) => {
    if (car === leader) return 0;
    // Gap in seconds: progress distance behind the leader, at ~500 px/s.
    return Math.max(0, (raceProgress(leader, track) - raceProgress(car, track)) / 500 * 1000);
  });
}

function stepWorld(dt) {
  timeSec += dt;
  if (flash > 0) flash = Math.max(0, flash - dt * 2);
  if (screen === SCREEN_COUNTDOWN) {
    countTimer += dt;
    const step = Math.floor(countTimer / 0.8);
    countStep = Math.min(3, step);
    countFrac = (countTimer % 0.8) / 0.8;
    if (countStep !== lastBeepStep) {
      lastBeepStep = countStep;
      audio.countdown(countStep);
    }
    if (countTimer >= 3.2) {
      screen = SCREEN_PLAY;
      for (const car of cars) car.lapStartTime = 0;
      audio.countdown(3);
      flash = 0.35;
    }
    return;
  }
  if (screen !== SCREEN_PLAY) return;
  raceMs += dt * 1000;
  // Player input.
  const pInput = {
    up: input.up, down: input.down, left: input.left, right: input.right, drift: input.drift,
  };
  stepCar(player, pInput, track, dt, raceMs, cars);
  renderer.addSkid(player);
  renderer.addSpray(player, dt);
  // Rivals drive the racing line.
  for (const car of cars) {
    if (car === player) continue;
    const ai = driveAI(car, track, cars, player, dt, random);
    stepCar(car, ai, track, dt, raceMs, cars);
    renderer.addSkid(car);
    renderer.addSpray(car, dt);
    car.raceTimeMs = raceMs;
  }
  player.raceTimeMs = raceMs;
  // Finish: a car crossing into lap 4 records its time.
  for (const car of cars) {
    if (!car.finished && car.lap > LAPS_TO_WIN) {
      car.finished = true;
      car.finishMs = raceMs;
    }
  }
  order = rankField(cars, track);
  computeGaps();
  audio.update(player.speed, player.skid, true);
  // Camera zoom breathes with speed.
  const targetZoom = 0.92 - Math.min(0.16, Math.abs(player.speed) / 560 * 0.16);
  zoom += (targetZoom - zoom) * Math.min(1, dt * 2);
  if (raceOver(cars) && player.finished) {
    screen = SCREEN_OVER;
    if (bestMs === 0 || raceMs < bestMs) {
      bestMs = Math.round(raceMs);
      writeBest(bestMs);
    }
    audio.update(0, 0, false);
  }
}

function frame(now) {
  const dtMs = Math.min(MAX_FRAME * 1000, now - (frame.last ?? now));
  frame.last = now;
  let remaining = dtMs / 1000;
  if (input.consume(ACTION_MUTE)) {
    const muted = audio.toggleMute();
    status.textContent = muted ? 'Muted — M to unmute' : 'Sound on — M to mute';
  }
  if (screen === SCREEN_TITLE && input.consume(ACTION_CONFIRM)) {
    startCountdown();
  } else if ((screen === SCREEN_PLAY || screen === SCREEN_PAUSED) && input.consume(ACTION_PAUSE)) {
    screen = screen === SCREEN_PLAY ? SCREEN_PAUSED : SCREEN_PLAY;
    audio.update(0, 0, screen === SCREEN_PLAY);
  } else if ((screen === SCREEN_OVER || screen === SCREEN_PAUSED || screen === SCREEN_PLAY) && input.consume(ACTION_RESTART)) {
    startCountdown();
  }
  if (screen === SCREEN_TITLE) {
    timeSec += dtMs / 1000;
    overview = true;
  }
  while (remaining > 0) {
    const dt = Math.min(STEP, remaining);
    stepWorld(dt);
    remaining -= dt;
  }
  renderer.render(state(), dtMs / 1000);
  input.endFrame();
  requestAnimationFrame(frame);
}

// Read-only playtest hook: lets an automated check observe the race
// (screen, speed, lap, position) without touching the game.
window.__frozenGP = {
  get screen() { return screen; },
  get raceMs() { return Math.round(raceMs); },
  get playerSpeed() { return Math.round(player.speed); },
  get playerLap() { return player.lap; },
  get playerPosition() { return player.position || 1; },
  get playerProgress() { return player.progress; },
};

if (shot) {
  // Staged screenshot: build the scene deterministically, paint twice.
  const staged = stageShot(shot, seed, track, random, renderer);
  cars = staged.cars;
  player = staged.player;
  screen = staged.screen;
  raceMs = staged.raceMs;
  timeSec = staged.timeSec;
  overview = staged.overview;
  zoom = staged.zoom;
  countStep = staged.countStep ?? 0;
  countFrac = 0;
  order = rankField(cars, track);
  computeGaps();
  renderer.render(state(), 0.016);
  renderer.render(state(), 0.016);
  window.__shotReady = true;
} else {
  status.textContent = 'WASD / arrows drive · SPACE drift · P pause · R restart · M mute';
  requestAnimationFrame(frame);
}
