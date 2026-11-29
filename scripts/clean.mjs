import { rm } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(fileURLToPath(new URL('.', import.meta.url)));

const targets = [
  'dist',
  'coverage',
  'test-results',
  'public/ffmpeg',
  'public/pdfjs',
];

for (const target of targets) {
  await rm(join(root, target), { recursive: true, force: true });
  console.log(`[clean] removed ${target}`);
}
