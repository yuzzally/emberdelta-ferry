// HUD for Emberdelta Ferry: the task card with live distance, the minimap
// with the gold route, status bars, message banner, full map, pause and
// the win screen. Big type throughout, readable at a glance in a screenshot.

import { COLORS, PEARLS_TOTAL, TASKS_TOTAL, WORLD } from './config.js';
import { currentTask, formatTime, gradeFor, taskDistance } from './sim.js';
import { roundRect } from './render.js';

const FONT = '"Trebuchet MS", Verdana, sans-serif';

function panel(ctx, x, y, w, h, fill = 'rgba(7,44,54,0.88)') {
  ctx.fillStyle = fill;
  ctx.strokeStyle = 'rgba(255,224,138,0.85)';
  ctx.lineWidth = 2.5;
  roundRect(ctx, x, y, w, h, 16);
  ctx.fill();
  ctx.stroke();
}

export function drawHud(ctx, game, view) {
  drawTitleChip(ctx, game);
  drawTaskCard(ctx, game);
  drawMinimap(ctx, game, view);
  drawStatus(ctx, game, view);
  drawCompass(ctx, game, view);
  if (game.message && game.time < game.messageUntil && game.state === 'playing') {
    drawBanner(ctx, game, view);
  }
  if (game.showMap) drawFullMap(ctx, game, view);
  if (game.state === 'paused') drawPaused(ctx, game, view);
  if (game.state === 'won') drawWin(ctx, game, view);
}

function drawTitleChip(ctx, game) {
  panel(ctx, 18, 16, 356, 58);
  ctx.fillStyle = COLORS.gold;
  ctx.font = `800 27px ${FONT}`;
  ctx.textBaseline = 'middle';
  ctx.fillText('EMBERDELTA FERRY', 38, 38);
  ctx.fillStyle = '#cfe8dd';
  ctx.font = `600 15px ${FONT}`;
  ctx.fillText(`seed ${game.seed}  -  delta of 14 lantern villages`, 38, 60);
}

function drawTaskCard(ctx, game) {
  const x = 18;
  const y = 88;
  const w = 408;
  const h = 132;
  panel(ctx, x, y, w, h, 'rgba(255,247,224,0.96)');
  const task = currentTask(game);
  const done = game.state === 'won';
  ctx.fillStyle = '#b5762a';
  ctx.font = `800 17px ${FONT}`;
  ctx.textBaseline = 'middle';
  ctx.fillText(done ? 'COMPLETE' : `TASK ${game.taskIndex + 1} OF ${TASKS_TOTAL}`, x + 20, y + 24);
  // Ten lantern pips showing chain progress.
  for (let i = 0; i < TASKS_TOTAL; i++) {
    const px = x + w - 24 - (TASKS_TOTAL - 1 - i) * 22;
    ctx.fillStyle = i < game.deliveries ? COLORS.gold : i === game.taskIndex && !done ? '#ff9d3c' : '#d8c9a3';
    ctx.strokeStyle = '#8a5a1d';
    ctx.lineWidth = 1.6;
    roundRect(ctx, px - 7, y + 14, 14, 19, 5);
    ctx.fill();
    ctx.stroke();
  }
  ctx.fillStyle = COLORS.ink;
  ctx.font = `800 27px ${FONT}`;
  const headline = done ? 'The Dawn Lantern burns' : `Deliver to ${task.landmark.name}`;
  ctx.fillText(headline, x + 20, y + 58);
  ctx.fillStyle = '#4a5a52';
  ctx.font = `600 18px ${FONT}`;
  const cargo = done ? 'Every village glows tonight.' : `Carrying ${task.cargo}`;
  ctx.fillText(cargo, x + 20, y + 88);
  ctx.fillStyle = '#0f7d86';
  ctx.font = `800 20px ${FONT}`;
  const foot = done
    ? `Score ${game.score.toLocaleString('en-US')}`
    : `${taskDistance(game)} paces  -  follow the gold route`;
  ctx.fillText(foot, x + 20, y + 114);
}

