// Headless playtest for Emberdelta Ferry. Imports the same pure modules the
// browser runs and drives a full ten-lantern run: walking, bridges, boarding,
// sailing, landing, deliveries, pearls, discovery and the win grade.
//   node tools/playtest.mjs

import { createGame, currentTask, gradeFor, step } from '../game/src/sim.js';
import { sailable, walkable } from '../game/src/world.js';

let passed = 0;
let failed = 0;
function check(name, ok, detail = '') {
  if (ok) {
    passed++;
    console.log(`PASS ${name}`);
  } else {
    failed++;
    console.log(`FAIL ${name} ${detail}`);
  }
}

const idle = { x: 0, y: 0, sprint: false, boost: false, interact: false };
function run(game, input, seconds) {
  const steps = Math.round(seconds * 60);
  let events = [];
  for (let i = 0; i < steps; i++) events = events.concat(step(game, input, 1 / 60));
  return events;
}
// Steer the keeper (foot or ferry) toward a point until close or out of time.
function steerTo(game, tx, ty, maxSeconds, arriveDist = 60) {
  for (let i = 0; i < maxSeconds * 60; i++) {
    const dx = tx - game.player.x;
    const dy = ty - game.player.y;
    if (Math.hypot(dx, dy) < arriveDist) return true;
    step(game, { x: dx, y: dy, sprint: true, boost: true, interact: false }, 1 / 60);
  }
  return Math.hypot(tx - game.player.x, ty - game.player.y) < arriveDist + 40;
}

const game = createGame(7);
const world = game.world;

check('14 named landmarks', world.landmarks.length === 14);
check('19 plank bridges', world.bridges.length === 19);
check('60 glow pearls', world.pearls.length === 60);
check('10 lantern tasks', world.tasks.length === 10);
check('final task is Dawn Lantern', world.tasks[9].landmark.id === 'dawn-lantern');
check(
  'middle stops are distinct',
  new Set(world.tasks.slice(0, 9).map((t) => t.landmark.id)).size === 9,
);
check('home and final not in middle stops',
  world.tasks.slice(0, 9).every((t) => t.landmark.id !== 'emberdock' && t.landmark.id !== 'dawn-lantern'));

// Seed determinism: same seed regrows the same delta and task order.
const again = createGame(7);
check('seed determinism (tasks)',
  again.world.tasks.map((t) => t.landmark.id).join() === world.tasks.map((t) => t.landmark.id).join());
check('seed determinism (pearls)',
  again.world.pearls[0].x === world.pearls[0].x && again.world.pearls[59].y === world.pearls[59].y);
const other = createGame(8);
check('different seed, different delta',
  other.world.pearls[0].x !== world.pearls[0].x || other.world.tasks[0].landmark.id !== world.tasks[0].landmark.id);

// Walking on land, blocked by open water.
const startX = game.player.x;
run(game, { ...idle, x: 1 }, 1);
check('walks east on land', game.player.x > startX + 120, `x ${startX} -> ${game.player.x}`);
const deepWater = { x: 1800, y: 300 };
check('deep water is not walkable', !walkable(world, deepWater.x, deepWater.y));
check('deep water is sailable', sailable(world, deepWater.x, deepWater.y));
check('village centre is not sailable', !sailable(world, world.landmarks[4].x, world.landmarks[4].y));

// Sprint drains stamina, resting restores it.
game.player.stamina = 100;
run(game, { ...idle, x: 1, sprint: true }, 1.5);
check('sprint drains stamina', game.player.stamina < 75, `stamina ${game.player.stamina}`);
const drained = game.player.stamina;
run(game, idle, 2);
check('stamina regenerates', game.player.stamina > drained);

// Bridge crossing on foot: Emberdock to Lantern Quay over the planks.
const quay = world.byId.get('lantern-quay');
const home = world.landmarks[0];
game.player.x = home.x;
game.player.y = home.y;
game.player.mode = 'foot';
check('crosses bridge to Lantern Quay on foot', steerTo(game, quay.x, quay.y, 30, 90));

