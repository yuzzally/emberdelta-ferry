// Simulation for Emberdelta Ferry: movement on foot and by ferry, stamina,
// boost, pearls, discovery, the ten-lantern task chain and grading. Pure
// logic with an events list, so the browser adds sound and sparkle while
// the headless playtest asserts the same rules.

import { DELIVERY_SCORE, DISCOVERY_SCORE, FERRY, PEARL_SCORE, PLAYER, WORLD } from './config.js';
import { clamp, dist } from './random.js';
import { buildWorld, nearestLandmark, sailable, shorePoint, walkable } from './world.js';

export function createGame(seed) {
  const world = buildWorld(seed);
  const home = world.landmarks[0];
  const game = {
    seed,
    world,
    time: 0,
    state: 'playing', // playing | paused | won
    showMap: false,
    muted: false,
    score: 0,
    pearlsGot: 0,
    discovered: 1,
    taskIndex: 0,
    deliveries: 0,
    distanceWalked: 0,
    distanceSailed: 0,
    waypoint: null,
    message: '',
    messageUntil: 0,
    events: [],
    player: {
      x: home.x + 40,
      y: home.y + 30,
      vx: 0,
      vy: 0,
      facing: 0.6,
      moving: false,
      sprinting: false,
      stamina: PLAYER.staminaMax,
      mode: 'foot', // foot | ferry
      stepPhase: 0,
    },
    ferry: {
      // Moored in the shallows south-east of Emberdock, in plain sight.
      x: home.x + home.rx * 0.78,
      y: home.y + home.ry * 0.62,
      angle: -0.5,
      speed: 0,
      boost: FERRY.boostMax,
      wake: [],
    },
    camera: { x: home.x, y: home.y },
    zoom: 0.92,
  };
  say(game, `Carry ${currentTask(game).cargo} to ${currentTask(game).landmark.name}.`, 6);
  return game;
}

export function currentTask(game) {
  return game.world.tasks[Math.min(game.taskIndex, game.world.tasks.length - 1)];
}

export function say(game, text, seconds = 4) {
  game.message = text;
  game.messageUntil = game.time + seconds;
}

function emit(game, type, data = {}) {
  game.events.push({ type, ...data });
}

// input: { x, y } desired direction (not normalised), sprint, boost,
// interact (edge-triggered by the caller), plus dt in seconds.
export function step(game, input, dt) {
  game.events.length = 0;
  if (game.state !== 'playing') return game.events;
  game.time += dt;
  const p = game.player;
  const ferry = game.ferry;
  const len = Math.hypot(input.x, input.y);
  const dirX = len > 0.01 ? input.x / len : 0;
  const dirY = len > 0.01 ? input.y / len : 0;

  if (input.interact) interact(game);

  if (p.mode === 'foot') {
    p.sprinting = Boolean(input.sprint) && len > 0.01 && p.stamina > 1;
    const speed = p.sprinting ? PLAYER.sprintSpeed : PLAYER.walkSpeed;
    if (p.sprinting) p.stamina = clamp(p.stamina - PLAYER.staminaDrain * dt, 0, PLAYER.staminaMax);
    else p.stamina = clamp(p.stamina + PLAYER.staminaRegen * dt, 0, PLAYER.staminaMax);
    p.moving = len > 0.01;
    if (p.moving) {
      p.facing = Math.atan2(dirY, dirX);
      p.stepPhase += dt * (p.sprinting ? 13 : 9);
      moveOnFoot(game, dirX * speed * dt, dirY * speed * dt);
    }
    ferry.speed = 0;
  } else {
    p.moving = len > 0.01;
    p.sprinting = false;
    p.stamina = clamp(p.stamina + PLAYER.staminaRegen * dt, 0, PLAYER.staminaMax);
    const boosting = Boolean(input.boost) && ferry.boost > 1 && p.moving;
    if (boosting) ferry.boost = clamp(ferry.boost - FERRY.boostDrain * dt, 0, FERRY.boostMax);
    else ferry.boost = clamp(ferry.boost + FERRY.boostRegen * dt, 0, FERRY.boostMax);
    if (p.moving) {
      const wanted = Math.atan2(dirY, dirX);
      let turn = wanted - ferry.angle;
      while (turn > Math.PI) turn -= Math.PI * 2;
      while (turn < -Math.PI) turn += Math.PI * 2;
      ferry.angle += clamp(turn, -FERRY.turnRate * dt, FERRY.turnRate * dt);
      const target = boosting ? FERRY.boostSpeed : FERRY.speed;
      ferry.speed += (target - ferry.speed) * Math.min(1, dt * 2.2);
    } else {
      ferry.speed += (0 - ferry.speed) * Math.min(1, dt * 1.6);
    }
    if (Math.abs(ferry.speed) > 2) {
      const dx = Math.cos(ferry.angle) * ferry.speed * dt;
      const dy = Math.sin(ferry.angle) * ferry.speed * dt;
      if (sailable(game.world, ferry.x + dx, ferry.y + dy)) {
        ferry.x += dx;
        ferry.y += dy;
        game.distanceSailed += Math.hypot(dx, dy);
      } else if (sailable(game.world, ferry.x + dx, ferry.y)) {
        ferry.x += dx;
        game.distanceSailed += Math.abs(dx);
      } else if (sailable(game.world, ferry.x, ferry.y + dy)) {
        ferry.y += dy;
        game.distanceSailed += Math.abs(dy);
      } else {
        ferry.speed *= 0.4;
        emit(game, 'bump');
      }
      ferry.wake.push({ x: ferry.x, y: ferry.y, age: 0 });
      if (ferry.wake.length > 90) ferry.wake.shift();
    }
    p.x = ferry.x;
    p.y = ferry.y;
    p.facing = ferry.angle;
  }

  for (const w of ferry.wake) w.age += dt;
  ferry.wake = ferry.wake.filter((w) => w.age < 2.4);

  updateVillagers(game, dt);
  updateBirds(game, dt);
  collectPearls(game);
  discover(game);
  checkDelivery(game);

  // Camera glides after the keeper, clamped so the delta edge stays framed.
  const tx = clamp(p.x, 420, WORLD.w - 420);
  const ty = clamp(p.y, 300, WORLD.h - 300);
  game.camera.x += (tx - game.camera.x) * Math.min(1, dt * 4);
  game.camera.y += (ty - game.camera.y) * Math.min(1, dt * 4);
  return game.events;
}

