<p align="center">
  <img src="public/icon.svg" width="76" height="76" alt="Transmute app icon" />
</p>

<h1 align="center">Transmute</h1>

<p align="center">
  <strong>Private, browser-only file conversion.</strong><br />
  Turn PDFs into images, convert documents, data, audio and video — without uploading a file.
</p>

<p align="center">
  <a href="https://transmute-app.pages.dev"><img src="https://img.shields.io/badge/live-transmute--app.pages.dev-2563eb?style=flat-square" alt="Live app" /></a>
  <a href="https://github.com/wert-coder/transmute/releases"><img src="https://img.shields.io/github/v/release/wert-coder/transmute?style=flat-square" alt="Latest release" /></a>
  <a href="https://github.com/wert-coder/transmute/actions/workflows/ci.yml"><img src="https://github.com/wert-coder/transmute/actions/workflows/ci.yml/badge.svg?branch=main" alt="CI" /></a>
  <a href="https://github.com/wert-coder/transmute/actions/workflows/deploy.yml"><img src="https://github.com/wert-coder/transmute/actions/workflows/deploy.yml/badge.svg?branch=main" alt="Deploy" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/github/license/wert-coder/transmute?style=flat-square" alt="MIT license" /></a>
</p>

![Transmute start screen](docs/assets/pdf-to-images.png)

## Overview

Transmute is a static React + TypeScript application that converts files entirely in the
browser. There is no backend, no upload, no account and no analytics. Files are read with the
File API, processed with Canvas, WebAssembly and lazy-loaded engines, then returned as
downloadable Blobs.

The start screen is built around the most common job: **PDF to images**. Choose a PDF, pick
JPG or PNG, and download a single image or a ZIP of every page. The same app also handles
images, documents, spreadsheets, ebooks, subtitles, audio and video.

## Live & source

| Resource | Link |
| --- | --- |
| Production app (Cloudflare Pages) | <https://transmute-app.pages.dev> |
| GitHub Pages mirror | <https://wert-coder.github.io/transmute/> |
| Repository | <https://github.com/wert-coder/transmute> |
| Releases | <https://github.com/wert-coder/transmute/releases> |
| Changelog | [`CHANGELOG.md`](CHANGELOG.md) |

## Features

- **PDF to images first.** Every page becomes a JPG or PNG, with optional page ranges,
  96/150/300 DPI output, password-protected PDFs and automatic ZIP packaging.
- **312 conversion edges across 40 input formats.** Images, PDFs, Word documents,
  spreadsheets, data files, ebooks, subtitles, audio and video.
- **100% client-side.** Canvas, WebAssembly, Web Workers and in-memory Blobs. No file bytes
  are uploaded, and no third-party requests are made during conversion.
- **Batch workbench.** Drag and drop, per-file targets, one format for all, progress,
  cancellation, retries and ZIP download.
- **PDF toolkit.** Merge up to 20 PDFs, split page ranges and rotate pages locally.
- **Private by construction.** No accounts, queues, telemetry, remote fonts or CDN scripts.
- **Focused PDF workspace.** A single PDF-to-images panel keeps format, page range, quality
  and password controls visible, then shows a first-page preview with the download actions.
  Other formats and the PDF toolkit live in the utility rail.
- **Polished, responsive layout.** One shared grid from small phones to desktop, reviewed
  in light and dark mode with consistent focus states and accessible secondary text.
- **Installable PWA.** The service worker precaches the app shell and entry bundles, so an
  offline reload works even after the browser HTTP cache is cleared. Light-first design with an
  optional dark theme, keyboard support and layouts down to small phones.

## Supported conversions

