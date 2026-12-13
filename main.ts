// Lantern Cove — make.fun entry program (Node 22, standard library only).
//
// The game itself is the static site in game/ (index.html plus ES modules,
// no network, no assets: every pixel and sound is generated in code). This
// program hands it in: it copies game/ and screenshots/ beside this file to
// the output directory (/output in the grader, or $MAKEFUN_OUTPUT_DIR when
// run locally) and writes dossier.json there with the vendored make.fun
// library, under the scorer's caps. If the dossier builder refuses, every
// refusal found locally is printed with the path and cap it broke, and the
// process exits non-zero — run it locally before submitting to read them.
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//   node serve.ts        # then open http://localhost:8080 to play

import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's caps: dossier text budget, at most 4 screenshots of 256 KiB,
// and game/ bounded to 993 entries / 48 MiB / 1000-byte paths.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

try {
  const dossier = buildDossier(out, caps);
  writeFileSync(join(out, 'dossier.json'), dossier);
  const shots = readdirSync(join(out, 'screenshots')).filter((n) => !n.startsWith('.'));
  console.log(
    `Lantern Cove: game + ${shots.length} screenshots (${shots.join(', ')}) ` +
    `and a ${Buffer.byteLength(dossier)}-byte dossier.json written to ${out}`,
  );
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`main.ts: no dossier.json written — ${err.message}`);
  for (const line of localRefusals(out, caps)) console.error(`  ${line}`);
  process.exitCode = 1;
}

/**
 * Best-effort local mirror of the dossier rules, so one run reports every
 * problem instead of stopping at the first refusal like buildDossier does.
 */
function localRefusals(dir: string, caps: DossierCaps): string[] {
  const found: string[] = [];
  const walk = (root: string, rel: string, visit: (path: string, size: number) => void) => {
    let entries;
    try { entries = readdirSync(join(root, rel), { withFileTypes: true }); }
    catch { found.push(`cannot read ${rel || root}`); return; }
    for (const e of entries) {
      const path = rel ? `${rel}/${e.name}` : e.name;
      if (e.isDirectory()) walk(root, path, visit);
      else if (e.isFile()) visit(path, lstatSync(join(root, path)).size);
      else found.push(`game/${path} is not a plain file`);
    }
  };

  let gameFiles = 0;
  let gameBytes = 0;
  let hasIndex = false;
  walk(join(dir, 'game'), '', (path, size) => {
    gameFiles += 1;
    gameBytes += size;
    if (path === 'index.html') hasIndex = true;
    if (Buffer.byteLength(path) > (caps.game_path_max_bytes ?? 1000)) {
      found.push(`game/${path} path exceeds ${caps.game_path_max_bytes} bytes`);
    }
  });
  if (!hasIndex) found.push('game/index.html is missing');
  if (gameFiles > (caps.game_max_files ?? Infinity)) {
    found.push(`game/ has ${gameFiles} files (max ${caps.game_max_files})`);
  }
  if (gameBytes > (caps.game_max_bytes ?? Infinity)) {
    found.push(`game/ totals ${gameBytes} bytes (max ${caps.game_max_bytes})`);
  }

  const shotsDir = join(dir, 'screenshots');
  const shots = existsSync(shotsDir)
    ? readdirSync(shotsDir).filter((n) => !n.startsWith('.')).sort()
    : [];
  if (shots.length === 0) found.push('screenshots/ holds no image');
  if (shots.length > (caps.screenshots?.max ?? 4)) {
    found.push(`screenshots/ has ${shots.length} files (max ${caps.screenshots?.max}): ${shots.join(', ')}`);
  }
  for (const name of shots) {
    const size = lstatSync(join(shotsDir, name)).size;
    if (size > (caps.screenshots?.max_bytes ?? 262144)) {
      found.push(`screenshots/${name} is ${size} bytes (max ${caps.screenshots?.max_bytes})`);
    }
  }
  return found;
}
