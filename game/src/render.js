// Canvas rendering for Emberdelta Ferry: layered water, sand-ringed grass
// islands, plank bridges, villages with named landmarks, the gold route,
// the ferry with its wake, and the keeper with a swinging lantern.

import { COLORS, WORLD } from './config.js';
import { currentTask } from './sim.js';

function ellipse(ctx, x, y, rx, ry) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export { roundRect };

export function drawWorld(ctx, game, view) {
  const { w, h } = view;
  const camX = game.camera.x - w / 2;
  const camY = game.camera.y - h / 2;
  const t = game.time;

  // Water: a deep-to-light diagonal wash plus drifting current streaks.
  const grad = ctx.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, COLORS.waterLight);
  grad.addColorStop(0.45, COLORS.waterMid);
  grad.addColorStop(1, COLORS.waterDeep);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  ctx.save();
  ctx.translate(-camX, -camY);

  drawCurrents(ctx, game, camX, camY, w, h);
  for (const rock of game.world.rocks) if (inView(rock, camX, camY, w, h, 60)) drawRock(ctx, rock);
  for (const lily of game.world.lilies) if (inView(lily, camX, camY, w, h, 50)) drawLily(ctx, lily, t);

  for (const lm of game.world.landmarks) drawIsland(ctx, lm, t);
  for (const bridge of game.world.bridges) drawBridge(ctx, bridge);
  for (const reed of game.world.reeds) if (inView(reed, camX, camY, w, h, 50)) drawReed(ctx, reed, t);

  drawRoute(ctx, game, t);
  if (game.waypoint) drawWaypoint(ctx, game.waypoint, t);

  // Trees and houses sorted by y so canopies overlap roofs naturally.
  const sorted = [];
  for (const tree of game.world.trees) if (inView(tree, camX, camY, w, h, 90)) sorted.push({ y: tree.y, draw: () => drawTree(ctx, tree, t) });
  for (const lm of game.world.landmarks) {
    for (const house of lm.houses) if (inView(house, camX, camY, w, h, 90)) sorted.push({ y: house.y + 20, draw: () => drawHouse(ctx, house) });
    if (inView(lm, camX, camY, w, h, 420)) sorted.push({ y: lm.y + 34, draw: () => drawFeature(ctx, lm, t) });
  }
  sorted.sort((a, b) => a.y - b.y);
  for (const item of sorted) item.draw();

  for (const lm of game.world.landmarks) {
    for (const pole of lm.lanterns) if (inView(pole, camX, camY, w, h, 70)) drawLanternPole(ctx, pole, t);
  }
  for (const pearl of game.world.pearls) {
    if (!pearl.taken && inView(pearl, camX, camY, w, h, 60)) drawPearl(ctx, pearl, t);
  }
  for (const v of game.world.villagers) if (inView(v, camX, camY, w, h, 60)) drawVillager(ctx, v, t);

  drawFerry(ctx, game, t);
  if (game.player.mode === 'foot') drawKeeper(ctx, game.player.x, game.player.y, game.player, t, 1.18);

  // Target beacon: a pulsing gold ring and a bouncing arrow over the keeper
  // who waits for the lantern, visible long before the nameplate is.
  if (game.state !== 'won') {
    const lm = currentTask(game).landmark;
    const pulse = 1 + Math.sin(t * 3.2) * 0.12;
    ctx.strokeStyle = COLORS.gold;
    ctx.lineWidth = 5;
    ctx.setLineDash([16, 10]);
    ctx.lineDashOffset = -t * 40;
    ellipse(ctx, lm.x, lm.y, 118 * pulse, 86 * pulse);
    ctx.stroke();
    ctx.setLineDash([]);
    const bounce = Math.sin(t * 4) * 8;
    ctx.fillStyle = COLORS.gold;
    ctx.strokeStyle = COLORS.ink;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(lm.x - 17, lm.y - 132 + bounce);
    ctx.lineTo(lm.x + 17, lm.y - 132 + bounce);
    ctx.lineTo(lm.x, lm.y - 102 + bounce);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  for (const lm of game.world.landmarks) {
    if (inView(lm, camX, camY, w, h, 460)) drawNameplate(ctx, lm, game);
  }
  for (const bird of game.world.birds) if (inView(bird, camX, camY, w, h, 60)) drawBird(ctx, bird, t);

  ctx.restore();

  // Warm vignette so the delta feels like late afternoon.
  const vg = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.42, w / 2, h / 2, Math.max(w, h) * 0.78);
  vg.addColorStop(0, 'rgba(255,190,90,0)');
  vg.addColorStop(1, 'rgba(4,38,48,0.34)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, w, h);
}

