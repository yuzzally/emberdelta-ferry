# Emberdelta Ferry

[![make.fun](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/c/best-open-world-game-20261224-0000)
[![rank](https://make.fun/badge/best-open-world-game-20261224-0000/yuzzally/emberdelta-ferry/rank.svg)](https://make.fun/c/best-open-world-game-20261224-0000)
[![reward](https://make.fun/badge/best-open-world-game-20261224-0000/yuzzally/emberdelta-ferry/reward.svg)](https://make.fun/c/best-open-world-game-20261224-0000)

**Every lantern you deliver redraws your route across a river delta you
cross on foot over plank bridges and by sailing the lantern ferry.**
9,999 seeded deltas, 79,833,600 possible delivery orders, 14 named
landmarks, 19 plank bridges, 60 glow pearls, 10 lanterns to light.

You are the delta's lantern keeper. Fourteen island villages, from
Emberdock to the Dawn Lantern, wait for their evening light. Each keeper
hands you the next lantern, so the gold route across the water redraws
after every delivery. Walk the bridges and sprint the island paths, or
board the ferry in the shallows and boost down the channels, but a
delivery only counts when you step ashore and carry the lantern in
yourself.

## Play

Open `game/index.html` in desktop Chrome, or serve it:

```sh
node serve.ts        # then open http://localhost:8080
```

Add `?seed=1234` (1 to 9999) for a different delta: islands shift, pearls
and decoration regrow, and nine of the twelve middle villages are drawn
in a new order before the final run to the Dawn Lantern. The game is
plain static files with no build step and makes no network requests, so
it plays fully offline.

## Controls

| Input | Action |
| --- | --- |
| WASD / arrow keys | Walk, or sail the ferry |
| E | Board the ferry / step ashore in the shallows |
| SHIFT | Sprint on foot (stamina) |
| SPACE | Ferry boost |
| M | Full delta map |
| Click | Set a waypoint (world or minimap) |
| P / ESC | Pause |
| N | Sound on/off |
| R | Restart this seed |

## The world

- **14 named landmarks**, each its own island village: Emberdock,
  Lantern Quay, Heron Shrine, Saltpan Steps, Reedmarket, Firefly Hollow,
  Mangrove Chapel, Gator Bend Ferry, Tidebell Tower, Pearl Diving Camp,
  Monsoon Granary, Coral Kiln, Stormwatch Post and the Dawn Lantern.
- **19 plank bridges** make the whole delta crossable on foot; the ferry
  is faster on the long eastward legs and reaches every shore.
- **10-lantern task chain** with a task card showing cargo and live
  distance, a flowing gold route in the world and on the minimap, a
  compass arrow, and a full map on M.
- **60 glow pearls**, village discovery bonuses, wandering villagers,
  herons, reed beds, lily pads, and a WebAudio synth for water, chimes
  and delivery bells. No audio or image files: everything is drawn and
  sounded by code.
- Finish all ten deliveries for a grade from C to S based on score,
  pearls, discovery and time.

## Hand in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` (Node 22, standard library only) copies `game/` and
`screenshots/` to the output directory and writes `dossier.json` with
the vendored make.fun library in `vendor/makefun-game.ts`.

Headless rules check, driving the same modules the browser runs:

```sh
node tools/playtest.mjs
```

## Layout

- `game/index.html` plus `game/src/` modules: `config`, `random`,
  `world` (seeded generation), `sim` (movement, ferry, tasks, grading),
  `render`, `hud`, `audio`, `main`.
- `screenshots/` holds four real 1280x720 renders: cover, sailing, full
  map and finish, captured from the game's `?shot=` scenes.
- `main.ts`, `serve.ts`, `shots.json`, `vendor/makefun-game.ts`.

Built for the [make.fun](https://make.fun/c/best-open-world-game-20261224-0000)
open world game bounty. New to make.fun? Join with referral code
`fsk7668w`: https://make.fun/?ref=fsk7668w

## License

MIT, see [LICENSE](LICENSE).
