# Design decisions

This is the short version of why Transmute is built the way it is. The long version lives in
`PLAN.md`.

## Static SPA, not a server

The first draft used a local Node server with native `sharp`, `ffmpeg-static` and Chromium for
maximum fidelity. The requirement changed to **client-side-first and free deployment**. A static
SPA satisfies both, removes the privacy caveat, and can be hosted on any static host. The
trade-offs are explicit: ffmpeg.wasm is slower than native ffmpeg, HTML → PDF is raster-based,
and very large files are limited by browser memory.

## Direct edges only

The registry exposes direct `from → to` edges. It does not silently chain converters (for example
DOCX → HTML → PDF) because that would hide quality loss and make the matrix misleading. If a
pair is offered, a converter can handle it. If it is not, the UI says so.

## One source of truth

Converters declare their formats, options and engine. The target picker, format explorer and
`docs/MATRIX.md` are all derived from that declaration. Adding a converter updates the product
and the documentation together.

## Capability gates, not promises

Some features depend on the browser. AVIF encoding is tested with a 2×2 Canvas encode; if it
fails, the AVIF target disappears from the matrix. This is better than advertising a target that
produces a corrupt or empty file.

## Canvas and small codecs over a large image library

Native Canvas + `createImageBitmap` is fast and has no download cost. Small focused libraries
cover the gaps: `utif` for TIFF, `gifenc` for GIF, `heic2any` for HEIC. A general image library
would add hundreds of kilobytes to the initial bundle for features the browser already provides.

## Custom DOCX/EPUB writers

DOCX and EPUB are ZIP + XML formats. A small OOXML writer and an EPUB builder keep the bundle
lean and produce clean, predictable output. The trade-off is intentional: DOCX output is
text-focused (headings, paragraphs, lists, tables, emphasis) and does not preserve images or
complex layout.

## Raster HTML → PDF

A browser cannot embed a live HTML layout into a PDF without a server. `html2canvas-pro` +
`jsPDF` renders the page visually, so the result looks right but text is not selectable. The UI
and docs say this clearly. For selectable text, convert to DOCX or extract text directly.

## Sequential jobs

Conversion is CPU-bound and often memory-bound. Running one job at a time keeps the tab stable and
makes progress/cancellation predictable. The queue is in memory; results are Blobs. There is no
IndexedDB history in v1.

## Self-hosted engines

ffmpeg.wasm and PDF.js assets are copied into `public/` and served from the same origin. No CDN,
no third-party request, no version drift. The ffmpeg core is gzipped at build time (about 10 MB)
so it fits Cloudflare Pages' per-file limit; the browser inflates it locally. The cost is a larger
build and a one-time ~10 MB fetch for media conversion.

## Privacy as a product constraint

No analytics, remote fonts, CDN scripts or error reporting. The service worker only caches
same-origin app assets. Sanitising runs on every untrusted HTML path, with a second DOM scrub pass
so the app does not depend on a single library for safety.

## Service worker, not a native app

A service worker gives offline shell caching and installability without app-store distribution.
The app remains a URL. The worker is deliberately simple: versioned cache, `skipWaiting`, and
network-first navigation with a cached fallback.

## What is deliberately deferred

OCR, PPTX/ODT/ODS, animated image conversion, font conversion, archive repacking, persistent job
history and a PWA share target. Each is useful, but each adds a large engine or a new product
surface. They are listed in `PLAN.md` as future work rather than half-implemented.
