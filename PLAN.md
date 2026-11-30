# Transmute — build plan (v2, client-side)

> A private, browser-only file converter. Turn PDFs into images, or choose files,
> pick a format, download.
> **Everything runs in the browser. Files never leave the tab.**
> Deployable as a static site, free.

**Project root:** `~/transmute`
**Started:** 2026-11-22
**Revised:** 2026-11-27 — v1.2 PDF-to-images-first start screen
**Status:** ✅ v1.2 live on Cloudflare Pages — PDF to images first, 312 potential edges
(AVIF feature-gated), tests green

---

## 1. Goals

1. **Broad, real conversion coverage** — images, documents, PDFs, data, audio,
   video, subtitles, ebooks. Every advertised edge works or explains why not.
2. **100% client-side** — no uploads, no backend, no accounts. Conversion runs in
   the browser with Canvas, WebAssembly and lazy-loaded libraries.
3. **Efficient** — code-split engines, lazy loading, bounded queue, Blob-based I/O,
   no network at conversion time.
4. **Excellent UI/UX** — PDF-to-images first with three plain tabs, drag & drop,
   per-file targets, batch jobs, live progress, clear failures, download-all,
   light-first theme with optional dark, keyboard friendly.
5. **Free to deploy** — a static build that works on Cloudflare Pages, GitHub Pages,
   Netlify, Render or any file server.
6. **Maintainable** — declarative converter registry, one file per domain, tests,
   and documentation that matches the code.

### Non-goals (v1)

- OCR for scanned PDFs (documented limitation).
- DRM-protected media or ebooks.
- Perfect layout fidelity for complex Office documents.
- Legacy binary Office formats (`doc`, `ppt`, `xls`) — not safely decodable in-browser.
- Server-side batch processing or accounts.

---

## 2. Key decisions

| Decision | Choice | Why |
|---|---|---|
| App shape | Static React SPA | Privacy, zero cost, trivial deploy, no upload latency. |
| Build | Vite + TypeScript | Fast, small, code-splitting for heavy engines. |
| Styling | Hand-written CSS with tokens | Distinctive UI, no runtime cost. |
| Images | Canvas + `createImageBitmap` + small codecs | Native speed; no 30 MB image library. |
| TIFF | `utif` (WASM-free JS) | Decode/encode without native deps. |
| GIF | `gifenc` | Tiny, fast GIF encoder. |
| HEIC | `heic2any` (lazy) | Practical client-side HEIC decode. |
| PDF read | `pdfjs-dist` (worker) | Text extraction + page rendering. |
| PDF write | `pdf-lib` | Merge, split, rotate, images → PDF, create. |
| DOCX read | `mammoth` (lazy) | Reliable HTML/text extraction. |
| DOCX write | Custom OOXML builder | No heavy dependency; crisp, real `.docx`. |
| HTML → PDF | `html2canvas-pro` + `jsPDF` (lazy) | Pure client-side; visual fidelity with a size caveat. |
| Data | PapaParse, js-yaml, fast-xml-parser, SheetJS | Mature, browser-friendly. |
| Audio/video | `ffmpeg.wasm` (lazy, self-hosted core) | Broad codec coverage without a server. |
| EPUB | `fflate` + DOMParser | EPUB is a zip of XHTML; no library needed. |
| ZIP | `fflate` | Tiny, fast, synchronous. |
| Sanitizing | DOMPurify | Never inject untrusted converted HTML unsanitized. |
| Jobs | In-memory queue + Blob results | Simple; files stay in the tab. |
| Deployment | Static (Cloudflare Pages recommended) | Free, global, no cold starts. |

### Why the pivot

The first draft used a local Node server (sharp, ffmpeg-static, Chromium) for maximum
fidelity. The requirement changed to **client-side-first and free deployment**. A static
SPA satisfies both, removes the privacy caveat, and deploys anywhere. Trade-offs are
documented: ffmpeg.wasm is slower than native ffmpeg, and HTML→PDF is raster-based.

