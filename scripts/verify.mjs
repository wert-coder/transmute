import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(fileURLToPath(new URL('.', import.meta.url)));
const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';

function run(label, command, args) {
  console.log(`\n[verify] ${label}`);
  const result = spawnSync(command, args, {
    cwd: root,
    stdio: 'inherit',
    env: { ...process.env, CI: process.env.CI || '1' },
  });
  if (result.status !== 0) {
    console.error(`[verify] ${label} failed with exit code ${result.status}`);
    process.exit(result.status ?? 1);
  }
}

function checkFile(path, label) {
  const full = join(root, path);
  if (!existsSync(full)) {
    console.error(`[verify] missing ${label}: ${path}`);
    process.exit(1);
  }
  const size = statSync(full).size;
  if (size === 0) {
    console.error(`[verify] empty ${label}: ${path}`);
    process.exit(1);
  }
  console.log(`[verify] ${label}: ${(size / 1024 / 1024).toFixed(2)} MB`);
}

run('PII scan', process.execPath, ['scripts/pii-check.mjs']);
run('typecheck', npm, ['exec', '--', 'tsc', '--noEmit']);
run('unit tests', npm, ['test']);
run('production build', npm, ['run', 'build']);

checkFile('dist/index.html', 'app shell');
checkFile('dist/sw.js', 'service worker');
const serviceWorker = readFileSync(join(root, 'dist/sw.js'), 'utf8');
if (serviceWorker.includes('__TRANSMUTE_VERSION__')) {
  console.error('[verify] service worker cache version was not stamped');
  process.exit(1);
}
if (serviceWorker.includes('__TRANSMUTE_ASSETS__')) {
  console.error('[verify] service worker precache list was not stamped');
  process.exit(1);
}
const builtHtml = readFileSync(join(root, 'dist/index.html'), 'utf8');
const entryAssets = [
  ...new Set(
    [...builtHtml.matchAll(/(?:src|href)="([^"]+)"/g)]
      .map((match) => match[1])
      .filter((url) => url.includes('/assets/')),
  ),
];
const missingAssets = entryAssets.filter((url) => !serviceWorker.includes(url));
if (!entryAssets.length || missingAssets.length) {
  console.error(
    `[verify] service worker does not precache every entry asset${
      missingAssets.length ? `: ${missingAssets.join(', ')}` : ''
    }`,
  );
  process.exit(1);
}
console.log(`[verify] service worker precaches ${entryAssets.length} entry assets`);
checkFile('dist/ffmpeg/ffmpeg-core.wasm.gz', 'ffmpeg core (gzip)');
checkFile('dist/pdfjs/cmaps/UniJIS-UCS2-H.bcmap', 'PDF.js CMaps');
checkFile('dist/pdfjs/standard_fonts/FoxitSerif.pfb', 'PDF.js standard fonts');

const manifestPath = join(root, 'dist/manifest.webmanifest');
if (!existsSync(manifestPath)) {
  console.error('[verify] missing web app manifest');
  process.exit(1);
}

// Cloudflare Pages rejects individual files larger than 25 MiB.
const FILE_LIMIT = 25 * 1024 * 1024;
const oversized = [];
function walk(directory) {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const full = join(directory, entry.name);
    if (entry.isDirectory()) walk(full);
    else if (statSync(full).size > FILE_LIMIT) oversized.push(full);
  }
}
walk(join(root, 'dist'));
if (oversized.length) {
  console.error('[verify] files exceed the 25 MiB Cloudflare Pages limit:');
  for (const file of oversized) console.error(`  ${file}`);
  process.exit(1);
}
console.log('[verify] every dist file is under 25 MiB (Cloudflare Pages limit)');

console.log('\n[verify] all checks passed.');
