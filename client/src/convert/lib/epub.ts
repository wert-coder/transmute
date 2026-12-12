import { strToU8, unzipSync, zipSync } from 'fflate';
import { bytesToDataUrl, dataUrlToBytes, decodeText, extForMime, mimeForExt } from './files';

function escapeXml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function dirname(path: string): string {
  const index = path.lastIndexOf('/');
  return index >= 0 ? path.slice(0, index) : '';
}

function normalizePath(path: string): string {
  const parts: string[] = [];
  for (const part of path.split('/')) {
    if (!part || part === '.') continue;
    if (part === '..') parts.pop();
    else parts.push(part);
  }
  return parts.join('/');
}

function resolvePath(baseDir: string, href: string): string {
  const clean = href.split('#')[0].split('?')[0];
  try {
    return normalizePath(`${baseDir}/${decodeURIComponent(clean)}`);
  } catch {
    return normalizePath(`${baseDir}/${clean}`);
  }
}

function findZipEntry(files: Record<string, Uint8Array>, path: string): Uint8Array | undefined {
  if (files[path]) return files[path];
  const lower = path.toLowerCase();
  const match = Object.keys(files).find((key) => key.toLowerCase() === lower);
  return match ? files[match] : undefined;
}

function parseXml(text: string): Document {
  return new DOMParser().parseFromString(text, 'application/xml');
}

function firstText(doc: Document, ...names: string[]): string {
  for (const name of names) {
    const element = doc.getElementsByTagName(name)[0];
    const text = element?.textContent?.trim();
    if (text) return text;
  }
  return '';
}

export interface EpubReadResult {
  title: string;
  html: string;
  notes: string[];
}

export async function readEpub(file: Blob): Promise<EpubReadResult> {
  const files = unzipSync(new Uint8Array(await file.arrayBuffer()));
  const containerBytes = findZipEntry(files, 'META-INF/container.xml');
  if (!containerBytes) throw new Error('This EPUB is missing META-INF/container.xml.');
  const container = parseXml(decodeText(containerBytes));
  const rootfile = container.getElementsByTagName('rootfile')[0]?.getAttribute('full-path');
  if (!rootfile) throw new Error('This EPUB has no package document.');
  const opfPath = normalizePath(rootfile);
  const opfBytes = findZipEntry(files, opfPath);
  if (!opfBytes) throw new Error('The EPUB package document is missing.');
  const opf = parseXml(decodeText(opfBytes));
  const baseDir = dirname(opfPath);

  const manifest = new Map<string, { href: string; mediaType: string }>();
  for (const item of Array.from(opf.getElementsByTagName('item'))) {
    const id = item.getAttribute('id');
    const href = item.getAttribute('href');
    if (id && href) {
      manifest.set(id, { href, mediaType: item.getAttribute('media-type') || '' });
    }
  }

  const spineIds = Array.from(opf.getElementsByTagName('itemref'))
    .map((item) => item.getAttribute('idref'))
    .filter((id): id is string => Boolean(id));

  const chapters: string[] = [];
  let images = 0;
  for (const id of spineIds) {
    const entry = manifest.get(id);
    if (!entry) continue;
    const chapterPath = resolvePath(baseDir, entry.href);
    const bytes = findZipEntry(files, chapterPath);
    if (!bytes) continue;
    const chapterHtml = decodeText(bytes).replace(/<link\b[^>]*>/gi, '');
    const doc = new DOMParser().parseFromString(chapterHtml, 'text/html');
    doc.querySelectorAll('script, style, link, iframe, object, embed').forEach((node) => node.remove());
    doc.querySelectorAll('img').forEach((img) => {
      const src = img.getAttribute('src');
      if (!src || src.startsWith('data:')) return;
      const assetPath = resolvePath(dirname(chapterPath), src);
      const asset = findZipEntry(files, assetPath);
      if (asset) {
        img.setAttribute('src', bytesToDataUrl(asset, mimeForExt(assetPath.split('.').pop() || '')));
        images += 1;
      } else {
        img.remove();
      }
    });
    const body = doc.body?.innerHTML?.trim();
    if (body) chapters.push(`<section class="chapter">${body}</section>`);
  }

  if (!chapters.length) throw new Error('No readable chapters were found in this EPUB.');
  const notes = [`${chapters.length} chapter${chapters.length === 1 ? '' : 's'} extracted.`];
  if (images) notes.push(`${images} embedded image${images === 1 ? '' : 's'} kept.`);
  return {
    title: firstText(opf, 'dc:title', 'title') || 'Untitled book',
    html: chapters.join('\n<hr class="chapter-rule" />\n'),
    notes,
  };
}

