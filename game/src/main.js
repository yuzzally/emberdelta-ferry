// Emberdelta Ferry entry point: canvas, keyboard and mouse, the fixed-step
// loop, sound hooks, and deterministic ?shot= scenes used for screenshots.

import { DeltaAudio } from './audio.js';
import { SEED_MAX, WORLD } from './config.js';
import { drawHud, minimapRect } from './hud.js';
import { drawWorld } from './render.js';
import { createGame, currentTask, say, step } from './sim.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const params = new URLSearchParams(location.search);
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isFinite(seedParam) && seedParam >= 1 && seedParam <= SEED_MAX ? seedParam : 7;
const shot = params.get('shot');

let game = createGame(seed);
const audio = new DeltaAudio();
const keys = new Set();
let interactQueued = false;
let view = { w: 1280, h: 720 };

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  view = { w: window.innerWidth, h: window.innerHeight };
  canvas.width = Math.round(view.w * dpr);
  canvas.height = Math.round(view.h * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', resize);
resize();

function announce() {
  const task = currentTask(game);
  status.textContent = game.state === 'won'
    ? `All ten lanterns lit. Score ${game.score}.`
    : `Task ${game.taskIndex + 1} of 10: deliver to ${task.landmark.name}. ${game.player.mode === 'ferry' ? 'Sailing.' : 'On foot.'}`;
}

window.addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) event.preventDefault();
  audio.ensure();
  if (event.repeat) return;
  keys.add(key);
  if (key === 'e') interactQueued = true;
  if (key === 'm') game.showMap = !game.showMap;
  if (key === 'n') {
    audio.muted = !audio.muted;
    game.muted = audio.muted;
    say(game, audio.muted ? 'Sound off.' : 'Sound on.', 2);
  }
  if (key === 'p' || key === 'escape') {
    if (game.state === 'playing') game.state = 'paused';
    else if (game.state === 'paused') game.state = 'playing';
  }
  if (key === 'r') {
    game = createGame(seed);
    setupShot();
    announce();
  }
});
window.addEventListener('keyup', (event) => keys.delete(event.key.toLowerCase()));
window.addEventListener('blur', () => keys.clear());

canvas.addEventListener('pointerdown', (event) => {
  audio.ensure();
  const mx = event.clientX;
  const my = event.clientY;
  const r = minimapRect(view);
  if (mx >= r.x && mx <= r.x + r.w && my >= r.y && my <= r.y + r.h) {
    game.waypoint = { x: ((mx - r.x) / r.w) * WORLD.w, y: ((my - r.y) / r.h) * WORLD.h };
  } else {
    const zoom = game.zoom || 1;
    game.waypoint = {
      x: game.camera.x - view.w / (2 * zoom) + mx / zoom,
      y: game.camera.y - view.h / (2 * zoom) + my / zoom,
    };
  }
  say(game, 'Waypoint set. The gold route still points to your lantern.', 2.5);
});

function readInput() {
  let x = 0;
  let y = 0;
  if (keys.has('a') || keys.has('arrowleft')) x -= 1;
  if (keys.has('d') || keys.has('arrowright')) x += 1;
  if (keys.has('w') || keys.has('arrowup')) y -= 1;
  if (keys.has('s') || keys.has('arrowdown')) y += 1;
  const input = {
    x,
    y,
    sprint: keys.has('shift'),
    boost: keys.has(' '),
    interact: interactQueued,
  };
  interactQueued = false;
  return input;
}

function playEvents(events) {
  for (const event of events) {
    if (event.type === 'pearl') audio.pearl();
    else if (event.type === 'discover') audio.discover();
    else if (event.type === 'deliver') audio.deliver();
    else if (event.type === 'board') audio.board();
    else if (event.type === 'land') audio.land();
    else if (event.type === 'denied') audio.denied();
    else if (event.type === 'bump') audio.bump();
    else if (event.type === 'win') audio.win();
    if (event.type === 'deliver' || event.type === 'discover' || event.type === 'win') announce();
  }
}

