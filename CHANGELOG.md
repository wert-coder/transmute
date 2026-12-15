# Changelog

All notable changes to Transmute are documented here. This project follows
[Semantic Versioning](https://semver.org/).

## 1.4.9 — 2026-12-15

### Fixed

- The Merge PDFs, Split PDF and Rotate PDF upload areas now accept PDF files dropped
  directly onto them. Previously a drop was handed to the general converter, which switched
  pages instead of adding the file to the tool.
- Adding a PDF that is already in the merge list now explains that it was skipped instead of
  ignoring it silently.
- Dropping several PDFs on Split PDF or Rotate PDF now explains that those tools accept one
  file at a time.

### Changed

- The PII scan accepts GitHub's own noreply identity used for pull-request merge commits, so
  the required repository check can pass without weakening the rule against personal email
  addresses.

### Verified

- 64 unit tests, production build, full browser E2E including a merge drop, media smoke
  test, and live checks on both hosts.

## 1.4.8 — 2026-12-12

### Fixed

- EPUB output is now well-formed XHTML when a document contains non-breaking spaces or HTML
  void elements such as `<br>`, `<wbr>` or `<col>`. Previously the chapter file could be
  rejected by strict EPUB readers and validators.

### Verified

- 64 unit tests, production build, full browser E2E, media smoke test, and live checks on
  both hosts.

## 1.4.7 — 2026-12-11

### Changed

- Replaced named-person records in test fixtures with neutral placeholders. The examples now
  use generic labels instead of personal names, cities or postal codes.
- Added a tracked-file PII scan to `npm run verify`, also available as `npm run test:pii`. It
  rejects email addresses, home-directory paths, phone numbers, public IP addresses, mail
  links, credentialed URLs, private keys, access tokens and non-noreply Git identities.

### Verified

- PII scan over every tracked file and commit/tag identity, 63 unit tests, production build,
  full browser E2E, media smoke test, and live checks on both hosts.

## 1.4.6 — 2026-12-10

### Changed

- The PDF-to-images result now offers **Change settings**, which keeps the selected PDF and
  returns to the options without starting over.

### Fixed

- Offline reloads now work even after the browser's ordinary HTTP cache has been cleared. The
  service worker precaches the hashed entry JavaScript and CSS during install, not just the
  HTML shell.
- Batch conversions reserve result names from earlier finished batches, so adding another
  same-named file or retrying one item no longer produces duplicate output filenames.
- EPUB output now reads data URLs with `charset` parameters and base64 payloads correctly, and
  names inline images from their media type (`image/svg+xml` becomes `.svg`, not `.svg+xml`).

### Verified

- 63 unit tests, production build, full browser E2E including settings changes and an offline
  reload with the HTTP cache cleared, media smoke test, and live checks on both hosts.

## 1.4.5 — 2026-12-08

### Changed

- A finished batch now offers **Convert again**, which re-runs every file with the current
  options. Changing image quality, page ranges or media settings no longer requires removing
  and re-adding files; **Start over** remains available in the queue footer.
- The README release table now lists every 1.4.x release instead of stopping at 1.3.0.

### Fixed

- Empty YAML documents now produce a clear "YAML file is empty" error instead of a successful
  `.json` file containing the text `undefined`.

### Verified

- 61 unit tests, production build, full browser E2E including a second run with updated page
  ranges, media smoke test, and live checks on both hosts.

## 1.4.4 — 2026-12-07

### Fixed

- Video conversion scales odd-sized sources to even dimensions, so GIFs and other clips with
  odd widths or heights convert reliably to MP4, MOV, M4V, MKV, WebM and AVI.
- WebM output uses the browser-safe VP8 encoder, and transparent sources are flattened for
  WebM and AVI instead of failing when the encoder starts.
- The media engine resets after a failed conversion, so one damaged file no longer breaks
  later conversions in the same tab.
- Media failures now explain damaged files, unsupported encoders and browser engine crashes
  in plain language.
- CSV input honours the chosen delimiter, with automatic detection by default. Previously the
  option only affected CSV output.
- Out-of-range page numbers in a mixed selection now produce a clear error instead of being
  silently skipped.
- Wrong PDF passwords now get a distinct message from missing passwords.
- Leaving the PDF-to-images panel stops an in-progress render instead of running it to
  completion in the background.
- Result thumbnails only appear for image formats the browser can display, avoiding broken
  previews for TIFF output.

### Verified

- 60 unit tests, production build, full browser E2E, media smoke test, and manual checks for
  GIF-to-video conversion, CSV delimiters, password errors and cancellation.

## 1.4.3 — 2026-12-06

### Fixed

- Cached pages and app-shell responses now stay alive until the service worker finishes
  writing them, so freshly visited pages are available offline instead of being lost when the
  worker goes idle.
- Failed navigation responses are no longer stored as the app shell, preventing an error page
  from being served offline.

### Verified

- 47 unit tests, production build and full browser E2E.

## 1.4.2 — 2026-12-06

### Fixed

- Warnings and errors now appear on the PDF tools and Help pages instead of being hidden
  inside the workbench.
- The PDF password option is masked in the workbench, so protected-document passwords are no
  longer shown as plain text.
- Merge, split and rotate now explain password-protected or damaged PDFs in plain language
  instead of exposing parser errors or pointing to a password field those tools do not have.
- Invalid PDF data from other flows now gets a clear "not a valid PDF" message.
- Very long filenames keep their extension instead of losing it at the 160-character limit,
  trailing dots are removed, and Windows-reserved names are made safe for ZIP downloads.
- Numeric options are clamped to their declared minimum and maximum.
- PDF tool files can no longer be removed while an operation is running, so the action and
  the visible file list stay in sync.

### Verified

- 47 unit tests, production build and full browser E2E, including notice visibility on Help
  and password masking.

## 1.4.1 — 2026-12-05

### Fixed

- The PDF-to-images drop target now accepts a dropped PDF directly instead of sending it to
  the general workbench.
- Files dropped or pasted on the PDF tools or Help pages now open the workbench so the added
  files are visible.
- ZIP downloads keep duplicate filenames by numbering them instead of silently overwriting
  one entry, and archive paths are safe on Windows, macOS and Linux.
- PDF rendering and text extraction now release the PDF.js task and page resources when a
  conversion fails.
- Validation errors stay visible after a result, and password errors now point to the PDF
  password field instead of the removed **More options** location.

### Changed

- The merge button no longer says "Merge 1 PDFs" while only one file is selected.
- The service worker cache is versioned from the package release, so old hashed assets are
  cleaned up instead of accumulating across updates.

### Verified

- 44 unit tests, production build and full browser E2E.

## 1.4.0 — 2026-12-04

### Changed

- Replaced the start-page hero and stacked marketing sections with a focused PDF workspace:
  a compact title block, a full PDF-to-images panel and a utility rail for other files and
  the PDF toolkit.
- Made page range, image quality and PDF password visible in the PDF panel instead of hiding
  them behind **More options**. The panel now keeps its full height in the selected state.
- Added a larger first-page preview to the PDF result, with clear start-over and download
  actions.
- Standardized page titles, eyebrow labels, icons, card surfaces and spacing across Convert,
  PDF tools and Help. Page titles now share one responsive scale, and the mobile layout keeps
  the same hierarchy.
- Replaced the nested dashed drop target in the utility rail with a solid surface, tightened
  the rail type hierarchy and made tool arrows visible for touch users.
- Updated theme and manifest colours plus the README screenshot to match the final palette.

### Fixed

- The PDF panel no longer leaves a blank column when a PDF is selected or converted.
- The merge tool now reports the 20-PDF limit instead of silently dropping extra files.

### Security

- Updated DOMPurify to 3.5.1 for GHSA-hrxw-jjj6-2g2j. `npm audit --omit=dev` reports zero
  vulnerabilities.

### Verified

- 42 unit tests, production build and full browser E2E.
- No horizontal overflow at 320–1440px; light and dark screenshots reviewed at desktop,
  tablet and mobile sizes.

## 1.3.0 — 2026-12-03

### Changed

- Rebuilt the interface around one 1120px content grid. The header, workspace, PDF tools,
  help page and footer now share the same edges and spacing at every width.
- Added a proper home hero: a plain-language value proposition, three privacy assurances and
  a featured PDF-to-images card, followed by a single universal file drop and the PDF tools.
- Reworked the Help page into a documentation layout with a sticky table of contents, privacy
  badges and clearer section hierarchy.
- Expanded the footer with in-app navigation and the project link.
- Replaced the accumulated stylesheet with a documented design-token system, stronger text
  contrast, consistent focus states, a segmented mobile navigation and balanced dark mode.
- The PDF tools cards now share a row height, with a helper message explaining merge order.
- Corrected the home limit summary: 500 MB per file, 150 MB for PDFs, 300 MB for audio and
  video, and a 1 GB total cap.

### Verified

- No horizontal overflow at 320, 360, 390, 768, 900, 1024 and 1280px across Convert, PDF
  tools and Help.
- Light and dark screenshots reviewed at desktop and mobile sizes.

## 1.2.3 — 2026-12-03

### Fixed

- WebVTT timestamps without an hours component (`MM:SS.mmm`) now parse correctly instead of
  resetting to zero.
- Duplicate CSV and spreadsheet headers are made unique (`name`, `name_2`, …) when converting
  to JSON, YAML or XML, so columns are no longer silently dropped.
- The PDF tools now reject non-PDF files and inputs above the 150 MB PDF limit, and block
  merges that would exceed the 1 GB memory guard.

## 1.2.2 — 2026-12-03

### Fixed

- Escaped worksheet names in multi-sheet HTML and Markdown exports. A crafted XLSX sheet
  name could inject markup into the downloaded HTML file; names are now encoded.
- Applied the 80-megapixel guard to HEIC and TIFF inputs, which previously bypassed it.
  TIFF dimensions are read from the IFD tags before pixel decoding to avoid large allocations.

## 1.2.1 — 2026-12-02

### Fixed

- Clamped PDF page ranges before iterating, so a selection such as `1-999999999` no longer
  freezes the tab. Added regression tests for oversized, reversed and out-of-range ranges.
- Upgraded PDF.js to 6.2.108, which fixes GHSA-hq66-cqwq-w95j (arbitrary JavaScript execution
  when opening a malicious PDF). Document cleanup now uses the loading task, as required by
  the new API.
- Replaced the npm `xlsx` 0.18.5 build with SheetJS 0.20.3 from the official distribution,
  resolving the prototype-pollution and ReDoS advisories. `npm audit --omit=dev` now reports
  zero vulnerabilities.

### Changed

- Redeployed the production build to <https://transmute-app.pages.dev>.

## 1.2.0 — 2026-11-29

### Added

- Featured **PDF to images** flow on the Convert start screen: choose a PDF, pick JPG or PNG,
  optionally set a page range and 96/150/300 DPI, then download a single image or a ZIP of
  every page. Multi-page rendering reuses the local PDF.js engine and never uploads the file.
- Added a PDF-to-images shortcut on the PDF tools page and browser coverage for the new flow.

### Changed

- Switched to a light-first look: a soft blue-white background, white cards, deep navy text,
  friendly blue actions and gentle shadows. Light is now the default regardless of the
  operating system theme, while dark mode remains available. Updated the app icons, manifest
  colours and service worker cache.
- Reworked the converter into one clear flow: select files, choose a format, convert,
  download. The main action stays visible in a bottom bar and becomes the download action
  when files are ready.
- Added a PDF tools grid to the start screen and moved advanced settings behind a collapsed
  **More options** row.
- Simplified file rows and result cards: less metadata, clearer status, and a prominent
  download action.
- Simplified the interface into three tabs: **Convert**, **PDF tools** and **Help**. The
  converter is now the first screen instead of a marketing landing page.
- Removed the hero, specimen card, statistics, feature grid, process sections and oversized
  editorial typography. Formats and FAQ now live under Help.
- Replaced the serif/monospace design language with a neutral system-sans utility layout and a
  smaller, plainer header.
- Updated the wordmark, favicon and maskable icon to a two-arrow conversion mark.
- Redeployed to Cloudflare Pages; the production smoke test covers the new tabs plus PDF to
  images, image, data and ffmpeg.wasm media conversions.
- Moved the reference deployment to a new Cloudflare account at
  <https://transmute-app.pages.dev> and updated the repository homepage, README, deployment
  docs and release links.

## 1.0.0 — 2026-11-26

First complete client-side release.

### Added

- Static React + TypeScript + Vite app with a warm paper/ink design system, light/dark themes,
  responsive layout and accessible controls.
- Workbench with drag & drop, paste-to-add, per-file targets, bulk target, option panel, live
  progress, cancellation, retries, result thumbnails and ZIP download.
- Converter registry with **300+ conversion pairs across 40 input formats** (312 including
  AVIF, which is feature-gated at runtime).
- Images: PNG, JPEG, WebP, AVIF, GIF, TIFF, BMP, SVG, ICO and HEIC decoding; PNG/JPEG/WebP/GIF/
  BMP/TIFF/ICO output; AVIF output with runtime feature detection; resize, quality and
  transparency flattening; images → PDF.
- Documents: PDF → TXT/HTML/Markdown/DOCX/PNG/JPEG; DOCX → HTML/Markdown/TXT/PDF/EPUB; HTML,
  Markdown, TXT and RTF conversions; DOCX and EPUB writers; HTML → PDF.
- Data: CSV, TSV, JSON, YAML, XML and XLSX conversion, nested-object flattening, delimiter
  detection, pretty printing, multi-sheet ZIP export and encoding fallbacks.
- Subtitles: SRT ↔ WebVTT ↔ ASS.
- Media: audio and video conversion plus video → audio via lazily loaded ffmpeg.wasm. The
  self-hosted core ships gzipped (~10 MB) and is inflated in the browser, keeping every deployed
  file under Cloudflare Pages' 25 MiB limit.
- PDF toolkit UI for merge, split and rotate, using the same local `pdf-lib` engine as the
  workbench.
- Service worker, web app manifest, icons, security headers, offline shell caching.
- Unit tests (Vitest + happy-dom), Playwright E2E against a production build, and `npm run verify`.
- Deployment configs for Cloudflare Pages, Netlify, Vercel, Render and GitHub Pages.
- Documentation: README, architecture, deployment, decisions, privacy and generated conversion
  matrix.

### Known limitations

- No OCR for scanned PDFs.
- HTML → PDF is rasterized; text is not selectable.
- DOCX output omits images and complex layout.
- Animated GIFs are flattened to one frame for image conversion.
- Legacy binary Office formats and DRM-protected files are not supported.
