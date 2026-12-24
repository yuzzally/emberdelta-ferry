// World building for Emberdelta Ferry: seeded islands, bridges, decoration,
// pearls, villagers and the lantern task chain. Pure data, no DOM, so the
// headless playtest can import and exercise exactly what the browser runs.

import { BRIDGES, LANDMARKS, PEARLS_TOTAL, TASKS_TOTAL, WORLD } from './config.js';
import { dist, makeRng, segmentDistance } from './random.js';

export function islandNorm(island, x, y) {
  const dx = (x - island.x) / island.rx;
  const dy = (y - island.y) / island.ry;
  return Math.sqrt(dx * dx + dy * dy);
}

export function buildWorld(seed) {
  const rng = makeRng(seed * 7919 + 13);

  // Landmarks keep their names and rough places (the map must stay readable
  // across seeds) but jitter a little, so each seed's delta feels regrown.
  const landmarks = LANDMARKS.map((base, index) => {
    const jitter = index === 0 || index === LANDMARKS.length - 1 ? 24 : 55;
    return {
      ...base,
      index,
      x: base.x + rng.range(-jitter, jitter),
      y: base.y + rng.range(-jitter, jitter),
      discovered: index === 0,
      houses: [],
      lanterns: [],
    };
  });
  const byId = new Map(landmarks.map((l) => [l.id, l]));

  // A small village on every island: houses in a loose ring, lantern poles
  // along the shore path, one tall feature building at the centre.
  for (const lm of landmarks) {
    const houseCount = rng.int(4, 7);
    for (let i = 0; i < houseCount; i++) {
      const angle = (i / houseCount) * Math.PI * 2 + rng.range(-0.3, 0.3);
      const ring = rng.range(0.42, 0.68);
      lm.houses.push({
        x: lm.x + Math.cos(angle) * lm.rx * ring,
        y: lm.y + Math.sin(angle) * lm.ry * ring,
        w: rng.range(44, 66),
        h: rng.range(36, 50),
        roof: lm.roof,
        wall: lm.wall,
        flip: rng.chance(0.5),
      });
    }
    for (let i = 0; i < 6; i++) {
      const angle = (i / 6) * Math.PI * 2 + rng.range(-0.2, 0.2);
      lm.lanterns.push({
        x: lm.x + Math.cos(angle) * lm.rx * 0.82,
        y: lm.y + Math.sin(angle) * lm.ry * 0.82,
        phase: rng.range(0, Math.PI * 2),
      });
    }
  }

  const bridges = BRIDGES.map(([a, b]) => {
    const from = byId.get(a);
    const to = byId.get(b);
    return { a: from, b: to, length: dist(from.x, from.y, to.x, to.y) };
  });

  // Decoration scattered with rejection sampling: mangroves and palms on
  // land, reed tufts in the shallows, rocks and lily pads on the water.
  const trees = [];
  const reeds = [];
  const rocks = [];
  const lilies = [];
  let guard = 0;
  while (trees.length < 340 && guard++ < 6000) {
    const lm = rng.pick(landmarks);
    const angle = rng.range(0, Math.PI * 2);
    const ring = Math.sqrt(rng.next()) * 0.92;
    const x = lm.x + Math.cos(angle) * lm.rx * ring;
    const y = lm.y + Math.sin(angle) * lm.ry * ring;
    if (dist(x, y, lm.x, lm.y) < 95) continue;
    trees.push({ x, y, s: rng.range(0.75, 1.35), kind: rng.chance(0.4) ? 'palm' : 'mangrove', phase: rng.range(0, 6.28) });
  }
  guard = 0;
  while (reeds.length < 420 && guard++ < 9000) {
    const lm = rng.pick(landmarks);
    const angle = rng.range(0, Math.PI * 2);
    const ring = rng.range(0.95, 1.22);
    reeds.push({
      x: lm.x + Math.cos(angle) * lm.rx * ring,
      y: lm.y + Math.sin(angle) * lm.ry * ring,
      s: rng.range(0.7, 1.3),
      phase: rng.range(0, 6.28),
    });
  }
  guard = 0;
  while (rocks.length < 90 && guard++ < 4000) {
    const x = rng.range(60, WORLD.w - 60);
    const y = rng.range(60, WORLD.h - 60);
    if (landmarks.some((lm) => islandNorm(lm, x, y) < 1.05)) continue;
    rocks.push({ x, y, s: rng.range(0.6, 1.6), rot: rng.range(0, 6.28) });
  }
  guard = 0;
  while (lilies.length < 150 && guard++ < 5000) {
    const x = rng.range(60, WORLD.w - 60);
    const y = rng.range(60, WORLD.h - 60);
    if (landmarks.some((lm) => islandNorm(lm, x, y) < 1.02)) continue;
    lilies.push({ x, y, s: rng.range(0.6, 1.25), flower: rng.chance(0.35), phase: rng.range(0, 6.28) });
  }

  // Sixty glow pearls: half tucked on islands, half bobbing in channels so
  // both walking and sailing pay.
  const pearls = [];
  guard = 0;
  while (pearls.length < PEARLS_TOTAL && guard++ < 9000) {
    let x;
    let y;
    if (pearls.length % 2 === 0) {
      const lm = rng.pick(landmarks);
      const angle = rng.range(0, Math.PI * 2);
      const ring = rng.range(0.25, 0.9);
      x = lm.x + Math.cos(angle) * lm.rx * ring;
      y = lm.y + Math.sin(angle) * lm.ry * ring;
    } else {
      x = rng.range(70, WORLD.w - 70);
      y = rng.range(70, WORLD.h - 70);
      if (landmarks.some((lm) => islandNorm(lm, x, y) < 1.08)) continue;
    }
    if (pearls.some((p) => dist(p.x, p.y, x, y) < 70)) continue;
    pearls.push({ x, y, taken: false, phase: rng.range(0, 6.28) });
  }

  // Villagers amble around their home island and wave the ferry in.
  const villagers = [];
  const coats = ['#c94f30', '#31517d', '#3f8f5f', '#e08a2e', '#7a4fa3', '#c96f8e'];
  for (const lm of landmarks) {
    const count = rng.int(2, 4);
    for (let i = 0; i < count; i++) {
      villagers.push({
        home: lm,
        x: lm.x + rng.range(-90, 90),
        y: lm.y + rng.range(-60, 60),
        tx: lm.x,
        ty: lm.y,
        wait: rng.range(0, 3),
        speed: rng.range(26, 44),
        coat: rng.pick(coats),
        phase: rng.range(0, 6.28),
      });
    }
  }

  // Herons and gulls drift over the channels for life.
  const birds = [];
  for (let i = 0; i < 26; i++) {
    birds.push({
      x: rng.range(0, WORLD.w),
      y: rng.range(0, WORLD.h),
      vx: rng.range(-26, 26),
      vy: rng.range(-14, 14),
      phase: rng.range(0, 6.28),
      s: rng.range(0.7, 1.2),
    });
  }

  // The task chain: nine of the twelve middle landmarks in seeded order,
  // then the Dawn Lantern. Each keeper hands you the next lantern, so the
  // gold route redraws after every delivery.
  const middle = landmarks.slice(1, -1);
  const stops = rng.shuffle(middle).slice(0, TASKS_TOTAL - 1);
  const tasks = [...stops, landmarks[landmarks.length - 1]].map((lm, i) => ({
    index: i,
    landmark: lm,
    cargo: CARGO[i % CARGO.length],
    done: false,
  }));

  return { seed, landmarks, byId, bridges, trees, reeds, rocks, lilies, pearls, villagers, birds, tasks };
}

