// Emberdelta Ferry, tuning in one place. The world is a river delta of
// 3,600 by 2,400 paces: fourteen named island villages, plank bridges
// between some of them, open water everywhere else, and one lantern ferry.

export const WORLD = { w: 3600, h: 2400 };
export const SEED_MAX = 9999;

// Fourteen landmarks. The first is home dock, the last is where the final
// lantern must burn; the twelve between them supply the nine middle stops
// of every run, so the seeded order has P(12, 9) = 79,833,600 possibilities.
export const LANDMARKS = [
  { id: 'emberdock', name: 'Emberdock', x: 430, y: 1240, rx: 330, ry: 250, roof: '#c94f30', wall: '#f2d8a7', kind: 'dock' },
  { id: 'lantern-quay', name: 'Lantern Quay', x: 960, y: 1010, rx: 300, ry: 225, roof: '#e08a2e', wall: '#f7e3b0', kind: 'market' },
  { id: 'heron-shrine', name: 'Heron Shrine', x: 760, y: 500, rx: 285, ry: 215, roof: '#7a4fa3', wall: '#e9ddf2', kind: 'shrine' },
  { id: 'saltpan-steps', name: 'Saltpan Steps', x: 1370, y: 540, rx: 310, ry: 220, roof: '#d9d3c3', wall: '#faf3df', kind: 'salt' },
  { id: 'reedmarket', name: 'Reedmarket', x: 1460, y: 1280, rx: 320, ry: 240, roof: '#3f8f5f', wall: '#eef0c8', kind: 'market' },
  { id: 'firefly-hollow', name: 'Firefly Hollow', x: 1010, y: 1860, rx: 300, ry: 230, roof: '#2e6f6a', wall: '#d8ecd2', kind: 'hollow' },
  { id: 'mangrove-chapel', name: 'Mangrove Chapel', x: 1960, y: 900, rx: 305, ry: 235, roof: '#8a5a33', wall: '#f0dfc0', kind: 'chapel' },
  { id: 'gator-bend', name: 'Gator Bend Ferry', x: 1660, y: 1820, rx: 315, ry: 235, roof: '#5c7a3a', wall: '#e6e8bd', kind: 'ferry' },
  { id: 'tidebell-tower', name: 'Tidebell Tower', x: 2400, y: 520, rx: 290, ry: 225, roof: '#31517d', wall: '#dfe8f2', kind: 'tower' },
  { id: 'pearl-camp', name: 'Pearl Diving Camp', x: 2180, y: 1460, rx: 310, ry: 240, roof: '#c96f8e', wall: '#f7e0da', kind: 'camp' },
  { id: 'monsoon-granary', name: 'Monsoon Granary', x: 2680, y: 1100, rx: 325, ry: 245, roof: '#b5762a', wall: '#f4e2b8', kind: 'granary' },
  { id: 'coral-kiln', name: 'Coral Kiln', x: 3080, y: 620, rx: 295, ry: 220, roof: '#d95f43', wall: '#f6d9c4', kind: 'kiln' },
  { id: 'stormwatch', name: 'Stormwatch Post', x: 3200, y: 1580, rx: 300, ry: 235, roof: '#4a5a6a', wall: '#dde3e0', kind: 'watch' },
  { id: 'dawn-lantern', name: 'Dawn Lantern', x: 3340, y: 1060, rx: 280, ry: 230, roof: '#e8b13a', wall: '#fff3cf', kind: 'beacon' },
];

// Eighteen plank bridges. On foot you can cross the whole delta over these,
// but the ferry is faster on the long eastward legs.
export const BRIDGES = [
  ['emberdock', 'lantern-quay'],
  ['emberdock', 'heron-shrine'],
  ['emberdock', 'firefly-hollow'],
  ['lantern-quay', 'heron-shrine'],
  ['lantern-quay', 'reedmarket'],
  ['lantern-quay', 'saltpan-steps'],
  ['saltpan-steps', 'reedmarket'],
  ['saltpan-steps', 'mangrove-chapel'],
  ['reedmarket', 'mangrove-chapel'],
  ['reedmarket', 'gator-bend'],
  ['firefly-hollow', 'gator-bend'],
  ['mangrove-chapel', 'tidebell-tower'],
  ['mangrove-chapel', 'pearl-camp'],
  ['gator-bend', 'pearl-camp'],
  ['tidebell-tower', 'monsoon-granary'],
  ['pearl-camp', 'monsoon-granary'],
  ['monsoon-granary', 'coral-kiln'],
  ['monsoon-granary', 'dawn-lantern'],
  ['stormwatch', 'dawn-lantern'],
];

export const TASKS_TOTAL = 10; // nine seeded middle stops, then the Dawn Lantern
export const PEARLS_TOTAL = 60;
export const PEARL_SCORE = 25;
export const DELIVERY_SCORE = 300;
export const DISCOVERY_SCORE = 60;

export const PLAYER = {
  walkSpeed: 235,
  sprintSpeed: 355,
  radius: 16,
  staminaMax: 100,
  staminaDrain: 26,
  staminaRegen: 20,
};

export const FERRY = {
  speed: 330,
  boostSpeed: 520,
  turnRate: 2.6,
  boostMax: 100,
  boostDrain: 30,
  boostRegen: 14,
  boardRange: 120,
};

export const COLORS = {
  waterDeep: '#0a4a5c',
  waterMid: '#11707f',
  waterLight: '#1b93a0',
  foam: 'rgba(220,245,240,0.55)',
  sand: '#e8cf9a',
  sandDark: '#d9b978',
  grass: '#5da860',
  grassDark: '#47884e',
  grassLight: '#7cc47c',
  path: '#cbb27f',
  wood: '#8a5a33',
  woodDark: '#6b4226',
  gold: '#ffc93c',
  goldSoft: '#ffe08a',
  ink: '#12303a',
  paper: '#fff7e0',
};