---

## 3. Conversion coverage (v1 target)

Legend: ✅ in-browser, no extra download · ⚡ lazy engine (loaded on first use) ·
🟡 browser-dependent · ⛔ documented limitation.

### Images
- ✅ png, jpg, webp, gif, bmp, ico, svg, avif (decode) → png / jpg / webp / gif / bmp / ico / tiff
- 🟡 avif output only where the browser can encode it (feature-detected)
- ⚡ heic → png / jpg / webp (heic2any)
- ✅ images → pdf; resize, quality, background flatten, metadata stripped
- ⛔ animated image → animated image (first frame only); use video → gif for motion

### Documents & PDF
- ✅ pdf → txt / md / html / docx / png / jpg (multi-page → zip)
- ✅ docx → html / md / txt / pdf / epub
- ✅ md ↔ html; html → md / txt; txt → md / html
- ✅ html / md / txt / docx → pdf
- ✅ pdf merge / split / rotate; images → single pdf
- ⚡ rtf → txt / html / md / pdf (basic parser)
- ⛔ scanned-PDF OCR; pdf → pptx

### Data
- ✅ csv / tsv / xlsx → json / yaml / xml / html / md / csv / tsv / xlsx
- ✅ json → csv / tsv / yaml / xml / html / md / xlsx
- ✅ yaml → json / xml / csv / html / md
- ✅ xml → json / yaml / csv
- ✅ encoding detection (UTF-8/16 BOM, Windows-1252 fallback), delimiter detection
- ✅ all-sheets export (zip) for workbooks

### Audio (⚡ ffmpeg.wasm)
- mp3, wav, ogg, flac, m4a, aac, opus, aiff ↔
- quality/bitrate presets; video → audio

### Video (⚡ ffmpeg.wasm)
- mp4, webm, mov, mkv, avi, m4v, gif ↔
- video → gif, video → audio, resolution + quality presets
- Slow for large files; documented and warned in the UI

### Ebooks & subtitles
- ✅ epub → html / txt / md / docx / pdf (images embedded when possible)
- ✅ html / md / txt → epub
- ✅ srt ↔ vtt ↔ ass

### Tools
- ✅ merge PDFs
- ✅ split PDF by ranges
- ✅ rotate PDF
- ✅ images → single PDF
- ✅ download all results as zip

---

## 4. Architecture

```
transmute/
├── PLAN.md                    ← this file (living)
├── README.md                  ← front door
├── CHANGELOG.md / LICENSE
├── package.json / vite.config.ts / tsconfig.json
├── index.html
├── client/src/
│   ├── main.tsx
│   ├── ui/                    ← App, Header, Dropzone, FileCard, OptionsPanel,
│   │                            PdfTools, FormatsSection, Sections, Icon, styles.css
│   └── convert/
│       ├── registry.ts        ← converters + resolve + capability-aware matrix
│       ├── formats.ts         ← format catalog
│       ├── options.ts         ← option metadata
│       ├── limits.ts / errors.ts / types.ts
│       ├── runner.ts          ← queue, progress, cancel
│       ├── converters/        ← data, text, office, pdf, subtitle, media
│       └── lib/               ← canvas, pdf, docx, epub, html, htmlToPdf,
│                                ffmpeg, tables, layout, files
├── scripts/
│   ├── prepare-ffmpeg.mjs     ← copy wasm + PDF.js assets to public/ (not committed)
│   ├── serve.mjs              ← tiny static server for local production
│   ├── e2e.mjs                ← Playwright smoke test (image, data, PDF, toolkit)
│   ├── e2e-media.mjs          ← optional ffmpeg.wasm first-use test
│   ├── verify.mjs             ← typecheck + tests + build + asset checks
│   └── generate-matrix.test.ts ← writes docs/MATRIX.md
├── docs/
│   ├── ARCHITECTURE.md / DEPLOY.md / DECISIONS.md / PRIVACY.md
│   └── MATRIX.md              ← generated from the registry
├── public/
│   ├── _headers / _redirects / .nojekyll / manifest / icons / sw.js
│   └── ffmpeg/ + pdfjs/       ← generated at build, gitignored
├── netlify.toml / vercel.json / render.yaml / wrangler.toml
└── .github/workflows/         ← CI + GitHub Pages deploy
```

