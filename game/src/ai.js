// FROZEN LIGHTHOUSE GP — ai.js
// The seven rivals drive the racing line: a point ahead on the centreline,
// offset to their own lane, with a target speed that drops for corners
// (sharper corner, slower entry — the same early-braking the player needs).
// Rubber-banding keeps the field close: a rival far ahead of the player
// eases off, one far behind pushes harder.
import { AI_BASE_SPEED, AI_RUBBER_BAND, CAR } from './config.js';
import { raceProgress } from './cars.js';

export function driveAI(car, track, cars, player, dt, random) {
  const lookAhead = 130 + Math.abs(car.speed) * 0.45;
  const target = track.pointAt(car.progress + lookAhead / track.length);
  // Each rival holds its own lane, with a slow weave so the pack breathes.
  const lane = ((car.gridSlot * 37) % 90) - 45;
  const wobble = Math.sin((car.raceTimeMs || 0) / 900 + car.gridSlot * 1.7) * 8;
  const lateral = lane + wobble;
  const px = Math.cos(target.heading);
  const py = Math.sin(target.heading);
  const tx = target.x - py * lateral;
  const ty = target.y + px * lateral;
  const desired = Math.atan2(ty - car.y, tx - car.x);
  let steer = desired - car.heading;
  while (steer > Math.PI) steer -= 2 * Math.PI;
  while (steer < -Math.PI) steer += 2 * Math.PI;
  steer = Math.max(-1, Math.min(1, steer * 2.2));
  // Corner speed: sample the curvature ahead and brake for it.
  const ahead = track.pointAt(car.progress + 260 / track.length);
  const h1 = track.heading[ahead.index];
  const h2 = track.heading[(ahead.index + 24) % track.count];
  let dh = h2 - h1;
  while (dh > Math.PI) dh -= 2 * Math.PI;
  while (dh < -Math.PI) dh += 2 * Math.PI;
  const corner = Math.min(1, Math.abs(dh) * 2.4);
  // Rubber-band against the player, so the field stays close all race.
  const gap = player ? raceProgress(player, track) - raceProgress(car, track) : 0;
  const band = Math.max(-AI_RUBBER_BAND, Math.min(AI_RUBBER_BAND, gap / track.length * 0.5));
  const targetSpeed = CAR.maxSpeed * car.livery.power * (AI_BASE_SPEED + band) * (1 - corner * 0.42);
  const up = car.speed < targetSpeed;
  const down = car.speed > targetSpeed * 1.04;
  // Rivals drift the hairpins, like the player has to.
  const drift = corner > 0.55 && Math.abs(car.speed) > 180 && Math.abs(steer) > 0.45;
  return { up, down, left: steer < -0.08, right: steer > 0.08, drift };
}
