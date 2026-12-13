// Hand-in for Ashfall Tactics: copy game/ and screenshots/ to the output directory, then write
// dossier.json with the kit's buildDossier and the scorer's caps. Run it with
//   MAKEFUN_OUTPUT_DIR=out node main.ts
// and it prints how many bytes the dossier came to; when the library refuses the entry it prints
// every reason it can find and exits 1.

import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, readSync, closeSync, openSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, DOSSIER_MAX_BYTES, DOSSIER_MAX_IMAGES, GAME_PATH_MAX_BYTES, INDEX_HTML_MAX_BYTES, type DossierCaps } from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The gate's own caps (reference/gate.json): only the text cap shapes the bytes; the rest are
// here so a local run refuses what the scorer would refuse.
const SCORER_CAPS: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

/** Copy this repository's game/ and screenshots/ into the directory the grader reads. */
function stageEntry(from: string, to: string): void {
  mkdirSync(to, { recursive: true });
  for (const folder of ['game', 'screenshots']) {
    const source = join(from, folder);
    if (!existsSync(source)) continue;
    cpSync(source, join(to, folder), { recursive: true });
  }
}

/** Walk game/ the way buildDossier does and list every rule it would refuse, not just the first. */
function listRefusals(dir: string, caps: DossierCaps): string[] {
  const reasons: string[] = [];
  const count = (value: number): string => value.toLocaleString('en-US');
  const gameDir = join(dir, 'game');
  const maxEntries = caps.game_max_files ?? Infinity;
  const maxBytes = caps.game_max_bytes ?? Infinity;
  const maxPath = caps.game_path_max_bytes ?? GAME_PATH_MAX_BYTES;

  let entries = 0;
  let bytes = 0;
  let hasIndex = false;
  const pending = [''];
  const isDir = (path: string): boolean => {
    try {
      return lstatSync(path).isDirectory();
    } catch {
      return false;
    }
  };
  if (!isDir(gameDir)) {
    reasons.push('game/ is missing or is not a directory');
  } else {
    while (pending.length > 0) {
      const rel = pending.pop() as string;
      let listing;
      try {
        listing = readdirSync(rel === '' ? gameDir : join(gameDir, rel), { withFileTypes: true });
      } catch {
        reasons.push(`game/${rel} cannot be read`);
        continue;
      }
      for (const entry of listing) {
        const path = rel === '' ? entry.name : `${rel}/${entry.name}`;
        entries += 1;
        if (Buffer.byteLength(path) > maxPath) reasons.push(`game/${path} is a path over ${count(maxPath)} bytes`);
        const full = join(gameDir, path);
        const stats = lstatSync(full);
        if (stats.isDirectory()) pending.push(path);
        else if (stats.isFile()) {
          bytes += stats.size;
          if (path === 'index.html') {
            hasIndex = true;
            if (stats.size > INDEX_HTML_MAX_BYTES) reasons.push(`game/index.html is ${count(stats.size)} bytes (max ${count(INDEX_HTML_MAX_BYTES)})`);
          }
        } else reasons.push(`game/${path} is a symlink or special file`);
      }
    }
    if (entries > maxEntries) reasons.push(`game/ holds ${count(entries)} files and directories (max ${count(maxEntries)})`);
    if (bytes > maxBytes) reasons.push(`game/ holds ${count(bytes)} bytes (max ${count(maxBytes)})`);
    if (!hasIndex) reasons.push('game/index.html is missing');
  }

  const shotsDir = join(dir, 'screenshots');
  const maxShots = Math.min(caps.screenshots?.max ?? DOSSIER_MAX_IMAGES, DOSSIER_MAX_IMAGES);
  const maxShotBytes = Math.min(caps.screenshots?.max_bytes ?? DOSSIER_MAX_BYTES, DOSSIER_MAX_BYTES);
  if (!isDir(shotsDir)) {
    reasons.push('screenshots/ is missing or is not a directory');
  } else {
    const shots = readdirSync(shotsDir, { withFileTypes: true })
      .filter((entry) => entry.isFile() && !entry.name.startsWith('.'))
      .map((entry) => entry.name)
      .sort();
    if (shots.length === 0) reasons.push('screenshots/ holds no image (the first by name is the cover)');
    if (shots.length > maxShots) reasons.push(`screenshots/ holds ${shots.length} images (max ${maxShots})`);
    const pngHeader = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    for (const name of shots) {
      const full = join(shotsDir, name);
      const bytesOnDisk = lstatSync(full).size;
      if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) reasons.push(`screenshots/${name}: a name is letters, digits and . _ -`);
      if (bytesOnDisk > maxShotBytes) reasons.push(`screenshots/${name} is ${count(bytesOnDisk)} bytes (max ${count(maxShotBytes)})`);
      const head = Buffer.alloc(8);
      const fd = openSync(full, 'r');
      try {
        readSync(fd, head, 0, 8, 0);
      } finally {
        closeSync(fd);
      }
      const isPng = head.equals(pngHeader);
      const isJpeg = head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
      if (!isPng && !isJpeg) reasons.push(`screenshots/${name} is neither a PNG nor a JPEG`);
    }
  }
  return reasons;
}

stageEntry(repoRoot, outputDir);

try {
  const dossier = buildDossier(outputDir, SCORER_CAPS);
  writeFileSync(join(outputDir, 'dossier.json'), dossier);
  console.log(`dossier.json: ${dossier.byteLength.toLocaleString('en-US')} bytes`);
} catch (error) {
  if (!(error instanceof DossierError)) throw error;
  const reasons = listRefusals(outputDir, SCORER_CAPS);
  console.error('main.ts: no dossier.json written, buildDossier refuses this entry:');
  if (reasons.length === 0) console.error(`  (no reason found by the local scan; the library said: ${error.message})`);
  else for (const reason of reasons) console.error(`  ${reason}`);
  console.error(`  buildDossier stopped at: ${error.message}`);
  process.exitCode = 1;
}
