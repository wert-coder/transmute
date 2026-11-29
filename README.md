# Transmute

A simple, private file converter that runs entirely in your browser. The featured flow is
**PDF to images**: choose a PDF, pick JPG or PNG, and download every page. Nothing is uploaded.

**Live:** <https://transmute-4hu.pages.dev>

Transmute converts images, PDFs, Word documents, spreadsheets, data files, ebooks, subtitles,
audio and video without uploading anything. There is no backend, no account, no queue and no
analytics. Files stay in the tab until you download or clear them. The interface opens in a
bright, friendly theme by default; dark mode is there if you want it.

- **PDF to images first** — every page as JPG or PNG, with page ranges and 96/150/300 DPI
- **300+ conversion pairs across 40 input formats** (312 including AVIF, which is enabled only
  when the browser can encode it)
- **100% client-side** — Canvas, WebAssembly and lazy-loaded engines
- **Free to deploy** — a static `dist/` folder runs on Cloudflare Pages, GitHub Pages,
  Netlify, Vercel, Render or any static file server
- **No tracking, no CDN, no third-party requests** at conversion time
- **One clear flow** — select files, choose a format, convert, download
- **Light-first design** — a bright, calm interface by default, with an optional dark theme
- **Keyboard-friendly** and responsive down to small phones
- **Batch conversion** — per-file formats, one format for all, progress, cancel, ZIP download

![Transmute PDF to images](docs/assets/pdf-to-images.png)

## PDF to images

The first screen is built around the most common job: turning a PDF into images.

1. Choose a PDF.
2. Pick **JPG** or **PNG**.
3. Convert and download. Multi-page PDFs arrive as a ZIP of page images.

Under **More options**, you can render only a page range and choose 96, 150 or 300 DPI.
Everything runs in the tab; the PDF is never uploaded.

## Quick start

Requirements: Node.js 20.11 or newer.

```bash
npm install
npm run dev          # http://localhost:5173
```

The first `dev`/`build` runs `scripts/prepare-ffmpeg.mjs`, which copies the self-hosted
ffmpeg.wasm core and PDF.js assets from `node_modules` into `public/`. These generated assets
are ignored by git because the ffmpeg core is about 10 MB compressed (31 MB in memory).

Production build and local preview:

```bash
npm run build        # typecheck + Vite production build → dist/
npm start            # tiny static server on http://127.0.0.1:4173
# or: npm run preview
```

Quality gates:

```bash
npm run typecheck
npm test             # Vitest unit tests
npm run test:e2e     # Playwright against Brave/Chrome, requires a prior build
npm run test:media   # optional first-use ffmpeg.wasm audio conversion (slow)
npm run test:live    # smoke-test the deployed site (E2E_BASE_URL to override)
npm run verify       # typecheck + tests + build + asset checks
npm run docs:matrix  # regenerate docs/MATRIX.md from the converter registry
```

## What converts

| Family | Inputs | Outputs |
| --- | --- | --- |
| Images | PNG, JPEG, WebP, AVIF, GIF, TIFF, BMP, SVG, ICO, HEIC | PNG, JPEG, WebP, AVIF*, GIF, TIFF, BMP, ICO, PDF |
| Documents | PDF, DOCX, HTML, Markdown, TXT, RTF | PDF, DOCX, HTML, Markdown, TXT, EPUB |
| Data | CSV, TSV, JSON, YAML, XML, XLSX | CSV, TSV, JSON, YAML, XML, XLSX, HTML, Markdown |
| Ebooks | EPUB, HTML, Markdown, TXT, DOCX | EPUB, HTML, TXT, Markdown, PDF, DOCX |
| Subtitles | SRT, WebVTT, ASS | SRT, WebVTT, ASS |
| Audio | MP3, WAV, OGG, FLAC, M4A, AAC, Opus, AIFF | MP3, WAV, OGG, FLAC, M4A, AAC, Opus, AIFF |
| Video | MP4, WebM, MOV, MKV, AVI, M4V, GIF | MP4, WebM, MOV, MKV, AVI, M4V, GIF, audio |

\* AVIF output is feature-detected; the target is hidden when the browser cannot encode it.
The complete, generated edge list is in [`docs/MATRIX.md`](docs/MATRIX.md).

### Deliberate limits

- **No OCR.** Scanned PDFs and text inside images are not recognized. PDF → text only extracts
  selectable text.