### Conversion pipeline

1. User drops files. The client reads the extension and picks eligible converters.
2. Each queue item is `{file, from, to, options}`; `resolve(from, to)` returns the
   best converter (direct edges only; no silent multi-hop).
3. The runner processes items with concurrency 1 (CPU-bound), reporting progress.
4. A converter reads the `File` as an ArrayBuffer/Blob, uses a lazy-loaded engine,
   and returns a `Blob` + filename.
5. Results are object URLs in memory. "Download all" zips them with `fflate`.
6. Nothing is written to disk unless the user downloads; nothing is uploaded.

### Converter contract

```ts
{
  id, label, engine, category,
  from: ['png', ...], to: ['jpg', ...],
  options: ['imageQuality', ...],
  available?: () => boolean,
  run(ctx): Promise<{ blob, filename, notes? }>
}
```

The matrix UI is generated from this registry, so it can never advertise an edge
the engine can't run. Capability-gated edges are hidden or labeled.

---

## 5. UI plan

Three tabs in one page:

1. **Convert** — the default view, built around **PDF to images** as the featured job.
   - A prominent PDF panel: choose a PDF, pick JPG or PNG, convert, then download a
     single image or a ZIP of every page. Page ranges and 96/150/300 DPI live under
     "More options".
   - A secondary "Convert other files" drop area opens the general workbench for
     images, documents, spreadsheets, ebooks, audio and video.
   - A small PDF tools grid and a link to the format list follow.
   - Workbench: type badge, filename, size, per-file target select, status, remove.
   - Controls: one format for all files when they share a target, a collapsed
     "More options" row, and a persistent bottom action bar.
   - The bottom bar reads "Convert to JPG" (or the batch equivalent), shows progress
     while running, and switches to "Download all" when results are ready.
   - Results in place: green check, download, image preview, notes, errors.
2. **PDF tools** — merge up to 20 PDFs, split by ranges, rotate pages; all local.
   Start-screen cards jump straight to the chosen tool. A shortcut points back to
   PDF to images.
3. **Help** — how it works, supported formats, privacy, limitations and FAQ.

The format matrix lives inside Help, so the main screen stays focused on converting.
Design language: light-first, neutral system sans, modest headings, soft blue-white
background, white cards, deep navy text, one friendly blue accent, gentle shadows and
rounded controls. Light is the default regardless of the OS theme; dark mode is an
optional toggle. One primary action per screen. No hero, marketing sections, specimen
panels or oversized editorial type. Responsive to 380 px. Focus rings, ARIA, reduced
motion, keyboard support.

---

## 6. Efficiency & safety

- Lazy-load every heavy engine; initial bundle only UI + registry.
- Code-split per domain; ffmpeg core fetched once and cached by the service worker.
- Concurrency 1 for CPU-heavy jobs; light data jobs can use 2.
- File caps: 500 MB general, 300 MB media, 150 MB PDF (configurable in `limits.ts`),
  with friendly warnings rather than crashes.
- Blob URLs revoked on reset; in-memory only.
- Sanitize all converted HTML with DOMPurify before preview/rendering.
- No third-party network requests, no analytics, no fonts, no CDN.
- Service worker (production) caches the app shell for offline use.
- Clear errors for unsupported browsers/codecs.

---

## 7. Deployment plan (free)

- `npm run build` → `dist/` (static, including lazily fetched wasm assets).
- **Recommended: Cloudflare Pages** — free, unlimited bandwidth, no card.
- Alternatives: GitHub Pages (workflow included, `VITE_BASE` handled), Netlify,
  Render static sites, any nginx.
