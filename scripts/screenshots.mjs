import { spawn } from 'node:child_process';
import { existsSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(fileURLToPath(new URL('.', import.meta.url)));
const dist = join(root, 'dist');
const outDir = join(root, 'test-results');
const port = 4900 + Math.floor(Math.random() * 300);
const base = `http://127.0.0.1:${port}/`;
const browserCandidates = [
  process.env.BROWSER_PATH,
  '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Chromium.app/Contents/MacOS/Chromium',
].filter(Boolean);
const executablePath = browserCandidates.find((path) => existsSync(path));

if (!existsSync(join(dist, 'index.html'))) {
  console.error('[shots] dist is missing. Run `npm run build` first.');
  process.exit(1);
}
if (!executablePath) {
  console.log('[shots] no Chromium browser found. Set BROWSER_PATH to capture screenshots. Skipping.');
  process.exit(0);
}

mkdirSync(outDir, { recursive: true });
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Y9Zl9sAAAAASUVORK5CYII=',
  'base64',
);
const CSV = Buffer.from('name,score\nalpha,42\nbeta,47\ngamma,48\n', 'utf8');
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

async function shoot(page, name, { top = true, ...options } = {}) {
  if (top) await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(250);
  await page.screenshot({ path: join(outDir, `${name}.png`), ...options });
  console.log(`[shots] ${name}.png`);
}

let browser;
try {
  await waitForServer();
  const { chromium } = await import('playwright-core');
  browser = await chromium.launch({ executablePath, headless: true });

  const desktop = await browser.newContext({
    viewport: { width: 1280, height: 960 },
    colorScheme: 'light',
    reducedMotion: 'reduce',
  });
  const page = await desktop.newPage();
  await page.goto(base, { waitUntil: 'networkidle' });
  await page.emulateMedia({ colorScheme: 'light' });
  await page.evaluate(() => localStorage.setItem('transmute-theme-v2', 'light'));
  await page.reload({ waitUntil: 'networkidle' });
  await shoot(page, 'qa-desktop-light');

  await page.emulateMedia({ colorScheme: 'dark' });
  await page.evaluate(() => localStorage.setItem('transmute-theme-v2', 'dark'));
  await page.reload({ waitUntil: 'networkidle' });
  await shoot(page, 'qa-desktop-dark');

  await page.emulateMedia({ colorScheme: 'light' });
  await page.evaluate(() => localStorage.setItem('transmute-theme-v2', 'light'));
  await page.reload({ waitUntil: 'networkidle' });
  await page.getByRole('button', { name: 'PDF tools', exact: true }).click();
  await page.locator('#tools').waitFor();
  await shoot(page, 'qa-pdf-tools');

  await page.getByRole('button', { name: 'Help', exact: true }).click();
  await page.locator('#formats').waitFor();
  await shoot(page, 'qa-help');

  const mobile = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    colorScheme: 'light',
    reducedMotion: 'reduce',
  });
  const mobilePage = await mobile.newPage();
  await mobilePage.goto(base, { waitUntil: 'networkidle' });
  await mobilePage.evaluate(() => localStorage.setItem('transmute-theme-v2', 'light'));
  await mobilePage.reload({ waitUntil: 'networkidle' });
  await shoot(mobilePage, 'qa-mobile-light');

  await mobilePage.emulateMedia({ colorScheme: 'dark' });
  await mobilePage.evaluate(() => localStorage.setItem('transmute-theme-v2', 'dark'));
  await mobilePage.reload({ waitUntil: 'networkidle' });
  await shoot(mobilePage, 'qa-mobile-dark');

  await mobilePage.emulateMedia({ colorScheme: 'light' });
  await mobilePage.evaluate(() => localStorage.setItem('transmute-theme-v2', 'light'));
  await mobilePage.reload({ waitUntil: 'networkidle' });
  await mobilePage.getByRole('button', { name: 'PDF tools', exact: true }).click();
  await mobilePage.locator('#tools').waitFor();
  await shoot(mobilePage, 'qa-mobile-tools');

  await mobilePage.getByRole('button', { name: 'Convert', exact: true }).click();
  await mobilePage.locator('#workbench').waitFor();
  await mobilePage.emulateMedia({ colorScheme: 'light' });
  await mobilePage.evaluate(() => localStorage.setItem('transmute-theme-v2', 'light'));
  await mobilePage.reload({ waitUntil: 'networkidle' });
  await mobilePage.locator('#file-input').setInputFiles([
    { name: 'sample.png', mimeType: 'image/png', buffer: PNG },
    { name: 'scores.csv', mimeType: 'text/csv', buffer: CSV },
  ]);
  await mobilePage.waitForFunction(() => document.querySelectorAll('.file-card').length === 2);
  await shoot(mobilePage, 'qa-mobile-workbench');

  console.log('[shots] done.');
} catch (error) {
  console.error('[shots] failed:', error);
  process.exitCode = 1;
} finally {
  if (browser) await browser.close().catch(() => {});
  server.kill('SIGTERM');
}