- **HTML → PDF is rasterized.** Pages look right but text is not selectable. DOCX/EPUB → PDF
  follows the same path.
- **DOCX output is text-focused.** Headings, paragraphs, lists, tables and basic emphasis are
  rebuilt; images and complex layout are omitted.
- **Animated GIFs are flattened** to their first frame for image conversion. Use video → GIF for
  motion.
- **HEIC decoding is best-effort** via `heic2any`; unusual HEIF variants may fail.
- **No encrypted/DRM media or ebooks.** Password-protected PDFs can be opened for reading, but
  merging encrypted PDFs is not supported.
- **Legacy binary Office files** (`.doc`, `.xls`, `.ppt`) are not reliably decodable in a browser.

## How it works

```
File → extension/MIME detection → converter registry → lazy engine → Blob result → download
```

The registry in `client/src/convert/registry.ts` declares every converter's input/output
formats, options and engine. The UI, format matrix and documentation are generated from that
single source of truth, so the app cannot advertise an edge that has no converter.

- **Runner:** one job at a time (concurrency 1), progress events, cancellation, unique output
  names.
- **Heavy engines:** ffmpeg.wasm, PDF.js, SheetJS, mammoth, jsPDF/html2canvas and HEIC are
  dynamically imported only when a matching job starts.
- **PDF:** PDF.js extracts text and renders pages; `pdf-lib` writes images → PDF, merges, splits
  and rotates.
- **Office:** mammoth reads DOCX; a small OOXML writer creates clean DOCX; EPUB is built directly
  from XHTML + ZIP.
- **Data:** PapaParse, js-yaml, fast-xml-parser and SheetJS, with UTF-8/16 BOM handling and
  Windows-1252 fallback.
- **Privacy:** all processing uses the File API, Canvas, Web Workers/WASM and Blob URLs. The
  service worker caches same-origin app assets only; file contents are never cached.

More detail: [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) and
[`docs/DECISIONS.md`](docs/DECISIONS.md).

## Deployment

The build is static. `npm run build` produces `dist/` with everything needed, including the
lazily fetched ffmpeg core and PDF.js assets.

**Recommended: Cloudflare Pages.** Connect the repository, set the build command to
`npm run build`, and the output directory to `dist`. No environment variables are required.
For a project hosted under a subpath, set `VITE_BASE` (for example `/transmute/`) at build time.
`wrangler.toml` is included for direct uploads:

```bash
npx wrangler login
npm run deploy:cf      # build + deploy to the `transmute` Pages project
```

Other options and exact steps are in [`docs/DEPLOY.md`](docs/DEPLOY.md):

- **Netlify** — `netlify.toml` is included.
- **Vercel** — `vercel.json` is included.
- **GitHub Pages** — `.github/workflows/deploy.yml` builds with the correct base path and
  deploys `dist/`.
- **Render** — `render.yaml` is included.
- **Any static host** — serve `dist/` over HTTP(S). PDF.js WASM should be served as
  `application/wasm`; the ffmpeg core ships gzipped (~10 MB) and is inflated locally.

## Project layout

```
transmute/
├── client/src/
│   ├── main.tsx, ui/            React shell, converter UI, styles
│   └── convert/
│       ├── registry.ts          converters + capability-aware matrix
│       ├── runner.ts            queue, progress, cancellation
│       ├── converters/          image, pdf, office, data, subtitle, media
│       └── lib/                 canvas, pdf, docx, epub, html, ffmpeg, files
├── scripts/                     asset prep, static server, e2e, verify, matrix docs
├── public/                      icons, manifest, service worker, generated engines
├── docs/                        architecture, deployment, decisions, privacy, matrix
├── netlify.toml, vercel.json, render.yaml
└── .github/workflows/           CI + GitHub Pages deploy
```

## Browser support

A modern Chromium browser (Chrome, Edge, Brave) gets the full feature set, including AVIF
encoding and the best HEIC support. Firefox and Safari can use most conversions; AVIF output
depends on the browser's Canvas encoder, and ffmpeg.wasm performance varies. WebAssembly and
JavaScript are required.

## Privacy

No file bytes are uploaded. No analytics, fonts, images or scripts are loaded from third
parties. The only network requests are same-origin requests for the app shell and lazy engine
assets. See [`docs/PRIVACY.md`](docs/PRIVACY.md).

## License

MIT — see [`LICENSE`](LICENSE).
