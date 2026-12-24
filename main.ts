// Emberdelta Ferry hand-in program (Node 22, standard library only).
//
// The game itself is the static site under game/: plain ES modules and a
// canvas, no build step, no network request, playable offline in desktop
// Chrome. This program copies game/ and screenshots/ from beside itself
// into the output directory and writes dossier.json there with the vendored
// make.fun library, which is the summary the judge reads.
//
// Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Serve the game locally with `node serve.ts`, then open the printed URL.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';
import type { DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The caps the scorer enforces: at most four screenshots of 256 KiB each,
// a bounded game tree, and a dossier text budget. Passing them here means
// a local run refuses exactly what the grader would refuse.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function copyEntry(): void {
  mkdirSync(out, { recursive: true });
  cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
  mkdirSync(join(out, 'screenshots'), { recursive: true });
  if (existsSync(join(here, 'screenshots'))) {
    cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
  }
}

copyEntry();
try {
  const dossier = buildDossier(out, caps);
  writeFileSync(join(out, 'dossier.json'), dossier);
  console.log(`emberdelta-ferry: dossier.json written (${dossier.length} bytes) to ${out}`);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  // buildDossier stops at its first refusal; the report below lists every
  // cap the copied tree breaks so one local run shows all the fixes.
  console.error(`emberdelta-ferry: no dossier.json written: ${err.message}`);
  for (const line of refusalLines(out)) console.error(`  ${line}`);
  process.exitCode = 1;
}

// ---- refusal report: every cap the copied tree breaks, in plain lines ----

import { lstatSync, readdirSync } from 'node:fs';

const SHOT_MAX_BYTES = 262144;
const SHOT_MAX_COUNT = 4;

function refusalLines(dir: string): string[] {
  const lines: string[] = [];
  const n = (v: number): string => v.toLocaleString('en-US');

  // game/: plain files only, bounded count and size, index.html at the root.
  const gameDir = join(dir, 'game');
  let entries = 0;
  let bytes = 0;
  let hasIndex = false;
  const stack: string[] = [''];
  while (stack.length > 0) {
    const rel = stack.pop() as string;
    let listing;
    try {
      listing = readdirSync(rel === '' ? gameDir : join(gameDir, rel), { withFileTypes: true });
    } catch {
      lines.push(`game/${rel} cannot be read`);
      continue;
    }
    for (const entry of listing) {
      const path = rel === '' ? entry.name : `${rel}/${entry.name}`;
      entries++;
      if (Buffer.byteLength(path) > caps.game_path_max_bytes!) {
        lines.push(`game/${path} path is ${n(Buffer.byteLength(path))} bytes (max ${n(caps.game_path_max_bytes!)})`);
      }
      const st = lstatSync(join(gameDir, path));
      if (st.isDirectory()) stack.push(path);
      else if (st.isFile()) {
        bytes += st.size;
        if (path === 'index.html') {
          hasIndex = true;
          if (st.size > 1048576) lines.push(`game/index.html is ${n(st.size)} bytes (max 1,048,576)`);
        }
      } else {
        lines.push(`game/${path} is a link or special file (plain files only)`);
      }
    }
  }
  if (!hasIndex) lines.push('game/index.html is missing');
  if (entries > caps.game_max_files!) lines.push(`game/ has ${n(entries)} entries (max ${n(caps.game_max_files!)})`);
  if (bytes > caps.game_max_bytes!) lines.push(`game/ files total ${n(bytes)} bytes (max ${n(caps.game_max_bytes!)})`);

  // screenshots/: three or four PNG/JPEG images, each at most 256 KiB.
  const shotsDir = join(dir, 'screenshots');
  let shots: string[] = [];
  try {
    shots = readdirSync(shotsDir, { withFileTypes: true })
      .filter((e) => e.isFile() && !e.name.startsWith('.'))
      .map((e) => e.name)
      .sort();
  } catch {
    lines.push('screenshots/ is missing');
  }
  if (shots.length > SHOT_MAX_COUNT) lines.push(`screenshots/ has ${shots.length} files (max ${SHOT_MAX_COUNT})`);
  for (const name of shots) {
    const size = lstatSync(join(shotsDir, name)).size;
    if (size > SHOT_MAX_BYTES) lines.push(`screenshots/${name} is ${n(size)} bytes (max ${n(SHOT_MAX_BYTES)})`);
    if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) lines.push(`screenshots/${name} has an invalid name`);
  }
  return lines;
}