export function minimapRect(view) {
  const w = 308;
  const h = Math.round((w * WORLD.h) / WORLD.w);
  return { x: view.w - w - 18, y: 16, w, h };
}

function drawMinimap(ctx, game, view) {
  const r = minimapRect(view);
  panel(ctx, r.x - 8, r.y - 8, r.w + 16, r.h + 44);
  ctx.save();
  roundRect(ctx, r.x, r.y, r.w, r.h, 10);
  ctx.clip();
  ctx.fillStyle = '#0d5a6b';
  ctx.fillRect(r.x, r.y, r.w, r.h);
  const sx = (wx) => r.x + (wx / WORLD.w) * r.w;
  const sy = (wy) => r.y + (wy / WORLD.h) * r.h;
  // Bridges under islands, then island blobs.
  ctx.strokeStyle = 'rgba(232,217,174,0.75)';
  ctx.lineWidth = 2.4;
  for (const b of game.world.bridges) {
    ctx.beginPath();
    ctx.moveTo(sx(b.a.x), sy(b.a.y));
    ctx.lineTo(sx(b.b.x), sy(b.b.y));
    ctx.stroke();
  }
  for (const lm of game.world.landmarks) {
    ctx.fillStyle = lm.discovered ? '#69b96f' : '#3d7d68';
    ctx.beginPath();
    ctx.ellipse(sx(lm.x), sy(lm.y), (lm.rx / WORLD.w) * r.w * 0.78, (lm.ry / WORLD.h) * r.h * 0.78, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff7e0';
    ctx.beginPath();
    ctx.arc(sx(lm.x), sy(lm.y), 3.2, 0, Math.PI * 2);
    ctx.fill();
  }
  // Gold route on the map, keeper to target.
  if (game.state !== 'won') {
    const lm = currentTask(game).landmark;
    ctx.strokeStyle = COLORS.gold;
    ctx.lineWidth = 4;
    ctx.setLineDash([2, 9]);
    ctx.lineCap = 'round';
    ctx.lineDashOffset = -game.time * 26;
    ctx.beginPath();
    ctx.moveTo(sx(game.player.x), sy(game.player.y));
    ctx.quadraticCurveTo(
      sx((game.player.x + lm.x) / 2),
      sy((game.player.y + lm.y) / 2 - 120),
      sx(lm.x),
      sy(lm.y),
    );
    ctx.stroke();
    ctx.setLineDash([]);
    const pulse = 9 + Math.sin(game.time * 4) * 2.5;
    ctx.strokeStyle = COLORS.gold;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(sx(lm.x), sy(lm.y), pulse, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = COLORS.gold;
    ctx.beginPath();
    ctx.arc(sx(lm.x), sy(lm.y), 5.5, 0, Math.PI * 2);
    ctx.fill();
  }
  if (game.waypoint) {
    ctx.fillStyle = '#ff5d47';
    ctx.beginPath();
    ctx.arc(sx(game.waypoint.x), sy(game.waypoint.y), 5, 0, Math.PI * 2);
    ctx.fill();
  }
  // Ferry marker, then the keeper arrow on top.
  const f = game.ferry;
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#0a4a52';
  ctx.lineWidth = 2;
  ctx.save();
  ctx.translate(sx(f.x), sy(f.y));
  ctx.rotate(f.angle);
  ctx.beginPath();
  ctx.moveTo(11, 0);
  ctx.lineTo(-8, -6);
  ctx.lineTo(-4, 0);
  ctx.lineTo(-8, 6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  const p = game.player;
  ctx.fillStyle = '#ff5d47';
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2.5;
  ctx.save();
  ctx.translate(sx(p.x), sy(p.y));
  ctx.rotate(p.facing);
  ctx.beginPath();
  ctx.moveTo(13, 0);
  ctx.lineTo(-9, -8);
  ctx.lineTo(-4, 0);
  ctx.lineTo(-9, 8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  ctx.restore();
  ctx.fillStyle = '#fff7e0';
  ctx.font = `800 16px ${FONT}`;
  ctx.textBaseline = 'middle';
  ctx.fillText('DELTA MAP', r.x + 4, r.y + r.h + 20);
  ctx.fillStyle = '#cfe8dd';
  ctx.font = `600 15px ${FONT}`;
  const targetName = game.state === 'won' ? 'complete' : currentTask(game).landmark.name;
  ctx.fillText(`route: ${targetName} (M)`, r.x + 104, r.y + r.h + 20);
}

function bar(ctx, x, y, w, h, frac, fill, label) {
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  roundRect(ctx, x, y, w, h, h / 2);
  ctx.fill();
  ctx.fillStyle = fill;
  if (frac > 0.01) {
    roundRect(ctx, x, y, Math.max(h, w * Math.min(1, frac)), h, h / 2);
    ctx.fill();
  }
  ctx.fillStyle = '#fff7e0';
  ctx.font = `700 14px ${FONT}`;
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + 10, y + h / 2 + 1);
}

function drawStatus(ctx, game, view) {
  const x = 18;
  const y = view.h - 176;
  panel(ctx, x, y, 360, 110);
  const p = game.player;
  ctx.fillStyle = '#fff7e0';
  ctx.font = `800 19px ${FONT}`;
  ctx.textBaseline = 'middle';
  const mode = p.mode === 'ferry' ? 'SAILING THE FERRY' : 'ON FOOT';
  ctx.fillText(mode, x + 18, y + 22);
  ctx.fillStyle = COLORS.gold;
  ctx.font = `800 19px ${FONT}`;
  const scoreText = `score ${game.score.toLocaleString('en-US')}`;
  ctx.fillText(scoreText, x + 360 - 18 - ctx.measureText(scoreText).width, y + 22);
  if (p.mode === 'ferry') {
    bar(ctx, x + 18, y + 42, 324, 22, game.ferry.boost / 100, '#ffb84d', 'BOOST  (hold SPACE)');
  } else {
    bar(ctx, x + 18, y + 42, 324, 22, p.stamina / 100, '#69d97c', 'STAMINA  (hold SHIFT to sprint)');
  }
  ctx.fillStyle = '#cfe8dd';
  ctx.font = `700 17px ${FONT}`;
  ctx.fillText(
    `pearls ${game.pearlsGot}/${PEARLS_TOTAL}   villages ${game.discovered}/14   time ${formatTime(game.time)}`,
    x + 18,
    y + 88,
  );
  // Controls strip, bottom centre.
  const hint = 'WASD move  -  E board / ashore  -  SHIFT sprint  -  SPACE boost  -  M map  -  P pause  -  R restart';
  ctx.font = `700 17px ${FONT}`;
  const hw = ctx.measureText(hint).width + 40;
  panel(ctx, view.w / 2 - hw / 2, view.h - 52, hw, 38, 'rgba(7,44,54,0.78)');
  ctx.fillStyle = '#fff7e0';
  ctx.textAlign = 'center';
  ctx.fillText(hint, view.w / 2, view.h - 32);
  ctx.textAlign = 'left';
}

function drawCompass(ctx, game, view) {
  if (game.state === 'won') return;
  const lm = currentTask(game).landmark;
  const angle = Math.atan2(lm.y - game.player.y, lm.x - game.player.x);
  const cx = view.w / 2;
  const cy = 52;
  panel(ctx, cx - 148, 16, 296, 72);
  ctx.save();
  ctx.translate(cx - 102, cy);
  ctx.rotate(angle);
  ctx.fillStyle = COLORS.gold;
  ctx.strokeStyle = '#8a5a1d';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(26, 0);
  ctx.lineTo(-14, -13);
  ctx.lineTo(-6, 0);
  ctx.lineTo(-14, 13);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  ctx.fillStyle = '#fff7e0';
  ctx.font = `800 19px ${FONT}`;
  ctx.textBaseline = 'middle';
  ctx.fillText(lm.name, cx - 64, cy - 13);
  ctx.fillStyle = COLORS.gold;
  ctx.font = `700 17px ${FONT}`;
  ctx.fillText(`${taskDistance(game)} paces`, cx - 64, cy + 15);
}

function drawBanner(ctx, game, view) {
  ctx.font = `800 24px ${FONT}`;
  const w = Math.min(view.w - 80, ctx.measureText(game.message).width + 56);
  const x = view.w / 2 - w / 2;
  const y = 104;
  panel(ctx, x, y, w, 52, 'rgba(255,247,224,0.96)');
  ctx.fillStyle = COLORS.ink;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(game.message, view.w / 2, y + 27);
  ctx.textAlign = 'left';
}

function drawFullMap(ctx, game, view) {
  ctx.fillStyle = 'rgba(4,32,40,0.72)';
  ctx.fillRect(0, 0, view.w, view.h);
  const w = Math.min(view.w - 220, 940);
  const h = (w * WORLD.h) / WORLD.w;
  const x = view.w / 2 - w / 2;
  const y = view.h / 2 - h / 2 + 26;
  panel(ctx, x - 14, y - 58, w + 28, h + 84, 'rgba(7,44,54,0.97)');
  ctx.fillStyle = COLORS.gold;
  ctx.font = `800 30px ${FONT}`;
  ctx.textBaseline = 'middle';
  ctx.fillText('THE EMBERDELTA', x + 6, y - 30);
  ctx.fillStyle = '#cfe8dd';
  ctx.font = `600 17px ${FONT}`;
  ctx.fillText('14 villages, 19 bridges, one ferry. M closes.', x + 320, y - 30);
  ctx.save();
  roundRect(ctx, x, y, w, h, 12);
  ctx.clip();
  ctx.fillStyle = '#0d5a6b';
  ctx.fillRect(x, y, w, h);
  const sx = (wx) => x + (wx / WORLD.w) * w;
  const sy = (wy) => y + (wy / WORLD.h) * h;
  ctx.strokeStyle = 'rgba(232,217,174,0.8)';
  ctx.lineWidth = 3.4;
  for (const b of game.world.bridges) {
    ctx.beginPath();
    ctx.moveTo(sx(b.a.x), sy(b.a.y));
    ctx.lineTo(sx(b.b.x), sy(b.b.y));
    ctx.stroke();
  }
  for (const lm of game.world.landmarks) {
    ctx.fillStyle = lm.discovered ? '#69b96f' : '#3d7d68';
    ctx.beginPath();
    ctx.ellipse(sx(lm.x), sy(lm.y), (lm.rx / WORLD.w) * w * 0.72, (lm.ry / WORLD.h) * h * 0.72, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  if (game.state !== 'won') {
    const lm = currentTask(game).landmark;
    ctx.strokeStyle = COLORS.gold;
    ctx.lineWidth = 6;
    ctx.setLineDash([3, 14]);
    ctx.lineCap = 'round';
    ctx.lineDashOffset = -game.time * 34;
    ctx.beginPath();
    ctx.moveTo(sx(game.player.x), sy(game.player.y));
    ctx.quadraticCurveTo(sx((game.player.x + lm.x) / 2), sy((game.player.y + lm.y) / 2 - 140), sx(lm.x), sy(lm.y));
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.restore();
  ctx.textAlign = 'center';
  for (const lm of game.world.landmarks) {
    const isTarget = game.state !== 'won' && currentTask(game).landmark === lm;
    ctx.fillStyle = isTarget ? COLORS.gold : '#fff7e0';
    ctx.beginPath();
    ctx.arc(sx(lm.x), sy(lm.y), isTarget ? 8 : 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = `800 ${isTarget ? 21 : 17}px ${FONT}`;
    ctx.strokeStyle = 'rgba(4,32,40,0.85)';
    ctx.lineWidth = 4;
    const label = lm.discovered || isTarget ? lm.name : '? ? ?';
    ctx.strokeText(label, sx(lm.x), sy(lm.y) - 20);
    ctx.fillStyle = isTarget ? COLORS.gold : '#fff7e0';
    ctx.fillText(label, sx(lm.x), sy(lm.y) - 20);
  }
  ctx.fillStyle = '#ff5d47';
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(sx(game.player.x), sy(game.player.y), 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = `800 16px ${FONT}`;
  ctx.fillText('YOU', sx(game.player.x), sy(game.player.y) + 26);
  ctx.textAlign = 'left';
}

function drawPaused(ctx, game, view) {
  ctx.fillStyle = 'rgba(4,32,40,0.62)';
  ctx.fillRect(0, 0, view.w, view.h);
  const w = 560;
  const h = 340;
  const x = view.w / 2 - w / 2;
  const y = view.h / 2 - h / 2;
  panel(ctx, x, y, w, h, 'rgba(255,247,224,0.97)');
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.ink;
  ctx.font = `800 44px ${FONT}`;
  ctx.fillText('PAUSED', view.w / 2, y + 62);
  ctx.font = `600 21px ${FONT}`;
  ctx.fillStyle = '#4a5a52';
  const lines = [
    'Walk the bridges or sail the ferry.',
    'Deliver ten lanterns, ending at the Dawn Lantern.',
    '',
    'WASD / arrows  move        E  board / step ashore',
    'SHIFT  sprint        SPACE  ferry boost',
    'M  full map        click  set waypoint',
    'N  sound on/off        R  restart this seed',
    '',
    'P or ESC to keep sailing.',
  ];
  lines.forEach((text, i) => ctx.fillText(text, view.w / 2, y + 118 + i * 27));
  ctx.textAlign = 'left';
}

function drawWin(ctx, game, view) {
  ctx.fillStyle = 'rgba(4,32,40,0.45)';
  ctx.fillRect(0, 0, view.w, view.h);
  const w = 640;
  const h = 430;
  const x = view.w / 2 - w / 2;
  const y = view.h / 2 - h / 2;
  panel(ctx, x, y, w, h, 'rgba(255,247,224,0.97)');
  ctx.textAlign = 'center';
  ctx.fillStyle = '#b5762a';
  ctx.font = `800 20px ${FONT}`;
  ctx.fillText('ALL TEN LANTERNS LIT', view.w / 2, y + 44);
  ctx.fillStyle = COLORS.ink;
  ctx.font = `800 48px ${FONT}`;
  ctx.fillText('THE DELTA GLOWS', view.w / 2, y + 96);
  // Grade medallion.
  const gx = view.w / 2;
  const gy = y + 182;
  const rg = ctx.createRadialGradient(gx, gy, 6, gx, gy, 74);
  rg.addColorStop(0, 'rgba(255,214,100,0.95)');
  rg.addColorStop(1, 'rgba(255,214,100,0)');
  ctx.fillStyle = rg;
  ctx.beginPath();
  ctx.arc(gx, gy, 74, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = COLORS.gold;
  ctx.strokeStyle = '#8a5a1d';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(gx, gy, 50, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#4a2f08';
  ctx.font = `800 58px ${FONT}`;
  ctx.fillText(gradeFor(game), gx, gy + 3);
  ctx.fillStyle = '#4a5a52';
  ctx.font = `700 22px ${FONT}`;
  const rows = [
    `score ${game.score.toLocaleString('en-US')}   (finish bonus ${game.winBonus ?? 0})`,
    `time ${formatTime(game.time)}   pearls ${game.pearlsGot}/${PEARLS_TOTAL}   villages ${game.discovered}/14`,
    `walked ${Math.round(game.distanceWalked)} paces, sailed ${Math.round(game.distanceSailed)} paces`,
  ];
  rows.forEach((text, i) => ctx.fillText(text, view.w / 2, y + 276 + i * 34));
  ctx.fillStyle = '#0f7d86';
  ctx.font = `800 22px ${FONT}`;
  ctx.fillText('R sails this seed again  -  add ?seed=1234 for a new delta', view.w / 2, y + 392);
  ctx.textAlign = 'left';
}
