import { copyFile, mkdir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';

const root = dirname(fileURLToPath(new URL('.', import.meta.url)));
const publicDir = join(root, 'public');

const tasks = [
  {
    from: join(root, 'node_modules/@ffmpeg/core/dist/esm/ffmpeg-core.js'),
    to: join(publicDir, 'ffmpeg/ffmpeg-core.js'),
  },
];

const directories = [
  ['node_modules/pdfjs-dist/cmaps', 'public/pdfjs/cmaps'],
  ['node_modules/pdfjs-dist/standard_fonts', 'public/pdfjs/standard_fonts'],
  ['node_modules/pdfjs-dist/wasm', 'public/pdfjs/wasm'],
  ['node_modules/pdfjs-dist/iccs', 'public/pdfjs/iccs'],
];

async function sameSize(a, b) {
  try {
    const [left, right] = await Promise.all([stat(a), stat(b)]);
    return left.size === right.size;
  } catch {
    return false;
  }
}

async function copyIfNeeded(from, to) {
  if (!existsSync(from)) {
    console.warn(`[prepare] missing optional asset: ${from}`);
    return false;
  }
  if (await sameSize(from, to)) return false;
  await mkdir(dirname(to), { recursive: true });
  await copyFile(from, to);
  return true;
}

async function copyDirectory(from, to) {
  if (!existsSync(from)) {
    console.warn(`[prepare] missing optional directory: ${from}`);
    return 0;
  }
  const { readdir } = await import('node:fs/promises');
  await mkdir(to, { recursive: true });
  let copied = 0;
  for (const entry of await readdir(from, { withFileTypes: true })) {
    const source = join(from, entry.name);
    const target = join(to, entry.name);
    if (entry.isDirectory()) {
      copied += await copyDirectory(source, target);
    } else if (await copyIfNeeded(source, target)) {
      copied += 1;
    }
  }
  return copied;
}

/**
 * Cloudflare Pages rejects files over 25 MiB. The raw ffmpeg core is ~31 MB, so it is
 * stored gzipped (~10 MB) and inflated in the browser with DecompressionStream.
 */
async function prepareWasm() {
  const from = join(root, 'node_modules/@ffmpeg/core/dist/esm/ffmpeg-core.wasm');
  const target = join(publicDir, 'ffmpeg/ffmpeg-core.wasm.gz');
  const rawCopy = join(publicDir, 'ffmpeg/ffmpeg-core.wasm');

  if (!existsSync(from)) {
    console.warn(`[prepare] missing optional asset: ${from}`);
    return 0;
  }

  const compressed = gzipSync(await readFile(from), { level: 9 });
  const existed = existsSync(target);
  const current = existed ? (await stat(target)).size : -1;
  const rawExists = existsSync(rawCopy);
  const changed = !existed || current !== compressed.length;
  if (changed) {
    await mkdir(dirname(target), { recursive: true });
    await writeFile(target, compressed);
  }
  // Remove a raw copy left by older builds; it would exceed the Pages file limit.
  await rm(rawCopy, { force: true });

  if (changed || rawExists) {
    console.log(`[prepare] ffmpeg core compressed to ${(compressed.length / 1024 / 1024).toFixed(2)} MB.`);
    return 1;
  }
  return 0;
}

let copied = 0;
for (const task of tasks) {
  if (await copyIfNeeded(task.from, task.to)) copied += 1;
}
for (const [from, to] of directories) {
  copied += await copyDirectory(join(root, from), join(root, to));
}
copied += await prepareWasm();

if (copied > 0) {
  console.log(`[prepare] copied ${copied} engine asset${copied === 1 ? '' : 's'} into public/.`);
} else {
  console.log('[prepare] engine assets are already in place.');
}