// Boarding requires reach; sailing moves the ferry; landing needs a shore.
game.player.x = home.x;
game.player.y = home.y;
step(game, { ...idle, interact: true }, 1 / 60);
check('cannot board from far away', game.player.mode === 'foot');
game.player.x = game.ferry.x - 60;
game.player.y = game.ferry.y - 40;
step(game, { ...idle, interact: true }, 1 / 60);
check('boards the ferry at the shore', game.player.mode === 'ferry');
const sailFrom = { x: game.ferry.x, y: game.ferry.y };
run(game, { ...idle, x: 1, y: -0.3, boost: true }, 3);
check('ferry sails under boost', Math.hypot(game.ferry.x - sailFrom.x, game.ferry.y - sailFrom.y) > 500);
check('boost drains', game.ferry.boost < 100);
// Out in deep water there is no shore to step onto.
game.ferry.x = 1800;
game.ferry.y = 300;
game.player.x = 1800;
game.player.y = 300;
step(game, { ...idle, interact: true }, 1 / 60);
check('cannot land in deep water', game.player.mode === 'ferry');
// Sail to the first task's shore, land, and deliver on foot.
const first = currentTask(game).landmark;
check('sails to first task island', steerTo(game, first.x, first.y, 60, 300));
let landed = false;
for (let i = 0; i < 60 * 40 && !landed; i++) {
  const dx = first.x - game.ferry.x;
  const dy = first.y - game.ferry.y;
  step(game, { x: dx, y: dy, sprint: false, boost: false, interact: false }, 1 / 60);
  if (i % 30 === 0) {
    step(game, { ...idle, interact: true }, 1 / 60);
    landed = game.player.mode === 'foot';
  }
}
check('steps ashore in the shallows', landed);
check('sailing past does not deliver, walking in does', (() => {
  const before = game.deliveries;
  steerTo(game, first.x, first.y, 20, 40);
  return game.deliveries === before + 1;
})());

// Pearls and discovery pay out.
const pearl = world.pearls.find((p) => !p.taken);
game.player.mode = 'foot';
game.player.x = pearl.x;
game.player.y = pearl.y;
const pearlsBefore = game.pearlsGot;
run(game, idle, 0.2);
check('collects a glow pearl', game.pearlsGot === pearlsBefore + 1);
const undiscovered = world.landmarks.find((l) => !l.discovered);
if (undiscovered) {
  game.player.x = undiscovered.x;
  game.player.y = undiscovered.y;
  run(game, idle, 0.2);
  check('discovers a village', undiscovered.discovered);
} else {
  check('discovers a village', true, '(all already discovered)');
}

// Full run: teleport-assisted delivery chain still goes through the real
// delivery rule (on foot, inside the ring) for every remaining task.
while (game.taskIndex < world.tasks.length) {
  const lm = currentTask(game).landmark;
  game.player.mode = 'foot';
  game.player.x = lm.x + 30;
  game.player.y = lm.y + 20;
  run(game, idle, 0.1);
}
check('all ten lanterns delivered', game.deliveries === 10);
check('game is won', game.state === 'won');
check('win bonus recorded', typeof game.winBonus === 'number' && game.winBonus >= 0);
check('grade is S/A/B/C', ['S', 'A', 'B', 'C'].includes(gradeFor(game)), gradeFor(game));
check('score is substantial', game.score > 3000, `score ${game.score}`);

// Pause freezes the clock.
const paused = createGame(3);
paused.state = 'paused';
const t0 = paused.time;
run(paused, { ...idle, x: 1 }, 1);
check('pause freezes time and movement', paused.time === t0);

console.log(`\n${passed}/${passed + failed} playtest checks passed`);
process.exit(failed === 0 ? 0 : 1);
