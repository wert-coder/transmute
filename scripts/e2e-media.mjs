import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

const root = dirname(fileURLToPath(new URL('.', import.meta.url)));
const dist = join(root, 'dist');
const port = 4600 + Math.floor(Math.random() * 300);
const base = `http://127.0.0.1:${port}/`;
const browserCandidates = [
  process.env.BROWSER_PATH,
  '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Chromium.app/Contents/MacOS/Chromium',
].filter(Boolean);
const executablePath = browserCandidates.find((path) => existsSync(path));

if (!existsSync(join(dist, 'index.html'))) {
  console.error('[media] dist is missing. Run `npm run build` first.');
  process.exit(1);
}
if (!existsSync(join(dist, 'ffmpeg/ffmpeg-core.wasm.gz'))) {
  console.error('[media] ffmpeg core is missing from dist. Run `npm run build` first.');
  process.exit(1);
}
if (!executablePath) {
  console.log('[media] no Chromium browser found. Set BROWSER_PATH to run this test. Skipping.');
  process.exit(0);
}

function makeWav(seconds = 0.6, sampleRate = 8000) {
  const samples = Math.floor(seconds * sampleRate);
  const data = Buffer.alloc(samples * 2);
  for (let index = 0; index < samples; index += 1) {
    const value = Math.round(Math.sin((index / sampleRate) * Math.PI * 2 * 440) * 0.25 * 32767);
    data.writeInt16LE(value, index * 2);
  }
  const header = Buffer.alloc(44);
  header.write('RIFF', 0);
  header.writeUInt32LE(36 + data.length, 4);
  header.write('WAVE', 8);
  header.write('fmt ', 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(1, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(sampleRate * 2, 28);
  header.writeUInt16LE(2, 32);
  header.writeUInt16LE(16, 34);
  header.write('data', 36);
  header.writeUInt32LE(data.length, 40);
  return Buffer.concat([header, data]);
}

mkdirSync(join(root, 'test-results'), { recursive: true });
const server = spawn(process.execPath, [join(root, 'scripts/serve.mjs')], {
  cwd: root,
  env: { ...process.env, PORT: String(port), HOST: '127.0.0.1' },
  stdio: ['ignore', 'pipe', 'pipe'],
});
server.stdout.on('data', (chunk) => process.stdout.write(`[serve] ${chunk}`));
server.stderr.on('data', (chunk) => process.stderr.write(`[serve] ${chunk}`));

async function waitForServer() {
  const deadline = Date.now() + 15_000;
  while (Date.now() < deadline) {
    try {
      const response = await fetch(base);
      if (response.ok) return;
    } catch {
      /* not ready */
    }
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  throw new Error('Preview server did not start in time.');
}

let browser;
let page;
const pageErrors = [];
try {
  await waitForServer();
  const { chromium } = await import('playwright-core');
  browser = await chromium.launch({ executablePath, headless: true });
  const context = await browser.newContext({ viewport: { width: 1280, height: 960 } });
  page = await context.newPage();
  page.on('pageerror', (error) => pageErrors.push(error.message));
  await page.goto(base, { waitUntil: 'load' });
  await page.locator('#file-input').setInputFiles({
    name: 'tone.wav',
    mimeType: 'audio/wav',
    buffer: makeWav(),
  });
  await page.waitForFunction(() => document.querySelectorAll('.file-card').length === 1);
  await page.locator('.action-bar').getByRole('button', { name: /^Convert/ }).click();
  await page.waitForFunction(
    () => document.querySelectorAll('.file-card-done').length === 1,
    null,
    { timeout: 180_000 },
  );
  const names = await page.locator('.result-name').allTextContents();
  assert.ok(names.includes('tone.mp3'), `missing tone.mp3 in ${names.join(', ')}`);
  const errors = await page.locator('.file-error').count();
  assert.equal(errors, 0, 'the media conversion reported an error');

  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download tone.mp3' }).click();
  const download = await downloadPromise;
  const path = join(tmpdir(), `transmute-media-${Date.now()}.mp3`);
  await download.saveAs(path);
  const bytes = readFileSync(path);
  assert.ok(bytes.length > 500, 'MP3 output is unexpectedly small');
  const looksLikeMp3 =
    bytes.subarray(0, 3).toString() === 'ID3' || (bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0);
  assert.ok(looksLikeMp3, 'output does not look like an MP3 frame');
  console.log(`[media] WAV → MP3 via ffmpeg.wasm (${statSync(path).size} bytes)`);
  assert.equal(pageErrors.length, 0, 'the page threw an uncaught error');
  console.log('[media] passed: first-use ffmpeg engine load and audio conversion.');
} catch (error) {
  console.error('[media] failed:', error);
  if (page) {
    await page
      .screenshot({ path: join(root, 'test-results/e2e-media-failure.png'), fullPage: true })
      .catch(() => {});
    const body = await page.locator('body').innerText().catch(() => '');
    console.error('[media] page text:', body.slice(0, 3000));
  }
  if (pageErrors.length) console.error('[media] page errors:', pageErrors);
  process.exitCode = 1;
} finally {
  if (browser) await browser.close().catch(() => {});
  server.kill('SIGTERM');
}
