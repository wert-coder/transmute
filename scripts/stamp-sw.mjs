import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(fileURLToPath(new URL('.', import.meta.url)));
const marker = '__TRANSMUTE_VERSION__';
const packageFile = join(root, 'package.json');
const workerFile = join(root, 'dist/sw.js');

const { version } = JSON.parse(readFileSync(packageFile, 'utf8'));
const source = readFileSync(workerFile, 'utf8');

if (!source.includes(marker)) {
  console.error(`[stamp-sw] ${marker} is missing from dist/sw.js`);
  process.exit(1);
}

writeFileSync(workerFile, source.replaceAll(marker, version));
console.log(`[stamp-sw] cache version: transmute-${version}`);
