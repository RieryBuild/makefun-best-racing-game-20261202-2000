// FROZEN LIGHTHOUSE GP — render.js
// Everything the eye sees. The lake, track, island and stands are painted
// once onto an offscreen layer; each frame draws that layer, then the
// living things (skid marks, spray, cars, lighthouse beam, snowfall) and
// the HUD. The HUD stays off the road: corners and edges only, so the
// track itself is never covered (criterion 4).
import { CAR, WORLD_H, WORLD_W } from './config.js';
import { kmh } from './physics.js';
import { drawHUD, roundRect, shade, VIEW_H, VIEW_W } from './hud.js';
import { drawPausedCard, drawResultsScreen, drawTitleScreen } from './screens.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_COUNTDOWN = 'countdown';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

function hash2(x, y) {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
}

function drawCarBody(ctx, car) {
  const L = CAR.length;
  const W = CAR.width;
  const body = car.livery.body;
  const accent = car.livery.accent;
  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.rotate(car.heading);
  // Shadow on the ice.
  ctx.fillStyle = 'rgba(4, 20, 34, 0.35)';
  roundRect(ctx, -L / 2 + 3, -W / 2 + 4, L, W, 9);
  ctx.fill();
  // Wheels: four dark blocks, front pair turned with the steering.
  ctx.fillStyle = '#10151c';
  const steerAngle = (car.steer || 0) * 0.42;
  for (const [wx, wy, front] of [[L * 0.32, -W / 2 - 2, true], [L * 0.32, W / 2 - 2, true], [-L * 0.32, -W / 2 - 2, false], [-L * 0.32, W / 2 - 2, false]]) {
    ctx.save();
    ctx.translate(wx, wy);
    if (front) ctx.rotate(steerAngle);
    roundRect(ctx, -7, -3.5, 14, 7, 2);
    ctx.fill();
    ctx.restore();
  }
  // Body: tapered nose, wide tail — a silhouette, not a box.
  const grad = ctx.createLinearGradient(0, -W / 2, 0, W / 2);
  grad.addColorStop(0, shade(body, 28));
  grad.addColorStop(0.5, body);
  grad.addColorStop(1, shade(body, -24));
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(L / 2, -W * 0.22);
  ctx.quadraticCurveTo(L / 2 + 4, 0, L / 2, W * 0.22);
  ctx.lineTo(L * 0.18, W / 2);
  ctx.quadraticCurveTo(-L / 2, W / 2, -L / 2, W * 0.32);
  ctx.lineTo(-L / 2, -W * 0.32);
  ctx.quadraticCurveTo(-L / 2, -W / 2, L * 0.18, -W / 2);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(6, 24, 40, 0.55)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // Livery stripe down the centre.
  ctx.fillStyle = accent;
  ctx.fillRect(-L * 0.28, -2.5, L * 0.55, 5);
  // Cabin: dark glass, set back from the nose.
  ctx.fillStyle = '#0d1f2e';
  roundRect(ctx, -L * 0.08, -W * 0.32, L * 0.3, W * 0.64, 6);
  ctx.fill();
  ctx.fillStyle = 'rgba(190, 230, 255, 0.5)';
  roundRect(ctx, -L * 0.06, -W * 0.32, L * 0.08, W * 0.64, 5);
  ctx.fill();
  // Rear wing — taller on the odd-numbered cars, lower on the even ones.
  const wingH = car.livery.number % 2 === 1 ? 7 : 5;
  ctx.fillStyle = accent;
  ctx.fillRect(-L / 2 - 3, -W / 2 - 1, 5, W + 2);
  ctx.fillStyle = shade(accent, 30);
  ctx.fillRect(-L / 2 - 3, -W / 2 - 1, 5, wingH);
  // Headlights.
  ctx.fillStyle = '#fff6c9';
  ctx.beginPath();
  ctx.arc(L / 2 - 2, -W * 0.26, 2.6, 0, Math.PI * 2);
  ctx.arc(L / 2 - 2, W * 0.26, 2.6, 0, Math.PI * 2);
  ctx.fill();
  // Number roundel on the roof.
  ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
  ctx.beginPath();
  ctx.arc(L * 0.06, 0, 8.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#0b2233';
  ctx.font = 'bold 10px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(car.livery.number), L * 0.06, 0.5);
  ctx.restore();
}

export function createRenderer(canvas, track, random) {
  const ctx = canvas.getContext('2d');
  canvas.width = VIEW_W;
  canvas.height = VIEW_H;
  // ---- static world layer, painted once --------------------------------
  const layer = document.createElement('canvas');
  layer.width = WORLD_W;
  layer.height = WORLD_H;
  const l = layer.getContext('2d');
  paintLake(l, track, random);
  paintTrack(l, track);
  paintIsland(l, track);
  paintScenery(l, track, random);

  const skidMarks = [];
  const spray = [];
  const flakes = [];
  for (let i = 0; i < 90; i += 1) {
    flakes.push({ x: random.next() * VIEW_W, y: random.next() * VIEW_H, s: 0.8 + random.next() * 1.8, v: 12 + random.next() * 26 });
  }

  function paintLake(g, tr, rnd) {
    const grad = g.createLinearGradient(0, 0, WORLD_W, WORLD_H);
    grad.addColorStop(0, '#bfe3f2');
    grad.addColorStop(0.45, '#9fd0e8');
    grad.addColorStop(1, '#7fb8d9');
    g.fillStyle = grad;
    g.fillRect(0, 0, WORLD_W, WORLD_H);
    // Frozen cracks: thin pale lines radiating across the lake.
    g.strokeStyle = 'rgba(255, 255, 255, 0.5)';
    g.lineWidth = 1.4;
    for (let i = 0; i < 70; i += 1) {
      let x = rnd.next() * WORLD_W;
      let y = rnd.next() * WORLD_H;
      g.beginPath();
      g.moveTo(x, y);
      for (let k = 0; k < 4; k += 1) {
        x += (rnd.next() - 0.5) * 260;
        y += (rnd.next() - 0.5) * 180;
        g.lineTo(x, y);
      }
      g.stroke();
    }
    // Snow drifts: soft white blobs, denser near the edges.
    for (let i = 0; i < 160; i += 1) {
      const x = rnd.next() * WORLD_W;
      const y = rnd.next() * WORLD_H;
      const r = 18 + rnd.next() * 60;
      const dg = g.createRadialGradient(x, y, 0, x, y, r);
      dg.addColorStop(0, 'rgba(255,255,255,0.55)');
      dg.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = dg;
      g.beginPath();
      g.arc(x, y, r, 0, Math.PI * 2);
      g.fill();
    }
  }

  function paintTrack(g, tr) {
    const pts = tr.pts;
    const n = tr.count;
    // Kerbs: red/white blocks along both edges.
    for (const side of [-1, 1]) {
      for (let i = 0; i < n; i += 8) {
        const a = pts[i];
        const b = pts[(i + 8) % n];
        const h = tr.heading[i];
        const nx = -Math.sin(h) * side;
        const ny = Math.cos(h) * side;
        g.strokeStyle = (Math.floor(i / 8) % 2 === 0) ? '#d8443c' : '#f4f6f8';
        g.lineWidth = 10;
        g.beginPath();
        g.moveTo(a[0] + nx * (tr.halfWidth + 2), a[1] + ny * (tr.halfWidth + 2));
        g.lineTo(b[0] + nx * (tr.halfWidth + 2), b[1] + ny * (tr.halfWidth + 2));
        g.stroke();
      }
    }
    // Asphalt: dark slate-blue with an icy sheen.
    g.strokeStyle = '#2c3a4a';
    g.lineWidth = tr.halfWidth * 2;
    g.lineJoin = 'round';
    g.lineCap = 'round';
    g.beginPath();
    pts.forEach((p, i) => { if (i === 0) g.moveTo(p[0], p[1]); else g.lineTo(p[0], p[1]); });
    g.closePath();
    g.stroke();
    g.strokeStyle = 'rgba(160, 200, 225, 0.16)';
    g.lineWidth = tr.halfWidth * 2 - 26;
    g.beginPath();
    pts.forEach((p, i) => { if (i === 0) g.moveTo(p[0], p[1]); else g.lineTo(p[0], p[1]); });
    g.closePath();
    g.stroke();
    // Centre dashed line.
    g.strokeStyle = 'rgba(240, 248, 255, 0.75)';
    g.lineWidth = 4;
    g.setLineDash([26, 34]);
    g.beginPath();
    pts.forEach((p, i) => { if (i === 0) g.moveTo(p[0], p[1]); else g.lineTo(p[0], p[1]); });
    g.closePath();
    g.stroke();
    g.setLineDash([]);
    // Edge lines.
    for (const side of [-1, 1]) {
      g.strokeStyle = 'rgba(244, 246, 248, 0.85)';
      g.lineWidth = 5;
      g.beginPath();
      pts.forEach((p, i) => {
        const h = tr.heading[i];
        const x = p[0] - Math.sin(h) * side * (tr.halfWidth - 8);
        const y = p[1] + Math.cos(h) * side * (tr.halfWidth - 8);
        if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
      });
      g.closePath();
      g.stroke();
    }
    // Salted grip strips: pale cyan patches on corner entries.
    for (const s of tr.strips) {
      const i0 = Math.floor(s.from * n);
      const i1 = Math.floor(s.to * n);
      g.fillStyle = 'rgba(140, 225, 255, 0.5)';
      for (let k = 0; k < 26; k += 1) {
        const i = (i0 + Math.floor((i1 - i0 + n) % n * k / 25)) % n;
        const p = pts[i];
        const h = tr.heading[i];
        const nx = -Math.sin(h);
        const ny = Math.cos(h);
        g.beginPath();
        g.arc(p[0] + nx * (hash2(i, 3) - 0.5) * 120, p[1] + ny * (hash2(i, 3) - 0.5) * 120, 7 + hash2(i, 7) * 9, 0, Math.PI * 2);
        g.fill();
      }
    }
    // Start/finish: checkered band across the track at sample 0.
    const s0 = pts[0];
    const h0 = tr.heading[0];
    // Chequered band spans the full width: paint it as a rotated strip.
    g.save();
    g.translate(s0[0], s0[1]);
    g.rotate(h0 + Math.PI / 2);
    for (let x = -tr.halfWidth; x < tr.halfWidth; x += 16) {
      for (let y = -14; y < 14; y += 14) {
        g.fillStyle = ((Math.floor(x / 16) + Math.floor(y / 14)) % 2 === 0) ? '#111418' : '#f8fafc';
        g.fillRect(x, y, 16, 14);
      }
    }
    g.restore();
  }

  function paintIsland(g, tr) {
    const isl = tr.island;
    // Rocky shore ring.
    g.fillStyle = '#5d6b74';
    g.beginPath();
    g.ellipse(isl.x, isl.y, isl.rx + 26, isl.ry + 22, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#e8f2f7';
    g.beginPath();
    g.ellipse(isl.x, isl.y, isl.rx + 8, isl.ry + 6, 0, 0, Math.PI * 2);
    g.fill();
    // Snowy island top with pines.
    g.fillStyle = '#dfeef5';
    g.beginPath();
    g.ellipse(isl.x, isl.y, isl.rx, isl.ry, 0, 0, Math.PI * 2);
    g.fill();
    for (let i = 0; i < 14; i += 1) {
      const a = hash2(i, 11) * Math.PI * 2;
      const r = 40 + hash2(i, 23) * 150;
      const px = isl.x + Math.cos(a) * r * 1.1;
      const py = isl.y + Math.sin(a) * r * 0.7;
      if (Math.hypot(px - isl.x, py - isl.y - 30) < 46) continue;
      drawPine(g, px, py, 22 + hash2(i, 5) * 16);
    }
    // The lighthouse: white-and-amber tower, the landmark.
    const lx = isl.x;
    const ly = isl.y - 34;
    g.fillStyle = '#20262e';
    g.beginPath();
    g.ellipse(lx, ly + 58, 46, 12, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#f4ede0';
    g.beginPath();
    g.moveTo(lx - 22, ly + 52);
    g.lineTo(lx - 13, ly - 46);
    g.lineTo(lx + 13, ly - 46);
    g.lineTo(lx + 22, ly + 52);
    g.closePath();
    g.fill();
    g.fillStyle = '#e07840';
    g.fillRect(lx - 19, ly + 18, 38, 14);
    g.fillRect(lx - 15, ly - 18, 30, 12);
    g.fillStyle = '#1c2733';
    g.beginPath();
    g.arc(lx, ly - 56, 15, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#ffd166';
    g.beginPath();
    g.arc(lx, ly - 56, 10, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#1c2733';
    g.beginPath();
    g.moveTo(lx - 16, ly - 66);
    g.lineTo(lx, ly - 82);
    g.lineTo(lx + 16, ly - 66);
    g.closePath();
    g.fill();
  }

  function drawPine(g, x, y, h) {
    g.fillStyle = '#1e4d38';
    g.beginPath();
    g.moveTo(x, y - h);
    g.lineTo(x - h * 0.42, y);
    g.lineTo(x + h * 0.42, y);
    g.closePath();
    g.fill();
    g.fillStyle = '#2a6b4e';
    g.beginPath();
    g.moveTo(x, y - h * 0.72);
    g.lineTo(x - h * 0.3, y - h * 0.2);
    g.lineTo(x + h * 0.3, y - h * 0.2);
    g.closePath();
    g.fill();
    g.fillStyle = '#eef6fa';
    g.beginPath();
    g.moveTo(x, y - h);
    g.lineTo(x - h * 0.12, y - h * 0.72);
    g.lineTo(x + h * 0.12, y - h * 0.72);
    g.closePath();
    g.fill();
    g.fillStyle = '#4a3220';
    g.fillRect(x - 2, y, 4, 7);
  }

  function paintScenery(g, tr, rnd) {
    // Pine forest ringing the lake.
    for (let i = 0; i < 130; i += 1) {
      const x = 30 + rnd.next() * (WORLD_W - 60);
      const y = 30 + rnd.next() * (WORLD_H - 60);
      const near = tr.nearest(x, y);
      if (near.dist < tr.halfWidth + 90) continue;
      const isl = tr.island;
      if (Math.hypot((x - isl.x) / (isl.rx + 60), (y - isl.y) / (isl.ry + 60)) < 1) continue;
      drawPine(g, x, y, 26 + rnd.next() * 30);
    }
    // Tyre stacks guarding the hairpins.
    for (const p of [0.16, 0.38, 0.62, 0.86]) {
      const pt = tr.pointAt(p);
      for (const side of [-1, 1]) {
        const nx = -Math.sin(pt.heading) * side;
        const ny = Math.cos(pt.heading) * side;
        for (let k = -2; k <= 2; k += 1) {
          const tx = pt.x + nx * (tr.halfWidth + 26) + Math.cos(pt.heading) * k * 26;
          const ty = pt.y + ny * (tr.halfWidth + 26) + Math.sin(pt.heading) * k * 26;
          g.fillStyle = '#1a2027';
          g.beginPath(); g.arc(tx, ty, 12, 0, Math.PI * 2); g.fill();
          g.fillStyle = '#2c3844';
          g.beginPath(); g.arc(tx, ty, 7, 0, Math.PI * 2); g.fill();
        }
      }
    }
    // Grandstand on the south straight, outside the track.
    const sp = tr.pointAt(0.02);
    const gx = sp.x + Math.sin(sp.heading) * (tr.halfWidth + 130);
    const gy = sp.y - Math.cos(sp.heading) * (tr.halfWidth + 130);
    g.save();
    g.translate(gx, gy);
    g.rotate(sp.heading);
    g.fillStyle = '#31424f';
    roundRect(g, -190, -46, 380, 92, 8);
    g.fill();
    for (let r = 0; r < 4; r += 1) {
      for (let c = 0; c < 22; c += 1) {
        g.fillStyle = ['#ff5d5d', '#ffd166', '#7fd4ff', '#f4f6f8'][(r + c) % 4];
        g.fillRect(-180 + c * 17, -38 + r * 20, 11, 13);
      }
    }
    g.fillStyle = '#e07840';
    g.fillRect(-190, -58, 380, 14);
    g.fillStyle = '#fff';
    g.font = 'bold 12px system-ui, sans-serif';
    g.textAlign = 'center';
    g.fillText('FROZEN LIGHTHOUSE GP', 0, -46);
    g.restore();
  }

  function addSkid(car) {
    if (car.skid < 0.45) return;
    const bx = car.x - Math.cos(car.heading) * 20;
    const by = car.y - Math.sin(car.heading) * 20;
    skidMarks.push({ x: bx, y: by, a: car.heading, life: 1 });
    if (skidMarks.length > 500) skidMarks.splice(0, skidMarks.length - 500);
  }

  function addSpray(car, dt) {
    if (car.skid < 0.3 && !car.offTrack) return;
    for (let i = 0; i < 2; i += 1) {
      const bx = car.x - Math.cos(car.heading) * 22 + (random.next() - 0.5) * 14;
      const by = car.y - Math.sin(car.heading) * 22 + (random.next() - 0.5) * 14;
      spray.push({
        x: bx, y: by,
        vx: -car.vx * 0.25 + (random.next() - 0.5) * 90,
        vy: -car.vy * 0.25 + (random.next() - 0.5) * 90,
        life: 0.7 + random.next() * 0.5, age: 0, r: 3 + random.next() * 5,
      });
    }
    if (spray.length > 320) spray.splice(0, spray.length - 320);
  }

  function drawAurora(g, t) {
    // Dusk aurora ribbons across the top of the frame (title + cover).
    const bands = [
      { y: 60, amp: 46, col: 'rgba(110, 255, 190, 0.28)', speed: 0.11 },
      { y: 130, amp: 60, col: 'rgba(127, 212, 255, 0.22)', speed: 0.07 },
      { y: 200, amp: 40, col: 'rgba(190, 140, 255, 0.16)', speed: 0.15 },
    ];
    for (const b of bands) {
      g.beginPath();
      g.moveTo(0, b.y);
      for (let x = 0; x <= VIEW_W; x += 32) {
        g.lineTo(x, b.y + Math.sin(x / 260 + t * b.speed) * b.amp + Math.sin(x / 90 - t * 0.05) * 14);
      }
      g.lineTo(VIEW_W, b.y + 190);
      g.lineTo(0, b.y + 190);
      g.closePath();
      g.fillStyle = b.col;
      g.fill();
    }
  }

  function drawCountdown(g, step, frac) {
    const cx = VIEW_W / 2;
    const cy = 190;
    g.fillStyle = 'rgba(8, 26, 40, 0.85)';
    roundRect(g, cx - 150, cy - 44, 300, 88, 14);
    g.fill();
    for (let i = 0; i < 3; i += 1) {
      g.beginPath();
      g.arc(cx - 84 + i * 84, cy, 30, 0, Math.PI * 2);
      g.fillStyle = i < step ? '#ff3b30' : '#2c3a4a';
      if (i === step - 1 && frac < 0.5) g.fillStyle = '#ff6b60';
      g.fill();
      g.strokeStyle = 'rgba(255,255,255,0.25)';
      g.lineWidth = 2;
      g.stroke();
    }
    if (step >= 3) {
      g.fillStyle = '#7dff9e';
      g.font = '800 64px system-ui, sans-serif';
      g.textAlign = 'center';
      g.fillText('GO!', cx, cy + 130);
    }
  }

  return {
    VIEW_W, VIEW_H,
    addSkid, addSpray,
    render(state, dt) {
      const player = state.player;
      const t = state.timeSec;
      ctx.clearRect(0, 0, VIEW_W, VIEW_H);
      // Sky: dusk gradient behind everything (title + overview shots).
      const sky = ctx.createLinearGradient(0, 0, 0, VIEW_H);
      sky.addColorStop(0, '#1b2a4a');
      sky.addColorStop(0.45, '#274b63');
      sky.addColorStop(1, '#0e1c2c');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
      drawAurora(ctx, t);
      // Camera: overview for title/cover, chase for play.
      let camX, camY, zoom;
      if (state.overview) {
        zoom = 0.42;
        camX = WORLD_W / 2;
        camY = WORLD_H / 2 + 40;
      } else {
        zoom = state.zoom || 0.85;
        camX = player.x;
        camY = player.y;
      }
      const vw = VIEW_W / zoom;
      const vh = VIEW_H / zoom;
      ctx.save();
      ctx.translate(VIEW_W / 2, VIEW_H / 2);
      ctx.scale(zoom, zoom);
      ctx.translate(-camX, -camY);
      ctx.drawImage(layer, 0, 0);
      // Skid marks fade slowly.
      for (let i = skidMarks.length - 1; i >= 0; i -= 1) {
        const m = skidMarks[i];
        m.life -= dt * 0.12;
        if (m.life <= 0) { skidMarks.splice(i, 1); continue; }
        ctx.save();
        ctx.translate(m.x, m.y);
        ctx.rotate(m.a);
        ctx.fillStyle = `rgba(12, 20, 28, ${0.4 * m.life})`;
        ctx.fillRect(-14, -3, 28, 3);
        ctx.fillRect(-14, 3, 28, 3);
        ctx.restore();
      }
      // Snow spray.
      for (let i = spray.length - 1; i >= 0; i -= 1) {
        const p = spray[i];
        p.age += dt;
        if (p.age >= p.life) { spray.splice(i, 1); continue; }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        const a = 0.75 * (1 - p.age / p.life);
        ctx.fillStyle = `rgba(240, 248, 255, ${a})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r * (1 + p.age), 0, Math.PI * 2);
        ctx.fill();
      }
      // Cars, furthest first so the player draws on top.
      const sorted = [...state.cars].sort((a, b) => (a === player ? 1 : b === player ? -1 : 0));
      for (const car of sorted) {
        // Speed lines behind a fast car.
        if (Math.abs(car.speed) > 380) {
          ctx.strokeStyle = 'rgba(255,255,255,0.35)';
          ctx.lineWidth = 2;
          const bx = Math.cos(car.heading);
          const by = Math.sin(car.heading);
          for (let k = 0; k < 3; k += 1) {
            const off = (hash2(k, Math.floor(t * 24)) - 0.5) * 40;
            const nx = -by * off;
            const ny = bx * off;
            ctx.beginPath();
            ctx.moveTo(car.x - bx * 34 + nx, car.y - by * 34 + ny);
            ctx.lineTo(car.x - bx * (34 + Math.abs(car.speed) * 0.09) + nx, car.y - by * (34 + Math.abs(car.speed) * 0.09) + ny);
            ctx.stroke();
          }
        }
        // Headlight cones in the dark.
        ctx.save();
        ctx.translate(car.x, car.y);
        ctx.rotate(car.heading);
        const beam = ctx.createLinearGradient(0, 0, 150, 0);
        beam.addColorStop(0, 'rgba(255, 246, 201, 0.20)');
        beam.addColorStop(1, 'rgba(255, 246, 201, 0)');
        ctx.fillStyle = beam;
        ctx.beginPath();
        ctx.moveTo(20, -8);
        ctx.lineTo(150, -42);
        ctx.lineTo(150, 42);
        ctx.lineTo(20, 8);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
        drawCarBody(ctx, car);
      }
      // Lighthouse beam, rotating slowly over the lake.
      const isl = track.island;
      const beamAngle = t * 0.5;
      ctx.save();
      ctx.translate(isl.x, isl.y - 56);
      ctx.rotate(beamAngle);
      const beamGrad = ctx.createLinearGradient(0, 0, 700, 0);
      beamGrad.addColorStop(0, 'rgba(255, 209, 102, 0.30)');
      beamGrad.addColorStop(1, 'rgba(255, 209, 102, 0)');
      ctx.fillStyle = beamGrad;
      ctx.beginPath();
      ctx.moveTo(0, -16);
      ctx.lineTo(700, -90);
      ctx.lineTo(700, 90);
      ctx.lineTo(0, 16);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      ctx.restore();
      // Snowfall over the frame.
      ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
      for (const f of flakes) {
        f.y += f.v * dt;
        f.x += Math.sin(t * 0.8 + f.y / 60) * 0.4;
        if (f.y > VIEW_H + 4) { f.y = -4; f.x = random.next() * VIEW_W; }
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.s, 0, Math.PI * 2);
        ctx.fill();
      }
      // Speed vignette at full throttle.
      if (state.screen === SCREEN_PLAY && Math.abs(player.speed) > 460) {
        const vg = ctx.createRadialGradient(VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.42, VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.75);
        vg.addColorStop(0, 'rgba(6, 18, 30, 0)');
        vg.addColorStop(1, 'rgba(6, 18, 30, 0.42)');
        ctx.fillStyle = vg;
        ctx.fillRect(0, 0, VIEW_W, VIEW_H);
      }
      // HUD + screens.
      if (state.screen === SCREEN_PLAY || state.screen === SCREEN_COUNTDOWN || state.screen === SCREEN_PAUSED) {
        drawHUD(ctx, state, player, state.order, track);
      }
      if (state.screen === SCREEN_COUNTDOWN) {
        drawCountdown(ctx, state.countStep, state.countFrac);
      }
      if (state.screen === SCREEN_TITLE) drawTitleScreen(ctx, state);
      if (state.screen === SCREEN_PAUSED) drawPausedCard(ctx);
      if (state.screen === SCREEN_OVER) drawResultsScreen(ctx, state);
      if (state.flash) {
        ctx.fillStyle = `rgba(255, 255, 255, ${state.flash})`;
        ctx.fillRect(0, 0, VIEW_W, VIEW_H);
      }
    },
  };

}
