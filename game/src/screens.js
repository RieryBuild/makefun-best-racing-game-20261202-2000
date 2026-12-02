// FROZEN LIGHTHOUSE GP — screens.js
// The full-screen states: title, paused, results. The in-race HUD lives
// in hud.js; this file owns only the screens that replace the race view.
import { LAPS_TO_WIN } from './config.js';
import { fmtTime, panel, VIEW_H, VIEW_W } from './hud.js';

export function drawTitleScreen(ctx, state) {
  ctx.fillStyle = 'rgba(8, 20, 34, 0.55)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd166';
  ctx.font = '800 26px system-ui, sans-serif';
  ctx.fillText('— A FROZEN-LAKE CIRCUIT RACER —', VIEW_W / 2, 118);
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 84px system-ui, sans-serif';
  ctx.fillText('FROZEN LIGHTHOUSE', VIEW_W / 2, 208);
  ctx.font = '800 84px system-ui, sans-serif';
  ctx.fillStyle = '#7fd4ff';
  ctx.fillText('GRAND PRIX', VIEW_W / 2, 292);
  ctx.fillStyle = '#e8f4ff';
  ctx.font = '600 21px system-ui, sans-serif';
  ctx.fillText('3 laps · 8 cars · ice physics · salted grip strips · slipstream', VIEW_W / 2, 336);
  ctx.fillStyle = '#9fd0e8';
  ctx.font = '600 18px system-ui, sans-serif';
  ctx.fillText('WASD / arrows to drive · SPACE to drift · brake early onto the pale grip strips', VIEW_W / 2, 368);
  ctx.fillText('Draft the car ahead for a slipstream boost · first across the line after 3 laps wins', VIEW_W / 2, 394);
  const pulse = 0.65 + 0.35 * Math.sin(state.timeSec * 3.2);
  ctx.fillStyle = `rgba(255, 209, 102, ${pulse})`;
  ctx.font = '800 30px system-ui, sans-serif';
  ctx.fillText('CLICK OR PRESS ENTER TO RACE', VIEW_W / 2, 452);
  ctx.fillStyle = '#9fd0e8';
  ctx.font = '600 16px system-ui, sans-serif';
  if (state.bestMs > 0) ctx.fillText(`Best race: ${fmtTime(state.bestMs)}`, VIEW_W / 2, 500);
  ctx.fillStyle = 'rgba(232, 244, 255, 0.75)';
  ctx.font = '600 15px system-ui, sans-serif';
  ctx.fillText('P pause · R restart · M mute', VIEW_W / 2, 640);
}

export function drawPausedCard(ctx) {
  ctx.fillStyle = 'rgba(8, 20, 34, 0.6)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff';
  ctx.font = '800 64px system-ui, sans-serif';
  ctx.fillText('PAUSED', VIEW_W / 2, 340);
  ctx.fillStyle = '#9fd0e8';
  ctx.font = '600 20px system-ui, sans-serif';
  ctx.fillText('P — resume · R — restart · M — mute', VIEW_W / 2, 384);
}

export function drawResultsScreen(ctx, state) {
  ctx.fillStyle = 'rgba(8, 20, 34, 0.72)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const player = state.player;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd166';
  ctx.font = '800 30px system-ui, sans-serif';
  ctx.fillText(player.position === 1 ? 'YOU WIN THE LIGHTHOUSE!' : `FINISH — P${player.position}`, VIEW_W / 2, 108);
  ctx.fillStyle = '#fff';
  ctx.font = '700 22px system-ui, sans-serif';
  ctx.fillText(`Race time ${fmtTime(state.raceMs)}   ·   Best lap ${fmtTime(player.bestLapMs)}`, VIEW_W / 2, 148);
  // Podium rows.
  const rows = state.order.slice(0, 5);
  let y = 200;
  rows.forEach((car, i) => {
    const isPlayer = car === player;
    panel(ctx, VIEW_W / 2 - 300, y, 600, 52, isPlayer ? 0.92 : 0.6);
    ctx.textAlign = 'left';
    ctx.fillStyle = isPlayer ? '#ffd166' : '#e8f4ff';
    ctx.font = '800 24px system-ui, sans-serif';
    ctx.fillText(`${i + 1}`, VIEW_W / 2 - 282, y + 35);
    ctx.fillStyle = car.livery.body;
    ctx.fillRect(VIEW_W / 2 - 246, y + 14, 22, 22);
    ctx.fillStyle = isPlayer ? '#ffd166' : '#fff';
    ctx.font = '700 22px system-ui, sans-serif';
    ctx.fillText(`${car.livery.name}  #${car.livery.number}`, VIEW_W / 2 - 214, y + 35);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#9fd0e8';
    ctx.font = '600 18px system-ui, sans-serif';
    ctx.fillText(car.finishMs !== null ? fmtTime(car.finishMs) : `LAP ${car.lap}/${LAPS_TO_WIN}`, VIEW_W / 2 + 282, y + 35);
    y += 64;
  });
  ctx.textAlign = 'center';
  const pulse = 0.65 + 0.35 * Math.sin(state.timeSec * 3.2);
  ctx.fillStyle = `rgba(255, 209, 102, ${pulse})`;
  ctx.font = '800 24px system-ui, sans-serif';
  ctx.fillText('PRESS R TO RACE AGAIN', VIEW_W / 2, y + 40);
}
