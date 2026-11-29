// Upfall Quarry's hand-in program (Node 22+, standard library only).
//
// The game is this repository's game/ folder: plain static files a desktop browser loads offline,
// with index.html and its ES modules, no library and no network request. This program puts the
// entry together for the grader: it copies game/ and screenshots/ into the output directory and
// writes dossier.json there, the summary the judge reads, with the vendored make.fun library.
//
// The output directory is MAKEFUN_OUTPUT_DIR when it is set (outside the grader, out/ stands in for
// /output), and /output otherwise. Run it as:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// and play the game locally with `node serve.ts`, then open http://localhost:8080.
import { cpSync, existsSync, mkdirSync, statSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

/** This repository's root: the folder holding game/, screenshots/, main.ts and vendor/. */
const root = fileURLToPath(new URL('.', import.meta.url));

/**
 * The caps the judge's own gate checks the entry against (its gate.json). Only text_max_bytes
 * shapes the dossier's bytes; the rest refuse what the scorer would refuse, so this program fails
 * here rather than at grading time: no more than 4 screenshots or one over 256 KiB, at most 993
 * files and directories under game/ (the output directory itself holds 1,000, shared with
 * screenshots/ and dossier.json), at most 48 MiB of game files, and every game path under 1,000
 * UTF-8 bytes.
 */
const CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function fail(message: string): never {
  console.error(`main.ts: ${message}`);
  process.exit(1);
}

const configured = process.env.MAKEFUN_OUTPUT_DIR?.trim();
const outputDir = configured && configured.length > 0 ? resolve(configured) : '/output';
const gameDir = join(root, 'game');
const shotsDir = join(root, 'screenshots');

if (!existsSync(gameDir) || !statSync(gameDir).isDirectory()) {
  fail(`there is no game/ directory beside main.ts at ${gameDir}`);
}

mkdirSync(outputDir, { recursive: true });
cpSync(gameDir, join(outputDir, 'game'), { recursive: true, force: true });

if (existsSync(shotsDir)) {
  cpSync(shotsDir, join(outputDir, 'screenshots'), { recursive: true, force: true });
} else {
  console.warn('main.ts: no screenshots/ directory here, so the dossier goes in with no images');
}

const dossier = buildDossier(outputDir, CAPS);
const dossierPath = join(outputDir, 'dossier.json');
writeFileSync(dossierPath, dossier);

console.log(`main.ts: ${dossierPath} written, ${dossier.length} bytes`);
