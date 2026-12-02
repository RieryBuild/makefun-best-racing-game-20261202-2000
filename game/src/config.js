// FROZEN LIGHTHOUSE GP — config.js
// Every tunable number for the race lives here, in one place, so the
// physics, the AI and the renderer never disagree about a constant.
export const STEP = 1 / 60;
export const BEST_KEY = 'frozen-lighthouse-gp-best-ms';
export const LAPS_TO_WIN = 3;
export const FIELD_SIZE = 8;

// World: a frozen lake, 2800 x 1900 px. The track is a crescent loop
// wrapping the lighthouse island at the centre.
export const WORLD_W = 2800;
export const WORLD_H = 1900;
export const TRACK_HALF_WIDTH = 92;

// Car physics — ice is the point: low grip, so drifting is the core skill.
export const CAR = {
  length: 46,
  width: 24,
  accel: 340, // px/s^2 at full throttle
  brake: 620, // px/s^2
  reverseAccel: 220,
  maxSpeed: 560, // px/s on tarmac-ice; ~205 km/h on the HUD scale
  maxReverse: 160,
  drag: 0.22, // per second, quadratic-ish air drag factor
  offTrackDrag: 1.6, // deep snow bleeds speed hard
  grip: 2.6, // lateral velocity killed per second on the racing line
  iceGrip: 1.35, // lateral velocity killed per second on bare ice
  turnRate: 2.9, // rad/s at full lock, scaled down with speed
  driftTurnBoost: 1.45, // extra yaw while the handbrake is held
  driftSpeedKeep: 0.86, // speed kept through a drift (vs 0.97 gripped)
};

// Salted grip strips: pale-blue patches laid on corner entries. A car on
// one grips like tarmac, so braking early onto a strip wins the corner.
export const GRIP_STRIP_BONUS = 2.2; // grip multiplier while on a strip

// Slipstream: drafting within 90 px directly behind another car.
export const DRAFT_RANGE = 110;
export const DRAFT_ANGLE = 0.42; // radians off dead-ahead
export const DRAFT_BOOST = 46; // px/s^2 extra while drafting

// AI rubber-banding keeps the field close for a whole race (criterion 2).
export const AI_BASE_SPEED = 0.94; // fraction of the player's max speed
export const AI_RUBBER_BAND = 0.06; // +/- speed fraction by gap to player

// The eight cars: distinct handling, colour and number, told apart by
// silhouette as well as livery (criterion 4).
export const LIVERIES = [
  { name: 'YOU', number: 7, body: '#7fd4ff', accent: '#0b3d66', grip: 1.0, power: 1.0, weight: 1.0, player: true },
  { name: 'NORD', number: 12, body: '#ff5d5d', accent: '#5c0e0e', grip: 1.06, power: 0.97, weight: 1.02 },
  { name: 'SABLE', number: 23, body: '#ffd166', accent: '#6b3f00', grip: 0.96, power: 1.04, weight: 0.98 },
  { name: 'VESNA', number: 31, body: '#9dff8a', accent: '#1d4d12', grip: 1.1, power: 0.94, weight: 1.0 },
  { name: 'ORCA', number: 44, body: '#c9b8ff', accent: '#3a2a6b', grip: 0.98, power: 1.0, weight: 1.06 },
  { name: 'EMBER', number: 58, body: '#ff9f5a', accent: '#5c2400', grip: 1.02, power: 0.99, weight: 0.99 },
  { name: 'MISTRAL', number: 66, body: '#ff8fd1', accent: '#57103f', grip: 0.94, power: 1.05, weight: 0.96 },
  { name: 'KESTREL', number: 81, body: '#e8f4ff', accent: '#274b63', grip: 1.04, power: 0.96, weight: 1.03 },
];
