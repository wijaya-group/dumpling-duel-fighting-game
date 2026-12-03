// DUMPLING DUEL — hand-in program (Node 22, standard library only).
// It copies this repository's game/ and screenshots/ into /output (or
// MAKEFUN_OUTPUT_DIR outside the grader) and writes /output/dossier.json
// with the vendored make.fun library, so the judge reads exactly what the
// gate reads. It runs twice and must write the same bytes both times.
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, DOSSIER_MAX_BYTES, DOSSIER_MAX_IMAGES } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's caps for this competition: the dossier text cap shapes the
// bytes; the rest refuse an entry the scorer would refuse.
const CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

// Empty the output directory's contents only — never the directory itself:
// the grader runs with /output writable but its parent not.
mkdirSync(outDir, { recursive: true });
for (const entry of readdirSync(outDir)) {
  rmSync(join(outDir, entry), { recursive: true, force: true });
}

cpSync(join(here, 'game'), join(outDir, 'game'), { recursive: true });
mkdirSync(join(outDir, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(outDir, 'screenshots'), { recursive: true });
}

try {
  writeFileSync(join(outDir, 'dossier.json'), buildDossier(outDir, CAPS));
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(listRefusals(outDir));
  console.error(`(buildDossier stopped at the first it met: ${err.message})`);
  process.exitCode = 1;
}

// ---- refusal report: every cap the entry breaks, one line each ----

function walkTree(root) {
  const files = [];
  const dirs = [];
  const stack = [''];
  while (stack.length > 0) {
    const rel = stack.pop();
    const abs = rel === '' ? root : join(root, rel);
    for (const entry of readdirSync(abs, { withFileTypes: true })) {
      const path = rel === '' ? entry.name : `${rel}/${entry.name}`;
      if (entry.isDirectory()) { dirs.push(path); stack.push(path); }
      else if (entry.isFile()) files.push({ path, bytes: statSync(join(root, path)).size });
      else files.push({ path, bytes: -1 }); // symlink or special file
    }
  }
  return { files, dirs };
}

function listRefusals(outDir) {
  const lines = [];
  const n = (v) => v.toLocaleString('en-US');
  const gameRoot = join(outDir, 'game');
  if (!existsSync(gameRoot)) {
    lines.push('dossier: game/ is missing');
  } else {
    const { files, dirs } = walkTree(gameRoot);
    const entries = files.length + dirs.length;
    if (entries > 993) lines.push(`dossier cap: game/ has ${n(entries)} files and directories (max 993)`);
    const total = files.reduce((sum, f) => sum + Math.max(0, f.bytes), 0);
    if (total > 50331648) lines.push(`dossier cap: game/'s files come to ${n(total)} bytes (max 50,331,648)`);
    for (const f of files) {
      if (f.bytes === -1) lines.push(`dossier: game/${f.path} is a symbolic link or special file`);
      if (Buffer.byteLength(f.path) > 1000) lines.push(`dossier cap: game/${f.path} is a path over 1,000 bytes`);
    }
    const index = files.find((f) => f.path === 'index.html');
    if (!index) lines.push('dossier: game/index.html is missing');
    else if (index.bytes > 1048576) lines.push(`dossier cap: game/index.html is ${n(index.bytes)} bytes (max 1,048,576)`);
  }
  const shotsRoot = join(outDir, 'screenshots');
  if (!existsSync(shotsRoot)) {
    lines.push('dossier: screenshots/ is missing');
  } else {
    const shots = readdirSync(shotsRoot, { withFileTypes: true })
      .filter((e) => e.isFile() && !e.name.startsWith('.'))
      .map((e) => e.name)
      .sort();
    if (shots.length === 0) lines.push('dossier: screenshots/ holds no image');
    if (shots.length > 4) lines.push(`dossier cap: screenshots/ has ${n(shots.length)} files (max 4)`);
    const pngMagic = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    for (const name of shots) {
      const path = join(shotsRoot, name);
      const bytes = statSync(path).size;
      if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) lines.push(`dossier: screenshots/${name}: bad name`);
      if (bytes > DOSSIER_MAX_BYTES) lines.push(`dossier cap: screenshots/${name} is ${n(bytes)} bytes (max 262,144)`);
      const head = readFileSync(path).subarray(0, 8);
      if (!head.equals(pngMagic) && !(head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff)) {
        lines.push(`dossier: screenshots/${name} is neither a PNG nor a JPEG`);
      }
    }
  }
  if (lines.length === 0) lines.push('main.ts: no dossier.json written (no local refusal found; see buildDossier error above)');
  return [`main.ts: no dossier.json written: buildDossier refuses this entry (${lines.length} reason${lines.length === 1 ? '' : 's'}):`, ...lines.map((l) => `  ${l}`)].join('\n');
}