function moveOnFoot(game, dx, dy) {
  const p = game.player;
  // Axis-separated sliding keeps bridge rails and shorelines forgiving.
  if (walkable(game.world, p.x + dx, p.y)) {
    p.x += dx;
    game.distanceWalked += Math.abs(dx);
  }
  if (walkable(game.world, p.x, p.y + dy)) {
    p.y += dy;
    game.distanceWalked += Math.abs(dy);
  }
}

export function interact(game) {
  const p = game.player;
  const ferry = game.ferry;
  if (p.mode === 'foot') {
    if (dist(p.x, p.y, ferry.x, ferry.y) <= FERRY.boardRange) {
      p.mode = 'ferry';
      p.x = ferry.x;
      p.y = ferry.y;
      say(game, 'Aboard the lantern ferry. WASD sails, SPACE boosts, E steps ashore.', 4);
      emit(game, 'board');
      return true;
    }
    say(game, 'The ferry is not in reach. Walk to its lantern light.', 2.5);
    return false;
  }
  const shore = shorePoint(game.world, ferry.x, ferry.y);
  if (!shore) {
    say(game, 'Too far from shore. Sail into the shallows first.', 2.5);
    emit(game, 'denied');
    return false;
  }
  p.mode = 'foot';
  p.x = shore.x;
  p.y = shore.y;
  ferry.speed = 0;
  say(game, 'Ashore. Deliveries only count on foot.', 3);
  emit(game, 'land');
  return true;
}

function collectPearls(game) {
  const p = game.player;
  for (const pearl of game.world.pearls) {
    if (pearl.taken) continue;
    if (dist(p.x, p.y, pearl.x, pearl.y) < 42) {
      pearl.taken = true;
      game.pearlsGot++;
      game.score += PEARL_SCORE;
      emit(game, 'pearl', { x: pearl.x, y: pearl.y });
    }
  }
}

function discover(game) {
  const { landmark, distance } = nearestLandmark(game.world, game.player.x, game.player.y);
  if (landmark && !landmark.discovered && distance < 330) {
    landmark.discovered = true;
    game.discovered++;
    game.score += DISCOVERY_SCORE;
    say(game, `Discovered ${landmark.name}. +${DISCOVERY_SCORE}`, 3.5);
    emit(game, 'discover', { name: landmark.name });
  }
}

function checkDelivery(game) {
  if (game.taskIndex >= game.world.tasks.length) return;
  const task = currentTask(game);
  const lm = task.landmark;
  const p = game.player;
  // Sailing past the dock does not count: the keeper must step ashore.
  if (p.mode !== 'foot') return;
  if (dist(p.x, p.y, lm.x, lm.y) > 105) return;
  task.done = true;
  game.deliveries++;
  game.score += DELIVERY_SCORE;
  emit(game, 'deliver', { name: lm.name, x: lm.x, y: lm.y });
  game.taskIndex++;
  if (game.taskIndex >= game.world.tasks.length) {
    game.state = 'won';
    const bonus = Math.max(0, 2400 - Math.floor(game.time) * 2) + game.pearlsGot * 10;
    game.score += bonus;
    game.winBonus = bonus;
    say(game, 'The Dawn Lantern burns. The whole delta glows.', 8);
    emit(game, 'win');
  } else {
    const next = currentTask(game);
    say(game, `${lm.name} lit. Next: carry ${next.cargo} to ${next.landmark.name}.`, 5);
  }
}

function updateVillagers(game, dt) {
  for (const v of game.world.villagers) {
    if (v.wait > 0) {
      v.wait -= dt;
      continue;
    }
    const d = dist(v.x, v.y, v.tx, v.ty);
    if (d < 8) {
      const angle = Math.random() * Math.PI * 2;
      const ring = Math.random() * 0.62;
      v.tx = v.home.x + Math.cos(angle) * v.home.rx * ring;
      v.ty = v.home.y + Math.sin(angle) * v.home.ry * ring;
      v.wait = 1 + Math.random() * 3;
    } else {
      v.x += ((v.tx - v.x) / d) * v.speed * dt;
      v.y += ((v.ty - v.y) / d) * v.speed * dt;
      v.phase += dt * 7;
    }
  }
}

function updateBirds(game, dt) {
  for (const b of game.world.birds) {
    b.x += b.vx * dt;
    b.y += b.vy * dt + Math.sin(game.time * 1.7 + b.phase) * 6 * dt;
    if (b.x < -60) b.x = WORLD.w + 60;
    if (b.x > WORLD.w + 60) b.x = -60;
    if (b.y < 40) b.vy = Math.abs(b.vy);
    if (b.y > WORLD.h - 40) b.vy = -Math.abs(b.vy);
  }
}

export function gradeFor(game) {
  const minutes = game.time / 60;
  if (game.score >= 5200 && minutes < 14) return 'S';
  if (game.score >= 4400) return 'A';
  if (game.score >= 3600) return 'B';
  return 'C';
}

export function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function taskDistance(game) {
  const lm = currentTask(game).landmark;
  return Math.round(dist(game.player.x, game.player.y, lm.x, lm.y));
}