export const CARGO = [
  'a brass storm lantern',
  'a jar of fireflies',
  'a wedding lantern, still warm',
  'a tide-clock lantern',
  'a green glass harbour light',
  'a paper moon lantern',
  'a kettle of ember oil',
  'a lighthouse wick, coiled',
  'a blue festival lantern',
  'the Dawn Lantern itself',
];

// Can the keeper stand here? On an island, or on a plank bridge deck.
export function walkable(world, x, y) {
  if (x < 24 || y < 24 || x > WORLD.w - 24 || y > WORLD.h - 24) return false;
  for (const lm of world.landmarks) {
    if (islandNorm(lm, x, y) <= 0.99) return true;
  }
  for (const bridge of world.bridges) {
    if (segmentDistance(x, y, bridge.a.x, bridge.a.y, bridge.b.x, bridge.b.y).d <= 30) return true;
  }
  return false;
}

// Can the ferry float here? Anywhere the hull is not up on the grass.
// The shore band (norm 0.86..1.0) is the shallows where you board and land.
export function sailable(world, x, y) {
  if (x < 40 || y < 40 || x > WORLD.w - 40 || y > WORLD.h - 40) return false;
  for (const lm of world.landmarks) {
    if (islandNorm(lm, x, y) < 0.84) return false;
  }
  return true;
}

export function nearestLandmark(world, x, y) {
  let best = null;
  let bestD = Infinity;
  for (const lm of world.landmarks) {
    const d = dist(x, y, lm.x, lm.y);
    if (d < bestD) {
      bestD = d;
      best = lm;
    }
  }
  return { landmark: best, distance: bestD };
}

// Is there dry land within reach of the ferry, to step ashore onto?
export function shorePoint(world, x, y) {
  for (let ring = 30; ring <= 150; ring += 24) {
    for (let i = 0; i < 16; i++) {
      const angle = (i / 16) * Math.PI * 2;
      const px = x + Math.cos(angle) * ring;
      const py = y + Math.sin(angle) * ring;
      if (walkable(world, px, py)) return { x: px, y: py };
    }
  }
  return null;
}
