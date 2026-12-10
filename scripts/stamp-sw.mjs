import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(fileURLToPath(new URL('.', import.meta.url)));
const versionMarker = '__TRANSMUTE_VERSION__';
const assetsMarker = '__TRANSMUTE_ASSETS__';
const packageFile = join(root, 'package.json');
const workerFile = join(root, 'dist/sw.js');
const htmlFile = join(root, 'dist/index.html');

const { version } = JSON.parse(readFileSync(packageFile, 'utf8'));
const source = readFileSync(workerFile, 'utf8');
const html = readFileSync(htmlFile, 'utf8');

if (!source.includes(versionMarker)) {
  console.error(`[stamp-sw] ${versionMarker} is missing from dist/sw.js`);
  process.exit(1);
}
if (!source.includes(assetsMarker)) {
  console.error(`[stamp-sw] ${assetsMarker} is missing from dist/sw.js`);
  process.exit(1);
}

// Keep the hashed entry bundles in the install cache. They are the files the
// browser needs before React can render anything; lazy engine chunks stay
// runtime-cached so they do not inflate the first offline install.
const assets = [
  ...new Set(
    [...html.matchAll(/(?:src|href)="([^"]+)"/g)]
      .map((match) => match[1])
      .filter((url) => /\/assets\//.test(url)),
  ),
];
if (!assets.length) {
  console.error('[stamp-sw] no hashed assets were found in dist/index.html');
  process.exit(1);
}

const stamped = source
  .replaceAll(versionMarker, version)
  .replace(assetsMarker, () => JSON.stringify(assets));

writeFileSync(workerFile, stamped);
console.log(`[stamp-sw] cache version: transmute-${version}`);
console.log(`[stamp-sw] precached ${assets.length} entry asset${assets.length === 1 ? '' : 's'}`);
