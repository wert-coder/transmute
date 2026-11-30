# Deploying Transmute

Transmute builds to a static `dist/` directory. It needs no server, database, API key or
environment variable. Any static host that serves files over HTTP(S) can run it.

## Build once, deploy anywhere

```bash
npm ci
npm run build
# deploy the contents of dist/
```

`npm run build` runs the typecheck, Vite production build and the asset preparation script. The
result contains:

- `index.html`, hashed JS/CSS in `assets/`
- `ffmpeg/ffmpeg-core.js` + `ffmpeg/ffmpeg-core.wasm.gz` (~10 MB compressed, ~31 MB inflated)
- `pdfjs/{cmaps,standard_fonts,wasm,iccs}/`
- icons, manifest, service worker, `_headers`, `_redirects`, robots.txt

The generated engine assets are copied from `node_modules` by
`scripts/prepare-ffmpeg.mjs`; they are not committed. The ffmpeg WASM is stored gzipped
(`ffmpeg-core.wasm.gz`, about 10 MB) so it stays under Cloudflare Pages' 25 MiB per-file limit.
The browser inflates it locally with `DecompressionStream` before starting ffmpeg.

## Hosting under a subpath

The default base is `/`. If the app is served from a subdirectory, set `VITE_BASE` at build
time, including both slashes:

```bash
VITE_BASE=/transmute/ npm run build
```

This rebases the module and public-asset URLs. The service worker and manifest use relative
paths, so they follow the base. If you use a custom domain at the root, leave the default.

## Cloudflare Pages (recommended)

1. Push the repository to GitHub/GitLab.
2. In Cloudflare Pages, choose **Create a project → Connect to Git**.
3. Framework preset: **None** (or Vite).
4. Build command: `npm run build`.
5. Build output directory: `dist`.
6. Add `NODE_VERSION=20` if the default Node version is older than 20.11.
7. Deploy.

Cloudflare Pages honors `dist/_headers` (CSP, caching, WASM MIME) and `dist/_redirects`.
No environment variables are required for a root deployment. For a project path such as
`example.pages.dev/transmute/`, set `VITE_BASE=/transmute/`.

`wrangler.toml` is included, and Wrangler is a dev dependency, so you can upload a local build
directly:

```bash
npx wrangler login
npm run deploy:cf
# equivalent to: npm run build && wrangler pages deploy dist \
#   --project-name transmute-app --branch main --commit-dirty=true
```

The reference project is `transmute-app`; create it in a fresh account with:

```bash
npx wrangler pages project create transmute-app --production-branch main --force
```

`--force` is only needed for the initial project creation on Wrangler versions that delegate
Pages commands to Workers; later deploys do not need it. Change `name` in `wrangler.toml` and
the script flags if you want a different project name.

After deploying, smoke-test the live site:

```bash
npm run test:live
E2E_BASE_URL=https://your-project.pages.dev/ npm run test:live
```

The reference deployment is <https://transmute-app.pages.dev>.

## Netlify

`netlify.toml` is included:

```toml
[build]
  command = "npm run build"
  publish = "dist"
```

Connect the repository in Netlify and deploy. Netlify reads `_headers` and `_redirects` from the
publish directory. For a subpath, add `VITE_BASE` under `[build.environment]`.

## Vercel

`vercel.json` is included with the Vite build command, output directory and long-lived cache
headers for hashed assets and engine files. Import the repository in Vercel and deploy; no
environment variables are needed for a root deployment.

For a subpath, set `VITE_BASE` in the project's environment variables.

## GitHub Pages

`.github/workflows/deploy.yml` builds and deploys the site with GitHub Actions.

1. Push the repository to GitHub.
2. Open **Settings → Pages** and set **Source** to **GitHub Actions**.
3. Push to `main` (or run the workflow manually).

