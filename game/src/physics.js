// FROZEN LIGHTHOUSE GP — physics.js
// One car, one step: arcade ice dynamics. The car has a heading and a
// velocity that is allowed to disagree with it — that disagreement IS the
// drift. Grip kills lateral velocity; on bare ice it kills it slowly, so
// the tail hangs out. Off the racing line, deep snow drags hard.
import { CAR, GRIP_STRIP_BONUS, DRAFT_ANGLE, DRAFT_BOOST, DRAFT_RANGE } from './config.js';

export function createCar(livery, x, y, heading) {
  return {
    livery,
    x, y, heading,
    vx: 0, vy: 0,
    speed: 0, // signed forward speed, px/s
    steer: 0,
    drifting: false,
    drafting: false,
    offTrack: false,
    onStrip: false,
    progress: 0, // lap fraction 0..1 along the centreline
    lap: 1,
    lapStartTime: 0,
    lastLapMs: null,
    bestLapMs: null,
    raceTimeMs: 0,
    finished: false,
    finishMs: null,
    checkpoints: [false, false, false], // 25/50/75% passed this lap
    prevIndex: 0,
    skid: 0, // 0..1, how hard the tyres are sliding right now
  };
}

function wrapAngle(a) {
  while (a > Math.PI) a -= 2 * Math.PI;
  while (a < -Math.PI) a += 2 * Math.PI;
  return a;
}

export function stepCar(car, input, track, dt, nowMs, others) {
  const livery = car.livery;
  const maxSpeed = CAR.maxSpeed * livery.power;
  // --- longitudinal: throttle, brake, reverse, drag ---------------------
  if (input.up) car.speed += CAR.accel * livery.power * dt;
  if (input.down) {
    car.speed -= (car.speed > 20 ? CAR.brake : CAR.reverseAccel) * dt;
  }
  if (!input.up && !input.down) car.speed -= car.speed * 0.12 * dt;
  car.speed -= car.speed * Math.abs(car.speed) * 0.00012 * dt; // air drag
  if (car.offTrack) car.speed -= car.speed * CAR.offTrackDrag * dt;
  if (car.speed > maxSpeed) car.speed = maxSpeed;
  if (car.speed < -CAR.maxReverse) car.speed = -CAR.maxReverse;
  // --- steering: yaw follows the wheel, less at high speed --------------
  const speedFactor = 1 / (1 + Math.abs(car.speed) / 420);
  const wantSteer = (input.left ? -1 : 0) + (input.right ? 1 : 0);
  car.steer += (wantSteer - car.steer) * Math.min(1, dt * 10);
  const drifting = input.drift && Math.abs(car.speed) > 140;
  const yawRate = CAR.turnRate * speedFactor * car.steer * (drifting ? CAR.driftTurnBoost : 1);
  car.heading += yawRate * dt * (car.speed >= 0 ? 1 : -1);
  car.drifting = drifting;
  // --- velocity: forward + lateral slide, grip decays the slide ---------
  const fx = Math.cos(car.heading);
  const fy = Math.sin(car.heading);
  const fwd = car.vx * fx + car.vy * fy;
  let latX = car.vx - fwd * fx;
  let latY = car.vy - fwd * fy;
  const gripBase = car.onStrip ? CAR.grip * GRIP_STRIP_BONUS : CAR.iceGrip;
  const grip = gripBase * livery.grip * (drifting ? 0.45 : 1);
  const decay = Math.max(0, 1 - grip * dt);
  latX *= decay;
  latY *= decay;
  const newFwd = fwd + (car.speed - fwd) * Math.min(1, dt * 6);
  car.vx = newFwd * fx + latX;
  car.vy = newFwd * fy + latY;
  car.x += car.vx * dt;
  car.y += car.vy * dt;
  // --- slipstream: drafting behind a car ahead adds speed ---------------
  car.drafting = false;
  for (const other of others) {
    if (other === car) continue;
    const dx = other.x - car.x;
    const dy = other.y - car.y;
    const d = Math.hypot(dx, dy);
    if (d < DRAFT_RANGE && d > 10) {
      const ang = Math.abs(wrapAngle(Math.atan2(dy, dx) - car.heading));
      if (ang < DRAFT_ANGLE) {
        car.drafting = true;
        car.speed += DRAFT_BOOST * dt;
        car.vx += Math.cos(car.heading) * DRAFT_BOOST * dt;
        car.vy += Math.sin(car.heading) * DRAFT_BOOST * dt;
        break;
      }
    }
  }
  // --- track position: nearest sample, off-track, lap counting ----------
  const near = track.nearest(car.x, car.y);
  car.offTrack = near.dist > track.halfWidth + 6;
  car.onStrip = track.onGripStrip(near.index / track.count);
  car.progress = near.index / track.count;
  // Soft wall: deep snow pushes the car back onto the circuit.
  if (near.dist > track.halfWidth + 30) {
    const push = (near.dist - track.halfWidth - 30) / 60;
    const nx = (near.point[0] - car.x) / near.dist;
    const ny = (near.point[1] - car.y) / near.dist;
    car.vx += nx * push * 260 * dt * 60 * 0.016;
    car.vy += ny * push * 260 * dt * 60 * 0.016;
    car.speed *= 1 - Math.min(0.5, push * dt * 8);
    if (near.dist > track.halfWidth + 120) {
      // Truly lost: put the car back on the centreline, keep the lap.
      car.x = near.point[0];
      car.y = near.point[1];
      car.heading = near.heading;
      car.vx = 0; car.vy = 0; car.speed = 0;
    }
  }
  // Lap + checkpoints: a lap only counts after the 25/50/75% marks.
  const idx = near.index;
  if (idx > track.count * 0.22 && idx < track.count * 0.28) car.checkpoints[0] = true;
  if (idx > track.count * 0.47 && idx < track.count * 0.53) car.checkpoints[1] = true;
  if (idx > track.count * 0.72 && idx < track.count * 0.78) car.checkpoints[2] = true;
  if (car.prevIndex > track.count * 0.9 && idx < track.count * 0.1) {
    if (car.checkpoints.every(Boolean)) {
      const lapMs = nowMs - car.lapStartTime;
      car.lastLapMs = lapMs;
      if (car.bestLapMs === null || lapMs < car.bestLapMs) car.bestLapMs = lapMs;
      car.lap += 1;
      car.lapStartTime = nowMs;
      car.checkpoints = [false, false, false];
    }
  }
  car.prevIndex = idx;
  // Skid amount for smoke + sound: lateral slide over speed.
  const latSpeed = Math.hypot(latX, latY);
  car.skid = Math.min(1, latSpeed / 220 + (drifting ? 0.45 : 0));
  return car;
}

export function kmh(car) {
  // Display scale: 560 px/s reads as ~205 km/h.
  return Math.round(Math.abs(car.speed) * 0.366);
}