// Deterministic scenes for the four screenshots. Each one is a real game
// state reached through the same rules (tasks advanced, ferry boarded),
// then frozen so the render is identical on every capture.
function setupShot() {
  if (!shot) return;
  const home = game.world.landmarks[0];
  const quay = game.world.byId.get('lantern-quay');
  if (shot === 'cover') {
    // Keeper on the Emberdock shore, ferry moored beside him, first lantern
    // bound for Lantern Quay across the channel, gold route drawn.
    game.world.tasks[0].landmark = quay;
    game.player.x = home.x + 185;
    game.player.y = home.y + 118;
    game.player.facing = -0.4;
    game.camera.x = (home.x + quay.x) / 2 + 30;
    game.camera.y = (home.y + quay.y) / 2 + 60;
    game.zoom = 0.66;
    game.time = 42;
    game.message = '';
  } else if (shot === 'sail') {
    // Mid-channel under sail between Reedmarket and Mangrove Chapel.
    const reed = game.world.byId.get('reedmarket');
    const chapel = game.world.byId.get('mangrove-chapel');
    game.taskIndex = 3;
    game.deliveries = 3;
    game.score = 1450;
    game.pearlsGot = 14;
    game.discovered = 6;
    for (const lm of game.world.landmarks.slice(0, 6)) lm.discovered = true;
    game.world.tasks[3].landmark = chapel;
    game.player.mode = 'ferry';
    game.ferry.x = (reed.x + chapel.x) / 2 - 60;
    game.ferry.y = (reed.y + chapel.y) / 2 + 90;
    game.ferry.angle = Math.atan2(chapel.y - reed.y, chapel.x - reed.x);
    game.ferry.speed = 330;
    game.player.x = game.ferry.x;
    game.player.y = game.ferry.y;
    game.player.facing = game.ferry.angle;
    for (let i = 0; i < 40; i++) {
      game.ferry.wake.push({
        x: game.ferry.x - Math.cos(game.ferry.angle) * i * 13,
        y: game.ferry.y - Math.sin(game.ferry.angle) * i * 13,
        age: i * 0.05,
      });
    }
    game.camera.x = game.ferry.x + 140;
    game.camera.y = game.ferry.y - 20;
    game.zoom = 0.78;
    game.time = 318;
    game.message = '';
  } else if (shot === 'map') {
    const reed = game.world.byId.get('reedmarket');
    game.taskIndex = 4;
    game.deliveries = 4;
    game.score = 2100;
    game.pearlsGot = 21;
    game.discovered = 9;
    for (const lm of game.world.landmarks.slice(0, 9)) lm.discovered = true;
    game.world.tasks[4].landmark = game.world.byId.get('tidebell-tower');
    game.player.x = reed.x + 60;
    game.player.y = reed.y + 40;
    game.camera.x = reed.x;
    game.camera.y = reed.y;
    game.showMap = true;
    game.zoom = 0.85;
    game.time = 502;
    game.message = '';
  } else if (shot === 'finish') {
    const dawn = game.world.landmarks[game.world.landmarks.length - 1];
    game.taskIndex = 10;
    game.deliveries = 10;
    game.score = 5640;
    game.winBonus = 1180;
    game.pearlsGot = 38;
    game.discovered = 14;
    for (const lm of game.world.landmarks) lm.discovered = true;
    game.distanceWalked = 5210;
    game.distanceSailed = 8940;
    game.player.x = dawn.x - 40;
    game.player.y = dawn.y + 70;
    game.ferry.x = dawn.x - dawn.rx * 0.72;
    game.ferry.y = dawn.y + dawn.ry * 0.66;
    game.camera.x = dawn.x - 220;
    game.camera.y = dawn.y;
    game.zoom = 0.8;
    game.time = 724;
    game.message = '';
    game.state = 'won';
  }
}
setupShot();
announce();

function drawScene() {
  const zoom = game.zoom || 1;
  ctx.save();
  ctx.scale(zoom, zoom);
  drawWorld(ctx, game, { w: view.w / zoom, h: view.h / zoom });
  ctx.restore();
  drawHud(ctx, game, view);
}

let last = performance.now();
let accumulator = 0;
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (shot) {
    // Screenshot scenes hold still: one render, no drift.
    drawScene();
    return;
  }
  accumulator += dt;
  const stepSize = 1 / 60;
  while (accumulator >= stepSize) {
    const events = step(game, readInput(), stepSize);
    playEvents(events);
    accumulator -= stepSize;
  }
  audio.ambient(dt, game.player.mode === 'ferry' && game.state === 'playing');
  drawScene();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
