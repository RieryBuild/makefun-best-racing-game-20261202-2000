// FROZEN LIGHTHOUSE GP — track.js
// The lake circuit: a closed loop of control points, smoothed with a
// Catmull-Rom spline into ~600 samples. The loop is a crescent wrapping
// the lighthouse island — two hairpins, a fast north straight, an S-kink
// on the west side. Every lap, sector and off-track question is answered
// from the samples: nearest sample = where the car is on the track.
import { TRACK_HALF_WIDTH, WORLD_H, WORLD_W } from './config.js';

// Control points, clockwise from the start/finish straight (south side).
const CONTROL = [
  [500, 1500], [1050, 1620], [1700, 1640], [2280, 1480],
  [2540, 1080], [2460, 640], [2050, 380], [1500, 300],
  [980, 340], [600, 560], [420, 950], [520, 1300],
];

const SAMPLES_PER_SEGMENT = 50;

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

export function createTrack() {
  const pts = [];
  const n = CONTROL.length;
  for (let i = 0; i < n; i += 1) {
    const p0 = CONTROL[(i - 1 + n) % n];
    const p1 = CONTROL[i];
    const p2 = CONTROL[(i + 1) % n];
    const p3 = CONTROL[(i + 2) % n];
    for (let k = 0; k < SAMPLES_PER_SEGMENT; k += 1) {
      pts.push(catmullRom(p0, p1, p2, p3, k / SAMPLES_PER_SEGMENT));
    }
  }
  const count = pts.length;
  const cum = [0];
  for (let i = 1; i <= count; i += 1) {
    const a = pts[i - 1];
    const b = pts[i % count];
    cum.push(cum[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  const length = cum[count];
  // Heading (tangent) at each sample, for car placement and the AI line.
  const heading = pts.map((_, i) => {
    const a = pts[(i - 1 + count) % count];
    const b = pts[(i + 1) % count];
    return Math.atan2(b[1] - a[1], b[0] - a[0]);
  });
  // Curvature at each sample, smoothed, to find the corner entries.
  const curve = pts.map((_, i) => {
    let h1 = heading[(i - 3 + count) % count];
    let h2 = heading[(i + 3) % count];
    let d = h2 - h1;
    while (d > Math.PI) d -= 2 * Math.PI;
    while (d < -Math.PI) d += 2 * Math.PI;
    return Math.abs(d);
  });
  // Salted grip strips: the four sharpest corners, laid just before the
  // apex so braking early onto a strip wins the corner (criterion 2).
  const strips = [];
  const taken = new Set();
  for (let s = 0; s < 4; s += 1) {
    let best = -1;
    let bestVal = 0;
    for (let i = 0; i < count; i += 1) {
      if (taken.has(i)) continue;
      // Keep strips at least a quarter lap apart.
      let tooClose = false;
      for (const t of taken) {
        const d = Math.min(Math.abs(i - t), count - Math.abs(i - t));
        if (d < count / 4) { tooClose = true; break; }
      }
      if (!tooClose && curve[i] > bestVal) { bestVal = curve[i]; best = i; }
    }
    if (best < 0) break;
    taken.add(best);
    const a = (best - Math.round(count * 0.018) + count) % count;
    const b = (best - Math.round(count * 0.004) + count) % count;
    strips.push({ from: a / count, to: b / count, apex: best / count });
  }

  function nearest(x, y) {
    let best = 0;
    let bestD = Infinity;
    for (let i = 0; i < count; i += 1) {
      const dx = pts[i][0] - x;
      const dy = pts[i][1] - y;
      const d = dx * dx + dy * dy;
      if (d < bestD) { bestD = d; best = i; }
    }
    return { index: best, dist: Math.sqrt(bestD), point: pts[best], heading: heading[best] };
  }

  function pointAt(progress) {
    const f = ((progress % 1) + 1) % 1;
    const i = Math.floor(f * count) % count;
    return { x: pts[i][0], y: pts[i][1], heading: heading[i], index: i };
  }

  function onGripStrip(progress) {
    const f = ((progress % 1) + 1) % 1;
    return strips.some((s) => {
      if (s.from <= s.to) return f >= s.from && f <= s.to;
      return f >= s.from || f <= s.to;
    });
  }

  return {
    pts, count, length, heading, strips,
    halfWidth: TRACK_HALF_WIDTH,
    worldW: WORLD_W, worldH: WORLD_H,
    // The lighthouse island in the middle of the lake, the landmark.
    island: { x: 1400, y: 950, rx: 250, ry: 170 },
    nearest, pointAt, onGripStrip,
    startPoint: pointAt(0),
  };
}