| Family | Inputs | Outputs |
| --- | --- | --- |
| Images | PNG, JPEG, WebP, AVIF, GIF, TIFF, BMP, SVG, ICO, HEIC | PNG, JPEG, WebP, AVIF*, GIF, TIFF, BMP, ICO, PDF |
| Documents | PDF, DOCX, HTML, Markdown, TXT, RTF | PDF, DOCX, HTML, Markdown, TXT, EPUB |
| Data | CSV, TSV, JSON, YAML, XML, XLSX | CSV, TSV, JSON, YAML, XML, XLSX, HTML, Markdown |
| Ebooks | EPUB, HTML, Markdown, TXT, DOCX | EPUB, HTML, TXT, Markdown, PDF, DOCX |
| Subtitles | SRT, WebVTT, ASS | SRT, WebVTT, ASS |
| Audio | MP3, WAV, OGG, FLAC, M4A, AAC, Opus, AIFF | MP3, WAV, OGG, FLAC, M4A, AAC, Opus, AIFF |
| Video | MP4, WebM, MOV, MKV, AVI, M4V, GIF | MP4, WebM, MOV, MKV, AVI, M4V, GIF, audio |

\* AVIF output is feature-detected and hidden when the browser cannot encode it. The complete,
generated edge list is in [`docs/MATRIX.md`](docs/MATRIX.md).

## Privacy

Files are processed in the tab and never sent to a server. The only network requests are
same-origin requests for the app shell and lazily loaded engine assets. The service worker
caches static assets only; file contents are never cached. See
[`docs/PRIVACY.md`](docs/PRIVACY.md) for the full data-flow description.

## Quick start

**Requirements:** Node.js 20.11 or newer and npm. A modern Chromium browser (Chrome, Edge or
Brave) provides the full engine set; Firefox and Safari support most conversions.

```bash
git clone https://github.com/wert-coder/transmute.git
cd transmute
npm ci
npm run dev
```

Open <http://localhost:5173>. The first `dev` or `build` run copies the self-hosted PDF.js and
ffmpeg.wasm assets from `node_modules` into `public/`. These generated files are git-ignored.

Build and preview the static output:

```bash
npm run build        # typecheck + Vite production build → dist/
npm start            # static server on http://127.0.0.1:4173
```

## Development

| Command | Description |
| --- | --- |
| `npm run typecheck` | TypeScript check |
| `npm test` | Vitest unit tests |
| `npm run test:pii` | Scan tracked files and Git identities for personal data |
| `npm run test:e2e` | Playwright E2E against a production build |
| `npm run test:media` | First-use ffmpeg.wasm audio conversion |
| `npm run test:live` | Smoke-test a deployed site (`E2E_BASE_URL` to override) |
| `npm run verify` | PII scan, typecheck, tests, build and asset-limit checks |
| `npm run docs:matrix` | Regenerate `docs/MATRIX.md` from the registry |
| `npm run deploy:cf` | Build and deploy to Cloudflare Pages |

## Deployment

The production build is a static `dist/` directory. Cloudflare Pages is the reference
deployment; GitHub Pages, Netlify, Vercel and Render configs are included.

**Cloudflare Pages** — build command `npm run build`, output directory `dist`. No environment
variables are required for a root deployment. For a direct upload:

```bash
npx wrangler login
npm run deploy:cf
```

**GitHub Pages** — `.github/workflows/deploy.yml` builds with the correct base path and deploys
every push to `main`. The published mirror is
<https://wert-coder.github.io/transmute/>.

For subpath hosting, set `VITE_BASE=/repository-name/` at build time. Full instructions,
headers and host-specific notes are in [`docs/DEPLOY.md`](docs/DEPLOY.md).

## Architecture

```text
File → format detection → converter registry → lazy engine → Blob → download
```

- [`client/src/convert/registry.ts`](client/src/convert/registry.ts) is the single source of
  truth for formats, options and conversion edges. The UI and format matrix are generated from
  it, so the app cannot advertise an edge without a converter.
- [`client/src/convert/runner.ts`](client/src/convert/runner.ts) runs one job at a time with
  progress events, cancellation and unique output names, keeping memory predictable.
- Heavy engines — ffmpeg.wasm, PDF.js, SheetJS, mammoth, jsPDF/html2canvas and HEIC — are
  dynamically imported only when a matching job starts. The initial load contains none of them.