- Headers included for caching wasm/assets and basic security.
- No server, no env vars, no secrets required.
- `docs/DEPLOY.md` has step-by-step instructions and caveats.

---

## 8. Phases & progress log

### Phase 0 — Foundations
- [x] Inspect environment
- [x] Write plan v1 (server) and v2 (client-side)
- [x] Install base toolchain
- [x] Restructure dependencies for client-side engines
- [x] Verify ffmpeg.wasm core assets and browser codec support

### Phase 1 — Engine
- [x] Types, formats, options, registry, runner
- [x] Data + text + subtitle converters (pure, testable)
- [x] Image converters (canvas, gif, tiff, ico, bmp, heic)
- [x] PDF converters (pdfjs render/text, pdf-lib write, images→pdf)
- [x] Office converters (mammoth, docx builder, html→pdf, rtf)
- [x] EPUB converters
- [x] Media converters (ffmpeg.wasm, lazy)

### Phase 2 — Interface
- [x] App shell, tokens, light-first theme with optional dark mode
- [x] Dropzone + queue + per-file targets + bulk apply
- [x] Settings, progress, cancel, results, download all
- [x] Three-tab layout: Convert, PDF tools, Help (formats, privacy, FAQ)
- [x] Responsive + accessibility pass

### Phase 3 — Quality
- [x] Unit tests for data/text/subtitles/docx/epub/runner/PDF toolkit
- [x] Playwright E2E for image, data, PDF and the PDF toolkit
- [x] Optional ffmpeg.wasm WAV → MP3 first-use test
- [x] Verify every advertised edge or mark it unavailable
- [x] Performance pass (bundle sizes, lazy loading)

### Phase 4 — Docs & deploy
- [x] README, ARCHITECTURE, MATRIX (generated), DEPLOY, DECISIONS, PRIVACY
- [x] CHANGELOG, MIT license
- [x] CI + GitHub Pages workflow, static configs (Netlify, Vercel, Render, Wrangler)
- [x] `npm run verify` green; status updated here

### Progress log

- **2026-11-22** — Plan v1 (local Node server) written; pivoted to a 100% client-side
  static SPA. Removed the server, scaffolded React + TypeScript + Vite.
- **2026-11-23/24** — Core engine: formats, registry, runner, Canvas/image codecs,
  PDF.js/pdf-lib, DOCX/EPUB builders, data/text/subtitle converters, ffmpeg.wasm.
- **2026-11-25** — Workbench UI, design system, dark mode, service worker, PWA assets.
- **2026-11-26** — PDF toolkit UI (merge/split/rotate), 38 unit tests, E2E including
  PDF extraction and toolkit, media E2E, docs, deployment configs, `docs/MATRIX.md`.
  Heavy engines are verified lazy on first load, and the ffmpeg core ships gzipped (about
  10 MB) so every file fits Cloudflare Pages' 25 MiB limit. Final: 312 edges,
  `npm run verify` green, static `dist/` ready for Cloudflare Pages.
- **2026-11-26 (deploy)** — Published directly to Cloudflare Pages at
  <https://transmute-4hu.pages.dev> (234 files). Live smoke test passed image, data and
  ffmpeg.wasm media conversions, including in-browser inflation of the gzipped core.
- **2026-11-27** — Replaced the editorial landing page with a plain three-tab app
  (Convert, PDF tools, Help). Removed the hero, specimen card, stats, feature grid and
  marketing sections; moved formats and FAQ into Help. Switched to system sans type,
  smaller headings and a neutral utility layout. Updated E2E, screenshots and docs.
- **2026-11-27 (UX pass)** — Reworked the converter around a single obvious flow:
  select files → choose a format → convert → download. Added a persistent bottom action
  bar, a start-screen PDF tools grid, a larger "Select files" drop area, and moved
  settings behind a collapsed "More options" row. File rows now show only size and status,
  and the batch action switches to "Download all" when results are ready.
