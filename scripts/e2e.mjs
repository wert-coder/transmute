import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

const root = dirname(fileURLToPath(new URL('.', import.meta.url)));
const dist = join(root, 'dist');
const port = 4300 + Math.floor(Math.random() * 300);
const base = `http://127.0.0.1:${port}/`;
const browserCandidates = [
  process.env.BROWSER_PATH,
  '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Chromium.app/Contents/MacOS/Chromium',
].filter(Boolean);
const executablePath = browserCandidates.find((path) => existsSync(path));

if (!existsSync(join(dist, 'index.html'))) {
  console.error('[e2e] dist is missing. Run `npm run build` first.');
  process.exit(1);
}

if (!executablePath) {
  const message = '[e2e] no Chromium browser found. Set BROWSER_PATH to run the end-to-end test.';
  if (process.env.E2E_REQUIRED === '1') {
    console.error(message);
    process.exit(1);
  }
  console.log(`${message} Skipping.`);
  process.exit(0);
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

async function stopServer() {
  if (server.exitCode !== null) return;
  await new Promise((resolve) => {
    server.once('exit', resolve);
    server.kill('SIGTERM');
  });
  const deadline = Date.now() + 5_000;
  while (Date.now() < deadline) {
    try {
      await fetch(base);
    } catch {
      return;
    }
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error('Preview server did not stop in time.');
}

const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Y9Zl9sAAAAASUVORK5CYII=',
  'base64',
);
const CSV = Buffer.from('name,score\nalpha,42\nbeta,47\ngamma,48\n', 'utf8');

async function makePdf(label, pages = 1) {
  const { PDFDocument } = await import('pdf-lib');
  const doc = await PDFDocument.create();
  for (let index = 0; index < pages; index += 1) {
    const page = doc.addPage([300, 240]);
    page.drawText(`${label} ${index + 1}`, { x: 28, y: 190, size: 16 });
  }
  return Buffer.from(await doc.save());
}

const PDF_A = await makePdf('Transmute PDF fixture', 2);
const PDF_B = await makePdf('Second PDF', 1);

let browser;
let page;
const pageErrors = [];
const consoleErrors = [];
const initialRequests = [];
try {
  await waitForServer();
  const { chromium } = await import('playwright-core');
  browser = await chromium.launch({ executablePath, headless: true });
  const context = await browser.newContext({
    viewport: { width: 1280, height: 960 },
    colorScheme: 'dark',
  });
  page = await context.newPage();
  page.on('pageerror', (error) => pageErrors.push(error.message));
  page.on('request', (request) => initialRequests.push(request.url()));
  page.on('console', (message) => {
    if (message.type() === 'error') consoleErrors.push(message.text());
  });

  await page.goto(base, { waitUntil: 'networkidle' });
  await page.locator('h1').waitFor();
  const heading = (await page.locator('h1').innerText()).replace(/\s+/g, ' ');
  assert.match(heading, /PDF to images/i);
  assert.equal(
    await page.evaluate(() => document.documentElement.dataset.theme),
    'light',
    'first visit should be light even when the operating system prefers dark',
  );

  const heavyOnLoad = initialRequests.filter((url) =>
    /(?:pdf\.worker|pdfjs|ffmpeg|xlsx|mammoth|jspdf|html2canvas|heic2any|UTIF)/i.test(url),
  );
  assert.deepEqual(
    heavyOnLoad,
    [],
    `heavy engines must stay lazy, but the initial load fetched: ${heavyOnLoad.join(', ')}`,
  );
  console.log('[e2e] initial load fetched no heavy engine assets');

  await page.getByRole('button', { name: 'Help', exact: true }).click();
  await page.locator('#formats').waitFor();
  const formatCards = await page.locator('#formats .format-card').count();
  assert.ok(formatCards >= 20, `expected a populated format matrix, found ${formatCards}`);
  console.log(`[e2e] help shows ${formatCards} source format cards`);

  // A rejected file should explain itself even outside the workbench.
  await page.evaluate(() => {
    const dataTransfer = new DataTransfer();
    dataTransfer.items.add(
      new File(['notes'], 'notes.xyz', { type: 'application/octet-stream' }),
    );
    window.dispatchEvent(
      new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer }),
    );
  });
  await page.getByText(/notes\.xyz: \.xyz is not a supported input/).waitFor();
  await page.locator('#help').waitFor();
  console.log('[e2e] unsupported drop shows a notice on Help');
  await page.getByRole('button', { name: 'Dismiss message' }).click();
  await page.getByText(/not a supported input/).waitFor({ state: 'detached' });

  // Dropping files outside the workbench should bring them into view.
  await page.evaluate((bytes) => {
    const dataTransfer = new DataTransfer();
    dataTransfer.items.add(new File([new Uint8Array(bytes)], 'dropped.png', { type: 'image/png' }));
    document.body.dispatchEvent(
      new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer }),
    );
  }, Array.from(PNG));
  await page.getByRole('heading', { name: 'Convert files' }).waitFor();
  await page.waitForFunction(() => document.querySelectorAll('.file-card').length === 1);
  console.log('[e2e] drop on Help opened the workbench');
  await page.getByRole('button', { name: 'Remove all' }).click();
  await page.getByRole('heading', { name: 'PDF to images' }).waitFor();

  await page.screenshot({ path: join(root, 'test-results/e2e-home.png'), fullPage: true });

  // The featured panel accepts a PDF dropped directly onto it.
  await page.evaluate((bytes) => {
    const dataTransfer = new DataTransfer();
    dataTransfer.items.add(
      new File([new Uint8Array(bytes)], 'dropped.pdf', { type: 'application/pdf' }),
    );
    const target = document.querySelector('.pdf-images-drop');
    if (!target) throw new Error('PDF drop target is missing');
    for (const type of ['dragenter', 'dragover', 'drop']) {
      target.dispatchEvent(new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer }));
    }
  }, Array.from(PDF_A));
  await page.waitForFunction(
    () => document.querySelector('.pdf-images-file strong')?.textContent === 'dropped.pdf',
  );
  console.log('[e2e] PDF dropped directly onto the PDF panel');
  await page.getByRole('button', { name: 'Remove PDF' }).click();

  // PDF to images is the featured flow on the start screen.
  await page.locator('#pdf-images-input').setInputFiles({
    name: 'pages.pdf',
    mimeType: 'application/pdf',
    buffer: PDF_A,
  });
  await page.screenshot({ path: join(root, 'test-results/e2e-pdf-selected.png'), fullPage: true });
  await page.getByRole('button', { name: 'Convert to JPG' }).click();
  await page.getByText('2 JPG images ready').waitFor({ timeout: 60_000 });
  await page.screenshot({ path: join(root, 'test-results/e2e-pdf-images.png'), fullPage: true });
  const imagesZipPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download ZIP' }).click();
  const imagesZip = await imagesZipPromise;
  const imagesZipPath = join(tmpdir(), `transmute-images-${Date.now()}.zip`);
  await imagesZip.saveAs(imagesZipPath);
  const imagesZipBytes = readFileSync(imagesZipPath);
  assert.equal(imagesZipBytes[0], 0x50, 'PDF image ZIP should start with PK');
  assert.equal(imagesZipBytes[1], 0x4b, 'PDF image ZIP should start with PK');
  assert.ok(statSync(imagesZipPath).size > 500, 'PDF image ZIP should contain rendered pages');
  console.log(
    `[e2e] PDF to JPG produced ${imagesZip.suggestedFilename()} (${statSync(imagesZipPath).size} bytes)`,
  );

  // Settings can be adjusted after a conversion without re-selecting the PDF.
  await page.getByRole('button', { name: 'Change settings' }).click();
  await page.waitForFunction(
    () => document.querySelector('.pdf-images-file strong')?.textContent === 'pages.pdf',
  );
  await page.locator('.pdf-images-fields input[type=text]').fill('1');
  await page.getByRole('button', { name: 'Convert to JPG' }).click();
  await page.getByText('1 JPG image ready').waitFor({ timeout: 60_000 });
  console.log('[e2e] changed PDF settings without re-selecting the file');
  await page.getByRole('button', { name: 'Start over' }).click();

  await page.getByRole('button', { name: 'Merge PDFs' }).click();
  await page.locator('#tool-merge').waitFor();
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

  const resultNames = await page.locator('.result-name').allTextContents();
  assert.ok(resultNames.includes('sample.jpg'), `missing sample.jpg in ${resultNames.join(', ')}`);
  assert.ok(resultNames.includes('scores.json'), `missing scores.json in ${resultNames.join(', ')}`);

  const errors = await page.locator('.file-error').count();
  assert.equal(errors, 0, 'a conversion reported an error');

  await page.getByRole('button', { name: /Download all \(2\)/ }).waitFor();
  await page.waitForTimeout(300);
  await page.screenshot({ path: join(root, 'test-results/e2e-done.png'), fullPage: true });

  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: /Download all/ }).click();
  const download = await downloadPromise;
  const zipPath = join(tmpdir(), `transmute-e2e-${Date.now()}.zip`);
  await download.saveAs(zipPath);
  const zip = readFileSync(zipPath);
  assert.equal(zip[0], 0x50, 'ZIP should start with PK');
  assert.equal(zip[1], 0x4b, 'ZIP should start with PK');
  assert.ok(statSync(zipPath).size > 100, 'ZIP should contain the converted files');
  console.log(`[e2e] downloaded ${download.suggestedFilename()} (${statSync(zipPath).size} bytes)`);

  // PDF text extraction exercises the PDF.js worker and the self-hosted PDF.js assets.
  await page.locator('#file-input').setInputFiles({
    name: 'report.pdf',
    mimeType: 'application/pdf',
    buffer: PDF_A,
  });
  await page.waitForFunction(() => document.querySelectorAll('.file-card').length === 3);
  const pdfCard = page.locator('.file-card').filter({ hasText: 'report.pdf' });
  await pdfCard.locator('select').selectOption('txt');
  await page.locator('.options-panel summary').click();
  assert.equal(
    await page.locator('#option-pdfPassword').getAttribute('type'),
    'password',
    'the PDF password field should be masked',
  );
  await page.locator('.options-panel summary').click();
  await page.locator('.action-bar').getByRole('button', { name: /^Convert/ }).click();
  await page.waitForFunction(
    () => document.querySelectorAll('.file-card-done').length === 3,
    null,
    { timeout: 60_000 },
  );
  const pdfResultNames = await page.locator('.result-name').allTextContents();
  assert.ok(pdfResultNames.includes('report.txt'), `missing report.txt in ${pdfResultNames.join(', ')}`);

  const textDownloadPromise = page.waitForEvent('download');
  await pdfCard.getByRole('button', { name: 'Download report.txt' }).click();
  const textDownload = await textDownloadPromise;
  const textPath = join(tmpdir(), `transmute-e2e-${Date.now()}.txt`);
  await textDownload.saveAs(textPath);
  const extracted = readFileSync(textPath, 'utf8');
  assert.match(extracted, /Transmute PDF fixture/);
  console.log('[e2e] PDF.js extracted selectable text from report.pdf');

  // Changing an option after the batch finishes must still offer a way to apply it.
  await page.locator('.options-panel summary').click();
  await page.locator('#option-pages').fill('1');
  await page.locator('.options-panel summary').click();
  await page.getByRole('button', { name: 'Convert again' }).click();
  await page.waitForFunction(
    () =>
      document.querySelectorAll('.file-card-done').length === 3 &&
      [...document.querySelectorAll('.file-card')].some(
        (card) =>
          card.textContent?.includes('report.txt') &&
          card.textContent?.includes('Extracted 1 page'),
      ),
    null,
    { timeout: 60_000 },
  );
  console.log('[e2e] converted the batch again with updated options');

  // PDF toolkit: merge, split and rotate in the browser.
  await page.getByRole('button', { name: 'PDF tools', exact: true }).click();
  await page.locator('#tools').waitFor();
  await page.locator('#merge-pdf-input').setInputFiles({
    name: 'merge-a.pdf',
    mimeType: 'application/pdf',
    buffer: PDF_A,
  });
  await page.waitForFunction(
    () => document.querySelectorAll('#tool-merge .tool-file-chip').length === 1,
  );
  await page.evaluate((bytes) => {
    const dataTransfer = new DataTransfer();
    dataTransfer.items.add(
      new File([new Uint8Array(bytes)], 'merge-b.pdf', { type: 'application/pdf' }),
    );
    const target = document.querySelector('#tool-merge .tool-drop');
    if (!target) throw new Error('Merge drop target is missing');
    for (const type of ['dragenter', 'dragover', 'drop']) {
      target.dispatchEvent(new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer }));
    }
  }, Array.from(PDF_B));
  await page.waitForFunction(
    () => document.querySelectorAll('#tool-merge .tool-file-chip').length === 2,
  );
  assert.match(await page.locator('h1').innerText(), /PDF tools/i);
  const mergeDownloadPromise = page.waitForEvent('download');
  await page.locator('#tools').getByRole('button', { name: /Merge 2 PDFs/ }).click();
  const mergeDownload = await mergeDownloadPromise;
  const mergedPath = join(tmpdir(), `transmute-e2e-${Date.now()}-merged.pdf`);
  await mergeDownload.saveAs(mergedPath);
  const merged = readFileSync(mergedPath);
  assert.equal(merged.subarray(0, 4).toString(), '%PDF');
  assert.ok(statSync(mergedPath).size > 500, 'merged PDF should not be empty');

  const splitCard = page.locator('#tools .pdf-tool').nth(1);
  await page.locator('#split-pdf-input').setInputFiles({
    name: 'split.pdf',
    mimeType: 'application/pdf',
    buffer: PDF_A,
  });
  await splitCard.locator('input[type=text]').fill('1,2');
  const splitDownloadPromise = page.waitForEvent('download');
  await splitCard.getByRole('button', { name: 'Split PDF' }).click();
  const splitDownload = await splitDownloadPromise;
  const splitPath = join(tmpdir(), `transmute-e2e-${Date.now()}-split.zip`);
  await splitDownload.saveAs(splitPath);
  const splitZip = readFileSync(splitPath);
  assert.equal(splitZip[0], 0x50);
  assert.equal(splitZip[1], 0x4b);
  console.log('[e2e] PDF toolkit merged two files and split a PDF into a ZIP');

  const rotateCard = page.locator('#tools .pdf-tool').nth(2);
  await page.locator('#rotate-pdf-input').setInputFiles({
    name: 'rotate.pdf',
    mimeType: 'application/pdf',
    buffer: PDF_A,
  });
  const rotateDownloadPromise = page.waitForEvent('download');
  await rotateCard.getByRole('button', { name: 'Rotate PDF' }).click();
  const rotateDownload = await rotateDownloadPromise;
  const rotatedPath = join(tmpdir(), `transmute-e2e-${Date.now()}-rotated.pdf`);
  await rotateDownload.saveAs(rotatedPath);
  assert.equal(readFileSync(rotatedPath).subarray(0, 4).toString(), '%PDF');

  await page.screenshot({ path: join(root, 'test-results/e2e-pdf.png'), fullPage: true });

  // The worker must cache the entry bundles, not just index.html, so losing
  // the HTTP cache cannot turn an offline reload blank. Verify the cache
  // contents directly, then stop the server and reload with no network.
  const offlineCache = await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
    if (!navigator.serviceWorker.controller) {
      await new Promise((resolve) =>
        navigator.serviceWorker.addEventListener('controllerchange', resolve, { once: true }),
      );
    }
    const name = (await caches.keys()).find((key) => key.startsWith('transmute-'));
    if (!name) return { name: null, cached: [], entry: [] };
    const cache = await caches.open(name);
    const cached = (await cache.keys()).map((request) => new URL(request.url).pathname);
    const entry = [...document.querySelectorAll('script[src], link[href]')]
      .map((element) => new URL(element.src || element.href).pathname)
      .filter((path) => path.includes('/assets/'));
    return { name, cached, entry };
  });
  assert.ok(offlineCache.name, 'the service worker cache is missing');
  assert.ok(offlineCache.entry.length, 'the page lists no entry assets');
  const uncached = offlineCache.entry.filter((path) => !offlineCache.cached.includes(path));
  assert.deepEqual(uncached, [], `entry assets are missing from the offline cache: ${uncached}`);

  const cdp = await context.newCDPSession(page);
  await cdp.send('Network.clearBrowserCache');
  await stopServer();
  await page.reload({ waitUntil: 'domcontentloaded', timeout: 30_000 });
  await page.getByRole('heading', { name: 'PDF tools' }).waitFor({ timeout: 15_000 });
  console.log(
    `[e2e] offline reload served the app shell with ${offlineCache.entry.length} cached entry assets`,
  );

  assert.equal(pageErrors.length, 0, 'the page threw an uncaught error');
  console.log(
    '[e2e] passed: PNG→JPG, CSV→JSON, PDF→TXT, ZIP download, merge, split and rotate.',
  );
} catch (error) {
  console.error('[e2e] failed:', error);
  if (page) {
    await page
      .screenshot({ path: join(root, 'test-results/e2e-failure.png'), fullPage: true })
      .catch(() => {});
    const body = await page.locator('body').innerText().catch(() => '');
    console.error('[e2e] page text:', body.slice(0, 3000));
  }
  if (pageErrors.length) console.error('[e2e] page errors:', pageErrors);
  if (consoleErrors.length) console.error('[e2e] console errors:', consoleErrors.slice(0, 12));
  process.exitCode = 1;
} finally {
  if (browser) await browser.close().catch(() => {});
  server.kill('SIGTERM');
}
