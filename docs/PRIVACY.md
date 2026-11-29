# Privacy

Transmute is designed so that file contents never leave your browser tab.

## What happens to a file

1. You choose or drop a file. The browser exposes it to the page as a `File` object.
2. The converter reads it into memory (`ArrayBuffer`, `Blob` or text) and runs a local engine:
   Canvas, WebAssembly, a Web Worker, or a JavaScript library.
3. The result is a `Blob` held in memory. Downloading creates a temporary object URL in the page.
4. Closing the tab, clearing the queue or refreshing releases the in-memory data.

There is no upload request. The app has no backend, no API endpoint, no account system and no
server-side queue.

## Network requests

The only requests are same-origin requests for the app itself:

- the HTML, JS, CSS and icons
- the service worker and manifest
- PDF.js worker, CMaps, standard fonts, WASM and ICC profiles under `/pdfjs/`
- the gzipped ffmpeg core under `/ffmpeg/` (about 10 MB, only when a media conversion starts)

No analytics, telemetry, remote fonts, CDN scripts, tracking pixels or third-party error
reporting are included. The Content-Security-Policy restricts connections to the same origin.

## Caching

The production service worker caches the app shell and same-origin static assets so the app can
load offline. It does **not** cache file contents or conversion results. Cached assets are
versioned and old caches are deleted on activation.

## Converted HTML

HTML from DOCX, EPUB, Markdown or an HTML file is untrusted. It is sanitised with DOMPurify and a
DOM scrub pass before it is written to an output or rendered. The scrub removes scripts, frames,
objects, event handlers and unsafe URL schemes. In strict mode (HTML → PDF) styles, media, remote
images and remote links are removed too.

## Passwords

PDF passwords are read into memory only for the active conversion. They are not stored, logged or
sent anywhere.

## Hosting

Because the app is static, the host can see ordinary HTTP metadata (IP address, user agent,
requested asset paths) like any website. It cannot see file contents. If you self-host, you
control that metadata too.

## Limits of the claim

“Files never leave this tab” means Transmute does not transmit file bytes. It does not mean the
browser or operating system cannot access local files; that is outside the page's control. The
app also cannot protect against a compromised browser extension or a modified copy of the app.