function inView(obj, camX, camY, w, h, margin) {
  return obj.x > camX - margin && obj.x < camX + w + margin && obj.y > camY - margin && obj.y < camY + h + margin;
}

function drawCurrents(ctx, game, camX, camY, w, h) {
  ctx.strokeStyle = 'rgba(210,245,238,0.20)';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  const spacing = 150;
  const startX = Math.floor(camX / spacing) * spacing;
  const startY = Math.floor(camY / spacing) * spacing;
  for (let x = startX; x < camX + w + spacing; x += spacing) {
    for (let y = startY; y < camY + h + spacing; y += spacing) {
      const seed = Math.sin(x * 0.37 + y * 1.13) * 43758.5;
      const frac = seed - Math.floor(seed);
      const drift = ((game.time * 14 + frac * 90) % 90) - 45;
      const cx = x + frac * 70 + drift;
      const cy = y + frac * 46;
      ctx.beginPath();
      ctx.moveTo(cx - 26, cy);
      ctx.quadraticCurveTo(cx, cy - 7, cx + 26, cy);
      ctx.stroke();
    }
  }
}

function drawIsland(ctx, lm, t) {
  // Shallow halo, sand rim, grass body, worn path to the centre.
  ellipse(ctx, lm.x, lm.y + 10, lm.rx * 1.1, lm.ry * 1.12);
  ctx.fillStyle = 'rgba(64,196,190,0.35)';
  ctx.fill();
  ellipse(ctx, lm.x, lm.y, lm.rx, lm.ry);
  ctx.fillStyle = COLORS.sand;
  ctx.fill();
  ellipse(ctx, lm.x, lm.y, lm.rx * 0.9, lm.ry * 0.88);
  ctx.fillStyle = COLORS.grass;
  ctx.fill();
  ellipse(ctx, lm.x - lm.rx * 0.18, lm.y - lm.ry * 0.2, lm.rx * 0.55, lm.ry * 0.5);
  ctx.fillStyle = 'rgba(124,196,124,0.5)';
  ctx.fill();
  ellipse(ctx, lm.x, lm.y, lm.rx * 0.34, lm.ry * 0.32);
  ctx.fillStyle = COLORS.path;
  ctx.fill();
  // Foam lapping the sand.
  ctx.strokeStyle = COLORS.foam;
  ctx.lineWidth = 4;
  ctx.setLineDash([26, 34]);
  ctx.lineDashOffset = t * 22;
  ellipse(ctx, lm.x, lm.y, lm.rx * 1.015, lm.ry * 1.03);
  ctx.stroke();
  ctx.setLineDash([]);
}

