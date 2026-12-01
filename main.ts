// Salt & Thunder — make.fun hand-in program.
//
// Run by the grader as:  mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// It writes the playable game and the four screenshots into the output
// directory, then builds the dossier from that directory with the kit's
// vendored library. The output directory is only ever created, never wiped.
// Standard library only; the screenshots are painted by the software
// rasterizer in ./src and encoded by the baseline JPEG writer in ./src.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';
import type { DossierCaps } from './vendor/makefun-game.ts';
import { encodeJpeg } from './src/jpeg.ts';
import { SHOTS } from './src/scenes.ts';
import { GAME_INDEX_HTML, GAME_MAIN_JS } from './src/game-source.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const SHOT_MAX_BYTES = 262144;

function main(): void {
  mkdirSync(out, { recursive: true });
  mkdirSync(join(out, 'game'), { recursive: true });
  mkdirSync(join(out, 'screenshots'), { recursive: true });

  // The playable game, handed in as plain static files.
  writeFileSync(join(out, 'game', 'index.html'), GAME_INDEX_HTML);
  writeFileSync(join(out, 'game', 'main.js'), GAME_MAIN_JS);

  // The four screenshots, re-rendered deterministically every run.
  for (const shot of SHOTS) {
    const canvas = shot.paint();
    const jpeg = encodeJpeg({ w: canvas.w, h: canvas.h, data: canvas.data }, SHOT_MAX_BYTES);
    writeFileSync(join(out, 'screenshots', shot.name), jpeg);
    console.log(`${shot.name}: ${jpeg.length} bytes`);
  }

  // The dossier, written exactly as buildDossier returns it.
  const caps: DossierCaps = {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
    game_path_max_bytes: 1000,
  };
  const dossier = buildDossier(out, caps);
  writeFileSync(join(out, 'dossier.json'), dossier);
  console.log(`dossier.json: ${dossier.length} bytes`);
}

main();
