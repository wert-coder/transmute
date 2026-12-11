import { existsSync, readFileSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

const root = dirname(fileURLToPath(new URL('.', import.meta.url)));
const base = process.env.E2E_BASE_URL || 'https://transmute-app.pages.dev/';
const browserCandidates = [
  process.env.BROWSER_PATH,
  '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Chromium.app/Contents/MacOS/Chromium',
].filter(Boolean);
const executablePath = browserCandidates.find((path) => existsSync(path));

if (!executablePath) {
  console.log('[live] no Chromium browser found. Set BROWSER_PATH to run this test. Skipping.');
  process.exit(0);
}

const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Y9Zl9sAAAAASUVORK5CYII=',
  'base64',
);
const CSV = Buffer.from('name,score\nalpha,42\nbeta,47\ngamma,48\n', 'utf8');

async function makePdf(label, pages = 2) {
  const { PDFDocument } = await import('pdf-lib');
  const doc = await PDFDocument.create();
  for (let index = 0; index < pages; index += 1) {
    const page = doc.addPage([300, 240]);
    page.drawText(`${label} ${index + 1}`, { x: 28, y: 190, size: 16 });
  }
  return Buffer.from(await doc.save());
}

const LIVE_PDF = await makePdf('Transmute live PDF', 2);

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

let browser;
const pageErrors = [];
const consoleErrors = [];
const initialRequests = [];
try {
  const { chromium } = await import('playwright-core');
  browser = await chromium.launch({ executablePath, headless: true });
  const context = await browser.newContext({
    viewport: { width: 1280, height: 960 },
    colorScheme: 'dark',
  });
  const page = await context.newPage();
  page.on('pageerror', (error) => pageErrors.push(error.message));
  page.on('request', (request) => initialRequests.push(request.url()));
  page.on('console', (message) => {
    if (message.type() === 'error') consoleErrors.push(message.text());
  });

  console.log(`[live] testing ${base}`);
  await page.goto(base, { waitUntil: 'networkidle' });
  await page.locator('h1').waitFor();
  assert.equal(
    await page.evaluate(() => document.documentElement.dataset.theme),
    'light',
    'production should default to light even when the operating system prefers dark',
  );
  const heading = (await page.locator('h1').innerText()).replace(/\s+/g, ' ');
  assert.match(heading, /PDF to images/i);

  const heavyOnLoad = initialRequests.filter((url) =>
    /(?:pdf\.worker|pdfjs|ffmpeg|xlsx|mammoth|jspdf|html2canvas|heic2any|UTIF)/i.test(url),
  );
  assert.deepEqual(heavyOnLoad, [], `heavy engines loaded on first paint: ${heavyOnLoad.join(', ')}`);
  console.log('[live] initial load fetched no heavy engine assets');

  await page.locator('#pdf-images-input').setInputFiles({
    name: 'live-pages.pdf',
    mimeType: 'application/pdf',
    buffer: LIVE_PDF,
  });
  await page.getByRole('button', { name: 'Convert to JPG' }).click();
  await page.getByText('2 JPG images ready').waitFor({ timeout: 90_000 });
  const pdfZipPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download ZIP' }).click();
  const pdfZip = await pdfZipPromise;
  const pdfZipPath = join(tmpdir(), `transmute-live-images-${Date.now()}.zip`);
  await pdfZip.saveAs(pdfZipPath);
  const pdfZipBytes = readFileSync(pdfZipPath);
  assert.equal(pdfZipBytes[0], 0x50, 'PDF image ZIP should start with PK');
  assert.equal(pdfZipBytes[1], 0x4b, 'PDF image ZIP should start with PK');
  assert.ok(statSync(pdfZipPath).size > 500, 'PDF image ZIP should contain rendered pages');
  console.log(`[live] PDF to JPG produced ${pdfZip.suggestedFilename()} (${statSync(pdfZipPath).size} bytes)`);
  await page.getByRole('button', { name: 'Start over' }).click();

  await page.getByRole('button', { name: 'Help', exact: true }).click();
  await page.locator('#formats').waitFor();
  const formatCards = await page.locator('#formats .format-card').count();
  assert.ok(formatCards >= 20, `expected a populated matrix, found ${formatCards}`);
  console.log(`[live] help shows ${formatCards} source format cards`);
  await page.getByRole('button', { name: 'Convert', exact: true }).click();
  await page.locator('#workbench').waitFor();

  await page.locator('#file-input').setInputFiles([
    { name: 'sample.png', mimeType: 'image/png', buffer: PNG },
    { name: 'scores.csv', mimeType: 'text/csv', buffer: CSV },
  ]);
  await page.waitForFunction(() => document.querySelectorAll('.file-card').length === 2);
  await page.locator('.action-bar').getByRole('button', { name: /^Convert/ }).click();
  await page.waitForFunction(
    () => document.querySelectorAll('.file-card-done').length === 2,
    null,
    { timeout: 60_000 },
  );
  let names = await page.locator('.result-name').allTextContents();
  assert.ok(names.includes('sample.jpg'), `missing sample.jpg in ${names.join(', ')}`);
  assert.ok(names.includes('scores.json'), `missing scores.json in ${names.join(', ')}`);
  assert.equal(await page.locator('.file-error').count(), 0, 'a conversion reported an error');
  console.log('[live] PNG → JPG and CSV → JSON converted in production');

  // The action bar switches to the download state once the batch is fully settled.
  await page.getByRole('button', { name: /Download all \(2\)/ }).waitFor();
  await page.locator('#file-input').setInputFiles({
    name: 'tone.wav',
    mimeType: 'audio/wav',
    buffer: makeWav(),
  });
  await page.waitForFunction(() => document.querySelectorAll('.file-card').length === 3);
  await page.locator('.action-bar').getByRole('button', { name: /^Convert/ }).click();
  await page.waitForFunction(
    () => document.querySelectorAll('.file-card-done').length === 3,
    null,
    { timeout: 240_000 },
  );
  names = await page.locator('.result-name').allTextContents();
  assert.ok(names.includes('tone.mp3'), `missing tone.mp3 in ${names.join(', ')}`);
  assert.equal(await page.locator('.file-error').count(), 0, 'the media conversion reported an error');

  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download tone.mp3' }).click();
  const download = await downloadPromise;
  const path = join(tmpdir(), `transmute-live-${Date.now()}.mp3`);
  await download.saveAs(path);
  const bytes = readFileSync(path);
  assert.ok(bytes.length > 500, 'MP3 output is unexpectedly small');
  const looksLikeMp3 =
    bytes.subarray(0, 3).toString() === 'ID3' || (bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0);
  assert.ok(looksLikeMp3, 'output does not look like an MP3 frame');
  console.log(`[live] WAV → MP3 through the gzipped production ffmpeg core (${statSync(path).size} bytes)`);

  await page.screenshot({ path: join(root, '../test-results/live-done.png'), fullPage: true });
  assert.equal(pageErrors.length, 0, `page errors: ${pageErrors.join(' | ')}`);
  console.log('[live] passed: production smoke test.');
} catch (error) {
  console.error('[live] failed:', error);
  if (pageErrors.length) console.error('[live] page errors:', pageErrors);
  if (consoleErrors.length) console.error('[live] console errors:', consoleErrors.slice(0, 5));
  process.exitCode = 1;
} finally {
  if (browser) await browser.close().catch(() => {});
}