The workflow uses `actions/configure-pages` to discover the correct base path, so both
`username.github.io` and `username.github.io/repository/` work. The reference mirror is
<https://wert-coder.github.io/transmute/>. GitHub Pages does not honor `_headers` or
`_redirects`; the app is a single page with anchor navigation, so no SPA rewrite is needed.
Custom security headers require a proxy/CDN in front of Pages.

## Render

`render.yaml` defines a static site:

- Build command: `npm run build`
- Publish path: `dist`
- SPA rewrite to `index.html`

Connect the repository as a Blueprint in Render. No secrets are needed.

## Any static file server

Serve `dist/` over HTTP(S). Two details matter:

1. **WASM MIME type:** PDF.js `.wasm` files should be served as `application/wasm`.
2. **Compression:** enable gzip/brotli for JS/CSS/JSON/SVG. Do not recompress
   `ffmpeg-core.wasm.gz`; it is already compressed. The app detects whether the response was
   transparently decompressed by the HTTP layer, so both behaviours are safe.
3. **Caching:** hashed assets, `/ffmpeg/*` and `/pdfjs/*` can be cached for a year; `sw.js` and
   `index.html` should not be.

`npm start` runs a small, dependency-free static server with the right MIME types and headers:

```bash
npm run build
npm start             # http://127.0.0.1:4173
PORT=8080 npm start   # custom port
```

An nginx example:

```nginx
server {
  listen 80;
  server_name transmute.example;
  root /var/www/transmute/dist;
  index index.html;

  location /assets/ { add_header Cache-Control "public, max-age=31536000, immutable"; }
  location /ffmpeg/ { add_header Cache-Control "public, max-age=31536000, immutable"; }
  location /pdfjs/  { add_header Cache-Control "public, max-age=31536000, immutable"; }

  location = /sw.js { add_header Cache-Control "no-cache"; }
  location = /index.html { add_header Cache-Control "no-cache"; }

  types {
    application/wasm wasm;
    application/manifest+json webmanifest;
    font/ttf ttf;
    application/vnd.ms-opentype otf;
  }

  try_files $uri $uri/ /index.html;
}
```

## Security headers

`public/_headers` (Cloudflare Pages and Netlify) applies:

- `Content-Security-Policy` with same-origin scripts, workers, connections, images and media,
  plus `'wasm-unsafe-eval'` for WebAssembly
- `X-Content-Type-Options: nosniff`
- `Referrer-Policy: strict-origin-when-cross-origin`
- `Permissions-Policy` disabling camera, microphone, geolocation, payment and USB
- `Cross-Origin-Opener-Policy: same-origin`
- `frame-ancestors 'none'` via CSP

The ffmpeg core is the single-threaded build, so cross-origin isolation (`COOP` + `COEP`) is not
required. If you switch to a threaded ffmpeg core later, add
`Cross-Origin-Embedder-Policy: require-corp` as well and test every engine.

## Offline behavior

The production service worker caches the app shell and same-origin assets after first use. The
first media conversion still needs to fetch the ~10 MB gzipped ffmpeg core unless it was cached
by an earlier visit. The browser inflates it to ~31 MB in memory before starting ffmpeg. File contents are never cached. Bump the cache version in `public/sw.js` when
changing the shell.

## Troubleshooting

| Symptom | Likely cause |
| --- | --- |
| Blank page after deploy | Wrong base path. Rebuild with `VITE_BASE=/repo/`. |
| “Media engine could not start” | WASM blocked, wrong MIME type, or the app was opened via `file://`. Serve over HTTP(S). |
| PDF pages blank | `pdfjs/` assets missing or blocked. Run `npm run build` and confirm `dist/pdfjs/`. |
| Service worker serves an old build | Hard refresh once; the worker uses a versioned cache and `skipWaiting`. |
| AVIF target missing | The browser cannot encode AVIF (common in Firefox/Safari). Use Chrome/Edge/Brave. |
| Large media job fails | Browser memory limit. Try a smaller file or a lower resolution preset. |