function drawBridge(ctx, bridge) {
  const { a, b } = bridge;
  const angle = Math.atan2(b.y - a.y, b.x - a.x);
  const nx = Math.cos(angle + Math.PI / 2);
  const ny = Math.sin(angle + Math.PI / 2);
  ctx.lineCap = 'round';
  // Deck shadow on the water, then the plank deck itself.
  ctx.strokeStyle = 'rgba(4,40,50,0.35)';
  ctx.lineWidth = 34;
  line(ctx, a.x, a.y + 12, b.x, b.y + 12);
  ctx.strokeStyle = '#a97848';
  ctx.lineWidth = 30;
  line(ctx, a.x, a.y, b.x, b.y);
  // Plank seams and rope rails.
  ctx.strokeStyle = 'rgba(90,55,28,0.55)';
  ctx.lineWidth = 3;
  const steps = Math.floor(bridge.length / 34);
  for (let i = 1; i < steps; i++) {
    const f = i / steps;
    const x = a.x + (b.x - a.x) * f;
    const y = a.y + (b.y - a.y) * f;
    line(ctx, x - nx * 14, y - ny * 14, x + nx * 14, y + ny * 14);
  }
  ctx.strokeStyle = '#e8d9ae';
  ctx.lineWidth = 4;
  line(ctx, a.x + nx * 16, a.y + ny * 16, b.x + nx * 16, b.y + ny * 16);
  line(ctx, a.x - nx * 16, a.y - ny * 16, b.x - nx * 16, b.y - ny * 16);
  // Mooring posts with little lanterns at both ends.
  for (const end of [a, b]) {
    ctx.fillStyle = COLORS.woodDark;
    ctx.beginPath();
    ctx.arc(end.x + nx * 20, end.y + ny * 20, 6, 0, Math.PI * 2);
    ctx.arc(end.x - nx * 20, end.y - ny * 20, 6, 0, Math.PI * 2);
    ctx.fill();
  }
}

