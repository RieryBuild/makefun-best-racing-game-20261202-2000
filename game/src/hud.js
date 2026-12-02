// FROZEN LIGHTHOUSE GP — hud.js
// The heads-up display: position + lap, race time + best lap, speed,
// timing tower, minimap. Shared drawing helpers (roundRect, panel,
// fmtTime) live here too, so the screens module reuses them.
// The HUD stays off the road: corners and edges only, so the track
// itself is never covered (criterion 4).
import { CAR, LAPS_TO_WIN, WORLD_H, WORLD_W } from './config.js';
import { kmh } from './physics.js';

export const VIEW_W = 1280;
export const VIEW_H = 720;

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.max(0, Math.min(255, (n >> 16) + amt));
  const g = Math.max(0, Math.min(255, ((n >> 8) & 255) + amt));
  const b = Math.max(0, Math.min(255, (n & 255) + amt));
  return `rgb(${r}, ${g}, ${b})`;
}

export function fmtTime(ms) {
  if (ms === null || ms === undefined) return '--:--.---';
  const m = Math.floor(ms / 60000);
  const s = Math.floor((ms % 60000) / 1000);
  const mm = Math.floor(ms % 1000);
  return `${m}:${String(s).padStart(2, '0')}.${String(mm).padStart(3, '0')}`;
}

export function panel(ctx, x, y, w, h, alpha) {
  ctx.fillStyle = `rgba(8, 26, 40, ${alpha})`;
  roundRect(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(160, 210, 235, 0.35)';
  ctx.lineWidth = 1;
  ctx.stroke();
}

export function drawHUD(ctx, state, player, order, track) {
  const W = VIEW_W;
  const H = VIEW_H;
  ctx.textBaseline = 'alphabetic';
  // Top-left: position + lap, big and readable at a glance.
  panel(ctx, 16, 14, 208, 92, 0.78);
  ctx.fillStyle = '#fff';
  ctx.font = '800 44px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`P${player.position || 1}`, 32, 58);
  ctx.font = '700 20px system-ui, sans-serif';
  ctx.fillStyle = '#9fd0e8';
  ctx.fillText(`/ ${state.cars.length}`, 108, 56);
  ctx.fillStyle = '#e8f4ff';
  ctx.font = '700 22px system-ui, sans-serif';
  const lapText = player.finished ? 'FINISH' : `LAP ${Math.min(player.lap, LAPS_TO_WIN)}/${LAPS_TO_WIN}`;
  ctx.fillText(lapText, 32, 90);
  if (player.lap === LAPS_TO_WIN && !player.finished) {
    ctx.fillStyle = '#ffd166';
    ctx.font = '800 15px system-ui, sans-serif';
    ctx.fillText('FINAL LAP', 128, 90);
  }
  // Top-right: race time + best lap.
  panel(ctx, W - 236, 14, 220, 116, 0.78);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#9fd0e8';
  ctx.font = '700 15px system-ui, sans-serif';
  ctx.fillText('TIME', W - 32, 38);
  ctx.fillStyle = '#fff';
  ctx.font = '700 24px system-ui, sans-serif';
  ctx.fillText(fmtTime(state.raceMs), W - 32, 64);
  ctx.fillStyle = '#9fd0e8';
  ctx.font = '700 15px system-ui, sans-serif';
  ctx.fillText('BEST LAP', W - 32, 90);
  ctx.fillStyle = '#ffd166';
  ctx.font = '700 18px system-ui, sans-serif';
  ctx.fillText(fmtTime(player.bestLapMs), W - 32, 112);
  // Bottom-right: speed, huge.
  panel(ctx, W - 236, H - 118, 220, 102, 0.78);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#fff';
  ctx.font = '800 56px system-ui, sans-serif';
  ctx.fillText(String(kmh(player)), W - 78, H - 46);
  ctx.fillStyle = '#9fd0e8';
  ctx.font = '700 17px system-ui, sans-serif';
  ctx.fillText('km/h', W - 32, H - 46);
  // Speed bar under the number.
  const frac = Math.min(1, Math.abs(player.speed) / (CAR.maxSpeed * 1.05));
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.fillRect(W - 220, H - 34, 188, 8);
  ctx.fillStyle = player.drafting ? '#ffd166' : '#7fd4ff';
  ctx.fillRect(W - 220, H - 34, 188 * frac, 8);
  if (player.drafting) {
    ctx.fillStyle = '#ffd166';
    ctx.font = '800 14px system-ui, sans-serif';
    ctx.fillText('SLIPSTREAM +', W - 32, H - 96);
  } else if (player.onStrip) {
    ctx.fillStyle = '#8ce1ff';
    ctx.font = '800 14px system-ui, sans-serif';
    ctx.fillText('GRIP STRIP', W - 32, H - 96);
  }
  // Timing tower, right edge, below the clock.
  const towerX = W - 236;
  const ty = 146;
  panel(ctx, towerX, ty, 220, 26 + order.length * 26, 0.72);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#9fd0e8';
  ctx.font = '800 13px system-ui, sans-serif';
  ctx.fillText('TIMING TOWER', towerX + 12, ty + 18);
  order.forEach((car, i) => {
    const y = ty + 26 + i * 26;
    const isPlayer = car === player;
    ctx.fillStyle = isPlayer ? '#ffd166' : '#e8f4ff';
    ctx.font = `${isPlayer ? '800' : '600'} 16px system-ui, sans-serif`;
    ctx.fillText(`${i + 1}`, towerX + 12, y + 14);
    ctx.fillStyle = car.livery.body;
    ctx.fillRect(towerX + 34, y + 3, 14, 12);
    ctx.fillStyle = isPlayer ? '#ffd166' : '#e8f4ff';
    ctx.fillText(car.livery.name, towerX + 56, y + 14);
    ctx.textAlign = 'right';
    const gap = i === 0 ? 'LEADER' : `+${((state.gaps[i] || 0) / 1000).toFixed(1)}s`;
    ctx.fillText(gap, towerX + 208, y + 14);
    ctx.textAlign = 'left';
  });
  // Minimap, bottom-left: the whole crescent + dots.
  const mw = 210;
  const mh = 142;
  const mx = 16;
  const my = H - mh - 16;
  panel(ctx, mx, my, mw, mh, 0.72);
  const sx = mw / WORLD_W;
  const sy = mh / WORLD_H;
  ctx.save();
  ctx.translate(mx, my);
  ctx.strokeStyle = '#2c3a4a';
  ctx.lineWidth = 7;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  track.pts.forEach((p, i) => {
    const x = p[0] * sx;
    const y = p[1] * sy;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  });
  ctx.closePath();
  ctx.stroke();
  ctx.strokeStyle = 'rgba(240,248,255,0.7)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // Lighthouse dot in the middle.
  ctx.fillStyle = '#ffd166';
  ctx.beginPath();
  ctx.arc(track.island.x * sx, track.island.y * sy, 4, 0, Math.PI * 2);
  ctx.fill();
  for (const car of state.cars) {
    ctx.fillStyle = car === player ? '#ffffff' : car.livery.body;
    ctx.beginPath();
    ctx.arc(car.x * sx, car.y * sy, car === player ? 5 : 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(6,24,40,0.7)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  ctx.restore();
  ctx.fillStyle = '#9fd0e8';
  ctx.font = '700 12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('FROZEN LIGHTHOUSE — 3 LAPS', mx + 8, my + mh - 8);
}