const EPUB_CSS = `
body { font-family: Georgia, "Times New Roman", serif; line-height: 1.65; margin: 5%; color: #1a1712; }
h1, h2, h3, h4 { font-family: -apple-system, "Segoe UI", Helvetica, sans-serif; line-height: 1.25; }
h1 { font-size: 1.8em; margin: 1.2em 0 0.6em; }
img { max-width: 100%; height: auto; }
pre { white-space: pre-wrap; background: #f4f1e9; padding: 0.8em; border-radius: 4px; font-size: 0.85em; }
blockquote { border-left: 3px solid #ccc; margin-left: 0; padding-left: 1em; color: #555; }
table { border-collapse: collapse; width: 100%; }
th, td { border: 1px solid #ccc; padding: 0.35em 0.55em; }
.chapter-rule { border: 0; border-top: 1px solid #ddd; margin: 2em 0; }
`;

export interface EpubBuildOptions {
  title?: string;
  author?: string;
  filename?: string;
}

function xhtmlFromBody(doc: Document): string {
  const body = doc.body;
  if (!body) return '<p></p>';
  const serializer = new XMLSerializer();
  return Array.from(body.childNodes)
    .map((node) => serializer.serializeToString(node))
    .join('')
    .replaceAll(' xmlns="http://www.w3.org/1999/xhtml"', '')
    .replaceAll('&nbsp;', '&#160;');
}

export async function buildEpub(html: string, options: EpubBuildOptions = {}): Promise<Blob> {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  doc.querySelectorAll('script, style, iframe, object, embed').forEach((node) => node.remove());
  const title = options.title || doc.querySelector('title')?.textContent?.trim() || 'Untitled book';
  const author = options.author || 'Transmute';
  const imageFiles: Record<string, Uint8Array> = {};
  let imageIndex = 0;

  doc.querySelectorAll('img').forEach((img) => {
    const src = img.getAttribute('src') || '';
    if (!src.startsWith('data:')) return;
    const parsed = dataUrlToBytes(src);
    if (!parsed) return;
    const subtype = parsed.mime.split('/')[1]?.replace(/\+.*$/, '').replace('jpeg', 'jpg');
    const ext = extForMime(parsed.mime) || subtype?.replace(/[^a-z0-9]/gi, '') || 'png';
    imageIndex += 1;
    const name = `images/image-${imageIndex}.${ext}`;
    imageFiles[name] = parsed.bytes;
    img.setAttribute('src', name);
  });

  const xhtmlBody = xhtmlFromBody(doc) || '<p></p>';

  const chapter = `<?xml version="1.0" encoding="utf-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" lang="en">
<head><meta charset="utf-8"/><title>${escapeXml(title)}</title><link rel="stylesheet" type="text/css" href="styles.css"/></head>
<body><section epub:type="chapter">${xhtmlBody}</section></body>
</html>`;

  const nav = `<?xml version="1.0" encoding="utf-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" lang="en">
<head><meta charset="utf-8"/><title>${escapeXml(title)}</title><link rel="stylesheet" type="text/css" href="styles.css"/></head>
<body><nav epub:type="toc" id="toc"><h1>${escapeXml(title)}</h1><ol><li><a href="chapter.xhtml">${escapeXml(title)}</a></li></ol></nav></body>
</html>`;

  const imageManifest = Object.keys(imageFiles)
    .map((name, index) => `<item id="img${index + 1}" href="${name}" media-type="${mimeForExt(name.split('.').pop() || 'png')}"/>`)
    .join('\n    ');

  const opf = `<?xml version="1.0" encoding="utf-8"?>
<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="book-id">
  <metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
    <dc:identifier id="book-id">transmute-${Date.now()}</dc:identifier>
    <dc:title>${escapeXml(title)}</dc:title>
    <dc:language>en</dc:language>
    <dc:creator>${escapeXml(author)}</dc:creator>
    <meta property="dcterms:modified">${new Date().toISOString().replace(/\.\d{3}Z$/, 'Z')}</meta>
  </metadata>
  <manifest>
    <item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>
    <item id="chapter" href="chapter.xhtml" media-type="application/xhtml+xml"/>
    <item id="css" href="styles.css" media-type="text/css"/>
    ${imageManifest}
  </manifest>
  <spine><itemref idref="chapter"/></spine>
</package>`;

  const container = `<?xml version="1.0" encoding="utf-8"?>
<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
  <rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles>
</container>`;

  const entries: Record<string, Uint8Array | [Uint8Array, { level: 0 }]> = {
    mimetype: [strToU8('application/epub+zip'), { level: 0 }],
    'META-INF/container.xml': strToU8(container),
    'OEBPS/content.opf': strToU8(opf),
    'OEBPS/nav.xhtml': strToU8(nav),
    'OEBPS/chapter.xhtml': strToU8(chapter),
    'OEBPS/styles.css': strToU8(EPUB_CSS),
  };
  for (const [name, bytes] of Object.entries(imageFiles)) {
    entries[`OEBPS/${name}`] = bytes;
  }
  const zipped = zipSync(entries, { level: 6 });
  return new Blob([zipped], { type: 'application/epub+zip' });
}