- **2026-11-27 (light theme pass)** — Replaced the dark default and warm paper palette with
  a light-first blue-white look: white cards, deep navy text, soft blue actions, gentle
  shadows, larger upload panel and friendlier PDF tool cards. Light now loads regardless of
  the OS theme; dark mode remains an optional toggle. Updated icons, manifest colours and the
  service worker cache version.
- **2026-11-27 (light deploy)** — Deployed the light-first redesign to
  <https://transmute-4hu.pages.dev>. Production smoke test passed the light default under a
  dark OS preference, the start screen, format matrix, image/data conversions and the
  ffmpeg.wasm WAV → MP3 path. README screenshot refreshed.
- **2026-11-27 (PDF to images)** — Made PDF → JPG/PNG the featured Convert flow. Added a
  dedicated start-screen panel with JPG/PNG choice, optional page range, 96/150/300 DPI,
  PDF password support, progress, cancel, first-page preview and single-image or ZIP
  download. Kept the general converter as a secondary "Convert other files" area, added a
  PDF tools shortcut, and extended browser coverage to the new flow. README now leads with
  PDF to images.
- **2026-11-27 (PDF deploy)** — Deployed the PDF-first start screen to
  <https://transmute-4hu.pages.dev>. The production smoke test converted a two-page PDF to
  JPG, downloaded the ZIP, then re-ran the format matrix, PNG → JPG, CSV → JSON and
  ffmpeg.wasm WAV → MP3 checks. Unit tests, build, desktop/mobile E2E and media E2E passed.
- **2026-11-29 (v1.2.0 release)** — Published the source to
  <https://github.com/wert-coder/transmute> with CI and GitHub Pages workflows. Versioned the
  app as 1.2.0, rewrote the README as a standard project document (badges, live links,
  features, format matrix, setup, scripts, deployment, architecture, limitations, releases and
  contributing), and added the GitHub Pages mirror at
  <https://wert-coder.github.io/transmute/>. The production smoke test passes on both hosts.
- **2026-11-30 (Cloudflare migration)** — Moved the reference Pages project to the new
  Cloudflare account as `transmute-app`, giving the clean production URL
  <https://transmute-app.pages.dev>. Updated `wrangler.toml`, the deploy script, package
  homepage, README, deployment docs, changelog, GitHub repository homepage and release notes.
  The legacy `transmute-4hu.pages.dev` deployment remains under the old account.
- **2026-11-27 (deploy)** — Redeployed the iLovePDF-style single-action flow to
  <https://transmute-4hu.pages.dev>. Production smoke test passed the start screen, format
  matrix, image/data conversions and the ffmpeg.wasm WAV → MP3 path. Bumped the service
  worker cache version so returning users pick up the new shell and icons.

---

## 9. Risks & mitigations

| Risk | Mitigation |
|---|---|
| ffmpeg.wasm slow / memory heavy | Warn, cap media size, lazy load, concurrency 1. |
| Browser lacks AVIF encode | Feature-detect; hide target or explain. |
| HTML→PDF is raster | Document; offer high scale for crispness; keep files reasonable. |
| Large files crash tab | Caps + preflight warnings + cancellation. |
| HTML injection from files | DOMPurify everywhere untrusted HTML meets the DOM. |
| Matrix overpromises | Registry-driven UI + smoke tests for each edge. |
| GitHub Pages subpath | `VITE_BASE` env in the deploy workflow. |
| Service worker stale cache | Versioned cache + skipWaiting + cleanup. |

---

## 10. Future (deliberately deferred)

- OCR (tesseract.js) for scanned PDFs/images.
- pptx / odt / ods support.
- Animated image conversion via ffmpeg.
- Font conversion (ttf/woff/woff2).
- Archive extraction/repacking as a conversion.
- Persistent job history (IndexedDB).
- PWA share target (receive files from the OS).
