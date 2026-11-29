# Architecture

Transmute is a static single-page application. There is no server component, no database and no
API. The browser is the runtime; the build output is a folder of HTML, JS, CSS, WASM and fonts.

## Runtime shape

```
┌────────────────────────────────────────────────────────────┐
│ React shell (client/src/ui)                                │
│  Header · Convert · PDF tools · Help · Format matrix       │
└───────────────┬────────────────────────────────────────────┘
                │ files, target, options
┌───────────────▼────────────────────────────────────────────┐
│ ConversionRunner (client/src/convert/runner.ts)            │
│  sequential queue · progress · cancellation · naming       │
└───────────────┬────────────────────────────────────────────┘
                │ converter id
┌───────────────▼────────────────────────────────────────────┐
│ Registry (client/src/convert/registry.ts)                  │
│  formats × converters → capability-aware edge matrix       │
└───────────────┬────────────────────────────────────────────┘
                │ run(ctx)
┌───────────────▼────────────────────────────────────────────┐
│ Domain converters (client/src/convert/converters)          │
│  data · text · office · pdf · subtitle · media             │
└───────────────┬────────────────────────────────────────────┘
                │ lazy imports
┌───────────────▼────────────────────────────────────────────┐
│ Engines (client/src/convert/lib)                           │
│  Canvas · pdf.js · pdf-lib · mammoth · SheetJS · ffmpeg    │
│  OOXML/EPUB builders · DOMPurify · fflate                  │
└────────────────────────────────────────────────────────────┘
```

## Conversion pipeline

1. **Add files.** `App` detects the extension (falling back to MIME), validates it against the
   known format catalogue, checks size limits and picks a sensible default target.
2. **Select targets.** Each file can have its own target. A bulk target is offered only for
   formats shared by every selected file.
3. **Run.** `ConversionRunner` processes the queue one item at a time. Each item gets an
   `AbortController`, progress callbacks and a unique output filename. CPU-heavy work is never
   parallelised, which keeps memory predictable in a tab.
4. **Convert.** The runner resolves the direct edge in the registry and calls the converter with
   `{file, from, to, options, signal, onProgress, log}`. Converters return
   `{blob, filename, notes}`.
5. **Download.** Results stay as in-memory `Blob`s. Single downloads use an object URL;
   "Download all" packages the results with `fflate`.

There is no silent multi-hop conversion. If there is no direct edge, the pair is not offered.
This keeps quality expectations honest and the matrix predictable.

## Registry and capability gates

`registry.ts` is the single source of truth:

```ts
{
  id, label, engine, category,
  from: ['png', ...],
  to: ['jpg', ...],
  options: ['imageQuality', ...],
  available?: () => boolean,
  unavailableReason?: string,
  run(ctx): Promise<{ blob, filename, notes? }>
}
```

`buildMatrix()` normalises extensions, expands converters into edges, de-duplicates pairs and
attaches option metadata. `available()` is evaluated when the matrix is built. AVIF output is
the current runtime-gated example: `probeAvifSupport()` tests a tiny Canvas encode and rebuilds
the matrix if the browser cannot produce `image/avif`.

## Engines and code splitting

| Domain | Engine | Loading |
| --- | --- | --- |
| Images | Canvas, `createImageBitmap` | native |
| TIFF | `utif` | dynamic import |
| GIF | `gifenc` | dynamic import |
| HEIC | `heic2any` | dynamic import |
| PDF read | `pdfjs-dist` + worker | dynamic import; worker URL via Vite `?url` |
| PDF write | `pdf-lib` | dynamic import |
| DOCX read | `mammoth` | dynamic import |
| DOCX write | custom OOXML + `fflate` | on demand |
| HTML → PDF | `html2canvas-pro` + `jsPDF` | dynamic import |
| Data | PapaParse, js-yaml, fast-xml-parser, SheetJS | dynamic imports |
| Audio/video | `@ffmpeg/ffmpeg` + self-hosted core | dynamic import; ~10 MB gzipped core fetched once |
| Sanitising | DOMPurify | dynamic import |

Each engine is loaded through a dynamic `import()`, so Vite emits it as its own chunk. React is the
only vendor chunk fetched up front. The E2E test asserts that the initial load contains no PDF.js,
SheetJS, mammoth, jsPDF/html2canvas, ffmpeg, HEIC or TIFF assets; those arrive only when a matching
job starts.

### Self-hosted engine assets

`scripts/prepare-ffmpeg.mjs` copies the following from `node_modules` into `public/` before
`dev` and `build`:

- `ffmpeg/ffmpeg-core.js` and `ffmpeg/ffmpeg-core.wasm.gz` from `@ffmpeg/core` (the WASM is
  gzipped during preparation and inflated in the browser)
- `pdfjs/{cmaps,standard_fonts,wasm,iccs}/` from `pdfjs-dist`

The gzip step keeps the 31 MB ffmpeg core under Cloudflare Pages' 25 MiB per-file limit. The
browser inflates it with `DecompressionStream`, with `fflate` as a fallback, then passes a Blob URL
to ffmpeg.wasm. The service worker caches the compressed asset, not the inflated bytes.

They are generated, not committed. The service worker caches them after first use. `npm start`
serves `dist/` with correct MIME types for WASM, PDF.js maps and fonts.

## Security and privacy

- Files are read with the File API and processed in memory. Nothing is sent to a server.
- Converted HTML is sanitised with DOMPurify **and** a DOM scrub pass. The scrub removes
  scripts, frames, objects, event-handler attributes and unsafe URL schemes. In strict mode
  (HTML → PDF) styles, media, remote images and remote links are removed too.
- EPUB chapters and DOCX HTML are sanitised before being rendered or written.
- The service worker only caches same-origin GET responses; it skips requests with a `Range`
  header. File blobs are never put in the cache.
- No analytics, telemetry, remote fonts or CDN requests.
- The Content-Security-Policy in `public/_headers` restricts scripts, workers and connections to
  the same origin. `'wasm-unsafe-eval'` is required for WebAssembly.

## Failure handling

- File size caps: 40 files, 500 MB each (300 MB media, 150 MB PDF), 1 GB total.
- Preflight warnings for large media/PDF/images; conversion still proceeds if under the cap.
- Friendly error text is produced by `errors.ts`; raw engine errors are wrapped with a hint.
- Cancellation aborts the active converter and terminates the ffmpeg worker.
- Unsupported browser features (AVIF encode, Canvas) are reported rather than silently producing
  corrupt output.

## Testing

- **Vitest + happy-dom** for formats, options, table parsing/serialisation, subtitles, RTF,
  DOCX/EPUB builders, file naming, ZIP and the runner.
- **Playwright (Brave/Chrome)** for the production build: load, add PNG + CSV, convert both,
  verify result names, download a ZIP, and catch page errors.
- `npm run verify` chains typecheck, tests, build and asset presence checks.
- `npm run docs:matrix` regenerates the conversion matrix from the registry.

## Adding a converter

1. Create a module in `client/src/convert/converters/`.
2. Implement the `Converter` contract and add it to `CONVERTERS` in `registry.ts`.
3. Add any options to `options.ts` (the UI reads them automatically).
4. Add unit tests for the pure parts; add the pair to the E2E smoke test if it is a headline
   feature.
5. Run `npm test`, `npm run build`, and `npm run docs:matrix`.