- PDF.js handles reading and page rendering; `pdf-lib` writes PDFs and powers merge, split and
  rotate. Canvas and native encoders handle image conversion.

Stack: React 19, TypeScript, Vite, PDF.js, pdf-lib, ffmpeg.wasm, fflate and small purpose-built
DOCX/EPUB writers. More detail: [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) and
[`docs/DECISIONS.md`](docs/DECISIONS.md).

## Limitations

- **No OCR.** Scanned PDFs and text inside images are not recognized.
- **HTML → PDF is rasterized.** Pages look right, but text is not selectable. DOCX and EPUB →
  PDF follow the same path.
- **DOCX output is text-focused.** Headings, lists, tables and basic emphasis are rebuilt;
  images and complex layout are omitted.
- **Animated GIFs are flattened** to the first frame for image conversion. Use video → GIF for
  motion.
- **HEIC decoding is best-effort** via `heic2any`; unusual HEIF variants may fail.
- **No DRM-protected media or ebooks**, and legacy binary Office formats (`.doc`, `.xls`,
  `.ppt`) are not reliably decodable in a browser.

## Releases

Current release: **v1.4.9** (15 December 2026)

| Version | Date | Highlights |
| --- | --- | --- |
| **v1.4.9** | 2026-12-15 | PDF tools accept dragged files; clearer merge and single-file feedback |
| v1.4.8 | 2026-12-12 | Well-formed EPUB XHTML for non-breaking spaces and HTML void elements |
| v1.4.7 | 2026-12-11 | Neutral test fixtures and a tracked-file PII scan in `npm run verify` |
| v1.4.6 | 2026-12-10 | Offline reloads survive a cleared HTTP cache; keep the PDF while changing settings; unique batch names and better EPUB data URLs |
| v1.4.5 | 2026-12-08 | Re-run a finished batch with changed options; reject empty YAML instead of writing invalid JSON |
| v1.4.4 | 2026-12-07 | Reliable odd-sized video, GIF-to-video, CSV input delimiters and clearer PDF errors |
| v1.4.3 | 2026-12-06 | Offline cache stays consistent while the service worker stores responses |
| v1.4.2 | 2026-12-06 | Notices on every page, masked PDF passwords, safer filenames and option limits |
| v1.4.1 | 2026-12-05 | Direct PDF drop, workbench routing, unique ZIP entries and PDF resource cleanup |
| v1.4.0 | 2026-12-04 | Focused PDF workspace, visible settings, result preview and responsive polish |
| v1.3.0 | 2026-12-03 | Full UI/UX revamp: shared grid, new home hero, help layout and responsive polish |
| v1.2.3 | 2026-12-03 | WebVTT short timestamps, duplicate headers and PDF tool limits |
| v1.2.2 | 2026-12-03 | Escaped spreadsheet headings and added HEIC/TIFF pixel guards |
| v1.2.1 | 2026-12-02 | PDF range hardening, PDF.js 6.2.108 and SheetJS 0.20.3 security updates |
| v1.2.0 | 2026-11-29 | PDF-to-images-first flow, light-first redesign, GitHub Pages mirror |
| v1.0.0 | 2026-11-26 | First complete client-side release: 312 edges, PDF toolkit and PWA shell |

See [GitHub Releases](https://github.com/wert-coder/transmute/releases) for release notes and
[`CHANGELOG.md`](CHANGELOG.md) for the full history. Versions follow
[Semantic Versioning](https://semver.org/).

## Contributing

Issues and pull requests are welcome. Before opening a PR:

1. Run `npm run verify`.
2. Add or update tests when converter behaviour changes.
3. If you add a conversion edge, register it in `client/src/convert/registry.ts` and run
   `npm run docs:matrix`.

For larger changes, open an issue first so the approach can be discussed.

## License

MIT — see [`LICENSE`](LICENSE). Copyright (c) 2026 Transmute contributors.