function line(ctx, x1, y1, x2, y2) {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

function drawRoute(ctx, game, t) {
  if (game.state === 'won') return;
  const lm = currentTask(game).landmark;
  const p = game.player;
  // A gentle bowed gold route from keeper to target, dashed and flowing.
  const mx = (p.x + lm.x) / 2;
  const my = (p.y + lm.y) / 2 - Math.min(160, Math.hypot(lm.x - p.x, lm.y - p.y) * 0.14);
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(90,55,10,0.5)';
  ctx.lineWidth = 15;
  ctx.setLineDash([1, 30]);
  ctx.lineDashOffset = -t * 80;
  ctx.beginPath();
  ctx.moveTo(p.x, p.y);
  ctx.quadraticCurveTo(mx, my, lm.x, lm.y);
  ctx.stroke();
  ctx.strokeStyle = COLORS.gold;
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(p.x, p.y);
  ctx.quadraticCurveTo(mx, my, lm.x, lm.y);
  ctx.stroke();
  ctx.setLineDash([]);
}

function drawWaypoint(ctx, wp, t) {
  const bob = Math.sin(t * 4) * 5;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3;
  ellipse(ctx, wp.x, wp.y, 20, 12);
  ctx.stroke();
  ctx.fillStyle = '#ff5d47';
  ctx.strokeStyle = COLORS.ink;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(wp.x, wp.y - 6 + bob);
  ctx.lineTo(wp.x, wp.y - 44 + bob);
  ctx.lineTo(wp.x + 26, wp.y - 35 + bob);
  ctx.lineTo(wp.x, wp.y - 26 + bob);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}

function drawHouse(ctx, house) {
  const { x, y, w, h } = house;
  ctx.fillStyle = 'rgba(20,50,30,0.28)';
  ellipse(ctx, x, y + h * 0.62, w * 0.62, h * 0.3);
  ctx.fill();
  // Stilts, walls, door, glowing window, thatch roof.
  ctx.strokeStyle = COLORS.woodDark;
  ctx.lineWidth = 5;
  line(ctx, x - w * 0.36, y + h * 0.3, x - w * 0.36, y + h * 0.68);
  line(ctx, x + w * 0.36, y + h * 0.3, x + w * 0.36, y + h * 0.68);
  ctx.fillStyle = house.wall;
  ctx.strokeStyle = 'rgba(60,40,20,0.5)';
  ctx.lineWidth = 2;
  roundRect(ctx, x - w / 2, y - h / 2, w, h, 5);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = COLORS.woodDark;
  roundRect(ctx, x - 8, y - 2, 16, h / 2 + 2, 4);
  ctx.fill();
  ctx.fillStyle = '#ffd76a';
  const wx = house.flip ? x - w * 0.32 : x + w * 0.2;
  roundRect(ctx, wx, y - h * 0.28, 13, 13, 3);
  ctx.fill();
  ctx.fillStyle = house.roof;
  ctx.strokeStyle = 'rgba(60,35,15,0.55)';
  ctx.beginPath();
  ctx.moveTo(x - w * 0.68, y - h * 0.42);
  ctx.lineTo(x, y - h * 1.18);
  ctx.lineTo(x + w * 0.68, y - h * 0.42);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 3;
  line(ctx, x - w * 0.4, y - h * 0.72, x + w * 0.4, y - h * 0.72);
}

function drawFeature(ctx, lm, t) {
  const { x, y } = lm;
  ctx.fillStyle = 'rgba(20,50,30,0.3)';
  ellipse(ctx, x, y + 40, 74, 24);
  ctx.fill();
  if (lm.kind === 'tower' || lm.kind === 'beacon' || lm.kind === 'watch') {
    // A tall striped tower; the Dawn Lantern burns brightest of all.
    const tall = lm.kind === 'beacon' ? 168 : 138;
    ctx.fillStyle = lm.wall;
    ctx.strokeStyle = 'rgba(50,40,30,0.5)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(x - 30, y + 38);
    ctx.lineTo(x - 19, y + 38 - tall);
    ctx.lineTo(x + 19, y + 38 - tall);
    ctx.lineTo(x + 30, y + 38);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = lm.roof;
    for (let i = 0; i < 3; i++) {
      const fy = y + 38 - tall * (0.28 + i * 0.26);
      ctx.fillRect(x - 27 + i * 3, fy, 54 - i * 6, 17);
    }
    const glow = lm.kind === 'beacon' ? 0.85 + Math.sin(t * 2.4) * 0.15 : 0.55;
    const rg = ctx.createRadialGradient(x, y + 22 - tall, 4, x, y + 22 - tall, 95);
    rg.addColorStop(0, `rgba(255,214,100,${glow})`);
    rg.addColorStop(1, 'rgba(255,214,100,0)');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.arc(x, y + 22 - tall, 95, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffdf7a';
    ctx.strokeStyle = COLORS.woodDark;
    roundRect(ctx, x - 17, y + 6 - tall, 34, 34, 7);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = lm.roof;
    ctx.beginPath();
    ctx.moveTo(x - 28, y + 8 - tall);
    ctx.lineTo(x, y - 26 - tall);
    ctx.lineTo(x + 28, y + 8 - tall);
    ctx.closePath();
    ctx.fill();
    return;
  }
  // Everyone else gets a proud central hall with a banner.
  drawHouse(ctx, { x, y: y - 6, w: 104, h: 76, roof: lm.roof, wall: lm.wall, flip: false });
  ctx.strokeStyle = COLORS.woodDark;
  ctx.lineWidth = 5;
  line(ctx, x + 66, y + 34, x + 66, y - 92);
  const wave = Math.sin(t * 5 + lm.index) * 5;
  ctx.fillStyle = lm.roof;
  ctx.beginPath();
  ctx.moveTo(x + 66, y - 92);
  ctx.quadraticCurveTo(x + 94, y - 86 + wave, x + 116, y - 78 + wave);
  ctx.quadraticCurveTo(x + 92, y - 66 + wave, x + 66, y - 62);
  ctx.closePath();
  ctx.fill();
}

function drawTree(ctx, tree, t) {
  const sway = Math.sin(t * 1.6 + tree.phase) * 3;
  ctx.fillStyle = 'rgba(20,50,30,0.25)';
  ellipse(ctx, tree.x + 8, tree.y + 10, 26 * tree.s, 10 * tree.s);
  ctx.fill();
  if (tree.kind === 'palm') {
    ctx.strokeStyle = '#7a5a38';
    ctx.lineWidth = 7 * tree.s;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(tree.x, tree.y + 8);
    ctx.quadraticCurveTo(tree.x + 6 * tree.s, tree.y - 26 * tree.s, tree.x + 14 * tree.s + sway, tree.y - 46 * tree.s);
    ctx.stroke();
    const cx = tree.x + 14 * tree.s + sway;
    const cy = tree.y - 46 * tree.s;
    ctx.strokeStyle = '#2f8f57';
    ctx.lineWidth = 6 * tree.s;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.4;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.quadraticCurveTo(
        cx + Math.cos(a) * 30 * tree.s,
        cy + Math.sin(a) * 16 * tree.s - 12 * tree.s,
        cx + Math.cos(a) * 46 * tree.s,
        cy + Math.sin(a) * 26 * tree.s + 8 * tree.s,
      );
      ctx.stroke();
    }
    ctx.fillStyle = '#a97848';
    ctx.beginPath();
    ctx.arc(cx - 5, cy + 6, 6 * tree.s, 0, Math.PI * 2);
    ctx.arc(cx + 6, cy + 7, 6 * tree.s, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.strokeStyle = '#5d4630';
    ctx.lineWidth = 8 * tree.s;
    ctx.lineCap = 'round';
    line(ctx, tree.x, tree.y + 10, tree.x + sway * 0.4, tree.y - 30 * tree.s);
    const blobs = [[0, -46, 27], [-21, -32, 20], [21, -33, 21], [0, -26, 22]];
    for (const [ox, oy, r] of blobs) {
      ctx.fillStyle = oy === -52 ? '#3d9950' : '#2f7d43';
      ctx.beginPath();
      ctx.arc(tree.x + ox * tree.s + sway, tree.y + oy * tree.s, r * tree.s, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(160,230,150,0.7)';
    ctx.beginPath();
    ctx.arc(tree.x - 10 * tree.s + sway, tree.y - 62 * tree.s, 13 * tree.s, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawReed(ctx, reed, t) {
  const sway = Math.sin(t * 2 + reed.phase) * 4;
  ctx.strokeStyle = '#3e8f5f';
  ctx.lineWidth = 3.5;
  ctx.lineCap = 'round';
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath();
    ctx.moveTo(reed.x + i * 5, reed.y + 6);
    ctx.quadraticCurveTo(reed.x + i * 6, reed.y - 16 * reed.s, reed.x + i * 7 + sway, reed.y - 30 * reed.s);
    ctx.stroke();
  }
  ctx.fillStyle = '#8a5a33';
  ellipse(ctx, reed.x + sway, reed.y - 32 * reed.s, 4, 9 * reed.s);
  ctx.fill();
}

function drawRock(ctx, rock) {
  ctx.fillStyle = 'rgba(230,250,246,0.5)';
  ellipse(ctx, rock.x, rock.y + 6 * rock.s, 30 * rock.s, 11 * rock.s);
  ctx.fill();
  ctx.fillStyle = '#7d8b8d';
  ctx.strokeStyle = '#5a686b';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i < 7; i++) {
    const a = rock.rot + (i / 7) * Math.PI * 2;
    const r = (i % 2 === 0 ? 22 : 15) * rock.s;
    const px = rock.x + Math.cos(a) * r;
    const py = rock.y + Math.sin(a) * r * 0.72;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ellipse(ctx, rock.x - 6 * rock.s, rock.y - 7 * rock.s, 9 * rock.s, 5 * rock.s);
  ctx.fill();
}

function drawLily(ctx, lily, t) {
  const bob = Math.sin(t * 1.8 + lily.phase) * 2;
  ctx.fillStyle = '#2e8f6e';
  ctx.beginPath();
  ctx.moveTo(lily.x, lily.y + bob);
  ctx.arc(lily.x, lily.y + bob, 17 * lily.s, 0.5, Math.PI * 2 - 0.5);
  ctx.closePath();
  ctx.fill();
  if (lily.flower) {
    ctx.fillStyle = '#ffb7d1';
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      ellipse(ctx, lily.x + Math.cos(a) * 6 * lily.s, lily.y + bob + Math.sin(a) * 5 * lily.s, 6 * lily.s, 4 * lily.s);
      ctx.fill();
    }
    ctx.fillStyle = '#ffd76a';
    ctx.beginPath();
    ctx.arc(lily.x, lily.y + bob, 4 * lily.s, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawLanternPole(ctx, pole, t) {
  const flicker = 0.75 + Math.sin(t * 7 + pole.phase) * 0.18;
  const rg = ctx.createRadialGradient(pole.x, pole.y - 34, 2, pole.x, pole.y - 34, 44);
  rg.addColorStop(0, `rgba(255,200,90,${0.55 * flicker})`);
  rg.addColorStop(1, 'rgba(255,200,90,0)');
  ctx.fillStyle = rg;
  ctx.beginPath();
  ctx.arc(pole.x, pole.y - 34, 44, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = COLORS.woodDark;
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  line(ctx, pole.x, pole.y + 6, pole.x, pole.y - 44);
  ctx.fillStyle = '#ffca55';
  ctx.strokeStyle = '#8a5a1d';
  ctx.lineWidth = 2;
  roundRect(ctx, pole.x - 9, pole.y - 46, 18, 22, 6);
  ctx.fill();
  ctx.stroke();
}

function drawPearl(ctx, pearl, t) {
  const bob = Math.sin(t * 3 + pearl.phase) * 4;
  const rg = ctx.createRadialGradient(pearl.x, pearl.y + bob, 2, pearl.x, pearl.y + bob, 34);
  rg.addColorStop(0, 'rgba(255,240,190,0.9)');
  rg.addColorStop(1, 'rgba(255,240,190,0)');
  ctx.fillStyle = rg;
  ctx.beginPath();
  ctx.arc(pearl.x, pearl.y + bob, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff6dd';
  ctx.strokeStyle = '#d9a83a';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(pearl.x, pearl.y + bob, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(pearl.x - 3, pearl.y + bob - 3, 3.4, 0, Math.PI * 2);
  ctx.fill();
}

export function drawKeeper(ctx, x, y, player, t, scale) {
  const step = player.moving ? Math.sin(player.stepPhase) : 0;
  const bob = player.moving ? Math.abs(Math.sin(player.stepPhase)) * 4 : Math.sin(t * 2.2) * 1.4;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.fillStyle = 'rgba(15,45,35,0.35)';
  ellipse(ctx, 0, 22, 20, 8);
  ctx.fill();
  // Legs in stride, teal coat, scarf, straw hat, lantern on a stick.
  ctx.strokeStyle = '#274b5c';
  ctx.lineWidth = 8;
  ctx.lineCap = 'round';
  line(ctx, -3, 8 - bob, -3 + step * 11, 22);
  line(ctx, 4, 8 - bob, 4 - step * 11, 22);
  ctx.fillStyle = '#0f7d86';
  ctx.strokeStyle = '#0a4a52';
  ctx.lineWidth = 2.5;
  roundRect(ctx, -14, -22 - bob, 28, 34, 10);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#ffb84d';
  roundRect(ctx, -14, -6 - bob, 28, 7, 3);
  ctx.fill();
  const swing = player.moving ? Math.sin(player.stepPhase) * 7 : Math.sin(t * 2) * 2;
  ctx.strokeStyle = '#0f7d86';
  ctx.lineWidth = 8;
  line(ctx, -13, -16 - bob, -22, 2 - bob + swing);
  line(ctx, 13, -16 - bob, 24, -4 - bob - swing * 0.4);
  // Skin, hat.
  ctx.fillStyle = '#f2b98a';
  ctx.beginPath();
  ctx.arc(0, -32 - bob, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e8c96a';
  ctx.strokeStyle = '#b8943a';
  ctx.lineWidth = 2;
  ellipse(ctx, 0, -39 - bob, 21, 8);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, -40 - bob, 11, Math.PI, 0);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#c94f30';
  ctx.fillRect(-11, -43 - bob, 22, 5);
  // The carried lantern, glowing at the end of its stick.
  const lx = 32;
  const ly = -16 - bob + Math.sin(t * 3.4) * 3;
  ctx.strokeStyle = COLORS.woodDark;
  ctx.lineWidth = 4;
  line(ctx, 24, -4 - bob - swing * 0.4, lx, ly - 14);
  const rg = ctx.createRadialGradient(lx, ly, 2, lx, ly, 46);
  rg.addColorStop(0, 'rgba(255,205,90,0.85)');
  rg.addColorStop(1, 'rgba(255,205,90,0)');
  ctx.fillStyle = rg;
  ctx.beginPath();
  ctx.arc(lx, ly, 46, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffca55';
  ctx.strokeStyle = '#8a5a1d';
  ctx.lineWidth = 2.5;
  roundRect(ctx, lx - 10, ly - 13, 20, 25, 7);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = 'rgba(138,90,29,0.7)';
  ctx.lineWidth = 2;
  line(ctx, lx - 10, ly - 2, lx + 10, ly - 2);
  ctx.restore();
}

function drawVillager(ctx, v, t) {
  const bob = Math.abs(Math.sin(v.phase)) * 3;
  ctx.fillStyle = 'rgba(15,45,35,0.3)';
  ellipse(ctx, v.x, v.y + 16, 14, 6);
  ctx.fill();
  ctx.strokeStyle = '#3a4a52';
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  const step = Math.sin(v.phase) * 7;
  line(ctx, v.x - 2, v.y + 4 - bob, v.x - 2 + step, v.y + 16);
  line(ctx, v.x + 3, v.y + 4 - bob, v.x + 3 - step, v.y + 16);
  ctx.fillStyle = v.coat;
  roundRect(ctx, v.x - 10, v.y - 16 - bob, 20, 24, 8);
  ctx.fill();
  ctx.fillStyle = '#f2b98a';
  ctx.beginPath();
  ctx.arc(v.x, v.y - 24 - bob, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#5d4630';
  ctx.beginPath();
  ctx.arc(v.x, v.y - 27 - bob, 9.5, Math.PI, 0);
  ctx.fill();
}

function drawFerry(ctx, game, t) {
  const ferry = game.ferry;
  // Wake first, fading foam rings behind the hull.
  for (const w of ferry.wake) {
    const f = 1 - w.age / 2.4;
    ctx.strokeStyle = `rgba(225,250,246,${0.4 * f})`;
    ctx.lineWidth = 3;
    ellipse(ctx, w.x, w.y + 8, 26 + w.age * 42, 11 + w.age * 17);
    ctx.stroke();
  }
  const bob = Math.sin(t * 2.1) * 3;
  ctx.save();
  ctx.translate(ferry.x, ferry.y + bob);
  ctx.rotate(ferry.angle + Math.PI / 2);
  // Hull: a long wooden ferry with a painted teal stripe.
  ctx.fillStyle = 'rgba(4,40,50,0.35)';
  ellipse(ctx, 0, 16, 42, 66);
  ctx.fill();
  ctx.fillStyle = '#8a5a33';
  ctx.strokeStyle = '#5d3a1e';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, -72);
  ctx.quadraticCurveTo(40, -38, 36, 18);
  ctx.quadraticCurveTo(33, 58, 0, 66);
  ctx.quadraticCurveTo(-33, 58, -36, 18);
  ctx.quadraticCurveTo(-40, -38, 0, -72);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#0f7d86';
  ctx.beginPath();
  ctx.moveTo(0, -66);
  ctx.quadraticCurveTo(34, -34, 31, 16);
  ctx.quadraticCurveTo(28, 50, 0, 58);
  ctx.quadraticCurveTo(-28, 50, -31, 16);
  ctx.quadraticCurveTo(-34, -34, 0, -66);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#c99a5e';
  roundRect(ctx, -26, -34, 52, 78, 12);
  ctx.fill();
  // Benches, crates of lanterns, a striped canopy.
  ctx.fillStyle = '#8a5a33';
  ctx.fillRect(-24, -6, 48, 8);
  ctx.fillRect(-24, 26, 48, 8);
  for (const [cx, cy] of [[-15, 40], [13, 42], [0, -26]]) {
    ctx.fillStyle = '#ffca55';
    ctx.strokeStyle = '#8a5a1d';
    ctx.lineWidth = 2;
    roundRect(ctx, cx - 9, cy - 11, 18, 21, 6);
    ctx.fill();
    ctx.stroke();
  }
  ctx.strokeStyle = COLORS.woodDark;
  ctx.lineWidth = 5;
  line(ctx, 0, -30, 0, 18);
  const sailWave = Math.sin(t * 3) * 5;
  ctx.fillStyle = '#fff3d6';
  ctx.strokeStyle = '#c94f30';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, -30);
  ctx.quadraticCurveTo(38 + sailWave, -6, 6, 16);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#c94f30';
  ctx.beginPath();
  ctx.moveTo(0, -30);
  ctx.quadraticCurveTo(22 + sailWave * 0.6, -8, 3, 8);
  ctx.closePath();
  ctx.fill();
  // Bow lantern on a curved post, the ferry's namesake light.
  ctx.strokeStyle = COLORS.woodDark;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(0, -58);
  ctx.quadraticCurveTo(0, -86, 14, -92);
  ctx.stroke();
  const rg = ctx.createRadialGradient(16, -84, 2, 16, -84, 52);
  rg.addColorStop(0, 'rgba(255,205,90,0.9)');
  rg.addColorStop(1, 'rgba(255,205,90,0)');
  ctx.fillStyle = rg;
  ctx.beginPath();
  ctx.arc(16, -84, 52, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffca55';
  ctx.strokeStyle = '#8a5a1d';
  ctx.lineWidth = 2.5;
  roundRect(ctx, 6, -96, 20, 25, 7);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // The keeper stands at the tiller while sailing.
  if (game.player.mode === 'ferry') {
    drawKeeper(ctx, ferry.x, ferry.y + bob + 6, game.player, t, 0.92);
  }
}

function drawNameplate(ctx, lm, game) {
  const isTarget = game.state !== 'won' && currentTask(game).landmark === lm;
  const label = lm.discovered || isTarget ? lm.name : '? ? ?';
  ctx.font = '700 25px "Trebuchet MS", Verdana, sans-serif';
  const w = ctx.measureText(label).width + 34;
  const x = lm.x - w / 2;
  const y = lm.y - lm.ry * 0.72 - 64;
  ctx.fillStyle = isTarget ? 'rgba(255,201,60,0.95)' : 'rgba(9,48,58,0.82)';
  ctx.strokeStyle = isTarget ? '#8a5a1d' : 'rgba(255,247,224,0.75)';
  ctx.lineWidth = 2.5;
  roundRect(ctx, x, y, w, 40, 12);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = isTarget ? '#4a2f08' : '#fff7e0';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, lm.x, y + 21);
  ctx.textAlign = 'left';
}

function drawBird(ctx, bird, t) {
  const flap = Math.sin(t * 9 + bird.phase) * 7;
  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = 3.4 * bird.s;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(bird.x - 15 * bird.s, bird.y - flap);
  ctx.quadraticCurveTo(bird.x - 5 * bird.s, bird.y + 3, bird.x, bird.y);
  ctx.quadraticCurveTo(bird.x + 5 * bird.s, bird.y + 3, bird.x + 15 * bird.s, bird.y - flap);
  ctx.stroke();
}
